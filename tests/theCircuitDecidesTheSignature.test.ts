/**
 * The circuit decides what the wallet signs. A mismatch is refused, not guessed.
 *
 * The prove flow used to choose the signature shape by whether the caller
 * passed an action, carrying the circuit id along beside it. That reads as two
 * paths and is really four, and two of them are silently wrong:
 *
 *   - an action-capable circuit with no action signed `signal_hash` through
 *     personal_sign, so the domain separator and action hash — both public
 *     inputs of that circuit — were absent from what the prover received.
 *   - a Coinbase circuit with an action signed typed data, which that circuit
 *     cannot verify, because it expects a signature over `signal_hash`.
 *
 * The mobile app had the same defect in its KYC hook and it produced proofs
 * from the wrong circuit for a day before anyone noticed.
 */
import { afterEach, describe, it, expect, vi } from 'vitest';
import { ethers } from 'ethers';
import { CIRCUIT_IDS } from '../packages/sdk/src/circuits.js';
import { STUB_OPRF_INPUTS } from './helpers/oprfStub.js';

vi.mock('../packages/sdk/src/inputs.js', async (original) => ({
  ...await original<typeof import('../packages/sdk/src/inputs.js')>(),
  prepareInputs: vi.fn(async () => ({ signal_hash: '0xprepared' })),
}));
vi.mock('../packages/sdk/src/oprf/index.js', async orig => (await import('./helpers/oprfStub.js')).stubOprf(await orig()));
vi.mock('../packages/sdk/src/session.js', () => ({
  requestChallenge: vi.fn(async () => ({ nonce: 'test-nonce', requiresPayment: false })),
}));
vi.mock('../packages/sdk/src/prove.js', () => ({
  submitProof: vi.fn(async () => ({ proof: '0xproof' })),
  submitEncryptedProof: vi.fn(),
}));

/** A signer that records what it was asked to sign, and is never reached here. */
function watchfulSigner() {
  return {
    getAddress: vi.fn(async () => '0x1111111111111111111111111111111111111111'),
    signMessage: vi.fn(async () => '0x' + '11'.repeat(65)),
    signTypedData: vi.fn(async () => '0x' + '22'.repeat(65)),
  };
}

const ACTION = {
  domain: {
    name: 'MyVault',
    version: '1',
    chainId: 91342,
    verifyingContract: '0x0000000000000000000000000000000000000000',
  },
  types: { Deposit: [{ name: 'amount', type: 'uint256' }] },
  primaryType: 'Deposit',
  message: { amount: '1000000' },
};

/**
 * The entry point takes the client-facing NAME (`coinbase_kyc`,
 * `giwa_attestation`), which it maps to the canonical id. The refusals below
 * happen before any network call, so nothing here needs a running service.
 */
async function runFlow(params: Record<string, unknown>, signer: ReturnType<typeof watchfulSigner>) {
  const { generateProof } = await import('../packages/sdk/src/flow.js');
  return generateProof(
    { baseUrl: 'http://localhost:4002' } as never,
    { attestation: signer } as never,
    // Wallet circuits need the OPRF domain (stubbed OPRF step, tests/helpers/oprfStub.ts).
    // Scope is required (no default); these tests are about the signature, so give one when absent.
    (() => {
      const p = 'scope' in params ? params : { ...params, scope: 'test' };
      return (p.circuit === 'oidc_domain' || 'oprfDomain' in p ? p : { ...p, oprfDomain: 'app.example.com' });
    })() as never,
  );
}

const humanWallet = new ethers.Wallet('0x' + '45'.repeat(32));
afterEach(() => vi.unstubAllGlobals());

