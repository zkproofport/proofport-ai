import { describe, expect, it } from 'vitest';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { createHash, randomUUID } from 'node:crypto';
import express from 'express';
import request from 'supertest';
import { Wallet } from 'ethers';

// Real Redis through the repository's Docker selector; this is HTTP/Redis
// integration with test EOAs, not a real-wallet or paid-proof E2E test.
const enabled = process.env.APPROVAL_REDIS_INTEGRATION === '1';
const run = promisify(execFile);
const redis = {
  async eval(script: string, count: number, ...args: (string | number)[]) {
    const result = await run('bash', ['scripts/ai-compose.sh', 'exec', '-T', 'redis',
      'redis-cli', '--json', 'EVAL', script, String(count), ...args.map(String)], { maxBuffer: 256 * 1024 });
    return JSON.parse(result.stdout);
  },
};
const alice = new Wallet('0x' + '11'.repeat(32));
const bob = new Wallet('0x' + '22'.repeat(32));
const action = {
  domain: { name: 'Test action', version: '1', chainId: 91342, verifyingContract: '0x' + '33'.repeat(20) },
  types: { Action: [{ name: 'amount', type: 'uint256' }, { name: 'memo', type: 'string' }, { name: 'enabled', type: 'bool' }] },
  primaryType: 'Action', message: { amount: '900719925474099300000', memo: '한글 😀 <script> % _ \\ SELECT\n\t', enabled: false },
};
const body = { circuit: 'giwa_attestation', scope: 'Gotgan', action };

async function harness(trustProxyHops?: number | false) {
  const origin = `https://${randomUUID()}.approval.example`;
  // Absence gives an ordinary 404 in RED, demonstrating the missing API.
  const module = await import('../../src/approval/routes.js').catch(() => null);
  const app = express();
  if (module) app.use('/api/v1/action-approvals', module.createActionApprovalRouter({ redis: redis as never, origin, trustProxyHops }));
  const api = request(app);
  return { app, api, origin, module };
}
function browserToken(created: { approvalUrl: string }) { return new URL(created.approvalUrl).hash.substring(1); }
function auth(token: string) { return `Bearer ${token}`; }
async function create(h: Awaited<ReturnType<typeof harness>>, extra = {}) {
  const response = await h.api.post('/api/v1/action-approvals').send({ ...body, ...extra });
  expect(response.status).toBe(201);
  return response.body;
}
async function approve(h: Awaited<ReturnType<typeof harness>>, c: any) {
  const signature = await alice.signTypedData(action.domain, action.types, action.message);
  const response = await h.api.post(`/api/v1/action-approvals/${c.approvalId}/approve`)
    .set('Authorization', auth(browserToken(c))).send({ address: alice.address, signature });
  expect(response.status).toBe(200);
  return signature;
}

