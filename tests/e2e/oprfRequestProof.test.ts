/**
 * POST /api/v1/oprf/request-proof on the real container (localhost:4002),
 * real HTTP, real bb and the baked oprf_request_auth artifacts.
 *
 * The live block (E2E_OPRF_LIVE=1) then runs the SDK's whole OPRF step against
 * the real staging OPRF network with a throwaway wallet, this container
 * proving the request: two requests give the same nullifier, under the key
 * hash pinned for the circuit. It is opt-in because it reaches an outside
 * network.
 *
 * Run: npx vitest run --project e2e tests/e2e/oprfRequestProof.test.ts
 */
import { describe, it, expect } from 'vitest';
import { ethers } from 'ethers';
import { blindOprfQuery, oprfQuery, randomOprfBeta, reduceOprfName } from '@zkproofport-app/core/oprf';
import { evaluateOprf, expectedRequestAuthPublicInputs } from '../../packages/sdk/src/oprf/index.js';
import { fromPrivateKey } from '../../packages/sdk/src/signer.js';
import { getPinnedOprfKeyHash } from '../../src/config/oprfKeyHashes.js';
import { E2E_OPRF_DOMAIN } from './oprf.js';

const BASE_URL = (process.env.E2E_BASE_URL || 'http://localhost:4002').replace(/\/$/, '');
const ENDPOINT = `${BASE_URL}/api/v1/oprf/request-proof`;
const LIVE = process.env.E2E_OPRF_LIVE === '1';

const TYPES = { OprfRequest: [
  { name: 'statement', type: 'string' }, { name: 'domainName', type: 'string' },
  { name: 'scopeName', type: 'string' }, { name: 'deadline', type: 'uint256' },
] };

async function body(wallet: ethers.Wallet, over: { signer?: ethers.Wallet; scopeName?: string; deadline?: number } = {}) {
  const domainName = E2E_OPRF_DOMAIN;
  const scopeName = over.scopeName ?? 'e2e request proof 한국어 🔐';
  const deadline = over.deadline ?? Math.floor(Date.now() / 1000) + 300;
  const signature = await (over.signer ?? wallet).signTypedData({ name: 'TACEO:OPRF', version: '1' }, TYPES,
    { statement: 'TACEO:OPRF Request', domainName, scopeName, deadline });
  const beta = randomOprfBeta();
  const blindedQuery = blindOprfQuery(oprfQuery({ address: wallet.address, domain: reduceOprfName(domainName), scope: reduceOprfName(scopeName) }), beta);
  return { circuit: 'coinbase_attestation', address: wallet.address, domainName, scopeName, deadline, signature, beta, blindedQuery };
}

const send = (b: unknown) => fetch(ENDPOINT, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(b) });

/** The endpoint allows 10 requests a minute per client: a run right after another waits its window out once. */
async function post(b: unknown): Promise<Response> {
  const res = await send(b);
  if (res.status !== 429) return res;
  const wait = Number(res.headers.get('retry-after'));
  expect(wait).toBeGreaterThan(0);
  expect(wait).toBeLessThanOrEqual(60);
  await new Promise(r => setTimeout(r, wait * 1000 + 500));
  return send(b);
}

