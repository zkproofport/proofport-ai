/**
 * The OPRF step inside the SDK's flows, against simulated networks whose key
 * is pinned for 'local' (the tables are mocked here only; oprfMirror.test.ts
 * holds the real rows): a request-proof network for the wallet circuits, as
 * staging has, and an api-key network for dojang_playground. Checks the ORDER
 * that protects the user: names and the service's environment are checked
 * before the wallet signs anything, a production service is refused before
 * any signature, socket or payment, and on a request-proof network the
 * wallet signs the OPRF request, the service proves it (its real input check,
 * src/oprf/requestAuth.ts, runs on what the SDK sends), and the proof's
 * public inputs are checked before any node sees the request.
 */
import { describe, it, expect, vi, afterEach } from 'vitest';
import { ethers } from 'ethers';

const sims = await vi.hoisted(async () => {
  const { simulatedNetwork } = await import('./helpers/oprfSimulatedNetwork.js');
  const secret = 0xabcdef0123456789n;
  const seen: unknown[] = [];
  const refuseWith: { next: { code: number; reason: string } | null } = { next: null };
  return {
    api: simulatedNetwork({ secret }),
    proof: simulatedNetwork({
      secret,
      auth: { kind: 'request-proof', version: 'request-auth-v1', proofType: 'sim-proof-type' },
      checkAuth: auth => { seen.push(auth); return refuseWith.next; },
    }),
    seen,
    refuseWith,
  };
});

vi.mock('../packages/sdk/src/oprf/networks.js', async importOriginal => {
  const real = await importOriginal<typeof import('../packages/sdk/src/oprf/networks.js')>();
  return {
    ...real,
    getOprfNetwork: (env: unknown, circuit: unknown) => {
      const row = real.getOprfNetwork(env === 'local' ? 'staging' : env, circuit); // same refusals
      if (env !== 'local') return row;
      return row.auth.kind === 'request-proof' ? sims.proof.network : sims.api.network;
    },
  };
});
vi.mock('../packages/sdk/src/oprf/keyHashes.js', async importOriginal => {
  const real = await importOriginal<typeof import('../packages/sdk/src/oprf/keyHashes.js')>();
  const { oprfKeyHash } = await import('@zkproofport-app/core/oprf');
  const simHash = oprfKeyHash(sims.api.publicKey);
  return {
    ...real,
    getPinnedOprfKeyHash: (env: unknown, circuit: unknown) => {
      const hash = real.getPinnedOprfKeyHash(env === 'local' ? 'staging' : env, circuit); // same refusals
      return env === 'local' ? simHash : hash;
    },
  };
});

const { evaluateOprf, checkPreparedOprf, prepareOprf, OPRF_INPUT_KEYS, OPRF_REQUEST_VALIDITY_SECONDS, expectedRequestAuthPublicInputs } = await import('../packages/sdk/src/oprf/index.js');
const { readRequestProofBody, RequestProofRefusal, REQUEST_PROOF_REFUSAL_STATUS } = await import('../src/oprf/requestAuth.js');
const { prepareHumanPassportInputs } = await import('../packages/sdk/src/inputs.js');
const { generateProof } = await import('../packages/sdk/src/flow.js');
const { fromPrivateKey } = await import('../packages/sdk/src/signer.js');
const { requestSignalHash } = await import('../packages/sdk/src/inputs.js');

const wallet = ethers.Wallet.createRandom();
const signer = fromPrivateKey(wallet.privateKey);

const sim = sims.api;

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  sims.seen.length = 0;
  sims.refuseWith.next = null;
});

const NOW = 1_800_000_000;
const PROOF = '0x' + 'c3'.repeat(9152);

/**
 * The proving service, in-process: GET /api/v1/oprf answers `environment`;
 * POST /api/v1/oprf/request-proof runs the server's own input check
 * (readRequestProofBody) on what the SDK sent and answers a proof with the
 * public inputs that check expects -- or what `tamper` makes of them.
 */