/** Simulate the HTTP result of a separate human wallet approval. */
async function runApprovedFlow(params: Record<string, unknown>, signer: ReturnType<typeof watchfulSigner>, onStatus?: () => void) {
  // The approval carries the OPRF domain runFlow gives (app.example.com): the
  // approving wallet signs the OPRF request for it in the same session.
  const frozen = structuredClone({ circuit: params.circuit, scope: (params.scope as string | undefined) ?? 'test', action: params.action as typeof ACTION, oprfDomain: 'app.example.com' });
  const approval = { approvalId: 'human-fixture', requesterToken: 'requester-capability',
    approvalUrl: 'https://ai.example.test/approve/human-fixture#browser-capability', expiresAt: '2099-01-01T00:00:00.000Z' };
  const signature = await humanWallet.signTypedData(frozen.action.domain, frozen.action.types, frozen.action.message);
  vi.stubGlobal('fetch', vi.fn(async (url: string) => {
    if (url.endsWith('/consume')) return Response.json({ ...frozen, address: humanWallet.address, signature });
    expect(url).toBe('http://localhost:4002/api/v1/action-approvals/human-fixture');
    onStatus?.();
    return Response.json({ ...frozen, approvalId: approval.approvalId, expiresAt: approval.expiresAt,
      status: 'approved', address: humanWallet.address });
  }));
  return runFlow({ ...params, scope: frozen.scope, actionApproval: approval }, signer);
}

describe('the circuit decides the signature', () => {
  it('signs the signal hash for giwa_attestation when no action is given', async () => {
    /*
     * This asserted a refusal until 2026-09-22, when the circuit gained the
     * branch it had never had: with no action it personal_signs the signal
     * hash, exactly as coinbase_attestation does. What the circuit does is
     * what decides here, which is the point of the file's name.
     */
    const signer = watchfulSigner();
    await runFlow({ circuit: 'giwa_attestation', scope: 'test' }, signer);
    expect(signer.signMessage).toHaveBeenCalled();
    expect(signer.signTypedData).not.toHaveBeenCalled();
  });

  it('uses human-approved typed data for giwa_attestation when an action is given', async () => {
    const signer = watchfulSigner();
    await runApprovedFlow({ circuit: 'giwa_attestation', scope: 'test', action: ACTION }, signer);
    expect(signer.getAddress).not.toHaveBeenCalled();
    expect(signer.signTypedData).not.toHaveBeenCalled();
    expect(signer.signMessage).not.toHaveBeenCalled();
  });

  // Until 2026-10-30 these used coinbase_kyc as the circuit that cannot carry
  // an action, and passed only because the SDK flow still named GIWA as the
  // one action circuit while core (0.4.0-beta.1) already let Coinbase KYC v2
  // bind one -- so the SDK refused what the MCP and the server accepted.
  // OIDC is the circuit with no action inputs.
  it('refuses an action on a circuit that cannot carry one', async () => {
    const signer = watchfulSigner();
    await expect(
      runFlow({ circuit: 'oidc_domain', scope: 'test', action: ACTION }, signer),
    ).rejects.toThrow(/An action was given but/);
    expect(signer.signTypedData).not.toHaveBeenCalled();
  });

  it('names the circuits that do carry an action, so a caller knows where to go', async () => {
    const signer = watchfulSigner();
    const extra = await runFlow(
      { circuit: 'oidc_domain', scope: 'test', action: ACTION },
      signer,
    ).catch((e: Error) => e.message);
    expect(extra).toContain(CIRCUIT_IDS.GIWA_ATTESTATION);
    expect(extra).toContain(CIRCUIT_IDS.COINBASE_ATTESTATION);
    expect(extra).not.toContain(CIRCUIT_IDS.OIDC_DOMAIN_ATTESTATION + ',');
    expect(extra).not.toContain('arc_eligibility');
  });

  it('refuses the removed arc_eligibility circuit before any signature', async () => {
    const signer = watchfulSigner();
    await expect(runFlow({ circuit: 'arc_eligibility', scope: 'test', action: ACTION }, signer))
      .rejects.toThrow("Unknown circuit 'arc_eligibility'.");
    expect(signer.getAddress).not.toHaveBeenCalled();
    expect(signer.signMessage).not.toHaveBeenCalled();
    expect(signer.signTypedData).not.toHaveBeenCalled();
  });
});

const NESTED_ACTION = {
  ...ACTION,
  types: {
    Instruction: [{ name: 'terms', type: 'Terms' }, { name: 'labels', type: 'string[]' }],
    Terms: [{ name: 'quantity', type: 'uint256' }, { name: 'memo', type: 'string' }],
  },
  primaryType: 'Instruction',
  message: { terms: { quantity: '10000000', memo: 'caller-owned names and values' }, labels: ['custom', 'nested'] },
};

