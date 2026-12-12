/**
 * The OPRF request proof (`request-auth-v1`, circuits/oprf-request-auth),
 * server side: what POST /api/v1/oprf/request-proof accepts, everything it
 * checks BEFORE proving, the circuit's inputs, and the public inputs the
 * nodes' request verifier will rebuild (proofport-oprf/REQUEST-VERIFIER.md).
 *
 *   fn main(digest: pub [u8; 32], domain: pub Field, scope: pub Field,
 *           user_pubkey_x: [u8; 32], user_pubkey_y: [u8; 32],
 *           user_signature: [u8; 64], beta: Field) -> pub BabyJubJubPoint
 *
 * Public inputs, 36 words: the EIP-712 OprfRequest digest one byte per word
 * (0-31), domain (32), scope (33), blinded query x (34), y (35).
 *
 * A request this server would prove for is one the request verifier would
 * accept: names by the network's rules, a deadline inside its window (and far
 * enough ahead to survive the proving), a signature from the wallet whose
 * query was blinded, and a blinded point equal to beta * encode(query).
 * Anything else is refused here with the field it concerns, before any CPU
 * is spent on a proof.
 */
import { ethers } from 'ethers';
import {
  OPRF_FIELD_MODULUS,
  OPRF_SCALAR_ORDER,
  blindOprfQuery,
  oprfDeadlineError,
  oprfNameError,
  oprfQuery,
  oprfRequestDigest,
  reduceOprfName,
} from '@zkproofport-app/core/oprf';
import { isProvableCircuitId } from '../config/circuitIds.js';
import { getPinnedOprfKeyHash, isOprfCircuitId, type OprfEnvironment } from '../config/oprfKeyHashes.js';

export const REQUEST_AUTH_VERSION = 'request-auth-v1';
export const REQUEST_AUTH_PUBLIC_INPUTS = 36;
export const REQUEST_AUTH_PROOF_BYTES = 9152;
/**
 * sha256 of the request-auth-v1 verification key the nodes' request verifier
 * pins (proofport-oprf/request-verifier/versions/request-auth-v1/vk; the same
 * bytes as circuits oprf-request-auth/target/vk/vk at the pinned commit).
 * Boot refuses baked artifacts with another key (src/circuit/artifactManager.ts).
 */
export const REQUEST_AUTH_VK_SHA256 = 'e1ada3cccc5438183343f002db5a75caa2b9d63056737eea141f95c8f2a30455';
/**
 * A request whose deadline is closer than this is refused before proving:
 * the proof takes seconds and the nodes refuse a passed deadline.
 */
export const REQUEST_AUTH_MIN_REMAINING_SECONDS = 30;

/** The body's keys, exactly. */
export const REQUEST_PROOF_BODY_KEYS = Object.freeze([
  'circuit', 'address', 'domainName', 'scopeName', 'deadline', 'signature', 'beta', 'blindedQuery',
] as const);

export type RequestProofRefusalCode =
  | 'INVALID_REQUEST'
  | 'UNKNOWN_CIRCUIT'
  | 'OPRF_NOT_CONFIGURED'
  | 'OPRF_UNAVAILABLE'
  | 'OPRF_REQUEST_DEADLINE'
  | 'OPRF_REQUEST_SIGNER_MISMATCH'
  | 'OPRF_BLINDED_QUERY_MISMATCH';

export const REQUEST_PROOF_REFUSAL_STATUS: Readonly<Record<RequestProofRefusalCode, number>> = Object.freeze({
  INVALID_REQUEST: 400,
  UNKNOWN_CIRCUIT: 400,
  OPRF_NOT_CONFIGURED: 503,
  OPRF_UNAVAILABLE: 503,
  OPRF_REQUEST_DEADLINE: 400,
  OPRF_REQUEST_SIGNER_MISMATCH: 400,
  OPRF_BLINDED_QUERY_MISMATCH: 400,
});

export class RequestProofRefusal extends Error {
  constructor(
    readonly code: RequestProofRefusalCode,
    message: string,
    readonly field?: string,
  ) {
    super(message);
    this.name = 'RequestProofRefusal';
  }
}

export interface RequestProofRequest {
  circuitId: string;
  /** Checksummed. */
  address: string;
  domainName: string;
  scopeName: string;
  deadline: number;
  /** The circuit's inputs, named as `fn main`'s parameters. */
  noirInputs: Record<string, unknown>;
  /** The 36 public inputs a valid proof carries, 0x + 64 lowercase hex each. */
  expectedPublicInputs: string[];
}

const HEX32 = /^0x[0-9a-fA-F]{64}$/;
const ADDRESS = /^0x[0-9a-fA-F]{40}$/;
const SIGNATURE = /^0x[0-9a-fA-F]{130}$/;
const SECP256K1_N = 0xfffffffffffffffffffffffffffffffebaaedce6af48a03bbfd25e8cd0364141n;

