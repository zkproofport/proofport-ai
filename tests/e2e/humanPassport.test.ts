/**
 * human_passport_score against a real server (local container or staging),
 * through the SDK, the stdio MCP and the REST route.
 *
 * What runs without a scored wallet: everything the server and the clients
 * refuse BEFORE payment.
 *   - the E2E wallet has no Human Passport score on Base, so a request for it
 *     is refused with NO_HUMAN_PASSPORT_SCORE (403) -- after the client has
 *     signed a payment authorization, which the server never settles: a
 *     server that took payment first would answer with a settlement result,
 *     not this code;
 *   - thresholds the circuit cannot carry are refused by the SDK before the
 *     wallet signs, and by the server (INVALID_REQUEST) when sent raw;
 *   - a pre-OPRF request (no OPRF values) and an OPRF answer under another
 *     key are refused (INVALID_REQUEST, OPRF_KEY_HASH_MISMATCH);
 *   - the guide names core's public input count and pinned verifier.
 * A proof needs a wallet with a Human Passport score, which these suites do not hold.
 *
 * Needs ATTESTATION_KEY (any wallet without a score), the server's OPRF
 * network reachable, and, when the server
 * charges, E2E_PAYER_WALLET_KEY. scripts/run-published-e2e.mjs runs it with
 * the registry SDK and MCP.
 */
import { describe, it, expect, beforeAll } from 'vitest';
import { ethers } from 'ethers';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import * as sdk from '@zkproofport-ai/sdk';
import { createConfig, fromPrivateKey, type ClientConfig } from '@zkproofport-ai/sdk';
import { PINNED_VERIFIERS, oprfLayoutOf } from '@zkproofport-app/core';
import { planPayment, type PayerPlan } from './payer.js';
import { E2E_OPRF_DOMAIN } from './oprf.js';

const ID = 'human_passport_score';
const RAW_SCOPE = 'e2e:raw';

const BASE_URL = process.env.E2E_BASE_URL || 'http://localhost:4002';
const ATTESTATION_KEY = process.env.ATTESTATION_KEY;
const PAYER_KEY = process.env.E2E_PAYER_WALLET_KEY;

