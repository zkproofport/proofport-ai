/**
 * coinbase_attestation v2's server statement (src/input/coinbaseStatement.ts).
 *
 * Edge-case matrix (drawn up before the code):
 *   boundary   timestamp 0 / negative / fraction; expirationTime == now / now+1 / 0;
 *              DER integers of 31, 32 and 33 bytes; s exactly n/2 and n/2 + 1
 *   hostile    malformed DER (tag, length, trailing bytes, r = 0, r >= n);
 *              a key on another curve; a signer that signs with another key
 *   empty      missing env key; empty KMS signature; missing PEM
 *   UTF-8      N/A -- every field is fixed-length binary
 *   large      N/A -- client_data is fixed at 225 bytes; the route caps every field (proofRouteCoinbaseStatement)
 *   authz      the attestation must be Coinbase's, for this wallet, under the KYC schema
 *   race       N/A here (one statement per request, no shared state); route test checks order vs payment
 *   contract   reader.latestUid, reader.onChain, signer.signDigest and signer.publicKeyPem are all called
 *   integrity  client_data offsets match the circuit's spec; the signature verifies over SHA256(client_data)
 *   external   KMS / RPC / index failures surface as errors, a transient PEM failure is not cached
 *
 * coinbase_country_attestation v2 (227-byte statement, country at 225), the
 * same matrix plus:
 *   boundary   tx_length 0 / 300 / 301 / longer than the bytes; zero padding after tx_length
 *   hostile    attestAccount (KYC) transaction, another `to`, another wallet in the calldata,
 *              a legacy (type 0) transaction, non-hex, nonzero bytes after tx_length;
 *              EAS data that is not an ABI string
 *   empty      no raw_transaction / tx_length; empty country string
 *   UTF-8      "한국", lowercase "kr", "KOR" in the attestation or the transaction -- all refused
 *   authz      KYC schema on chain for a Country request; KYC-tag nullifier on Country
 *   contract   latestUid is asked for the COUNTRY schema; the statement is never signed on mismatch
 *   integrity  client_data[225..227] is the attested country; tag/schema are Country's
 */
import { describe, it, expect, vi } from 'vitest';
import { ethers } from 'ethers';
import { generateKeyPairSync, createPublicKey } from 'node:crypto';
// ethers 6's own P-256 implementation (ethers depends on @noble/curves 1.2.0):
// node:crypto cannot sign a pre-computed digest, which is what KMS does.
import { p256 as nobleP256 } from '@noble/curves/p256';

const kmsMock = vi.hoisted(() => ({
  getPublicKey: vi.fn(),
  asymmetricSign: vi.fn(),
}));
vi.mock('@google-cloud/kms', () => ({
  KeyManagementServiceClient: class {
    getPublicKey = kmsMock.getPublicKey;
    asymmetricSign = kmsMock.asymmetricSign;
  },
}));

import {
  buildClientData,
  confirmUnrevoked,
  derToLowSRawSignature,
  KmsStatementSigner,
  prepareServerStatement,
  requestDigest,
  statementSignerFromEnv,
  StatementRefusal,
  verifyRawP256,
  CLIENT_DATA_LEN,
  COINBASE_KYC_SCHEMA,
  type AttestationReader,
  type StatementSigner,
} from '../src/input/coinbaseStatement.js';
import { COINBASE_ATTESTER_CONTRACT } from '../src/config/contracts.js';

const N = BigInt('0xffffffff00000000ffffffffffffffffbce6faada7179e84f3b9cac2fc632551');
const WALLET = '0xD6C714247037E5201B7e3dEC97a3ab59a9d2F739';
const UID = '0x' + '5a'.repeat(32);
const SCOPE = ethers.getBytes(ethers.keccak256(ethers.toUtf8Bytes('proofport')));
// The OPRF scope FIELD the statement binds: keccak256(name) mod p. For
// "zkproofport.app" the keccak is above p, so the two differ
// (proofport-oprf/REQUEST-VERIFIER.md test vector).
const P = 21888242871839275222246405745257275088548364400416034343698204186575808495617n;
const SCOPE_NAME = 'zkproofport.app';
const SCOPE_KECCAK = ethers.keccak256(ethers.toUtf8Bytes(SCOPE_NAME));
const SCOPE_FIELD = '0x' + (BigInt(SCOPE_KECCAK) % P).toString(16).padStart(64, '0');
const SIGNAL = ethers.getBytes(ethers.keccak256(ethers.toUtf8Bytes('signal')));
const NOW_MS = 1_800_000_000_000;
const KEY_VERSION = 'projects/p/locations/us-central1/keyRings/r/cryptoKeys/k/cryptoKeyVersions/1';

function p256() {
  const privateKey = nobleP256.utils.randomPrivateKey();
  const pub = nobleP256.getPublicKey(privateKey, false); // 04 || X || Y
  const b64 = (b: Uint8Array) => Buffer.from(b).toString('base64url');
  const pem = createPublicKey({ key: { kty: 'EC', crv: 'P-256', x: b64(pub.slice(1, 33)), y: b64(pub.slice(33)) }, format: 'jwk' })
    .export({ format: 'pem', type: 'spki' }).toString();
  return { privateKey, pem };
}

/** A signer that signs like KMS: DER over a precomputed SHA-256 digest. */
function localSigner(key = p256(), override?: (der: Uint8Array) => Uint8Array): StatementSigner & { signDigest: ReturnType<typeof vi.fn>; publicKeyPem: ReturnType<typeof vi.fn> } {
  return {
    signDigest: vi.fn(async (digest: Uint8Array) => {
      // lowS: false, as KMS promises nothing about s.
      const der = nobleP256.sign(digest, key.privateKey, { lowS: false }).toDERRawBytes();
      return override ? override(der) : der;
    }),
    publicKeyPem: vi.fn(async () => key.pem),
  };
}

