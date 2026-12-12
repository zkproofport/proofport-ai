/**
 * Valid OPRF wire inputs for server tests: real answers from the staging OPRF
 * network, one per wallet proof type (tests/fixtures/oprf-staging-answers.json),
 * whose key hashes are the staging/local pins. Each nullifier is for that
 * answer's throwaway address, not for any wallet a route test uses -- the
 * server does not (and cannot) recompute it; the circuit does.
 *
 * `NETWORK` is the coinbase_attestation answer; pass the circuit to
 * `oprfWireInputs` / `oprfParams` for another circuit's.
 */
import { createRequire } from 'node:module';
import type { OprfCircuitInputs } from '../../src/input/oprfInputs.js';

export interface StagingAnswer {
  proofType: string;
  address: string;
  domainName: string;
  scopeName: string;
  domain: string;
  scope: string;
  query: string;
  nullifier: string;
  keyHash: string;
  beta: string;
  dlogE: string;
  dlogS: string;
  publicKey: { x: string; y: string };
  blindedResponse: { x: string; y: string };
  response: { x: string; y: string };
}

export const STAGING_ANSWERS = (createRequire(import.meta.url)('../fixtures/oprf-staging-answers.json') as {
  answers: Record<string, StagingAnswer>;
}).answers;

export type StagingCircuit = 'coinbase_attestation' | 'coinbase_country_attestation' | 'giwa_attestation' | 'human_passport_score';

export function stagingAnswer(circuit: StagingCircuit): StagingAnswer {
  const row = STAGING_ANSWERS[circuit];
  if (!row) throw new Error(`No recorded staging answer for ${circuit}. Known: ${Object.keys(STAGING_ANSWERS).join(', ')}.`);
  return row;
}

export const NETWORK = stagingAnswer('coinbase_attestation');

export function oprfWireInputs(
  overrides: Partial<Record<keyof OprfCircuitInputs, unknown>> = {},
  circuit: StagingCircuit = 'coinbase_attestation',
): Record<string, unknown> {
  const n = stagingAnswer(circuit);
  return {
    oprf_key_hash: n.keyHash,
    domain: n.domain,
    scope: n.scope,
    nullifier: n.nullifier,
    oprf_public_key_x: n.publicKey.x,
    oprf_public_key_y: n.publicKey.y,
    oprf_beta: n.beta,
    oprf_dlog_e: n.dlogE,
    oprf_dlog_s: n.dlogS,
    oprf_response_x: n.response.x,
    oprf_response_y: n.response.y,
    ...overrides,
  };
}

/** The same values typed as the prover's `oprf` param. */
export function oprfParams(circuit: StagingCircuit = 'coinbase_attestation'): OprfCircuitInputs {
  return oprfWireInputs({}, circuit) as unknown as OprfCircuitInputs;
}
