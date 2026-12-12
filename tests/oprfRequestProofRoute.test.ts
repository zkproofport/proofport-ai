/**
 * POST /api/v1/oprf/request-proof (src/oprf/requestProofRoute.ts,
 * src/oprf/requestAuth.ts): every refusal happens BEFORE the prover runs, the
 * prover gets exactly the circuit's inputs, and its output is checked against
 * the public inputs the OPRF nodes' request verifier rebuilds.
 *
 * Edge-case matrix (each row has tests below):
 *   boundaries   names 1 / 256 / 257 bytes, 85 / 86 Hangul, 64 / 65 emoji;
 *                deadline now-1 / now / now+29 / now+30 / now+600 / now+601;
 *                beta 0 / r-1 / r; coordinates p-1 / p; body 4 KiB
 *   hostile      control (NUL, tab, newline, DEL, U+0085), format (bidi
 *                override, zero-width joiner emoji, BOM, soft hyphen, tag),
 *                lone surrogate, markup / SQL / wildcards (accepted as names),
 *                unknown fields, high-s and v=29 signatures, gzip body
 *   empty/null   each field missing, empty name, null name, whitespace-only
 *                name (a name), empty body, non-object JSON
 *   UTF-8        Korean, emoji, mixed scripts signed and accepted as is
 *   large        body over 4 KiB -> 413, unread
 *   authz        a signature from another wallet; nitro mode; production /
 *                unset environment; per-client rate limit (proxy hops
 *                honoured only when configured)
 *   race         prover cap: the request over the cap gets 503 PROVER_BUSY,
 *                the slot is released after success and after a failure
 *   contract     the prover is called with exactly the 163 circuit values
 *                built from the request; never on a refusal
 *   integrity    a proof of the wrong length, a changed public input, or 35
 *                inputs from the prover is a 500, never returned
 *   dependency   rate-limit store down -> 503, prover not called; prover
 *                throws -> generic 500, no inputs in the answer
 *   logs         no beta, signature, names, full address or client IP
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import express from 'express';
import request from 'supertest';
import { gzipSync } from 'node:zlib';
import { ethers } from 'ethers';
import {
  OPRF_SCALAR_ORDER,
  OPRF_FIELD_MODULUS,
  blindOprfQuery,
  oprfQuery,
  oprfRequestDigest,
  oprfRequestTypedData,
  randomOprfBeta,
  reduceOprfName,
} from '@zkproofport-app/core/oprf';

const logs = vi.hoisted(() => [] as string[]);
vi.mock('../src/logger.js', () => {
  const sink = (level: string) => (...args: unknown[]) => { logs.push(level + ' ' + JSON.stringify(args, (_k, v) => (v instanceof Error ? { message: v.message, stack: v.stack } : v))); };
  const child = { info: sink('info'), warn: sink('warn'), error: sink('error'), debug: sink('debug') };
  return { createLogger: () => child, logger: child };
});

const { createOprfRequestProofRouter, REQUEST_PROOF_BODY_LIMIT_BYTES } = await import('../src/oprf/requestProofRoute.js');
const { REQUEST_AUTH_PROOF_BYTES } = await import('../src/oprf/requestAuth.js');

const NOW = 1_900_000_000;
const wallet = ethers.Wallet.createRandom();
const SECP_N = 0xfffffffffffffffffffffffffffffffebaaedce6af48a03bbfd25e8cd0364141n;
const word = (v: bigint) => '0x' + v.toString(16).padStart(64, '0');

async function signed(over: { domainName?: string; scopeName?: string; deadline?: number; signer?: ethers.Wallet; address?: string; beta?: string; circuit?: string } = {}) {
  const domainName = over.domainName ?? 'zkproofport.app';
  const scopeName = over.scopeName ?? 'vote 2026';
  const deadline = over.deadline ?? NOW + 540;
  const signer = over.signer ?? wallet;
  const typed = {
    domain: { name: 'TACEO:OPRF', version: '1' },
    types: { OprfRequest: [
      { name: 'statement', type: 'string' }, { name: 'domainName', type: 'string' },
      { name: 'scopeName', type: 'string' }, { name: 'deadline', type: 'uint256' },
    ] },
    message: { statement: 'TACEO:OPRF Request', domainName, scopeName, deadline },
  };
  const signature = await signer.signTypedData(typed.domain, typed.types, typed.message);
  const address = over.address ?? wallet.address;
  const beta = over.beta ?? randomOprfBeta();
  let blindedQuery: { x: string; y: string } = { x: word(1n), y: word(2n) };
  try {
    blindedQuery = blindOprfQuery(oprfQuery({ address, domain: reduceOprfName(domainName), scope: reduceOprfName(scopeName) }), beta);
  } catch { /* a name the network refuses: the body is refused before this matters */ }
  return { circuit: over.circuit ?? 'coinbase_attestation', address, domainName, scopeName, deadline, signature, beta, blindedQuery };
}