function reader(overrides: Partial<Awaited<ReturnType<AttestationReader['onChain']>>> = {}, latest: () => Promise<string> = async () => UID) {
  return {
    latestUid: vi.fn(latest),
    onChain: vi.fn(async (uid: string) => ({
      uid,
      schema: COINBASE_KYC_SCHEMA,
      recipient: WALLET.toLowerCase(),
      attester: COINBASE_ATTESTER_CONTRACT,
      revocationTime: 0n,
      expirationTime: 0n,
      ...overrides,
    })),
  };
}

function der(r: bigint, s: bigint): Uint8Array {
  const int = (v: bigint) => {
    let b = ethers.getBytes(ethers.toBeHex(v));
    if (b[0] & 0x80) b = ethers.getBytes(ethers.concat(['0x00', b]));
    return ethers.getBytes(ethers.concat(['0x02', ethers.toBeHex(b.length, 1), b]));
  };
  const body = ethers.getBytes(ethers.concat([int(r), int(s)]));
  return ethers.getBytes(ethers.concat(['0x30', ethers.toBeHex(body.length, 1), body]));
}

describe('requestDigest', () => {
  it('is EIP-191 over the signal hash without an action', () => {
    expect(ethers.hexlify(requestDigest(SIGNAL))).toBe(ethers.hashMessage(SIGNAL));
  });
  it('is the EIP-712 digest with an action', () => {
    const d = '0x' + 'aa'.repeat(32);
    const a = '0x' + 'bb'.repeat(32);
    expect(ethers.hexlify(requestDigest(SIGNAL, d, a))).toBe(ethers.keccak256(ethers.concat(['0x1901', d, a])));
  });
  it('refuses half an action', () => {
    expect(() => requestDigest(SIGNAL, '0x' + 'aa'.repeat(32))).toThrow(/Half an action/);
    expect(() => requestDigest(SIGNAL, undefined, '0x' + 'aa'.repeat(32))).toThrow(/Half an action/);
  });
  it('refuses a signal hash that is not 32 bytes', () => {
    expect(() => requestDigest(new Uint8Array(31))).toThrow(/not 32/);
  });
});

describe('buildClientData', () => {
  const digest = new Uint8Array(32).fill(0x77);
  const cd = buildClientData({ circuitId: 'coinbase_attestation', wallet: WALLET.toLowerCase(), timestamp: 1_800_000_000, attestationUid: UID, requestDigest: digest, scope: SCOPE });

  it('is 225 bytes at the offsets the circuit reads (client_data.nr)', () => {
    expect(cd.length).toBe(CLIENT_DATA_LEN);
    expect(new TextDecoder().decode(cd.slice(0, 16))).toBe('ZKProofport/AA/1');
    expect(ethers.hexlify(cd.slice(16, 48))).toBe(ethers.keccak256(ethers.toUtf8Bytes('coinbase_attestation')));
    expect(ethers.getAddress(ethers.hexlify(cd.slice(48, 68)))).toBe(WALLET);
    expect(new DataView(cd.buffer, cd.byteOffset + 68, 8).getBigUint64(0, false)).toBe(1_800_000_000n);
    expect(ethers.hexlify(cd.slice(76, 108))).toBe(COINBASE_KYC_SCHEMA);
    expect(ethers.getAddress(ethers.hexlify(cd.slice(108, 128)))).toBe(COINBASE_ATTESTER_CONTRACT);
    expect(ethers.hexlify(cd.slice(128, 160))).toBe(UID);
    expect(cd[160]).toBe(0);
    expect(ethers.hexlify(cd.slice(161, 193))).toBe(ethers.hexlify(digest));
    expect(ethers.hexlify(cd.slice(193, 225))).toBe(ethers.hexlify(SCOPE));
  });
  it.each([0, -1, 1.5, Number.MAX_SAFE_INTEGER + 1])('refuses timestamp %s', (timestamp) => {
    expect(() => buildClientData({ circuitId: 'coinbase_attestation', wallet: WALLET, timestamp, attestationUid: UID, requestDigest: digest, scope: SCOPE })).toThrow(/timestamp/);
  });
  it('refuses a short uid, digest or scope', () => {
    expect(() => buildClientData({ circuitId: 'coinbase_attestation', wallet: WALLET, timestamp: 1, attestationUid: '0x' + '5a'.repeat(31), requestDigest: digest, scope: SCOPE })).toThrow(/field 6/);
    expect(() => buildClientData({ circuitId: 'coinbase_attestation', wallet: WALLET, timestamp: 1, attestationUid: UID, requestDigest: new Uint8Array(31), scope: SCOPE })).toThrow(/field 8/);
    expect(() => buildClientData({ circuitId: 'coinbase_attestation', wallet: WALLET, timestamp: 1, attestationUid: UID, requestDigest: digest, scope: new Uint8Array(33) })).toThrow(/field 9/);
  });
  it('refuses a malformed wallet', () => {
    expect(() => buildClientData({ circuitId: 'coinbase_attestation', wallet: '0x1234', timestamp: 1, attestationUid: UID, requestDigest: digest, scope: SCOPE })).toThrow();
  });
});

