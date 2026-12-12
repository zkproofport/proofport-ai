import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import {
  generateProof,
  requestChallenge,
  walletFor,
  walletFromEnv,
  prepareInputs,
  prepareHumanPassportInputs,
  prepareOidcPayload,
  submitProof,
  verifyProof,
  computeSignalHash,
  resolveRequestId,
  prepareOprf,
  assertOprfName,
  hashTypedAction,
  CIRCUIT_IDS,
  CIRCUITS,
  AUTHORIZED_SIGNERS,
  CIRCUIT_NAME_MAP,
  circuitBindsAction,
  ActionApprovalRequiredError,
  getActionApprovalStatus,
  resolveActionApproval,
  type CircuitName,
  type ProofportSigner,
  type ClientConfig,
} from '@zkproofport-ai/sdk';
import { ApprovalStore } from './approvalStore.js';

/**
 * The circuit names every tool accepts, read from the map the SDK owns.
 *
 * Typed out four times until 2026-09-12, and two of the four had fallen behind:
 * `generate_proof`, `request_challenge` and `submit_proof` did not list a
 * circuit `prepare_inputs` accepted, so it could be prepared and then not
 * proved. A new circuit now reaches every tool by being added to
 * `CIRCUIT_NAME_MAP`.
 */
const CIRCUIT_NAMES = Object.keys(CIRCUIT_NAME_MAP) as [CircuitName, ...CircuitName[]];
const circuitParam = () => z.enum(CIRCUIT_NAMES).describe('Which circuit to use');

/**
 * The relying party's request id. Without an action the wallet signs
 * signal_hash = keccak256(scope ++ circuitId ++ requestId) -- no wallet address --
 * so the verifier can recompute it and refuse a proof made for another request.
 */
const requestIdParam = () => z
  .string()
  .optional()
  .describe(
    'The id of the request this proof answers, when the party that will verify it issued one ' +
    '(ASCII letters, digits and "-", at most 128 characters). Without an action the wallet signs ' +
    'signal_hash = keccak256(scope ++ circuitId ++ request_id), which contains no wallet address, so the verifier ' +
    'can recompute it. Omit it and a fresh UUID is minted; it is returned as request_id / requestId -- hand it, ' +
    'with the scope, to whoever verifies the proof. Not used by oidc_domain.',
  );

/**
 * The OPRF domain: which service the proof is for. The nullifier is one per
 * wallet per (domain, scope), so each service gets its own namespace.
 */
const oprfDomainParam = () => z
  .string()
  .optional()
  .describe(
    'Required for every wallet circuit (coinbase_kyc, coinbase_country, giwa_attestation, human_passport): ' +
    'the name of the service the proof is for, usually its host (e.g. "app.example.com"). The nullifier is one per ' +
    'wallet per (oprf_domain, scope), so two services cannot link one wallet\'s proofs. 1 to 256 UTF-8 bytes, no ' +
    'control or format characters, used exactly as given. Required here: this server never fills it in. Ask the user or the verifying service. ' +
    'Hand it, with the scope, to whoever verifies the proof. Not used by oidc_domain.',
  );

/**
 * The scope and OPRF domain a tool call must carry. Checked in the handler as
 * well as the schema, so a caller that bypasses the schema still gets an
 * error naming the argument. MCP runs on a server: oprf_domain is never
 * filled in (the SDK's browser-hostname fill does not apply here).
 */
function missingNameArgument(params: { scope?: unknown; oprf_domain?: unknown }, isOidc: boolean): string | null {
  if (params.scope === undefined || params.scope === null) return 'scope is required: name what the proof is for within the service. There is no default.';
  if (!isOidc && (params.oprf_domain === undefined || params.oprf_domain === null)) {
    return 'oprf_domain is required for wallet circuits: name the service the proof is for (usually its host). It is never filled in.';
  }
  return null;
}

function errorResult(message: string) {
  return {
    content: [{ type: 'text' as const, text: JSON.stringify({ error: message }) }],
    isError: true as const,
  };
}