const word = (v: bigint): string => '0x' + v.toString(16).padStart(64, '0');
const byteWords = (bytes: Uint8Array): string[] => Array.from(bytes, b => '0x' + b.toString(16).padStart(2, '0'));

function refuse(code: RequestProofRefusalCode, field: string | undefined, message: string): never {
  throw new RequestProofRefusal(code, message, field);
}

/** The 36 public inputs a request proof for these values carries. */
export function requestAuthPublicInputs(args: {
  domainName: string;
  scopeName: string;
  deadline: number;
  blindedQuery: { x: string; y: string };
}): string[] {
  const digest = ethers.getBytes(oprfRequestDigest(args.domainName, args.scopeName, args.deadline));
  return [
    ...Array.from(digest, b => word(BigInt(b))),
    word(BigInt(reduceOprfName(args.domainName))),
    word(BigInt(reduceOprfName(args.scopeName))),
    word(BigInt(args.blindedQuery.x)),
    word(BigInt(args.blindedQuery.y)),
  ];
}

function field(value: unknown, name: string, modulus: bigint, below: string): bigint {
  if (typeof value !== 'string' || !HEX32.test(value)) {
    refuse('INVALID_REQUEST', name, `${name} must be 0x followed by exactly 64 hex digits.`);
  }
  const v = BigInt(value);
  if (v >= modulus) refuse('INVALID_REQUEST', name, `${name} is not below ${below}; it is never reduced.`);
  return v;
}

function oprfName(value: unknown, name: 'domainName' | 'scopeName'): string {
  const why = oprfNameError(value);
  if (why !== null) {
    refuse('INVALID_REQUEST', name,
      `${name} cannot name an OPRF request (${why}): 1 to 256 UTF-8 bytes with no control or format characters, exactly as the wallet signed it.`);
  }
  return value as string;
}

/**
 * Check a request-proof body for this server's OPRF `environment` at
 * `nowSeconds`, and build what the prover takes.
 * @throws RequestProofRefusal naming the field or setting
 */
