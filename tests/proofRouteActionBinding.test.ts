import { beforeEach, describe, expect, it, vi } from 'vitest';
import express from 'express';
import request from 'supertest';
import { createProofRoutes } from '../src/proof/proofRoutes.js';
import type { Config } from '../src/config/index.js';
import { oprfWireInputs } from './helpers/oprfInputs.js';
import { testStatementDeps } from './helpers/statementDeps.js';

const prove = vi.hoisted(() => vi.fn(async () => ({ proof: '0x11', publicInputs: '0x22', proofWithInputs: '0x1122' })));
vi.mock('../src/prover/bbProver.js', () => ({ BbProver: class { prove = prove; } }));
const config = {
  paymentMode: 'disabled', paymentNetworks: 'base-sepolia', paymentProofPrice: '$0', paymentPayTo: '0x' + '11'.repeat(20),
  teeMode: 'local', chainRpcUrl: 'https://sepolia.base.org', chainNetwork: 'testnet', a2aBaseUrl: 'https://proof.example.com',
  oprfEnvironment: 'staging',
} as Config;
const inputs = {
  signal_hash: '0x' + '11'.repeat(32), ...oprfWireInputs({}, 'giwa_attestation'),
  merkle_root: '0x' + '44'.repeat(32), user_address: '0x' + '55'.repeat(20), raw_transaction: '0x00',
  signature: '0x' + '66'.repeat(65), user_pubkey_x: '0x' + '77'.repeat(32), user_pubkey_y: '0x' + '88'.repeat(32),
};
const pair = { domain_separator: '0x' + 'aa'.repeat(32), action_hash: '0x' + 'bb'.repeat(32) };
async function submit(circuit: string, extra: Record<string, unknown> = {}) {
  const app = express();
  app.use(express.json());
  // giwa_attestation v2 signs a status statement before proving; the reader and signer here answer it.
  app.use('/api/v1', createProofRoutes({ config, redis: { getdel: async () => circuit } as never, statement: testStatementDeps() }));
  return request(app).post('/api/v1/prove').set('X-Payment-Nonce', 'test-nonce').send({ circuit, inputs: { ...inputs, ...extra } });
}
beforeEach(() => prove.mockClear());
describe('HTTP proof route preserves optional action policy', () => {
  it.each(['giwa_attestation'])('%s accepts an identity-only witness without action', async circuit => {
    const response = await submit(circuit);
    expect(response.status).toBe(200);
    expect(response.body.proofType).toBe(circuit);
    expect(prove).toHaveBeenCalledOnce();
    expect(prove.mock.calls[0][1]).not.toHaveProperty('actionHash');
  });
  it.each(['giwa_attestation'])('%s forwards the complete action pair unchanged', async circuit => {
    const response = await submit(circuit, pair);
    expect(response.status).toBe(200);
    expect(prove.mock.calls[0][1]).toMatchObject({ domainSeparator: pair.domain_separator, actionHash: pair.action_hash });
  });
  for (const circuit of ['giwa_attestation']) {
    it.each([{ domain_separator: pair.domain_separator }, { action_hash: pair.action_hash }])(`${circuit} refuses half an action instead of dropping it`, async extra => {
      const response = await submit(circuit, extra);
      expect(response.status).toBe(400);
      expect(response.body.message).toMatch(/both domain_separator and action_hash/);
      expect(prove).not.toHaveBeenCalled();
    });
  }
  // Both Coinbase circuits bind an optional action since core 0.4.0-beta.2
  // (tests/proofRouteCoinbaseStatement.test.ts, tests/proofRouteCountryStatement.test.ts).
  it.each(['oidc_domain_attestation'])('%s refuses an unsupported action before proving', async circuit => {
    const response = await submit(circuit, pair);
    expect(response.status).toBe(400);
    expect(response.body.message).toContain('does not support action binding');
    expect(prove).not.toHaveBeenCalled();
  });
});

describe('the removed arc_eligibility circuit', () => {
  it('is refused by the proof route as an unknown circuit, naming the valid ones', async () => {
    const response = await submit('arc_eligibility');
    expect(response.status).toBe(400);
    expect(response.body.error).toBe('INVALID_CIRCUIT');
    expect(response.body.message).toBe('Unknown circuit: arc_eligibility. Valid: coinbase_kyc, coinbase_country, oidc_domain, human_passport, coinbase_attestation, coinbase_country_attestation, oidc_domain_attestation, giwa_attestation, human_passport_score');
    expect(prove).not.toHaveBeenCalled();
  });
  it('has no guide route', async () => {
    const app = express();
    app.use('/api/v1', createProofRoutes({ config, redis: {} as never }));
    const response = await request(app).get('/api/v1/guide/arc_eligibility');
    expect(response.status).toBe(404);
    expect(response.body.error).toBe('UNKNOWN_CIRCUIT');
  });
});

describe('encrypted proof response metadata', () => {
  // This guarded that an encrypted response's proofType names the circuit,
  // not Google, using GIWA -- the last circuit the enclave proved. GIWA v2
  // needs a server-signed statement over plaintext, so every circuit now
  // refuses an encrypted payload before the enclave is reached; the guard
  // becomes: the enclave is never asked.
  it('an encrypted giwa_attestation request is refused before the enclave, so it cannot be labelled at all', async () => {
    const proveEncrypted = vi.fn();
    const app = express();
    app.use(express.json());
    app.use('/api/v1', createProofRoutes({ config: { ...config, teeMode: 'nitro' }, redis: { getdel: async () => 'giwa_attestation' } as never,
      teeProvider: { proveEncrypted } as never, statement: testStatementDeps() }));
    const response = await request(app).post('/api/v1/prove').set('X-Payment-Nonce', 'test-nonce').send({ circuit: 'giwa_attestation', encrypted_payload: { keyId: 'opaque' } });
    expect(response.status).toBe(400);
    expect(response.body.error).toBe('E2E_UNSUPPORTED');
    expect(proveEncrypted).not.toHaveBeenCalled();
  });
});

describe('action hash input boundaries', () => {
  it.each([null, '', ' ', '0x00', '0x' + 'ab'.repeat(33), '한글', '<script>', '0x' + '00'.repeat(32) + '\n'])('refuses malformed action hash %j before proving', async actionHash => {
    const response = await submit('giwa_attestation', { ...pair, action_hash: actionHash });
    expect(response.status).toBe(400);
    expect(response.body.message).toContain('32-byte hash');
    expect(prove).not.toHaveBeenCalled();
  });
});

describe('OIDC action rejection', () => {
  const oidc = { jwt: 'opaque.id.token', jwks: { keys: [] }, scope: 'test', provider: 'google' };
  it('rejects an action pair instead of silently ignoring it', async () => {
    const response = await submit('oidc_domain_attestation', { ...oidc, ...pair });
    expect(response.status).toBe(400);
    expect(response.body.message).toContain('does not support action binding');
    expect(prove).not.toHaveBeenCalled();
  });
  it.each([{ domain_separator: pair.domain_separator }, { action_hash: pair.action_hash }])('rejects half an action before the OIDC input branch', async extra => {
    const response = await submit('oidc_domain_attestation', { ...oidc, ...extra });
    expect(response.status).toBe(400);
    expect(response.body.message).toContain('both domain_separator and action_hash');
    expect(prove).not.toHaveBeenCalled();
  });
});