/** A prover that returns a proof carrying exactly the public inputs it is told to. */
function fakeProver(publicInputsOf: (inputs: Record<string, unknown>) => string = expectedFromInputs, proofBytes = REQUEST_AUTH_PROOF_BYTES) {
  return { proveRequestAuth: vi.fn(async (inputs: Record<string, unknown>) => ({ proof: '0x' + 'ab'.repeat(proofBytes), publicInputs: publicInputsOf(inputs) })) };
}

let lastBody: Awaited<ReturnType<typeof signed>> | undefined;
function expectedFromInputs(inputs: Record<string, unknown>): string {
  const digest = (inputs.digest as string[]).map(b => BigInt(b).toString(16).padStart(64, '0')).join('');
  const b = lastBody!;
  return '0x' + digest + BigInt(inputs.domain as string).toString(16).padStart(64, '0') + BigInt(inputs.scope as string).toString(16).padStart(64, '0')
    + BigInt(b.blindedQuery.x).toString(16).padStart(64, '0') + BigInt(b.blindedQuery.y).toString(16).padStart(64, '0');
}

function memoryRedis() {
  const counts = new Map<string, number>();
  return {
    counts,
    incr: vi.fn(async (k: string) => { const n = (counts.get(k) ?? 0) + 1; counts.set(k, n); return n; }),
    expire: vi.fn(async () => 1),
    ttl: vi.fn(async () => 42),
  };
}

type Cfg = { oprfEnvironment?: 'staging' | 'local' | 'production'; teeMode?: string; approvalTrustProxyHops?: number | false };
function makeApp(opts: { config?: Cfg; prover?: ReturnType<typeof fakeProver>; redis?: ReturnType<typeof memoryRedis>; maxConcurrent?: number; rate?: { maxRequests: number; windowSeconds: number } } = {}) {
  const prover = opts.prover ?? fakeProver();
  const redis = opts.redis ?? memoryRedis();
  const config = { oprfEnvironment: 'staging', teeMode: 'local', approvalTrustProxyHops: false, ...opts.config } as never;
  const app = express();
  app.use('/api/v1/oprf/request-proof', createOprfRequestProofRouter({ config, redis: redis as never, prover, now: () => NOW, maxConcurrent: opts.maxConcurrent, rate: opts.rate }));
  return { app, prover, redis };
}

async function post(app: express.Express, body: unknown) {
  if (body && typeof body === 'object' && !Array.isArray(body) && 'blindedQuery' in (body as object)) lastBody = body as never;
  return request(app).post('/api/v1/oprf/request-proof').set('content-type', 'application/json').send(JSON.stringify(body));
}

beforeEach(() => { logs.length = 0; lastBody = undefined; });