function jsonResult(data: unknown) {
  return {
    content: [{ type: 'text' as const, text: JSON.stringify(data, null, 2) }],
  };
}

// Provider diagnostics and arbitrary extension fields are never model-facing
// when a response was produced with a privately stored human signature.
const publicProofSchema = z.object({
  requestId: z.string().optional(), scope: z.string().optional(),
  // A wallet proof is verified against its OPRF domain and environment; an
  // action-bound result without them cannot be checked by verify_proof.
  oprfDomain: z.string().optional(), oprfEnvironment: z.string().optional(),
  circuit: z.string().optional(), proofType: z.string().optional(),
  proof: z.string(), publicInputs: z.string().optional(), proofWithInputs: z.string().optional(),
  attestation: z.object({
    document: z.string(), proof_hash: z.string(),
    verification: z.object({
      rootCaValid: z.boolean(), chainValid: z.boolean(), signatureValid: z.boolean(),
      pcrs: z.record(z.string().regex(/^\d+$/), z.string()),
    }),
  }).nullable().optional(),
  timing: z.object({ totalMs: z.number(), inputBuildMs: z.number().optional(),
    paymentVerifyMs: z.number().optional(), proveMs: z.number().optional() }).optional(),
  verification: z.object({ chainId: z.number(), verifierAddress: z.string(), rpcUrl: z.string() }).nullable().optional(),
});

