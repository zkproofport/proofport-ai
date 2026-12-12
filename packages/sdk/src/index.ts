// Types
export type {
  ClientConfig,
  CircuitName,
  CircuitId,
  ChallengeResponse,
  ProveInputs,
  HumanPassportProveInputs,
  ProveRequest,
  ProveResponse,
  VerifyResult,
  EASAttestation,
  AttestationData,
  ProofParams,
  TypedAction,
  ApprovedPayment,
  ProofResult,
  StepResult,
} from './types.js';

export { CIRCUIT_NAME_MAP, CIRCUIT_ID_MAP } from './types.js';

// Canonical circuit identifiers, from @zkproofport-app/core, plus the subset
// the proofport-ai server can prove. See ./circuits.ts.
export {
  CIRCUIT_IDS,
  CIRCUIT_SUPPORT_STATUS,
  ALL_CIRCUIT_IDS,
  SUPPORTED_CIRCUIT_IDS,
  PLANNED_CIRCUIT_IDS,
  PROVABLE_CIRCUIT_IDS,
  isCanonicalCircuitId,
  isProvableCircuitId,
  getCircuitSupportStatus,
  circuitBindsAction,
} from './circuits.js';
export type { CanonicalCircuitId, CircuitSupportStatus } from './circuits.js';

// Constants
export {
  CIRCUITS,
  COINBASE_ATTESTER_CONTRACT,
  AUTHORIZED_SIGNERS,
} from './constants.js';

// Configuration
export { createConfig } from './config.js';

// Flow (main entry point)
export { generateProof } from './flow.js';
export type { FlowCallbacks } from './flow.js';
export {
  createActionApproval,
  getActionApprovalStatus,
  consumeActionApproval,
  resolveActionApproval,
  ActionApprovalRequiredError,
  ActionApprovalError,
} from './actionApproval.js';
export type {
  ActionApproval,
  ActionApprovalRequest,
  ActionApprovalStatus,
  ActionApprovalState,
  ActionApprovalErrorCode,
  ApprovedAction,
  ApprovedOprfRequest,
} from './actionApproval.js';

// Individual steps (for step-by-step usage)
export { requestChallenge, createSession } from './session.js';
export { submitProof, submitEncryptedProof } from './prove.js';
export { encryptForTee } from './tee.js';
export { verifyProof } from './verify.js';
export type { VerifyOptions } from './verify.js';

// Input computation (customer-facing helpers)
export {
  prepareInputs,
  prepareHumanPassportInputs,
} from './inputs.js';

// The OPRF nullifier: one per wallet per (oprfDomain, scope). Mirrors
// @zkproofport-app/core's client until a core release ships it.
export {
  prepareOprf,
  checkPreparedOprf,
  evaluateOprf,
  fetchOprfEnvironment,
  assertOprfAvailable,
  assertOprfName,
  resolveOprfDomain,
  requireOprfScope,
  browserOprfDomain,
  signOprfRequest,
  fetchOprfRequestProof,
  oprfNameError,
  reduceOprfName,
  getPinnedOprfKeyHash,
  getOprfNetwork,
  OPRF_ENVIRONMENTS,
  OPRF_CIRCUIT_IDS,
  OPRF_INPUT_KEYS,
  OPRF_MAX_NAME_BYTES,
  OprfEvaluationError,
  OprfNodeError,
} from './oprf/index.js';
export type { PreparedOprf, OprfCircuitInputs, OprfEnvironment, OprfRequestAuthorizer, WebSocketFactory, WebSocketLike } from './oprf/index.js';

// signal_hash = keccak256(scope ++ circuitId ++ requestId), no wallet.
export {
  computeSignalHash,
  signalHashScopeError,
  signalHashRequestIdError,
  newRequestId,
  resolveRequestId,
  SIGNAL_HASH_CIRCUIT_IDS,
  SIGNAL_HASH_MAX_SCOPE_BYTES,
  SIGNAL_HASH_MAX_REQUEST_ID_LENGTH,
} from './signalHash.js';

// OIDC: SDK fetches JWKS, TEE validates JWT + builds circuit inputs
export { prepareOidcInputs, prepareOidcPayload } from './oidc-inputs.js';
export type { OidcCircuitInputs, OidcProvePayload, PrepareOidcParams } from './oidc-inputs.js';

// Signer abstraction
export type { ProofportSigner } from './signer.js';

// Paying for a proof. The wallet and the chain are chosen separately: any of
// the three wallets can pay on any chain the service offers.
export { walletFromPrivateKey, walletFromCdp, walletFromEnv, walletFor } from './wallets.js';
export { signPayment, paymentOffers } from './payment.js';
export type { PaymentWallet, PaymentOffer, PaidRequest } from './types.js';
export { CdpWalletSigner } from './cdp.js';
export type { ExternalWallet } from './cdp.js';
export { EthersWalletSigner, fromEthersWallet, fromPrivateKey } from './signer.js';

// Extraction helpers (parse publicInputs from proof results)
export {
  extractDomainFromPublicInputs,
  extractScopeFromPublicInputs,
  extractNullifierFromPublicInputs,
  extractOprfDomainFromPublicInputs,
  extractOprfKeyHashFromPublicInputs,
} from './extract.js';

// Attestation (customer-facing helpers)
export {
  fetchAttestation,
  getSignerAddress,
} from './attestation.js';

// Checking the EIP-712 action a giwa_attestation proof can bind to. The one
// implementation lives in @zkproofport-app/core.
export { validateTypedAction } from '@zkproofport-app/core/typedAction';

// Validate and hash caller-owned actions before local signing.
export { hashTypedAction } from './action.js';
