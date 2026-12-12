/**
 * POST /api/v1/oprf/request-proof -- prove one OPRF request (`request-auth-v1`).
 *
 * The staging OPRF network authorizes a request only with a proof that the
 * blinded query belongs to the wallet that signed the request. The client SDK
 * never proves, so it asks this server, which is already the prover of the
 * credential proof the nullifier is for.
 *
 * Body (JSON, at most 4 KiB, exactly these fields):
 *   circuit       the wallet credential circuit the nullifier is for
 *   address       the wallet
 *   domainName, scopeName, deadline, signature
 *                 the EIP-712 OprfRequest the wallet signed, and its signature
 *   beta          the blinding factor, 0x + 64 hex
 *   blindedQuery  { x, y }, the point sent to the nodes
 * Answer: { version, proof, publicInputs } -- the 9,152-byte proof as 0x hex
 * and its 36 public inputs, already compared with what the nodes' request
 * verifier rebuilds.
 *
 * No payment. It is the first step of a paid proof, it proves nothing a
 * customer can use on its own (the nodes take it only for this blinded point
 * and deadline), and charging for it would mean two payments per proof or a
 * payment before the OPRF network has answered. What it costs is CPU, so it
 * is bounded instead: a per-client rate limit (Redis; refused when Redis
 * cannot answer, never unlimited) and a per-instance cap on proofs running at
 * once.
 *
 * Not in nitro mode. There the credential proof is generated in the enclave
 * from an encrypted payload, and this host never sees beta. Proving the
 * request here would hand the host beta together with the wallet and names,
 * enough to replay the request until its deadline and learn the wallet's
 * nullifier. Until the enclave proves the request itself, a nitro server
 * refuses by name.
 *
 * Logs carry the circuit, a masked address, timings and refusal codes; never
 * beta, the signature, the names, the blinded point or a client address.
 */
import express, { type NextFunction, type Request, type Response } from 'express';
import { createHash } from 'node:crypto';
import type { Config } from '../config/index.js';
import type { RedisClient } from '../redis/client.js';
import { RateLimiter } from '../redis/rateLimiter.js';
import { createLogger } from '../logger.js';
import {
  REQUEST_AUTH_VERSION,
  REQUEST_PROOF_REFUSAL_STATUS,
  RequestProofRefusal,
  checkRequestAuthOutput,
  readRequestProofBody,
} from './requestAuth.js';

const log = createLogger('OprfRequestProof');

export const REQUEST_PROOF_BODY_LIMIT_BYTES = 4096;
/** Per client address: proofs per window. One wallet proof needs one. */
export const REQUEST_PROOF_RATE = Object.freeze({ maxRequests: 10, windowSeconds: 60 });
/** Request proofs running at once on one instance; more are refused 503 with Retry-After. */
export const REQUEST_PROOF_MAX_CONCURRENT = 2;

/** 0x1234…abcd: enough to correlate log lines, not the address. */
export function maskAddress(address: string): string {
  return `${address.slice(0, 6)}…${address.slice(-4)}`;
}

export interface RequestProofProver {
  proveRequestAuth(noirInputs: Record<string, unknown>): Promise<{ proof: string; publicInputs: string }>;
}

export interface RequestProofRouteDeps {
  config: Pick<Config, 'oprfEnvironment' | 'teeMode' | 'approvalTrustProxyHops'>;
  redis: Pick<RedisClient, 'incr' | 'expire' | 'ttl'>;
  prover: RequestProofProver;
  /** Seconds since the epoch. */
  now?: () => number;
  maxConcurrent?: number;
  rate?: { maxRequests: number; windowSeconds: number };
}