export function registerTools(
  server: McpServer,
  config: ClientConfig,
  signer: ProofportSigner,
): void {
  const approvals = new ApprovalStore();
  const approvalIdParam = () => z.string().optional().describe('Resume the SAME original action request using the approval_id returned with awaiting_approval. Keep all original parameters unchanged.');
  function originalRequest(params: Record<string, unknown>): Record<string, unknown> {
    const { approval_id: _approvalId, ...request } = params;
    return request;
  }
  async function operationError(error: unknown, operation: string, params: Record<string, unknown>) {
    if (error instanceof ActionApprovalRequiredError) {
      const id = await approvals.save(config, error.approval, operation, originalRequest(params));
      return jsonResult({
        status: 'awaiting_approval', approval_id: id,
        approval_url: error.approval.approvalUrl, expires_at: error.approval.expiresAt,
        next_step: 'Give this approval URL to the human. Query get_action_approval; once approved, repeat this tool with the SAME parameters plus approval_id. Do not sign or submit the approval on the human\'s behalf.',
      });
    }
    if (params.action) {
      const safeErrors: Record<string, string> = {
        ACTION_APPROVAL_REJECTED: 'The person rejected this action request.',
        ACTION_APPROVAL_EXPIRED: 'This action approval expired. A new human approval is required.',
        ACTION_APPROVAL_CONSUMED: 'This approval was already used. Check the existing proof request before retrying.',
        ACTION_APPROVAL_INVALID: 'This approval does not match the original action request.',
        ACTION_APPROVAL_UNAVAILABLE: 'Approval status is unavailable. Check its status before retrying.',
      };
      const code = (error as { code?: unknown })?.code;
      return errorResult(typeof code === 'string' && Object.hasOwn(safeErrors, code) ? safeErrors[code]
        : 'Action proof could not continue. The original request must match; check approval status before retrying.');
    }
    return errorResult(error instanceof Error ? error.message : String(error));
  }

  server.tool('get_action_approval', 'Read the status of a human wallet approval created by this MCP client. This operation never starts a proof or payment.', {
    approval_id: z.string().describe('The approval_id returned by generate_proof or prepare_inputs'),
  }, async ({ approval_id }) => {
    try {
      const approval = await approvals.get(config, approval_id);
      const status = await getActionApprovalStatus(config, approval);
      return jsonResult({ approval_id, status: status.status, expires_at: status.expiresAt });
    } catch (error) { return errorResult(error instanceof Error ? error.message : String(error)); }
  });
/**
 * Whether any payment wallet is configured at all.
 *
 * Checked before building one so a service running with payment disabled
 * needs no wallet and no flag: the flow only asks for a payer when the 402
 * says `requiresPayment`. Without this check, every free-tier call against a
 * machine with no credentials would fail before reaching the service.
 */
function hasAnyPaymentWalletConfigured(): boolean {
  return !!(process.env.PAYMENT_PRIVATE_KEY || process.env.CDP_API_KEY_ID);
}

  // ─── generate_proof ─────────────────────────────────────────────────
  server.tool(
    'generate_proof',
    `All-in-one ZK proof generation. Handles: prepare inputs, request challenge, and submit proof in a single call. Use this when you want the simplest path to a proof. For fine-grained control over each step, use prepare_inputs, request_challenge, and submit_proof individually.

CIRCUITS:
  - "coinbase_kyc": Proves the user passed Coinbase KYC verification, optionally binding the wallet's signature to ONE EIP-712 action (as giwa_attestation). Without action it signs the request signal hash.
  - "coinbase_country": Proves the user's country of residence is (or is not) in a given list, optionally binding the wallet's signature to ONE EIP-712 action (as coinbase_kyc). Requires country_list and is_included.
  - "oidc_domain": Proves the user authenticated via OIDC and their email belongs to a specific domain. Requires jwt and scope.
  - "human_passport": Proves the wallet holds an unexpired Human Passport score at or above min_score, without revealing the wallet or the exact score; optionally binds ONE EIP-712 action (as coinbase_kyc). Requires min_score and chain (the chain id the person recorded the score on).
  - "giwa_attestation": GIWA attestation, optionally binding the wallet's signature to ONE EIP-712 action. Without action it signs the request signal hash. With one, the proof carries that action's hash, so a contract can check WHICH instruction was authorised -- not merely that somebody eligible signed something. Uses a GIWA-attested wallet; verified on GIWA Sepolia (chain 91342).

WITH ACTION: Returns awaiting_approval with an approval URL for the HUMAN to review and sign in their wallet. Keep the request parameters unchanged, query get_action_approval, then repeat with approval_id when approved. ATTESTATION_KEY cannot authorize an action on the human's behalf. Ordinary proofs without action retain automatic signing.

SIGNAL HASH: without an action the wallet signs signal_hash = keccak256(scope ++ circuitId ++ request_id). It contains no wallet address. Pass request_id when the verifier issued one; otherwise a fresh one is minted and returned as requestId.

NULLIFIER: wallet circuits require oprf_domain (the service the proof is for). The nullifier is one per wallet per (oprf_domain, scope), computed with the OPRF network before the wallet signs; a service whose environment has no OPRF network refuses before anything is signed or paid.

RETURNS: awaiting_approval or the full ProofResult with proof bytes, public inputs, timing information, and the requestId, scope and oprfDomain the proof answers. Use verify_proof separately to verify on-chain.`,
    {
      circuit: circuitParam(),
      approval_id: approvalIdParam(),
      request_id: requestIdParam(),
      oprf_domain: oprfDomainParam(),
      scope: z
        .string()
        .describe('Required: what the proof is for within the service, e.g. "myapp:membership". There is no default. Wallet circuits: 1 to 256 UTF-8 bytes, no control or format characters; the nullifier is one per wallet per (oprf_domain, scope). For oidc_domain, the domain scope string.'),
      action: z
        .object({
          domain: z.object({
            name: z.string(),
            version: z.string(),
            chainId: z.number(),
            verifyingContract: z.string(),
          }),
          types: z.record(z.array(z.object({ name: z.string(), type: z.string() }))),
          primaryType: z.string(),
          message: z.record(z.unknown()),
        })
        .optional()
        .describe(
          'The EIP-712 action to authorise. Optional for coinbase_kyc, coinbase_country, giwa_attestation and human_passport; rejected for other circuits. ' +
          'Any structure is provable: the circuit hashes it without reading it, so a deposit, a grant of authority ' +
          'or an agreement in prose all work. The wallet signs exactly these fields, and the proof carries their hash.',
        ),
      country_list: z
        .array(z.string())
        .optional()
        .describe('ISO 3166-1 alpha-2 country codes. Required for coinbase_country circuit.'),
      is_included: z
        .boolean()
        .optional()
        .describe('true = prove country IS in list, false = prove NOT in list. Required for coinbase_country circuit.'),
      min_score: z
        .number()
        .optional()
        .describe('Required for human_passport: the Human Passport score threshold in points (e.g. 20; above 0, at most four decimals). The server finds the wallet\'s score on the chain named by `chain` and refuses, before payment, a wallet with none or below it.'),
      chain: z
        .number()
        .optional()
        .describe('Required for human_passport: the chain id the Human Passport score is recorded on -- 8453 Base, 10 OP Mainnet, 42161 Arbitrum One, 59144 Linea, 534352 Scroll, 324 zkSync Era. Ask the user; there is no default.'),
      jwt: z
        .string()
        .optional()
        .describe('OIDC JWT token (id_token) for oidc_domain circuit'),
      provider: z
        .enum(['google', 'microsoft'])
        .optional()
        .describe('OIDC provider. "google" (default) for Google Workspace, "microsoft" for Microsoft 365.'),
      pay_with: z
        .enum(['key', 'cdp'])
        .optional()
        .describe(
          'Which wallet pays, when the service charges. ' +
          '"key" signs with PAYMENT_PRIVATE_KEY. ' +
          '"cdp" uses a Coinbase CDP server wallet (CDP_API_KEY_ID, CDP_API_KEY_SECRET, CDP_WALLET_SECRET). ' +
          'Omit it and the single configured wallet is used; ' +
          'omit it with none configured against a paying service and the error names what to set. ' +
          'Wallet and chain are separate choices; both must support the actual offered signing domain.',
        ),
      pay_on: z
        .string()
        .optional()
        .describe(
          'Which chain to pay on: a CAIP-2 id ("eip155:84532") or a plain name ' +
          '("base-sepolia", "ethereum-sepolia"). ' +
          'Call request_challenge to see what a service offers. Omitted takes the first chain offered. ' +
          'The payer signs an authorization and the service settles it, so no gas or native balance is needed ' +
          'on the paying chain -- only USDC.',
        ),
      max_payment:z.string().regex(/^\d+(\.\d{1,6})?$/).optional().describe('Maximum USDC proof fee allowed by the user.'),
      approved_payment:z.object({network:z.string(),scheme:z.string(),amount:z.string().regex(/^\d+$/),asset:z.string(),payTo:z.string(),extra:z.object({name:z.string(),version:z.string(),verifyingContract:z.string()})}).optional().describe('Exact user-approved terms. Set extra.verifyingContract to the offer asset (EIP-3009). Changed fee, recipient, token, chain or signing domain is rejected before signing.'),
    },
    async (params) => {
      params = structuredClone(params);
      const request = originalRequest(params);
      try {
        const missing = missingNameArgument(params, params.circuit === 'oidc_domain');
        if (missing) return errorResult(missing);
        const action = params.action ? structuredClone(params.action) : params.action;
        if (params.approval_id && !action) return errorResult('approval_id requires the original action');
        const actionApproval = params.approval_id
          ? await approvals.load(config, params.approval_id, 'generate_proof', request)
          : undefined;
        const payment = params.pay_with
          ? await walletFor(params.pay_with)
          : hasAnyPaymentWalletConfigured()
            ? await walletFromEnv()
            : undefined;
        const result = await generateProof(
          config,
          { attestation: signer, payment },
          {
            circuit: params.circuit,
            ...(action ? { action } : {}),
            ...(actionApproval ? { actionApproval } : {}),
            ...(params.request_id !== undefined && { requestId: params.request_id }),
            ...(params.oprf_domain !== undefined && { oprfDomain: params.oprf_domain }),
            scope: params.scope,
            countryList: params.country_list,
            isIncluded: params.is_included,
            ...(params.min_score !== undefined && { minScore: params.min_score }),
            ...(params.chain !== undefined && { chain: params.chain }),
            ...(params.circuit === 'oidc_domain' && { jwt: params.jwt, provider: params.provider }),
            payOn: params.pay_on,
            maxPayment:params.max_payment,
            approvedPayment:params.approved_payment,
          },
          {
            onStep: (step) => {
              // Steps are logged to stderr so they don't interfere with MCP protocol
              if (!process.env.ZKPROOFPORT_SILENT) {
                console.error(`[generate_proof] Step ${step.step}: ${step.name} (${step.durationMs}ms)`);
              }
            },
          },
        );
        return jsonResult(action ? publicProofSchema.parse(result) : result);
      } catch (error) {
        try { return await operationError(error, 'generate_proof', request); }
        catch (storageError) { return errorResult(storageError instanceof Error ? storageError.message : String(storageError)); }
      }
    },
  );

  // ─── get_supported_circuits ─────────────────────────────────────────
  server.tool(
    'get_supported_circuits',
    `List all ZK circuits supported by ZKProofport, including verifier addresses and authorized signers. No parameters required. Call this first to discover available circuits before starting proof generation.`,
    async () => {
      try {
        return jsonResult({
          circuits: CIRCUITS,
          authorized_signers: AUTHORIZED_SIGNERS,
        });
      } catch (error) {
        return errorResult(error instanceof Error ? error.message : String(error));
      }
    },
  );

  // ─── request_challenge ──────────────────────────────────────────────
  server.tool(
    'request_challenge',
    `Step 2 of the step-by-step flow: Request a challenge from the server. Pass inputs: {} to discover the live payment offers, nonce and optional TEE key without transmitting private witness inputs. You MUST pass the returned "nonce" to submit_proof — without it the server just issues another challenge. MCP submit_proof does not sign payments or encrypt inputs; use generate_proof or the SDK for paid/encrypted orchestration.`,
    {
      circuit: circuitParam(),
      inputs: z
        .union([z.string(), z.record(z.unknown())])
        .describe('Use {} to discover the nonce, payment offers and optional TEE key without transmitting private witness inputs. Also accepts a JSON string or object from trusted local code; any supplied witness is sent to the selected prover and must stay out of model context, dApp/UI and logs.'),
    },
    async (params) => {
      try {
        const inputs =
          typeof params.inputs === 'string'
            ? JSON.parse(params.inputs)
            : params.inputs;

        const challenge = await requestChallenge(config, params.circuit, inputs);
        return jsonResult(challenge);
      } catch (error) {
        return errorResult(error instanceof Error ? error.message : String(error));
      }
    },
  );

  // ─── prepare_inputs ─────────────────────────────────────────────────
  server.tool(
    'prepare_inputs',
    `Step 1 of the step-by-step flow. WITH ACTION: human wallet approval is required; returns awaiting_approval until resumed with approval_id. Approved action witnesses stay in private local storage; pass the returned prepared_inputs_id to submit_proof. The action hash is public: an action whose proof is shown off-chain should not contain the wallet's address. WITHOUT ACTION: the credential key signs signal_hash = keccak256(scope ++ circuitId ++ request_id), no wallet address; the first result block is the inputs for submit_proof, the second names request_id and scope for the verifier. Handle private witness inputs only in trusted local code, never expose them to the dApp, model or logs. Call this BEFORE request_challenge. For oidc_domain provide jwt and scope.`,
    {
      circuit: circuitParam(),
      approval_id: approvalIdParam(),
      request_id: requestIdParam(),
      oprf_domain: oprfDomainParam(),
      scope: z
        .string()
        .describe('Required: what the proof is for within the service, e.g. "myapp:membership". There is no default. Wallet circuits: 1 to 256 UTF-8 bytes, no control or format characters; the nullifier is one per wallet per (oprf_domain, scope). For oidc_domain, the domain scope string.'),
      action: z
        .object({
          domain: z.object({
            name: z.string(),
            version: z.string(),
            chainId: z.number(),
            verifyingContract: z.string(),
          }),
          types: z.record(z.array(z.object({ name: z.string(), type: z.string() }))),
          primaryType: z.string(),
          message: z.record(z.unknown()),
        })
        .optional()
        .describe(
          'The EIP-712 action to authorise. Optional for coinbase_kyc, coinbase_country, giwa_attestation and human_passport; rejected for other circuits. ' +
          'Any structure is provable: the circuit hashes it without reading it, so a deposit, a grant of authority ' +
          'or an agreement in prose all work. The wallet signs exactly these fields, and the proof carries their hash.',
        ),
      country_list: z
        .array(z.string())
        .optional()
        .describe('ISO 3166-1 alpha-2 country codes. Required for coinbase_country circuit.'),
      is_included: z
        .boolean()
        .optional()
        .describe('true = prove country IS in list, false = prove NOT in list. Required for coinbase_country circuit.'),
      min_score: z
        .number()
        .optional()
        .describe('Required for human_passport: the Human Passport score threshold in points (e.g. 20; above 0, at most four decimals). The server finds the wallet\'s score on the chain named by `chain` and refuses, before payment, a wallet with none or below it.'),
      chain: z
        .number()
        .optional()
        .describe('Required for human_passport: the chain id the Human Passport score is recorded on -- 8453 Base, 10 OP Mainnet, 42161 Arbitrum One, 59144 Linea, 534352 Scroll, 324 zkSync Era. Ask the user; there is no default.'),
      jwt: z
        .string()
        .optional()
        .describe('OIDC JWT token (id_token) for oidc_domain circuit'),
      provider: z
        .enum(['google', 'microsoft'])
        .optional()
        .describe('OIDC provider. "google" (default) for Google Workspace, "microsoft" for Microsoft 365.'),
    },
    async (params) => {
      params = structuredClone(params);
      const request = originalRequest(params);
      try {
        const action = params.action ? structuredClone(params.action) : params.action;
        if (!Object.hasOwn(CIRCUIT_NAME_MAP, params.circuit)) {
          return errorResult(`Unknown circuit '${String(params.circuit)}'. Known: ${CIRCUIT_NAMES.join(', ')}.`);
        }
        const circuitId = CIRCUIT_NAME_MAP[params.circuit];
        const isOidc = params.circuit === 'oidc_domain';
        const missing = missingNameArgument(params, isOidc);
        if (missing) return errorResult(missing);
        const scope = params.scope;

        const supportsAction = circuitBindsAction(circuitId);
        if (action && !supportsAction) {
          return errorResult(`An action was given but '${circuitId}' does not bind one. Circuits that do: ${Object.values(CIRCUIT_NAME_MAP).filter(circuitBindsAction).join(', ')}.`);
        }
        let actionHashes;
        try { actionHashes = action ? hashTypedAction(action) : undefined; }
        catch (validationError) { return errorResult(validationError instanceof Error ? validationError.message : 'Invalid action'); }
        if (params.approval_id && !action) return errorResult('approval_id requires the original action');
        // Checked before anything is signed; OIDC binds no wallet signature.
        const requestId = isOidc ? undefined : resolveRequestId(params.request_id);
        if (isOidc && params.oprf_domain !== undefined) {
          return errorResult(`oprf_domain applies to wallet circuits; '${circuitId}' has no OPRF nullifier.`);
        }
        const oprfDomain = isOidc ? undefined : assertOprfName(params.oprf_domain, 'domain');
        if (!isOidc) assertOprfName(scope, 'scope');

        if (isOidc) {
          // OIDC path: prepare inputs locally from JWT (no EAS attestation needed)
          if (!params.jwt) {
            return errorResult('jwt is required for oidc_domain circuit');
          }
          const oidcPayload = await prepareOidcPayload({ jwt: params.jwt, scope, provider: params.provider });
          return jsonResult(oidcPayload);
        }

        // EAS path: the circuit selects typed action or personal_sign.
        const actionApproval = params.approval_id
          ? await approvals.load(config, params.approval_id, 'prepare_inputs', request)
          : undefined;
        const authorization = action
          ? await resolveActionApproval(config, { circuit: params.circuit, scope, action, oprfDomain }, actionApproval)
          : undefined;
        const userAddress = authorization ? authorization.address : await signer.getAddress();
        // The OPRF nullifier, before the wallet signs: a service or network
        // that cannot answer costs no signature. With an approval, the
        // approving wallet signed the OPRF request in the same session.
        const oprf = await prepareOprf(config, authorization
          ? { circuitId, address: userAddress, oprfDomain, scope, oprfRequest: authorization.oprfRequest }
          : { circuitId, address: userAddress, oprfDomain, scope, signer });
        // Without an action the wallet signs keccak256(scope ++ circuitId ++
        // requestId): no wallet address in it.
        const userSignature = authorization
          ? authorization.signature
          : await signer.signMessage(computeSignalHash({ scope, circuitId, requestId: requestId! }));

        const inputs = circuitId === CIRCUIT_IDS.HUMAN_PASSPORT_SCORE
          ? prepareHumanPassportInputs({ userAddress, userSignature, scope, minScore: params.min_score, chain: params.chain, requestId, oprf, ...actionHashes })
          : await prepareInputs(config, {
          circuitId,
          userAddress,
          userSignature,
          scope,
          countryList: params.country_list,
          isIncluded: params.is_included,
          requestId,
          oprf,
          ...actionHashes,
        });

        if (actionHashes) {
          const id = await approvals.saveInputs(config, params.circuit, {
            ...inputs, domain_separator: actionHashes.domainSeparator, action_hash: actionHashes.actionHash,
          });
          return jsonResult({ prepared_inputs_id: id, circuit: params.circuit, domain_separator: actionHashes.domainSeparator, action_hash: actionHashes.actionHash, request_id: requestId, scope, oprf_domain: oprfDomain });
        }
        // The inputs go to submit_proof unchanged, so the request id travels in
        // a second block rather than as a field the server would receive.
        return {
          content: [
            ...jsonResult(inputs).content,
            ...jsonResult({ request_id: requestId, scope, oprf_domain: oprfDomain, note: 'Give request_id, scope and oprf_domain to whoever verifies this proof. Do not add them to inputs.' }).content,
          ],
        };
      } catch (error) {
        try { return await operationError(error, 'prepare_inputs', request); }
        catch (storageError) { return errorResult(storageError instanceof Error ? storageError.message : String(storageError)); }
      }
    },
  );

  // ─── submit_proof ───────────────────────────────────────────────────
  server.tool(
    'submit_proof',
    `Step 3 of the step-by-step flow: Submit prepared inputs to generate the ZK proof. The TEE server runs the Noir circuit and returns the UltraHonk proof. This step may take 30-90 seconds. The TEE server builds Prover.toml from these inputs.

You MUST pass the nonce returned by request_challenge. POST /api/v1/prove answers every request that arrives without that nonce with a fresh 402 challenge, so a submission that omits it can never produce a proof.`,
    {
      circuit: circuitParam(),
      inputs: z
        .union([z.string(), z.record(z.unknown())])
        .optional()
        .describe(
          'Full ProveInputs object from prepare_inputs. Accepts a JSON string or a structured object.',
        ),
      prepared_inputs_id: z.string().optional().describe('Private local action witness handle returned by prepare_inputs. Use instead of inputs; consumed once.'),
      nonce: z
        .string()
        .describe(
          'The "nonce" field from the request_challenge response. Single-use and bound to the circuit it was issued for — request a new challenge for every submission and for every circuit.',
        ),
    },
    async (params) => {
      try {
        if ((params.inputs === undefined) === (params.prepared_inputs_id === undefined)) {
          return errorResult('Provide exactly one of inputs or prepared_inputs_id');
        }
        const inputs = params.prepared_inputs_id
          ? await approvals.consumeInputs(config, params.prepared_inputs_id, params.circuit)
          : typeof params.inputs === 'string'
            ? JSON.parse(params.inputs)
            : params.inputs;

        const result = await submitProof(config, {
          circuit: params.circuit,
          inputs,
          nonce: params.nonce,
        });

        return jsonResult(params.prepared_inputs_id ? publicProofSchema.parse(result) : result);
      } catch (error) {
        if (params.prepared_inputs_id) return errorResult('Private action proof submission could not complete. The handle may have been consumed; check the request before retrying.');
        return errorResult(error instanceof Error ? error.message : String(error));
      }
    },
  );

  // ─── verify_proof ──────────────────────────────────────────────────────
  server.tool(
    'verify_proof',
    `Step 4 (optional): Verify a ZK proof on-chain against ZKProofport's own pinned verifier contract for the circuit and chain. Pass the full generate_proof result object directly. The result's verifierAddress is only compared with the pinned one: a different address is refused, never called. Issuer anchors are checked too (OIDC provider key against Google/Microsoft's published keys; Coinbase/GIWA signer-list root). Returns { valid: true } if the proof is valid, otherwise { valid: false, error }.`,
    {
      result: z
        .object({
          circuit: z.string().describe('Circuit name (e.g. coinbase_attestation)'),
          proofType: z.string().describe('Proof type identifier'),
          proof: z.string().describe('0x-prefixed proof hex bytes'),
          publicInputs: z.string().describe('0x-prefixed concatenated public inputs hex'),
          verification: z.object({
            verifierAddress: z.string().describe('Verifier address the result names; compared with the pinned verifier, refused if different'),
            chainId: z.number().describe('Chain the result names; selects the pinned verifier for the circuit on that chain'),
            rpcUrl: z.string().optional().describe('Ignored: verification uses its own public RPC for the chain, never one a result names'),
          }),
          oprfEnvironment: z
            .string()
            .optional()
            .describe('Wallet circuits: the OPRF environment the result says it was made in. Only compared: the key is chosen by the proving service this server is configured for, and a result naming another is refused'),
        })
        .passthrough()
        .describe('Full result object from generate_proof — pass it directly without extracting fields'),
      min_score: z
        .number()
        .optional()
        .describe('human_passport: the threshold you asked for, in points. The proof\'s threshold must equal it; omit it and the threshold is not compared.'),
    },
    async (params) => {
      try {
        // A wallet proof's OPRF key is decided by this server's configured
        // proving service (config.baseUrl), never by the result: the SDK asks
        // that service and refuses a result naming a different environment.
        const verification = await verifyProof(config, {
          circuit: params.result.circuit,
          proofType: params.result.proofType,
          proof: params.result.proof,
          publicInputs: params.result.publicInputs,
          proofWithInputs: '',
          attestation: null,
          timing: { totalMs: 0 },
          verification: params.result.verification,
          ...(params.result.oprfEnvironment !== undefined && { oprfEnvironment: params.result.oprfEnvironment }),
        }, params.min_score !== undefined ? { minScore: params.min_score } : {});

        return jsonResult(verification);
      } catch (error) {
        return errorResult(error instanceof Error ? error.message : String(error));
      }
    },
  );

  // ─── proofport://config resource ────────────────────────────────────
  server.resource('config', 'proofport://config', async () => {
    const attestationAddress = await signer.getAddress();

    const data = {
      baseUrl: config.baseUrl,
      attestationWalletAddress: attestationAddress,
      supportedCircuits: CIRCUITS,
    };

    return {
      contents: [
        {
          uri: 'proofport://config',
          text: JSON.stringify(data, null, 2),
          mimeType: 'application/json',
        },
      ],
    };
  });
}
