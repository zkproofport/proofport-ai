import { ethers } from 'ethers';
import type {
  ClientConfig,
  CircuitId,
  ProofParams,
  ProofResult,
  StepResult,
} from './types.js';
import { CIRCUIT_NAME_MAP } from './types.js';
import { requestChallenge } from './session.js';
import { signPayment } from './payment.js';
import { prepareInputs, prepareHumanPassportInputs, requestSignalHash } from './inputs.js';
import { resolveRequestId } from './signalHash.js';
import { prepareOprf, requireOprfScope, resolveOprfDomain } from './oprf/index.js';
import type { OprfEnvironment } from './oprf/keyHashes.js';
import { prepareOidcPayload } from './oidc-inputs.js';
import type { OidcProvePayload } from './oidc-inputs.js';
import { submitProof, submitEncryptedProof } from './prove.js';
import type { ProofportSigner } from './signer.js';
import type { PaymentWallet } from './types.js';
import { CIRCUITS } from './constants.js';
import { hashTypedAction } from './action.js';
import { CIRCUIT_IDS, PROVABLE_CIRCUIT_IDS, circuitBindsAction } from './circuits.js';
import { encryptForTee } from './tee.js';
import { humanPassportChain, humanPassportScoreUnits } from '@zkproofport-app/core/circuits';
import { ActionApprovalError, resolveActionApproval } from './actionApproval.js';

export interface FlowCallbacks {
  onStep?: (step: StepResult) => void;
}

/**
 * Generate a ZK proof end-to-end.
 *
 * Automatically detects E2E encryption: if the server returns a TEE public key
 * in the challenge response (TEE mode = nitro), inputs are encrypted with
 * the TEE's attested X25519 public key. Otherwise (TEE disabled), inputs are
 * sent in plaintext.
 *
 * @param config - Server URL
 * @param signers - Attestation signer for proofs without an action; optional payment wallet
 * @param params - Circuit name, scope, and optional country params
 * @param callbacks - Optional callbacks for step progress
 * @returns ProofResult with proof, publicInputs, and attestation info
 */
