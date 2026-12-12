/**
 * POST /api/v1/prove for coinbase_attestation v2: the server reads the
 * attestation on chain and signs the revocation statement BEFORE it settles
 * any payment, refuses for free, and hands the statement to the prover.
 *
 * Matrix rows covered here (the statement module's own rows are in
 * coinbaseStatement.test.ts):
 *   contract   reader + signer are invoked for coinbase_attestation, never for other circuits
 *   order      statement before settlement; a refusal settles nothing
 *   hostile    malformed / oversize / non-hex fields refused with 400 before any read
 *   empty      missing fields; routes built without a signer answer 500, never prove
 *   authz      revoked / missing attestation -> 403, OPRF key hash not the pinned one -> 400
 *   E2E-encrypted payload refused for coinbase_attestation
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import express from 'express';
import request from 'supertest';
import { ethers } from 'ethers';

const calls = vi.hoisted(() => [] as string[]);
const prove = vi.hoisted(() => vi.fn(async () => ({ proof: '0x11', publicInputs: '0x22', proofWithInputs: '0x1122' })));
vi.mock('../src/prover/bbProver.js', () => ({ BbProver: class { prove = prove; } }));
const settle = vi.hoisted(() => vi.fn(async () => { calls.push('settle'); return { txHash: '0x' + 'ab'.repeat(32), via: 'test' }; }));
vi.mock('../src/payment/settle.js', () => ({ settlePayment: settle }));
const verifyPayment = vi.hoisted(() => vi.fn(async () => ({ valid: true })));
vi.mock('../src/proof/paymentVerifier.js', () => ({ verifyPaymentOnChain: verifyPayment }));

import { createProofRoutes } from '../src/proof/proofRoutes.js';
import { oprfWireInputs, NETWORK } from './helpers/oprfInputs.js';
import { COINBASE_KYC_SCHEMA, GIWA_KYC_SCHEMA, type AttestationReader, type StatementSigner } from '../src/input/coinbaseStatement.js';
import { COINBASE_ATTESTER_CONTRACT, GIWA_ATTESTER_CONTRACT } from '../src/config/contracts.js';
import type { Config } from '../src/config/index.js';
import { p256 as nobleP256 } from '@noble/curves/p256';
import { createPublicKey } from 'node:crypto';

const WALLET = '0xD6C714247037E5201B7e3dEC97a3ab59a9d2F739';
const UID = '0x' + '5a'.repeat(32);

const priv = nobleP256.utils.randomPrivateKey();
const pub = nobleP256.getPublicKey(priv, false);
const PEM = createPublicKey({ key: { kty: 'EC', crv: 'P-256', x: Buffer.from(pub.slice(1, 33)).toString('base64url'), y: Buffer.from(pub.slice(33)).toString('base64url') }, format: 'jwk' })
  .export({ format: 'pem', type: 'spki' }).toString();

function deps(revocationTime = 0n, record: { schema?: string; attester?: string; expirationTime?: bigint } = {}) {
  const reader: AttestationReader & { latestUid: ReturnType<typeof vi.fn>; onChain: ReturnType<typeof vi.fn> } = {
    latestUid: vi.fn(async () => { calls.push('read'); return UID; }),
    onChain: vi.fn(async (uid: string) => ({
      uid, schema: record.schema ?? COINBASE_KYC_SCHEMA, recipient: WALLET, attester: record.attester ?? COINBASE_ATTESTER_CONTRACT,
      revocationTime, expirationTime: record.expirationTime ?? 0n,
    })),
  };
  const signer: StatementSigner & { signDigest: ReturnType<typeof vi.fn> } = {
    signDigest: vi.fn(async (d: Uint8Array) => { calls.push('sign'); return nobleP256.sign(d, priv).toDERRawBytes(); }),
    publicKeyPem: async () => PEM,
  };
  return { reader, signer };
}

const baseConfig = {
  paymentMode: 'disabled', paymentNetworks: 'base-sepolia', paymentProofPrice: '$0.10', paymentPayTo: '0x' + '11'.repeat(20),
  teeMode: 'local', chainRpcUrl: 'https://sepolia.base.org', chainNetwork: 'testnet', a2aBaseUrl: 'https://proof.example.com',
  oprfEnvironment: 'staging',
} as Config;

function inputs(extra: Record<string, unknown> = {}) {
  return {
    signal_hash: '0x' + '11'.repeat(32),
    ...oprfWireInputs(),
    merkle_root: '0x' + '44'.repeat(32), user_address: WALLET, raw_transaction: '0x00', tx_length: 1,
    signature: '0x' + '66'.repeat(65), user_pubkey_x: '0x' + '77'.repeat(32), user_pubkey_y: '0x' + '88'.repeat(32),
    coinbase_attester_pubkey_x: '0x' + '99'.repeat(32), coinbase_attester_pubkey_y: '0x' + 'aa'.repeat(32),
    merkle_proof: [], leaf_index: 0, depth: 0,
    ...extra,
  };
}

function app(config: Config, statement?: ReturnType<typeof deps>, circuitForNonce = 'coinbase_attestation') {
  const a = express();
  a.use(express.json());
  a.use('/api/v1', createProofRoutes({ config, redis: { getdel: async () => circuitForNonce } as never, ...(statement ? { statement } : {}) }));
  return a;
}

const paid = (r: request.Test) => r
  .set('X-Payment-Nonce', 'n')
  .set('PAYMENT-SIGNATURE', Buffer.from(JSON.stringify({ x402Version: 2, accepted: { network: 'eip155:84532' }, payload: {} })).toString('base64'));

beforeEach(() => {
  calls.length = 0;
  prove.mockClear(); settle.mockClear(); verifyPayment.mockClear();
});

describe('coinbase_attestation v2 statement in the proof route', () => {
  it('reads and signs before settling, then proves with the statement as the server kind', async () => {
    const d = deps();
    const res = await paid(request(app({ ...baseConfig, paymentMode: 'testnet' }, d)).post('/api/v1/prove'))
      .send({ circuit: 'coinbase_kyc', inputs: inputs() });
    expect(res.status).toBe(200);
    expect(calls).toEqual(['read', 'sign', 'settle']);
    expect(prove).toHaveBeenCalledOnce();
    const params = prove.mock.calls[0][1] as { statement: { clientData: Uint8Array; signature: Uint8Array; attestedAt: number } };
    expect(params.statement.clientData.length).toBe(225);
    expect(params.statement.signature.length).toBe(64);
    expect(Number.isSafeInteger(params.statement.attestedAt)).toBe(true);
  });

  it('settles nothing for a revoked attestation and answers 403', async () => {
    const res = await paid(request(app({ ...baseConfig, paymentMode: 'testnet' }, deps(7n))).post('/api/v1/prove'))
      .send({ circuit: 'coinbase_attestation', inputs: inputs() });
    expect(res.status).toBe(403);
    expect(res.body.error).toBe('COINBASE_ATTESTATION_REVOKED');
    expect(settle).not.toHaveBeenCalled();
    expect(prove).not.toHaveBeenCalled();
  });

  it('settles nothing for an OPRF answer under another key hash, and signs nothing', async () => {
    const d = deps();
    const other = '0x' + (BigInt(NETWORK.keyHash) + 1n).toString(16).padStart(64, '0');
    const res = await paid(request(app({ ...baseConfig, paymentMode: 'testnet' }, d)).post('/api/v1/prove'))
      .send({ circuit: 'coinbase_attestation', inputs: inputs({ oprf_key_hash: other }) });
    expect(res.status).toBe(400);
    expect(res.body.error).toBe('OPRF_KEY_HASH_MISMATCH');
    expect(d.signer.signDigest).not.toHaveBeenCalled();
    expect(settle).not.toHaveBeenCalled();
  });

  it('binds the OPRF scope field the request carries into the statement', async () => {
    const d = deps();
    const res = await request(app(baseConfig, d)).post('/api/v1/prove').set('X-Payment-Nonce', 'n')
      .send({ circuit: 'coinbase_attestation', inputs: inputs() });
    expect(res.status).toBe(200);
    const params = prove.mock.calls[0][1] as { statement: { clientData: Uint8Array }; oprf: Record<string, string> };
    expect(ethers.hexlify(params.statement.clientData.slice(193, 225))).toBe(NETWORK.scope);
    expect(params.oprf.scope).toBe(NETWORK.scope);
    expect(params.oprf.nullifier).toBe(NETWORK.nullifier);
  });

  it.each([
    ['signal_hash', '0x1234'],
    ['signal_hash', 'not hex'],
    ['scope', '0x' + 'zz'.repeat(32)],
    ['nullifier', '0x' + '00'.repeat(33)],
    ['nullifier', '<script>'],
    ['oprf_beta', '0x' + '00'.repeat(32)],
    ['signal_hash', '한글'],
    ['user_address', '0x' + '12'.repeat(19)],
    ['user_address', 12345],
  ])('refuses %s = %j with 400 before reading anything', async (field, value) => {
    const d = deps();
    const res = await paid(request(app({ ...baseConfig, paymentMode: 'testnet' }, d)).post('/api/v1/prove'))
      .send({ circuit: 'coinbase_attestation', inputs: inputs({ [field]: value }) });
    expect(res.status).toBe(400);
    expect(d.reader.latestUid).not.toHaveBeenCalled();
    expect(settle).not.toHaveBeenCalled();
  });

  it.each(['signal_hash', 'nullifier', 'scope', 'domain', 'oprf_key_hash', 'oprf_response_y', 'user_address'])('refuses a missing %s', async (field) => {
    const d = deps();
    const body = inputs();
    delete (body as Record<string, unknown>)[field];
    const res = await request(app(baseConfig, d)).post('/api/v1/prove').set('X-Payment-Nonce', 'n').send({ circuit: 'coinbase_attestation', inputs: body });
    expect(res.status).toBe(400);
    expect(d.signer.signDigest).not.toHaveBeenCalled();
  });

  it('refuses an E2E-encrypted Coinbase payload: the server cannot sign what it cannot read', async () => {
    const d = deps();
    const res = await request(app({ ...baseConfig, teeMode: 'nitro' }, d)).post('/api/v1/prove').set('X-Payment-Nonce', 'n')
      .send({ circuit: 'coinbase_attestation', encrypted_payload: { keyId: 'k' } });
    expect(res.status).toBe(400);
    expect(res.body.error).toBe('E2E_UNSUPPORTED');
    expect(d.signer.signDigest).not.toHaveBeenCalled();
  });

  it('never proves a Coinbase request on routes built without a signer', async () => {
    const res = await request(app(baseConfig)).post('/api/v1/prove').set('X-Payment-Nonce', 'n').send({ circuit: 'coinbase_attestation', inputs: inputs() });
    expect(res.status).toBe(500);
    expect(res.body.message).toMatch(/statement signer is not configured/);
    expect(prove).not.toHaveBeenCalled();
  });


  it('binds an action on coinbase_attestation: the statement carries the EIP-712 digest, the prover the pair', async () => {
    const d = deps();
    const ds = '0x' + 'aa'.repeat(32), ah = '0x' + 'bb'.repeat(32);
    const res = await request(app(baseConfig, d)).post('/api/v1/prove').set('X-Payment-Nonce', 'n')
      .send({ circuit: 'coinbase_attestation', inputs: inputs({ domain_separator: ds, action_hash: ah }) });
    expect(res.status).toBe(200);
    const params = prove.mock.calls[0][1] as { domainSeparator: string; actionHash: string; statement: { clientData: Uint8Array } };
    expect(params).toMatchObject({ domainSeparator: ds, actionHash: ah });
    expect(ethers.hexlify(params.statement.clientData.slice(161, 193))).toBe(ethers.keccak256(ethers.concat(['0x1901', ds, ah])));
  });

  it('refuses half an action on coinbase_attestation before reading the attestation', async () => {
    const d = deps();
    const res = await request(app(baseConfig, d)).post('/api/v1/prove').set('X-Payment-Nonce', 'n')
      .send({ circuit: 'coinbase_attestation', inputs: inputs({ domain_separator: '0x' + 'aa'.repeat(32) }) });
    expect(res.status).toBe(400);
    expect(d.reader.latestUid).not.toHaveBeenCalled();
    expect(prove).not.toHaveBeenCalled();
  });

  it('signs a fresh statement per request (no reuse across concurrent requests)', async () => {
    const d = deps();
    const a = app(baseConfig, d);
    const [r1, r2] = await Promise.all([
      request(a).post('/api/v1/prove').set('X-Payment-Nonce', 'n').send({ circuit: 'coinbase_attestation', inputs: inputs() }),
      request(a).post('/api/v1/prove').set('X-Payment-Nonce', 'n').send({ circuit: 'coinbase_attestation', inputs: inputs({ signal_hash: '0x' + '12'.repeat(32) }) }),
    ]);
    expect([r1.status, r2.status]).toEqual([200, 200]);
    expect(d.signer.signDigest).toHaveBeenCalledTimes(2);
    const digests = prove.mock.calls.map(c => ethers.hexlify((c[1] as { statement: { clientData: Uint8Array } }).statement.clientData.slice(161, 193)));
    expect(new Set(digests).size).toBe(2);
  });
});

/*
 * giwa_attestation v2 (circuits giwa-attestation-v2): the same statement path
 * as Coinbase v2, with GIWA's schema and attester, GIWA's refusal codes and a
 * 233-byte statement ending in the record's expirationTime.
 */