const BOOLEAN_ACTION = {
  ...NESTED_ACTION,
  types: {
    Instruction: [{ name: 'terms', type: 'Terms' }, { name: 'batches', type: 'Terms[][]' }],
    Terms: [{ name: 'enabled', type: 'bool' }],
  },
  message: { terms: { enabled: true }, batches: [[{ enabled: false }], [{ enabled: true }]] },
};

const invalidActions = [
  ['missing nested bool', { ...BOOLEAN_ACTION, message: { ...BOOLEAN_ACTION.message, terms: {} } }, /action.message.terms.enabled.*required|missing/],
  ...['false', 0, {}].map(value => [
    `malformed nested bool ${JSON.stringify(value)}`,
    { ...BOOLEAN_ACTION, message: { ...BOOLEAN_ACTION.message, terms: { enabled: value } } },
    /action.message.terms.enabled.*boolean/,
  ] as const),
  ['missing field in nested struct array', { ...BOOLEAN_ACTION, message: { ...BOOLEAN_ACTION.message, batches: [[{}]] } }, /batches\[0\]\[0\].enabled.*required|missing/],
  ['malformed bool in nested struct array', { ...BOOLEAN_ACTION, message: { ...BOOLEAN_ACTION.message, batches: [[{ enabled: 'false' }]] } }, /batches\[0\]\[0\].enabled.*boolean/],
  ...[null, 7, ''].map(name => [
    `malformed declaration name ${JSON.stringify(name)}`,
    { ...ACTION, types: { Deposit: [{ name, type: 'uint256' }] }, message: { [String(name)]: '1' } },
    /field.*name.*non-empty string/,
  ] as const),
  ['malformed declaration type', { ...ACTION, types: { Deposit: [{ name: 'amount', type: null }] } }, /field.*type.*non-empty string/],
  ['missing domain', { ...ACTION, domain: undefined }, /action.domain/],
  ['missing message field', { ...ACTION, message: {} }, /missing.*amount/],
  ['malformed amount', { ...ACTION, message: { amount: 'not-an-integer' } }, /./],
  ['malformed field', { ...ACTION, types: { Deposit: [{ name: 'amount', type: 'unknownType' }] } }, /./],
  ['declared primaryType differs from encoder root', {
    ...NESTED_ACTION, primaryType: 'Terms', message: { quantity: '1', memo: 'wrong root' },
  }, /primaryType.*root|root.*primaryType/],
  ['reserved EIP712Domain referenced by the root', {
    ...ACTION,
    types: { Deposit: [...ACTION.types.Deposit, { name: 'context', type: 'EIP712Domain' }], EIP712Domain: [{ name: 'name', type: 'string' }] },
    message: { amount: '1', context: { name: 'reserved' } },
  }, /EIP712Domain/],
  ['explicit EIP712Domain', { ...ACTION, types: { ...ACTION.types, EIP712Domain: [{ name: 'name', type: 'string' }] } }, /./],
] as const;

