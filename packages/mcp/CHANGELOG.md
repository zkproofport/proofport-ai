# Changelog

## [0.5.1](https://github.com/zkproofport/proofport-ai/compare/mcp-v0.5.0...mcp-v0.5.1) (2026-12-12)


### Features

* **oprf:** staging network with a request proof; GIWA v2 on the AI path ([23ec792](https://github.com/zkproofport/proofport-ai/commit/23ec7923beca76f30eea670918ea14ec794a11a1))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @zkproofport-ai/sdk bumped from ^0.6.0 to ^0.6.1

## [0.5.0](https://github.com/zkproofport/proofport-ai/compare/mcp-v0.4.10...mcp-v0.5.0) (2026-11-20)


### ⚠ BREAKING CHANGES

* verifyProof takes the client config first, verifyProof(config, result, options), and checks a wallet proof against the OPRF environment of the service that config names.

### Features

* noir_js 1.0.0 / bb 6.0.0, OPRF nullifier, pinned circuits ([e349afb](https://github.com/zkproofport/proofport-ai/commit/e349afb95a1fb3fb734202e2ddedeee7a170b9db))
* OPRF circuits on core 0.4.0-beta.9 and circuits v3.0.0-rc.1 ([ccb3ba8](https://github.com/zkproofport/proofport-ai/commit/ccb3ba807c3450faecd05137fd83ea96ec93cd04))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @zkproofport-ai/sdk bumped from ^0.5.8 to ^0.6.0

## [0.4.10](https://github.com/zkproofport/proofport-ai/compare/mcp-v0.4.9...mcp-v0.4.10) (2026-11-11)


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @zkproofport-ai/sdk bumped from ^0.5.7 to ^0.5.8

## [0.4.9](https://github.com/zkproofport/proofport-ai/compare/mcp-v0.4.8...mcp-v0.4.9) (2026-11-11)


### Bug Fixes

* **mcp:** wait for the device code's own expiry ([27f0ba5](https://github.com/zkproofport/proofport-ai/commit/27f0ba575a8b241151bd413cb1243e0de0256ddd))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @zkproofport-ai/sdk bumped from ^0.5.6 to ^0.5.7

## [0.4.8](https://github.com/zkproofport/proofport-ai/compare/mcp-v0.4.7...mcp-v0.4.8) (2026-11-02)


### Features

* **human-passport:** accept scores from the six chains Passport offers ([d049875](https://github.com/zkproofport/proofport-ai/commit/d0498758e2b0655eddd03eb308c4cb765dd12888))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @zkproofport-ai/sdk bumped from ^0.5.5 to ^0.5.6

## [0.4.7](https://github.com/zkproofport/proofport-ai/compare/mcp-v0.4.6...mcp-v0.4.7) (2026-11-01)


### Features

* **human-passport:** read the score on the chain the request names ([3fe1b00](https://github.com/zkproofport/proofport-ai/commit/3fe1b00b3c5ad4b36f6ed3cc83005ec4ca6df9e7))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @zkproofport-ai/sdk bumped from ^0.5.4 to ^0.5.5

## [0.4.6](https://github.com/zkproofport/proofport-ai/compare/mcp-v0.4.5...mcp-v0.4.6) (2026-10-30)


### Features

* **human-passport:** prove human_passport_score with the issuance found on Base ([59ae884](https://github.com/zkproofport/proofport-ai/commit/59ae88487c0dc026edde7c05e66f4296c03bd3a7))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @zkproofport-ai/sdk bumped from ^0.5.3 to ^0.5.4

## [0.4.5](https://github.com/zkproofport/proofport-ai/compare/mcp-v0.4.4...mcp-v0.4.5) (2026-10-30)


### Features

* **country:** prove coinbase_country_attestation v2 with a signed statement ([87540ea](https://github.com/zkproofport/proofport-ai/commit/87540ea73241325dd74c8c73be4a5ff6986b192e))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @zkproofport-ai/sdk bumped from ^0.5.2 to ^0.5.3

## [0.4.4](https://github.com/zkproofport/proofport-ai/compare/mcp-v0.4.3...mcp-v0.4.4) (2026-10-29)


### Features

* **mcp:** accept an EIP-712 action for coinbase_kyc ([5983956](https://github.com/zkproofport/proofport-ai/commit/598395679dab1248b33b4ce91d5798427d297c58))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @zkproofport-ai/sdk bumped from ^0.5.1 to ^0.5.2

## [0.4.3](https://github.com/zkproofport/proofport-ai/compare/mcp-v0.4.2...mcp-v0.4.3) (2026-10-29)


### Features

* **coinbase:** prove coinbase_attestation v2 with a Cloud KMS signed statement ([85dc84a](https://github.com/zkproofport/proofport-ai/commit/85dc84af0a968e82f104a6cef38ceaa8aa7cfb43))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @zkproofport-ai/sdk bumped from ^0.5.0 to ^0.5.1

## [0.4.2](https://github.com/zkproofport/proofport-ai/compare/mcp-v0.4.1...mcp-v0.4.2) (2026-10-27)


### Bug Fixes

* **sdk:** verify against core's pinned verifier, not the response's ([fb61861](https://github.com/zkproofport/proofport-ai/commit/fb61861051b63131b6bdf8fd8a9ef97ad5d1beb7))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @zkproofport-ai/sdk bumped from ^0.4.1 to ^0.5.0

## [0.4.1](https://github.com/zkproofport/proofport-ai/compare/mcp-v0.4.0...mcp-v0.4.1) (2026-10-23)


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @zkproofport-ai/sdk bumped from ^0.4.0 to ^0.4.1

## [0.4.0](https://github.com/zkproofport/proofport-ai/compare/mcp-v0.3.0...mcp-v0.4.0) (2026-10-13)


### ⚠ BREAKING CHANGES

* arc_eligibility is no longer a circuit, the arc-testnet and arc-testnet-nano payment networks are gone, and the MCP drops its Circle Gateway tools. Buyers pay from a private key (`key`) or a Coinbase CDP wallet (`cdp`); `walletFromCircle` and `pay_with: circle` are removed. The app SDK dependency moves to @zkproofport-app/sdk 0.4.0.

### Features

* remove Arc and the Circle payment wallet ([786c0b7](https://github.com/zkproofport/proofport-ai/commit/786c0b72d40cff49e2e5ae0276e348ca0d86be40))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @zkproofport-ai/sdk bumped from ^0.3.0 to ^0.4.0

## [0.3.0](https://github.com/zkproofport/proofport-ai/compare/mcp-v0.2.17...mcp-v0.3.0) (2026-09-23)


### ⚠ BREAKING CHANGES

* Arc and GIWA action proof calls now pause for a human wallet signature instead of signing through the local attestation key. SDK callers must handle ActionApprovalRequiredError and resume the unchanged request.

### Features

* require human approval for action proofs ([09ad249](https://github.com/zkproofport/proofport-ai/commit/09ad24913c75534f2f549cd777e90db6f0723b7f))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @zkproofport-ai/sdk bumped from ^0.2.17 to ^0.3.0

## [0.2.17](https://github.com/zkproofport/proofport-ai/compare/mcp-v0.2.16...mcp-v0.2.17) (2026-09-22)


### Bug Fixes

* validate approved payments against actual signing domains ([72ca4d3](https://github.com/zkproofport/proofport-ai/commit/72ca4d361cb67c69a06b55e8d5246a782d952618))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @zkproofport-ai/sdk bumped from ^0.2.16 to ^0.2.17

## [0.2.16](https://github.com/zkproofport/proofport-ai/compare/mcp-v0.2.15...mcp-v0.2.16) (2026-09-22)


### Bug Fixes

* separate payment owners and complete proof verification targets ([7ef4e18](https://github.com/zkproofport/proofport-ai/commit/7ef4e1863536ef30bebf2d923a975511d49f96ce))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @zkproofport-ai/sdk bumped from ^0.2.15 to ^0.2.16

## [0.2.15](https://github.com/zkproofport/proofport-ai/compare/mcp-v0.2.14...mcp-v0.2.15) (2026-09-22)


### Bug Fixes

* synchronize proving, payments and multichain discovery ([49c7f8e](https://github.com/zkproofport/proofport-ai/commit/49c7f8e5de1131818e4b3112511e5d14c6c9b5f0))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @zkproofport-ai/sdk bumped from ^0.2.14 to ^0.2.15

## [0.2.14](https://github.com/zkproofport/proofport-ai/compare/mcp-v0.2.13...mcp-v0.2.14) (2026-09-22)


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @zkproofport-ai/sdk bumped from ^0.2.13 to ^0.2.14

## [0.2.13](https://github.com/zkproofport/proofport-ai/compare/mcp-v0.2.12...mcp-v0.2.13) (2026-09-22)


### Features

* prove giwa_attestation, with an optional EIP-712 action ([0a21fb5](https://github.com/zkproofport/proofport-ai/commit/0a21fb5cc265ebfd6e95e01da2b30d4e7608a351))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @zkproofport-ai/sdk bumped from ^0.2.12 to ^0.2.13

## [0.2.12](https://github.com/zkproofport/proofport-ai/compare/mcp-v0.2.11...mcp-v0.2.12) (2026-09-13)


### Bug Fixes

* **sdk:** validate exact actions before both proof paths sign ([119779d](https://github.com/zkproofport/proofport-ai/commit/119779d513cf98e3540e73be6001642aeb781286))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @zkproofport-ai/sdk bumped from ^0.2.11 to ^0.2.12

## [0.2.11](https://github.com/zkproofport/proofport-ai/compare/mcp-v0.2.10...mcp-v0.2.11) (2026-09-13)


### Features

* **arc:** complete agent wallet staking and GCP prover discovery demo ([031afbf](https://github.com/zkproofport/proofport-ai/commit/031afbf13a670d48fc5d874aa061c0bdaa52388f))
* **demo:** stream real CLI and MCP lifecycle beside staking steps ([d36d380](https://github.com/zkproofport/proofport-ai/commit/d36d38041ee27474c32990208786f862874f156a))
* take circuit ids from the SDK, and fix two defects it surfaced ([3bcc063](https://github.com/zkproofport/proofport-ai/commit/3bcc0630a514c4d1a3bd146f6994f7f0314f9c92))


### Bug Fixes

* publish Arc SDK and MCP through synchronized releases ([51d0bc3](https://github.com/zkproofport/proofport-ai/commit/51d0bc38a7d65ed7684675b49fd1e039f9a3a738))
* use canonical workspace lock and independent npm package versions ([c2b62fd](https://github.com/zkproofport/proofport-ai/commit/c2b62fd0da1c5422216cd5ec57e1845083e1fae5))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @zkproofport-ai/sdk bumped from ^0.2.10 to ^0.2.11

## [0.2.3](https://github.com/zkproofport/proofport-ai/compare/mcp-v0.2.2...mcp-v0.2.3) (2026-03-24)


### Bug Fixes

* bump MCP dependency to @zkproofport-ai/sdk@0.2.4 ([c2ae9a7](https://github.com/zkproofport/proofport-ai/commit/c2ae9a729ca2d95a1368c03369945dd88b4b85be))
* **mcp:** bump @zkproofport-ai/sdk dependency to 0.2.4 ([650008d](https://github.com/zkproofport/proofport-ai/commit/650008ddaa2ed641b99c7563afaa497456c69c2c))
* **mcp:** update sdk dependency to 0.2.4 for multi-circuit extract ([34969fd](https://github.com/zkproofport/proofport-ai/commit/34969fd65705727b20608bc79ed67c021a4aa4a2))

## [0.1.7](https://github.com/zkproofport/proofport-ai/compare/mcp-v0.1.6...mcp-v0.1.7) (2026-03-16)


### Refactoring

* enforce TEE-only Prover.toml build, delete legacy code ([159bd1f](https://github.com/zkproofport/proofport-ai/commit/159bd1f0daef998802ece3a7089046619eaf06f9))
* remove easRpcUrl/easGraphqlUrl from SDK config ([15b01c5](https://github.com/zkproofport/proofport-ai/commit/15b01c5203945a67beebd1d119461fc613558d3f))

## [0.1.6](https://github.com/zkproofport/proofport-ai/compare/mcp-v0.1.5...mcp-v0.1.6) (2026-03-16)


### Refactoring

* move OIDC input preparation to SDK, server as blind relay ([1376007](https://github.com/zkproofport/proofport-ai/commit/1376007a4879e79443e6444c968ddd61ae1fe4d1))

## [0.1.5](https://github.com/zkproofport/proofport-ai/compare/mcp-v0.1.4...mcp-v0.1.5) (2026-03-16)


### Features

* add OIDC domain circuit support, simplify verify_proof API, add E2E tests ([33f7923](https://github.com/zkproofport/proofport-ai/commit/33f7923b78914eaab6354935ed45d5e94c9bc330))

## [0.1.4](https://github.com/zkproofport/proofport-ai/compare/mcp-v0.1.3...mcp-v0.1.4) (2026-03-12)


### Features

* **mcp:** add --silent flag to zkproofport-prove CLI ([7bd5df6](https://github.com/zkproofport/proofport-ai/commit/7bd5df6ff7b308c9c304e5bed727695bb9f3c054))

## [0.1.3](https://github.com/zkproofport/proofport-ai/compare/mcp-v0.1.2...mcp-v0.1.3) (2026-03-11)


### Bug Fixes

* **mcp:** remove broken CdpWalletSigner.create() call ([132896a](https://github.com/zkproofport/proofport-ai/commit/132896a720ff86d97cf711efa17f1a7c40a757e7))

## [0.1.2](https://github.com/zkproofport/proofport-ai/compare/mcp-v0.1.1...mcp-v0.1.2) (2026-03-11)


### Features

* **mcp:** add zkproofport-prove CLI for direct proof generation ([718adb7](https://github.com/zkproofport/proofport-ai/commit/718adb7031c164dfd31e985cd65307875e0443b7))

## [0.1.1](https://github.com/zkproofport/proofport-ai/compare/mcp-v0.1.0...mcp-v0.1.1) (2026-03-05)


### Features

* add E2E encryption for TEE blind relay proof generation ([f358ac4](https://github.com/zkproofport/proofport-ai/commit/f358ac4454ebe609146f76d6893fff3b859d49f2))


### Bug Fixes

* **mcp:** rename to zkproofport-mcp, add PAYMENT_KEY support, fix default URL ([3da6d49](https://github.com/zkproofport/proofport-ai/commit/3da6d491ff96588f02675900f18ac9cd2998a83b))
