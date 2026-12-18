import { createRequire } from 'node:module';
import { parseOprfEnvironment } from './oprfKeyHashes.js';
import { type ChainNetwork, assertPaymentModeMatchesNetwork, parseChainNetwork } from './chainNetwork.js';

const serverVersion: string = createRequire(import.meta.url)('../../package.json').version;

function getRequiredEnv(key: string): string {
  const value = process.env[key];
  if (!value) {
    throw new Error(`${key} environment variable is required`);
  }
  return value;
}

function validatePaymentMode(value: string): 'disabled' | 'testnet' | 'mainnet' {
  const valid = ['disabled', 'testnet', 'mainnet'] as const;
  if (!valid.includes(value as any)) {
    throw new Error(`PAYMENT_MODE must be one of: ${valid.join(', ')} (got: ${value})`);
  }
  return value as 'disabled' | 'testnet' | 'mainnet';
}

function validateTeeMode(value: string): 'disabled' | 'local' | 'nitro' {
  const valid = ['disabled', 'local', 'nitro'] as const;
  if (!valid.includes(value as any)) {
    throw new Error(`TEE_MODE must be one of: ${valid.join(', ')} (got: ${value})`);
  }
  return value as 'disabled' | 'local' | 'nitro';
}

/** Disabled until the operator specifies the verified ingress proxy count. */
export function parseApprovalTrustProxyHops(value: string | undefined): number | false {
  if (value === undefined) return false;
  if (!/^(?:[1-9]|1[0-6])$/.test(value)) throw new Error('APPROVAL_TRUST_PROXY_HOPS must be an integer from 1 to 16, or unset to disable proxy trust.');
  return Number(value);
}