describe('derToLowSRawSignature', () => {
  it('passes a low s through and left-pads short integers', () => {
    const raw = derToLowSRawSignature(der(5n, 7n));
    expect(raw.length).toBe(64);
    expect(BigInt(ethers.hexlify(raw.slice(0, 32)))).toBe(5n);
    expect(BigInt(ethers.hexlify(raw.slice(32)))).toBe(7n);
  });
  it('normalises s > n/2 to n - s, and keeps s == n/2', () => {
    const half = N >> 1n;
    expect(BigInt(ethers.hexlify(derToLowSRawSignature(der(1n, half + 1n)).slice(32)))).toBe(N - half - 1n);
    expect(BigInt(ethers.hexlify(derToLowSRawSignature(der(1n, half)).slice(32)))).toBe(half);
  });
  it('accepts a 33-byte INTEGER (leading zero for a high bit)', () => {
    const r = BigInt('0x' + 'f0'.repeat(32)) % N;
    expect(BigInt(ethers.hexlify(derToLowSRawSignature(der(r, 3n)).slice(0, 32)))).toBe(r);
  });
  it.each([
    ['not a sequence', () => { const d = der(1n, 2n); d[0] = 0x31; return d; }],
    ['wrong length', () => { const d = der(1n, 2n); d[1] += 1; return d; }],
    ['trailing bytes', () => { const d = der(1n, 2n); return ethers.getBytes(ethers.concat([ethers.concat(['0x30', ethers.toBeHex(d[1] + 1, 1)]), d.slice(2), '0x00'])); }],
    ['r = 0', () => der(0n, 2n)],
    ['r >= n', () => der(N, 2n)],
    ['s = 0', () => der(1n, 0n)],
    ['too short', () => new Uint8Array([0x30, 0x00])],
  ])('refuses %s', (_name, make) => {
    expect(() => derToLowSRawSignature(make())).toThrow(/Malformed DER/);
  });
});

describe('verifyRawP256', () => {
  it('refuses a key on another curve', async () => {
    const k1 = generateKeyPairSync('ec', { namedCurve: 'secp256k1' }).publicKey.export({ format: 'pem', type: 'spki' }).toString();
    await expect(verifyRawP256(k1, new Uint8Array(1), new Uint8Array(64))).rejects.toThrow(/P-256/);
  });
});

describe('confirmUnrevoked', () => {
  const now = 1_800_000_000;
  it('returns the uid of an unrevoked, unexpired Coinbase KYC attestation (case-insensitive addresses)', async () => {
    await expect(confirmUnrevoked(reader(), 'coinbase_attestation', WALLET, now)).resolves.toMatchObject({ uid: UID });
  });
  it('accepts an expiration one second in the future', async () => {
    await expect(confirmUnrevoked(reader({ expirationTime: BigInt(now + 1) }), 'coinbase_attestation', WALLET, now)).resolves.toMatchObject({ uid: UID });
  });
  it.each([
    ['revoked', { revocationTime: 1n }, 'COINBASE_ATTESTATION_REVOKED'],
    ['expired at now', { expirationTime: BigInt(now) }, 'COINBASE_ATTESTATION_EXPIRED'],
    ['expired before now', { expirationTime: 1n }, 'COINBASE_ATTESTATION_EXPIRED'],
    ['another schema', { schema: '0x' + '00'.repeat(32) }, 'NO_COINBASE_ATTESTATION'],
    ['another recipient', { recipient: '0x' + '11'.repeat(20) }, 'NO_COINBASE_ATTESTATION'],
    ['another attester', { attester: '0x' + '22'.repeat(20) }, 'NO_COINBASE_ATTESTATION'],
    ['not on chain (zero uid)', { uid: '0x' + '00'.repeat(32) }, 'NO_COINBASE_ATTESTATION'],
  ])('refuses %s', async (_name, override, code) => {
    await expect(confirmUnrevoked(reader(override as never), 'coinbase_attestation', WALLET, now)).rejects.toMatchObject({ code });
  });
  it('refuses when the index finds nothing', async () => {
    await expect(confirmUnrevoked(reader({}, async () => { throw new Error('No attestation found'); }), 'coinbase_attestation', WALLET, now))
      .rejects.toMatchObject({ code: 'NO_COINBASE_ATTESTATION' });
  });
  it('treats a malformed uid from the index as a server error, not a refusal', async () => {
    const err = await confirmUnrevoked(reader({}, async () => '0x1234'), 'coinbase_attestation', WALLET, now).catch(e => e);
    expect(err).not.toBeInstanceOf(StatementRefusal);
    expect(String(err.message)).toMatch(/malformed uid/);
  });
  it('lets an RPC failure surface as an error', async () => {
    const r = reader();
    r.onChain.mockRejectedValueOnce(new Error('rpc down'));
    await expect(confirmUnrevoked(r, 'coinbase_attestation', WALLET, now)).rejects.toThrow('rpc down');
  });
});