describe('accepts and proves', () => {
  it.each(['coinbase_attestation', 'coinbase_country_attestation', 'giwa_attestation', 'human_passport_score'])('%s in staging', async (circuit) => {
    const { app, prover } = makeApp();
    const body = await signed({ circuit });
    const res = await post(app, body);
    expect(res.status).toBe(200);
    expect(res.body.version).toBe('request-auth-v1');
    expect(res.body.proof).toBe('0x' + 'ab'.repeat(9152));
    expect(res.body.publicInputs).toHaveLength(36);
    expect(res.body.publicInputs.slice(34)).toEqual([body.blindedQuery.x, body.blindedQuery.y]);
    expect(prover.proveRequestAuth).toHaveBeenCalledOnce();
  });

  it('in local too', async () => {
    const { app } = makeApp({ config: { oprfEnvironment: 'local' } });
    expect((await post(app, await signed())).status).toBe(200);
  });

  it('hands the prover exactly the 163 circuit values, in fn main\'s names', async () => {
    const { app, prover } = makeApp();
    const body = await signed({ domainName: '한국어 도메인', scopeName: '🔐 scope 🦀' });
    expect((await post(app, body)).status).toBe(200);
    const inputs = prover.proveRequestAuth.mock.calls[0][0] as Record<string, unknown>;
    expect(Object.keys(inputs)).toEqual(['digest', 'domain', 'scope', 'user_pubkey_x', 'user_pubkey_y', 'user_signature', 'beta']);
    const digest = ethers.getBytes(oprfRequestDigest(body.domainName, body.scopeName, body.deadline));
    expect(inputs.digest).toEqual(Array.from(digest, b => '0x' + b.toString(16).padStart(2, '0')));
    expect(inputs.domain).toBe(reduceOprfName('한국어 도메인'));
    expect(inputs.scope).toBe(reduceOprfName('🔐 scope 🦀'));
    const pub = ethers.getBytes(wallet.signingKey.publicKey);
    expect(inputs.user_pubkey_x).toEqual(Array.from(pub.slice(1, 33), b => '0x' + b.toString(16).padStart(2, '0')));
    expect(inputs.user_pubkey_y).toEqual(Array.from(pub.slice(33, 65), b => '0x' + b.toString(16).padStart(2, '0')));
    expect(inputs.user_signature).toEqual(Array.from(ethers.getBytes(body.signature).slice(0, 64), b => '0x' + b.toString(16).padStart(2, '0')));
    expect(inputs.beta).toBe(body.beta);
    const flat = [...(inputs.digest as string[]), inputs.domain, inputs.scope, ...(inputs.user_pubkey_x as string[]), ...(inputs.user_pubkey_y as string[]), ...(inputs.user_signature as string[]), inputs.beta];
    expect(flat).toHaveLength(163);
  });

  it('matches the REQUEST-VERIFIER.md digest vector for ("zkproofport.app", "e2e-scope", 2000000000)', () => {
    expect(oprfRequestDigest('zkproofport.app', 'e2e-scope', 2000000000)).toBe('0x91cf9f764efd834900180e9e893f086af4539a44b1506082ec6b7165539918a9');
  });

  it('accepts the address in any letter case', async () => {
    const { app } = makeApp();
    const body = await signed();
    expect((await post(app, { ...body, address: body.address.toLowerCase() })).status).toBe(200);
  });

  it('accepts v as 0/1 as well as 27/28', async () => {
    const { app } = makeApp();
    const body = await signed();
    const sig = ethers.getBytes(body.signature);
    sig[64] -= 27;
    expect((await post(app, { ...body, signature: ethers.hexlify(sig) })).status).toBe(200);
  });

  it.each([
    ['one byte', 'a'], ['256 ASCII bytes', 'a'.repeat(256)], ['85 Hangul syllables (255 bytes)', '가'.repeat(85)],
    ['64 four-byte emoji (256 bytes)', '🔐'.repeat(64)], ['a single space', ' '], ['surrounding spaces', '  a  '],
    ['markup', '<script>alert(1)</script>'], ['SQL-shaped', "x'; DROP TABLE users; --"], ['wildcards and escape', '%_\\*?'],
    ['regional-indicator flag', '🇰🇷'], ['variation selector', '❤️'], ['mixed scripts', 'Αλφα 한글 العربية 🔐'],
  ])('accepts a scope that is %s, as signed', async (_l, scopeName) => {
    const { app } = makeApp();
    expect((await post(app, await signed({ scopeName }))).status).toBe(200);
  });
});

