/**
 * The OPRF key-hash table exists twice -- the SDK's
 * (packages/sdk/src/oprf/keyHashes.ts) and the server's
 * (src/config/oprfKeyHashes.ts), because the server cannot import the SDK
 * package -- and both must equal the keys the networks actually answered
 * with (tests/fixtures/oprf-staging-answers.json, one real staging answer per
 * wallet proof type; tests/fixtures/oprf-vectors.json, the public test
 * network). The network table must route each circuit to the network whose
 * key is pinned for it.
 */
import { describe, it, expect } from 'vitest';
import { createRequire } from 'node:module';
import { finalizeOprf, oprfKeyHash } from '@zkproofport-app/core/oprf';
import * as sdk from '../packages/sdk/src/oprf/keyHashes.js';
import * as server from '../src/config/oprfKeyHashes.js';
import { getOprfNetwork } from '../packages/sdk/src/oprf/networks.js';

const req = createRequire(import.meta.url);
const STAGING = req('./fixtures/oprf-staging-answers.json').answers as Record<string, any>;
const V = req('./fixtures/oprf-vectors.json');

describe('SDK and server key-hash tables', () => {
  it('are equal, row for row, in every environment', () => {
    expect(server.OPRF_KEY_HASHES).toEqual(sdk.OPRF_KEY_HASHES);
    expect(server.PUBLIC_TEST_NETWORK_KEY_HASH).toBe(sdk.PUBLIC_TEST_NETWORK_KEY_HASH);
    expect([...server.OPRF_CIRCUIT_IDS]).toEqual([...sdk.OPRF_CIRCUIT_IDS]);
  });

  it.each([
    ['production', 'coinbase_attestation'], ['prod', 'coinbase_attestation'], ['staging', 'oidc_domain_attestation'],
    ['staging', 'nope'], [undefined, 'coinbase_attestation'], ['staging', undefined],
  ])('refuse (%j, %j) with the same message', (env, circuit) => {
    let a = '', b = '';
    try { sdk.getPinnedOprfKeyHash(env, circuit); } catch (e) { a = (e as Error).message; }
    try { server.getPinnedOprfKeyHash(env, circuit); } catch (e) { b = (e as Error).message; }
    expect(a).not.toBe('');
    expect(b).toBe(a);
  });

  it('the public test network hash is that network\'s recorded key', () => {
    expect(oprfKeyHash(V.network.publicKey)).toBe(sdk.PUBLIC_TEST_NETWORK_KEY_HASH);
  });

  it.each(Object.keys(STAGING))('%s: the staging row is the hash of the key its real staging answer came with, and that answer finalizes', c => {
    const a = STAGING[c];
    expect(oprfKeyHash(a.publicKey)).toBe(a.keyHash);
    expect(server.getPinnedOprfKeyHash('staging', c)).toBe(a.keyHash);
    expect(server.getPinnedOprfKeyHash('local', c)).toBe(a.keyHash);
    const out = finalizeOprf({
      address: a.address, domain: a.domain, scope: a.scope, beta: a.beta, publicKey: a.publicKey,
      blindedResponse: a.blindedResponse, dlogE: a.dlogE, dlogS: a.dlogS, expectedKeyHash: server.getPinnedOprfKeyHash('staging', c),
    });
    expect(out.nullifier).toBe(a.nullifier);
  });

  it('every staging circuit routed to the request-proof network has a staging answer for its proof type; dojang alone is on the test network', () => {
    for (const c of sdk.OPRF_CIRCUIT_IDS) {
      const n = getOprfNetwork('staging', c);
      if (n.auth.kind === 'request-proof') {
        expect(STAGING[c]?.proofType).toBe(n.auth.proofType);
      } else {
        expect(c).toBe('dojang_playground');
        expect(sdk.getPinnedOprfKeyHash('staging', c)).toBe(sdk.PUBLIC_TEST_NETWORK_KEY_HASH);
      }
    }
  });
});