describe('request-proof endpoint on the container', { timeout: 90_000 }, () => {
  it('proves a valid request: 9,152-byte proof whose 36 public inputs are the digest, names and blinded point', async () => {
    const wallet = ethers.Wallet.createRandom();
    const b = await body(wallet);
    const started = Date.now();
    const res = await post(b);
    const json = await res.json();
    expect(res.status, JSON.stringify(json)).toBe(200);
    console.log(`[e2e] request proof in ${Date.now() - started} ms`);
    expect(json.version).toBe('request-auth-v1');
    expect(json.proof).toMatch(/^0x[0-9a-f]{18304}$/);
    expect(json.publicInputs).toEqual(expectedRequestAuthPublicInputs({ domainName: b.domainName, scopeName: b.scopeName, deadline: b.deadline, blindedQuery: b.blindedQuery }));
  });

  it('refuses a signature from another wallet (400, by name)', async () => {
    const wallet = ethers.Wallet.createRandom();
    const res = await post(await body(wallet, { signer: ethers.Wallet.createRandom() }));
    expect(res.status).toBe(400);
    expect((await res.json()).error).toBe('OPRF_REQUEST_SIGNER_MISMATCH');
  });

  it('refuses a blinded point for another beta', async () => {
    const wallet = ethers.Wallet.createRandom();
    const res = await post({ ...(await body(wallet)), beta: randomOprfBeta() });
    expect(res.status).toBe(400);
    expect((await res.json()).error).toBe('OPRF_BLINDED_QUERY_MISMATCH');
  });

  it('refuses a past deadline, a 257-byte scope and dojang_playground', async () => {
    const wallet = ethers.Wallet.createRandom();
    const past = await post(await body(wallet, { deadline: Math.floor(Date.now() / 1000) - 1 }));
    expect([past.status, (await past.json()).error]).toEqual([400, 'OPRF_REQUEST_DEADLINE']);
    const long = await post({ ...(await body(wallet)), scopeName: 'x'.repeat(257) }); // the client cannot even blind this name
    expect([long.status, (await long.json()).field]).toEqual([400, 'scopeName']);
    const dojang = await post({ ...(await body(wallet)), circuit: 'dojang_playground' });
    expect([dojang.status, (await dojang.json()).error]).toEqual([400, 'UNKNOWN_CIRCUIT']);
  });

  it('refuses a body over 4 KiB with 413', async () => {
    const wallet = ethers.Wallet.createRandom();
    const res = await post({ ...(await body(wallet)), pad: 'x'.repeat(5000) });
    expect(res.status).toBe(413);
  });
});

/**
 * The request-proof endpoint allows 10 requests a minute per client, and the
 * live block asks for ten or more: a refusal for the rate limit waits the
 * window out once and asks again. Any other refusal is the result.
 */
async function pacedOnce<T>(run: () => Promise<T>): Promise<T> {
  try {
    return await run();
  } catch (e) {
    if (!/\(429\)/.test((e as Error).message)) throw e;
    await new Promise(r => setTimeout(r, 61_000));
    return run();
  }
}