describe.skipIf(!enabled)('action approval real Redis + HTTP integration (APPROVAL_REDIS_INTEGRATION=1)', { timeout: 30_000 }, () => {
  it('creates a frozen action, separates capabilities, and never exposes a signature through status', async () => {
    const h = await harness(); const c = await create(h, { expectedSigner: alice.address });
    expect(c.status).toBe('pending');
    expect(new URL(c.approvalUrl).origin).toBe(h.origin);
    expect(browserToken(c)).toMatch(/^[0-9a-f]{64}$/);
    expect(c.requesterToken).toMatch(/^[0-9a-f]{64}$/);
    expect(c.requesterToken).not.toBe(browserToken(c));
    expect(Date.parse(c.expiresAt) - Date.now()).toBeGreaterThan(590_000);
    const signature = await approve(h, c);
    for (const token of [browserToken(c), c.requesterToken]) {
      const response = await h.api.get(`/api/v1/action-approvals/${c.approvalId}`).set('Authorization', auth(token));
      expect(response.status).toBe(200);
      expect(response.body).toMatchObject({ status: 'approved', action, expectedSigner: alice.address, address: alice.address });
      expect(JSON.stringify(response.body)).not.toContain(signature);
      expect(JSON.stringify(response.body)).not.toContain(c.requesterToken);
      expect(response.headers['cache-control']).toBe('no-store');
      expect(response.headers['referrer-policy']).toBe('no-referrer');
    }
    const consumed = await h.api.post(`/api/v1/action-approvals/${c.approvalId}/consume`)
      .set('Authorization', auth(c.requesterToken)).send(body);
    expect(consumed.status).toBe(200);
    expect(consumed.body).toEqual({ address: alice.address, signature, ...body });
  });

  it('consumes once across two service instances and removes stored signature', async () => {
    const h = await harness(); const c = await create(h); const signature = await approve(h, c);
    const second = express(); second.use('/api/v1/action-approvals', h.module!.createActionApprovalRouter({ redis: redis as never, origin: h.origin }));
    const attempts = await Promise.all([h.api, request(second)].map(api => api.post(`/api/v1/action-approvals/${c.approvalId}/consume`)
      .set('Authorization', auth(c.requesterToken)).send(body)));
    expect(attempts.map(r => r.status).sort()).toEqual([200, 409]);
    expect(attempts.find(r => r.status === 200)!.body).toEqual({ address: alice.address, signature, ...body });
    const status = await h.api.get(`/api/v1/action-approvals/${c.approvalId}`).set('Authorization', auth(c.requesterToken));
    expect(status.body.status).toBe('consumed');
    expect(status.body).not.toHaveProperty('signature');
  });

  it('refuses wrong roles, missing credentials, and mismatched signer without approving', async () => {
    const h = await harness(); const c = await create(h, { expectedSigner: alice.address });
    const signature = await bob.signTypedData(action.domain, action.types, action.message);
    expect((await h.api.get(`/api/v1/action-approvals/${c.approvalId}`)).status).toBe(401);
    expect((await h.api.get(`/api/v1/action-approvals/${c.approvalId}`).set('Authorization', auth('00'.repeat(32)))).status).toBe(401);
    expect((await h.api.post(`/api/v1/action-approvals/${c.approvalId}/approve`).set('Authorization', auth(c.requesterToken)).send({ address: bob.address, signature })).status).toBe(401);
    expect((await h.api.post(`/api/v1/action-approvals/${c.approvalId}/approve`).set('Authorization', auth(browserToken(c))).send({ address: bob.address, signature })).status).toBe(400);
    expect((await h.api.post(`/api/v1/action-approvals/${c.approvalId}/consume`).set('Authorization', auth(browserToken(c))).send(body)).status).toBe(401);
    expect((await h.api.get(`/api/v1/action-approvals/${c.approvalId}`).set('Authorization', auth(c.requesterToken))).body.status).toBe('pending');
  });

  it('rejects altered message signatures and mismatched consume bindings', async () => {
    const h = await harness(); const c = await create(h);
    const bad = await alice.signTypedData(action.domain, action.types, { ...action.message, amount: '1' });
    expect((await h.api.post(`/api/v1/action-approvals/${c.approvalId}/approve`).set('Authorization', auth(browserToken(c))).send({ address: alice.address, signature: bad })).status).toBe(400);
    await approve(h, c);
    for (const changed of [{ ...body, scope: 'other' }, { ...body, action: { ...action, message: { ...action.message, amount: '1' } } }]) {
      expect((await h.api.post(`/api/v1/action-approvals/${c.approvalId}/consume`).set('Authorization', auth(c.requesterToken)).send(changed)).status).toBe(409);
    }
    expect((await h.api.post(`/api/v1/action-approvals/${c.approvalId}/consume`).set('Authorization', auth(c.requesterToken)).send(body)).status).toBe(200);
  });

  it('allows rejection only once and never permits a rejected request to be approved', async () => {
    const h = await harness(); const c = await create(h);
    const reject = () => h.api.post(`/api/v1/action-approvals/${c.approvalId}/reject`).set('Authorization', auth(browserToken(c))).send({});
    expect((await reject()).body.status).toBe('rejected');
    expect((await reject()).status).toBe(409);
    const signature = await alice.signTypedData(action.domain, action.types, action.message);
    expect((await h.api.post(`/api/v1/action-approvals/${c.approvalId}/approve`).set('Authorization', auth(browserToken(c))).send({ address: alice.address, signature })).status).toBe(409);
  });

  it('rejects hostile origins, ignores Host for approval links, and exposes only optional public wallet config', async () => {
    const h = await harness();
    expect((await h.api.post('/api/v1/action-approvals').set('Origin', 'https://attacker.example').send(body)).status).toBe(403);
    const response = await h.api.post('/api/v1/action-approvals').set('Host', 'attacker.example').set('Origin', h.origin).send(body);
    expect(new URL(response.body.approvalUrl).origin).toBe(h.origin);
    expect(response.headers['access-control-allow-origin']).toBe(h.origin);
    expect((await h.api.get('/api/v1/action-approvals/config')).body).toEqual({});
    expect((await h.api.post('/api/v1/action-approvals').send({ ...body, action: { ...action, message: { ...action.message, memo: 'a'.repeat(33_000) } } })).status).toBe(413);
  });

  it('limits creation to ten requests per minute without silently accepting the eleventh', async () => {
    const h = await harness();
    for (let i = 0; i < 10; i++) await create(h);
    const limited = await h.api.post('/api/v1/action-approvals').set('X-Forwarded-For', '203.0.113.9').send(body);
    expect(limited.status).toBe(429);
    expect(Number(limited.headers['retry-after'])).toBeGreaterThan(0);
  });

  it.each(['pending', 'approved'])('expires %s sessions without extending TTL and keeps a signature-free tombstone', async state => {
    const h = await harness(); const c = await create(h);
    const key = `action-approval:v1:${createHash('sha256').update(h.origin).digest('hex')}:${c.approvalId}`;
    const initial = await redis.eval("return {redis.call('GET', KEYS[1]), redis.call('PTTL', KEYS[1])}", 1, key);
    const record = JSON.parse(initial[0]);
    expect(record.expiresAt - record.createdAt).toBe(600_000);
    expect(initial[1]).toBeGreaterThan(890_000);
    expect(initial[0]).not.toContain(browserToken(c)); expect(initial[0]).not.toContain(c.requesterToken);
    if (state === 'approved') await approve(h, c);
    // Move only the fixture's deadline into the past; production still reads
    // real Redis TIME and executes the real atomic expiry/tombstone logic.
    await redis.eval("local s=cjson.decode(redis.call('GET',KEYS[1])); local t=redis.call('TIME'); s.expiresAt=tonumber(t[1])*1000-1; redis.call('SET',KEYS[1],cjson.encode(s),'KEEPTTL'); return 1", 1, key);
    const expired = await h.api.get(`/api/v1/action-approvals/${c.approvalId}`).set('Authorization', auth(c.requesterToken));
    expect(expired.body.status).toBe('expired');
    expect(expired.body).not.toHaveProperty('signature');
    const after = await redis.eval("return {redis.call('GET', KEYS[1]), redis.call('PTTL', KEYS[1])}", 1, key);
    expect(JSON.parse(after[0])).not.toHaveProperty('signature');
    expect(after[1]).toBeLessThan(initial[1]); expect(after[1]).toBeGreaterThan(0);
    const signature = await alice.signTypedData(action.domain, action.types, action.message);
    expect((await h.api.post(`/api/v1/action-approvals/${c.approvalId}/approve`).set('Authorization', auth(browserToken(c))).send({ address: alice.address, signature })).status).toBe(410);
    expect((await h.api.post(`/api/v1/action-approvals/${c.approvalId}/consume`).set('Authorization', auth(c.requesterToken)).send(body)).status).toBe(410);
  });

  it('accepts at most one of concurrent approval and rejection callbacks', async () => {
    const h = await harness(); const c = await create(h);
    const signature = await alice.signTypedData(action.domain, action.types, action.message);
    const responses = await Promise.all([
      h.api.post(`/api/v1/action-approvals/${c.approvalId}/approve`).set('Authorization', auth(browserToken(c))).send({ address: alice.address, signature }),
      h.api.post(`/api/v1/action-approvals/${c.approvalId}/reject`).set('Authorization', auth(browserToken(c))).send({}),
    ]);
    expect(responses.map(r => r.status).sort()).toEqual([200, 409]);
  });

  it('preserves empty arrays and exact decimal strings through Redis JSON transitions', async () => {
    const h = await harness();
    const empty = { ...action, types: { Action: [{ name: 'values', type: 'uint256[]' }, { name: 'memo', type: 'string' }] }, message: { values: [], memo: '0' } };
    const c = await create(h, { action: empty });
    const signature = await alice.signTypedData(empty.domain, empty.types, empty.message);
    const approved = await h.api.post(`/api/v1/action-approvals/${c.approvalId}/approve`).set('Authorization', auth(browserToken(c))).send({ address: alice.address, signature });
    expect(approved.status).toBe(200); expect(approved.body.action).toEqual(empty);
    const consumed = await h.api.post(`/api/v1/action-approvals/${c.approvalId}/consume`).set('Authorization', auth(c.requesterToken)).send({ ...body, action: empty });
    expect(consumed.status).toBe(200); expect(consumed.body.action).toEqual(empty);
  });

  it('uses only the configured trusted hop for rate limits and keeps outer application proxy trust disabled', async () => {
    const h = await harness(1);
    h.app.get('/test-ip', (req, res) => res.json({ ip: req.ip }));
    for (let i = 0; i < 10; i++) expect((await h.api.post('/api/v1/action-approvals').set('X-Forwarded-For', '203.0.113.10').send(body)).status).toBe(201);
    expect((await h.api.post('/api/v1/action-approvals').set('X-Forwarded-For', '198.51.100.99, 203.0.113.10').send(body)).status).toBe(429);
    expect((await h.api.post('/api/v1/action-approvals').set('X-Forwarded-For', '203.0.113.11').send(body)).status).toBe(201);
    const outside = await h.api.get('/test-ip').set('X-Forwarded-For', '203.0.113.11');
    expect(outside.body.ip).not.toBe('203.0.113.11');
  });
});

