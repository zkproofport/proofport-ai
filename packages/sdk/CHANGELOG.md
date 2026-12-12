# Changelog

## [0.6.1](https://github.com/zkproofport/proofport-ai/compare/sdk-v0.6.0...sdk-v0.6.1) (2026-12-12)


### Features

* **oprf:** staging network with a request proof; GIWA v2 on the AI path ([23ec792](https://github.com/zkproofport/proofport-ai/commit/23ec7923beca76f30eea670918ea14ec794a11a1))

## [0.6.0](https://github.com/zkproofport/proofport-ai/compare/sdk-v0.5.8...sdk-v0.6.0) (2026-11-20)


### ⚠ BREAKING CHANGES

* verifyProof takes the client config first, verifyProof(config, result, options), and checks a wallet proof against the OPRF environment of the service that config names.

### Features

* noir_js 1.0.0 / bb 6.0.0, OPRF nullifier, pinned circuits ([e349afb](https://github.com/zkproofport/proofport-ai/commit/e349afb95a1fb3fb734202e2ddedeee7a170b9db))
* OPRF circuits on core 0.4.0-beta.9 and circuits v3.0.0-rc.1 ([ccb3ba8](https://github.com/zkproofport/proofport-ai/commit/ccb3ba807c3450faecd05137fd83ea96ec93cd04))

## [0.5.8](https://github.com/zkproofport/proofport-ai/compare/sdk-v0.5.7...sdk-v0.5.8) (2026-11-11)


### Bug Fixes

* **sdk:** declare @x402/svm, which the CDP wallet adapter loads ([4374b0c](https://github.com/zkproofport/proofport-ai/commit/4374b0cf8585a0e4defcb35f1eaa7b50b96a7df3))

## [0.5.7](https://github.com/zkproofport/proofport-ai/compare/sdk-v0.5.6...sdk-v0.5.7) (2026-11-11)


### Bug Fixes

* **oidc:** let the plain Google login accept a personal Gmail account ([bd6d91c](https://github.com/zkproofport/proofport-ai/commit/bd6d91c81468b9e9eefd5505ab05974d85afc158))

## [0.5.6](https://github.com/zkproofport/proofport-ai/compare/sdk-v0.5.5...sdk-v0.5.6) (2026-11-02)


### Features

* **human-passport:** accept scores from the six chains Passport offers ([d049875](https://github.com/zkproofport/proofport-ai/commit/d0498758e2b0655eddd03eb308c4cb765dd12888))

## [0.5.5](https://github.com/zkproofport/proofport-ai/compare/sdk-v0.5.4...sdk-v0.5.5) (2026-11-01)


### Features

* **human-passport:** read the score on the chain the request names ([3fe1b00](https://github.com/zkproofport/proofport-ai/commit/3fe1b00b3c5ad4b36f6ed3cc83005ec4ca6df9e7))

## [0.5.4](https://github.com/zkproofport/proofport-ai/compare/sdk-v0.5.3...sdk-v0.5.4) (2026-10-30)


### Features

* **human-passport:** prove human_passport_score with the issuance found on Base ([59ae884](https://github.com/zkproofport/proofport-ai/commit/59ae88487c0dc026edde7c05e66f4296c03bd3a7))

## [0.5.3](https://github.com/zkproofport/proofport-ai/compare/sdk-v0.5.2...sdk-v0.5.3) (2026-10-30)


### Features

* **country:** prove coinbase_country_attestation v2 with a signed statement ([87540ea](https://github.com/zkproofport/proofport-ai/commit/87540ea73241325dd74c8c73be4a5ff6986b192e))
* **sdk:** verify Coinbase Country v2 through @zkproofport-app/core 0.4.0-beta.3 ([6e1ac7d](https://github.com/zkproofport/proofport-ai/commit/6e1ac7d68fdfa0416874604ccd3fdfabbbe541ff))

## [0.5.2](https://github.com/zkproofport/proofport-ai/compare/sdk-v0.5.1...sdk-v0.5.2) (2026-10-29)


### Features

* **sdk:** verify Coinbase KYC v2 through @zkproofport-app/core 0.4.0-beta.1 ([3d8047f](https://github.com/zkproofport/proofport-ai/commit/3d8047f7dbcda1d4b02133b4a64845e24851fbc9))

## [0.5.1](https://github.com/zkproofport/proofport-ai/compare/sdk-v0.5.0...sdk-v0.5.1) (2026-10-29)


### Features

* **coinbase:** prove coinbase_attestation v2 with a Cloud KMS signed statement ([85dc84a](https://github.com/zkproofport/proofport-ai/commit/85dc84af0a968e82f104a6cef38ceaa8aa7cfb43))
* **sdk:** move to @zkproofport-app/core 0.4.0-beta.0 ([d91cca1](https://github.com/zkproofport/proofport-ai/commit/d91cca120136333e0acd468331cbed568b4c436c))

## [0.5.0](https://github.com/zkproofport/proofport-ai/compare/sdk-v0.4.1...sdk-v0.5.0) (2026-10-27)


### ⚠ BREAKING CHANGES

* **oidc:** build OIDC v2 inputs for the device flow

### Features

* **oidc:** build OIDC v2 inputs for the device flow ([a862521](https://github.com/zkproofport/proofport-ai/commit/a8625217301425c2526b52fbc6c7a4337e29f352))
* **verify:** verify OIDC v2 proofs through core 0.3.0 ([1a21bc1](https://github.com/zkproofport/proofport-ai/commit/1a21bc12fe0d43ae066848c6de0ebbf2452502e1))


### Bug Fixes

* **sdk:** verify against core's pinned verifier, not the response's ([fb61861](https://github.com/zkproofport/proofport-ai/commit/fb61861051b63131b6bdf8fd8a9ef97ad5d1beb7))

## [0.4.1](https://github.com/zkproofport/proofport-ai/compare/sdk-v0.4.0...sdk-v0.4.1) (2026-10-23)


### Refactoring

* take circuit ids and verify from @zkproofport-app/core ([fde3f0f](https://github.com/zkproofport/proofport-ai/commit/fde3f0facec6cc0a60e0dc956edb3a38eb34dc65))

## [0.4.0](https://github.com/zkproofport/proofport-ai/compare/sdk-v0.3.0...sdk-v0.4.0) (2026-10-13)


### ⚠ BREAKING CHANGES

* arc_eligibility is no longer a circuit, the arc-testnet and arc-testnet-nano payment networks are gone, and the MCP drops its Circle Gateway tools. Buyers pay from a private key (`key`) or a Coinbase CDP wallet (`cdp`); `walletFromCircle` and `pay_with: circle` are removed. The app SDK dependency moves to @zkproofport-app/sdk 0.4.0.

### Features

* remove Arc and the Circle payment wallet ([786c0b7](https://github.com/zkproofport/proofport-ai/commit/786c0b72d40cff49e2e5ae0276e348ca0d86be40))


### Bug Fixes

* **sdk:** retry a dropped connection to the GIWA explorer ([9f325dc](https://github.com/zkproofport/proofport-ai/commit/9f325dcc0ef7a79b924a9f5c5f2396c79e99d883))

## [0.3.0](https://github.com/zkproofport/proofport-ai/compare/sdk-v0.2.17...sdk-v0.3.0) (2026-09-23)


### ⚠ BREAKING CHANGES

* Arc and GIWA action proof calls now pause for a human wallet signature instead of signing through the local attestation key. SDK callers must handle ActionApprovalRequiredError and resume the unchanged request.

### Features

* require human approval for action proofs ([09ad249](https://github.com/zkproofport/proofport-ai/commit/09ad24913c75534f2f549cd777e90db6f0723b7f))


### Bug Fixes

* publish this deployment's own name, not the mainnet one ([b1db65d](https://github.com/zkproofport/proofport-ai/commit/b1db65db5e1f8e0b7884f9ab62b7bfd711ae1207))

## [0.2.17](https://github.com/zkproofport/proofport-ai/compare/sdk-v0.2.16...sdk-v0.2.17) (2026-09-22)


### Bug Fixes

* validate approved payments against actual signing domains ([72ca4d3](https://github.com/zkproofport/proofport-ai/commit/72ca4d361cb67c69a06b55e8d5246a782d952618))

## [0.2.16](https://github.com/zkproofport/proofport-ai/compare/sdk-v0.2.15...sdk-v0.2.16) (2026-09-22)


### Bug Fixes

* separate payment owners and complete proof verification targets ([7ef4e18](https://github.com/zkproofport/proofport-ai/commit/7ef4e1863536ef30bebf2d923a975511d49f96ce))

## [0.2.15](https://github.com/zkproofport/proofport-ai/compare/sdk-v0.2.14...sdk-v0.2.15) (2026-09-22)


### Bug Fixes

* synchronize proving, payments and multichain discovery ([49c7f8e](https://github.com/zkproofport/proofport-ai/commit/49c7f8e5de1131818e4b3112511e5d14c6c9b5f0))

## [0.2.14](https://github.com/zkproofport/proofport-ai/compare/sdk-v0.2.13...sdk-v0.2.14) (2026-09-22)


### Bug Fixes

* **sdk:** ship the per-circuit attester and nullifier tables ([816fbb6](https://github.com/zkproofport/proofport-ai/commit/816fbb677a95a335c87ae45aa772710df8fbe892))

## [0.2.13](https://github.com/zkproofport/proofport-ai/compare/sdk-v0.2.12...sdk-v0.2.13) (2026-09-22)


### Features

* prove giwa_attestation, with an optional EIP-712 action ([0a21fb5](https://github.com/zkproofport/proofport-ai/commit/0a21fb5cc265ebfd6e95e01da2b30d4e7608a351))

## [0.2.12](https://github.com/zkproofport/proofport-ai/compare/sdk-v0.2.11...sdk-v0.2.12) (2026-09-13)


### Bug Fixes

* **sdk:** validate exact actions before both proof paths sign ([119779d](https://github.com/zkproofport/proofport-ai/commit/119779d513cf98e3540e73be6001642aeb781286))

## [0.2.11](https://github.com/zkproofport/proofport-ai/compare/sdk-v0.2.10...sdk-v0.2.11) (2026-09-13)


### Features

* **arc:** complete agent wallet staking and GCP prover discovery demo ([031afbf](https://github.com/zkproofport/proofport-ai/commit/031afbf13a670d48fc5d874aa061c0bdaa52388f))
* take circuit ids from the SDK, and fix two defects it surfaced ([3bcc063](https://github.com/zkproofport/proofport-ai/commit/3bcc0630a514c4d1a3bd146f6994f7f0314f9c92))


### Bug Fixes

* publish Arc SDK and MCP through synchronized releases ([51d0bc3](https://github.com/zkproofport/proofport-ai/commit/51d0bc38a7d65ed7684675b49fd1e039f9a3a738))
* **sdk/attestation:** retry tx-indexing race (public RPC 5-30s lag) ([57dde8d](https://github.com/zkproofport/proofport-ai/commit/57dde8d539aaf64cf496f29e775c042bade2b926))
* **sdk:** use base.drpc.org instead of mainnet.base.org (full history) ([bb02518](https://github.com/zkproofport/proofport-ai/commit/bb02518c7597f848168e52c381f30409d319e43f))
* use canonical workspace lock and independent npm package versions ([c2b62fd](https://github.com/zkproofport/proofport-ai/commit/c2b62fd0da1c5422216cd5ec57e1845083e1fae5))

## [0.2.5](https://github.com/zkproofport/proofport-ai/compare/sdk-v0.2.4...sdk-v0.2.5) (2026-03-24)


### Bug Fixes

* bump MCP dependency to @zkproofport-ai/sdk@0.2.4 ([c2ae9a7](https://github.com/zkproofport/proofport-ai/commit/c2ae9a729ca2d95a1368c03369945dd88b4b85be))
* **mcp:** update sdk dependency to 0.2.4 for multi-circuit extract ([34969fd](https://github.com/zkproofport/proofport-ai/commit/34969fd65705727b20608bc79ed67c021a4aa4a2))

## [0.2.4](https://github.com/zkproofport/proofport-ai/compare/sdk-v0.2.3...sdk-v0.2.4) (2026-03-24)


### Bug Fixes

* OIDC E2E test — remove provider for personal Gmail, add setup.ts symlink ([8245f7d](https://github.com/zkproofport/proofport-ai/commit/8245f7de75e4cb615809e70124b64265696cc1c9))

## [0.2.3](https://github.com/zkproofport/proofport-ai/compare/sdk-v0.2.2...sdk-v0.2.3) (2026-03-24)


### Features

* multi-circuit extract functions, remove debug logs, fix errorReason check ([e4202bc](https://github.com/zkproofport/proofport-ai/commit/e4202bc2719b4b24a60be6b25281d081212e1be6))


### Bug Fixes

* check errorReason before txHash in x402 settle response ([4d3f796](https://github.com/zkproofport/proofport-ai/commit/4d3f7962ccc4076981f972085a1868d516d94640))

## [0.2.2](https://github.com/zkproofport/proofport-ai/compare/sdk-v0.2.1...sdk-v0.2.2) (2026-03-24)


### Features

* add extractDomainFromPublicInputs, extractNullifierFromPublicInputs ([2243fd6](https://github.com/zkproofport/proofport-ai/commit/2243fd6ca7473cb1268fb5edb5b5205a6da04398))

## [0.1.5](https://github.com/zkproofport/proofport-ai/compare/sdk-v0.1.4...sdk-v0.1.5) (2026-03-16)


### Refactoring

* enforce TEE-only Prover.toml build, delete legacy code ([159bd1f](https://github.com/zkproofport/proofport-ai/commit/159bd1f0daef998802ece3a7089046619eaf06f9))
* remove easRpcUrl/easGraphqlUrl from SDK config ([15b01c5](https://github.com/zkproofport/proofport-ai/commit/15b01c5203945a67beebd1d119461fc613558d3f))

## [0.1.4](https://github.com/zkproofport/proofport-ai/compare/sdk-v0.1.3...sdk-v0.1.4) (2026-03-16)


### Refactoring

* move OIDC input preparation to SDK, server as blind relay ([1376007](https://github.com/zkproofport/proofport-ai/commit/1376007a4879e79443e6444c968ddd61ae1fe4d1))

## [0.1.3](https://github.com/zkproofport/proofport-ai/compare/sdk-v0.1.2...sdk-v0.1.3) (2026-03-16)


### Features

* add OIDC domain circuit support, simplify verify_proof API, add E2E tests ([33f7923](https://github.com/zkproofport/proofport-ai/commit/33f7923b78914eaab6354935ed45d5e94c9bc330))

## [0.1.2](https://github.com/zkproofport/proofport-ai/compare/sdk-v0.1.1...sdk-v0.1.2) (2026-03-10)


### Bug Fixes

* add payment verification retry logic and ensure Redis on deploy ([6b11c3a](https://github.com/zkproofport/proofport-ai/commit/6b11c3afa1d498a751b32e941a0828cc5806ff83))
* replace hardcoded Sepolia references with paymentMode-driven chain config ([94461be](https://github.com/zkproofport/proofport-ai/commit/94461be703f267375852555556031d09b3aaec28))
* use mainnet-capable x402 facilitator (x402.org is testnet-only) ([5eb1426](https://github.com/zkproofport/proofport-ai/commit/5eb1426b0ed2afb95b79831f3a9674e72fb9fdc7))

## [0.1.1](https://github.com/zkproofport/proofport-ai/compare/sdk-v0.1.0...sdk-v0.1.1) (2026-03-05)


### Features

* add E2E encryption for TEE blind relay proof generation ([f358ac4](https://github.com/zkproofport/proofport-ai/commit/f358ac4454ebe609146f76d6893fff3b859d49f2))