function service(environment: string, tamper: (body: Record<string, unknown>) => Record<string, unknown> = b => b) {
  const bodies: Record<string, unknown>[] = [];
  const fetchSpy = vi.fn(async (url: string, init?: { method?: string; body?: string }) => {
    if (url.endsWith('/api/v1/oprf')) return new Response(JSON.stringify({ environment }), { status: 200 });
    if (url.endsWith('/api/v1/oprf/request-proof') && init?.method === 'POST') {
      const body = JSON.parse(init.body!);
      bodies.push(body);
      try {
        const checked = readRequestProofBody('staging', body, NOW);
        return new Response(JSON.stringify(tamper({ version: 'request-auth-v1', proof: PROOF, publicInputs: checked.expectedPublicInputs })), { status: 200 });
      } catch (e) {
        if (!(e instanceof RequestProofRefusal)) throw e;
        return new Response(JSON.stringify({ error: e.code, message: e.message }), { status: REQUEST_PROOF_REFUSAL_STATUS[e.code] });
      }
    }
    throw new Error(`unexpected request ${url}`);
  });
  vi.stubGlobal('fetch', fetchSpy);
  return { fetchSpy, bodies };
}

const proofWebSocket = sims.proof.factory;
const authorize = (s = signer) => ({ config: { baseUrl: 'https://svc.test' }, signer: s, now: () => NOW });

describe('evaluateOprf end to end (simulated network, local)', () => {
  it('returns 11 values that re-verify, and a fresh beta each time with the same nullifier', async () => {
    service('local');
    const args = { environment: 'local' as const, circuitId: 'human_passport_score', address: wallet.address, domainName: 'app.example.com', scopeName: 'vote 2026', webSocket: proofWebSocket, timeoutMs: 500, authorize: authorize() };
    const a = await evaluateOprf(args);
    const b = await evaluateOprf(args);
    expect(Object.keys(a).sort()).toEqual([...OPRF_INPUT_KEYS].sort());
    expect(a.nullifier).toBe(b.nullifier);
    expect(a.oprf_beta).not.toBe(b.oprf_beta);
    const prepared = { environment: 'local' as const, circuitId: 'human_passport_score', address: wallet.address, oprfDomain: 'app.example.com', scope: 'vote 2026', inputs: a };
    expect(checkPreparedOprf(prepared, { circuitId: 'human_passport_score', address: wallet.address, scope: 'vote 2026' })).toEqual(a);
  });

  it('another domain or scope gives another nullifier for the same wallet', async () => {
    service('local');
    const base = { environment: 'local' as const, circuitId: 'coinbase_attestation', address: wallet.address, webSocket: proofWebSocket, timeoutMs: 500, authorize: authorize() };
    const x = await evaluateOprf({ ...base, domainName: 'a.example', scopeName: 's' });
    const y = await evaluateOprf({ ...base, domainName: 'b.example', scopeName: 's' });
    const z = await evaluateOprf({ ...base, domainName: 'a.example', scopeName: 't' });
    const swapped = await evaluateOprf({ ...base, domainName: 's', scopeName: 'a.example' });
    expect(new Set([x.nullifier, y.nullifier, z.nullifier, swapped.nullifier]).size).toBe(4);
  });

  it('staging pins the real staging key: the simulated network\'s answer is refused', async () => {
    service('staging');
    await expect(evaluateOprf({
      environment: 'staging', circuitId: 'coinbase_attestation', address: wallet.address, domainName: 'a', scopeName: 'b',
      webSocket: url => sims.proof.factory(url.replace(/^wss:\/\/eu\.node(\d)\.test\.starter\.oprf\.taceo\.network/, 'wss://node$1.sim.test')),
      timeoutMs: 500, authorize: authorize(),
    })).rejects.toThrow(/not the pinned/);
  });

  it('staging dojang_playground stays on the public test network key: the simulated answer is refused there too, with no signature asked', async () => {
    vi.stubGlobal('fetch', vi.fn(() => { throw new Error('no request proof on an api-key network'); }));
    const sign = vi.spyOn(signer, 'signTypedData');
    await expect(evaluateOprf({
      environment: 'staging', circuitId: 'dojang_playground', address: wallet.address, domainName: 'a', scopeName: 'b',
      webSocket: url => sims.api.factory(url.replace(/^wss:\/\/node(\d)\.eu\.test\.oprf\.taceo\.network/, 'wss://node$1.sim.test')),
      timeoutMs: 500,
    })).rejects.toThrow(/not the pinned/);
    expect(sign).not.toHaveBeenCalled();
  });

  it('feeds prepareHumanPassportInputs, which spreads the 11 values and no keccak scope/nullifier', async () => {
    service('local');
    const inputs = await evaluateOprf({ environment: 'local', circuitId: 'human_passport_score', address: wallet.address, domainName: 'app.example.com', scopeName: 'vote', webSocket: proofWebSocket, timeoutMs: 500, authorize: authorize() });
    const requestId = '3f2b8c1e-9d4a-4f6b-8e2c-1a7d5b9c0e4f';
    const signature = await wallet.signMessage(requestSignalHash('human_passport_score', 'vote', requestId, false));
    const out = prepareHumanPassportInputs({
      userAddress: wallet.address, userSignature: signature, scope: 'vote', minScore: 20, chain: 8453, requestId,
      oprf: { environment: 'local', circuitId: 'human_passport_score', address: wallet.address, oprfDomain: 'app.example.com', scope: 'vote', inputs },
    });
    for (const k of OPRF_INPUT_KEYS) expect((out as unknown as Record<string, string>)[k]).toBe(inputs[k]);
    expect(out).not.toHaveProperty('scope_bytes');
    // An evaluation for another scope is refused.
    expect(() => prepareHumanPassportInputs({
      userAddress: wallet.address, userSignature: signature, scope: 'vote', minScore: 20, chain: 8453, requestId,
      oprf: { environment: 'local', circuitId: 'human_passport_score', address: wallet.address, oprfDomain: 'app.example.com', scope: 'other', inputs },
    })).toThrow(/made for scope/);
    // ...and a missing one.
    expect(() => prepareHumanPassportInputs({
      userAddress: wallet.address, userSignature: signature, scope: 'vote', minScore: 20, chain: 8453, requestId,
      oprf: undefined as never,
    })).toThrow(/missing: call prepareOprf/);
  });
});

