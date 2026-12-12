/**
 * The OPRF key hash a wallet credential proof must carry, and the proof type an
 * OPRF request names, per environment and circuit: `@zkproofport-app/core`'s
 * table, the one every verifier reads (core's oprfKeyHashes.ts says where
 * each row came from). Re-exported, never copied: a copy here would let the
 * client accept an answer core's verifier refuses.
 *
 * Why it is pinned: a circuit accepts an answer under ANY OPRF key that is
 * consistent with itself; whoever holds that key can compute every address's
 * nullifier under it. So the client refuses an answer under any other key
 * before a proof is generated, and the server refuses such inputs before
 * payment.
 */
import { OPRF_CIRCUIT_IDS, type OprfCircuitId } from '@zkproofport-app/core';

export {
  OPRF_CIRCUIT_IDS,
  OPRF_ENVIRONMENTS,
  OPRF_KEY_HASHES,
  OPRF_PROOF_TYPES,
  TACEO_STAGING_OPRF_KEYS,
  TACEO_TESTNET_OPRF_KEY_HASH as PUBLIC_TEST_NETWORK_KEY_HASH,
  getOprfProofType,
  getPinnedOprfKeyHash,
  isOprfEnvironment,
  type OprfCircuitId,
  type OprfEnvironment,
  type OprfProofType,
} from '@zkproofport-app/core';

/** Whether `value` names a circuit whose proof carries an OPRF nullifier (one of core's OPRF_CIRCUIT_IDS). */
export function isOprfCircuitId(value: unknown): value is OprfCircuitId {
  return typeof value === 'string' && (OPRF_CIRCUIT_IDS as readonly string[]).includes(value);
}