describe('refuses before proving', () => {
  async function refused(body: unknown, status: number, code: string, field?: string, cfg: Cfg = {}) {
    const { app, prover } = makeApp({ config: cfg });
    const res = await post(app, body);
    expect(res.status).toBe(status);
    expect(res.body.error).toBe(code);
    if (field !== undefined) expect(res.body.field).toBe(field);
    expect(prover.proveRequestAuth).not.toHaveBeenCalled();
    return res;
  }

  it.each([['an array', []], ['a string', 'x'], ['null', null], ['a number', 7]])('a body that is %s', async (_l, body) => {
    await refused(body, 400, 'INVALID_REQUEST');
  });

  it('invalid JSON', async () => {
    const { app, prover } = makeApp();
    const res = await request(app).post('/api/v1/oprf/request-proof').set('content-type', 'application/json').send('{"circuit":');
    expect(res.status).toBe(400);
    expect(res.body.error).toBe('INVALID_REQUEST');
    expect(prover.proveRequestAuth).not.toHaveBeenCalled();
  });

  it('an empty object names the first missing field', async () => {
    await refused({}, 400, 'UNKNOWN_CIRCUIT', 'circuit');
  });

  it.each(['address', 'domainName', 'scopeName', 'deadline', 'signature', 'beta', 'blindedQuery'])('a missing %s', async (key) => {
    const body: Record<string, unknown> = await signed();
    delete body[key];
    await refused(body, 400, 'INVALID_REQUEST', key);
  });

  it.each(['extra', 'scope', 'domain', 'api_key', '__proto__x'])('an unknown field %s', async (key) => {
    await refused({ ...(await signed()), [key]: 'x' }, 400, 'INVALID_REQUEST', key);
  });

  it(`a body over ${REQUEST_PROOF_BODY_LIMIT_BYTES} bytes (413, unread)`, async () => {
    await refused({ ...(await signed()), pad: 'x'.repeat(REQUEST_PROOF_BODY_LIMIT_BYTES) }, 413, 'REQUEST_TOO_LARGE');
  });

  it('a gzip body (no inflation)', async () => {
    const { app, prover } = makeApp();
    const res = await request(app).post('/api/v1/oprf/request-proof').set('content-type', 'application/json').set('content-encoding', 'gzip')
      .send(gzipSync(Buffer.from(JSON.stringify(await signed()))));
    expect(res.status).toBe(415);
    expect(prover.proveRequestAuth).not.toHaveBeenCalled();
  });

  it.each([['nope'], ['coinbase_kyc'], ['oidc_domain_attestation'], ['dojang_playground'], ['COINBASE_ATTESTATION'], [''], [null], [7]])('circuit %j', async (circuit) => {
    await refused({ ...(await signed()), circuit }, 400, 'UNKNOWN_CIRCUIT', 'circuit');
  });

  it('OPRF_ENVIRONMENT unset: 503 naming it', async () => {
    const res = await refused(await signed(), 503, 'OPRF_NOT_CONFIGURED', undefined, { oprfEnvironment: undefined });
    expect(res.body.message).toMatch(/OPRF_ENVIRONMENT/);
  });

  it('production: 503 naming production (no network, no key)', async () => {
    const res = await refused(await signed(), 503, 'OPRF_UNAVAILABLE', undefined, { oprfEnvironment: 'production' });
    expect(res.body.message).toContain("'production'");
  });

  it('nitro mode: 503, nothing counted or proved (the host would learn beta)', async () => {
    const { app, prover, redis } = makeApp({ config: { teeMode: 'nitro' } });
    const res = await post(app, await signed());
    expect(res.status).toBe(503);
    expect(res.body.error).toBe('REQUEST_PROOF_UNAVAILABLE');
    expect(prover.proveRequestAuth).not.toHaveBeenCalled();
    expect(redis.incr).not.toHaveBeenCalled();
  });

  it.each([
    ['not hex', '0x' + 'zz'.repeat(20)], ['39 hex digits', '0x' + 'a'.repeat(39)], ['41 hex digits', '0x' + 'a'.repeat(41)],
    ['no 0x', 'a'.repeat(40)], ['empty', ''], ['a number', 1], ['null', null],
  ])('an address that is %s', async (_l, address) => {
    await refused({ ...(await signed()), address }, 400, 'INVALID_REQUEST', 'address');
  });

  it.each([
    ['empty', ''], ['257 ASCII bytes', 'a'.repeat(257)], ['86 Hangul syllables (258 bytes)', '가'.repeat(86)],
    ['65 four-byte emoji', '🔐'.repeat(65)], ['NUL', 'a\u0000b'], ['a tab', 'a\tb'], ['a newline', 'a\nb'], ['DEL', 'a\u007fb'],
    ['U+0085', 'a\u0085b'], ['a bidi override', 'a‮b'], ['a zero-width-joiner emoji', '👨‍👩‍👧'], ['a BOM', '﻿a'],
    ['a soft hyphen', 'a­b'], ['a tag character', 'a\u{E0041}b'], ['a lone surrogate', 'a\ud800b'],
    ['a number', 5], ['null', null], ['an array', ['a']],
  ])('a domainName that is %s', async (_l, domainName) => {
    await refused({ ...(await signed()), domainName }, 400, 'INVALID_REQUEST', 'domainName');
  });

  it.each([['empty', ''], ['257 bytes', 'b'.repeat(257)], ['a newline', 'x\n'], ['zero-width space', 'x​']])('a scopeName that is %s', async (_l, scopeName) => {
    await refused({ ...(await signed()), scopeName }, 400, 'INVALID_REQUEST', 'scopeName');
  });

  it.each([
    ['past', NOW - 1], ['now (no time to prove)', NOW], ['29 s away', NOW + 29], ['more than 600 s ahead', NOW + 601],
  ])('a deadline %s', async (_l, deadline) => {
    await refused(await signed({ deadline }), 400, 'OPRF_REQUEST_DEADLINE', 'deadline');
  });

  it.each([[NOW + 30], [NOW + 600]])('deadline %s is accepted (the window\'s edges)', async (deadline) => {
    const { app } = makeApp();
    expect((await post(app, await signed({ deadline }))).status).toBe(200);
  });

  it.each([['a fraction', NOW + 100.5], ['a string', String(NOW + 100)], ['negative', -1], ['beyond 2^53', 2 ** 53], ['null', null]])('a deadline that is %s', async (_l, deadline) => {
    await refused({ ...(await signed()), deadline }, 400, 'INVALID_REQUEST', 'deadline');
  });

  it.each([
    ['64 bytes', (s: string) => s.slice(0, 130)], ['66 bytes', (s: string) => s + '00'], ['not hex', (s: string) => '0x' + 'zz' + s.slice(4)],
    ['v = 29', (s: string) => s.slice(0, 130) + '1d'], ['r = 0', (s: string) => '0x' + '00'.repeat(32) + s.slice(66)],
    ['high s (malleated)', (s: string) => {
      const sig = ethers.Signature.from(s);
      const hi = SECP_N - BigInt(sig.s);
      return '0x' + sig.r.slice(2) + hi.toString(16).padStart(64, '0') + (sig.v === 27 ? '1c' : '1b');
    }],
  ])('a signature that is %s', async (_l, change) => {
    const body = await signed();
    await refused({ ...body, signature: change(body.signature) }, 400, 'INVALID_REQUEST', 'signature');
  });

  it('a signature from another wallet', async () => {
    const res = await refused(await signed({ signer: ethers.Wallet.createRandom() }), 400, 'OPRF_REQUEST_SIGNER_MISMATCH', 'signature');
    expect(res.body.message).not.toMatch(/0x[0-9a-fA-F]{40}.*0x[0-9a-fA-F]{40}/);
  });

  it('a signature over another deadline (recovers to someone else)', async () => {
    const body = await signed();
    await refused({ ...body, deadline: body.deadline + 1 }, 400, 'OPRF_REQUEST_SIGNER_MISMATCH', 'signature');
  });

  it.each([
    ['zero', word(0n)], ['r', word(OPRF_SCALAR_ORDER)], ['above r', word(OPRF_SCALAR_ORDER + 5n)], ['63 hex digits', '0x' + '1'.repeat(63)],
    ['not hex', '0x' + 'g'.repeat(64)], ['a number', 5],
  ])('beta %s', async (_l, beta) => {
    await refused({ ...(await signed()), beta }, 400, 'INVALID_REQUEST', 'beta');
  });

  it('beta r-1 is accepted', async () => {
    const { app } = makeApp();
    expect((await post(app, await signed({ beta: word(OPRF_SCALAR_ORDER - 1n) }))).status).toBe(200);
  });

  it('another beta than the point was blinded with', async () => {
    const body = await signed();
    await refused({ ...body, beta: randomOprfBeta() }, 400, 'OPRF_BLINDED_QUERY_MISMATCH', 'blindedQuery');
  });

  it.each([
    ['for another wallet', { address: ethers.Wallet.createRandom().address }],
    ['for another domain', { domainName: 'other.example' }],
    ['for another scope', { scopeName: 'other' }],
  ])('a blinded point %s', async (_l, which) => {
    const body = await signed();
    const other = await signed({ ...which, beta: body.beta });
    await refused({ ...body, blindedQuery: other.blindedQuery }, 400, 'OPRF_BLINDED_QUERY_MISMATCH', 'blindedQuery');
  });

  it.each([
    ['missing y', (q: { x: string; y: string }) => ({ x: q.x })], ['an extra key', (q: { x: string; y: string }) => ({ ...q, z: q.x })],
    ['an array', (q: { x: string; y: string }) => [q.x, q.y]], ['null', () => null], ['decimal strings', (q: { x: string; y: string }) => ({ x: BigInt(q.x).toString(), y: BigInt(q.y).toString() })],
  ])('blindedQuery with %s', async (_l, change) => {
    const body = await signed();
    await refused({ ...body, blindedQuery: change(body.blindedQuery) }, 400, 'INVALID_REQUEST');
  });

  it.each([['x at p', 'x'], ['y at p', 'y']])('blindedQuery %s', async (_l, k) => {
    const body = await signed();
    await refused({ ...body, blindedQuery: { ...body.blindedQuery, [k]: word(OPRF_FIELD_MODULUS) } }, 400, 'INVALID_REQUEST', `blindedQuery.${k}`);
  });
});

