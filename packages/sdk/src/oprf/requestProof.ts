/**
 * The request-auth proof a request-proof OPRF network requires with every
 * request (`request-auth-v1`, circuits/oprf-request-auth): the wallet signed
 * the EIP-712 OprfRequest, and the blinded query is beta * encode(query) for
 * that wallet's query. The SDK never proves; the proving service does
 * (POST /api/v1/oprf/request-proof), and the SDK checks the proof's public
 * inputs against what the network's request verifier will rebuild before
 * sending it (proofport-oprf/REQUEST-VERIFIER.md, "Public inputs").
 */
import { oprfRequestDigest, reduceOprfName } from '@zkproofport-app/core/oprf';
import type { ClientConfig } from '../types.js';

/** request-auth-v1: 36 public inputs (digest bytes 0-31, domain, scope, blinded x, y) and a 9,152-byte proof. */
export const REQUEST_AUTH_PUBLIC_INPUTS = 36;
export const REQUEST_AUTH_PROOF_BYTES = 9152;

export interface OprfRequestProofArgs {
  circuitId: string;
  address: string;
  domainName: string;
  scopeName: string;
  deadline: number;
  /** The wallet's 65-byte signature over the OprfRequest digest. */
  signature: string;
  /** The blinding factor, 0x + 64 hex. */
  beta: string;
  blindedQuery: { x: string; y: string };
  /** The request-auth version the network takes. */
  version: string;
}

/**
 * A busy or rate-limited service (429, 503) names a Retry-After in seconds.
 * The SDK waits that long and asks again, at most this many times and never
 * longer than this per wait, and only while the signed request will still be
 * accepted afterwards (OPRF_REQUEST_MIN_REMAINING_SECONDS before its deadline).
 * Without a usable Retry-After the refusal is reported as it is.
 */
export const REQUEST_PROOF_RETRY = Object.freeze({ statuses: [429, 503], maxWaits: 2, maxWaitSeconds: 60 });

function retryAfterSeconds(res: Response): number | null {
  if (!REQUEST_PROOF_RETRY.statuses.includes(res.status)) return null;
  const raw = res.headers.get('retry-after');
  if (raw === null || !/^[0-9]{1,3}$/.test(raw.trim())) return null;
  const seconds = Number(raw.trim());
  return seconds >= 1 && seconds <= REQUEST_PROOF_RETRY.maxWaitSeconds ? seconds : null;
}

const toWord = (v: bigint): string => '0x' + v.toString(16).padStart(64, '0');

/** What a valid request proof's public inputs are, in order, as 0x + 64 hex words. */
export function expectedRequestAuthPublicInputs(args: {
  domainName: string;
  scopeName: string;
  deadline: number;
  blindedQuery: { x: string; y: string };
}): string[] {
  const digest = oprfRequestDigest(args.domainName, args.scopeName, args.deadline).slice(2);
  const bytes = Array.from({ length: 32 }, (_, i) => toWord(BigInt('0x' + digest.slice(2 * i, 2 * i + 2))));
  return [
    ...bytes,
    toWord(BigInt(reduceOprfName(args.domainName))),
    toWord(BigInt(reduceOprfName(args.scopeName))),
    toWord(BigInt(args.blindedQuery.x)),
    toWord(BigInt(args.blindedQuery.y)),
  ];
}

/**
 * Ask the proving service at `config.baseUrl` for the request proof, and
 * check what it returns: the version asked for, a proof of the version's
 * length, and exactly the public inputs the network's verifier will rebuild.
 * A 429 or 503 with a Retry-After is waited out (REQUEST_PROOF_RETRY) while
 * the signed request stays usable for `minRemainingSeconds` past the wait.
 * @returns the proof as `0x` + lowercase hex
 * @throws naming the service's refusal or the first mismatch
 */
export async function fetchOprfRequestProof(
  config: ClientConfig,
  args: OprfRequestProofArgs,
  clock: { nowSeconds: () => number; minRemainingSeconds: number },
): Promise<string> {
  for (let waits = 0; ; waits++) {
    const res = await postRequestProof(config, args);
    const wait = retryAfterSeconds(res);
    const usableAfterWait = wait !== null && args.deadline - (clock.nowSeconds() + wait) >= clock.minRemainingSeconds;
    if (wait === null || waits >= REQUEST_PROOF_RETRY.maxWaits || !usableAfterWait) return readRequestProof(res, args);
    await res.body?.cancel();
    await new Promise(resolve => setTimeout(resolve, wait * 1000));
  }
}

async function postRequestProof(config: ClientConfig, args: OprfRequestProofArgs): Promise<Response> {
  const url = `${config.baseUrl}/api/v1/oprf/request-proof`;
  try {
    return await fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify({
        circuit: args.circuitId,
        address: args.address,
        domainName: args.domainName,
        scopeName: args.scopeName,
        deadline: args.deadline,
        signature: args.signature,
        beta: args.beta,
        blindedQuery: { x: args.blindedQuery.x, y: args.blindedQuery.y },
      }),
    });
  } catch (err) {
    throw new Error(`Could not reach ${url} for the OPRF request proof: ${(err as Error).message}`);
  }
}

async function readRequestProof(res: Response, args: OprfRequestProofArgs): Promise<string> {
  const body = (await res.json().catch(() => null)) as
    | { version?: unknown; proof?: unknown; publicInputs?: unknown; error?: unknown; message?: unknown }
    | null;
  if (!res.ok) {
    const code = body && typeof body.error === 'string' ? `${body.error}: ` : '';
    const msg = body && typeof body.message === 'string' ? body.message : `HTTP ${res.status}`;
    throw new Error(`The proving service refused the OPRF request proof (${res.status}): ${code}${msg}`);
  }
  if (!body || body.version !== args.version) {
    throw new Error(`The OPRF request proof is for version ${JSON.stringify(body?.version)}, not ${args.version}.`);
  }
  const proof = body.proof;
  if (typeof proof !== 'string' || !/^0x[0-9a-f]*$/.test(proof) || proof.length !== 2 + 2 * REQUEST_AUTH_PROOF_BYTES) {
    throw new Error(`The OPRF request proof must be 0x followed by ${REQUEST_AUTH_PROOF_BYTES} bytes of lowercase hex.`);
  }
  const got = body.publicInputs;
  if (!Array.isArray(got) || got.length !== REQUEST_AUTH_PUBLIC_INPUTS) {
    throw new Error(`The OPRF request proof must carry ${REQUEST_AUTH_PUBLIC_INPUTS} public inputs.`);
  }
  const expected = expectedRequestAuthPublicInputs(args);
  for (let i = 0; i < expected.length; i++) {
    const v = got[i];
    if (typeof v !== 'string' || !/^0x[0-9a-fA-F]{64}$/.test(v) || v.toLowerCase() !== expected[i]) {
      throw new Error(`The OPRF request proof's public input ${i} is ${JSON.stringify(v)}, not ${expected[i]}.`);
    }
  }
  return proof;
}