export function loadConfig() {
  const paymentMode = validatePaymentMode(getRequiredEnv('PAYMENT_MODE'));
  const chainNetwork = parseChainNetwork(process.env.CHAIN_NETWORK);
  assertPaymentModeMatchesNetwork(paymentMode, chainNetwork);

  const config = {
    port: parseInt(process.env.PORT || '4002', 10),
    nodeEnv: process.env.NODE_ENV || 'development',
    proverUrl: process.env.PROVER_URL || '',
    bbPath: process.env.BB_PATH || 'bb',
    // nargoPath removed — witness generation now uses @noir-lang/noir_js instead of nargo CLI
    circuitsDir: process.env.CIRCUITS_DIR || '/app/circuits',
    // Which circuits commit is not configuration: src/config/circuitsPin.ts.
    redisUrl: getRequiredEnv('REDIS_URL'),
    baseRpcUrl: getRequiredEnv('BASE_RPC_URL'),
    easGraphqlEndpoint: getRequiredEnv('EAS_GRAPHQL_ENDPOINT'),
    chainRpcUrl: getRequiredEnv('CHAIN_RPC_URL'),
    /** testnet | mainnet, from CHAIN_NETWORK. Never inferred from an RPC URL. */
    chainNetwork,
    proverPrivateKey: getRequiredEnv('PROVER_PRIVATE_KEY'),
    paymentMode,
    a2aBaseUrl: getRequiredEnv('A2A_BASE_URL'),
    walletConnectProjectId: process.env.WALLETCONNECT_PROJECT_ID?.trim() || undefined,
    approvalTrustProxyHops: parseApprovalTrustProxyHops(process.env.APPROVAL_TRUST_PROXY_HOPS),
    websiteUrl: process.env.WEBSITE_URL || 'https://zkproofport.com',
    agentVersion: process.env.AGENT_VERSION || serverVersion,

    // Payment (required when paymentMode !== 'disabled')
    paymentPayTo: process.env.PAYMENT_PAY_TO || '',
    /**
     * Chains this deployment takes payment on, comma separated.
     *
     * A LIST because x402 sends payment options as a list and Circle's
     * Discovery API reads it to say which networks a service accepts -- one
     * chain per deployment cannot express "Base or Ethereum, your choice".
     *
     * Required, with no default. It briefly had `|| 'base-sepolia'` on the
     * reasoning that an existing deployment should behave identically until
     * the variable is set -- which is precisely the shape this project
     * forbids: a deployment meant to take payment on Ethereum, whose variable was
     * misspelled or never plumbed through, would quote prices in Base Sepolia
     * USDC and publish a Base asset address, and every one of those steps
     * would succeed while describing a chain nobody chose. Both deploy
     * workflows set it per environment, next to the other chain-dependent
     * values.
     *
     * An unknown name is likewise an error naming the available ones, never a
     * silent drop: a typo would otherwise remove a chain from the offer with
     * nothing said, and the service would look like it simply does not take
     * payment there.
     */
    paymentNetworks: getRequiredEnv('PAYMENT_NETWORKS'),
    paymentProofPrice: process.env.PAYMENT_PROOF_PRICE || '$0.10',
    /**
     * Kept on the config object for the tests that construct one, but the
     * value that decides anything now lives in `src/payment/networks.ts`,
     * where each facilitator-settled chain names its facilitator and
     * `X402_FACILITATOR_URL` overrides it. Nothing in src/ reads this field
     * any more -- the 402 body and the agent guide report settlement per
     * chain, because a single facilitator URL is wrong for every chain no
     * public facilitator serves.
     */
    x402FacilitatorUrl: process.env.X402_FACILITATOR_URL || 'https://x402.dexter.cash',

    /**
     * Which OPRF network and pinned key hash wallet credential proofs use
     * (src/config/oprfKeyHashes.ts): production | staging | local. Unset: the
     * server runs, and every wallet credential prove request is refused before
     * payment naming this variable. An unknown value stops startup.
     */
    oprfEnvironment: parseOprfEnvironment(process.env.OPRF_ENVIRONMENT),

    // TEE (optional)
    teeMode: validateTeeMode(process.env.TEE_MODE || 'disabled'),
    enclaveCid: process.env.ENCLAVE_CID ? parseInt(process.env.ENCLAVE_CID, 10) : undefined,
    enclavePort: process.env.ENCLAVE_PORT ? parseInt(process.env.ENCLAVE_PORT, 10) : 5000,
    teeAttestationEnabled: process.env.TEE_ATTESTATION === 'true',

    // ERC-8004 Identity (optional - only needed for on-chain registration)
    erc8004IdentityAddress: process.env.ERC8004_IDENTITY_ADDRESS || '',
    erc8004ReputationAddress: process.env.ERC8004_REPUTATION_ADDRESS || '',
    erc8004ValidationAddress: process.env.ERC8004_VALIDATION_ADDRESS || '',
    agentTokenId: process.env.AGENT_TOKEN_ID || '',

    // Ethereum mainnet (required for production — dual-chain agent identity)
    ethereumRpcUrl: process.env.ETHEREUM_RPC_URL || '',
    agentTokenIdEthereum: process.env.AGENT_TOKEN_ID_ETHEREUM || '',

    // GIWA Sepolia, where giwa_attestation's attester and verifier live.
    // Opt-in: with neither set, every other circuit behaves as before and a
    // GIWA request is refused with a message naming these two rather than
    // reaching Coinbase's EAS and reporting the wallet as unattested.
    giwaRpcUrl: process.env.GIWA_RPC_URL || '',
    giwaExplorerUrl: process.env.GIWA_EXPLORER_URL || '',

    // Chat / LLM (optional)
    openaiApiKey: process.env.OPENAI_API_KEY || '',
    geminiApiKey: process.env.GEMINI_API_KEY || '',

    // Tracing (optional)
    phoenixCollectorEndpoint: process.env.PHOENIX_COLLECTOR_ENDPOINT || '',

    // Virtuals Protocol ACP (optional)
    virtualsEnabled: process.env.VIRTUALS_ENABLED === 'true',
    virtualsWalletPk: process.env.VIRTUALS_WALLET_PK || '',
    virtualsEntityId: process.env.VIRTUALS_ENTITY_ID ? parseInt(process.env.VIRTUALS_ENTITY_ID, 10) : 0,
    virtualsAgentWallet: process.env.VIRTUALS_AGENT_WALLET || '',

    // Optional Ed25519 HTTP delivery receipts (Payment-Receipt / X-Paxiom-Receipt)
    ...(process.env.PAXIOM_PRIVATE_KEY_PEM?.trim()
      ? { paxiomPrivateKeyPem: process.env.PAXIOM_PRIVATE_KEY_PEM.replace(/\\n/g, '\n').trim() }
      : ({} as { paxiomPrivateKeyPem?: string })),
    ...(process.env.PAXIOM_KEY_ID?.trim()
      ? { paxiomKeyId: process.env.PAXIOM_KEY_ID.trim() }
      : ({} as { paxiomKeyId?: string })),
  };
  return config;
}