describe('rate limit and prover cap', () => {
  it('the request over the per-client limit is 429 with Retry-After, and not proved', async () => {
    const { app, prover } = makeApp({ rate: { maxRequests: 2, windowSeconds: 60 } });
    expect((await post(app, await signed())).status).toBe(200);
    expect((await post(app, await signed())).status).toBe(200);
    const res = await post(app, await signed());
    expect(res.status).toBe(429);
    expect(res.body.error).toBe('RATE_LIMITED');
    expect(res.headers['retry-after']).toBe('42');
    expect(prover.proveRequestAuth).toHaveBeenCalledTimes(2);
  });

  it('counts refused requests too (an invalid body still costs a slot)', async () => {
    const { app } = makeApp({ rate: { maxRequests: 1, windowSeconds: 60 } });
    expect((await post(app, { circuit: 'nope' })).status).toBe(400);
    expect((await post(app, await signed())).status).toBe(429);
  });

  it('a forwarded address is ignored unless proxy hops are configured (no spoofed fresh bucket)', async () => {
    const { app, redis } = makeApp({ rate: { maxRequests: 1, windowSeconds: 60 } });
    await request(app).post('/api/v1/oprf/request-proof').set('x-forwarded-for', '203.0.113.1').send(await signed());
    await request(app).post('/api/v1/oprf/request-proof').set('x-forwarded-for', '203.0.113.2').send(await signed());
    expect(new Set(redis.incr.mock.calls.map(c => c[0])).size).toBe(1);
  });

  it('with one proxy hop configured, each forwarded client has its own bucket, keyed by a hash not the address', async () => {
    const { app, redis } = makeApp({ config: { approvalTrustProxyHops: 1 }, rate: { maxRequests: 1, windowSeconds: 60 } });
    const send = async (ip: string) => { const body = await signed(); lastBody = body; return request(app).post('/api/v1/oprf/request-proof').set('x-forwarded-for', ip).send(body); };
    const a = await send('203.0.113.1');
    const b = await send('203.0.113.2');
    expect([a.status, b.status]).toEqual([200, 200]);
    const keys = redis.incr.mock.calls.map(c => c[0] as string);
    expect(new Set(keys).size).toBe(2);
    for (const k of keys) {
      expect(k).toMatch(/^rl:oprf-request-proof:[0-9a-f]{64}$/);
      expect(k).not.toContain('203.0.113');
    }
  });

  it('the rate-limit store down: 503, not proved (never unlimited)', async () => {
    const redis = memoryRedis();
    redis.incr.mockRejectedValue(new Error('ECONNREFUSED'));
    const { app, prover } = makeApp({ redis });
    const res = await post(app, await signed());
    expect(res.status).toBe(503);
    expect(res.body.error).toBe('RATE_LIMIT_UNAVAILABLE');
    expect(prover.proveRequestAuth).not.toHaveBeenCalled();
  });

  it('over the prover cap: 503 PROVER_BUSY with Retry-After; the slot is released after success and after failure', async () => {
    let release!: () => void;
    const gate = new Promise<void>(r => { release = r; });
    let calls = 0;
    const prover = {
      proveRequestAuth: vi.fn(async (inputs: Record<string, unknown>) => {
        calls++;
        if (calls === 1) await gate;
        if (calls === 2) throw new Error('bb prove failed: boom'); // the busy request never reaches the prover
        return { proof: '0x' + 'ab'.repeat(9152), publicInputs: expectedFromInputs(inputs) };
      }),
    };
    const { app } = makeApp({ prover: prover as never, maxConcurrent: 1 });
    const first = await signed();
    lastBody = first;
    const inFlight = request(app).post('/api/v1/oprf/request-proof').send(first).then(r => r);
    await vi.waitFor(() => expect(prover.proveRequestAuth).toHaveBeenCalledTimes(1));
    const busy = await request(app).post('/api/v1/oprf/request-proof').send(await signed());
    expect(busy.status).toBe(503);
    expect(busy.body.error).toBe('PROVER_BUSY');
    expect(busy.headers['retry-after']).toBe('5');
    release();
    expect((await inFlight).status).toBe(200);
    const failing = await signed();
    lastBody = failing;
    const failed = await request(app).post('/api/v1/oprf/request-proof').send(failing);
    expect(failed.status).toBe(500);
    expect(failed.body).toEqual({ error: 'REQUEST_PROOF_FAILED', message: 'The OPRF request could not be proved.' });
    expect((await post(app, await signed())).status).toBe(200);
  });
});

