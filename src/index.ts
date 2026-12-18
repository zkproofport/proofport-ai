import './tracing.js';
import express from 'express';
import { createLogger } from './logger.js';

const log = createLogger('Server');
import { createPublicKey } from 'node:crypto';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { createReceiptMiddleware } from '@paxiom/receipts/middleware';

const require = createRequire(import.meta.url);
const { version } = require('../package.json');
import swaggerUi from 'swagger-ui-express';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import type { Config } from './config/index.js';
import { getChainIdentities, loadConfig } from './config/index.js';
import { verifyCircuitsAtBoot } from './circuit/circuitsSource.js';
import { CIRCUITS_COMMIT } from './config/circuitsPin.js';
import { createMcpServer } from './mcp/server.js';
import { buildSwaggerSpec } from './swagger.js';
import { createRedisClient } from './redis/client.js';
import { RateLimiter } from './redis/rateLimiter.js';
import { ProofCache } from './redis/proofCache.js';
import { PROOF_CACHE_TTL } from './redis/constants.js';
import { CleanupWorker } from './redis/cleanupWorker.js';
import { getAgentCardHandler, getMcpDiscoveryHandler, getOasfAgentHandler, getSkillMdHandler, getAgentRegistrationHandler, getDidHandler, discoveryName } from './a2a/agentCard.js';
import type { TokenIdRef } from './a2a/agentCard.js';
import { DefaultRequestHandler } from '@a2a-js/sdk/server';
import { jsonRpcHandler, UserBuilder } from '@a2a-js/sdk/server/express';
import { buildAgentCard } from './a2a/agentCard.js';
import { RedisTaskStore } from './a2a/redisTaskStore.js';
import { createGuardedRequestHandler } from './a2a/taskStoreGuard.js';
import { ProofportExecutor } from './a2a/proofportExecutor.js';
import { validatePaymentConfig, getPaymentModeConfig } from './payment/freeTier.js';
import { validateSettlementConfig } from './payment/settlementAccount.js';
import { getTeeConfig, createTeeProvider, resolveTeeMode } from './tee/index.js';
import { ensureAgentRegistered, isIdentityRegistrationEnabled } from './identity/autoRegister.js';
import { createAgentAuthMiddleware } from './identity/agentAuth.js';
import { createProofRoutes } from './proof/proofRoutes.js';
import { easAttestationReader, statementSignerFromEnv } from './input/coinbaseStatement.js';
import { chainHumanPassportReader } from './input/humanPassport.js';
import { createActionApprovalRouter, approvalSecurityHeaders } from './approval/routes.js';
import { createOprfRequestProofRouter } from './oprf/requestProofRoute.js';
import { BbProver } from './prover/bbProver.js';
import type { LLMProvider } from './chat/llmProvider.js';
import { OpenAIProvider } from './chat/openaiClient.js';
import { GeminiProvider } from './chat/geminiClient.js';
import { MultiLLMProvider } from './chat/multiProvider.js';
import { syncDeployments } from './config/deployments.js';
import { startAcpSeller } from './virtuals/acpSeller.js';

export type IdentityState = { status: 'pending' | 'ready' | 'failed' | 'disabled' };

export async function initializeIdentity(config: Config, tokenIdRef: TokenIdRef, identityState: IdentityState,
  teeProvider?: Parameters<typeof ensureAgentRegistered>[1]): Promise<void> {
  if (identityState.status === 'disabled') return;
  try {
    const results = await ensureAgentRegistered(config, teeProvider);
    tokenIdRef.chains.clear();
    for (const [chainId, tokenId] of results) tokenIdRef.chains.set(chainId, tokenId);
    identityState.status = results.size > 0 ? 'ready' : 'disabled';
    log.info({ action: 'identity.ready', status: identityState.status, chains: [...results.keys()] }, 'Identity readiness updated');
  } catch {
    tokenIdRef.chains.clear();
    identityState.status = 'failed';
    log.warn({ action: 'server.identity.failed' }, 'ERC-8004 identity registration failed; readiness unavailable');
  }
}