describe('human_passport_score (refusals before payment)', () => {
  let config: ClientConfig;
  let plan: PayerPlan | undefined;
  /** One real OPRF evaluation for the raw REST requests (the server checks shape and key hash before looking up the score). */
  let rawOprf: sdk.PreparedOprf;

  beforeAll(async () => {
    if (!ATTESTATION_KEY) throw new Error('ATTESTATION_KEY required');
    config = createConfig({ baseUrl: BASE_URL });
    rawOprf = await sdk.prepareOprf(config, { circuitId: ID, address: new ethers.Wallet(ATTESTATION_KEY).address, oprfDomain: E2E_OPRF_DOMAIN, scope: RAW_SCOPE, signer: fromPrivateKey(ATTESTATION_KEY) });
    const challenge = await sdk.requestChallenge(config, 'human_passport' as never);
    if (challenge.requiresPayment !== false) {
      if (!PAYER_KEY) throw new Error(`${BASE_URL} charges; E2E_PAYER_WALLET_KEY is required`);
      plan = await planPayment(config, 'human_passport', PAYER_KEY);
    }
  });

  it('SDK: a wallet with no score is refused with NO_HUMAN_PASSPORT_SCORE, never charged', async () => {
    await expect(sdk.generateProof(
      config,
      { attestation: fromPrivateKey(ATTESTATION_KEY!), payment: plan?.wallet },
      { circuit: 'human_passport' as never, scope: 'e2e:human-passport', oprfDomain: E2E_OPRF_DOMAIN, minScore: 20, chain: 8453, payOn: plan?.payOn } as never,
    )).rejects.toThrow(/NO_HUMAN_PASSPORT_SCORE/);
  }, 120_000);

  it.each([0, -1, '20', 20.00001])('SDK: refuses minScore %p before the wallet signs', async bad => {
    let signed = 0;
    const signer = fromPrivateKey(ATTESTATION_KEY!);
    const counting = {
      getAddress: () => signer.getAddress(),
      signMessage: async (m: unknown) => { signed++; return signer.signMessage(m as never); },
      // The OPRF request signature counts too: nothing may be signed before minScore is checked.
      signTypedData: async (...a: unknown[]) => { signed++; return (signer.signTypedData as (...x: unknown[]) => Promise<string>)(...a); },
    };
    await expect(sdk.generateProof(config, { attestation: counting as never }, { circuit: 'human_passport', scope: 'e2e:human-passport', oprfDomain: E2E_OPRF_DOMAIN, minScore: bad, chain: 8453 } as never))
      .rejects.toThrow(/minScore/);
    expect(signed).toBe(0);
  });

  async function rawRequest(over: Record<string, unknown>) {
    const wallet = new ethers.Wallet(ATTESTATION_KEY!);
    const requestId = sdk.newRequestId();
    const prepared = sdk.prepareHumanPassportInputs({
      userAddress: wallet.address,
      userSignature: await wallet.signMessage(sdk.computeSignalHash({ scope: RAW_SCOPE, circuitId: ID, requestId })),
      scope: RAW_SCOPE, minScore: 20, chain: 8453, requestId, oprf: rawOprf,
    });
    const challenge = await sdk.requestChallenge(config, 'human_passport' as never);
    return fetch(`${BASE_URL}/api/v1/prove`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Payment-Nonce': challenge.nonce },
      body: JSON.stringify({ circuit: 'human_passport', inputs: { ...prepared, ...over } }),
    });
  }

  it.each([[0], [-5], ['20'], [1.123456], [null]])('REST: min_score %p is INVALID_REQUEST before any lookup', async bad => {
    const res = await rawRequest({ min_score: bad });
    expect(res.status).toBe(400);
    expect((await res.json()).error).toBe('INVALID_REQUEST');
  });

  it.each([['missing', undefined], ['unknown (Ethereum mainnet)', 1], ['a string', '8453'], ['Shape (360, not offered by Passport)', 360], ['named \'shape\'', 'shape'], ['named \'Shape\'', 'Shape'], ['empty', ''], ['null', null]])('REST: a %s chain is INVALID_REQUEST naming the known chains', async (_n, chain) => {
    const res = await rawRequest({ chain });
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error).toBe('INVALID_REQUEST');
    const known = String(body.message).split('Known: ')[1] ?? '';
    // Every chain core lists, in whatever order the server prints them.
    expect(known.replace(/\.$/, '').split(', ').map(Number).sort((a, b) => a - b)).toEqual([10, 324, 8453, 42161, 59144, 534352]);
  });

  it.each([undefined, 1, 360])('SDK: refuses chain %p before the wallet signs', async bad => {
    let signed = 0;
    const signer = fromPrivateKey(ATTESTATION_KEY!);
    const counting = { getAddress: () => signer.getAddress(), signMessage: async (m: unknown) => { signed++; return signer.signMessage(m as never); } };
    await expect(sdk.generateProof(config, { attestation: counting as never }, { circuit: 'human_passport', scope: 'e2e:human-passport', oprfDomain: E2E_OPRF_DOMAIN, minScore: 20, chain: bad } as never))
      .rejects.toThrow(/chain/);
    expect(signed).toBe(0);
  });

  it.each([10, 59144])('REST: an unscored wallet on chain %i is NO_HUMAN_PASSPORT_SCORE (that chain\'s index answered)', async chain => {
    const res = await rawRequest({ chain });
    expect(res.status).toBe(403);
    expect((await res.json()).error).toBe('NO_HUMAN_PASSPORT_SCORE');
  });

  it('REST: a pre-OPRF request (no OPRF values) is INVALID_REQUEST naming the missing value', async () => {
    const res = await rawRequest({ oprf_key_hash: undefined, domain: undefined, scope: undefined, nullifier: '0x' + '11'.repeat(32) });
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error).toBe('INVALID_REQUEST');
    expect(body.message).toMatch(/^oprf_key_hash must be 0x/);
  });

  it('REST: an OPRF answer under a key other than the pinned one is OPRF_KEY_HASH_MISMATCH', async () => {
    const other = '0x' + (BigInt(rawOprf.inputs.oprf_key_hash) ^ 1n).toString(16).padStart(64, '0');
    const res = await rawRequest({ oprf_key_hash: other });
    expect(res.status).toBe(400);
    expect((await res.json()).error).toBe('OPRF_KEY_HASH_MISMATCH');
  });

  it('REST: no score is a 403 naming the cause, with nothing settled', async () => {
    const res = await rawRequest({});
    expect(res.status).toBe(403);
    expect((await res.json()).error).toBe('NO_HUMAN_PASSPORT_SCORE');
  });

  it('MCP: generate_proof human_passport refuses the unscored wallet', async () => {
    const transport = new StdioClientTransport({
      command: process.env.E2E_MCP_ENTRY ? process.execPath : 'npx',
      args: process.env.E2E_MCP_ENTRY ? [process.env.E2E_MCP_ENTRY] : ['--no-install', 'zkproofport-mcp'],
      env: {
        ...(process.env as Record<string, string>), PROOFPORT_URL: BASE_URL, ATTESTATION_KEY: ATTESTATION_KEY!,
        ...(PAYER_KEY ? { PAYMENT_PRIVATE_KEY: PAYER_KEY } : {}),
      },
      stderr: 'ignore',
    });
    const client = new Client({ name: 'e2e-human-passport', version: '1.0.0' });
    await client.connect(transport);
    try {
      const result = await client.callTool({
        name: 'generate_proof',
        // .env.test also configures a CDP wallet; name the key wallet, as the MCP
        // refuses to pick between two.
        arguments: { circuit: 'human_passport', scope: 'e2e:mcp', oprf_domain: E2E_OPRF_DOMAIN, min_score: 20, chain: 8453, ...(PAYER_KEY ? { pay_with: 'key' } : {}), ...(plan?.payOn ? { pay_on: plan.payOn } : {}) },
      }, undefined, { timeout: 120_000 });
      expect((result as { isError?: boolean }).isError).toBe(true);
      expect(JSON.stringify(result)).toMatch(/NO_HUMAN_PASSPORT_SCORE/);
    } finally {
      await client.close();
    }
  }, 150_000);

  it('guide: core\'s public input count and pinned verifier for the deployment chain', async () => {
    const res = await fetch(`${BASE_URL}/api/v1/guide/human_passport`);
    expect(res.status).toBe(200);
    const guide = await res.json();
    expect(guide.circuit_id).toBe('human_passport_score');
    expect(guide.constants.verification.public_input_count).toBe(oprfLayoutOf(ID).count);
    const chain = guide.constants.verification.chain_id as number;
    const pinned = (PINNED_VERIFIERS as Record<string, Record<number, { address: string }>>).human_passport_score[chain];
    expect(pinned, `core pins no human_passport_score verifier on ${chain}`).toBeDefined();
    expect(guide.constants.verification.verifier_address.toLowerCase()).toBe(pinned.address);
  });
});