describe('generateProof: what is refused before the wallet signs', () => {
  const config = { baseUrl: 'https://svc.test' };

  it.each([
    ['no oprfDomain', { circuit: 'coinbase_kyc' as const, scope: 's' }, /oprfDomain is required/],
    ['empty oprfDomain', { circuit: 'giwa_attestation' as const, scope: 's', oprfDomain: '' }, /empty/],
    ['whitespace-only oprfDomain is a name, but a newline is not', { circuit: 'coinbase_kyc' as const, scope: 's', oprfDomain: '\n' }, /control-character/],
    ['a scope the OPRF network refuses (257 bytes)', { circuit: 'coinbase_kyc' as const, scope: 'x'.repeat(257), oprfDomain: 'a' }, /too-long/],
    ['oprfDomain on OIDC', { circuit: 'oidc_domain' as const, scope: 's', oprfDomain: 'a', jwt: 'x.y.z' }, /applies to wallet circuits/],
  ])('%s', async (_l, params, re) => {
    const fetchSpy = vi.fn();
    vi.stubGlobal('fetch', fetchSpy);
    const sign = vi.spyOn(signer, 'signMessage');
    await expect(generateProof(config, { attestation: signer }, params as never)).rejects.toThrow(re);
    expect(sign).not.toHaveBeenCalled();
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('an action with no oprfDomain is refused before a human is asked to approve anything', async () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal('fetch', fetchSpy);
    const action = {
      domain: { name: 'Vault', version: '1', chainId: 8453, verifyingContract: '0x' + '11'.repeat(20) },
      types: { Deposit: [{ name: 'amount', type: 'uint256' }] }, primaryType: 'Deposit', message: { amount: '1' },
    };
    await expect(generateProof(config, { attestation: signer }, { circuit: 'giwa_attestation', scope: 's', action }))
      .rejects.toThrow(/oprfDomain is required/);
    // No approval was created: that is a request to the service.
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('a production service is refused by name: no signature, no socket, no challenge, no payment', async () => {
    const fetchSpy = vi.fn(async (url: string) => {
      if (url.endsWith('/api/v1/oprf')) return new Response(JSON.stringify({ environment: 'production' }), { status: 200 });
      throw new Error(`unexpected request ${url}`);
    });
    vi.stubGlobal('fetch', fetchSpy);
    const sign = vi.spyOn(signer, 'signMessage');
    await expect(generateProof(config, { attestation: signer }, { circuit: 'coinbase_kyc', scope: 's', oprfDomain: 'app.example.com' }))
      .rejects.toThrow(/No OPRF network is registered for the 'production' environment/);
    expect(sign).not.toHaveBeenCalled();
    expect(fetchSpy.mock.calls.map(c => c[0])).toEqual(['https://svc.test/api/v1/oprf']);
  });

  it('a service that names no environment is refused before signing', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ error: 'OPRF_NOT_CONFIGURED', message: 'OPRF_ENVIRONMENT is not set' }), { status: 503 })));
    const sign = vi.spyOn(signer, 'signMessage');
    await expect(generateProof(config, { attestation: signer }, { circuit: 'human_passport', scope: 's', oprfDomain: 'a', minScore: 20, chain: 8453 }))
      .rejects.toThrow(/OPRF_ENVIRONMENT is not set/);
    expect(sign).not.toHaveBeenCalled();
  });
});