function createApp(config: Config) {
  // Validate payment config at startup
  validatePaymentConfig(config);
  validateSettlementConfig(config);

  const tokenIdRef: TokenIdRef = { chains: new Map() };
  const identityState: IdentityState = {
    status: isIdentityRegistrationEnabled(config) && getChainIdentities(config).length > 0 ? 'pending' : 'disabled',
  };

  const app = express();

  // Build swagger spec with dynamic base URL
  const swaggerSpec = buildSwaggerSpec(config.a2aBaseUrl, discoveryName(config));

  // Redis setup
  const redis = createRedisClient(config.redisUrl);
  const rateLimiter = new RateLimiter(redis, {
    maxRequests: 10,
    windowSeconds: 60,
    keyPrefix: 'rl:prove',
  });
  const proofCache = new ProofCache(redis, { ttlSeconds: PROOF_CACHE_TTL });

  // A2A setup
  const taskStore = new RedisTaskStore(redis, 86400);

  // Cleanup worker setup
  const cleanupWorker = new CleanupWorker(redis);

  const paymentModeConfig = getPaymentModeConfig(config.paymentMode);

  // TEE setup
  const teeConfig = getTeeConfig();
  const resolvedMode = resolveTeeMode(teeConfig.mode);
  log.info({ action: 'server.tee.resolved', teeMode: teeConfig.mode, resolvedMode }, 'TEE mode resolved');
  const teeProvider = createTeeProvider({ ...teeConfig, mode: resolvedMode });

  // Static files (icon.png for 8004scan agent image)
  const __dirname = path.dirname(fileURLToPath(import.meta.url));
  // These routes own their small parser and capability auth, before the
  // general parser/optional agent middleware. Approval never authorizes payment.
  app.use('/api/v1/action-approvals', createActionApprovalRouter({ redis, origin: config.a2aBaseUrl,
    walletConnectProjectId: config.walletConnectProjectId, trustProxyHops: config.approvalTrustProxyHops,
    oprfEnvironment: config.oprfEnvironment }));
  // The OPRF request proof owns its small parser too (4 KiB). Free and rate
  // limited; refused in nitro mode (src/oprf/requestProofRoute.ts).
  app.use('/api/v1/oprf/request-proof', createOprfRequestProofRouter({
    config,
    redis,
    prover: new BbProver({ bbPath: config.bbPath, circuitsDir: config.circuitsDir }),
  }));
  app.use('/approval', approvalSecurityHeaders);
  app.get('/approve/:id', approvalSecurityHeaders, (_req, res) => {
    res.sendFile(path.join(__dirname, '..', 'public', 'approval', 'index.html'));
  });
  app.use(express.static(path.join(__dirname, '..', 'public')));

  app.use(express.json());

  // ERC-8128: Optional agent identity verification
  app.use(createAgentAuthMiddleware(config));

  // Swagger UI
  app.use('/docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));
  app.get('/openapi.json', (_req, res) => res.json(swaggerSpec));

  app.get('/health', (_req, res) => {
    res.json({
      status: 'healthy',
      version,
      service: 'proofport-ai',
      paymentMode: paymentModeConfig.mode,
      paymentRequired: paymentModeConfig.requiresPayment,
      // Which chains this instance will actually take payment on. Reported
      // because it is the setting most likely to be wrong and least likely to
      // be noticed: a service configured for Ethereum whose PAYMENT_NETWORKS
      // never reached it refuses Ethereum payments while looking healthy. An operator can
      // now read the answer here instead of inferring it from a 402.
      paymentNetworks: config.paymentNetworks,
      tee: {
        mode: resolvedMode,
        attestationEnabled: teeConfig.attestationEnabled,
      },
    });
  });

  app.get('/identity/status', (_req, res) => {
    const unavailable = identityState.status === 'pending' || identityState.status === 'failed';
    res.setHeader('Cache-Control', 'no-store');
    res.status(unavailable ? 503 : 200).json({
      status: identityState.status,
      registrations: [...tokenIdRef.chains].map(([chainId, agentId]) => ({ chainId, agentId: agentId.toString() })),
      ...(identityState.status === 'failed' && { error: 'Identity registration failed.' }),
    });
  });

  // CORS: public read-only endpoints allow any origin (discovery, health, MCP info)
  function publicCorsMiddleware(req: express.Request, res: express.Response, next: express.NextFunction) {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Accept');
    if (req.method === 'OPTIONS') {
      res.sendStatus(204);
      return;
    }
    next();
  }

  app.use('/.well-known', publicCorsMiddleware);
  app.use('/a2a', publicCorsMiddleware);
  app.use('/mcp', publicCorsMiddleware);

  app.get('/', (_req, res) => {
    res.json({
      name: discoveryName(config),
      description: 'ZK proof generation agent. ERC-8004 identity. x402 payments.',
      endpoints: {
        a2a: '/a2a',
        mcp: '/mcp',
        health: '/health',
        identityStatus: '/identity/status',
        discovery: {
          oasf: '/.well-known/agent.json',
          a2a: '/.well-known/agent-card.json',
          mcp: '/.well-known/mcp.json',
          did: '/.well-known/did.json',
          registration: '/.well-known/agent-registration.json',
        },
      },
    });
  });

  // Discovery endpoints (agent.json = OASF identity, agent-card.json = A2A v0.3)
  app.get('/.well-known/agent.json', getOasfAgentHandler(config, tokenIdRef));
  app.get('/.well-known/agent-card.json', getAgentCardHandler(config, tokenIdRef));
  app.get('/.well-known/oasf.json', getOasfAgentHandler(config, tokenIdRef));
  app.get('/.well-known/mcp.json', getMcpDiscoveryHandler(config));
  app.get('/.well-known/SKILL.md', getSkillMdHandler(config));
  app.get('/.well-known/agent-registration.json', getAgentRegistrationHandler(config, tokenIdRef));
  app.get('/.well-known/did.json', getDidHandler(config));

  const paxiomPrivateKey = config.paxiomPrivateKeyPem?.trim() || '';
  const paxiomKeyId = config.paxiomKeyId?.trim() || 'proofport-01';
  if (paxiomPrivateKey) {
    const jwk = createPublicKey(paxiomPrivateKey).export({ format: 'jwk' }) as {
      kty?: string;
      crv?: string;
      x?: string;
    };
    if (jwk.kty !== 'OKP' || jwk.crv !== 'Ed25519' || !jwk.x) {
      throw new Error('PAXIOM_PRIVATE_KEY_PEM must be an Ed25519 PKCS#8 private key');
    }
    const paxiomPublicKey = Buffer.from(jwk.x, 'base64url').toString('base64');
    app.get('/.well-known/x402-keys.json', (_req, res) => {
      res.json({
        version: 'x402-keys.v1',
        issuer: config.a2aBaseUrl,
        ...(config.paymentPayTo ? { payTo: config.paymentPayTo } : {}),
        keys: [
          {
            keyId: paxiomKeyId,
            algorithm: 'ed25519',
            publicKey: paxiomPublicKey,
          },
        ],
      });
    });
  }

  // LLM providers (created early — needed by both A2A text inference and chat endpoint)
  const llmProviders: LLMProvider[] = [];
  if (config.openaiApiKey) {
    llmProviders.push(new OpenAIProvider({ apiKey: config.openaiApiKey }));
  }
  if (config.geminiApiKey) {
    llmProviders.push(new GeminiProvider({ apiKey: config.geminiApiKey }));
  }
  const llmProvider = llmProviders.length > 0 ? new MultiLLMProvider(llmProviders) : undefined;

  // A2A SDK setup
  const executor = new ProofportExecutor({ taskStore, config, teeProvider, llmProvider });
  const agentCard = buildAgentCard(config);
  // The SDK gets the guarded store, and the transport the handler that reports
  // its failures: a task-store error must never reach the SDK's event loop,
  // where it becomes an unhandled rejection (src/a2a/taskStoreGuard.ts).
  const { handler: requestHandler } = createGuardedRequestHandler(
    taskStore,
    (guardedStore) => new DefaultRequestHandler(agentCard, guardedStore, executor),
  );

  // Single POST /a2a handles all A2A v0.3 JSON-RPC methods
  // Payment is handled inside skillHandler via request_payment flow (no HTTP-level x402 gate)
  app.use('/a2a', jsonRpcHandler({ requestHandler, userBuilder: UserBuilder.noAuthentication }));

  // REST API routes — payment is handled inside skillHandler via request_payment flow
  // The statement signer for coinbase_attestation v2 (revocation statement)
  // and oidc_domain_attestation (provider-key statement): one Cloud KMS key,
  // pinned by both circuits. startServer refuses to start without a usable
  // COINBASE_STATEMENT_KMS_KEY; an app built without one (a unit test of some
  // other route) answers every Coinbase or OIDC proof request with an error
  // rather than proving without a statement.
  const statement = process.env.COINBASE_STATEMENT_KMS_KEY
    ? {
        reader: easAttestationReader(config.easGraphqlEndpoint, config.baseRpcUrl, {
          rpcUrl: config.giwaRpcUrl,
          explorerUrl: config.giwaExplorerUrl,
        }),
        signer: statementSignerFromEnv(),
      }
    : undefined;
  // human_passport_score reads the wallet's issuance, on the chain the
  // request names, before payment (src/input/humanPassport.ts
  // HUMAN_PASSPORT_SOURCES; Base through BASE_RPC_URL). loadConfig requires
  // BASE_RPC_URL; an app built from a partial test config has none, and
  // answers a Human Passport request with an error rather than a proof.
  const humanPassport = config.baseRpcUrl
    ? { reader: chainHumanPassportReader(config.baseRpcUrl) }
    : undefined;
  if (paxiomPrivateKey) {
    const issuerName = discoveryName(config);
    app.use(
      '/api/v1',
      createReceiptMiddleware({
        privateKey: paxiomPrivateKey,
        baseUrl: config.a2aBaseUrl,
        issuer: {
          name: issuerName,
          uri: config.a2aBaseUrl,
          keyId: paxiomKeyId,
          ...(config.paymentPayTo ? { payTo: config.paymentPayTo } : {}),
        },
        serviceName: issuerName,
        paymentDefaults: config.paymentPayTo ? { payTo: config.paymentPayTo } : {},
        resolvePayment: ({ req, txHash }) => {
          if (txHash) return {};
          const directTx = typeof req?.headers?.['x-payment-tx'] === 'string'
            ? req.headers['x-payment-tx'].trim()
            : '';
          if (/^0x[0-9a-fA-F]{64}$/.test(directTx)) {
            return {
              settlement: {
                status: 'claimed_not_checked',
                transactionHash: directTx.toLowerCase(),
                checkedByVerifier: false,
              },
            };
          }
          return {};
        },
      }),
    );
  }
  app.use('/api/v1', createProofRoutes({ redis, config, teeProvider, statement, humanPassport }));

  // MCP StreamableHTTP endpoint (stateless mode)
  // Payment is handled inside skillHandler via request_payment flow (no HTTP-level x402 gate)
  // MCP StreamableHTTP requires Accept to include both application/json and text/event-stream.
  // Swagger UI and simple curl clients often send only one — fix it here so they don't get 406.
  // Must patch both Express headers AND raw HTTP headers (Node.js IncomingMessage.rawHeaders)
  // because the MCP SDK converts to Web Standard Request using raw headers.
  app.post('/mcp', (req, _res, next) => {
    const accept = req.headers['accept'] || '';
    if (!accept.includes('text/event-stream') || !accept.includes('application/json')) {
      const fixed = 'application/json, text/event-stream';
      req.headers['accept'] = fixed;
      // Patch rawHeaders array (used by @hono/node-server getRequestListener)
      const idx = req.rawHeaders.findIndex(h => h.toLowerCase() === 'accept');
      if (idx !== -1) {
        req.rawHeaders[idx + 1] = fixed;
      } else {
        req.rawHeaders.push('Accept', fixed);
      }
    }
    next();
  }, async (req, res) => {
    const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
    const server = createMcpServer({ rateLimiter, proofCache, redis, teeProvider }, config);
    await server.connect(transport);
    await transport.handleRequest(req, res, req.body);
  });

  app.get('/mcp', async (_req, res) => {
    res.json({
      name: 'proofport-ai',
      version: '2025-11-25',
      protocol: 'MCP StreamableHTTP',
      description: 'ZK proof generation MCP server (stateless mode — use POST for JSON-RPC)',
      tools: ['prove', 'get_supported_circuits', 'get_guide'],
    });
  });

  app.delete('/mcp', async (_req, res) => {
    res.status(405).json({ error: 'Session management not supported in stateless mode.' });
  });

  return { app, teeProvider, cleanupWorker, tokenIdRef, identityState };
}

async function startServer() {
  const config = loadConfig();
  const paymentModeConfig = getPaymentModeConfig(config.paymentMode);

  try {
    // The baked circuit artifacts: from the pinned circuits commit, intact,
    // and built by the same nargo/bb this image proves with. Nothing is
    // downloaded; any mismatch stops the server here.
    const circuitsStamp = await verifyCircuitsAtBoot({
      circuitsDir: config.circuitsDir,
      bbPath: config.bbPath,
      paymentMode: config.paymentMode,
    });
    if (circuitsStamp.worktree) {
      log.warn(
        { action: 'server.artifacts.worktree', ...circuitsStamp, pinned: CIRCUITS_COMMIT },
        'Circuit artifacts come from a local circuits working tree, not the pinned commit (local run only)',
      );
    }
    log.info({ action: 'server.artifacts.ready', ...circuitsStamp }, 'Circuit artifacts ready');

    // The statement key (coinbase_attestation v2 and oidc_domain_attestation)
    // must be reachable and be EC_SIGN_P256_SHA256 before this serves
    // anything: otherwise every Coinbase and OIDC request would fail.
    {
      const { createPublicKey, createHash } = await import('node:crypto');
      const pem = await statementSignerFromEnv().publicKeyPem();
      const jwk = createPublicKey(pem).export({ format: 'jwk' }) as { x: string; y: string };
      const xy = Buffer.concat([Buffer.from(jwk.x, 'base64url'), Buffer.from(jwk.y, 'base64url')]);
      log.info(
        { action: 'server.coinbase_statement.ready', keyVersion: process.env.COINBASE_STATEMENT_KMS_KEY, keyXYSha256: createHash('sha256').update(xy).digest('hex') },
        'Statement key ready (coinbase_attestation v2, oidc_domain_attestation)',
      );
    }

    // Sync verifier addresses from the pinned circuits commit's broadcast JSON
    try {
      const deploymentsUpdated = await syncDeployments(config.chainNetwork);
      log.info({ action: 'server.deployments.synced', updated: deploymentsUpdated }, 'Deployment addresses synced');
    } catch (err) {
      log.warn({ action: 'server.deployments.failed', err }, 'Deployment sync failed, using fallback addresses');
    }

    // Create TEE provider early (needed for both registration and app)
    const teeConfig = getTeeConfig();
    const resolvedTeeMode = resolveTeeMode(teeConfig.mode);
    const earlyTeeProvider = createTeeProvider({ ...teeConfig, mode: resolvedTeeMode });

    // Create app without tokenId (registration runs in background after server starts)
    const { app, teeProvider, cleanupWorker, tokenIdRef, identityState } = createApp(config);

    app.listen(config.port, () => {
      log.info({ action: 'server.started', port: config.port }, 'proofport-ai server listening');
      log.info({ action: 'server.mcp.ready', mcpEndpoint: `http://localhost:${config.port}/mcp` }, 'MCP endpoint ready');
      log.info({ action: 'server.config', nodeEnv: config.nodeEnv, paymentMode: paymentModeConfig.mode, paymentDescription: paymentModeConfig.description }, 'Server configuration');
      if (paymentModeConfig.requiresPayment) {
        log.info({ action: 'server.payment.network', network: paymentModeConfig.network }, 'Payment network');
      }

      cleanupWorker.start();
      log.info({ action: 'server.cleanup.started' }, 'CleanupWorker started');

      // Start Virtuals ACP Seller (non-blocking, optional)
      startAcpSeller(config).catch(err => {
        log.warn({ action: 'server.virtuals.failed', err }, 'Virtuals ACP Seller failed to start (non-fatal)');
      });

      void initializeIdentity(config, tokenIdRef, identityState, earlyTeeProvider);
    });
  } catch (error) {
    log.error({ action: 'server.start.failed', err: error }, 'Failed to start server');
    process.exit(1);
  }
}

// Export for testing
export { createApp, startServer };
export type { Config };

// Only start server when run directly (not imported by tests)
const isMainModule = process.argv[1]?.endsWith('index.js') || process.argv[1]?.endsWith('index.ts');
if (isMainModule) {
  startServer();
}