describe('prepareServerStatement', () => {
  const input = () => ({
    circuitId: 'coinbase_attestation' as const,
    userAddress: WALLET.toLowerCase(),
    signalHash: SIGNAL,
    scopeField: SCOPE_FIELD,
  });

  it('reads on chain, signs SHA256(client_data) and returns a low-s signature that verifies', async () => {
    const r = reader();
    const signer = localSigner();
    const st = await prepareServerStatement(input(), { reader: r, signer, now: () => NOW_MS });
    expect(r.latestUid).toHaveBeenCalledWith('coinbase_attestation', WALLET);
    expect(r.onChain).toHaveBeenCalledWith(UID, 'coinbase_attestation');
    expect(signer.signDigest).toHaveBeenCalledOnce();
    expect(ethers.hexlify(signer.signDigest.mock.calls[0][0])).toBe(ethers.sha256(st.clientData));
    expect(signer.publicKeyPem).toHaveBeenCalled();
    expect(st.attestedAt).toBe(NOW_MS / 1000);
    expect(st.attestationUid).toBe(UID);
    expect(BigInt(ethers.hexlify(st.signature.slice(32))) <= N >> 1n).toBe(true);
    await expect(verifyRawP256(await signer.publicKeyPem(), st.clientData, st.signature)).resolves.toBe(true);
    expect(ethers.hexlify(st.clientData.slice(161, 193))).toBe(ethers.hashMessage(SIGNAL));
  });

  it('normalises a high-s signature from the signer', async () => {
    const key = p256();
    const highS = (d: Uint8Array) => {
      const raw = derToLowSRawSignature(d);
      return der(BigInt(ethers.hexlify(raw.slice(0, 32))), N - BigInt(ethers.hexlify(raw.slice(32))));
    };
    const st = await prepareServerStatement(input(), { reader: reader(), signer: localSigner(key, highS), now: () => NOW_MS });
    expect(BigInt(ethers.hexlify(st.signature.slice(32))) <= N >> 1n).toBe(true);
    await expect(verifyRawP256(key.pem, st.clientData, st.signature)).resolves.toBe(true);
  });

  it('refuses to return a signature made by a key other than the one it reports', async () => {
    const signer = localSigner();
    signer.publicKeyPem.mockResolvedValue(p256().pem);
    await expect(prepareServerStatement(input(), { reader: reader(), signer, now: () => NOW_MS })).rejects.toThrow(/does not verify/);
  });

  it('binds the OPRF scope field big-endian, not the unreduced keccak (they differ for this name)', async () => {
    expect(SCOPE_FIELD).toBe('0x18710bf90bfc93f0c5e493223ae90dd38acb94ecce696da5005658255fed19cc');
    expect(SCOPE_FIELD).not.toBe(SCOPE_KECCAK);
    const st = await prepareServerStatement(input(), { reader: reader(), signer: localSigner(), now: () => NOW_MS });
    expect(ethers.hexlify(st.clientData.slice(193, 225))).toBe(SCOPE_FIELD);
  });

  it.each([
    ['31 bytes', '0x' + '11'.repeat(31)],
    ['not hex', '0x' + 'zz'.repeat(32)],
    ['exactly p', '0x' + P.toString(16).padStart(64, '0')],
    ['the unreduced keccak (above p)', SCOPE_KECCAK],
    ['empty', ''],
  ])('refuses a scope field that is %s before reading anything or signing', async (_n, scopeField) => {
    const r = reader();
    const signer = localSigner();
    await expect(prepareServerStatement({ ...input(), scopeField }, { reader: r, signer }))
      .rejects.toMatchObject({ code: 'INVALID_REQUEST' });
    expect(r.latestUid).not.toHaveBeenCalled();
    expect(signer.signDigest).not.toHaveBeenCalled();
  });

  it('does not sign for a revoked attestation', async () => {
    const signer = localSigner();
    await expect(prepareServerStatement(input(), { reader: reader({ revocationTime: 5n }), signer, now: () => NOW_MS }))
      .rejects.toMatchObject({ code: 'COINBASE_ATTESTATION_REVOKED' });
    expect(signer.signDigest).not.toHaveBeenCalled();
  });

  it('binds the EIP-712 digest when an action is given', async () => {
    const d = '0x' + 'aa'.repeat(32);
    const a = '0x' + 'bb'.repeat(32);
    const st = await prepareServerStatement({ ...input(), domainSeparator: d, actionHash: a }, { reader: reader(), signer: localSigner(), now: () => NOW_MS });
    expect(ethers.hexlify(st.clientData.slice(161, 193))).toBe(ethers.keccak256(ethers.concat(['0x1901', d, a])));
  });
});

describe('KmsStatementSigner', () => {
  it.each(['', 'projects/p/locations/l/keyRings/r/cryptoKeys/k', 'projects/p/locations/l/keyRings/r/cryptoKeys/k/cryptoKeyVersions/x'])(
    'refuses key name %j', (name) => {
      expect(() => new KmsStatementSigner(name)).toThrow(/COINBASE_STATEMENT_KMS_KEY must be a key version/);
    });

  it('signs a 32-byte digest by asymmetricSign with digest.sha256 on the configured version', async () => {
    kmsMock.asymmetricSign.mockResolvedValueOnce([{ name: KEY_VERSION, signature: new Uint8Array([0x30, 1, 2]) }]);
    const signer = new KmsStatementSigner(KEY_VERSION);
    const digest = new Uint8Array(32).fill(3);
    await expect(signer.signDigest(digest)).resolves.toEqual(new Uint8Array([0x30, 1, 2]));
    expect(kmsMock.asymmetricSign).toHaveBeenLastCalledWith({ name: KEY_VERSION, digest: { sha256: digest } });
  });

  it('refuses a digest that is not 32 bytes', async () => {
    await expect(new KmsStatementSigner(KEY_VERSION).signDigest(new Uint8Array(31))).rejects.toThrow(/not 32/);
  });

  it('refuses a response signed by another version, or an empty signature', async () => {
    kmsMock.asymmetricSign.mockResolvedValueOnce([{ name: KEY_VERSION.replace(/1$/, '2'), signature: new Uint8Array([1]) }]);
    await expect(new KmsStatementSigner(KEY_VERSION).signDigest(new Uint8Array(32))).rejects.toThrow(/signed with/);
    kmsMock.asymmetricSign.mockResolvedValueOnce([{ name: KEY_VERSION, signature: new Uint8Array() }]);
    await expect(new KmsStatementSigner(KEY_VERSION).signDigest(new Uint8Array(32))).rejects.toThrow(/empty signature/);
  });

  it('refuses a key of another algorithm', async () => {
    kmsMock.getPublicKey.mockResolvedValueOnce([{ algorithm: 'EC_SIGN_SECP256K1_SHA256', pem: 'x' }]);
    await expect(new KmsStatementSigner(KEY_VERSION).publicKeyPem()).rejects.toThrow(/EC_SIGN_P256_SHA256/);
  });

  it('does not cache a failed public-key read', async () => {
    const pem = p256().pem;
    kmsMock.getPublicKey.mockRejectedValueOnce(new Error('unavailable')).mockResolvedValueOnce([{ algorithm: 'EC_SIGN_P256_SHA256', pem }]);
    const signer = new KmsStatementSigner(KEY_VERSION);
    await expect(signer.publicKeyPem()).rejects.toThrow('unavailable');
    await expect(signer.publicKeyPem()).resolves.toBe(pem);
    expect(createPublicKey(pem)).toBeTruthy();
  });

  it('is required: no environment key, no signer', () => {
    expect(() => statementSignerFromEnv({})).toThrow(/COINBASE_STATEMENT_KMS_KEY environment variable is required/);
    expect(statementSignerFromEnv({ COINBASE_STATEMENT_KMS_KEY: KEY_VERSION })).toBeInstanceOf(KmsStatementSigner);
  });
});