export function readRequestProofBody(
  environment: OprfEnvironment | undefined,
  body: unknown,
  nowSeconds: number,
): RequestProofRequest {
  if (body === null || typeof body !== 'object' || Array.isArray(body)) {
    refuse('INVALID_REQUEST', 'body', 'The body must be a JSON object.');
  }
  const src = body as Record<string, unknown>;
  const unknownKeys = Object.keys(src).filter(k => !(REQUEST_PROOF_BODY_KEYS as readonly string[]).includes(k));
  if (unknownKeys.length) {
    refuse('INVALID_REQUEST', unknownKeys[0], `Unknown field ${JSON.stringify(unknownKeys[0])}. Fields: ${REQUEST_PROOF_BODY_KEYS.join(', ')}.`);
  }

  const circuitId = src.circuit;
  if (!isProvableCircuitId(circuitId) || !isOprfCircuitId(circuitId)) {
    refuse('UNKNOWN_CIRCUIT', 'circuit',
      `circuit ${JSON.stringify(circuitId)} is not a wallet credential circuit this server proves.`);
  }
  if (environment === undefined) {
    refuse('OPRF_NOT_CONFIGURED', undefined,
      `OPRF_ENVIRONMENT is not set on this server, so it does not prove OPRF requests for ${circuitId}.`);
  }
  try {
    getPinnedOprfKeyHash(environment, circuitId);
  } catch (e) {
    refuse('OPRF_UNAVAILABLE', undefined, (e as Error).message);
  }

  if (typeof src.address !== 'string' || !ADDRESS.test(src.address)) {
    refuse('INVALID_REQUEST', 'address', 'address must be 0x followed by 40 hex digits.');
  }
  const address = ethers.getAddress(src.address.toLowerCase());
  const domainName = oprfName(src.domainName, 'domainName');
  const scopeName = oprfName(src.scopeName, 'scopeName');

  if (typeof src.deadline !== 'number' || !Number.isSafeInteger(src.deadline) || src.deadline < 0) {
    refuse('INVALID_REQUEST', 'deadline', 'deadline must be a non-negative integer of unix seconds.');
  }
  const deadline = src.deadline;
  const deadlineWhy = oprfDeadlineError(deadline, nowSeconds);
  if (deadlineWhy !== null) refuse('OPRF_REQUEST_DEADLINE', 'deadline', deadlineWhy);
  if (deadline - nowSeconds < REQUEST_AUTH_MIN_REMAINING_SECONDS) {
    refuse('OPRF_REQUEST_DEADLINE', 'deadline',
      `deadline is ${deadline - nowSeconds} s away; at least ${REQUEST_AUTH_MIN_REMAINING_SECONDS} s are needed to prove and send the request.`);
  }

  if (typeof src.signature !== 'string' || !SIGNATURE.test(src.signature)) {
    refuse('INVALID_REQUEST', 'signature', 'signature must be 0x followed by 130 hex digits (r, s, v).');
  }
  const sigBytes = ethers.getBytes(src.signature);
  const r = BigInt(ethers.hexlify(sigBytes.slice(0, 32)));
  const s = BigInt(ethers.hexlify(sigBytes.slice(32, 64)));
  const v = sigBytes[64];
  if (r === 0n || r >= SECP256K1_N || s === 0n || s > SECP256K1_N / 2n || (v !== 27 && v !== 28 && v !== 0 && v !== 1)) {
    refuse('INVALID_REQUEST', 'signature', 'signature is not a canonical secp256k1 signature (r and s in range, low s, v 27/28).');
  }
  const digest = oprfRequestDigest(domainName, scopeName, deadline);
  let publicKey: string;
  try {
    publicKey = ethers.SigningKey.recoverPublicKey(digest, src.signature);
  } catch {
    refuse('INVALID_REQUEST', 'signature', 'signature does not recover to any key for this request.');
  }
  const signer = ethers.computeAddress(publicKey);
  if (signer !== address) {
    refuse('OPRF_REQUEST_SIGNER_MISMATCH', 'signature',
      `The OPRF request was signed by another wallet, not ${address}: the request proof is only for the wallet whose query is blinded.`);
  }

  const beta = field(src.beta, 'beta', OPRF_SCALAR_ORDER, 'the subgroup order r');
  if (beta === 0n) refuse('INVALID_REQUEST', 'beta', 'beta must not be zero.');

  const bq = src.blindedQuery;
  if (bq === null || typeof bq !== 'object' || Array.isArray(bq)) {
    refuse('INVALID_REQUEST', 'blindedQuery', 'blindedQuery must be an object { x, y }.');
  }
  const bqKeys = Object.keys(bq);
  if (bqKeys.length !== 2 || !bqKeys.includes('x') || !bqKeys.includes('y')) {
    refuse('INVALID_REQUEST', 'blindedQuery', 'blindedQuery must have exactly the fields x and y.');
  }
  const bx = field((bq as Record<string, unknown>).x, 'blindedQuery.x', OPRF_FIELD_MODULUS, 'the field modulus p');
  const by = field((bq as Record<string, unknown>).y, 'blindedQuery.y', OPRF_FIELD_MODULUS, 'the field modulus p');

  const domain = reduceOprfName(domainName);
  const scope = reduceOprfName(scopeName);
  const expected = blindOprfQuery(oprfQuery({ address, domain, scope }), word(beta));
  if (BigInt(expected.x) !== bx || BigInt(expected.y) !== by) {
    refuse('OPRF_BLINDED_QUERY_MISMATCH', 'blindedQuery',
      'blindedQuery is not beta times the encoded query of this wallet, domainName and scopeName.');
  }

  const pub = ethers.getBytes(publicKey);
  const noirInputs = {
    digest: byteWords(ethers.getBytes(digest)),
    domain,
    scope,
    user_pubkey_x: byteWords(pub.slice(1, 33)),
    user_pubkey_y: byteWords(pub.slice(33, 65)),
    user_signature: byteWords(sigBytes.slice(0, 64)),
    beta: word(beta),
  };
  return {
    circuitId,
    address,
    domainName,
    scopeName,
    deadline,
    noirInputs,
    expectedPublicInputs: requestAuthPublicInputs({ domainName, scopeName, deadline, blindedQuery: { x: word(bx), y: word(by) } }),
  };
}

/**
 * Split a proof's public inputs (bb's `public_inputs` file, 0x + hex) into
 * 32-byte words and require exactly `expected`.
 * @returns the words
 * @throws naming the count or the first index that differs
 */
export function checkRequestAuthOutput(proofHex: string, publicInputsHex: string, expected: readonly string[]): string[] {
  const proofBytes = (proofHex.length - 2) / 2;
  if (!/^0x[0-9a-f]*$/.test(proofHex) || proofBytes !== REQUEST_AUTH_PROOF_BYTES) {
    throw new Error(`The request proof is ${proofBytes} bytes; ${REQUEST_AUTH_VERSION} proofs are ${REQUEST_AUTH_PROOF_BYTES}.`);
  }
  const hex = publicInputsHex.replace(/^0x/, '').toLowerCase();
  if (hex.length !== 64 * REQUEST_AUTH_PUBLIC_INPUTS) {
    throw new Error(`The request proof has ${hex.length / 64} public inputs; ${REQUEST_AUTH_VERSION} has ${REQUEST_AUTH_PUBLIC_INPUTS}.`);
  }
  const words = Array.from({ length: REQUEST_AUTH_PUBLIC_INPUTS }, (_, i) => '0x' + hex.slice(64 * i, 64 * (i + 1)));
  for (let i = 0; i < REQUEST_AUTH_PUBLIC_INPUTS; i++) {
    if (words[i] !== expected[i]) {
      throw new Error(`The request proof's public input ${i} is ${words[i]}, not ${expected[i]}.`);
    }
  }
  return words;
}
