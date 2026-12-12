/**
 * Which OPRF network a wallet credential proof is evaluated on, per
 * environment and circuit. The environment is the proving service's
 * (GET /api/v1/oprf), never customer configuration; an environment or
 * circuit without a row is refused by name, never given another row.
 *
 * - staging, local: the staging network (three nodes, threshold 2, module
 *   `zkproofport`). It authorizes a request by a request proof: the wallet's
 *   EIP-712 OprfRequest signature plus a `request-auth-v1` proof that the
 *   blinded query is that wallet's (proofport-oprf/REQUEST-VERIFIER.md). The
 *   proof type picks the network's key for the circuit. dojang_playground (a
 *   development-only circuit) stays on the public test network, module
 *   `basic`, authorized by that network's PUBLIC test API key (published in
 *   its own quickstart; rate-limited; not a secret).
 * - production: no row.
 */
import type { OprfCircuitId, OprfEnvironment, OprfProofType } from './keyHashes.js';
import { ALL_CIRCUIT_IDS } from '@zkproofport-app/core';
import { OPRF_CIRCUIT_IDS, OPRF_ENVIRONMENTS, OPRF_PROOF_TYPES, isOprfCircuitId, isOprfEnvironment } from './keyHashes.js';

/** The request-auth circuit version the staging network's request verifier accepts. */
export const REQUEST_AUTH_VERSION = 'request-auth-v1';

export type OprfNetworkAuth =
  | { kind: 'api-key'; apiKey: string }
  | {
      kind: 'request-proof';
      /** The request-auth circuit version (`auth.version`). */
      version: typeof REQUEST_AUTH_VERSION;
      /** Which of the network's keys answers (`auth.proofType`), from core's OPRF_PROOF_TYPES. */
      proofType: OprfProofType;
    };

export interface OprfNetwork {
  /** Node base URLs (https://...). The WebSocket endpoint is wss://<host>/api/<module>/oprf. */
  nodes: readonly string[];
  /** Answers needed; the client combines exactly this many. */
  threshold: number;
  /** The node-side authorization module. */
  module: string;
  auth: OprfNetworkAuth;
}

const PUBLIC_TEST_NETWORK: OprfNetwork = Object.freeze({
  nodes: Object.freeze([
    'https://node0.eu.test.oprf.taceo.network',
    'https://node1.eu.test.oprf.taceo.network',
    'https://node2.eu.test.oprf.taceo.network',
  ]),
  threshold: 2,
  module: 'basic',
  auth: Object.freeze({ kind: 'api-key' as const, apiKey: 'taceo_3ZfE55WkcNWRweh5rcfpUNpi' }),
});

const STAGING_NODES = Object.freeze([
  'https://eu.node0.test.starter.oprf.taceo.network',
  'https://eu.node1.test.starter.oprf.taceo.network',
  'https://eu.node2.test.starter.oprf.taceo.network',
]);

function stagingNetwork(proofType: OprfProofType): OprfNetwork {
  return Object.freeze({
    nodes: STAGING_NODES,
    threshold: 2,
    module: 'zkproofport',
    auth: Object.freeze({ kind: 'request-proof' as const, version: REQUEST_AUTH_VERSION, proofType }),
  });
}

/**
 * environment -> circuit -> network, built from core's OPRF_PROOF_TYPES: a
 * circuit with a proof type is on the staging network under that type; one
 * with none (dojang_playground) is on the public test network. So the proof
 * type a request names always comes from the table that pins the key.
 */
function rowsFor(environment: OprfEnvironment): Readonly<Record<OprfCircuitId, OprfNetwork>> | null {
  const types = OPRF_PROOF_TYPES[environment];
  if (types === null) return null;
  const rows = {} as Record<OprfCircuitId, OprfNetwork>;
  for (const circuit of OPRF_CIRCUIT_IDS) {
    const proofType = types[circuit];
    if (proofType === undefined) throw new Error(`core's OPRF_PROOF_TYPES has no ${circuit} row for '${environment}'.`);
    rows[circuit] = proofType === null ? PUBLIC_TEST_NETWORK : stagingNetwork(proofType);
  }
  return Object.freeze(rows);
}

export const OPRF_NETWORKS: Readonly<Record<OprfEnvironment, Readonly<Record<OprfCircuitId, OprfNetwork>> | null>> = Object.freeze({
  production: rowsFor('production'),
  staging: rowsFor('staging'),
  local: rowsFor('local'),
});

/**
 * The network for a `circuit` proof in `environment`.
 * @throws naming an unknown environment, one with no OPRF network (production), or a circuit without an OPRF nullifier.
 */
export function getOprfNetwork(environment: unknown, circuit: unknown): OprfNetwork {
  if (!isOprfEnvironment(environment)) {
    throw new Error(`Unknown OPRF environment '${String(environment)}'. Known: ${OPRF_ENVIRONMENTS.join(', ')}.`);
  }
  const rows = OPRF_NETWORKS[environment];
  if (rows === null) {
    throw new Error(
      `No OPRF network is registered for the '${environment}' environment, so no wallet credential proof can be made there yet.`,
    );
  }
  if (typeof circuit !== 'string' || !(ALL_CIRCUIT_IDS as readonly string[]).includes(circuit)) {
    throw new Error(`Unknown circuit '${String(circuit)}'. Known: ${ALL_CIRCUIT_IDS.join(', ')}.`);
  }
  if (!isOprfCircuitId(circuit)) {
    throw new Error(`${circuit} has no OPRF nullifier. Circuits that do: ${OPRF_CIRCUIT_IDS.join(', ')}.`);
  }
  const row = rows[circuit];
  if (row === undefined) throw new Error(`No OPRF network for ${circuit} in '${environment}'.`);
  return row;
}