describe('action validation before local signing', () => {
  it.each(invalidActions)('rejects %s before either signature', async (_name, action, error) => {
    const signer = watchfulSigner();
    await expect(runFlow({ circuit: 'giwa_attestation', action }, signer)).rejects.toThrow(error);
    expect(signer.getAddress).not.toHaveBeenCalled();
    expect(signer.signMessage).not.toHaveBeenCalled();
    expect(signer.signTypedData).not.toHaveBeenCalled();
  });

  it('rejects an action on OIDC before JWT processing or signing', async () => {
    const signer = watchfulSigner();
    await expect(runFlow({ circuit: 'oidc_domain', action: ACTION }, signer))
      .rejects.toThrow(/An action was given but/);
    expect(signer.getAddress).not.toHaveBeenCalled();
    expect(signer.signMessage).not.toHaveBeenCalled();
    expect(signer.signTypedData).not.toHaveBeenCalled();
  });

  it('uses approved caller-owned nested types and passes both hashes into recovery and proof submission', async () => {
    const signer = watchfulSigner();
    await runApprovedFlow({ circuit: 'giwa_attestation', action: NESTED_ACTION }, signer);
    expect(signer.signTypedData).not.toHaveBeenCalled();
    expect(signer.signMessage).not.toHaveBeenCalled();
    const domainSeparator = ethers.TypedDataEncoder.hashDomain(NESTED_ACTION.domain);
    const actionHash = ethers.TypedDataEncoder.hashStruct('Instruction', NESTED_ACTION.types, NESTED_ACTION.message);
    const { prepareInputs } = await import('../packages/sdk/src/inputs.js');
    const { submitProof } = await import('../packages/sdk/src/prove.js');
    const input = vi.mocked(prepareInputs).mock.calls.at(-1)![1];
    expect(ethers.verifyTypedData(NESTED_ACTION.domain, NESTED_ACTION.types, NESTED_ACTION.message, input.userSignature)).toBe(humanWallet.address);
    expect(prepareInputs).toHaveBeenLastCalledWith(expect.anything(), expect.objectContaining({ domainSeparator, actionHash }));
    expect(submitProof).toHaveBeenLastCalledWith(expect.anything(), expect.objectContaining({
      inputs: expect.objectContaining({ domain_separator: domainSeparator, action_hash: actionHash }),
    }));
  });

  it('exports reusable hashing for SDK stepwise callers', async () => {
    const sdk = await import('../packages/sdk/src/index.js');
    expect(sdk).toHaveProperty('hashTypedAction', expect.any(Function));
    expect(sdk.hashTypedAction(NESTED_ACTION)).toEqual({
      domainSeparator: ethers.TypedDataEncoder.hashDomain(NESTED_ACTION.domain),
      actionHash: ethers.TypedDataEncoder.hashStruct('Instruction', NESTED_ACTION.types, NESTED_ACTION.message),
    });
    expect(() => sdk.hashTypedAction(undefined as never)).toThrow(/action is required/);
  });
});


describe('action ownership across asynchronous signing', () => {
  it('snapshots the approved action before the status request can mutate caller-owned values', async () => {
    const action = { ...ACTION, types: { Deposit: [
      { name: 'amount', type: 'uint256' }, { name: 'nonce', type: 'uint256' },
    ] }, message: { amount: '10000000', nonce: '1' } };
    const approved = structuredClone(action);
    const signer = watchfulSigner();
    await runApprovedFlow({ circuit: 'giwa_attestation', action }, signer, () => { action.message.nonce = '2'; });
    const { prepareInputs } = await import('../packages/sdk/src/inputs.js');
    const input = vi.mocked(prepareInputs).mock.calls.at(-1)![1];
    expect(action.message.nonce).toBe('2');
    expect(ethers.verifyTypedData(approved.domain, approved.types, approved.message, input.userSignature)).toBe(humanWallet.address);
    expect(input.actionHash).toBe(ethers.TypedDataEncoder.hashStruct(approved.primaryType, approved.types, approved.message));
    expect(signer.getAddress).not.toHaveBeenCalled();
    expect(signer.signTypedData).not.toHaveBeenCalled();
  });
});


it('recovers approved actual booleans in arbitrary nested structs and arrays', async () => {
  const signer = watchfulSigner();
  await runApprovedFlow({ circuit: 'giwa_attestation', action: BOOLEAN_ACTION }, signer);
  expect(signer.signTypedData).not.toHaveBeenCalled();
  const { prepareInputs } = await import('../packages/sdk/src/inputs.js');
  const input = vi.mocked(prepareInputs).mock.calls.at(-1)![1];
  expect(ethers.verifyTypedData(BOOLEAN_ACTION.domain, BOOLEAN_ACTION.types, BOOLEAN_ACTION.message, input.userSignature)).toBe(humanWallet.address);
  const { hashTypedAction } = await import('../packages/sdk/src/index.js');
  expect(hashTypedAction(BOOLEAN_ACTION).actionHash).toBe(ethers.TypedDataEncoder.hashStruct('Instruction', BOOLEAN_ACTION.types, BOOLEAN_ACTION.message));
});