describe('giwa_attestation v2 statement in the proof route', () => {
  const GIWA = 'giwa_attestation';
  const giwaDeps = (revocationTime = 0n, expirationTime = 0n) =>
    deps(revocationTime, { schema: GIWA_KYC_SCHEMA, attester: GIWA_ATTESTER_CONTRACT, expirationTime });
  const giwaInputs = (extra: Record<string, unknown> = {}) => inputs({ ...oprfWireInputs({}, GIWA), ...extra });
  const send = (d: ReturnType<typeof deps> | undefined, body: Record<string, unknown>, config: Config = { ...baseConfig, paymentMode: 'testnet' }) =>
    paid(request(app(config, d, GIWA)).post('/api/v1/prove')).send({ circuit: GIWA, ...body });

  it('reads GIWA\'s record and signs before settling, then proves with the 233-byte statement', async () => {
    const expiry = 4_000_000_000n;
    const d = giwaDeps(0n, expiry);
    const res = await send(d, { inputs: giwaInputs() });
    expect(res.status).toBe(200);
    expect(calls).toEqual(['read', 'sign', 'settle']);
    expect(d.reader.latestUid).toHaveBeenCalledWith(GIWA, WALLET);
    expect(d.reader.onChain).toHaveBeenCalledWith(UID, GIWA);
    const params = prove.mock.calls[0][1] as { statement: { clientData: Uint8Array; attestedAt: number } };
    const cd = params.statement.clientData;
    expect(cd.length).toBe(233);
    expect(ethers.hexlify(cd.slice(16, 48))).toBe(ethers.keccak256(ethers.toUtf8Bytes(GIWA)));
    expect(ethers.getAddress(ethers.hexlify(cd.slice(48, 68)))).toBe(WALLET);
    expect(ethers.hexlify(cd.slice(76, 108))).toBe(GIWA_KYC_SCHEMA);
    expect(ethers.getAddress(ethers.hexlify(cd.slice(108, 128)))).toBe(ethers.getAddress(GIWA_ATTESTER_CONTRACT));
    expect(ethers.hexlify(cd.slice(128, 160))).toBe(UID);
    expect(ethers.toBigInt(cd.slice(225, 233))).toBe(expiry);
    expect(ethers.toBigInt(cd.slice(68, 76))).toBe(BigInt(params.statement.attestedAt));
  });

  it.each([
    ['revoked', () => giwaDeps(5n), 'GIWA_ATTESTATION_REVOKED'],
    ['expired', () => giwaDeps(0n, 1n), 'GIWA_ATTESTATION_EXPIRED'],
    ['made under Coinbase\'s schema', () => deps(0n, { schema: COINBASE_KYC_SCHEMA, attester: GIWA_ATTESTER_CONTRACT }), 'NO_GIWA_ATTESTATION'],
    ['made by Coinbase\'s attester', () => deps(0n, { schema: GIWA_KYC_SCHEMA, attester: COINBASE_ATTESTER_CONTRACT }), 'NO_GIWA_ATTESTATION'],
  ] as const)('answers 403 and settles nothing for a record %s', async (_label, make, code) => {
    const d = make();
    const res = await send(d, { inputs: giwaInputs() });
    expect(res.status).toBe(403);
    expect(res.body.error).toBe(code);
    expect(d.signer.signDigest).not.toHaveBeenCalled();
    expect(settle).not.toHaveBeenCalled();
    expect(prove).not.toHaveBeenCalled();
  });

  it('answers NO_GIWA_ATTESTATION when the attester sent no attestation for the wallet', async () => {
    const d = giwaDeps();
    d.reader.latestUid.mockRejectedValueOnce(new Error('no attestAccount transaction'));
    const res = await send(d, { inputs: giwaInputs() });
    expect(res.status).toBe(403);
    expect(res.body.error).toBe('NO_GIWA_ATTESTATION');
    expect(settle).not.toHaveBeenCalled();
  });

  it('refuses an encrypted GIWA payload before anything is read', async () => {
    const d = giwaDeps();
    const res = await request(app({ ...baseConfig, teeMode: 'nitro' }, d, GIWA)).post('/api/v1/prove').set('X-Payment-Nonce', 'n')
      .send({ circuit: GIWA, encrypted_payload: { keyId: 'k' } });
    expect(res.status).toBe(400);
    expect(res.body.error).toBe('E2E_UNSUPPORTED');
    expect(d.reader.latestUid).not.toHaveBeenCalled();
  });

  it('never proves GIWA on routes built without a signer', async () => {
    const res = await send(undefined, { inputs: giwaInputs() });
    expect(res.status).toBe(500);
    expect(res.body.message).toMatch(/statement signer is not configured/);
    expect(prove).not.toHaveBeenCalled();
    expect(settle).not.toHaveBeenCalled();
  });

  it('binds GIWA\'s action digest into the statement and passes the pair to the prover', async () => {
    const d = giwaDeps();
    const ds = '0x' + 'aa'.repeat(32), ah = '0x' + 'bb'.repeat(32);
    const res = await send(d, { inputs: giwaInputs({ domain_separator: ds, action_hash: ah }) });
    expect(res.status).toBe(200);
    const params = prove.mock.calls[0][1] as { domainSeparator: string; actionHash: string; statement: { clientData: Uint8Array } };
    expect(params).toMatchObject({ domainSeparator: ds, actionHash: ah });
    expect(ethers.hexlify(params.statement.clientData.slice(161, 193))).toBe(ethers.keccak256(ethers.concat(['0x1901', ds, ah])));
  });
});