// ─── coinbase_country_attestation v2 ────────────────────────────────────

import {
  attestedCountry,
  transactionCountry,
  COUNTRY_CLIENT_DATA_LEN,
  COINBASE_COUNTRY_SCHEMA,
} from '../src/input/coinbaseStatement.js';

const COUNTRY_ID = 'coinbase_country_attestation' as const;
const ATTESTER_KEY = new ethers.Wallet(ethers.keccak256(ethers.toUtf8Bytes('country v2 test attester')));

/** A signed attestCountry(uint256) transaction, as Coinbase's attester sends it. */
async function countryTx(o: { country?: string; wallet?: string; to?: string; selector?: string; type?: number } = {}) {
  const country = ethers.hexlify(ethers.toUtf8Bytes(o.country ?? 'KR'));
  const data = ethers.concat([o.selector ?? '0x0a225248', '0x' + '00'.repeat(10), country, o.wallet ?? WALLET]);
  const raw = await ATTESTER_KEY.signTransaction({
    type: o.type ?? 2, chainId: 8453, nonce: 7, to: o.to ?? COINBASE_ATTESTER_CONTRACT, data,
    gasLimit: 100000, ...(o.type === 0 ? { gasPrice: 1n } : { maxFeePerGas: 2n, maxPriorityFeePerGas: 1n }),
  });
  return { raw, length: ethers.getBytes(raw).length };
}

const easString = (v: string) => ethers.AbiCoder.defaultAbiCoder().encode(['string'], [v]);

function countryReader(country = 'KR', overrides: Partial<Awaited<ReturnType<AttestationReader['onChain']>>> = {}) {
  return {
    latestUid: vi.fn(async () => UID),
    onChain: vi.fn(async (uid: string) => ({
      uid, schema: COINBASE_COUNTRY_SCHEMA, recipient: WALLET, attester: COINBASE_ATTESTER_CONTRACT,
      revocationTime: 0n, expirationTime: 0n, data: easString(country), ...overrides,
    })),
  };
}

describe('Country statement layout', () => {
  const digest = new Uint8Array(32).fill(0x77);
  const base = { wallet: WALLET, timestamp: 1_800_000_000, attestationUid: UID, requestDigest: digest, scope: SCOPE };

  it('is 227 bytes: KYC layout with the Country tag and schema, then the country', () => {
    const cd = buildClientData({ circuitId: COUNTRY_ID, ...base, country: 'KR' });
    expect(cd.length).toBe(COUNTRY_CLIENT_DATA_LEN);
    expect(new TextDecoder().decode(cd.slice(0, 16))).toBe('ZKProofport/AA/1');
    expect(ethers.hexlify(cd.slice(16, 48))).toBe(ethers.keccak256(ethers.toUtf8Bytes('coinbase_country_attestation')));
    expect(ethers.hexlify(cd.slice(76, 108))).toBe(COINBASE_COUNTRY_SCHEMA);
    expect(cd[160]).toBe(0);
    expect(ethers.hexlify(cd.slice(193, 225))).toBe(ethers.hexlify(SCOPE));
    expect(Array.from(cd.slice(225))).toEqual([0x4b, 0x52]);
  });
  it('refuses a Country statement without a country, and a KYC one with', () => {
    expect(() => buildClientData({ circuitId: COUNTRY_ID, ...base })).toThrow(/needs country/);
    expect(() => buildClientData({ circuitId: 'coinbase_attestation', ...base, country: 'KR' })).toThrow(/takes no country/);
  });
  it.each(['kr', 'KOR', 'K', '', '한국', 'K\u0000'])('refuses country %j', (country) => {
    expect(() => buildClientData({ circuitId: COUNTRY_ID, ...base, country })).toThrow(/two ASCII letters/);
  });
  it('refuses an unknown circuit by name', () => {
    expect(() => buildClientData({ circuitId: 'dojang_playground' as never, ...base })).toThrow(/No revocation statement for circuit 'dojang_playground'/);
    expect(() => buildClientData({ circuitId: 'oidc_domain_attestation' as never, ...base })).toThrow(/No revocation statement for circuit 'oidc_domain_attestation'/);
  });
});