export function createOprfRequestProofRouter(deps: RequestProofRouteDeps) {
  // An isolated sub-app: its body limit, error answers and proxy trust do not
  // touch the other routes. Proxy trust is the deployment's ingress setting
  // (APPROVAL_TRUST_PROXY_HOPS), never an arbitrary forwarded header.
  const app = express();
  const hops = deps.config.approvalTrustProxyHops ?? false;
  app.set('trust proxy', hops);
  const now = deps.now ?? (() => Math.floor(Date.now() / 1000));
  const maxConcurrent = deps.maxConcurrent ?? REQUEST_PROOF_MAX_CONCURRENT;
  const limiter = new RateLimiter(deps.redis as RedisClient, { ...(deps.rate ?? REQUEST_PROOF_RATE), keyPrefix: 'rl:oprf-request-proof' });
  let running = 0;

  app.use(express.json({ limit: REQUEST_PROOF_BODY_LIMIT_BYTES, inflate: false, strict: true }));

  app.post('/', (req: Request, res: Response, next: NextFunction) => {
    void (async () => {
      const started = Date.now();
      if (deps.config.teeMode === 'nitro') {
        log.warn({ action: 'oprf.request_proof.refused', code: 'REQUEST_PROOF_UNAVAILABLE' }, 'OPRF request proof refused in nitro mode');
        res.status(503).json({
          error: 'REQUEST_PROOF_UNAVAILABLE',
          message: 'This server proves inside an enclave and does not prove OPRF requests on its host: the host would learn the blinding factor.',
        });
        return;
      }

      if (!req.ip) {
        res.status(503).json({ error: 'RATE_LIMIT_UNAVAILABLE', message: 'The client address is unavailable, so the request cannot be rate limited.' });
        return;
      }
      let allowed;
      try {
        allowed = await limiter.check(createHash('sha256').update(req.ip).digest('hex'));
      } catch (err) {
        log.error({ action: 'oprf.request_proof.rate_limit_failed', err }, 'Rate limit store failed; refusing');
        res.status(503).json({ error: 'RATE_LIMIT_UNAVAILABLE', message: 'The rate limit store is unavailable; try again shortly.' });
        return;
      }
      if (!allowed.allowed) {
        res.setHeader('Retry-After', String(allowed.retryAfter ?? 60));
        res.status(429).json({ error: 'RATE_LIMITED', message: `At most ${allowed.limit} OPRF request proofs per client per ${(deps.rate ?? REQUEST_PROOF_RATE).windowSeconds} s.` });
        return;
      }

      let request;
      try {
        request = readRequestProofBody(deps.config.oprfEnvironment, req.body, now());
      } catch (err) {
        if (err instanceof RequestProofRefusal) {
          log.info({ action: 'oprf.request_proof.refused', code: err.code, field: err.field }, 'OPRF request proof refused');
          res.status(REQUEST_PROOF_REFUSAL_STATUS[err.code]).json({
            error: err.code, message: err.message, ...(err.field !== undefined && { field: err.field }),
          });
          return;
        }
        throw err;
      }

      if (running >= maxConcurrent) {
        res.setHeader('Retry-After', '5');
        res.status(503).json({ error: 'PROVER_BUSY', message: 'Too many OPRF request proofs are running; try again in a few seconds.' });
        return;
      }
      running++;
      try {
        log.info({ action: 'oprf.request_proof.start', circuit: request.circuitId, address: maskAddress(request.address) }, 'Proving OPRF request');
        const result = await deps.prover.proveRequestAuth(request.noirInputs);
        const publicInputs = checkRequestAuthOutput(result.proof.toLowerCase(), result.publicInputs, request.expectedPublicInputs);
        log.info({
          action: 'oprf.request_proof.complete', circuit: request.circuitId, address: maskAddress(request.address), ms: Date.now() - started,
        }, 'OPRF request proved');
        res.json({ version: REQUEST_AUTH_VERSION, proof: result.proof.toLowerCase(), publicInputs });
      } finally {
        running--;
      }
    })().catch(next);
  });

  app.use((error: unknown, _req: Request, res: Response, _next: NextFunction) => {
    const parsed = error as { type?: string; status?: number };
    if (parsed?.type === 'entity.too.large') {
      res.status(413).json({ error: 'REQUEST_TOO_LARGE', message: `The body exceeds ${REQUEST_PROOF_BODY_LIMIT_BYTES} bytes.` });
      return;
    }
    if (parsed?.status === 400 || parsed?.status === 415) {
      res.status(parsed.status).json({ error: 'INVALID_REQUEST', message: 'The body must be an uncompressed JSON object.' });
      return;
    }
    log.error({ action: 'oprf.request_proof.failed', err: error }, 'OPRF request proof failed');
    res.status(500).json({ error: 'REQUEST_PROOF_FAILED', message: 'The OPRF request could not be proved.' });
  });

  return app;
}