/**
 * The same rule, one layer down: what the server hands to noir_js.
 *
 * The flow above decides what the WALLET signs. This decides what the PROVER
 * receives, and the two were out of step: the formatter added the action pair
 * only for one hardcoded circuit id, and required one there.
 * `giwa_attestation` takes the same two parameters, so every GIWA request died
 * inside noir_js with "Expected argument `action_hash`, but none was found" —
 * a message that names a circuit input and not the missing branch.
 */
describe('what the prover hands to noir_js', () => {
  const ZERO_32 = Array(32).fill('0x00');

  /** Enough of a CircuitParams to format; the values are shapes, not real proofs. */
  function params(extra: Record<string, unknown> = {}) {
    return {
      signalHash: new Uint8Array(32).fill(0xab),
      merkleRoot: '0x' + 'cd'.repeat(32),
      oprf: { ...STUB_OPRF_INPUTS },
      userAddress: '0x' + '34'.repeat(20),
      userSignature: '0x' + '56'.repeat(32) + '78'.repeat(32) + '1b',
      userPubkeyX: '0x' + '9a'.repeat(32),
      userPubkeyY: '0x' + 'bc'.repeat(32),
      rawTxBytes: Array(120).fill(7),
      txLength: 120,
      attesterPubkeyX: '0x' + 'de'.repeat(32),
      attesterPubkeyY: '0x' + 'f0'.repeat(32),
      merkleProof: ['0x' + '01'.repeat(32), '0x' + '02'.repeat(32)],
      merkleLeafIndex: 0,
      merkleDepth: 2,
      ...extra,
    } as never;
  }

  async function format(circuitId: string, extra: Record<string, unknown> = {}) {
    const { formatAttestationInputs } = await import('../src/prover/inputFormatter.js');
    return formatAttestationInputs(circuitId as never, params(extra));
  }

  /** giwa_attestation v2's statement shape (233 bytes): its formatting tests need one, as Coinbase v2's do. */
  const GIWA_STATEMENT = {
    statement: { clientData: new Uint8Array(233).fill(9), signature: new Uint8Array(64).fill(8), attestedAt: 1_800_000_000 },
  };

  const ACTION_PAIR = {
    domainSeparator: '0x' + 'aa'.repeat(32),
    actionHash: '0x' + 'bb'.repeat(32),
  };

  it('sends the eleven OPRF inputs under the circuit\'s parameter names, and no byte-array scope or nullifier', async () => {
    const inputs = await format(CIRCUIT_IDS.GIWA_ATTESTATION, GIWA_STATEMENT);
    for (const [k, v] of Object.entries(STUB_OPRF_INPUTS)) expect(inputs[k]).toBe(v);
    expect(Array.isArray(inputs.scope)).toBe(false);
    expect(Array.isArray(inputs.nullifier)).toBe(false);
  });

  for (const circuitId of [CIRCUIT_IDS.GIWA_ATTESTATION]) {
    it(`sends ${circuitId} an empty action pair when no action was bound`, async () => {
      const inputs = await format(circuitId, GIWA_STATEMENT);
      expect(inputs.domain_separator).toEqual(ZERO_32);
      expect(inputs.action_hash).toEqual(ZERO_32);
      // The challenge is what was signed, so it must arrive filled.
      expect(inputs.signal_hash).not.toEqual(ZERO_32);
    });

    it(`empties ${circuitId}'s signal hash when an action was bound`, async () => {
      const inputs = await format(circuitId, { ...ACTION_PAIR, ...GIWA_STATEMENT });
      expect(inputs.signal_hash).toEqual(ZERO_32);
      expect(inputs.domain_separator).toEqual(Array(32).fill('0xaa'));
      expect(inputs.action_hash).toEqual(Array(32).fill('0xbb'));
    });

    it(`refuses ${circuitId} half an action`, async () => {
      await expect(format(circuitId, { domainSeparator: ACTION_PAIR.domainSeparator, ...GIWA_STATEMENT }))
        .rejects.toThrow(/both domain_separator and action_hash/);
    });
  }

  /*
   * coinbase_attestation v2 CARRIES the action parameters (GIWA's six public
   * inputs) and core 0.4.0-beta.1 marks it 'optional': without an action the
   * pair goes in as zeros, with one signal_hash is zero. It also needs the
   * server-signed revocation statement, with the App Attest inputs all zero.
   */
  describe('coinbase_attestation v2', () => {
    const STATEMENT = {
      statement: { clientData: new Uint8Array(225).fill(9), signature: new Uint8Array(64).fill(8), attestedAt: 1_800_000_000 },
    };

    it('sends an empty action pair and the signed signal hash', async () => {
      const inputs = await format(CIRCUIT_IDS.COINBASE_ATTESTATION, STATEMENT);
      expect(inputs.domain_separator).toEqual(ZERO_32);
      expect(inputs.action_hash).toEqual(ZERO_32);
      expect(inputs.signal_hash).not.toEqual(ZERO_32);
    });

    it('sends the statement as the server kind with every App Attest input zero', async () => {
      const inputs = await format(CIRCUIT_IDS.COINBASE_ATTESTATION, STATEMENT) as Record<string, unknown>;
      expect(inputs.signer_kind).toBe('2');
      expect(inputs.attested_at).toBe('1800000000');
      expect(inputs.client_data).toEqual(Array(225).fill('0x09'));
      expect(inputs.statement_sig).toEqual(Array(64).fill('0x08'));
      expect(inputs.credential_tbs).toEqual(Array(1000).fill('0x00'));
      expect(inputs.credential_sig).toEqual(Array(96).fill('0x00'));
      expect(inputs.att_auth_data).toEqual(Array(256).fill('0x00'));
      expect(inputs.att_client_data_hash).toEqual(ZERO_32);
      expect(inputs.assertion_auth_data).toEqual(Array(128).fill('0x00'));
      expect([inputs.credential_tbs_len, inputs.att_auth_data_len, inputs.assertion_auth_data_len]).toEqual(['0', '0', '0']);
    });

    it('refuses to format without the statement', async () => {
      await expect(format(CIRCUIT_IDS.COINBASE_ATTESTATION)).rejects.toThrow(/server-signed revocation statement/);
    });

    it('refuses KYC\'s 225-byte statement for giwa_attestation v2 (233 bytes), and a missing one', async () => {
      await expect(format(CIRCUIT_IDS.GIWA_ATTESTATION, STATEMENT)).rejects.toThrow(/client_data is 225 bytes, expected 233/);
      await expect(format(CIRCUIT_IDS.GIWA_ATTESTATION)).rejects.toThrow(/server-signed revocation statement/);
    });

    it('sends giwa_attestation v2 its 233-byte statement as the server kind with attested_at', async () => {
      const inputs = await format(CIRCUIT_IDS.GIWA_ATTESTATION, GIWA_STATEMENT);
      expect(inputs.client_data).toEqual(Array(233).fill('0x09'));
      expect(inputs.signer_kind).toBe('2');
      expect(inputs.statement_sig).toEqual(Array(64).fill('0x08'));
      expect(inputs.attested_at).toBe('1800000000');
    });

    it('refuses a malformed statement', async () => {
      await expect(format(CIRCUIT_IDS.COINBASE_ATTESTATION, { statement: { ...STATEMENT.statement, clientData: new Uint8Array(224) } }))
        .rejects.toThrow(/client_data is 224 bytes/);
      await expect(format(CIRCUIT_IDS.COINBASE_ATTESTATION, { statement: { ...STATEMENT.statement, signature: new Uint8Array(65) } }))
        .rejects.toThrow(/statement_sig is 65 bytes/);
      await expect(format(CIRCUIT_IDS.COINBASE_ATTESTATION, { statement: { ...STATEMENT.statement, attestedAt: 0 } }))
        .rejects.toThrow(/Invalid attested_at/);
    });

    it('binds an action: the pair is sent and signal_hash is zero', async () => {
      const inputs = await format(CIRCUIT_IDS.COINBASE_ATTESTATION, { ...STATEMENT, ...ACTION_PAIR });
      expect(inputs.signal_hash).toEqual(ZERO_32);
      expect(inputs.domain_separator).not.toEqual(ZERO_32);
      expect(inputs.action_hash).not.toEqual(ZERO_32);
    });
  });

  /*
   * coinbase_country_attestation v2 (circuits coinbase-country-attestation-v2)
   * is KYC v2 with v1's country list: the same action pair (optional in
   * core), the same server statement with every App Attest input zero, and a
   * 227-byte client_data -- KYC's 225 plus the attested country.
   */
  describe('coinbase_country_attestation v2', () => {
    const COUNTRY = { countryList: ['US', 'KR'], countryListLength: 2, isIncluded: true };
    const STATEMENT = {
      statement: { clientData: new Uint8Array(227).fill(9), signature: new Uint8Array(64).fill(8), attestedAt: 1_800_000_000 },
    };
    const id = CIRCUIT_IDS.COINBASE_COUNTRY_ATTESTATION;

    it('sends an empty action pair, the signed signal hash and the country list', async () => {
      const inputs = await format(id, { ...COUNTRY, ...STATEMENT });
      expect(inputs.domain_separator).toEqual(ZERO_32);
      expect(inputs.action_hash).toEqual(ZERO_32);
      expect(inputs.signal_hash).not.toEqual(ZERO_32);
      expect(inputs.country_list).toEqual([['0x55', '0x53'], ['0x4b', '0x52'], ...Array(8).fill(['0x00', '0x00'])]);
      expect(inputs.country_list_length).toBe('2');
      expect(inputs.is_included).toBe(true);
    });

    it('sends the 227-byte statement as the server kind with every App Attest input zero', async () => {
      const inputs = await format(id, { ...COUNTRY, ...STATEMENT }) as Record<string, unknown>;
      expect(inputs.signer_kind).toBe('2');
      expect(inputs.attested_at).toBe('1800000000');
      expect(inputs.client_data).toEqual(Array(227).fill('0x09'));
      expect(inputs.credential_tbs).toEqual(Array(1000).fill('0x00'));
      expect([inputs.credential_tbs_len, inputs.att_auth_data_len, inputs.assertion_auth_data_len]).toEqual(['0', '0', '0']);
    });

    it("refuses KYC's 225-byte statement and a missing one", async () => {
      await expect(format(id, { ...COUNTRY, statement: { ...STATEMENT.statement, clientData: new Uint8Array(225) } }))
        .rejects.toThrow(/client_data is 225 bytes, expected 227/);
      await expect(format(id, COUNTRY)).rejects.toThrow(/server-signed revocation statement/);
    });

    it('binds an action: the pair is sent and signal_hash is zero', async () => {
      const inputs = await format(id, { ...COUNTRY, ...STATEMENT, ...ACTION_PAIR });
      expect(inputs.signal_hash).toEqual(ZERO_32);
      expect(inputs.domain_separator).toEqual(Array(32).fill('0xaa'));
      expect(inputs.action_hash).toEqual(Array(32).fill('0xbb'));
    });

    it.each([
      ['an empty list', { countryList: [], countryListLength: 0 }, /1 to 10 codes/],
      ['11 codes', { countryList: Array(11).fill('US'), countryListLength: 11 }, /1 to 10 codes/],
      ['a length that is not the list', { countryList: ['US'], countryListLength: 2 }, /1 to 10 codes/],
      ['lowercase', { countryList: ['kr'], countryListLength: 1 }, /not two letters A-Z/],
      ['three letters', { countryList: ['KOR'], countryListLength: 1 }, /not two letters A-Z/],
      ['Korean', { countryList: ['한국'], countryListLength: 1 }, /not two letters A-Z/],
    ])('refuses %s', async (_name, list, error) => {
      await expect(format(id, { ...COUNTRY, ...list, ...STATEMENT })).rejects.toThrow(error);
    });

    it('accepts exactly 10 codes', async () => {
      const inputs = await format(id, { ...COUNTRY, countryList: Array(10).fill('KR'), countryListLength: 10, ...STATEMENT });
      expect(inputs.country_list_length).toBe('10');
    });
  });
});