describe('request-proof network: the wallet signs, the service proves, the SDK checks', () => {
  const args = () => ({
    environment: 'local' as const, circuitId: 'coinbase_attestation', address: wallet.address,
    domainName: '한국어 도메인.example', scopeName: 'vote 🔐 2026', webSocket: proofWebSocket, timeoutMs: 500, authorize: authorize(),
  });

  it('signs the EIP-712 OprfRequest once, sends the server a body its own check accepts, and gives the nodes exactly that request', async () => {
    const { fetchSpy, bodies } = service('local');
    const sign = vi.spyOn(signer, 'signTypedData');
    const out = await evaluateOprf(args());
    expect(sign).toHaveBeenCalledOnce();
    const [domain, types, message] = sign.mock.calls[0];
    expect(domain).toEqual({ name: 'TACEO:OPRF', version: '1' });
    expect(Object.keys(types)).toEqual(['OprfRequest']);
    expect(message).toEqual({ statement: 'TACEO:OPRF Request', domainName: '한국어 도메인.example', scopeName: 'vote 🔐 2026', deadline: NOW + OPRF_REQUEST_VALIDITY_SECONDS });
    expect(fetchSpy.mock.calls.map(c => c[0])).toEqual(['https://svc.test/api/v1/oprf/request-proof']);
    expect(bodies).toHaveLength(1);
    expect(Object.keys(bodies[0]).sort()).toEqual(['address', 'beta', 'blindedQuery', 'circuit', 'deadline', 'domainName', 'scopeName', 'signature'].sort());
    expect(bodies[0]).toMatchObject({ circuit: 'coinbase_attestation', address: wallet.address, deadline: NOW + 540, beta: out.oprf_beta });
    expect(sims.seen.length).toBeGreaterThanOrEqual(2);
    for (const auth of sims.seen) {
      expect(auth).toEqual({
        proofType: 'sim-proof-type', version: 'request-auth-v1',
        domainName: '한국어 도메인.example', scopeName: 'vote 🔐 2026', deadline: NOW + 540, proof: PROOF,
      });
    }
  });

  it('the same wallet and names give the same nullifier across two requests, with a fresh beta and signature each', async () => {
    const { bodies } = service('local');
    const a = await evaluateOprf(args());
    const b = await evaluateOprf(args());
    expect(a.nullifier).toBe(b.nullifier);
    expect(a.oprf_beta).not.toBe(b.oprf_beta);
    expect(bodies[0].blindedQuery).not.toEqual(bodies[1].blindedQuery);
  });

  it('without a signer: refused naming the wallet, before the service or any node is asked', async () => {
    const { fetchSpy } = service('local');
    const opened = sims.proof.log.opened.length;
    await expect(evaluateOprf({ ...args(), authorize: undefined })).rejects.toThrow(new RegExp(`wallet ${wallet.address} signs it`));
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(sims.proof.log.opened.length).toBe(opened);
  });

  it('an api-key network refuses a signer (nothing is signed for nothing)', async () => {
    const sign = vi.spyOn(signer, 'signTypedData');
    await expect(evaluateOprf({ ...args(), circuitId: 'dojang_playground', webSocket: sims.api.factory })).rejects.toThrow(/takes no signed request/);
    expect(sign).not.toHaveBeenCalled();
  });

  /*
   * A human approval: the approving wallet signed the OprfRequest in the
   * approval session, and the SDK uses that signature instead of asking a
   * local signer. Checked before the service or a node is asked.
   */
  describe('an OprfRequest signed earlier, in a human approval', () => {
    const D = '한국어 도메인.example', S = 'vote 🔐 2026';
    async function presign(w: ethers.Wallet = wallet, deadline = NOW + 300, names: { d?: string; s?: string } = {}) {
      const { oprfRequestTypedData } = await import('@zkproofport-app/core/oprf');
      // Typed data is built at a clock the deadline fits (as the approval page did when it signed); the SDK's clock is NOW.
      const t = oprfRequestTypedData({ domainName: names.d ?? D, scopeName: names.s ?? S, deadline, nowSeconds: deadline - 300 });
      return { signature: await w.signTypedData(t.domain, { OprfRequest: [...t.types.OprfRequest] }, t.message), deadline };
    }
    const presigned = (p: { signature: string; deadline: number }) => ({ config: { baseUrl: 'https://svc.test' }, presigned: p, now: () => NOW });

    it('uses it as signed: no wallet prompt, the service and the nodes see its deadline', async () => {
      const { bodies } = service('local');
      const sign = vi.spyOn(signer, 'signTypedData');
      const p = await presign();
      await evaluateOprf({ ...args(), authorize: presigned(p) });
      expect(sign).not.toHaveBeenCalled();
      expect(bodies[0]).toMatchObject({ deadline: NOW + 300, signature: p.signature });
      for (const auth of sims.seen) expect(auth).toMatchObject({ deadline: NOW + 300 });
    });

    it('prepareOprf takes it in place of a signer', async () => {
      service('local');
      const p = await presign();
      const out = await prepareOprf({ baseUrl: 'https://svc.test' }, {
        circuitId: 'coinbase_attestation', address: wallet.address, oprfDomain: D, scope: S, oprfRequest: p, webSocket: proofWebSocket, timeoutMs: 500, now: () => NOW,
      });
      expect(out.inputs.nullifier).toMatch(/^0x[0-9a-f]{64}$/);
    });

    it.each([
      ['30 s left (the least usable is 30)', NOW + 30, null],
      ['29 s left', NOW + 29, /can no longer be used .*29 s left.*new approval/],
      ['passed', NOW - 1, /can no longer be used .*has passed/],
      ['beyond the 600 s window', NOW + 601, /more than 600 s ahead/],
    ] as const)('deadline %s', async (_n, deadline, error) => {
      const { fetchSpy } = service('local');
      const p = await presign(wallet, deadline);
      const run = evaluateOprf({ ...args(), authorize: presigned(p) });
      if (error === null) { await expect(run).resolves.toBeDefined(); return; }
      await expect(run).rejects.toThrow(error);
      expect(fetchSpy).not.toHaveBeenCalled();
    });

    it.each([
      ['another wallet', () => presign(ethers.Wallet.createRandom())],
      ['another domain', () => presign(wallet, NOW + 300, { d: 'other.example' })],
      ['another scope', () => presign(wallet, NOW + 300, { s: 'other' })],
    ])('signed by or for %s: refused naming the signer, before the service is asked', async (_n, make) => {
      const { fetchSpy } = service('local');
      await expect(evaluateOprf({ ...args(), authorize: presigned(await make()) })).rejects.toThrow(/approval's OPRF request was signed by .*, not /);
      expect(fetchSpy).not.toHaveBeenCalled();
    });

    it('a malformed signature is refused before anything is recovered or sent', async () => {
      const { fetchSpy } = service('local');
      await expect(evaluateOprf({ ...args(), authorize: presigned({ signature: '0x1234', deadline: NOW + 300 }) })).rejects.toThrow(/not 65 bytes/);
      expect(fetchSpy).not.toHaveBeenCalled();
    });
  });

  it('a signer for another wallet: its signature does not recover to the wallet, refused before the service is asked', async () => {
    const { fetchSpy } = service('local');
    const other = fromPrivateKey(ethers.Wallet.createRandom().privateKey);
    await expect(evaluateOprf({ ...args(), authorize: authorize(other) })).rejects.toThrow(/signed by .*, not /);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it.each([
    ['another version', (b: Record<string, unknown>) => ({ ...b, version: 'request-auth-v2' }), /version "request-auth-v2"/],
    ['a short proof', (b: Record<string, unknown>) => ({ ...b, proof: '0x' + 'c3'.repeat(9151) }), /9152 bytes/],
    ['an uppercase proof', (b: Record<string, unknown>) => ({ ...b, proof: '0x' + 'C3'.repeat(9152) }), /9152 bytes/],
    ['35 public inputs', (b: Record<string, unknown>) => ({ ...b, publicInputs: (b.publicInputs as string[]).slice(1) }), /36 public inputs/],
    ['a different blinded x', (b: Record<string, unknown>) => {
      const p = [...(b.publicInputs as string[])]; p[34] = '0x' + '00'.repeat(32); return { ...b, publicInputs: p };
    }, /public input 34/],
    ['a digest byte changed', (b: Record<string, unknown>) => {
      const p = [...(b.publicInputs as string[])]; p[0] = '0x' + (BigInt(p[0]) ^ 1n).toString(16).padStart(64, '0'); return { ...b, publicInputs: p };
    }, /public input 0/],
  ])('a service answering %s is refused before any node sees the request', async (_l, tamper, re) => {
    service('local', tamper);
    const opened = sims.proof.log.opened.length;
    await expect(evaluateOprf(args())).rejects.toThrow(re);
    expect(sims.proof.log.opened.length).toBe(opened);
  });

  /*
   * A busy or rate-limited service: 429/503 with a Retry-After of 1-60 s is
   * waited out at most twice, and only while the signed request stays usable
   * for 30 s past the wait. Waits are recorded instead of slept (timers of a
   * second or more; the simulated nodes use shorter ones).
   */
  describe('a 429 or 503 with Retry-After', () => {
    const realSetTimeout = globalThis.setTimeout;
    function busyFirst(answers: Array<{ status: number; retryAfter?: string }>) {
      const { fetchSpy } = service('local');
      const real = fetchSpy.getMockImplementation()!;
      const queue = [...answers];
      const posts: number[] = [];
      vi.stubGlobal('fetch', vi.fn(async (url: string, init?: { method?: string; body?: string }) => {
        if (url.endsWith('/api/v1/oprf/request-proof')) {
          posts.push(posts.length);
          const next = queue.shift();
          if (next) {
            const headers: Record<string, string> = next.retryAfter === undefined ? {} : { 'retry-after': next.retryAfter };
            return new Response(JSON.stringify({ error: next.status === 429 ? 'RATE_LIMITED' : 'PROVER_BUSY', message: 'slow down' }), { status: next.status, headers });
          }
        }
        return real(url, init);
      }));
      const waited: number[] = [];
      vi.spyOn(globalThis, 'setTimeout').mockImplementation(((fn: () => void, ms?: number) => {
        if ((ms ?? 0) >= 1000) { waited.push(ms!); return realSetTimeout(fn, 0); }
        return realSetTimeout(fn, ms);
      }) as never);
      return { posts, waited };
    }

    it('waits the named seconds and asks again; the proof then goes through', async () => {
      const { posts, waited } = busyFirst([{ status: 429, retryAfter: '7' }]);
      const out = await evaluateOprf(args());
      expect(out.nullifier).toMatch(/^0x[0-9a-f]{64}$/);
      expect(posts).toHaveLength(2);
      expect(waited).toEqual([7000]);
    });

    it('a 503 PROVER_BUSY with Retry-After is waited out the same way', async () => {
      const { posts, waited } = busyFirst([{ status: 503, retryAfter: '5' }]);
      await evaluateOprf(args());
      expect(posts).toHaveLength(2);
      expect(waited).toEqual([5000]);
    });

    it('waits at most twice: a third 429 is reported, after three requests', async () => {
      const { posts, waited } = busyFirst([1, 2, 3].map(() => ({ status: 429, retryAfter: '60' })));
      await expect(evaluateOprf(args())).rejects.toThrow(/refused the OPRF request proof \(429\): RATE_LIMITED: slow down/);
      expect(posts).toHaveLength(3);
      expect(waited).toEqual([60000, 60000]);
    });

    it.each([
      ['no Retry-After', undefined],
      ['Retry-After 0', '0'],
      ['Retry-After 61 (over the cap)', '61'],
      ['Retry-After as an HTTP date', 'Wed, 21 Oct 2026 07:28:00 GMT'],
      ['Retry-After fractional', '1.5'],
      ['Retry-After negative', '-1'],
      ['Retry-After empty', ''],
    ])('%s: reported at once, no wait', async (_l, retryAfter) => {
      const { posts, waited } = busyFirst([{ status: 429, retryAfter }]);
      await expect(evaluateOprf(args())).rejects.toThrow(/\(429\): RATE_LIMITED/);
      expect(posts).toHaveLength(1);
      expect(waited).toEqual([]);
    });

    it('another refusal (400) with a Retry-After is not retried', async () => {
      const { posts, waited } = busyFirst([{ status: 400, retryAfter: '5' }]);
      await expect(evaluateOprf(args())).rejects.toThrow(/\(400\)/);
      expect(posts).toHaveLength(1);
      expect(waited).toEqual([]);
    });

    it('a wait that would leave the signed request under 30 s is not taken; exactly 30 s is', async () => {
      const { oprfRequestTypedData } = await import('@zkproofport-app/core/oprf');
      const D = '한국어 도메인.example', S = 'vote 🔐 2026';
      const signed = async (deadline: number) => {
        const t = oprfRequestTypedData({ domainName: D, scopeName: S, deadline, nowSeconds: deadline - 300 });
        return { config: { baseUrl: 'https://svc.test' }, presigned: { signature: await wallet.signTypedData(t.domain, { OprfRequest: [...t.types.OprfRequest] }, t.message), deadline }, now: () => NOW };
      };
      const short = busyFirst([{ status: 429, retryAfter: '11' }]);
      await expect(evaluateOprf({ ...args(), authorize: await signed(NOW + 40) })).rejects.toThrow(/\(429\)/);
      expect(short.posts).toHaveLength(1);
      expect(short.waited).toEqual([]);
      vi.restoreAllMocks();
      const edge = busyFirst([{ status: 429, retryAfter: '10' }]);
      await evaluateOprf({ ...args(), authorize: await signed(NOW + 40) });
      expect(edge.posts).toHaveLength(2);
      expect(edge.waited).toEqual([10000]);
    });
  });

  it('a service refusal is reported with its code, and no node is asked', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ error: 'PROVER_BUSY', message: 'Too many' }), { status: 503 })));
    const opened = sims.proof.log.opened.length;
    await expect(evaluateOprf(args())).rejects.toThrow(/refused the OPRF request proof \(503\): PROVER_BUSY: Too many/);
    expect(sims.proof.log.opened.length).toBe(opened);
  });

  it('an unreachable service is named', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => { throw new Error('ECONNREFUSED'); }));
    await expect(evaluateOprf(args())).rejects.toThrow(/Could not reach https:\/\/svc\.test\/api\/v1\/oprf\/request-proof .*ECONNREFUSED/);
  });

  it('nodes refusing the request proof (4506) fail the evaluation naming it', async () => {
    service('local');
    sims.refuseWith.next = { code: 4506, reason: 'request proof does not verify' };
    await expect(evaluateOprf(args())).rejects.toThrow(/4506/);
  });

  it('prepareOprf: no signer, or a signer for another wallet, is refused naming the wallet before the service proves anything', async () => {
    const { bodies } = service('local');
    const base = { circuitId: 'coinbase_attestation', address: wallet.address, oprfDomain: 'a.example', scope: 's', webSocket: proofWebSocket, timeoutMs: 500, now: () => NOW };
    await expect(prepareOprf({ baseUrl: 'https://svc.test' }, base)).rejects.toThrow(new RegExp(`needs wallet ${wallet.address} to sign its OPRF request, and no signer`));
    const other = fromPrivateKey(ethers.Wallet.createRandom().privateKey);
    await expect(prepareOprf({ baseUrl: 'https://svc.test' }, { ...base, signer: other })).rejects.toThrow(/but the signer given is/);
    expect(bodies).toHaveLength(0);
    const ok = await prepareOprf({ baseUrl: 'https://svc.test' }, { ...base, signer });
    expect(ok.environment).toBe('local');
    expect(bodies).toHaveLength(1);
  });

  it('the public inputs the SDK expects equal the server\'s for the same request (one definition of the layout each side)', () => {
    const blindedQuery = { x: '0x' + '01'.padStart(64, '0'), y: '0x' + '02'.padStart(64, '0') };
    const sdk = expectedRequestAuthPublicInputs({ domainName: 'zkproofport.app', scopeName: 'e2e-scope', deadline: 2_000_000_000, blindedQuery });
    // REQUEST-VERIFIER.md test vector: digest("zkproofport.app", "e2e-scope", 2000000000).
    const digest = '91cf9f764efd834900180e9e893f086af4539a44b1506082ec6b7165539918a9';
    expect(sdk.slice(0, 32)).toEqual(Array.from({ length: 32 }, (_, i) => '0x' + digest.slice(2 * i, 2 * i + 2).padStart(64, '0')));
    expect(sdk[32]).toBe('0x18710bf90bfc93f0c5e493223ae90dd38acb94ecce696da5005658255fed19cc');
    expect(sdk.slice(34)).toEqual([blindedQuery.x, blindedQuery.y]);
  });
});
