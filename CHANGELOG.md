# Changelog

## [0.8.1](https://github.com/zkproofport/proofport-ai/compare/server-v0.8.0...server-v0.8.1) (2026-12-12)


### Bug Fixes

* **config:** pin circuits to c8607ef, the commit the monorepo gitlink names ([9053d10](https://github.com/zkproofport/proofport-ai/commit/9053d105bc7d803b4e5cb362bbc5f9264a1a1b03))

## [0.8.0](https://github.com/zkproofport/proofport-ai/compare/server-v0.7.0...server-v0.8.0) (2026-12-12)


### ⚠ BREAKING CHANGES

* name the chain network explicitly instead of reading it from the RPC URL

### Features

* **oprf:** staging network with a request proof; GIWA v2 on the AI path ([23ec792](https://github.com/zkproofport/proofport-ai/commit/23ec7923beca76f30eea670918ea14ec794a11a1))


### Bug Fixes

* name the chain network explicitly instead of reading it from the RPC URL ([7d70d0b](https://github.com/zkproofport/proofport-ai/commit/7d70d0b615937fa47015b04e59664448a3e13ed1))
* supported circuits use the server's verification chain ([97bbce1](https://github.com/zkproofport/proofport-ai/commit/97bbce10c2f6ab8a6e180aae3a20d14df9621081))


### Dependencies

* The following workspace dependencies were updated
  * devDependencies
    * @zkproofport-ai/mcp bumped from ^0.5.0 to ^0.5.1
    * @zkproofport-ai/sdk bumped from ^0.6.0 to ^0.6.1

## [0.7.0](https://github.com/zkproofport/proofport-ai/compare/server-v0.6.8...server-v0.7.0) (2026-11-20)


### ⚠ BREAKING CHANGES

* verifyProof takes the client config first, verifyProof(config, result, options), and checks a wallet proof against the OPRF environment of the service that config names.

### Features

* noir_js 1.0.0 / bb 6.0.0, OPRF nullifier, pinned circuits ([e349afb](https://github.com/zkproofport/proofport-ai/commit/e349afb95a1fb3fb734202e2ddedeee7a170b9db))
* OPRF circuits on core 0.4.0-beta.9 and circuits v3.0.0-rc.1 ([ccb3ba8](https://github.com/zkproofport/proofport-ai/commit/ccb3ba807c3450faecd05137fd83ea96ec93cd04))


### Bug Fixes

* keep the server running when the task store fails ([10028c4](https://github.com/zkproofport/proofport-ai/commit/10028c4dbf760a50342b0e4b4865d7390991279d))


### Dependencies

* The following workspace dependencies were updated
  * devDependencies
    * @zkproofport-ai/mcp bumped from ^0.4.10 to ^0.5.0
    * @zkproofport-ai/sdk bumped from ^0.5.8 to ^0.6.0

## [0.6.8](https://github.com/zkproofport/proofport-ai/compare/server-v0.6.7...server-v0.6.8) (2026-11-11)


### Bug Fixes

* **sdk:** declare @x402/svm, which the CDP wallet adapter loads ([4374b0c](https://github.com/zkproofport/proofport-ai/commit/4374b0cf8585a0e4defcb35f1eaa7b50b96a7df3))


### Dependencies

* The following workspace dependencies were updated
  * devDependencies
    * @zkproofport-ai/mcp bumped from ^0.4.9 to ^0.4.10
    * @zkproofport-ai/sdk bumped from ^0.5.7 to ^0.5.8

## [0.6.7](https://github.com/zkproofport/proofport-ai/compare/server-v0.6.6...server-v0.6.7) (2026-11-11)


### Bug Fixes

* **mcp:** wait for the device code's own expiry ([27f0ba5](https://github.com/zkproofport/proofport-ai/commit/27f0ba575a8b241151bd413cb1243e0de0256ddd))
* **oidc:** let the plain Google login accept a personal Gmail account ([bd6d91c](https://github.com/zkproofport/proofport-ai/commit/bd6d91c81468b9e9eefd5505ab05974d85afc158))


### Dependencies

* The following workspace dependencies were updated
  * devDependencies
    * @zkproofport-ai/mcp bumped from ^0.4.8 to ^0.4.9
    * @zkproofport-ai/sdk bumped from ^0.5.6 to ^0.5.7

## [0.6.6](https://github.com/zkproofport/proofport-ai/compare/server-v0.6.5...server-v0.6.6) (2026-11-02)


### Features

* **human-passport:** accept scores from the six chains Passport offers ([d049875](https://github.com/zkproofport/proofport-ai/commit/d0498758e2b0655eddd03eb308c4cb765dd12888))


### Dependencies

* The following workspace dependencies were updated
  * devDependencies
    * @zkproofport-ai/mcp bumped from ^0.4.7 to ^0.4.8
    * @zkproofport-ai/sdk bumped from ^0.5.5 to ^0.5.6

## [0.6.5](https://github.com/zkproofport/proofport-ai/compare/server-v0.6.4...server-v0.6.5) (2026-11-01)


### Features

* **human-passport:** read the score on the chain the request names ([3fe1b00](https://github.com/zkproofport/proofport-ai/commit/3fe1b00b3c5ad4b36f6ed3cc83005ec4ca6df9e7))


### Dependencies

* The following workspace dependencies were updated
  * devDependencies
    * @zkproofport-ai/mcp bumped from ^0.4.6 to ^0.4.7
    * @zkproofport-ai/sdk bumped from ^0.5.4 to ^0.5.5

## [0.6.4](https://github.com/zkproofport/proofport-ai/compare/server-v0.6.3...server-v0.6.4) (2026-10-30)


### Features

* **human-passport:** prove human_passport_score with the issuance found on Base ([59ae884](https://github.com/zkproofport/proofport-ai/commit/59ae88487c0dc026edde7c05e66f4296c03bd3a7))


### Dependencies

* The following workspace dependencies were updated
  * devDependencies
    * @zkproofport-ai/mcp bumped from ^0.4.5 to ^0.4.6
    * @zkproofport-ai/sdk bumped from ^0.5.3 to ^0.5.4

## [0.6.3](https://github.com/zkproofport/proofport-ai/compare/server-v0.6.2...server-v0.6.3) (2026-10-30)


### Features

* **country:** prove coinbase_country_attestation v2 with a signed statement ([87540ea](https://github.com/zkproofport/proofport-ai/commit/87540ea73241325dd74c8c73be4a5ff6986b192e))
* **sdk:** verify Coinbase Country v2 through @zkproofport-app/core 0.4.0-beta.3 ([6e1ac7d](https://github.com/zkproofport/proofport-ai/commit/6e1ac7d68fdfa0416874604ccd3fdfabbbe541ff))


### Dependencies

* The following workspace dependencies were updated
  * devDependencies
    * @zkproofport-ai/mcp bumped from ^0.4.4 to ^0.4.5
    * @zkproofport-ai/sdk bumped from ^0.5.2 to ^0.5.3

## [0.6.2](https://github.com/zkproofport/proofport-ai/compare/server-v0.6.1...server-v0.6.2) (2026-10-29)


### Features

* **mcp:** accept an EIP-712 action for coinbase_kyc ([5983956](https://github.com/zkproofport/proofport-ai/commit/598395679dab1248b33b4ce91d5798427d297c58))
* **sdk:** verify Coinbase KYC v2 through @zkproofport-app/core 0.4.0-beta.1 ([3d8047f](https://github.com/zkproofport/proofport-ai/commit/3d8047f7dbcda1d4b02133b4a64845e24851fbc9))


### Dependencies

* The following workspace dependencies were updated
  * devDependencies
    * @zkproofport-ai/mcp bumped from ^0.4.3 to ^0.4.4
    * @zkproofport-ai/sdk bumped from ^0.5.1 to ^0.5.2

## [0.6.1](https://github.com/zkproofport/proofport-ai/compare/server-v0.6.0...server-v0.6.1) (2026-10-29)


### Features

* **coinbase:** prove coinbase_attestation v2 with a Cloud KMS signed statement ([85dc84a](https://github.com/zkproofport/proofport-ai/commit/85dc84af0a968e82f104a6cef38ceaa8aa7cfb43))
* **oidc:** sign the provider-key statement before proving ([fd661d1](https://github.com/zkproofport/proofport-ai/commit/fd661d15d732d00f5e0fc6fc8225606dcceefbfa))
* **sdk:** move to @zkproofport-app/core 0.4.0-beta.0 ([d91cca1](https://github.com/zkproofport/proofport-ai/commit/d91cca120136333e0acd468331cbed568b4c436c))


### Bug Fixes

* **deploy:** list the circuit id beside each artifact for the pinned manifest ([dfa3c53](https://github.com/zkproofport/proofport-ai/commit/dfa3c534c8be9ea7d6af68816e98aeecff15179b))
* **server:** keep core-pinned verifiers over an older circuits release ([57b911a](https://github.com/zkproofport/proofport-ai/commit/57b911abd76d2cee6eb22017e6658c558f1f5ac4))


### Refactoring

* **statement:** share the KMS statement signer between circuits ([fcd4254](https://github.com/zkproofport/proofport-ai/commit/fcd4254b5e76453a876897a2f04b3096b1ef5685))


### Dependencies

* The following workspace dependencies were updated
  * devDependencies
    * @zkproofport-ai/mcp bumped from ^0.4.2 to ^0.4.3
    * @zkproofport-ai/sdk bumped from ^0.5.0 to ^0.5.1

## [0.6.0](https://github.com/zkproofport/proofport-ai/compare/server-v0.5.0...server-v0.6.0) (2026-10-27)


### ⚠ BREAKING CHANGES

* **oidc:** build OIDC v2 inputs for the device flow

### Features

* **oidc:** build OIDC v2 inputs for the device flow ([a862521](https://github.com/zkproofport/proofport-ai/commit/a8625217301425c2526b52fbc6c7a4337e29f352))
* **verify:** verify OIDC v2 proofs through core 0.3.0 ([1a21bc1](https://github.com/zkproofport/proofport-ai/commit/1a21bc12fe0d43ae066848c6de0ebbf2452502e1))


### Bug Fixes

* **payment:** retry RPC errors while verifying a settled payment ([070be65](https://github.com/zkproofport/proofport-ai/commit/070be65d317fc04550b66839b079015b01b01c57))
* **sdk:** verify against core's pinned verifier, not the response's ([fb61861](https://github.com/zkproofport/proofport-ai/commit/fb61861051b63131b6bdf8fd8a9ef97ad5d1beb7))


### Dependencies

* The following workspace dependencies were updated
  * devDependencies
    * @zkproofport-ai/mcp bumped from ^0.4.1 to ^0.4.2
    * @zkproofport-ai/sdk bumped from ^0.4.1 to ^0.5.0

## [0.5.0](https://github.com/zkproofport/proofport-ai/compare/server-v0.4.0...server-v0.5.0) (2026-10-23)


### ⚠ BREAKING CHANGES

* prove with bb 4.2.0-aztecnr-rc.2 and noir_js 1.0.0-beta.19

### build

* prove with bb 4.2.0-aztecnr-rc.2 and noir_js 1.0.0-beta.19 ([85011a9](https://github.com/zkproofport/proofport-ai/commit/85011a91a88529fa779ee2f82ce81ff7d512fdbc))


### Features

* **deploy:** verify a revision on its own URL before it serves ([9f70af7](https://github.com/zkproofport/proofport-ai/commit/9f70af7e6232ea7919643defb36942738967496a))


### Bug Fixes

* **identity:** send transactions one request at a time ([e5094dc](https://github.com/zkproofport/proofport-ai/commit/e5094dc452d8ca93df49df37d8faad0afb99fee5)), closes [#30](https://github.com/zkproofport/proofport-ai/issues/30)


### Refactoring

* take circuit ids and verify from @zkproofport-app/core ([fde3f0f](https://github.com/zkproofport/proofport-ai/commit/fde3f0facec6cc0a60e0dc956edb3a38eb34dc65))


### Dependencies

* The following workspace dependencies were updated
  * devDependencies
    * @zkproofport-ai/mcp bumped from ^0.4.0 to ^0.4.1
    * @zkproofport-ai/sdk bumped from ^0.4.0 to ^0.4.1

## [0.4.0](https://github.com/zkproofport/proofport-ai/compare/server-v0.3.0...server-v0.4.0) (2026-10-13)


### ⚠ BREAKING CHANGES

* arc_eligibility is no longer a circuit, the arc-testnet and arc-testnet-nano payment networks are gone, and the MCP drops its Circle Gateway tools. Buyers pay from a private key (`key`) or a Coinbase CDP wallet (`cdp`); `walletFromCircle` and `pay_with: circle` are removed. The app SDK dependency moves to @zkproofport-app/sdk 0.4.0.

### Features

* remove Arc and the Circle payment wallet ([786c0b7](https://github.com/zkproofport/proofport-ai/commit/786c0b72d40cff49e2e5ae0276e348ca0d86be40))


### Bug Fixes

* **approval:** preserve signatures across wallet notifications ([58da692](https://github.com/zkproofport/proofport-ai/commit/58da6920e461e3cda0fc1e0d1d2a65fc3afb9a66))
* **approval:** reuse wallet sessions and accept numeric chain IDs ([8078bed](https://github.com/zkproofport/proofport-ai/commit/8078beddaa62e4efa3b6c4c4982e0e9bc9984a05))
* **approval:** synchronize wallet chains and expose session reset ([2c387e0](https://github.com/zkproofport/proofport-ai/commit/2c387e0b1a9c1bf65a1797f636c12e8c05c92aa7))
* **sdk:** retry a dropped connection to the GIWA explorer ([9f325dc](https://github.com/zkproofport/proofport-ai/commit/9f325dcc0ef7a79b924a9f5c5f2396c79e99d883))
* **server:** allow WalletConnect verification frames on approval pages ([b0f7a10](https://github.com/zkproofport/proofport-ai/commit/b0f7a10b30b2b083579e2a44c59cbb6b8272aab4))


### Dependencies

* The following workspace dependencies were updated
  * devDependencies
    * @zkproofport-ai/mcp bumped from ^0.3.0 to ^0.4.0
    * @zkproofport-ai/sdk bumped from ^0.3.0 to ^0.4.0

## [0.3.0](https://github.com/zkproofport/proofport-ai/compare/server-v0.2.12...server-v0.3.0) (2026-09-23)


### ⚠ BREAKING CHANGES

* Arc and GIWA action proof calls now pause for a human wallet signature instead of signing through the local attestation key. SDK callers must handle ActionApprovalRequiredError and resume the unchanged request.

### Features

* require human approval for action proofs ([09ad249](https://github.com/zkproofport/proofport-ai/commit/09ad24913c75534f2f549cd777e90db6f0723b7f))


### Bug Fixes

* fall back to PayAI for Base payment settlement ([38f9448](https://github.com/zkproofport/proofport-ai/commit/38f94485978586f0ec91e164c0989e775606c53c))
* publish this deployment's own name, not the mainnet one ([b1db65d](https://github.com/zkproofport/proofport-ai/commit/b1db65db5e1f8e0b7884f9ab62b7bfd711ae1207))


### Dependencies

* The following workspace dependencies were updated
  * devDependencies
    * @zkproofport-ai/mcp bumped from ^0.2.17 to ^0.3.0
    * @zkproofport-ai/sdk bumped from ^0.2.17 to ^0.3.0

## [0.2.12](https://github.com/zkproofport/proofport-ai/compare/server-v0.2.11...server-v0.2.12) (2026-09-22)


### Bug Fixes

* validate approved payments against actual signing domains ([72ca4d3](https://github.com/zkproofport/proofport-ai/commit/72ca4d361cb67c69a06b55e8d5246a782d952618))


### Dependencies

* The following workspace dependencies were updated
  * devDependencies
    * @zkproofport-ai/mcp bumped from ^0.2.16 to ^0.2.17
    * @zkproofport-ai/sdk bumped from ^0.2.16 to ^0.2.17

## [0.2.11](https://github.com/zkproofport/proofport-ai/compare/server-v0.2.10...server-v0.2.11) (2026-09-22)


### Bug Fixes

* separate payment owners and complete proof verification targets ([7ef4e18](https://github.com/zkproofport/proofport-ai/commit/7ef4e1863536ef30bebf2d923a975511d49f96ce))


### Dependencies

* The following workspace dependencies were updated
  * devDependencies
    * @zkproofport-ai/mcp bumped from ^0.2.15 to ^0.2.16
    * @zkproofport-ai/sdk bumped from ^0.2.15 to ^0.2.16

## [0.2.10](https://github.com/zkproofport/proofport-ai/compare/server-v0.2.9...server-v0.2.10) (2026-09-22)


### Bug Fixes

* synchronize proving, payments and multichain discovery ([49c7f8e](https://github.com/zkproofport/proofport-ai/commit/49c7f8e5de1131818e4b3112511e5d14c6c9b5f0))


### Dependencies

* The following workspace dependencies were updated
  * devDependencies
    * @zkproofport-ai/mcp bumped from ^0.2.14 to ^0.2.15
    * @zkproofport-ai/sdk bumped from ^0.2.14 to ^0.2.15

## [0.2.9](https://github.com/zkproofport/proofport-ai/compare/server-v0.2.8...server-v0.2.9) (2026-09-22)


### Bug Fixes

* prove and advertise every circuit this server supports ([95667a1](https://github.com/zkproofport/proofport-ai/commit/95667a16a4175010678cc5bcab09b910ecad0dfa))
* **sdk:** ship the per-circuit attester and nullifier tables ([816fbb6](https://github.com/zkproofport/proofport-ai/commit/816fbb677a95a335c87ae45aa772710df8fbe892))


### Dependencies

* The following workspace dependencies were updated
  * devDependencies
    * @zkproofport-ai/mcp bumped from ^0.2.13 to ^0.2.14
    * @zkproofport-ai/sdk bumped from ^0.2.13 to ^0.2.14

## [0.2.8](https://github.com/zkproofport/proofport-ai/compare/server-v0.2.7...server-v0.2.8) (2026-09-22)


### Features

* prove giwa_attestation, with an optional EIP-712 action ([0a21fb5](https://github.com/zkproofport/proofport-ai/commit/0a21fb5cc265ebfd6e95e01da2b30d4e7608a351))


### Bug Fixes

* **demo:** use released action SDK and MCP packages ([b8a2d6a](https://github.com/zkproofport/proofport-ai/commit/b8a2d6af948497cbce9d5cbbca09a6f056af9e3e))


### Dependencies

* The following workspace dependencies were updated
  * devDependencies
    * @zkproofport-ai/mcp bumped from ^0.2.12 to ^0.2.13
    * @zkproofport-ai/sdk bumped from ^0.2.12 to ^0.2.13

## [0.2.7](https://github.com/zkproofport/proofport-ai/compare/server-v0.2.6...server-v0.2.7) (2026-09-13)


### Bug Fixes

* **ci:** publish existing releases with supported Node and npm ([1caac98](https://github.com/zkproofport/proofport-ai/commit/1caac98ea305d6a4951fbe66435ec99c484dfe46))
* **demo:** match presentation action and expose actual npm installation ([6065239](https://github.com/zkproofport/proofport-ai/commit/6065239459300a6486e70adc08972e7a51ba6ca8))
* **demo:** preserve the user action through approval and proof ([b88e801](https://github.com/zkproofport/proofport-ai/commit/b88e8018de9d87e73e985e928bc6256df10ff39d))
* **demo:** resolve published ESM packages and pin verified npm runtime ([acbc338](https://github.com/zkproofport/proofport-ai/commit/acbc3385e265002a4b15fb58f35c5cfbff3034bb))
* **demo:** wait for verified Arc identity before showing prover readiness ([dc6ef7c](https://github.com/zkproofport/proofport-ai/commit/dc6ef7c9504c10ca575cc8c0bdbf546880040d5c))
* **deploy:** include workspace package metadata in prover images ([08d798d](https://github.com/zkproofport/proofport-ai/commit/08d798d2a8ef91fdad236466681bf4e0410d97a4))
* **sdk:** validate exact actions before both proof paths sign ([119779d](https://github.com/zkproofport/proofport-ai/commit/119779d513cf98e3540e73be6001642aeb781286))


### Dependencies

* The following workspace dependencies were updated
  * devDependencies
    * @zkproofport-ai/mcp bumped from ^0.2.11 to ^0.2.12
    * @zkproofport-ai/sdk bumped from ^0.2.11 to ^0.2.12

## [0.2.6](https://github.com/zkproofport/proofport-ai/compare/server-v0.2.5...server-v0.2.6) (2026-09-13)


### Features

* add circuit field to proof response, update OIDC mainnet verifier fallback ([0f397c4](https://github.com/zkproofport/proofport-ai/commit/0f397c42ef09fc5ca88746ac5ec4b99bd85534f2))
* add circuit/proofType to SDK ProveResponse and ProofResult types ([ef8d551](https://github.com/zkproofport/proofport-ai/commit/ef8d551cbaa78b0183bf7fc727dbb176e77d4320))
* add proofType to proof response (google_login, kyc, country, google_workspace, microsoft_365) ([2fbd43f](https://github.com/zkproofport/proofport-ai/commit/2fbd43f45b2730d52e2b48881c0a0f16f742b36e))
* **arc:** complete agent wallet staking and GCP prover discovery demo ([031afbf](https://github.com/zkproofport/proofport-ai/commit/031afbf13a670d48fc5d874aa061c0bdaa52388f))
* **aws/launch-instance:** wire production SG sg-008fce9e70a571259 ([62d9423](https://github.com/zkproofport/proofport-ai/commit/62d9423f6c97925b5e41775c9bc49f7c6ec0f36f))
* **aws:** launch-instance.sh — reproducible EC2 bootstrap launcher ([d96ea46](https://github.com/zkproofport/proofport-ai/commit/d96ea46f53339bc6fc4d868c68aa2f5c75cbdbd7))
* **dapp:** execute user instructions through a real Claude MCP agent ([747f57f](https://github.com/zkproofport/proofport-ai/commit/747f57f2b165c3590cdd5d9b5dfec539d85c69dc))
* **demo:** stream real CLI and MCP lifecycle beside staking steps ([d36d380](https://github.com/zkproofport/proofport-ai/commit/d36d38041ee27474c32990208786f862874f156a))
* dual-chain ERC-8004 identity (Ethereum + Base) with x402 always-on ([cb14e95](https://github.com/zkproofport/proofport-ai/commit/cb14e95ae1649f64da6b84cee5b1ace3b47e1309))
* support PAYMENT_MODE=disabled with requiresPayment flag in SDK and tests ([62706fb](https://github.com/zkproofport/proofport-ai/commit/62706fb8a244867fd94b937d3011c832b472ba94))
* take circuit ids from the SDK, and fix two defects it surfaced ([3bcc063](https://github.com/zkproofport/proofport-ai/commit/3bcc0630a514c4d1a3bd146f6994f7f0314f9c92))


### Bug Fixes

* add circuit and proofType fields to verify_proof tool params ([fdf2e93](https://github.com/zkproofport/proofport-ai/commit/fdf2e930552be8ec6a5bca80b7a4d88a92a424fb))
* add circuit and proofType to E2E encrypted proof response ([590a5c9](https://github.com/zkproofport/proofport-ai/commit/590a5c90d5e721ca25e205f86ec41d0903e70af8))
* always issue real nonce in 402 response regardless of payment mode ([a5aa1a8](https://github.com/zkproofport/proofport-ai/commit/a5aa1a8e175d1801682c2fc90d3bfa113c1b6f62))
* **aws/ec2-setup:** use --allowerasing to replace curl-minimal on AL2023 ([0d1d93f](https://github.com/zkproofport/proofport-ai/commit/0d1d93f7fad38b70f73daa1a03f5728eee253ee8))
* **aws/launch-instance:** cd into proofport-ai/aws (was: cd aws) ([2acf65a](https://github.com/zkproofport/proofport-ai/commit/2acf65a7d9ad2b4ceb1858119f8c449866660e18))
* **aws/launch-instance:** clone /opt/setup/proofport-ai as ec2-user ([bf38bea](https://github.com/zkproofport/proofport-ai/commit/bf38beac7e8cfb42caab4241fccb3e8867b4f639))
* **aws:** bootstrap Caddy via binary, clone repo for sibling files ([8e2f9ae](https://github.com/zkproofport/proofport-ai/commit/8e2f9ae2e2031042299025b9ae1210cbd9890652))
* **demo:** keep successful Claude completion free of failure errors ([4a5aa9b](https://github.com/zkproofport/proofport-ai/commit/4a5aa9b95a678ebe71f80a8e2888bbd14e705f99))
* **demo:** run built proof CLI without executable-bit dependency ([9040fcf](https://github.com/zkproofport/proofport-ai/commit/9040fcf52341290c81d58d6d7f99eb58f509d265))
* **deploy-blue-green:** stop owning Redis lifecycle (systemd handles it) ([8344fec](https://github.com/zkproofport/proofport-ai/commit/8344fec6b5358c9cbe1731e96b3d364af0dc2b9f))
* derive isTestnet from chainRpcUrl when paymentMode=disabled ([125010f](https://github.com/zkproofport/proofport-ai/commit/125010f25bb4e3de824b391c9e16de998af37647))
* **discovery:** publish accurate Arc KYC delegation integration guides ([6188d03](https://github.com/zkproofport/proofport-ai/commit/6188d03c22aab66cc42e0a2c4d1d1fdaad9efd01))
* **Dockerfile.enclave:** add curl to builder stage (bb write_vk needs it) ([b830796](https://github.com/zkproofport/proofport-ai/commit/b83079620abb133cda8d31d6f11028e5ac77bfa2))
* **Dockerfile.enclave:** pull bb from aztec image (GitHub release deleted) ([b8308d4](https://github.com/zkproofport/proofport-ai/commit/b8308d4ff475f2ff1ce9461ff7dbb61fdaa3c50e))
* **Dockerfile:** use aztecprotocol/aztec:1.0.0-nightly.20250723-amd64 for bb binary ([e2b36a0](https://github.com/zkproofport/proofport-ai/commit/e2b36a07749efd812e65ad740f691a7b00b423bb))
* explicit gas overrides for Ethereum mainnet TX + step logging ([6ff9b4f](https://github.com/zkproofport/proofport-ai/commit/6ff9b4f386a800329e29d0d7afe04e3e23239890))
* **mcp:** add repository field for npm OIDC provenance validation ([a8da8c3](https://github.com/zkproofport/proofport-ai/commit/a8da8c3f73dd49cdd01d9a79d9f7525ce0971e55))
* **prove:** pair the chain, its verifier and its rpc as one choice ([67ea3c9](https://github.com/zkproofport/proofport-ai/commit/67ea3c99c7a198fc05ef6f46629270c71d4974b5))
* publish Arc SDK and MCP through synchronized releases ([51d0bc3](https://github.com/zkproofport/proofport-ai/commit/51d0bc38a7d65ed7684675b49fd1e039f9a3a738))
* remove all payment/CDP code from SDK and MCP ([ee1c09d](https://github.com/zkproofport/proofport-ai/commit/ee1c09d23ac691f12f639ba5e9da9b44ebf52eb5))
* remove PAYMENT_KEY requirement from MCP CLI ([eeb5792](https://github.com/zkproofport/proofport-ai/commit/eeb57921e039757f77eb5f98a3195d4814e2bb14))
* **sdk/attestation:** retry tx-indexing race (public RPC 5-30s lag) ([57dde8d](https://github.com/zkproofport/proofport-ai/commit/57dde8d539aaf64cf496f29e775c042bade2b926))
* **sdk:** use base.drpc.org instead of mainnet.base.org (full history) ([bb02518](https://github.com/zkproofport/proofport-ai/commit/bb02518c7597f848168e52c381f30409d319e43f))
* sync verifier addresses regardless of paymentMode using chainRpcUrl ([1f8fcad](https://github.com/zkproofport/proofport-ai/commit/1f8fcad3f5488065a826a71ae5b2e2add1ca23a3))
* **test:** give the suite a connection pool it can close ([4713313](https://github.com/zkproofport/proofport-ai/commit/47133135d86c3bc636574f8a98714f106da31dab))
* update oidc_domain_attestation fallback verifier address on sepolia ([884808e](https://github.com/zkproofport/proofport-ai/commit/884808edf367fec53904aa3960eb2b85c1cc7723))
* update package-lock.json to sync with package.json ([1d49ffe](https://github.com/zkproofport/proofport-ai/commit/1d49ffe91a1d0fe8130291cd22e077bf24d9a2dc))
* use Artifact Registry image for bb binary (GitHub nightly release deleted) ([1ed4890](https://github.com/zkproofport/proofport-ai/commit/1ed4890c9fd5acfbaf53ce53aa9f286fa6aa2753))
* use canonical workspace lock and independent npm package versions ([c2b62fd](https://github.com/zkproofport/proofport-ai/commit/c2b62fd0da1c5422216cd5ec57e1845083e1fae5))
* use ECR bb-base image instead of GCP Artifact Registry ([155e9dc](https://github.com/zkproofport/proofport-ai/commit/155e9dcfba33f7d0f600e85f23ed400af6bb7e36))
* use X-Payment-Nonce (not X-Payment-TX) for challenge/retry detection ([593d9fe](https://github.com/zkproofport/proofport-ai/commit/593d9fe5ea852566a6824d75637b8d71c682713f))
* verification rpcUrl uses ethereumRpcUrl for Ethereum chains ([43e4f87](https://github.com/zkproofport/proofport-ai/commit/43e4f8765516133e21894a49507f0bda2aca9f95))
* verify_proof tests pass circuit/proofType fields + rpcUrl fix ([f353542](https://github.com/zkproofport/proofport-ai/commit/f35354268594c7893a622bc42d9fb52bf0494bad))


### Refactoring

* **aws:** strict scripts (no fallbacks) + workflow-friendly shape ([6f0de9f](https://github.com/zkproofport/proofport-ai/commit/6f0de9faf18c7e29370c7523fc6ace5b1fb65aae))


### Dependencies

* The following workspace dependencies were updated
  * devDependencies
    * @zkproofport-ai/mcp bumped from ^0.2.9 to ^0.2.11
    * @zkproofport-ai/sdk bumped from ^0.2.10 to ^0.2.11

## [0.2.5](https://github.com/zkproofport/proofport-ai/compare/server-v0.2.4...server-v0.2.5) (2026-03-24)


### Bug Fixes

* bump MCP dependency to @zkproofport-ai/sdk@0.2.4 ([c2ae9a7](https://github.com/zkproofport/proofport-ai/commit/c2ae9a729ca2d95a1368c03369945dd88b4b85be))
* **mcp:** bump @zkproofport-ai/sdk dependency to 0.2.4 ([650008d](https://github.com/zkproofport/proofport-ai/commit/650008ddaa2ed641b99c7563afaa497456c69c2c))
* **mcp:** update sdk dependency to 0.2.4 for multi-circuit extract ([34969fd](https://github.com/zkproofport/proofport-ai/commit/34969fd65705727b20608bc79ed67c021a4aa4a2))

## [0.2.4](https://github.com/zkproofport/proofport-ai/compare/server-v0.2.3...server-v0.2.4) (2026-03-24)


### Features

* multi-circuit extract functions, remove debug logs, fix errorReason check ([2861589](https://github.com/zkproofport/proofport-ai/commit/2861589fcf42936240009bb7441fbe3c45c6d645))


### Bug Fixes

* OIDC E2E test — remove provider for personal Gmail, add setup.ts symlink ([8245f7d](https://github.com/zkproofport/proofport-ai/commit/8245f7de75e4cb615809e70124b64265696cc1c9))

## [0.2.3](https://github.com/zkproofport/proofport-ai/compare/server-v0.2.2...server-v0.2.3) (2026-03-24)


### Features

* multi-circuit extract functions, remove debug logs, fix errorReason check ([e4202bc](https://github.com/zkproofport/proofport-ai/commit/e4202bc2719b4b24a60be6b25281d081212e1be6))


### Bug Fixes

* check errorReason before txHash in x402 settle response ([4d3f796](https://github.com/zkproofport/proofport-ai/commit/4d3f7962ccc4076981f972085a1868d516d94640))

## [0.2.2](https://github.com/zkproofport/proofport-ai/compare/server-v0.2.1...server-v0.2.2) (2026-03-24)


### Features

* add --device /dev/vsock to app container for enclave access ([d136ac5](https://github.com/zkproofport/proofport-ai/commit/d136ac5b93767885404057363bb349bfc291f362))
* add A2A task execution with Redis queue worker ([d4015c4](https://github.com/zkproofport/proofport-ai/commit/d4015c4d226749d6311e1220deaf125f00a95341))
* add active:true to ERC-8004 on-chain metadata ([3600e64](https://github.com/zkproofport/proofport-ai/commit/3600e64d847c1781ebe76c39c8081b5473abf3e2))
* add all status + signing endpoints to swagger docs ([e6fc245](https://github.com/zkproofport/proofport-ai/commit/e6fc2455d7c9f6f4585d143f2126005b97ca7c1e))
* add attestation URL buttons and QR to Telegram bot ([70ba6be](https://github.com/zkproofport/proofport-ai/commit/70ba6be71b5c5e001ca6a3878eb6e8b2cf8f724c))
* add automated A2A E2E test suite ([1cc17a7](https://github.com/zkproofport/proofport-ai/commit/1cc17a7f2a72de3b52644c3fac57c2a5af949e6a))
* add AWS EC2 Nitro Enclave deployment infrastructure ([b62a136](https://github.com/zkproofport/proofport-ai/commit/b62a1368d3d09644ed9a6b5ff69811aa47c26132))
* add bb CLI prover and on-chain verifier ([9958a1b](https://github.com/zkproofport/proofport-ai/commit/9958a1bc50fe28089568ac271da66677a4b0d411))
* add circuit artifact manager and input builder ([162ddf7](https://github.com/zkproofport/proofport-ai/commit/162ddf74ef7631a01443b61fffd0da6d5d663ea6))
* add comprehensive E2E test suites for all interfaces ([47afa7f](https://github.com/zkproofport/proofport-ai/commit/47afa7f1984815eb55e9b3a6348a2e892e7acd60))
* add CORS middleware and fix A2A discovery routes ([4b0947b](https://github.com/zkproofport/proofport-ai/commit/4b0947be22991bdc7fcaf0da6c6bb4bf5dfb6d6c))
* add device flow login to prove CLI (--login-google, --login-google-workspace, --login-microsoft-365) ([bf637e0](https://github.com/zkproofport/proofport-ai/commit/bf637e083550bee8709351bbf889eb67bf8ea2a9))
* add Docker test stack with a2a-ui and Phoenix ([78a6b6d](https://github.com/zkproofport/proofport-ai/commit/78a6b6d73af37eeb47e4778fd7022e439b8b4672))
* add Dockerfile.enclave for Nitro Enclave prover image ([195006f](https://github.com/zkproofport/proofport-ai/commit/195006fa6859d72afd4462765738f02673665f49))
* add E2E encryption for TEE blind relay proof generation ([f358ac4](https://github.com/zkproofport/proofport-ai/commit/f358ac4454ebe609146f76d6893fff3b859d49f2))
* add ERC-8004 discovery endpoints for 8004scan ([7aff3e3](https://github.com/zkproofport/proofport-ai/commit/7aff3e3c28179b7abf99106891fdb2b27306a5f5))
* add ERC-8004 identity registration and reputation ([8c36724](https://github.com/zkproofport/proofport-ai/commit/8c367249dc1f64e141a86caf6f3f4f491594e569))
* add ERC-8004 metadata fields for 8004scan compliance ([e473b37](https://github.com/zkproofport/proofport-ai/commit/e473b370f697cbba683c015b372e6792a4bf24de))
* add ERC-8128 agent auth middleware and free tier config ([b476a50](https://github.com/zkproofport/proofport-ai/commit/b476a50f5c63d969b73e6b2377735cceb5d083e0))
* add expiry info, JSON download, and expired message to verification pages ([6d376d3](https://github.com/zkproofport/proofport-ai/commit/6d376d313923255f65bafd0f804377e24a3cee08))
* add extractDomainFromPublicInputs, extractNullifierFromPublicInputs ([2243fd6](https://github.com/zkproofport/proofport-ai/commit/2243fd6ca7473cb1268fb5edb5b5205a6da04398))
* add get_guide tool and restructure guide/SKILL.md for local MCP ([de4d5f0](https://github.com/zkproofport/proofport-ai/commit/de4d5f05506bb03debaac938740f57aeb929d178))
* add Google Workspace & Microsoft 365 provider support ([e3e4985](https://github.com/zkproofport/proofport-ai/commit/e3e4985e227b261d1ab40ac5905fdaf6091cf5c5))
* add interim progress messages to Telegram bot ([0a4f25b](https://github.com/zkproofport/proofport-ai/commit/0a4f25bf25fe45d3e55b78f97586c3ae0949e4aa))
* add local stdio MCP server package with CDP wallet support ([ca5b2d7](https://github.com/zkproofport/proofport-ai/commit/ca5b2d7a68352b0dc99c7f934c9f7c2ee676c04e))
* add MCP server with StreamableHTTP transport ([2e29deb](https://github.com/zkproofport/proofport-ai/commit/2e29deb486b1416491b1d46e95fd9b1a084c3b36))
* add MCP web signing flow and discovery route updates ([3b64913](https://github.com/zkproofport/proofport-ai/commit/3b649131d3c7244e6a4fbcc53b076af366c53f5b))
* add multi-provider LLM chat endpoint (OpenAI + Gemini fallback) ([9e97638](https://github.com/zkproofport/proofport-ai/commit/9e976380eb5a6ece3d78057bfab982bf6af6301a))
* add named SSE step events for real-time progress reporting ([6a36abc](https://github.com/zkproofport/proofport-ai/commit/6a36abcbc86610a3bf274193fbe00ec038fc6856))
* add OIDC domain circuit support, simplify verify_proof API, add E2E tests ([33f7923](https://github.com/zkproofport/proofport-ai/commit/33f7923b78914eaab6354935ed45d5e94c9bc330))
* add OpenAI chat endpoint, x402 payment enforcement, verify_proof free ([8335834](https://github.com/zkproofport/proofport-ai/commit/8335834a00abe20d2953b474feafd34639e2af86))
* add OpenTelemetry tracing with Phoenix OTLP exporter ([e52fd72](https://github.com/zkproofport/proofport-ai/commit/e52fd727b0fef3360ee54fdf28f64d8fdc415391))
* add payment page for conversational x402 flow ([95df731](https://github.com/zkproofport/proofport-ai/commit/95df7319a2a764c771a71c5336bc24c746ac0757))
* add pino structured logger with redaction and pretty-print ([24081d4](https://github.com/zkproofport/proofport-ai/commit/24081d4352c13d704d9d7c1348a28c584279061c))
* add proof session routes with x402 guide and two-chain RPC ([82b9c73](https://github.com/zkproofport/proofport-ai/commit/82b9c73878c700e14237153f6ed9c46ad46cc522))
* add QR verification URL for proof results ([3c81087](https://github.com/zkproofport/proofport-ai/commit/3c81087af20338e9cf7bb1acc5e60091b67ef3e6))
* add RainbowKit payment page and wallet disconnect for Telegram bot ([3f05a65](https://github.com/zkproofport/proofport-ai/commit/3f05a651e604a06a9b5c6dfdbc112f703001befa))
* add Redis rate limiting and proof caching ([76d6098](https://github.com/zkproofport/proofport-ai/commit/76d6098fff3f57aa367cd91c09d8ab8d8e298ac2))
* add release-please for root server and show version in health endpoint ([040021a](https://github.com/zkproofport/proofport-ai/commit/040021a29b145439c4fb2a2f2dab5ae957f7e16c))
* add REST API routes and OpenAPI spec for GPT Actions ([d583500](https://github.com/zkproofport/proofport-ai/commit/d583500e159bde420f1dee7a8059441e0ccc990c))
* add Rust prover microservice with noir_rs ([b6d5f2f](https://github.com/zkproofport/proofport-ai/commit/b6d5f2f894c91e1bcc567662312f53288841bf0b))
* add supportedTrusts metadata for 8004scan TEE badge ([4ef2903](https://github.com/zkproofport/proofport-ai/commit/4ef29030565208a99a4d5d067df07a90d53466e0))
* add TEE attestation with COSE/CBOR validation ([442afaa](https://github.com/zkproofport/proofport-ai/commit/442afaab9521114bdd6dae461ea1974fd0f6d355))
* add TEE hardware detection and attestation generation ([4794c8b](https://github.com/zkproofport/proofport-ai/commit/4794c8bba9e74dac4a78963697fa23c2fb84b978))
* add TEE retry logic, fatal NSM attestation, CloudWatch logging ([0e07729](https://github.com/zkproofport/proofport-ai/commit/0e07729f6e7b8d1236b8783838b777c5b6ed80aa))
* add TEE ValidationRegistry integration for 8004scan badge ([2ef4850](https://github.com/zkproofport/proofport-ai/commit/2ef4850cde357e0496b6af6e3475ce44050f5902))
* add Telegram bot for ZKProofport Chat API ([97e1250](https://github.com/zkproofport/proofport-ai/commit/97e125094cbf9d3353bdb8a6be5c30849ccaa65a))
* add verification page, attestation endpoint, and discovery metadata ([d8dbdb3](https://github.com/zkproofport/proofport-ai/commit/d8dbdb3a18b190a85109d4b9ed03638dd8b8a87f))
* add vsock transport for Nitro Enclave communication ([e4dff4f](https://github.com/zkproofport/proofport-ai/commit/e4dff4f4dbaf2b68121f4798c6551ace7fd21c55))
* add web signing flow to A2A task worker ([8e16e11](https://github.com/zkproofport/proofport-ai/commit/8e16e111857bd2de1324fcc14caf8598108002d7))
* add web signing page improvements and Docker updates ([7d0e786](https://github.com/zkproofport/proofport-ai/commit/7d0e786f73e27ccd4426d367dd5a72a582da7d13))
* add web signing providers and sign page ([ca7c28e](https://github.com/zkproofport/proofport-ai/commit/ca7c28ebea2fd48b8405e72fd41eb49654887b35))
* add websiteUrl config for web service endpoint ([dec2ceb](https://github.com/zkproofport/proofport-ai/commit/dec2ceb92979b3a6ed0f9acce10aa319cba6371c))
* add x402 payment E2E test script ([9efdbe3](https://github.com/zkproofport/proofport-ai/commit/9efdbe31584736cc91de66f33c7996d4247b92c9))
* add x402 payment system with on-chain settlement ([3ab7815](https://github.com/zkproofport/proofport-ai/commit/3ab78151127cd4433026c33be23c310569cb2964))
* add x402Support and services to on-chain agent metadata ([cd0a3ad](https://github.com/zkproofport/proofport-ai/commit/cd0a3adfc1e87cd7229e11d3e03177b625b10f7c))
* **aws:** codify EC2 instance setup for spot instance recovery ([cdd4f82](https://github.com/zkproofport/proofport-ai/commit/cdd4f82941142cf8b4f496bf4106255ae62735ca))
* **bot:** replace raw URLs with HTML links, clean up message formatting ([fc84929](https://github.com/zkproofport/proofport-ai/commit/fc84929cceb8e186ad0a36874a4c288f644a6b12))
* centralize on-chain link enrichment in skillHandler ([366d69d](https://github.com/zkproofport/proofport-ai/commit/366d69dff561cb182333950493caf37afc044301))
* **e2e:** add coinbase_country and oidc_domain proof generation tests ([d055ec4](https://github.com/zkproofport/proofport-ai/commit/d055ec4bb6c0200c403b60c79f2eae343e6214e6))
* enable HTTPS with self-signed cert for Cloudflare Full SSL mode ([276873a](https://github.com/zkproofport/proofport-ai/commit/276873a4bd9275e2e4ab6e7f27d2f8b1cc4593b3))
* enhance bb prover with off-chain verification and source artifact downloads ([e40ba97](https://github.com/zkproofport/proofport-ai/commit/e40ba972f7e343457a6f850ca7c8537179a3e42e))
* extract params from natural language text in A2A message handler ([c38028b](https://github.com/zkproofport/proofport-ai/commit/c38028bc8113935f17d4cd37e847e69d44339bc8))
* extract unified skillHandler and flowManager ([8d84b75](https://github.com/zkproofport/proofport-ai/commit/8d84b75ae08a464a44a235377107b704f11895cc))
* **identity:** add categories to on-chain metadata ([00e5997](https://github.com/zkproofport/proofport-ai/commit/00e5997931d77aff702dad77d96a3c6367de7484))
* **identity:** add tags and tools/skills to on-chain ERC-8004 metadata ([271df35](https://github.com/zkproofport/proofport-ai/commit/271df35b10621a138fb3a82c40b60f33da573c6b))
* implement COSE_Sign1 cryptographic signature verification ([2be1da4](https://github.com/zkproofport/proofport-ai/commit/2be1da4554aaf3f29bb11d3de37185091d8993c2))
* implement full A2A v0.3 protocol compliance ([4ae22b0](https://github.com/zkproofport/proofport-ai/commit/4ae22b0f9d4b6c4913b5176fab4e7c28209fbd89))
* implement full AWS Nitro off-chain attestation verification ([df8e986](https://github.com/zkproofport/proofport-ai/commit/df8e98676b954084a7319411f20a5b26f8549390))
* implement real-time SSE streaming for chat completions ([e98d27d](https://github.com/zkproofport/proofport-ai/commit/e98d27da766f5b1a8f38c31f77d617ce71720c12))
* improve chat UX with CLI-style progress reporting ([4083e3f](https://github.com/zkproofport/proofport-ai/commit/4083e3f96691f9f338197e8763d365edece76b63))
* include payment tx BaseScan link in proof result ([35a8147](https://github.com/zkproofport/proofport-ai/commit/35a8147747e248c8bfce19e4862fc30d16068fe3))
* include proof and publicInputs in verify/attestation API responses ([adf7df4](https://github.com/zkproofport/proofport-ai/commit/adf7df49a8e2c60fcd95a0ff8a64ccca1d801413))
* integrate REST + chat routes with payment gate and swagger ([dc2c2a3](https://github.com/zkproofport/proofport-ai/commit/dc2c2a3105737adb39cd2a07a0554657eede2e93))
* integrate TEE provider into proof generation flow ([e3efcd3](https://github.com/zkproofport/proofport-ai/commit/e3efcd30ba1de798aa28fec0d8d8343c6a0302b2))
* **mcp:** add --silent flag to zkproofport-prove CLI ([7bd5df6](https://github.com/zkproofport/proofport-ai/commit/7bd5df6ff7b308c9c304e5bed727695bb9f3c054))
* **mcp:** add zkproofport-prove CLI for direct proof generation ([718adb7](https://github.com/zkproofport/proofport-ai/commit/718adb7031c164dfd31e985cd65307875e0443b7))
* remove 12-step manual guide, add blue-green zero-downtime deploy ([41d6315](https://github.com/zkproofport/proofport-ai/commit/41d6315b531b0153a4047f7c0a809f769f92ced8))
* replace direct USDC transfer with x402 facilitator (EIP-3009) ([238883f](https://github.com/zkproofport/proofport-ai/commit/238883f4ad25e57f8525a78470f34e282012bc3c))
* replace regex skill extraction with LLM tool-calling inference ([f0eefa7](https://github.com/zkproofport/proofport-ai/commit/f0eefa7493b95d6bcff941d0fb06300288180fe4))
* resolve all ERC-8004 best practices GAP items ([d7e371d](https://github.com/zkproofport/proofport-ai/commit/d7e371d009a1d79adcafd1168963064e0d5e7ac7))
* send proverToml to enclave instead of raw JSON params ([563cd60](https://github.com/zkproofport/proofport-ai/commit/563cd60560690ffc428364f8e85cdfe1e2ed5e07))
* send QR code image in Telegram bot after proof generation ([d6eb376](https://github.com/zkproofport/proofport-ai/commit/d6eb3760ea738f98db55d323d247c3a488499f88))
* separate TEE attestation page from verify page ([25a0a6d](https://github.com/zkproofport/proofport-ai/commit/25a0a6d142ef13e03f98290575f659637c7ca3ec))
* server-driven SDK config, rename to @zkproofport-ai/sdk, move CdpWalletSigner to SDK ([1d8ae53](https://github.com/zkproofport/proofport-ai/commit/1d8ae537b7c61caf95043d3f3778580cc6b8a100))
* **tee:** use TCP bridge for enclave vsock communication ([86fe186](https://github.com/zkproofport/proofport-ai/commit/86fe18674587dbf1641bf07dcb0c56fd12a38720))
* unified proof download endpoint with on-chain + attestation data ([6bce20b](https://github.com/zkproofport/proofport-ai/commit/6bce20b48e818c3b7c47032f8e0f9de1b0d8932f))


### Bug Fixes

* add --oracle_hash keccak to enclave bb prove command ([98c0aaf](https://github.com/zkproofport/proofport-ai/commit/98c0aaf8ce7d6b90940def89c5cd95f95e008849))
* add --restart unless-stopped to app container docker run ([cc4fbc4](https://github.com/zkproofport/proofport-ai/commit/cc4fbc4b329e073a68ce2f70514d753e068074fb))
* add diagnostic logging and fix silent error swallowing in metadata check ([01c2113](https://github.com/zkproofport/proofport-ai/commit/01c2113f83240af44c02eb88bb6a90c0d1e07c25))
* add explicit tool names to MCP to prevent agent hallucination ([7bb3f82](https://github.com/zkproofport/proofport-ai/commit/7bb3f829aa2274cd3d834e20dbddeb643d22a4f3))
* add granular staleness detection for A2A endpoint and agentType ([eac89ab](https://github.com/zkproofport/proofport-ai/commit/eac89abe2f4557d22157b4ee92d91b4537d56fee))
* add missing endpoints to OpenAPI spec ([77a7179](https://github.com/zkproofport/proofport-ai/commit/77a7179a85e2a50434cebce595cebc7f8cfa619c))
* add name and image to metadata update check ([23cdcaa](https://github.com/zkproofport/proofport-ai/commit/23cdcaa9fd72c37c83909c064e801e5ed24d6b95))
* add NONCE_EXPIRED to retryable errors in TEE validation ([6f428e7](https://github.com/zkproofport/proofport-ai/commit/6f428e7e298a37a6aa034287c663328480e0bd90))
* add OASF taxonomy value comparison to needsUpdate check ([e27d7a2](https://github.com/zkproofport/proofport-ai/commit/e27d7a208078335e0b088c579af136ae0e738cc8))
* add payment verification retry logic and ensure Redis on deploy ([6b11c3a](https://github.com/zkproofport/proofport-ai/commit/6b11c3afa1d498a751b32e941a0828cc5806ff83))
* add protocolVersions, securitySchemes to agent card and on-chain metadata ([d1d8acd](https://github.com/zkproofport/proofport-ai/commit/d1d8acd4760430e2a60087af2ad28351b21c9f58))
* add ProveInputs→CircuitParams conversion in enclave server ([3dffd6a](https://github.com/zkproofport/proofport-ai/commit/3dffd6a5c0531de0ebfa298f65af79c7f556046d))
* add retry and logging for TEE attestation failures ([b8d27e3](https://github.com/zkproofport/proofport-ai/commit/b8d27e3fe83729d62cf280c126e3600ea84d5e34))
* add retry with backoff for TEE validation RPC rate limits ([bea41e6](https://github.com/zkproofport/proofport-ai/commit/bea41e6d5e07b94899a26f5c5be2891ed5a175db))
* add SDK build stage to Dockerfile for oidc-inputs runtime dependency ([61cc489](https://github.com/zkproofport/proofport-ai/commit/61cc4894b52456001dfe2719236570ba0d4332fd))
* add timeouts and step logging to identity registration ([c1c4eca](https://github.com/zkproofport/proofport-ai/commit/c1c4ecadd5a21638b2cd48629ff790adb5da6f61))
* add totalSupply+ownerOf fallback and increase event scan range ([dcd3efe](https://github.com/zkproofport/proofport-ai/commit/dcd3efe1b3baa46b73ad7e0e901e0ed1d8aca167))
* add vsock-to-TCP bridge inside enclave for Node.js server ([b1f207c](https://github.com/zkproofport/proofport-ai/commit/b1f207c22ee97986b135e32a756f7ee9b5958147))
* add x402 payment gate to Chat API endpoint ([b289180](https://github.com/zkproofport/proofport-ai/commit/b2891804d8fe5122696a06d55d733d68024c7518))
* add x402 payment gate to chat endpoint ([fe8ebeb](https://github.com/zkproofport/proofport-ai/commit/fe8ebeb8a80415a995b06b5f6da23d29a266f6da))
* align ERC-8004 metadata with 8004scan validation spec ([ea06ff3](https://github.com/zkproofport/proofport-ai/commit/ea06ff3b426506844a45bd3605cd32b9cae777ce))
* allow CORS on discovery endpoints and return 200 on GET /mcp for 8004scan health checks ([d9c9a7d](https://github.com/zkproofport/proofport-ai/commit/d9c9a7deac5abbc39769c4895aeebae8628c4622))
* bring up loopback interface in enclave entrypoint ([420e4da](https://github.com/zkproofport/proofport-ai/commit/420e4da8d9aacb4100eaf157576a615a6cf4fe69))
* change A2A service endpoint to RPC URL and add agentType to metadata ([44b61bb](https://github.com/zkproofport/proofport-ai/commit/44b61bbff48567bcb85e837040be41d2c22f7c18))
* change web service endpoint to ai.zkproofport.app for domain verification ([2adedc5](https://github.com/zkproofport/proofport-ai/commit/2adedc5892c98a9fc356e0de245c5b183521c7a1))
* **ci:** remove lock file before install for cross-platform compat ([571d072](https://github.com/zkproofport/proofport-ai/commit/571d072f123b00a7f8270b772c4b59030c01f9d3))
* **ci:** replace full test suite with typecheck in publish workflow ([4039a96](https://github.com/zkproofport/proofport-ai/commit/4039a96408e1384fdc4a5c30a2850216a7326a98))
* **ci:** use npm install instead of npm ci for cross-platform deps ([a5bb497](https://github.com/zkproofport/proofport-ai/commit/a5bb49745769172439436b0312eedb3aa0caaa64))
* context flow resolution for text-inferred A2A skills ([13b0343](https://github.com/zkproofport/proofport-ai/commit/13b03435bc167142b9a39d0fe963b896855c1b25))
* convert Docker ARG to ENV for Next.js build ([8294829](https://github.com/zkproofport/proofport-ai/commit/8294829447cb88268a2bf01e5640ea681f3f1fba))
* convert keccak256 from git to local path dependency ([397df07](https://github.com/zkproofport/proofport-ai/commit/397df0779edca4365048c98531cd85a2dea9bc7f))
* copy public/ directory to Docker image for agent icon ([60f8c37](https://github.com/zkproofport/proofport-ai/commit/60f8c3732bd611bf824c358a4392ed697ebd8dd6))
* correct A2A/MCP endpoints and add securitySchemes for 8004scan service score ([edf93fc](https://github.com/zkproofport/proofport-ai/commit/edf93fc6d38c9cfb6879f015bd0b3339200b2060))
* detect empty registrations in needsUpdate check ([245a4ce](https://github.com/zkproofport/proofport-ai/commit/245a4ce7116286e6ca10bc451d5dcca843dc203c))
* detect OASF endpoint URL change for on-chain metadata update ([2338a84](https://github.com/zkproofport/proofport-ai/commit/2338a847e87e3677aedf63d6d917c0cc14c1852a))
* **docker:** use --ignore-scripts to avoid native module build failures ([e2b1ef3](https://github.com/zkproofport/proofport-ai/commit/e2b1ef31e9e4a25d2e2cd75d9741bca0f0680c7e))
* **e2e:** add gcloud OIDC fallback and increase test timeout ([5772087](https://github.com/zkproofport/proofport-ai/commit/57720875f042bb7140f3974ec3b0608b73062e89))
* enable allowHalfOpen on enclave TCP server and fix NSM helper path ([e36887d](https://github.com/zkproofport/proofport-ai/commit/e36887dded45426826fd288a151bfe50280eb296))
* enable MCP JSON response and improve metadata update detection ([8682ca2](https://github.com/zkproofport/proofport-ai/commit/8682ca2ea02fb1d20f849efcf20ceebd719e7c34))
* export CADDY_DOMAIN so caddy reload can resolve {$CADDY_DOMAIN} ([7f1712b](https://github.com/zkproofport/proofport-ai/commit/7f1712b367a822a9c9de50a25c908a4d183d3eb9))
* filter raw proof data from DSL, add QR codes for verify/receipt ([c392315](https://github.com/zkproofport/proofport-ai/commit/c392315034c436248dc5e8cf51c778b9bfdfced7))
* fix retry detection for RPC rate limit in TEE validation ([8824f5f](https://github.com/zkproofport/proofport-ai/commit/8824f5fc9f9f51ecaad1994b3fcb08e775449312))
* fix vsock bridge data race and entrypoint health check bug ([1267b4d](https://github.com/zkproofport/proofport-ai/commit/1267b4df6ede98ce43ef652a7c038254b8a4ffff))
* handle BigInt serialization in agent card JSON response ([c836662](https://github.com/zkproofport/proofport-ai/commit/c836662894ec3f3cf99363c1d5f94b37fc8313b5))
* handle expired sessions on signing and payment pages ([875791b](https://github.com/zkproofport/proofport-ai/commit/875791b242967e41aef763eceaa1ecbc5459f8eb))
* handle string publicInputs in verify_proof and add contract call error handling ([859fe46](https://github.com/zkproofport/proofport-ai/commit/859fe46d0d0b1e982325af87328d619058f18cec))
* **identity:** include tags in on-chain metadata, fix service field names ([dee34d8](https://github.com/zkproofport/proofport-ai/commit/dee34d8f9b7c24cb8c26b1e246f6d3c526a984ef))
* improve A2A streaming format and error handling for a2a-ui ([e1ebf6c](https://github.com/zkproofport/proofport-ai/commit/e1ebf6cc61af4d5dfcd8dd118573201dce0e55ed))
* improve LLM skill routing for generate_proof vs request_signing ([69fe73a](https://github.com/zkproofport/proofport-ai/commit/69fe73aabd6ed33a19f3f959125707b1d4de7245))
* include agentType in createMetadataUri serialization ([0662eb5](https://github.com/zkproofport/proofport-ai/commit/0662eb540611a4df5f9e181d89894161ecd7146f))
* include all keccak256 source files (keccak256.nr + tests.nr) ([cf54634](https://github.com/zkproofport/proofport-ai/commit/cf54634f179d868d5f4e139dccfbd24b4a1f2baf))
* include verification info in E2E encrypted proof response ([b4e11fb](https://github.com/zkproofport/proofport-ai/commit/b4e11fbf823893200f28b5a7fbe3fd1768dd4518))
* increase E2E test timeouts for remote endpoints ([a3da508](https://github.com/zkproofport/proofport-ai/commit/a3da5089672d3cb5427fb99a64ca74257091fd3d))
* increase getRegistration timeout from 30s to 120s ([173dd45](https://github.com/zkproofport/proofport-ai/commit/173dd45a0e53236006cd37aaf5bd3fa8f402a192))
* increase getRegistration timeout to 120s for mainnet token scan ([8bccc2d](https://github.com/zkproofport/proofport-ai/commit/8bccc2d02c18cd2ba9df43b0c922796bea9347b8))
* inline OIDC input logic into server, remove SDK runtime dependency from Dockerfile ([aff2526](https://github.com/zkproofport/proofport-ai/commit/aff2526a1a71647696b97f2f5999510a87a43fae))
* install cbor2 in enclave for NSM attestation helper ([9d65231](https://github.com/zkproofport/proofport-ai/commit/9d65231ef79d20423e1fefa08a4d8e001b7b1242))
* install noir_js inside Dockerfile.enclave (EC2 has no npm) ([1c12eb5](https://github.com/zkproofport/proofport-ai/commit/1c12eb5c3d5961ba57bff5a0de5dc94cbe4f69fa))
* make metadata update non-blocking to prevent startup timeout ([bbaaa41](https://github.com/zkproofport/proofport-ai/commit/bbaaa4149d8b56860c13b2b5280609ebd32f9ae7))
* make TEE attestation line conditional in system prompt ([513e276](https://github.com/zkproofport/proofport-ai/commit/513e2768c59ac788370654fc05df0e19b9c647ec))
* make TEE validation non-blocking to prevent startup hang ([2259ffa](https://github.com/zkproofport/proofport-ai/commit/2259ffac70be5c2e82e648d7fedfca5810abc04e))
* MCP payment gate only on tools/call, not initialize/tools/list ([2ce3b98](https://github.com/zkproofport/proofport-ai/commit/2ce3b98230e3bb47b9ba611c875d3bbacb09d3fb))
* **mcp:** remove broken CdpWalletSigner.create() call ([132896a](https://github.com/zkproofport/proofport-ai/commit/132896a720ff86d97cf711efa17f1a7c40a757e7))
* **mcp:** rename to zkproofport-mcp, add PAYMENT_KEY support, fix default URL ([3da6d49](https://github.com/zkproofport/proofport-ai/commit/3da6d491ff96588f02675900f18ac9cd2998a83b))
* mobile payment page connector.getChainId error ([a4a0b4e](https://github.com/zkproofport/proofport-ai/commit/a4a0b4e7730213e84eacdb6ee42ff563c97981cb))
* mobile signing page connector.getChainId error ([26e6290](https://github.com/zkproofport/proofport-ai/commit/26e6290064979ff518cceb65c375b569281c33d9))
* move download button handler to script scope for variable access ([cba7975](https://github.com/zkproofport/proofport-ai/commit/cba79755cfa39c7afa5b56d5c6ea86cbdd51ef5f))
* move enclave-server.ts into src/ so tsc compiles it ([76ab940](https://github.com/zkproofport/proofport-ai/commit/76ab9407b9c1b7ff3584aa4711922af67994c437))
* pass paymentFacilitator to A2A handler + unify verifier ABI ([0b69456](https://github.com/zkproofport/proofport-ai/commit/0b69456c404166f7c04f88e70e96fe184dfeed0c))
* payment gate per A2A method + swagger dynamic URL and A2A docs ([7ac4590](https://github.com/zkproofport/proofport-ai/commit/7ac4590a1311ae612b1e4d565445ca34f263befc))
* payment page balance check and error UX ([3a7418c](https://github.com/zkproofport/proofport-ai/commit/3a7418c9c2d1ab4c74327995a38421268bebdc77))
* persist countryList/isIncluded in signing record for country attestation ([194d4f9](https://github.com/zkproofport/proofport-ai/commit/194d4f9e0fa2bf462998d3d7bd3fc4fb9c08d701))
* prioritize event scan over ownerOf iteration for tokenId resolution ([3b74ae8](https://github.com/zkproofport/proofport-ai/commit/3b74ae855ad7a1505bcc4d6e049def2b5fb97322))
* proof cache missing attestation + sign-page SSR hydration ([27ad72e](https://github.com/zkproofport/proofport-ai/commit/27ad72e9ef063ca53bf77264870694c636fb4bb5))
* propagate tokenId to discovery endpoints via mutable ref ([adf5bca](https://github.com/zkproofport/proofport-ai/commit/adf5bca03e125711559b926983ddf1e66cfd78d8))
* proper tool_call_id tracking and safe history trimming ([e0662b9](https://github.com/zkproofport/proofport-ai/commit/e0662b93fd31cdc62726761be92928bb9ee38206))
* read tokenId from correct Transfer event topic index ([a749b1a](https://github.com/zkproofport/proofport-ai/commit/a749b1a9fe586a8047be4d0a2c091bbb48780f3e))
* remove backtick fences from system prompt and clean bot display ([ec7f83e](https://github.com/zkproofport/proofport-ai/commit/ec7f83e94c2be2684cab885d6e68e3c4e22e4308))
* remove code_examples from guide response ([d2b8e62](https://github.com/zkproofport/proofport-ai/commit/d2b8e62b3af66d4f8f3f69fc21220b8c83861a02))
* remove duplicate buttons from Telegram bot QR messages ([58dd1c2](https://github.com/zkproofport/proofport-ai/commit/58dd1c257a3d9f0eba99be9f055e7e5445d5d9cd))
* remove history trimming — store full conversation history ([6c56054](https://github.com/zkproofport/proofport-ai/commit/6c5605475ac9eb72c4c09225c8834147472db3e1))
* remove log truncation in examples, clean stale step refs in guide ([cad0fa4](https://github.com/zkproofport/proofport-ai/commit/cad0fa4f866ba7431a07f0f5fb70a3c3fbdcc39e))
* remove read-only flag from circuits volume mount ([98317ae](https://github.com/zkproofport/proofport-ai/commit/98317ae5502f22d370136efb8c7208be929572c1))
* replace hardcoded Sepolia references with paymentMode-driven chain config ([94461be](https://github.com/zkproofport/proofport-ai/commit/94461be703f267375852555556031d09b3aaec28))
* replace history trimming with hard session limit (100 messages) ([416b5e4](https://github.com/zkproofport/proofport-ai/commit/416b5e458237f52b8bb76772004fd9b2816e9bdc))
* resolve metadata update skip when Transfer event not found ([f35cd7d](https://github.com/zkproofport/proofport-ai/commit/f35cd7d41655a4627f1eb08e61ecfa2ef88c866b))
* resolve nonce conflict for sequential on-chain transactions ([d48e372](https://github.com/zkproofport/proofport-ai/commit/d48e372722cf4eba513f1cae7bb7e3fa6d5bc8a9))
* resolve scope/circuitId from signing record when not in args ([49d0d72](https://github.com/zkproofport/proofport-ai/commit/49d0d72e5cb7854b44c0f2ccd29f9c4378611c0d))
* resolve TEE test mocking and isolation issues ([e53dcb7](https://github.com/zkproofport/proofport-ai/commit/e53dcb7346e33a4b58dae63dc1037744d846bb4b))
* resolve TEE validation "Not authorized" by cross-registering on ValidationRegistry's Identity ([39cfea3](https://github.com/zkproofport/proofport-ai/commit/39cfea3d42d87d45255118c142d7c50c3e93b104))
* restore ExecStartPre for ECR login in systemd service ([8ad63cb](https://github.com/zkproofport/proofport-ai/commit/8ad63cb0ef5e2a42cc125d9ff4043669e46365ee))
* restore ssr: true to prevent connector getChainId error ([d38ba09](https://github.com/zkproofport/proofport-ai/commit/d38ba0965f408e120d095c6cc9500e98d04d7fa5))
* retry RPC on transient errors + preserve signing record on proof failure ([c2e65ec](https://github.com/zkproofport/proofport-ai/commit/c2e65ec25562d1c2dd98d2e50a844cab71621204))
* revert agentId to number type per ERC-8004 spec ([b1ad943](https://github.com/zkproofport/proofport-ai/commit/b1ad9439993a8a0008c5cdf0d84c3bf6c7478f71))
* rewrite NSM attestation ioctl for correct enclave attestation ([1ad0196](https://github.com/zkproofport/proofport-ai/commit/1ad0196dd2219a280c99e221b65bb2b7852c41a2))
* run ERC-8004 registration in background to avoid blocking startup ([c5f24c7](https://github.com/zkproofport/proofport-ai/commit/c5f24c78033832b461cc3dedd847ebb2e4f187dd))
* safe rolling history trim that preserves tool call pairs ([9dd83b6](https://github.com/zkproofport/proofport-ai/commit/9dd83b6854fb55d63a0fffd9d3afdba1e7a2f2a2))
* security hardening and session isolation for chat endpoint ([ca0f512](https://github.com/zkproofport/proofport-ai/commit/ca0f5129e8f6b7cdfa3e268b378951be7778218f))
* serialize protocolVersions, securitySchemes, security in createMetadataUri ([5c70626](https://github.com/zkproofport/proofport-ai/commit/5c706266fbe61198d3862496b17beccddd9e8bb9))
* set on-chain active flag via setMetadata to resolve WA080 conflict ([90d565c](https://github.com/zkproofport/proofport-ai/commit/90d565c8e60e4f652664ce42e03b70d00535758e))
* **sign-page:** use wallet chain instead of wagmi default for network check ([24172da](https://github.com/zkproofport/proofport-ai/commit/24172da00079280e3c00e1ccb05c4400da8807a2))
* simplify deliverable to plain URL for ACP evaluator ([77aaec3](https://github.com/zkproofport/proofport-ai/commit/77aaec3ef9fb1efee8cc9996401949d268cadbd6))
* skip server releases in npm-publish workflow gracefully ([c6e9cfe](https://github.com/zkproofport/proofport-ai/commit/c6e9cfee60a87535641067830869ba77e5bf5f19))
* split publicInputs into bytes32[] for on-chain verification ([d6eb376](https://github.com/zkproofport/proofport-ai/commit/d6eb3760ea738f98db55d323d247c3a488499f88))
* swagger A2A examples match handler shape + remove legacy test string ([b2b3c9e](https://github.com/zkproofport/proofport-ai/commit/b2b3c9e3f7225b349c26fb1f51ff5ef71ecfbe42))
* sync package-lock.json with workspace versions ([7a5adb1](https://github.com/zkproofport/proofport-ai/commit/7a5adb19bcb9fff663351248ba029d491bbf1f01))
* TEE public inputs + attestation in generate_proof response ([900c69d](https://github.com/zkproofport/proofport-ai/commit/900c69da15b1d66610bfd5889de56485969b8913))
* **tee:** fix enclave proof generation (SRS, VK path, proof output) ([e03ec02](https://github.com/zkproofport/proofport-ai/commit/e03ec028b1819b0e0998d415ec9abb43c1417edf))
* **tee:** include circuit source in Docker image for enclave build ([16e542c](https://github.com/zkproofport/proofport-ai/commit/16e542cdb96109c7dc1792c4cdbf6d074bc51b4d))
* **tests:** make nonce tests nitro-mode aware for staging E2E ([f310e62](https://github.com/zkproofport/proofport-ai/commit/f310e628f6c6abc4eb460a3de7e32e908691763d))
* unify step numbering to consistent 4-step flow in chat handler ([125e94b](https://github.com/zkproofport/proofport-ai/commit/125e94b7e88b668683ad7ca1843aedf8a9404842))
* update all failing unit tests to match current source behavior ([064f364](https://github.com/zkproofport/proofport-ai/commit/064f36442791680e2ab30b1262818d72f8be6fbf))
* update chatHandler and agentCard tests for enrichment refactor ([9d9724a](https://github.com/zkproofport/proofport-ai/commit/9d9724acd35e841fc2834e26161b907d38861cc2))
* update E2E tests for correct MCP tool schemas and timeout ([e8cf343](https://github.com/zkproofport/proofport-ai/commit/e8cf34361a9d99b2d2fdd056aeb17de9ae473dde))
* update ERC-8004 reputation to correct contract ABI ([9558a91](https://github.com/zkproofport/proofport-ai/commit/9558a919d5b0c2e895645a7dc5c3ec82c5159ad8))
* update proofRoutes OIDC validation for new payload format, rebuild SDK/MCP dist ([f934194](https://github.com/zkproofport/proofport-ai/commit/f9341943df79a5a8a7e5ff82a0c5d5811dd9ebc4))
* update unit tests for A2A streaming, worker, and chat changes ([63bad84](https://github.com/zkproofport/proofport-ai/commit/63bad840da7e61b934f32af04a39d1fabeac8f7a))
* update ValidationRegistry addresses to canonical in contracts.ts and docs ([369130b](https://github.com/zkproofport/proofport-ai/commit/369130b372fd17fd092da8502a2ef339b3cba350))
* USDC domain name per network and remove redundant x402 txused ([8e80b2a](https://github.com/zkproofport/proofport-ai/commit/8e80b2a8d7f910fc182d85117962d37d83ee5883))
* use .well-known/agent-card.json as A2A discovery endpoint per IA024 ([adee478](https://github.com/zkproofport/proofport-ai/commit/adee47827bd33042ec1df143400c91143cb497ce))
* use AGENT_TOKEN_ID env var to skip slow tokenId RPC scan on mainnet ([a814f79](https://github.com/zkproofport/proofport-ai/commit/a814f7993e89aaa4e630ed495e3d892329a60b88))
* use awslogs-stream instead of ECS-only awslogs-stream-prefix ([76bf9c7](https://github.com/zkproofport/proofport-ai/commit/76bf9c7465f5d2bd7b1b7c03801caf48a53091c7))
* use chainRpcUrl for on-chain verification (Base Sepolia not Mainnet) ([0a4f25b](https://github.com/zkproofport/proofport-ai/commit/0a4f25bf25fe45d3e55b78f97586c3ae0949e4aa))
* use correct bytes type for setMetadata/getMetadata ABI (fixes WA080) ([bde04be](https://github.com/zkproofport/proofport-ai/commit/bde04be23d3b85da4fbc757a75349924696dfc02))
* use ERC-721 Enumerable tokenOfOwnerByIndex for tokenId resolution ([e8103a4](https://github.com/zkproofport/proofport-ai/commit/e8103a472dec0d8de52b5752bb1c3cc8097f644a))
* use job.name for deliverable routing ([2603564](https://github.com/zkproofport/proofport-ai/commit/2603564db59a63c693a02413089ccba375f4bd37))
* use mainnet-capable x402 facilitator (x402.org is testnet-only) ([5eb1426](https://github.com/zkproofport/proofport-ai/commit/5eb1426b0ed2afb95b79831f3a9674e72fb9fdc7))
* use OASF object format {name, id} for skills and domains ([0a3f3a7](https://github.com/zkproofport/proofport-ai/commit/0a3f3a7bcf32e62f2e28079e7c179fb883888571))
* use raw EIP-1193 provider for wallet signing on sign/pay pages ([d39bf4c](https://github.com/zkproofport/proofport-ai/commit/d39bf4cec4491dc3c27664c3a9df613f2aaa6a47))
* use real bb prove when TEE_MODE=local instead of mock proof ([eebe738](https://github.com/zkproofport/proofport-ai/commit/eebe738b302419a3d3ac8080c42d19c1ea5835cf))
* use standard OASF taxonomy for skill and domain categories ([e1a7e2b](https://github.com/zkproofport/proofport-ai/commit/e1a7e2bc60d37c072c166b33e224b0bc508590f7))
* use string type for agentId in OASF agent.json registrations ([77313e6](https://github.com/zkproofport/proofport-ai/commit/77313e61d0bb20c9601cd52eb29bd6db868d7d30))
* use string type for tag param in ValidationRegistry ABI ([674b7bd](https://github.com/zkproofport/proofport-ai/commit/674b7bd8ae62d1566a2852d6cc23171ff5946459))
* validate nonce before plaintext rejection in nitro mode ([877501d](https://github.com/zkproofport/proofport-ai/commit/877501db014074300b9198b27ad382fa819715bf))
* wait for 2 block confirmations before validationResponse ([45f9fdc](https://github.com/zkproofport/proofport-ai/commit/45f9fdc1231243f29115e12205d7c493d261d66b))
* wallet address overflow on signing page ([39e8791](https://github.com/zkproofport/proofport-ai/commit/39e8791065579405a5e72c84d9873f274375bdd2))
* wire x402 payment recording middleware into request pipeline ([c45d107](https://github.com/zkproofport/proofport-ai/commit/c45d107614e593f2f92e45e296c0dd60bdd84583))
* wrap agent-registration.json in registrations array per ERC-8004 spec ([5168438](https://github.com/zkproofport/proofport-ai/commit/51684383b92edf4f8c324b21c9571cb7913c419b))


### Refactoring

* enforce TEE-only Prover.toml build, delete legacy code ([159bd1f](https://github.com/zkproofport/proofport-ai/commit/159bd1f0daef998802ece3a7089046619eaf06f9))
* **guide:** replace inline MCP docs with npm README reference ([81f16b9](https://github.com/zkproofport/proofport-ai/commit/81f16b9685abe87b69dec1b54b90e1c00742fba4))
* **guide:** update local_mcp_server to use npm package instead of git clone ([9fe1ca1](https://github.com/zkproofport/proofport-ai/commit/9fe1ca1df1e3064c36dcb508fb7db24f3388222b))
* improve A2A skill logging and move params to debug level ([732b0e3](https://github.com/zkproofport/proofport-ai/commit/732b0e3196f78861ec4062c568b5df1f64caac04))
* migrate A2A handler to skillHandler with LLM inference ([08dc693](https://github.com/zkproofport/proofport-ai/commit/08dc6937f4214b5a0e3a4d4caacbb80e88951dfd))
* migrate A2A to SDK, add flowGuidance, unify 5-step flow ([4ff52e8](https://github.com/zkproofport/proofport-ai/commit/4ff52e88847e74abf6f5eb2db5800189a5dad0a1))
* migrate REST, MCP, and chat to unified skillHandler ([2bcf2ba](https://github.com/zkproofport/proofport-ai/commit/2bcf2ba8304fe4661374e2cb1b8d8267d78a0039))
* move Chat payment from x402 gate to LLM-driven flow ([4ab1950](https://github.com/zkproofport/proofport-ai/commit/4ab195082df8e3910c3949c71eee0f7518f2f323))
* move JWT validation to TEE, SDK sends raw JWT + JWKS payload ([5ce0e7b](https://github.com/zkproofport/proofport-ai/commit/5ce0e7b2a344a3a6517fe0e9e192d48527c86539))
* move OIDC input preparation to SDK, server as blind relay ([1376007](https://github.com/zkproofport/proofport-ai/commit/1376007a4879e79443e6444c968ddd61ae1fe4d1))
* overhaul structured logging with action labels, ISO timestamps, and request tracing ([87a28a9](https://github.com/zkproofport/proofport-ai/commit/87a28a933ec61399de9240b3ac14a9e42df221a4))
* remove easRpcUrl/easGraphqlUrl from SDK config ([15b01c5](https://github.com/zkproofport/proofport-ai/commit/15b01c5203945a67beebd1d119461fc613558d3f))
* remove ethers dependency, use esbuild bundle for enclave ([5ee994c](https://github.com/zkproofport/proofport-ai/commit/5ee994c25a02566d6412581229a92bdb735c6aa1))
* remove NullifierRegistry and add runtime verifier address sync ([e7332ab](https://github.com/zkproofport/proofport-ai/commit/e7332abe37319f92d5048217c337e87b88c4eab2))
* remove unused createMetadataUri import ([6b13ca0](https://github.com/zkproofport/proofport-ai/commit/6b13ca0e0a203b442394734870fa9e994f4d7290))
* remove x402 HTTP middleware from all protocol routes ([ffa0df7](https://github.com/zkproofport/proofport-ai/commit/ffa0df7714e189bdc2434bb4cb780b185e358360))
* rename agent to proveragent.eth ([101ebd6](https://github.com/zkproofport/proofport-ai/commit/101ebd6dfe1a7c8aa6886f8f888f5a2197db3205))
* rename packages/client to sdk, mcp-server to mcp ([fcf1e4b](https://github.com/zkproofport/proofport-ai/commit/fcf1e4b4834ee59e194416c7223dbc5ee7a92e4f))
* rename proveragent.eth to proveragent.base.eth and add agent icon ([7e1a27b](https://github.com/zkproofport/proofport-ai/commit/7e1a27b8710f7cac8267107bb99641aa1dc67d3f))
* replace console calls with pino in identity, tee, and chat ([71e224c](https://github.com/zkproofport/proofport-ai/commit/71e224cf555274d7b58078d69dcaa98699441f54))
* replace console calls with pino in server and config ([59d11b9](https://github.com/zkproofport/proofport-ai/commit/59d11b9c2a6ef642ed48dc5d5020855a9ce4d423))
* replace console calls with pino in skills and payment ([3092072](https://github.com/zkproofport/proofport-ai/commit/309207263a2a508771e73fa85e931856fb28911f))
* replace nargo execute with noir_js for witness generation ([c5ca5bb](https://github.com/zkproofport/proofport-ai/commit/c5ca5bb9b5b2f0545b3fe29abe94e1cacfc65dc7))
* simplify A2A executor, MCP tools, and swagger for x402 flow ([9d8215b](https://github.com/zkproofport/proofport-ai/commit/9d8215b0d4bcdb02718bee98f0dcb2cc3b6a6435))
* simplify entry point, config, and skill handlers ([54d5fd8](https://github.com/zkproofport/proofport-ai/commit/54d5fd80ef2812125b8987f5620c7343022b5d5e))
* standardize agent name to proveragent.eth across source and tests ([78d5a63](https://github.com/zkproofport/proofport-ai/commit/78d5a6316ef09e707047bf7bc05d94583623bffd))
* standardize OpenAI Chat Completions response format ([d835231](https://github.com/zkproofport/proofport-ai/commit/d83523101a4e02584c7ff05daa0483edc30a9efe))
* update A2A, MCP, swagger for x402 payment protocol ([e4119c0](https://github.com/zkproofport/proofport-ai/commit/e4119c0cb02ec3f2b68efc65bbdd78525d1b9004))

## [0.1.7](https://github.com/zkproofport/proofport-ai/compare/server-v0.1.6...server-v0.1.7) (2026-03-16)


### Bug Fixes

* move enclave-server.ts into src/ so tsc compiles it ([76ab940](https://github.com/zkproofport/proofport-ai/commit/76ab9407b9c1b7ff3584aa4711922af67994c437))
* sync package-lock.json with workspace versions ([7a5adb1](https://github.com/zkproofport/proofport-ai/commit/7a5adb19bcb9fff663351248ba029d491bbf1f01))


### Refactoring

* enforce TEE-only Prover.toml build, delete legacy code ([159bd1f](https://github.com/zkproofport/proofport-ai/commit/159bd1f0daef998802ece3a7089046619eaf06f9))
* remove easRpcUrl/easGraphqlUrl from SDK config ([15b01c5](https://github.com/zkproofport/proofport-ai/commit/15b01c5203945a67beebd1d119461fc613558d3f))
* remove ethers dependency, use esbuild bundle for enclave ([5ee994c](https://github.com/zkproofport/proofport-ai/commit/5ee994c25a02566d6412581229a92bdb735c6aa1))

## [0.1.6](https://github.com/zkproofport/proofport-ai/compare/server-v0.1.5...server-v0.1.6) (2026-03-16)


### Bug Fixes

* add SDK build stage to Dockerfile for oidc-inputs runtime dependency ([61cc489](https://github.com/zkproofport/proofport-ai/commit/61cc4894b52456001dfe2719236570ba0d4332fd))
* inline OIDC input logic into server, remove SDK runtime dependency from Dockerfile ([aff2526](https://github.com/zkproofport/proofport-ai/commit/aff2526a1a71647696b97f2f5999510a87a43fae))


### Refactoring

* move OIDC input preparation to SDK, server as blind relay ([1376007](https://github.com/zkproofport/proofport-ai/commit/1376007a4879e79443e6444c968ddd61ae1fe4d1))

## [0.1.5](https://github.com/zkproofport/proofport-ai/compare/server-v0.1.4...server-v0.1.5) (2026-03-16)


### Features

* add OIDC domain circuit support, simplify verify_proof API, add E2E tests ([33f7923](https://github.com/zkproofport/proofport-ai/commit/33f7923b78914eaab6354935ed45d5e94c9bc330))


### Bug Fixes

* add protocolVersions, securitySchemes to agent card and on-chain metadata ([d1d8acd](https://github.com/zkproofport/proofport-ai/commit/d1d8acd4760430e2a60087af2ad28351b21c9f58))
* correct A2A/MCP endpoints and add securitySchemes for 8004scan service score ([edf93fc](https://github.com/zkproofport/proofport-ai/commit/edf93fc6d38c9cfb6879f015bd0b3339200b2060))
* serialize protocolVersions, securitySchemes, security in createMetadataUri ([5c70626](https://github.com/zkproofport/proofport-ai/commit/5c706266fbe61198d3862496b17beccddd9e8bb9))
* use OASF object format {name, id} for skills and domains ([0a3f3a7](https://github.com/zkproofport/proofport-ai/commit/0a3f3a7bcf32e62f2e28079e7c179fb883888571))

## [0.1.4](https://github.com/zkproofport/proofport-ai/compare/server-v0.1.3...server-v0.1.4) (2026-03-12)


### Features

* **mcp:** add --silent flag to zkproofport-prove CLI ([7bd5df6](https://github.com/zkproofport/proofport-ai/commit/7bd5df6ff7b308c9c304e5bed727695bb9f3c054))


### Bug Fixes

* add OASF taxonomy value comparison to needsUpdate check ([e27d7a2](https://github.com/zkproofport/proofport-ai/commit/e27d7a208078335e0b088c579af136ae0e738cc8))
* use standard OASF taxonomy for skill and domain categories ([e1a7e2b](https://github.com/zkproofport/proofport-ai/commit/e1a7e2bc60d37c072c166b33e224b0bc508590f7))

## [0.1.3](https://github.com/zkproofport/proofport-ai/compare/server-v0.1.2...server-v0.1.3) (2026-03-11)


### Bug Fixes

* **mcp:** remove broken CdpWalletSigner.create() call ([132896a](https://github.com/zkproofport/proofport-ai/commit/132896a720ff86d97cf711efa17f1a7c40a757e7))

## [0.1.2](https://github.com/zkproofport/proofport-ai/compare/server-v0.1.1...server-v0.1.2) (2026-03-11)


### Features

* **mcp:** add zkproofport-prove CLI for direct proof generation ([718adb7](https://github.com/zkproofport/proofport-ai/commit/718adb7031c164dfd31e985cd65307875e0443b7))


### Bug Fixes

* add diagnostic logging and fix silent error swallowing in metadata check ([01c2113](https://github.com/zkproofport/proofport-ai/commit/01c2113f83240af44c02eb88bb6a90c0d1e07c25))
* change web service endpoint to ai.zkproofport.app for domain verification ([2adedc5](https://github.com/zkproofport/proofport-ai/commit/2adedc5892c98a9fc356e0de245c5b183521c7a1))
* detect OASF endpoint URL change for on-chain metadata update ([2338a84](https://github.com/zkproofport/proofport-ai/commit/2338a847e87e3677aedf63d6d917c0cc14c1852a))
* enable MCP JSON response and improve metadata update detection ([8682ca2](https://github.com/zkproofport/proofport-ai/commit/8682ca2ea02fb1d20f849efcf20ceebd719e7c34))
* skip server releases in npm-publish workflow gracefully ([c6e9cfe](https://github.com/zkproofport/proofport-ai/commit/c6e9cfee60a87535641067830869ba77e5bf5f19))
* wrap agent-registration.json in registrations array per ERC-8004 spec ([5168438](https://github.com/zkproofport/proofport-ai/commit/51684383b92edf4f8c324b21c9571cb7913c419b))

## [0.1.1](https://github.com/zkproofport/proofport-ai/compare/server-v0.1.0...server-v0.1.1) (2026-03-10)


### Features

* add --device /dev/vsock to app container for enclave access ([d136ac5](https://github.com/zkproofport/proofport-ai/commit/d136ac5b93767885404057363bb349bfc291f362))
* add A2A task execution with Redis queue worker ([d4015c4](https://github.com/zkproofport/proofport-ai/commit/d4015c4d226749d6311e1220deaf125f00a95341))
* add active:true to ERC-8004 on-chain metadata ([3600e64](https://github.com/zkproofport/proofport-ai/commit/3600e64d847c1781ebe76c39c8081b5473abf3e2))
* add all status + signing endpoints to swagger docs ([e6fc245](https://github.com/zkproofport/proofport-ai/commit/e6fc2455d7c9f6f4585d143f2126005b97ca7c1e))
* add attestation URL buttons and QR to Telegram bot ([70ba6be](https://github.com/zkproofport/proofport-ai/commit/70ba6be71b5c5e001ca6a3878eb6e8b2cf8f724c))
* add automated A2A E2E test suite ([1cc17a7](https://github.com/zkproofport/proofport-ai/commit/1cc17a7f2a72de3b52644c3fac57c2a5af949e6a))
* add AWS EC2 Nitro Enclave deployment infrastructure ([b62a136](https://github.com/zkproofport/proofport-ai/commit/b62a1368d3d09644ed9a6b5ff69811aa47c26132))
* add bb CLI prover and on-chain verifier ([9958a1b](https://github.com/zkproofport/proofport-ai/commit/9958a1bc50fe28089568ac271da66677a4b0d411))
* add circuit artifact manager and input builder ([162ddf7](https://github.com/zkproofport/proofport-ai/commit/162ddf74ef7631a01443b61fffd0da6d5d663ea6))
* add comprehensive E2E test suites for all interfaces ([47afa7f](https://github.com/zkproofport/proofport-ai/commit/47afa7f1984815eb55e9b3a6348a2e892e7acd60))
* add CORS middleware and fix A2A discovery routes ([4b0947b](https://github.com/zkproofport/proofport-ai/commit/4b0947be22991bdc7fcaf0da6c6bb4bf5dfb6d6c))
* add Docker test stack with a2a-ui and Phoenix ([78a6b6d](https://github.com/zkproofport/proofport-ai/commit/78a6b6d73af37eeb47e4778fd7022e439b8b4672))
* add Dockerfile.enclave for Nitro Enclave prover image ([195006f](https://github.com/zkproofport/proofport-ai/commit/195006fa6859d72afd4462765738f02673665f49))
* add E2E encryption for TEE blind relay proof generation ([f358ac4](https://github.com/zkproofport/proofport-ai/commit/f358ac4454ebe609146f76d6893fff3b859d49f2))
* add ERC-8004 discovery endpoints for 8004scan ([7aff3e3](https://github.com/zkproofport/proofport-ai/commit/7aff3e3c28179b7abf99106891fdb2b27306a5f5))
* add ERC-8004 identity registration and reputation ([8c36724](https://github.com/zkproofport/proofport-ai/commit/8c367249dc1f64e141a86caf6f3f4f491594e569))
* add ERC-8004 metadata fields for 8004scan compliance ([e473b37](https://github.com/zkproofport/proofport-ai/commit/e473b370f697cbba683c015b372e6792a4bf24de))
* add ERC-8128 agent auth middleware and free tier config ([b476a50](https://github.com/zkproofport/proofport-ai/commit/b476a50f5c63d969b73e6b2377735cceb5d083e0))
* add expiry info, JSON download, and expired message to verification pages ([6d376d3](https://github.com/zkproofport/proofport-ai/commit/6d376d313923255f65bafd0f804377e24a3cee08))
* add get_guide tool and restructure guide/SKILL.md for local MCP ([de4d5f0](https://github.com/zkproofport/proofport-ai/commit/de4d5f05506bb03debaac938740f57aeb929d178))
* add interim progress messages to Telegram bot ([0a4f25b](https://github.com/zkproofport/proofport-ai/commit/0a4f25bf25fe45d3e55b78f97586c3ae0949e4aa))
* add local stdio MCP server package with CDP wallet support ([ca5b2d7](https://github.com/zkproofport/proofport-ai/commit/ca5b2d7a68352b0dc99c7f934c9f7c2ee676c04e))
* add MCP server with StreamableHTTP transport ([2e29deb](https://github.com/zkproofport/proofport-ai/commit/2e29deb486b1416491b1d46e95fd9b1a084c3b36))
* add MCP web signing flow and discovery route updates ([3b64913](https://github.com/zkproofport/proofport-ai/commit/3b649131d3c7244e6a4fbcc53b076af366c53f5b))
* add multi-provider LLM chat endpoint (OpenAI + Gemini fallback) ([9e97638](https://github.com/zkproofport/proofport-ai/commit/9e976380eb5a6ece3d78057bfab982bf6af6301a))
* add named SSE step events for real-time progress reporting ([6a36abc](https://github.com/zkproofport/proofport-ai/commit/6a36abcbc86610a3bf274193fbe00ec038fc6856))
* add OpenAI chat endpoint, x402 payment enforcement, verify_proof free ([8335834](https://github.com/zkproofport/proofport-ai/commit/8335834a00abe20d2953b474feafd34639e2af86))
* add OpenTelemetry tracing with Phoenix OTLP exporter ([e52fd72](https://github.com/zkproofport/proofport-ai/commit/e52fd727b0fef3360ee54fdf28f64d8fdc415391))
* add payment page for conversational x402 flow ([95df731](https://github.com/zkproofport/proofport-ai/commit/95df7319a2a764c771a71c5336bc24c746ac0757))
* add pino structured logger with redaction and pretty-print ([24081d4](https://github.com/zkproofport/proofport-ai/commit/24081d4352c13d704d9d7c1348a28c584279061c))
* add proof session routes with x402 guide and two-chain RPC ([82b9c73](https://github.com/zkproofport/proofport-ai/commit/82b9c73878c700e14237153f6ed9c46ad46cc522))
* add QR verification URL for proof results ([3c81087](https://github.com/zkproofport/proofport-ai/commit/3c81087af20338e9cf7bb1acc5e60091b67ef3e6))
* add RainbowKit payment page and wallet disconnect for Telegram bot ([3f05a65](https://github.com/zkproofport/proofport-ai/commit/3f05a651e604a06a9b5c6dfdbc112f703001befa))
* add Redis rate limiting and proof caching ([76d6098](https://github.com/zkproofport/proofport-ai/commit/76d6098fff3f57aa367cd91c09d8ab8d8e298ac2))
* add release-please for root server and show version in health endpoint ([040021a](https://github.com/zkproofport/proofport-ai/commit/040021a29b145439c4fb2a2f2dab5ae957f7e16c))
* add REST API routes and OpenAPI spec for GPT Actions ([d583500](https://github.com/zkproofport/proofport-ai/commit/d583500e159bde420f1dee7a8059441e0ccc990c))
* add Rust prover microservice with noir_rs ([b6d5f2f](https://github.com/zkproofport/proofport-ai/commit/b6d5f2f894c91e1bcc567662312f53288841bf0b))
* add supportedTrusts metadata for 8004scan TEE badge ([4ef2903](https://github.com/zkproofport/proofport-ai/commit/4ef29030565208a99a4d5d067df07a90d53466e0))
* add TEE attestation with COSE/CBOR validation ([442afaa](https://github.com/zkproofport/proofport-ai/commit/442afaab9521114bdd6dae461ea1974fd0f6d355))
* add TEE hardware detection and attestation generation ([4794c8b](https://github.com/zkproofport/proofport-ai/commit/4794c8bba9e74dac4a78963697fa23c2fb84b978))
* add TEE retry logic, fatal NSM attestation, CloudWatch logging ([0e07729](https://github.com/zkproofport/proofport-ai/commit/0e07729f6e7b8d1236b8783838b777c5b6ed80aa))
* add TEE ValidationRegistry integration for 8004scan badge ([2ef4850](https://github.com/zkproofport/proofport-ai/commit/2ef4850cde357e0496b6af6e3475ce44050f5902))
* add Telegram bot for ZKProofport Chat API ([97e1250](https://github.com/zkproofport/proofport-ai/commit/97e125094cbf9d3353bdb8a6be5c30849ccaa65a))
* add verification page, attestation endpoint, and discovery metadata ([d8dbdb3](https://github.com/zkproofport/proofport-ai/commit/d8dbdb3a18b190a85109d4b9ed03638dd8b8a87f))
* add vsock transport for Nitro Enclave communication ([e4dff4f](https://github.com/zkproofport/proofport-ai/commit/e4dff4f4dbaf2b68121f4798c6551ace7fd21c55))
* add web signing flow to A2A task worker ([8e16e11](https://github.com/zkproofport/proofport-ai/commit/8e16e111857bd2de1324fcc14caf8598108002d7))
* add web signing page improvements and Docker updates ([7d0e786](https://github.com/zkproofport/proofport-ai/commit/7d0e786f73e27ccd4426d367dd5a72a582da7d13))
* add web signing providers and sign page ([ca7c28e](https://github.com/zkproofport/proofport-ai/commit/ca7c28ebea2fd48b8405e72fd41eb49654887b35))
* add websiteUrl config for web service endpoint ([dec2ceb](https://github.com/zkproofport/proofport-ai/commit/dec2ceb92979b3a6ed0f9acce10aa319cba6371c))
* add x402 payment E2E test script ([9efdbe3](https://github.com/zkproofport/proofport-ai/commit/9efdbe31584736cc91de66f33c7996d4247b92c9))
* add x402 payment system with on-chain settlement ([3ab7815](https://github.com/zkproofport/proofport-ai/commit/3ab78151127cd4433026c33be23c310569cb2964))
* add x402Support and services to on-chain agent metadata ([cd0a3ad](https://github.com/zkproofport/proofport-ai/commit/cd0a3adfc1e87cd7229e11d3e03177b625b10f7c))
* **aws:** codify EC2 instance setup for spot instance recovery ([cdd4f82](https://github.com/zkproofport/proofport-ai/commit/cdd4f82941142cf8b4f496bf4106255ae62735ca))
* **bot:** replace raw URLs with HTML links, clean up message formatting ([fc84929](https://github.com/zkproofport/proofport-ai/commit/fc84929cceb8e186ad0a36874a4c288f644a6b12))
* centralize on-chain link enrichment in skillHandler ([366d69d](https://github.com/zkproofport/proofport-ai/commit/366d69dff561cb182333950493caf37afc044301))
* enable HTTPS with self-signed cert for Cloudflare Full SSL mode ([276873a](https://github.com/zkproofport/proofport-ai/commit/276873a4bd9275e2e4ab6e7f27d2f8b1cc4593b3))
* enhance bb prover with off-chain verification and source artifact downloads ([e40ba97](https://github.com/zkproofport/proofport-ai/commit/e40ba972f7e343457a6f850ca7c8537179a3e42e))
* extract params from natural language text in A2A message handler ([c38028b](https://github.com/zkproofport/proofport-ai/commit/c38028bc8113935f17d4cd37e847e69d44339bc8))
* extract unified skillHandler and flowManager ([8d84b75](https://github.com/zkproofport/proofport-ai/commit/8d84b75ae08a464a44a235377107b704f11895cc))
* **identity:** add categories to on-chain metadata ([00e5997](https://github.com/zkproofport/proofport-ai/commit/00e5997931d77aff702dad77d96a3c6367de7484))
* **identity:** add tags and tools/skills to on-chain ERC-8004 metadata ([271df35](https://github.com/zkproofport/proofport-ai/commit/271df35b10621a138fb3a82c40b60f33da573c6b))
* implement COSE_Sign1 cryptographic signature verification ([2be1da4](https://github.com/zkproofport/proofport-ai/commit/2be1da4554aaf3f29bb11d3de37185091d8993c2))
* implement full A2A v0.3 protocol compliance ([4ae22b0](https://github.com/zkproofport/proofport-ai/commit/4ae22b0f9d4b6c4913b5176fab4e7c28209fbd89))
* implement full AWS Nitro off-chain attestation verification ([df8e986](https://github.com/zkproofport/proofport-ai/commit/df8e98676b954084a7319411f20a5b26f8549390))
* implement real-time SSE streaming for chat completions ([e98d27d](https://github.com/zkproofport/proofport-ai/commit/e98d27da766f5b1a8f38c31f77d617ce71720c12))
* improve chat UX with CLI-style progress reporting ([4083e3f](https://github.com/zkproofport/proofport-ai/commit/4083e3f96691f9f338197e8763d365edece76b63))
* include payment tx BaseScan link in proof result ([35a8147](https://github.com/zkproofport/proofport-ai/commit/35a8147747e248c8bfce19e4862fc30d16068fe3))
* include proof and publicInputs in verify/attestation API responses ([adf7df4](https://github.com/zkproofport/proofport-ai/commit/adf7df49a8e2c60fcd95a0ff8a64ccca1d801413))
* integrate REST + chat routes with payment gate and swagger ([dc2c2a3](https://github.com/zkproofport/proofport-ai/commit/dc2c2a3105737adb39cd2a07a0554657eede2e93))
* integrate TEE provider into proof generation flow ([e3efcd3](https://github.com/zkproofport/proofport-ai/commit/e3efcd30ba1de798aa28fec0d8d8343c6a0302b2))
* remove 12-step manual guide, add blue-green zero-downtime deploy ([41d6315](https://github.com/zkproofport/proofport-ai/commit/41d6315b531b0153a4047f7c0a809f769f92ced8))
* replace direct USDC transfer with x402 facilitator (EIP-3009) ([238883f](https://github.com/zkproofport/proofport-ai/commit/238883f4ad25e57f8525a78470f34e282012bc3c))
* replace regex skill extraction with LLM tool-calling inference ([f0eefa7](https://github.com/zkproofport/proofport-ai/commit/f0eefa7493b95d6bcff941d0fb06300288180fe4))
* resolve all ERC-8004 best practices GAP items ([d7e371d](https://github.com/zkproofport/proofport-ai/commit/d7e371d009a1d79adcafd1168963064e0d5e7ac7))
* send proverToml to enclave instead of raw JSON params ([563cd60](https://github.com/zkproofport/proofport-ai/commit/563cd60560690ffc428364f8e85cdfe1e2ed5e07))
* send QR code image in Telegram bot after proof generation ([d6eb376](https://github.com/zkproofport/proofport-ai/commit/d6eb3760ea738f98db55d323d247c3a488499f88))
* separate TEE attestation page from verify page ([25a0a6d](https://github.com/zkproofport/proofport-ai/commit/25a0a6d142ef13e03f98290575f659637c7ca3ec))
* server-driven SDK config, rename to @zkproofport-ai/sdk, move CdpWalletSigner to SDK ([1d8ae53](https://github.com/zkproofport/proofport-ai/commit/1d8ae537b7c61caf95043d3f3778580cc6b8a100))
* **tee:** use TCP bridge for enclave vsock communication ([86fe186](https://github.com/zkproofport/proofport-ai/commit/86fe18674587dbf1641bf07dcb0c56fd12a38720))
* unified proof download endpoint with on-chain + attestation data ([6bce20b](https://github.com/zkproofport/proofport-ai/commit/6bce20b48e818c3b7c47032f8e0f9de1b0d8932f))


### Bug Fixes

* add --oracle_hash keccak to enclave bb prove command ([98c0aaf](https://github.com/zkproofport/proofport-ai/commit/98c0aaf8ce7d6b90940def89c5cd95f95e008849))
* add explicit tool names to MCP to prevent agent hallucination ([7bb3f82](https://github.com/zkproofport/proofport-ai/commit/7bb3f829aa2274cd3d834e20dbddeb643d22a4f3))
* add granular staleness detection for A2A endpoint and agentType ([eac89ab](https://github.com/zkproofport/proofport-ai/commit/eac89abe2f4557d22157b4ee92d91b4537d56fee))
* add missing endpoints to OpenAPI spec ([77a7179](https://github.com/zkproofport/proofport-ai/commit/77a7179a85e2a50434cebce595cebc7f8cfa619c))
* add name and image to metadata update check ([23cdcaa](https://github.com/zkproofport/proofport-ai/commit/23cdcaa9fd72c37c83909c064e801e5ed24d6b95))
* add NONCE_EXPIRED to retryable errors in TEE validation ([6f428e7](https://github.com/zkproofport/proofport-ai/commit/6f428e7e298a37a6aa034287c663328480e0bd90))
* add payment verification retry logic and ensure Redis on deploy ([6b11c3a](https://github.com/zkproofport/proofport-ai/commit/6b11c3afa1d498a751b32e941a0828cc5806ff83))
* add retry and logging for TEE attestation failures ([b8d27e3](https://github.com/zkproofport/proofport-ai/commit/b8d27e3fe83729d62cf280c126e3600ea84d5e34))
* add retry with backoff for TEE validation RPC rate limits ([bea41e6](https://github.com/zkproofport/proofport-ai/commit/bea41e6d5e07b94899a26f5c5be2891ed5a175db))
* add timeouts and step logging to identity registration ([c1c4eca](https://github.com/zkproofport/proofport-ai/commit/c1c4ecadd5a21638b2cd48629ff790adb5da6f61))
* add totalSupply+ownerOf fallback and increase event scan range ([dcd3efe](https://github.com/zkproofport/proofport-ai/commit/dcd3efe1b3baa46b73ad7e0e901e0ed1d8aca167))
* add x402 payment gate to Chat API endpoint ([b289180](https://github.com/zkproofport/proofport-ai/commit/b2891804d8fe5122696a06d55d733d68024c7518))
* add x402 payment gate to chat endpoint ([fe8ebeb](https://github.com/zkproofport/proofport-ai/commit/fe8ebeb8a80415a995b06b5f6da23d29a266f6da))
* align ERC-8004 metadata with 8004scan validation spec ([ea06ff3](https://github.com/zkproofport/proofport-ai/commit/ea06ff3b426506844a45bd3605cd32b9cae777ce))
* allow CORS on discovery endpoints and return 200 on GET /mcp for 8004scan health checks ([d9c9a7d](https://github.com/zkproofport/proofport-ai/commit/d9c9a7deac5abbc39769c4895aeebae8628c4622))
* change A2A service endpoint to RPC URL and add agentType to metadata ([44b61bb](https://github.com/zkproofport/proofport-ai/commit/44b61bbff48567bcb85e837040be41d2c22f7c18))
* **ci:** remove lock file before install for cross-platform compat ([571d072](https://github.com/zkproofport/proofport-ai/commit/571d072f123b00a7f8270b772c4b59030c01f9d3))
* **ci:** replace full test suite with typecheck in publish workflow ([4039a96](https://github.com/zkproofport/proofport-ai/commit/4039a96408e1384fdc4a5c30a2850216a7326a98))
* **ci:** use npm install instead of npm ci for cross-platform deps ([a5bb497](https://github.com/zkproofport/proofport-ai/commit/a5bb49745769172439436b0312eedb3aa0caaa64))
* context flow resolution for text-inferred A2A skills ([13b0343](https://github.com/zkproofport/proofport-ai/commit/13b03435bc167142b9a39d0fe963b896855c1b25))
* convert Docker ARG to ENV for Next.js build ([8294829](https://github.com/zkproofport/proofport-ai/commit/8294829447cb88268a2bf01e5640ea681f3f1fba))
* convert keccak256 from git to local path dependency ([397df07](https://github.com/zkproofport/proofport-ai/commit/397df0779edca4365048c98531cd85a2dea9bc7f))
* copy public/ directory to Docker image for agent icon ([60f8c37](https://github.com/zkproofport/proofport-ai/commit/60f8c3732bd611bf824c358a4392ed697ebd8dd6))
* detect empty registrations in needsUpdate check ([245a4ce](https://github.com/zkproofport/proofport-ai/commit/245a4ce7116286e6ca10bc451d5dcca843dc203c))
* **docker:** use --ignore-scripts to avoid native module build failures ([e2b1ef3](https://github.com/zkproofport/proofport-ai/commit/e2b1ef31e9e4a25d2e2cd75d9741bca0f0680c7e))
* export CADDY_DOMAIN so caddy reload can resolve {$CADDY_DOMAIN} ([7f1712b](https://github.com/zkproofport/proofport-ai/commit/7f1712b367a822a9c9de50a25c908a4d183d3eb9))
* filter raw proof data from DSL, add QR codes for verify/receipt ([c392315](https://github.com/zkproofport/proofport-ai/commit/c392315034c436248dc5e8cf51c778b9bfdfced7))
* fix retry detection for RPC rate limit in TEE validation ([8824f5f](https://github.com/zkproofport/proofport-ai/commit/8824f5fc9f9f51ecaad1994b3fcb08e775449312))
* handle BigInt serialization in agent card JSON response ([c836662](https://github.com/zkproofport/proofport-ai/commit/c836662894ec3f3cf99363c1d5f94b37fc8313b5))
* handle expired sessions on signing and payment pages ([875791b](https://github.com/zkproofport/proofport-ai/commit/875791b242967e41aef763eceaa1ecbc5459f8eb))
* handle string publicInputs in verify_proof and add contract call error handling ([859fe46](https://github.com/zkproofport/proofport-ai/commit/859fe46d0d0b1e982325af87328d619058f18cec))
* **identity:** include tags in on-chain metadata, fix service field names ([dee34d8](https://github.com/zkproofport/proofport-ai/commit/dee34d8f9b7c24cb8c26b1e246f6d3c526a984ef))
* improve A2A streaming format and error handling for a2a-ui ([e1ebf6c](https://github.com/zkproofport/proofport-ai/commit/e1ebf6cc61af4d5dfcd8dd118573201dce0e55ed))
* improve LLM skill routing for generate_proof vs request_signing ([69fe73a](https://github.com/zkproofport/proofport-ai/commit/69fe73aabd6ed33a19f3f959125707b1d4de7245))
* include agentType in createMetadataUri serialization ([0662eb5](https://github.com/zkproofport/proofport-ai/commit/0662eb540611a4df5f9e181d89894161ecd7146f))
* include all keccak256 source files (keccak256.nr + tests.nr) ([cf54634](https://github.com/zkproofport/proofport-ai/commit/cf54634f179d868d5f4e139dccfbd24b4a1f2baf))
* include verification info in E2E encrypted proof response ([b4e11fb](https://github.com/zkproofport/proofport-ai/commit/b4e11fbf823893200f28b5a7fbe3fd1768dd4518))
* increase E2E test timeouts for remote endpoints ([a3da508](https://github.com/zkproofport/proofport-ai/commit/a3da5089672d3cb5427fb99a64ca74257091fd3d))
* increase getRegistration timeout from 30s to 120s ([173dd45](https://github.com/zkproofport/proofport-ai/commit/173dd45a0e53236006cd37aaf5bd3fa8f402a192))
* increase getRegistration timeout to 120s for mainnet token scan ([8bccc2d](https://github.com/zkproofport/proofport-ai/commit/8bccc2d02c18cd2ba9df43b0c922796bea9347b8))
* make metadata update non-blocking to prevent startup timeout ([bbaaa41](https://github.com/zkproofport/proofport-ai/commit/bbaaa4149d8b56860c13b2b5280609ebd32f9ae7))
* make TEE attestation line conditional in system prompt ([513e276](https://github.com/zkproofport/proofport-ai/commit/513e2768c59ac788370654fc05df0e19b9c647ec))
* make TEE validation non-blocking to prevent startup hang ([2259ffa](https://github.com/zkproofport/proofport-ai/commit/2259ffac70be5c2e82e648d7fedfca5810abc04e))
* MCP payment gate only on tools/call, not initialize/tools/list ([2ce3b98](https://github.com/zkproofport/proofport-ai/commit/2ce3b98230e3bb47b9ba611c875d3bbacb09d3fb))
* **mcp:** rename to zkproofport-mcp, add PAYMENT_KEY support, fix default URL ([3da6d49](https://github.com/zkproofport/proofport-ai/commit/3da6d491ff96588f02675900f18ac9cd2998a83b))
* mobile payment page connector.getChainId error ([a4a0b4e](https://github.com/zkproofport/proofport-ai/commit/a4a0b4e7730213e84eacdb6ee42ff563c97981cb))
* mobile signing page connector.getChainId error ([26e6290](https://github.com/zkproofport/proofport-ai/commit/26e6290064979ff518cceb65c375b569281c33d9))
* move download button handler to script scope for variable access ([cba7975](https://github.com/zkproofport/proofport-ai/commit/cba79755cfa39c7afa5b56d5c6ea86cbdd51ef5f))
* pass paymentFacilitator to A2A handler + unify verifier ABI ([0b69456](https://github.com/zkproofport/proofport-ai/commit/0b69456c404166f7c04f88e70e96fe184dfeed0c))
* payment gate per A2A method + swagger dynamic URL and A2A docs ([7ac4590](https://github.com/zkproofport/proofport-ai/commit/7ac4590a1311ae612b1e4d565445ca34f263befc))
* payment page balance check and error UX ([3a7418c](https://github.com/zkproofport/proofport-ai/commit/3a7418c9c2d1ab4c74327995a38421268bebdc77))
* persist countryList/isIncluded in signing record for country attestation ([194d4f9](https://github.com/zkproofport/proofport-ai/commit/194d4f9e0fa2bf462998d3d7bd3fc4fb9c08d701))
* prioritize event scan over ownerOf iteration for tokenId resolution ([3b74ae8](https://github.com/zkproofport/proofport-ai/commit/3b74ae855ad7a1505bcc4d6e049def2b5fb97322))
* proof cache missing attestation + sign-page SSR hydration ([27ad72e](https://github.com/zkproofport/proofport-ai/commit/27ad72e9ef063ca53bf77264870694c636fb4bb5))
* propagate tokenId to discovery endpoints via mutable ref ([adf5bca](https://github.com/zkproofport/proofport-ai/commit/adf5bca03e125711559b926983ddf1e66cfd78d8))
* proper tool_call_id tracking and safe history trimming ([e0662b9](https://github.com/zkproofport/proofport-ai/commit/e0662b93fd31cdc62726761be92928bb9ee38206))
* read tokenId from correct Transfer event topic index ([a749b1a](https://github.com/zkproofport/proofport-ai/commit/a749b1a9fe586a8047be4d0a2c091bbb48780f3e))
* remove backtick fences from system prompt and clean bot display ([ec7f83e](https://github.com/zkproofport/proofport-ai/commit/ec7f83e94c2be2684cab885d6e68e3c4e22e4308))
* remove code_examples from guide response ([d2b8e62](https://github.com/zkproofport/proofport-ai/commit/d2b8e62b3af66d4f8f3f69fc21220b8c83861a02))
* remove duplicate buttons from Telegram bot QR messages ([58dd1c2](https://github.com/zkproofport/proofport-ai/commit/58dd1c257a3d9f0eba99be9f055e7e5445d5d9cd))
* remove history trimming — store full conversation history ([6c56054](https://github.com/zkproofport/proofport-ai/commit/6c5605475ac9eb72c4c09225c8834147472db3e1))
* remove log truncation in examples, clean stale step refs in guide ([cad0fa4](https://github.com/zkproofport/proofport-ai/commit/cad0fa4f866ba7431a07f0f5fb70a3c3fbdcc39e))
* remove read-only flag from circuits volume mount ([98317ae](https://github.com/zkproofport/proofport-ai/commit/98317ae5502f22d370136efb8c7208be929572c1))
* replace hardcoded Sepolia references with paymentMode-driven chain config ([94461be](https://github.com/zkproofport/proofport-ai/commit/94461be703f267375852555556031d09b3aaec28))
* replace history trimming with hard session limit (100 messages) ([416b5e4](https://github.com/zkproofport/proofport-ai/commit/416b5e458237f52b8bb76772004fd9b2816e9bdc))
* resolve metadata update skip when Transfer event not found ([f35cd7d](https://github.com/zkproofport/proofport-ai/commit/f35cd7d41655a4627f1eb08e61ecfa2ef88c866b))
* resolve nonce conflict for sequential on-chain transactions ([d48e372](https://github.com/zkproofport/proofport-ai/commit/d48e372722cf4eba513f1cae7bb7e3fa6d5bc8a9))
* resolve scope/circuitId from signing record when not in args ([49d0d72](https://github.com/zkproofport/proofport-ai/commit/49d0d72e5cb7854b44c0f2ccd29f9c4378611c0d))
* resolve TEE test mocking and isolation issues ([e53dcb7](https://github.com/zkproofport/proofport-ai/commit/e53dcb7346e33a4b58dae63dc1037744d846bb4b))
* resolve TEE validation "Not authorized" by cross-registering on ValidationRegistry's Identity ([39cfea3](https://github.com/zkproofport/proofport-ai/commit/39cfea3d42d87d45255118c142d7c50c3e93b104))
* restore ExecStartPre for ECR login in systemd service ([8ad63cb](https://github.com/zkproofport/proofport-ai/commit/8ad63cb0ef5e2a42cc125d9ff4043669e46365ee))
* restore ssr: true to prevent connector getChainId error ([d38ba09](https://github.com/zkproofport/proofport-ai/commit/d38ba0965f408e120d095c6cc9500e98d04d7fa5))
* retry RPC on transient errors + preserve signing record on proof failure ([c2e65ec](https://github.com/zkproofport/proofport-ai/commit/c2e65ec25562d1c2dd98d2e50a844cab71621204))
* revert agentId to number type per ERC-8004 spec ([b1ad943](https://github.com/zkproofport/proofport-ai/commit/b1ad9439993a8a0008c5cdf0d84c3bf6c7478f71))
* rewrite NSM attestation ioctl for correct enclave attestation ([1ad0196](https://github.com/zkproofport/proofport-ai/commit/1ad0196dd2219a280c99e221b65bb2b7852c41a2))
* run ERC-8004 registration in background to avoid blocking startup ([c5f24c7](https://github.com/zkproofport/proofport-ai/commit/c5f24c78033832b461cc3dedd847ebb2e4f187dd))
* safe rolling history trim that preserves tool call pairs ([9dd83b6](https://github.com/zkproofport/proofport-ai/commit/9dd83b6854fb55d63a0fffd9d3afdba1e7a2f2a2))
* security hardening and session isolation for chat endpoint ([ca0f512](https://github.com/zkproofport/proofport-ai/commit/ca0f5129e8f6b7cdfa3e268b378951be7778218f))
* set on-chain active flag via setMetadata to resolve WA080 conflict ([90d565c](https://github.com/zkproofport/proofport-ai/commit/90d565c8e60e4f652664ce42e03b70d00535758e))
* **sign-page:** use wallet chain instead of wagmi default for network check ([24172da](https://github.com/zkproofport/proofport-ai/commit/24172da00079280e3c00e1ccb05c4400da8807a2))
* simplify deliverable to plain URL for ACP evaluator ([77aaec3](https://github.com/zkproofport/proofport-ai/commit/77aaec3ef9fb1efee8cc9996401949d268cadbd6))
* split publicInputs into bytes32[] for on-chain verification ([d6eb376](https://github.com/zkproofport/proofport-ai/commit/d6eb3760ea738f98db55d323d247c3a488499f88))
* swagger A2A examples match handler shape + remove legacy test string ([b2b3c9e](https://github.com/zkproofport/proofport-ai/commit/b2b3c9e3f7225b349c26fb1f51ff5ef71ecfbe42))
* TEE public inputs + attestation in generate_proof response ([900c69d](https://github.com/zkproofport/proofport-ai/commit/900c69da15b1d66610bfd5889de56485969b8913))
* **tee:** fix enclave proof generation (SRS, VK path, proof output) ([e03ec02](https://github.com/zkproofport/proofport-ai/commit/e03ec028b1819b0e0998d415ec9abb43c1417edf))
* **tee:** include circuit source in Docker image for enclave build ([16e542c](https://github.com/zkproofport/proofport-ai/commit/16e542cdb96109c7dc1792c4cdbf6d074bc51b4d))
* **tests:** make nonce tests nitro-mode aware for staging E2E ([f310e62](https://github.com/zkproofport/proofport-ai/commit/f310e628f6c6abc4eb460a3de7e32e908691763d))
* unify step numbering to consistent 4-step flow in chat handler ([125e94b](https://github.com/zkproofport/proofport-ai/commit/125e94b7e88b668683ad7ca1843aedf8a9404842))
* update chatHandler and agentCard tests for enrichment refactor ([9d9724a](https://github.com/zkproofport/proofport-ai/commit/9d9724acd35e841fc2834e26161b907d38861cc2))
* update ERC-8004 reputation to correct contract ABI ([9558a91](https://github.com/zkproofport/proofport-ai/commit/9558a919d5b0c2e895645a7dc5c3ec82c5159ad8))
* update unit tests for A2A streaming, worker, and chat changes ([63bad84](https://github.com/zkproofport/proofport-ai/commit/63bad840da7e61b934f32af04a39d1fabeac8f7a))
* update ValidationRegistry addresses to canonical in contracts.ts and docs ([369130b](https://github.com/zkproofport/proofport-ai/commit/369130b372fd17fd092da8502a2ef339b3cba350))
* USDC domain name per network and remove redundant x402 txused ([8e80b2a](https://github.com/zkproofport/proofport-ai/commit/8e80b2a8d7f910fc182d85117962d37d83ee5883))
* use .well-known/agent-card.json as A2A discovery endpoint per IA024 ([adee478](https://github.com/zkproofport/proofport-ai/commit/adee47827bd33042ec1df143400c91143cb497ce))
* use AGENT_TOKEN_ID env var to skip slow tokenId RPC scan on mainnet ([a814f79](https://github.com/zkproofport/proofport-ai/commit/a814f7993e89aaa4e630ed495e3d892329a60b88))
* use awslogs-stream instead of ECS-only awslogs-stream-prefix ([76bf9c7](https://github.com/zkproofport/proofport-ai/commit/76bf9c7465f5d2bd7b1b7c03801caf48a53091c7))
* use chainRpcUrl for on-chain verification (Base Sepolia not Mainnet) ([0a4f25b](https://github.com/zkproofport/proofport-ai/commit/0a4f25bf25fe45d3e55b78f97586c3ae0949e4aa))
* use correct bytes type for setMetadata/getMetadata ABI (fixes WA080) ([bde04be](https://github.com/zkproofport/proofport-ai/commit/bde04be23d3b85da4fbc757a75349924696dfc02))
* use ERC-721 Enumerable tokenOfOwnerByIndex for tokenId resolution ([e8103a4](https://github.com/zkproofport/proofport-ai/commit/e8103a472dec0d8de52b5752bb1c3cc8097f644a))
* use job.name for deliverable routing ([2603564](https://github.com/zkproofport/proofport-ai/commit/2603564db59a63c693a02413089ccba375f4bd37))
* use mainnet-capable x402 facilitator (x402.org is testnet-only) ([5eb1426](https://github.com/zkproofport/proofport-ai/commit/5eb1426b0ed2afb95b79831f3a9674e72fb9fdc7))
* use raw EIP-1193 provider for wallet signing on sign/pay pages ([d39bf4c](https://github.com/zkproofport/proofport-ai/commit/d39bf4cec4491dc3c27664c3a9df613f2aaa6a47))
* use real bb prove when TEE_MODE=local instead of mock proof ([eebe738](https://github.com/zkproofport/proofport-ai/commit/eebe738b302419a3d3ac8080c42d19c1ea5835cf))
* use string type for agentId in OASF agent.json registrations ([77313e6](https://github.com/zkproofport/proofport-ai/commit/77313e61d0bb20c9601cd52eb29bd6db868d7d30))
* use string type for tag param in ValidationRegistry ABI ([674b7bd](https://github.com/zkproofport/proofport-ai/commit/674b7bd8ae62d1566a2852d6cc23171ff5946459))
* validate nonce before plaintext rejection in nitro mode ([877501d](https://github.com/zkproofport/proofport-ai/commit/877501db014074300b9198b27ad382fa819715bf))
* wait for 2 block confirmations before validationResponse ([45f9fdc](https://github.com/zkproofport/proofport-ai/commit/45f9fdc1231243f29115e12205d7c493d261d66b))
* wallet address overflow on signing page ([39e8791](https://github.com/zkproofport/proofport-ai/commit/39e8791065579405a5e72c84d9873f274375bdd2))
* wire x402 payment recording middleware into request pipeline ([c45d107](https://github.com/zkproofport/proofport-ai/commit/c45d107614e593f2f92e45e296c0dd60bdd84583))


### Refactoring

* **guide:** replace inline MCP docs with npm README reference ([81f16b9](https://github.com/zkproofport/proofport-ai/commit/81f16b9685abe87b69dec1b54b90e1c00742fba4))
* **guide:** update local_mcp_server to use npm package instead of git clone ([9fe1ca1](https://github.com/zkproofport/proofport-ai/commit/9fe1ca1df1e3064c36dcb508fb7db24f3388222b))
* improve A2A skill logging and move params to debug level ([732b0e3](https://github.com/zkproofport/proofport-ai/commit/732b0e3196f78861ec4062c568b5df1f64caac04))
* migrate A2A handler to skillHandler with LLM inference ([08dc693](https://github.com/zkproofport/proofport-ai/commit/08dc6937f4214b5a0e3a4d4caacbb80e88951dfd))
* migrate A2A to SDK, add flowGuidance, unify 5-step flow ([4ff52e8](https://github.com/zkproofport/proofport-ai/commit/4ff52e88847e74abf6f5eb2db5800189a5dad0a1))
* migrate REST, MCP, and chat to unified skillHandler ([2bcf2ba](https://github.com/zkproofport/proofport-ai/commit/2bcf2ba8304fe4661374e2cb1b8d8267d78a0039))
* move Chat payment from x402 gate to LLM-driven flow ([4ab1950](https://github.com/zkproofport/proofport-ai/commit/4ab195082df8e3910c3949c71eee0f7518f2f323))
* overhaul structured logging with action labels, ISO timestamps, and request tracing ([87a28a9](https://github.com/zkproofport/proofport-ai/commit/87a28a933ec61399de9240b3ac14a9e42df221a4))
* remove NullifierRegistry and add runtime verifier address sync ([e7332ab](https://github.com/zkproofport/proofport-ai/commit/e7332abe37319f92d5048217c337e87b88c4eab2))
* remove unused createMetadataUri import ([6b13ca0](https://github.com/zkproofport/proofport-ai/commit/6b13ca0e0a203b442394734870fa9e994f4d7290))
* remove x402 HTTP middleware from all protocol routes ([ffa0df7](https://github.com/zkproofport/proofport-ai/commit/ffa0df7714e189bdc2434bb4cb780b185e358360))
* rename agent to proveragent.eth ([101ebd6](https://github.com/zkproofport/proofport-ai/commit/101ebd6dfe1a7c8aa6886f8f888f5a2197db3205))
* rename packages/client to sdk, mcp-server to mcp ([fcf1e4b](https://github.com/zkproofport/proofport-ai/commit/fcf1e4b4834ee59e194416c7223dbc5ee7a92e4f))
* rename proveragent.eth to proveragent.base.eth and add agent icon ([7e1a27b](https://github.com/zkproofport/proofport-ai/commit/7e1a27b8710f7cac8267107bb99641aa1dc67d3f))
* replace console calls with pino in identity, tee, and chat ([71e224c](https://github.com/zkproofport/proofport-ai/commit/71e224cf555274d7b58078d69dcaa98699441f54))
* replace console calls with pino in server and config ([59d11b9](https://github.com/zkproofport/proofport-ai/commit/59d11b9c2a6ef642ed48dc5d5020855a9ce4d423))
* replace console calls with pino in skills and payment ([3092072](https://github.com/zkproofport/proofport-ai/commit/309207263a2a508771e73fa85e931856fb28911f))
* simplify A2A executor, MCP tools, and swagger for x402 flow ([9d8215b](https://github.com/zkproofport/proofport-ai/commit/9d8215b0d4bcdb02718bee98f0dcb2cc3b6a6435))
* simplify entry point, config, and skill handlers ([54d5fd8](https://github.com/zkproofport/proofport-ai/commit/54d5fd80ef2812125b8987f5620c7343022b5d5e))
* standardize agent name to proveragent.eth across source and tests ([78d5a63](https://github.com/zkproofport/proofport-ai/commit/78d5a6316ef09e707047bf7bc05d94583623bffd))
* standardize OpenAI Chat Completions response format ([d835231](https://github.com/zkproofport/proofport-ai/commit/d83523101a4e02584c7ff05daa0483edc30a9efe))
* update A2A, MCP, swagger for x402 payment protocol ([e4119c0](https://github.com/zkproofport/proofport-ai/commit/e4119c0cb02ec3f2b68efc65bbdd78525d1b9004))