/*
 * The second signature: on a server whose OPRF network for the circuit needs
 * the wallet's signed OprfRequest (staging, local), the approving wallet signs
 * it in the same session, for (oprfDomain, scope) at a deadline the nodes
 * accept. Real Redis + HTTP, with the server clock fixed per test.
 */
describe.skipIf(!enabled)('action approval: the OprfRequest signature (APPROVAL_REDIS_INTEGRATION=1)', { timeout: 30_000 }, () => {
  const NOW = Math.floor(Date.now() / 1000);
  const oprfDomain = '한국어 서비스 😀.example';
  const oprfBody = { ...body, oprfDomain };
  async function oprfHarness(...args: ['staging' | 'local' | 'production' | undefined] | []) {
    // An explicit undefined means "OPRF_ENVIRONMENT unset", so no default parameter.
    const environment = args.length ? args[0] : 'staging';
    const origin = `https://${randomUUID()}.approval.example`;
    const { createActionApprovalRouter } = await import('../../src/approval/routes.js');
    const app = express();
    app.use('/api/v1/action-approvals', createActionApprovalRouter({ redis: redis as never, origin, oprfEnvironment: environment, nowSeconds: () => NOW }));
    return request(app);
  }
  async function oprfSign(wallet: Wallet, deadline = NOW + 540, names: { d?: string; s?: string } = {}) {
    const { oprfRequestTypedData } = await import('@zkproofport-app/core/oprf');
    // Built at a clock the deadline fits; the server's clock (NOW) decides.
    const t = oprfRequestTypedData({ domainName: names.d ?? oprfDomain, scopeName: names.s ?? body.scope, deadline, nowSeconds: deadline - 300 });
    return wallet.signTypedData(t.domain, { OprfRequest: [...t.types.OprfRequest] }, t.message);
  }
  async function created(api: request.Agent | ReturnType<typeof request>, extra: Record<string, unknown> = {}) {
    const response = await api.post('/api/v1/action-approvals').send({ ...oprfBody, ...extra });
    expect(response.status).toBe(201);
    return response.body;
  }
  const actionSig = () => alice.signTypedData(action.domain, action.types, action.message);
  const approveWith = (api: ReturnType<typeof request>, c: any, extra: Record<string, unknown>) =>
    api.post(`/api/v1/action-approvals/${c.approvalId}/approve`).set('Authorization', auth(browserToken(c))).send(extra);

  it('shows the page the OprfRequest to sign, stores both signatures, and hands both over once at consume', async () => {
    const api = await oprfHarness(); const c = await created(api);
    const read = await api.get(`/api/v1/action-approvals/${c.approvalId}`).set('Authorization', auth(browserToken(c)));
    expect(read.body.oprfDomain).toBe(oprfDomain);
    expect(read.body.oprfRequest).toEqual({
      domain: { name: 'TACEO:OPRF', version: '1' },
      types: {
        EIP712Domain: [{ name: 'name', type: 'string' }, { name: 'version', type: 'string' }],
        OprfRequest: [{ name: 'statement', type: 'string' }, { name: 'domainName', type: 'string' }, { name: 'scopeName', type: 'string' }, { name: 'deadline', type: 'uint256' }],
      },
      primaryType: 'OprfRequest',
      message: { statement: 'TACEO:OPRF Request', domainName: oprfDomain, scopeName: body.scope },
    });
    const signature = await actionSig(); const oprfSignature = await oprfSign(alice);
    const approved = await approveWith(api, c, { address: alice.address, signature, oprfSignature, oprfDeadline: NOW + 540 });
    expect(approved.status).toBe(200);
    expect(JSON.stringify(approved.body)).not.toContain(oprfSignature.slice(2));
    const status = await api.get(`/api/v1/action-approvals/${c.approvalId}`).set('Authorization', auth(c.requesterToken));
    expect(JSON.stringify(status.body)).not.toContain(oprfSignature.slice(2));
    const consume = () => api.post(`/api/v1/action-approvals/${c.approvalId}/consume`).set('Authorization', auth(c.requesterToken)).send(oprfBody);
    const consumed = await consume();
    expect(consumed.status).toBe(200);
    expect(consumed.body).toEqual({ ...oprfBody, address: alice.address, signature, oprfRequest: { signature: oprfSignature, deadline: NOW + 540 } });
    expect((await consume()).status).toBe(409);
  });

  it('refuses to create without oprfDomain where the network needs the signature, naming the field', async () => {
    const api = await oprfHarness('staging');
    const response = await api.post('/api/v1/action-approvals').send(body);
    expect(response.status).toBe(400);
    expect(response.body.message).toMatch(/oprfDomain/);
  });

  it.each([['production'], [undefined]] as const)('asks no second signature where no OPRF network answers (%s), and refuses one sent anyway', async env => {
    const api = await oprfHarness(env); const c = await created(api);
    const read = await api.get(`/api/v1/action-approvals/${c.approvalId}`).set('Authorization', auth(browserToken(c)));
    expect(read.body).not.toHaveProperty('oprfRequest');
    const signature = await actionSig();
    expect((await approveWith(api, c, { address: alice.address, signature, oprfSignature: await oprfSign(alice), oprfDeadline: NOW + 540 })).status).toBe(400);
    expect((await approveWith(api, c, { address: alice.address, signature })).status).toBe(200);
    const consumed = await api.post(`/api/v1/action-approvals/${c.approvalId}/consume`).set('Authorization', auth(c.requesterToken)).send(oprfBody);
    expect(consumed.body).not.toHaveProperty('oprfRequest');
  });

  it.each([
    ['missing', async () => ({}), 'APPROVAL_OPRF_SIGNATURE_REQUIRED'],
    ['from another wallet', async () => ({ oprfSignature: await oprfSign(bob), oprfDeadline: NOW + 540 }), 'APPROVAL_OPRF_SIGNATURE_INVALID'],
    ['for another domain', async () => ({ oprfSignature: await oprfSign(alice, NOW + 540, { d: 'other.example' }), oprfDeadline: NOW + 540 }), 'APPROVAL_OPRF_SIGNATURE_INVALID'],
    ['for another scope', async () => ({ oprfSignature: await oprfSign(alice, NOW + 540, { s: 'other' }), oprfDeadline: NOW + 540 }), 'APPROVAL_OPRF_SIGNATURE_INVALID'],
    ['over another deadline', async () => ({ oprfSignature: await oprfSign(alice, NOW + 540), oprfDeadline: NOW + 541 }), 'APPROVAL_OPRF_SIGNATURE_INVALID'],
    ['high s', async () => {
      const sig = await oprfSign(alice); const N = 0xfffffffffffffffffffffffffffffffebaaedce6af48a03bbfd25e8cd0364141n;
      const s = N - BigInt('0x' + sig.slice(66, 130)); const v = sig.slice(130) === '1b' ? '1c' : '1b';
      return { oprfSignature: sig.slice(0, 66) + s.toString(16).padStart(64, '0') + v, oprfDeadline: NOW + 540 };
    }, 'APPROVAL_OPRF_SIGNATURE_INVALID'],
    ['64 bytes', async () => ({ oprfSignature: (await oprfSign(alice)).slice(0, 130), oprfDeadline: NOW + 540 }), 'APPROVAL_OPRF_SIGNATURE_INVALID'],
    ['29 s from its deadline', async () => ({ oprfSignature: await oprfSign(alice, NOW + 29), oprfDeadline: NOW + 29 }), 'APPROVAL_OPRF_DEADLINE'],
    ['past its deadline', async () => ({ oprfSignature: await oprfSign(alice, NOW - 1), oprfDeadline: NOW - 1 }), 'APPROVAL_OPRF_DEADLINE'],
    ['601 s ahead', async () => ({ oprfSignature: await oprfSign(alice, NOW + 601), oprfDeadline: NOW + 601 }), 'APPROVAL_OPRF_DEADLINE'],
    ['a deadline sent as a string', async () => ({ oprfSignature: await oprfSign(alice), oprfDeadline: String(NOW + 540) }), 'APPROVAL_OPRF_DEADLINE'],
    // Refused earlier, by the body bounds check (numbers must be safe integers).
    ['a fractional deadline', async () => ({ oprfSignature: await oprfSign(alice), oprfDeadline: NOW + 540.5 }), 'INVALID_APPROVAL_REQUEST'],
  ] as const)('refuses an OprfRequest signature %s and stays pending', async (_name, make, code) => {
    const api = await oprfHarness(); const c = await created(api);
    const response = await approveWith(api, c, { address: alice.address, signature: await actionSig(), ...(await make()) });
    expect(response.status).toBe(400);
    expect(response.body.error).toBe(code);
    expect((await api.get(`/api/v1/action-approvals/${c.approvalId}`).set('Authorization', auth(c.requesterToken))).body.status).toBe('pending');
  });

  it('accepts exactly 30 s and exactly 600 s from the deadline', async () => {
    for (const ahead of [30, 600]) {
      const api = await oprfHarness(); const c = await created(api);
      const r = await approveWith(api, c, { address: alice.address, signature: await actionSig(), oprfSignature: await oprfSign(alice, NOW + ahead), oprfDeadline: NOW + ahead });
      expect(r.status).toBe(200);
    }
  });

  it('refuses an undeclared approve field', async () => {
    const api = await oprfHarness(); const c = await created(api);
    const r = await approveWith(api, c, { address: alice.address, signature: await actionSig(), oprfSignature: await oprfSign(alice), oprfDeadline: NOW + 540, beta: '0x01' });
    expect(r.status).toBe(400);
  });

  it('binds oprfDomain into the consumed request: another domain is a binding mismatch', async () => {
    const api = await oprfHarness(); const c = await created(api);
    await approveWith(api, c, { address: alice.address, signature: await actionSig(), oprfSignature: await oprfSign(alice), oprfDeadline: NOW + 540 });
    for (const changed of [{ ...oprfBody, oprfDomain: 'other.example' }, body]) {
      expect((await api.post(`/api/v1/action-approvals/${c.approvalId}/consume`).set('Authorization', auth(c.requesterToken)).send(changed)).status).toBe(409);
    }
    expect((await api.post(`/api/v1/action-approvals/${c.approvalId}/consume`).set('Authorization', auth(c.requesterToken)).send(oprfBody)).status).toBe(200);
  });

  it('clears the OprfRequest signature when an approved session expires and after consume', async () => {
    const api = await oprfHarness(); const c = await created(api);
    const oprfSignature = await oprfSign(alice);
    await approveWith(api, c, { address: alice.address, signature: await actionSig(), oprfSignature, oprfDeadline: NOW + 540 });
    const { createHash: h } = await import('node:crypto');
    const origin = new URL(c.approvalUrl).origin;
    const key = `action-approval:v1:${h('sha256').update(origin).digest('hex')}:${c.approvalId}`;
    expect(String((await redis.eval("return redis.call('GET', KEYS[1])", 1, key)))).toContain(oprfSignature);
    await redis.eval("local s=cjson.decode(redis.call('GET',KEYS[1])); local t=redis.call('TIME'); s.expiresAt=tonumber(t[1])*1000-1; redis.call('SET',KEYS[1],cjson.encode(s),'KEEPTTL'); return 1", 1, key);
    expect((await api.get(`/api/v1/action-approvals/${c.approvalId}`).set('Authorization', auth(c.requesterToken))).body.status).toBe('expired');
    const stored = String(await redis.eval("return redis.call('GET', KEYS[1])", 1, key));
    expect(stored).not.toContain(oprfSignature);
    expect(JSON.parse(stored)).not.toHaveProperty('oprfDeadline');

    // After consume: the record stays (single use is enforced from it) but holds neither signature.
    const d = await created(api);
    const consumedSignature = await oprfSign(alice);
    await approveWith(api, d, { address: alice.address, signature: await actionSig(), oprfSignature: consumedSignature, oprfDeadline: NOW + 540 });
    expect((await api.post(`/api/v1/action-approvals/${d.approvalId}/consume`).set('Authorization', auth(d.requesterToken)).send(oprfBody)).status).toBe(200);
    const consumedKey = `action-approval:v1:${h('sha256').update(origin).digest('hex')}:${d.approvalId}`;
    const afterConsume = String(await redis.eval("return redis.call('GET', KEYS[1])", 1, consumedKey));
    expect(JSON.parse(afterConsume).status).toBe('consumed');
    expect(afterConsume).not.toContain(consumedSignature);
    expect(JSON.parse(afterConsume)).not.toHaveProperty('oprfSignature');
    expect(JSON.parse(afterConsume)).not.toHaveProperty('oprfDeadline');
  });
});