export async function generateProof(
  config: ClientConfig,
  signers: {
    attestation?: ProofportSigner;
    /**
     * The wallet that pays, when the service charges. A different wallet from
     * `attestation` and deliberately so: the attestation wallet is fixed by
     * the EAS attestation bound to it, while the paying wallet is whichever
     * one holds USDC. Forcing them to be the same would mean the wallet that
     * passed KYC also has to be funded on the paying chain.
     *
     * Omitting it is fine against a service with payment disabled. Against one
     * that charges, the 402 is returned as an error naming the chains offered,
     * rather than a proof request that hangs.
     */
    payment?: PaymentWallet;
  },
  params: ProofParams,
  callbacks?: FlowCallbacks,
): Promise<ProofResult> {
  // Keep the requested circuit and approved values stable across asynchronous operations.
  const circuit = params.circuit;
  const action = params.action ? structuredClone(params.action) : params.action;
  if (!Object.hasOwn(CIRCUIT_NAME_MAP, circuit)) {
    throw new Error(`Unknown circuit '${String(circuit)}'. Known: ${Object.keys(CIRCUIT_NAME_MAP).join(', ')}.`);
  }
  const circuitId: CircuitId = CIRCUIT_NAME_MAP[circuit];
  // No default scope: the caller names it (wallet circuits: the OPRF name
  // rules, checked below; OIDC: its own rules in prepareOidcPayload).
  if (params.scope === undefined) {
    throw new Error('scope is required: name what the proof is for within the service. Nothing is filled in.');
  }
  const scope = params.scope;
  const isOidc = CIRCUITS[circuitId]?.inputType === 'oidc';
  if (params.actionApproval && !action) {
    throw new ActionApprovalError('ACTION_APPROVAL_INVALID', 'Resuming an action approval requires its original action.');
  }

  const steps: StepResult[] = [];
  function recordStep<T>(step: number, name: string, data: T, startTime: number): T {
    const result: StepResult<T> = { step, name, data, durationMs: Date.now() - startTime };
    steps.push(result);
    callbacks?.onStep?.(result);
    return data;
  }

  // Steps 1-2: EAS attestation path (skipped for OIDC circuits)
  let easInputs: Awaited<ReturnType<typeof prepareInputs>> | ReturnType<typeof prepareHumanPassportInputs> | undefined;
  let oidcPayload: OidcProvePayload | undefined;
  let domainSeparator: string | undefined;
  let actionHash: string | undefined;

  /*
   * Which circuit carries an action, and what happens when one is given.
   *
   * The circuits that can (core's circuitActionBinding: giwa_attestation and
   * both Coinbase v2 circuits) branch in-circuit: with an action the wallet
   * signs the typed data, without one it signs the request's signal hash.
   * The only refusal is an action sent where nothing can prove it, which must
   * be an error rather than a silent drop: a dropped action leaves the caller
   * believing the proof authorized something.
   */
  const canBindAction = circuitBindsAction(circuitId);

  if (action && !canBindAction) {
    throw new Error(
      `An action was given but '${circuitId}' was requested, and it has no inputs for one. ` +
        `Signing typed data for '${circuitId}' yields a signature that circuit cannot verify. ` +
        `Ask for one of ${PROVABLE_CIRCUIT_IDS.filter(circuitBindsAction).join(', ')}, or drop the action.`,
    );
  }

  // The threshold is checked before anything is signed or paid: a value the
  // circuit cannot carry would only fail later, after the wallet signed.
  if (circuitId === CIRCUIT_IDS.HUMAN_PASSPORT_SCORE) {
    try {
      humanPassportScoreUnits(params.minScore);
    } catch (e) {
      throw new Error(`minScore is required for human_passport: ${(e as Error).message}`);
    }
    try {
      humanPassportChain(params.chain);
    } catch (e) {
      throw new Error(`chain is required for human_passport (the chain id the score is recorded on): ${(e as Error).message}`);
    }
  } else if (params.minScore !== undefined || params.chain !== undefined) {
    throw new Error(`minScore and chain apply only to human_passport; '${circuitId}' has neither.`);
  }

  const actionHashes = action ? hashTypedAction(action) : undefined;
  // The request this proof answers: the relying party's id, or a fresh one.
  // Validated before anything is signed or paid.
  const requestId = isOidc ? undefined : resolveRequestId(params.requestId);
  // The OPRF nullifier's names: checked before anything is signed or paid.
  // oprfDomain has no default -- each service is its own nullifier namespace.
  if (isOidc && params.oprfDomain !== undefined) {
    throw new Error(`oprfDomain applies to wallet circuits; '${circuitId}' has no OPRF nullifier.`);
  }
  const oprfDomain = isOidc ? undefined : resolveOprfDomain(params.oprfDomain);
  if (!isOidc) requireOprfScope(scope);
  // The OPRF environment the nullifier is evaluated in; recorded on the result for verifyProof.
  let oprfEnvironment: OprfEnvironment | undefined;

  if (!isOidc) {
    const credentialSigner = signers.attestation;
    if (!action && !credentialSigner) {
      throw new Error('An attestation signer is required for this proof without an action. Pass signers.attestation.');
    }
    // Step 1: Sign.
    //
    // Without an action the wallet signs `signal_hash` = keccak256(scope ++
    // circuitId ++ requestId) through personal_sign. No wallet address is in
    // it: it is public, and the nullifier no longer derives from it. With an
    // action it is all zeros and the wallet signs the typed structure, which
    // it renders as named fields and the verifying contract can recompute.
    let t = Date.now();
    // The approving wallet also signs the OPRF request for (oprfDomain,
    // scope) in the same session, where the service's network needs one.
    const approved = action
      ? await resolveActionApproval(config, { circuit, scope, action, oprfDomain }, params.actionApproval)
      : undefined;
    const attestationAddress = approved ? approved.address : await credentialSigner!.getAddress();
    // Step 0: the OPRF nullifier for this wallet in (oprfDomain, scope). Before
    // the wallet signs, so a service or network that cannot answer (production
    // has no OPRF network yet) costs no signature and no payment.
    const tOprf = Date.now();
    const oprf = await prepareOprf(config, approved
      ? { circuitId, address: attestationAddress, oprfDomain, scope, oprfRequest: approved.oprfRequest }
      : { circuitId, address: attestationAddress, oprfDomain, scope, signer: credentialSigner });
    recordStep(0, 'OPRF Nullifier', { environment: oprf.environment, nullifier: oprf.inputs.nullifier }, tOprf);
    oprfEnvironment = oprf.environment;
    const signalHash = requestSignalHash(circuitId, scope, requestId, Boolean(action));
    const signalHashHex = ethers.hexlify(signalHash);

    let signature: string;
    if (action) {
      const { domain } = action;
      ({ domainSeparator, actionHash } = actionHashes!);
      signature = approved!.signature;
      recordStep(1, 'Approve Typed Action', {
        signalHash: signalHashHex,
        domainSeparator,
        actionHash,
        primaryType: action.primaryType,
        verifyingContract: domain.verifyingContract,
      }, t);
    } else {
      signature = await credentialSigner!.signMessage(signalHash);
      recordStep(1, 'Sign Signal Hash', { signalHash: signalHashHex, signature }, t);
    }

    // Step 2: Prepare inputs
    t = Date.now();
    // The action hashes go IN, not on afterwards: the public key is recovered
    // inside, and for an action-bound circuit it must be recovered from the
    // EIP-712 digest. Attaching them to the result left the key recovered from
    // `signal_hash`, and the circuit refused the proof with "User pubkey does
    // not match address" — which reads as a wrong wallet, not a wrong message.
    easInputs = circuitId === CIRCUIT_IDS.HUMAN_PASSPORT_SCORE
      ? prepareHumanPassportInputs({
          userAddress: attestationAddress,
          userSignature: signature,
          scope,
          minScore: params.minScore,
          chain: params.chain,
          domainSeparator,
          actionHash,
          requestId,
          oprf,
        })
      : await prepareInputs(config, {
      circuitId,
      userAddress: attestationAddress,
      userSignature: signature,
      scope,
      countryList: params.countryList,
      isIncluded: params.isIncluded,
      domainSeparator,
      actionHash,
      requestId,
      oprf,
    });
    if (domainSeparator && actionHash) {
      easInputs = { ...easInputs, domain_separator: domainSeparator, action_hash: actionHash };
    }
    recordStep(2, 'Prepare Inputs', { inputFields: Object.keys(easInputs).length }, t);
  } else {
    // OIDC path: no EAS attestation, prepare inputs locally from JWT (JWT never leaves client)
    recordStep(1, 'Sign Signal Hash', { skipped: true, reason: 'oidc' }, Date.now());

    // Step 2: Prepare OIDC payload (fetch JWKS, send raw JWT to TEE for validation)
    const t2 = Date.now();
    if (!params.jwt) {
      throw new Error('jwt is required for OIDC circuits');
    }
    oidcPayload = await prepareOidcPayload({ jwt: params.jwt, scope, provider: params.provider });
    recordStep(2, 'Prepare Inputs (OIDC)', { payloadFields: Object.keys(oidcPayload).length }, t2);
  }

  // Step 3: Request challenge (server returns nonce + TEE key if available)
  let t = Date.now();
  const challenge = await requestChallenge(config, circuit);
  const isE2E = !!challenge.teePublicKey;
  recordStep(3, 'Request Challenge', action ? { e2e: isE2E } : { nonce: challenge.nonce, e2e: isE2E, keyId: challenge.teePublicKey?.keyId ?? null }, t);

  // Step 3b: Pay, if the service charges.
  //
  // The buyer signs an EIP-3009 authorization and the service settles it, so
  // no gas and no native balance are needed on the paying chain.
  let paymentHeaders: Record<string, string> | undefined;
  if (challenge.requiresPayment) {
    if (!signers.payment) {
      const offered = (challenge.accepts ?? [])
        .map((a) => (a as { networkName?: string; network?: string }).networkName ?? (a as { network?: string }).network)
        .filter(Boolean)
        .join(', ');
      throw new Error(
        `${config.baseUrl} charges for proofs and no payment wallet was given. ` +
        `Pass signers.payment (see walletFromPrivateKey / walletFromCdp). ` +
        `Chains offered: ${offered || 'none named'}`,
      );
    }
    t = Date.now();
    const paid = await signPayment(challenge as never, signers.payment, { network: params.payOn, maxPayment:params.maxPayment, approvedPayment:params.approvedPayment });
    paymentHeaders = paid.headers;
    recordStep(3.5, 'Sign Payment', { paidOn: paid.paidOn, amount: paid.amount, payer: paid.payer }, t);
  }

  // Step 4: Submit proof (encrypted or plaintext based on TEE availability)
  t = Date.now();
  let proveResponse;

  if (isE2E) {
    // E2E path: encrypt structured inputs with TEE's attested public key
    const inputsToEncrypt = isOidc ? oidcPayload : easInputs;
    const encryptedPayload = encryptForTee(
      JSON.stringify({ circuitId, inputs: inputsToEncrypt }),
      challenge.teePublicKey!.publicKey,
    );
    proveResponse = await submitEncryptedProof(config, {
      circuit,
      encryptedPayload,
      nonce: challenge.nonce,
      paymentHeaders,
    });
    recordStep(4, 'Generate Proof (E2E Encrypted)', action ? { circuit, completed: true } : proveResponse, t);
  } else if (isOidc) {
    // OIDC plaintext path: send payload (JWT + JWKS) — server relays to prover, prover validates + builds inputs
    proveResponse = await submitProof(config, {
      circuit,
      inputs: oidcPayload! as unknown as Record<string, unknown>,
      nonce: challenge.nonce,
      paymentHeaders,
    });
    recordStep(4, 'Generate Proof (OIDC)', proveResponse, t);
  } else {
    // Coinbase plaintext path: send pre-computed inputs (TEE disabled / local dev)
    proveResponse = await submitProof(config, {
      circuit,
      inputs: easInputs!,
      nonce: challenge.nonce,
      paymentHeaders,
    });
    // An untrusted response may echo witness fields. Progress for an action
    // reports completion without forwarding the provider's response object.
    recordStep(4, 'Generate Proof', action ? { circuit, completed: true } : proveResponse, t);
  }

  return {
    circuit: proveResponse.circuit,
    proofType: proveResponse.proofType,
    proof: proveResponse.proof,
    publicInputs: proveResponse.publicInputs,
    proofWithInputs: proveResponse.proofWithInputs,
    attestation: proveResponse.attestation,
    timing: proveResponse.timing,
    verification: proveResponse.verification,
    ...(requestId !== undefined && { requestId, scope }),
    ...(oprfDomain !== undefined && { oprfDomain }),
    ...(oprfEnvironment !== undefined && { oprfEnvironment }),
  };
}