export type Config = ReturnType<typeof loadConfig>;

/** Chain registration config for ERC-8004 dual identity */
export interface ChainIdentity {
  chainId: number;
  chainName: string;
  agentName: string;
  rpcUrl: string;
  identityAddress: string;
  cachedTokenId: string;
}

/** Chain ids each network uses. Keyed by CHAIN_NETWORK; an unknown key throws. */
const NETWORK_CHAINS: Record<ChainNetwork, { primaryChainId: number; paymentChainId: number }> = {
  testnet: { primaryChainId: 11155111, paymentChainId: 84532 },
  mainnet: { primaryChainId: 1, paymentChainId: 8453 },
};

function networkChains(config: Config) {
  const network = config.chainNetwork;
  if (!Object.hasOwn(NETWORK_CHAINS, network)) {
    throw new Error(`Unknown chainNetwork ${JSON.stringify(network)}. Known: ${Object.keys(NETWORK_CHAINS).join(', ')}.`);
  }
  return NETWORK_CHAINS[network];
}

/** Whether the deployment serves testnets (Ethereum Sepolia + Base Sepolia). */
export function isTestnet(config: Config): boolean {
  networkChains(config);
  return config.chainNetwork === 'testnet';
}

/**
 * Primary chain ID for verification and agent identity.
 * Production: Ethereum mainnet (1). Testnet: Ethereum Sepolia (11155111).
 */
export function getChainId(config: Config): number {
  return networkChains(config).primaryChainId;
}

/**
 * Payment chain ID (x402/USDC).
 * Production: Base mainnet (8453). Testnet: Base Sepolia (84532).
 */
export function getPaymentChainId(config: Config): number {
  return networkChains(config).paymentChainId;
}

export function isProductionChain(config: Config): boolean {
  return !isTestnet(config);
}

/**
 * Build chain identity configs for ERC-8004 registration.
 * Production: Ethereum mainnet (primary) + Base mainnet (both always registered).
 * Testnet: Base Sepolia only.
 */
export function getChainIdentities(config: Config): ChainIdentity[] {
  const identityAddress = config.erc8004IdentityAddress;
  if (!identityAddress) return [];

  if (isTestnet(config)) {
    return [
      {
        chainId: 11155111,
        chainName: 'Ethereum Sepolia',
        agentName: 'proveragent.sepolia',
        rpcUrl: config.ethereumRpcUrl,
        identityAddress,
        cachedTokenId: config.agentTokenIdEthereum,
      },
      {
        chainId: 84532,
        chainName: 'Base Sepolia',
        agentName: 'proveragent.base.sepolia',
        rpcUrl: config.chainRpcUrl,
        identityAddress,
        cachedTokenId: config.agentTokenId,
      },
    ];
  }

  // Production: both Ethereum mainnet and Base mainnet
  return [
    {
      chainId: 1,
      chainName: 'Ethereum Mainnet',
      agentName: 'proveragent.eth',
      rpcUrl: config.ethereumRpcUrl,
      identityAddress,
      cachedTokenId: config.agentTokenIdEthereum,
    },
    {
      chainId: 8453,
      chainName: 'Base Mainnet',
      agentName: 'proveragent.base.eth',
      rpcUrl: config.chainRpcUrl,
      identityAddress,
      cachedTokenId: config.agentTokenId,
    },
  ];
}