describe('attestedCountry', () => {
  it('reads the verifiedCountry string', () => {
    expect(attestedCountry(UID, easString('KR'))).toBe('KR');
  });
  it.each(['kr', 'KOR', 'K', '', '한국', 'U\u0000'])('refuses %j', (v) => {
    expect(() => attestedCountry(UID, easString(v))).toThrow(StatementRefusal);
    try { attestedCountry(UID, easString(v)); } catch (e) { expect((e as StatementRefusal).code).toBe('COINBASE_COUNTRY_UNREADABLE'); }
  });
  it('refuses data that is not an ABI string', () => {
    expect(() => attestedCountry(UID, '0x1234')).toThrow(/does not hold an ABI-encoded string/);
  });
});

describe('transactionCountry', () => {
  it('reads the country at calldata[14..16] for this wallet', async () => {
    const tx = await countryTx();
    expect(transactionCountry(tx.raw, tx.length, WALLET.toLowerCase())).toBe('KR');
  });
  it('accepts the transaction zero-padded to the 300-byte buffer', async () => {
    const tx = await countryTx();
    const padded = ethers.hexlify(ethers.concat([tx.raw, new Uint8Array(300 - tx.length)]));
    expect(transactionCountry(padded, tx.length, WALLET)).toBe('KR');
  });
  it.each([
    ['an attestAccount (KYC) call', { selector: '0x56feed5e' }, /not an attestCountry/],
    ["a call to another contract", { to: '0x' + '33'.repeat(20) }, /not sent to Coinbase's attester/],
    ['another wallet', { wallet: '0x' + '44'.repeat(20) }, /attests another wallet/],
    ['a legacy transaction', { type: 0 }, /type 0/],
    ['a lowercase country', { country: 'kr' }, /not a two-letter code/],
  ])('refuses %s', async (_name, o, error) => {
    const tx = await countryTx(o as never);
    expect(() => transactionCountry(tx.raw, tx.length, WALLET)).toThrow(error);
  });
  it('refuses lengths outside 1..300 and lengths the bytes do not match', async () => {
    const tx = await countryTx();
    expect(() => transactionCountry(tx.raw, 0, WALLET)).toThrow(/length 0/);
    expect(() => transactionCountry(tx.raw, 301, WALLET)).toThrow(/length 301/);
    expect(() => transactionCountry(tx.raw, tx.length + 1, WALLET)).toThrow(/does not match tx_length/);
    expect(() => transactionCountry(tx.raw, tx.length - 1, WALLET)).toThrow(/does not match tx_length/);
  });
  it('refuses non-hex and nonzero bytes after tx_length', async () => {
    const tx = await countryTx();
    expect(() => transactionCountry('not hex', tx.length, WALLET)).toThrow(/0x-prefixed hex/);
    expect(() => transactionCountry(tx.raw + '01', tx.length, WALLET)).toThrow(/does not match tx_length/);
  });
});

describe('prepareServerStatement for coinbase_country_attestation', () => {
  const input = async (o: Parameters<typeof countryTx>[0] = {}) => {
    const tx = await countryTx(o);
    return {
      circuitId: COUNTRY_ID,
      userAddress: WALLET.toLowerCase(),
      signalHash: SIGNAL,
      scopeField: SCOPE_FIELD,
      rawTransaction: tx.raw,
      txLength: tx.length,
    };
  };

  it('reads the Country attestation, binds its country and signs 227 bytes that verify', async () => {
    const r = countryReader('KR');
    const signer = localSigner();
    const st = await prepareServerStatement(await input(), { reader: r, signer, now: () => NOW_MS });
    expect(r.latestUid).toHaveBeenCalledWith(COUNTRY_ID, WALLET);
    expect(st.clientData.length).toBe(227);
    expect(new TextDecoder().decode(st.clientData.slice(225))).toBe('KR');
    expect(ethers.hexlify(st.clientData.slice(16, 48))).toBe(ethers.keccak256(ethers.toUtf8Bytes(COUNTRY_ID)));
    expect(ethers.hexlify(signer.signDigest.mock.calls[0][0])).toBe(ethers.sha256(st.clientData));
    await expect(verifyRawP256(await signer.publicKeyPem(), st.clientData, st.signature)).resolves.toBe(true);
    expect(st.attestedAt).toBe(NOW_MS / 1000);
  });

  it('refuses, unsigned, a transaction whose country the current attestation does not name', async () => {
    const signer = localSigner();
    await expect(prepareServerStatement(await input({ country: 'US' }), { reader: countryReader('KR'), signer, now: () => NOW_MS }))
      .rejects.toMatchObject({ code: 'COINBASE_COUNTRY_MISMATCH' });
    expect(signer.signDigest).not.toHaveBeenCalled();
  });

  it('refuses a KYC-schema attestation for a Country request', async () => {
    await expect(prepareServerStatement(await input(), { reader: countryReader('KR', { schema: COINBASE_KYC_SCHEMA }), signer: localSigner(), now: () => NOW_MS }))
      .rejects.toMatchObject({ code: 'NO_COINBASE_ATTESTATION' });
  });

  it('refuses an unreadable attested country', async () => {
    await expect(prepareServerStatement(await input(), { reader: countryReader('kr'), signer: localSigner(), now: () => NOW_MS }))
      .rejects.toMatchObject({ code: 'COINBASE_COUNTRY_UNREADABLE' });
  });

  it('does not sign for a revoked Country attestation', async () => {
    const signer = localSigner();
    await expect(prepareServerStatement(await input(), { reader: countryReader('KR', { revocationTime: 9n }), signer, now: () => NOW_MS }))
      .rejects.toMatchObject({ code: 'COINBASE_ATTESTATION_REVOKED' });
    expect(signer.signDigest).not.toHaveBeenCalled();
  });

  it('binds the OPRF scope field big-endian in the 227-byte statement', async () => {
    const st = await prepareServerStatement(await input(), { reader: countryReader('KR'), signer: localSigner(), now: () => NOW_MS });
    expect(ethers.hexlify(st.clientData.slice(193, 225))).toBe(SCOPE_FIELD);
  });

  it('refuses a missing or malformed transaction before reading anything', async () => {
    const r = countryReader();
    const { rawTransaction: _raw, txLength: _len, ...noTx } = await input();
    await expect(prepareServerStatement(noTx, { reader: r, signer: localSigner() })).rejects.toMatchObject({ code: 'INVALID_REQUEST' });
    await expect(prepareServerStatement(await input({ selector: '0x56feed5e' }), { reader: r, signer: localSigner() }))
      .rejects.toMatchObject({ code: 'INVALID_REQUEST' });
    expect(r.latestUid).not.toHaveBeenCalled();
  });

  it('binds the EIP-712 digest when an action is given', async () => {
    const d = '0x' + 'aa'.repeat(32);
    const a = '0x' + 'bb'.repeat(32);
    const st = await prepareServerStatement({ ...(await input()), domainSeparator: d, actionHash: a }, { reader: countryReader(), signer: localSigner(), now: () => NOW_MS });
    expect(ethers.hexlify(st.clientData.slice(161, 193))).toBe(ethers.keccak256(ethers.concat(['0x1901', d, a])));
  });
});

/*
 * giwa_attestation v2 (circuits giwa-v2-libs statement.nr): Coinbase KYC's
 * 225-byte layout with GIWA's schema and attester, plus the record's 8-byte
 * big-endian expirationTime at 225 (233 bytes). Refusal codes are GIWA's.
 */
describe('GIWA statement layout', () => {
  const GIWA = 'giwa_attestation' as const;
  const digest = new Uint8Array(32).fill(0x44);
  const base = { wallet: WALLET, timestamp: 1_800_000_000, attestationUid: UID, requestDigest: digest, scope: SCOPE };

  it('is 233 bytes: magic, circuit, wallet, time, GIWA schema and attester, uid, revoked, digest, scope, expiry', async () => {
    const { GIWA_KYC_SCHEMA, GIWA_CLIENT_DATA_LEN } = await import('../src/input/coinbaseStatement.js');
    const { GIWA_ATTESTER_CONTRACT } = await import('../src/config/contracts.js');
    const cd = buildClientData({ circuitId: GIWA, ...base, expirationTime: 0x0102030405060708n });
    expect(cd.length).toBe(GIWA_CLIENT_DATA_LEN);
    expect(cd.length).toBe(233);
    expect(ethers.toUtf8String(cd.slice(0, 16))).toBe('ZKProofport/AA/1');
    expect(ethers.hexlify(cd.slice(16, 48))).toBe(ethers.keccak256(ethers.toUtf8Bytes(GIWA)));
    expect(ethers.getAddress(ethers.hexlify(cd.slice(48, 68)))).toBe(WALLET);
    expect(ethers.toBigInt(cd.slice(68, 76))).toBe(1_800_000_000n);
    expect(ethers.hexlify(cd.slice(76, 108))).toBe(GIWA_KYC_SCHEMA);
    expect(ethers.getAddress(ethers.hexlify(cd.slice(108, 128)))).toBe(ethers.getAddress(GIWA_ATTESTER_CONTRACT));
    expect(ethers.hexlify(cd.slice(128, 160))).toBe(UID);
    expect(cd[160]).toBe(0);
    expect(cd.slice(161, 193)).toEqual(digest);
    expect(cd.slice(193, 225)).toEqual(SCOPE);
    expect(ethers.hexlify(cd.slice(225, 233))).toBe('0x0102030405060708');
  });

  it.each([[0n, '0x0000000000000000'], [1_800_000_001n, '0x000000006b49d201'], [2n ** 64n - 1n, '0xffffffffffffffff']])('writes expirationTime %s big-endian', (exp, hex) => {
    expect(ethers.hexlify(buildClientData({ circuitId: GIWA, ...base, expirationTime: exp }).slice(225))).toBe(hex);
  });

  it.each([[1_800_000_000n], [1n], [1_799_999_999n]])('refuses an expirationTime %s at or before the statement time', exp => {
    expect(() => buildClientData({ circuitId: GIWA, ...base, expirationTime: exp })).toThrow(/had expired/);
  });

  it.each([[-1n], [2n ** 64n]])('refuses an expirationTime %s that is not a u64', exp => {
    expect(() => buildClientData({ circuitId: GIWA, ...base, expirationTime: exp })).toThrow(/not a u64/);
  });

  it('needs expirationTime for GIWA and takes none for Coinbase; refuses a country on GIWA', () => {
    expect(() => buildClientData({ circuitId: GIWA, ...base })).toThrow(/needs expirationTime/);
    expect(() => buildClientData({ circuitId: 'coinbase_attestation', ...base, expirationTime: 0n })).toThrow(/takes no expirationTime/);
    expect(() => buildClientData({ circuitId: GIWA, ...base, expirationTime: 0n, country: 'KR' })).toThrow(/takes no country/);
  });
});

describe('confirmUnrevoked for giwa_attestation', () => {
  async function giwaReader(overrides: Record<string, unknown> = {}) {
    const { GIWA_KYC_SCHEMA } = await import('../src/input/coinbaseStatement.js');
    const { GIWA_ATTESTER_CONTRACT } = await import('../src/config/contracts.js');
    return {
      latestUid: vi.fn(async () => UID),
      onChain: vi.fn(async (uid: string) => ({
        uid, schema: GIWA_KYC_SCHEMA, recipient: WALLET, attester: GIWA_ATTESTER_CONTRACT,
        revocationTime: 0n, expirationTime: 0n, data: '0x', ...overrides,
      })),
    };
  }
  const NOW = 1_800_000_000;

  it('returns the uid and the record\'s expirationTime, reading GIWA\'s chain', async () => {
    const r = await giwaReader({ expirationTime: 1_900_000_000n });
    await expect(confirmUnrevoked(r, 'giwa_attestation', WALLET, NOW)).resolves.toMatchObject({ uid: UID, expirationTime: 1_900_000_000n });
    expect(r.onChain).toHaveBeenCalledWith(UID, 'giwa_attestation');
  });

  it.each([
    ['revoked', { revocationTime: 5n }, 'GIWA_ATTESTATION_REVOKED'],
    ['expired now', { expirationTime: BigInt(NOW) }, 'GIWA_ATTESTATION_EXPIRED'],
    ['under Coinbase\'s schema', { schema: COINBASE_KYC_SCHEMA }, 'NO_GIWA_ATTESTATION'],
    ['made by Coinbase\'s attester', { attester: COINBASE_ATTESTER_CONTRACT }, 'NO_GIWA_ATTESTATION'],
    ['for another wallet', { recipient: '0x' + '12'.repeat(20) }, 'NO_GIWA_ATTESTATION'],
    ['under another uid', { uid: '0x' + '6b'.repeat(32) }, 'NO_GIWA_ATTESTATION'],
  ])('refuses a record %s with %s', async (_n, overrides, code) => {
    await expect(confirmUnrevoked(await giwaReader(overrides), 'giwa_attestation', WALLET, NOW)).rejects.toMatchObject({ code });
  });

  it('a failed lookup is NO_GIWA_ATTESTATION naming the cause', async () => {
    const r = await giwaReader();
    r.latestUid.mockRejectedValueOnce(new Error("GIWA's attester has sent no attestAccount transaction"));
    await expect(confirmUnrevoked(r, 'giwa_attestation', WALLET, NOW)).rejects.toMatchObject({ code: 'NO_GIWA_ATTESTATION', message: expect.stringMatching(/no attestAccount/) });
  });
});

describe('attestedUidFromLogs: the uid an attest transaction created', () => {
  const EAS = '0x4200000000000000000000000000000000000021';
  const ATTESTER = '0x6646d970499BBeD728636823A5A7e551E811b414';
  const SCHEMA = '0xbda8dd64efa4c537514cfe4c96ab5d5f14a8ec0c9105b799b47a010e89c0c72d';
  const TOPIC = ethers.id('Attested(address,address,bytes32,bytes32)');
  const word = (a: string) => ethers.zeroPadValue(a, 32).toLowerCase();
  const log = (over: Partial<{ address: string; topics: string[]; data: string }> = {}) => ({
    address: EAS, topics: [TOPIC, word(WALLET), word(ATTESTER), SCHEMA], data: UID, ...over,
  });
  const q = { eas: EAS, wallet: WALLET, attester: ATTESTER, schema: SCHEMA, txHash: '0x' + 'aa'.repeat(32) };

  it('reads the uid from the one matching Attested event (recorded shape of GIWA Sepolia tx 0x961ac707...)', async () => {
    const { attestedUidFromLogs } = await import('../src/input/coinbaseStatement.js');
    const attesterEvent = { address: ATTESTER, topics: ['0x4b96bc345d3cccd937ef60214ae3dfe73b251aba2a68e23c2a4ac9334bf8f57b', word(WALLET)], data: UID };
    expect(attestedUidFromLogs([log(), attesterEvent], q)).toBe(UID);
  });

  it.each([
    ['no logs', []],
    ['another contract', [log({ address: '0x' + '42'.repeat(20) })]],
    ['another wallet', [log({ topics: [TOPIC, word('0x' + '12'.repeat(20)), word(ATTESTER), SCHEMA] })]],
    ['another attester', [log({ topics: [TOPIC, word(WALLET), word('0x' + '12'.repeat(20)), SCHEMA] })]],
    ['another schema', [log({ topics: [TOPIC, word(WALLET), word(ATTESTER), '0x' + '00'.repeat(32)] })]],
    ['two matching events', [log(), log({ data: '0x' + '6b'.repeat(32) })]],
    ['a short topic list', [log({ topics: [TOPIC, word(WALLET), word(ATTESTER)] })]],
  ])('refuses %s', async (_n, logs) => {
    const { attestedUidFromLogs } = await import('../src/input/coinbaseStatement.js');
    expect(() => attestedUidFromLogs(logs as never, q)).toThrow(/Attested events|not 1/);
  });

  it('refuses an event whose data is not a 32-byte uid', async () => {
    const { attestedUidFromLogs } = await import('../src/input/coinbaseStatement.js');
    expect(() => attestedUidFromLogs([log({ data: '0x1234' })], q)).toThrow(/not a 32-byte uid/);
  });
});

describe('easAttestationReader for GIWA', () => {
  it('names GIWA_RPC_URL and GIWA_EXPLORER_URL when GIWA\'s chain is not configured, instead of reading Base', async () => {
    const { easAttestationReader } = await import('../src/input/coinbaseStatement.js');
    const r = easAttestationReader('https://eas.example/graphql', 'https://base.example');
    await expect(r.latestUid('giwa_attestation', WALLET)).rejects.toThrow(/GIWA_RPC_URL and GIWA_EXPLORER_URL/);
    await expect(r.onChain(UID, 'giwa_attestation')).rejects.toThrow(/GIWA_RPC_URL and GIWA_EXPLORER_URL/);
  });
});
