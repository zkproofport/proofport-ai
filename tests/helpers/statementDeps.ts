/**
 * A statement dependency (reader + signer) for route tests that prove a v2
 * attestation circuit but are about something else (OPRF values, action
 * binding): the reader answers an unrevoked record of the circuit's schema
 * and attester for whichever wallet asks; the signer is a throwaway P-256 key.
 */
import { vi } from 'vitest';
import { p256 } from '@noble/curves/p256';
import { createPublicKey } from 'node:crypto';
import { statementSpec, type AttestationReader, type StatementSigner } from '../../src/input/coinbaseStatement.js';

export function testStatementDeps(): { reader: AttestationReader; signer: StatementSigner } {
  const priv = p256.utils.randomPrivateKey();
  const pub = p256.getPublicKey(priv, false);
  const pem = createPublicKey({
    key: { kty: 'EC', crv: 'P-256', x: Buffer.from(pub.slice(1, 33)).toString('base64url'), y: Buffer.from(pub.slice(33)).toString('base64url') },
    format: 'jwk',
  }).export({ format: 'pem', type: 'spki' }).toString();
  const wallets = new Map<string, string>();
  return {
    reader: {
      latestUid: vi.fn(async (_circuit: string, wallet: string) => {
        const uid = '0x' + '5a'.repeat(32);
        wallets.set(uid, wallet);
        return uid;
      }),
      onChain: vi.fn(async (uid: string, circuitId) => {
        const spec = statementSpec(circuitId);
        return {
          uid, schema: spec.schema, recipient: wallets.get(uid)!, attester: spec.attester,
          revocationTime: 0n, expirationTime: 0n, data: '0x',
        };
      }),
    },
    signer: {
      signDigest: vi.fn(async (d: Uint8Array) => p256.sign(d, priv).toDERRawBytes()),
      publicKeyPem: async () => pem,
    },
  };
}