describe('the prover\'s output is checked before it is returned', () => {
  it.each([
    ['a proof one byte short', fakeProver(undefined, 9151)],
    ['a changed public input (blinded x)', fakeProver(i => { const s = expectedFromInputs(i); return s.slice(0, 2 + 64 * 34) + '00'.repeat(32) + s.slice(2 + 64 * 35); })],
    ['35 public inputs', fakeProver(i => expectedFromInputs(i).slice(0, 2 + 64 * 35))],
    ['a changed digest byte', fakeProver(i => { const s = expectedFromInputs(i); return s.slice(0, 2 + 63) + (s[2 + 63] === '0' ? '1' : '0') + s.slice(2 + 64); })],
  ])('%s is a 500, never sent on', async (_l, prover) => {
    const { app } = makeApp({ prover });
    const res = await post(app, await signed());
    expect(res.status).toBe(500);
    expect(res.body.error).toBe('REQUEST_PROOF_FAILED');
    expect(res.body).not.toHaveProperty('proof');
  });
});

describe('logs', () => {
  it('carry no beta, signature, names, full address or client address', async () => {
    const { app } = makeApp();
    const body = await signed({ domainName: 'secret-domain.example', scopeName: 'secret-scope' });
    await post(app, body);
    await post(app, { ...body, beta: randomOprfBeta() });
    await post(app, await signed({ signer: ethers.Wallet.createRandom() }));
    const all = logs.join('\n');
    expect(all).toMatch(/oprf\.request_proof\.complete/);
    expect(all).toMatch(/oprf\.request_proof\.refused/);
    for (const secret of [body.beta, body.signature.slice(2, 40), 'secret-domain', 'secret-scope', wallet.address, wallet.address.toLowerCase(), body.blindedQuery.x, '127.0.0.1', '::ffff']) {
      expect(all).not.toContain(secret);
    }
    expect(all).toContain(`${wallet.address.slice(0, 6)}…${wallet.address.slice(-4)}`);
  });
});

describe('oprfRequestTypedData agrees with what the route checks', () => {
  it('a request signed from core\'s typed data is accepted', async () => {
    const { app } = makeApp();
    const t = oprfRequestTypedData({ domainName: 'a.example', scopeName: 's', deadline: NOW + 300, nowSeconds: NOW });
    const signature = await wallet.signTypedData(t.domain, { OprfRequest: t.types.OprfRequest.map(f => ({ ...f })) }, { ...t.message });
    const base = await signed({ domainName: 'a.example', scopeName: 's', deadline: NOW + 300 });
    expect((await post(app, { ...base, signature })).status).toBe(200);
  });
});