describe.skipIf(!LIVE)('live: the SDK\'s OPRF step on the staging network, this container proving the request (E2E_OPRF_LIVE=1)', () => {
  it.each(['coinbase_attestation', 'coinbase_country_attestation', 'giwa_attestation', 'human_passport_score'])('%s: same nullifier twice for a throwaway wallet, key hash as pinned', async circuitId => {
    const wallet = ethers.Wallet.createRandom();
    const signer = fromPrivateKey(wallet.privateKey);
    const run = () => pacedOnce(() => evaluateOprf({
      environment: 'local', circuitId, address: wallet.address, domainName: E2E_OPRF_DOMAIN, scopeName: 'e2e live',
      timeoutMs: 20_000, authorize: { config: { baseUrl: BASE_URL }, signer },
    }));
    const a = await run();
    const b = await run();
    expect(a.nullifier).toBe(b.nullifier);
    expect(a.oprf_beta).not.toBe(b.oprf_beta);
    expect(a.oprf_key_hash).toBe(getPinnedOprfKeyHash('local', circuitId).toLowerCase());
    console.log(`[e2e] ${circuitId} live OPRF: key hash ${a.oprf_key_hash}`);
  }, 240_000);

  /*
   * A human approval on this container: the approving wallet signs the
   * action and the OprfRequest in one session (what the approval page does),
   * the SDK consumes the approval, and the OprfRequest signed there is what
   * the staging nodes accept -- the same nullifier as the wallet signing
   * directly.
   */
  it('giwa_attestation: the OprfRequest signed in a human approval is accepted by the network', async () => {
    const { oprfRequestTypedData } = await import('@zkproofport-app/core/oprf');
    const { resolveActionApproval } = await import('../../packages/sdk/src/actionApproval.js');
    const wallet = ethers.Wallet.createRandom();
    const scope = 'e2e live approval';
    const action = {
      domain: { name: 'E2E vault', version: '1', chainId: 91342, verifyingContract: '0x' + '33'.repeat(20) },
      types: { Deposit: [{ name: 'amount', type: 'uint256' }] }, primaryType: 'Deposit', message: { amount: '1' },
    };
    const request = { circuit: 'giwa_attestation' as const, scope, action, oprfDomain: E2E_OPRF_DOMAIN };
    const created = await fetch(`${BASE_URL}/api/v1/action-approvals`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(request) });
    expect(created.status).toBe(201);
    const c = await created.json();
    const browser = new URL(c.approvalUrl).hash.slice(1);
    const page = await (await fetch(`${BASE_URL}/api/v1/action-approvals/${c.approvalId}`, { headers: { authorization: `Bearer ${browser}` } })).json();
    expect(page.oprfRequest.message).toEqual({ statement: 'TACEO:OPRF Request', domainName: E2E_OPRF_DOMAIN, scopeName: scope });
    const deadline = Math.floor(Date.now() / 1000) + 540;
    const t = oprfRequestTypedData({ domainName: E2E_OPRF_DOMAIN, scopeName: scope, deadline, nowSeconds: deadline - 540 });
    const approved = await fetch(`${BASE_URL}/api/v1/action-approvals/${c.approvalId}/approve`, {
      method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${browser}` },
      body: JSON.stringify({
        address: wallet.address,
        signature: await wallet.signTypedData(action.domain, action.types, action.message),
        oprfSignature: await wallet.signTypedData(t.domain, { OprfRequest: [...t.types.OprfRequest] }, t.message),
        oprfDeadline: deadline,
      }),
    });
    expect(approved.status).toBe(200);
    const consumed = await resolveActionApproval({ baseUrl: BASE_URL }, request,
      { approvalId: c.approvalId, approvalUrl: c.approvalUrl, requesterToken: c.requesterToken, expiresAt: c.expiresAt });
    expect(consumed.address).toBe(wallet.address);
    expect(consumed.oprfRequest?.deadline).toBe(deadline);
    const viaApproval = await pacedOnce(() => evaluateOprf({
      environment: 'local', circuitId: 'giwa_attestation', address: wallet.address, domainName: E2E_OPRF_DOMAIN, scopeName: scope,
      timeoutMs: 20_000, authorize: { config: { baseUrl: BASE_URL }, presigned: consumed.oprfRequest! },
    }));
    const direct = await pacedOnce(() => evaluateOprf({
      environment: 'local', circuitId: 'giwa_attestation', address: wallet.address, domainName: E2E_OPRF_DOMAIN, scopeName: scope,
      timeoutMs: 20_000, authorize: { config: { baseUrl: BASE_URL }, signer: fromPrivateKey(wallet.privateKey) },
    }));
    expect(viaApproval.nullifier).toBe(direct.nullifier);
    console.log('[e2e] giwa_attestation live OPRF through a human approval: same nullifier as direct signing');
  }, 240_000);
});

describe('rate limit on the container (runs last: it uses up this client\'s window)', () => {
  it('answers 429 RATE_LIMITED with Retry-After within 11 requests, before proving anything', async () => {
    const statuses: number[] = [];
    for (let i = 0; i < 11; i++) {
      const res = await send({ circuit: 'nope' });
      statuses.push(res.status);
      if (res.status === 429) {
        expect((await res.json()).error).toBe('RATE_LIMITED');
        expect(Number(res.headers.get('retry-after'))).toBeGreaterThan(0);
        break;
      }
      expect(res.status).toBe(400);
    }
    expect(statuses.at(-1)).toBe(429);
  });
});
