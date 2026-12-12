/**
 * The server's OPRF key-hash table (src/config/oprfKeyHashes.ts), and
 * OPRF_ENVIRONMENT.
 *
 *   rows        staging/local = each wallet proof type's key on the staging
 *               network, as its recorded answer carries it
 *               (oprf-staging-answers.json); dojang_playground = the public
 *               test network's key (oprf-vectors.json `network`, core's
 *               TACEO_TESTNET_OPRF_KEY_HASH); production has NO row
 *   errors      unknown env / production / unknown circuit / circuit without
 *               an OPRF nullifier each named, never another row
 *   env var     unset -> undefined (requests refused later), known names
 *               accepted, '' / 'prod' / 'Staging' / ' staging' refused at startup
 */
import { describe, expect, it } from 'vitest';
import { createRequire } from 'node:module';
import { ALL_CIRCUIT_IDS } from '../src/config/circuitIds.js';
import { TACEO_TESTNET_OPRF_KEY_HASH } from '@zkproofport-app/core';
import {
  OPRF_CIRCUIT_IDS,
  OPRF_ENVIRONMENTS,
  OPRF_KEY_HASHES,
  getPinnedOprfKeyHash,
  parseOprfEnvironment,
} from '../src/config/oprfKeyHashes.js';

const vectors = createRequire(import.meta.url)('./fixtures/oprf-vectors.json') as { network: { keyHash: string } };
const staging = createRequire(import.meta.url)('./fixtures/oprf-staging-answers.json') as { answers: Record<string, { keyHash: string }> };
const KNOWN = ALL_CIRCUIT_IDS as readonly string[];

describe('OPRF key-hash rows (the server\'s table)', () => {
  it('the testnet hash is the one the recorded network answer carries', () => {
    expect(TACEO_TESTNET_OPRF_KEY_HASH).toBe(vectors.network.keyHash);
  });

  it.each(['staging', 'local'] as const)('%s pins each wallet proof type\'s staging key, and the test network key for dojang_playground', (env) => {
    for (const id of OPRF_CIRCUIT_IDS) {
      const expected = id === 'dojang_playground' ? vectors.network.keyHash : staging.answers[id]?.keyHash;
      expect(expected).toMatch(/^0x[0-9a-f]{64}$/);
      expect(getPinnedOprfKeyHash(env, id)).toBe(expected);
    }
    expect(Object.keys(OPRF_KEY_HASHES[env]!).sort()).toEqual([...OPRF_CIRCUIT_IDS].sort());
  });

  it('no two wallet proof types share a staging key', () => {
    const hashes = OPRF_CIRCUIT_IDS.map(id => getPinnedOprfKeyHash('staging', id));
    expect(new Set(hashes).size).toBe(hashes.length);
  });

  it('every OPRF circuit id is a canonical id', () => {
    for (const id of OPRF_CIRCUIT_IDS) expect(KNOWN).toContain(id);
  });

  it('production has no row and is refused by name, never given the test key', () => {
    expect(OPRF_KEY_HASHES.production).toBeNull();
    for (const id of OPRF_CIRCUIT_IDS) {
      expect(() => getPinnedOprfKeyHash('production', id)).toThrow(
        "No OPRF key is registered for the 'production' environment, so no wallet credential proof can be verified there yet.",
      );
    }
  });

  it.each([undefined, null, '', 'prod', 'Staging', 'staging ', 'mainnet', 0])('refuses environment %j by name', (env) => {
    expect(() => getPinnedOprfKeyHash(env, 'coinbase_attestation')).toThrow(/Unknown OPRF environment .* Known: production, staging, local\./);
  });

  it.each(['coinbase_kyc', 'nonexistent', '', 'COINBASE_ATTESTATION', undefined, 7])('refuses unknown circuit %j by name', (id) => {
    expect(() => getPinnedOprfKeyHash('staging', id)).toThrow(/Unknown circuit/);
  });

  it('refuses a canonical circuit without an OPRF nullifier (OIDC)', () => {
    expect(() => getPinnedOprfKeyHash('staging', 'oidc_domain_attestation')).toThrow(/oidc_domain_attestation has no OPRF nullifier/);
  });

  it('every canonical id is either an OPRF circuit or refused as having none -- no third outcome', () => {
    for (const id of KNOWN) {
      if ((OPRF_CIRCUIT_IDS as readonly string[]).includes(id)) {
        expect(getPinnedOprfKeyHash('local', id)).toMatch(/^0x[0-9a-f]{64}$/);
      } else {
        expect(() => getPinnedOprfKeyHash('local', id)).toThrow(/has no OPRF nullifier/);
      }
    }
  });
});

describe('OPRF_ENVIRONMENT', () => {
  it('unset is undefined: the server starts and refuses wallet proofs later', () => {
    expect(parseOprfEnvironment(undefined)).toBeUndefined();
  });

  it.each([...OPRF_ENVIRONMENTS])('accepts %s', (env) => {
    expect(parseOprfEnvironment(env)).toBe(env);
  });

  it.each(['', ' ', 'prod', 'Staging', 'LOCAL', 'staging\n', 'testnet', 'production,staging'])('refuses %j at startup, naming the known values', (v) => {
    expect(() => parseOprfEnvironment(v)).toThrow(/OPRF_ENVIRONMENT must be one of: production, staging, local/);
  });
});
