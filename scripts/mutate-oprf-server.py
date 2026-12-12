#!/usr/bin/env python3
"""Mutation check for the server's OPRF input guards, the GIWA v2 status
statement, and the second (OprfRequest) signature of a human approval.

    python3 scripts/mutate-oprf-server.py          (from proofport-ai)

Prerequisite: the proofport-ai stack running (/ai-start). The approval
mutations are caught by tests/approval/approval.integration.test.ts, which
runs the approval store's Lua against that stack's real Redis
(APPROVAL_REDIS_INTEGRATION=1, set here); without it the baseline is red and
the script stops.

Each mutation removes one guard, confirms the file actually changed, runs the
tests that must catch it, and restores the file byte for byte (checked). A
mutation the tests do not catch -- or a substitution that matched nothing --
is a failure, and the script exits 1.
"""
import os
import signal
import subprocess
import sys

# A run stopped from outside (SIGTERM / SIGHUP) must still restore the mutated
# file: Python runs `finally` on SystemExit but not on a default SIGTERM, and
# on 2026-12-12 a killed run left a mutation in src/proof/proofRoutes.ts.
for _sig in (signal.SIGTERM, signal.SIGHUP):
    signal.signal(_sig, lambda signum, _frame: sys.exit(128 + signum))
sys.stdout.reconfigure(line_buffering=True)

ROOT = subprocess.run(['git', 'rev-parse', '--show-toplevel'], capture_output=True, text=True, check=True).stdout.strip()
os.chdir(ROOT)

TESTS = ['tests/serverOprfInputs.test.ts', 'tests/serverOprfKeyHashes.test.ts', 'tests/proofRouteOprf.test.ts',
         'tests/oprfRequestProofRoute.test.ts', 'tests/oprfKeyHashTables.test.ts', 'tests/oprfMirror.test.ts',
         'tests/coinbaseStatement.test.ts', 'tests/proofRouteCoinbaseStatement.test.ts',
         'tests/oprfFlow.test.ts', 'tests/sdk-action-approval.test.ts',
         'tests/approval/validation.test.ts', 'tests/approval/approval.integration.test.ts']

MUTATIONS = [
    ('key-hash comparison removed', 'src/input/oprfInputs.ts',
     'if (out.oprf_key_hash !== pinned.toLowerCase()) {',
     'if (false && out.oprf_key_hash !== pinned.toLowerCase()) {'),
    ('below-modulus check made <=', 'src/input/oprfInputs.ts',
     '    if (v >= modulus) {',
     '    if (v > modulus) {'),
    ('beta-zero check removed', 'src/input/oprfInputs.ts',
     'if (BigInt(out.oprf_beta) === 0n) {',
     'if (false) {'),
    ('validation call removed from the proof route', 'src/proof/proofRoutes.ts',
     'oprf = readOprfInputs(config.oprfEnvironment, circuitId, body.inputs);',
     'oprf = body.inputs as never;'),
    ('environment check removed for encrypted payloads', 'src/proof/proofRoutes.ts',
     '            assertOprfAvailable(config.oprfEnvironment, circuitId);\n',
     '\n'),
    # The request-proof endpoint (src/oprf/requestAuth.ts, requestProofRoute.ts).
    ('request proof: signer comparison removed', 'src/oprf/requestAuth.ts',
     'if (signer !== address) {', 'if (false) {'),
    ('request proof: blinded point comparison removed', 'src/oprf/requestAuth.ts',
     'if (BigInt(expected.x) !== bx || BigInt(expected.y) !== by) {', 'if (false) {'),
    # Not mutated: the low-s check. ethers' recoverPublicKey also refuses a
    # high-s signature ("non-canonical s"), so removing ours changes nothing
    # observable (checked 2026-12-12: the high-s test stays green). The guard
    # stays so the rule does not hang on a library's behaviour.
    ('request proof: minimum time left removed', 'src/oprf/requestAuth.ts',
     'if (deadline - nowSeconds < REQUEST_AUTH_MIN_REMAINING_SECONDS) {', 'if (false) {'),
    ('request proof: unknown fields accepted', 'src/oprf/requestAuth.ts',
     'if (unknownKeys.length) {', 'if (false) {'),
    ('request proof: name rule removed', 'src/oprf/requestAuth.ts',
     'const why = oprfNameError(value);', 'const why = null as string | null;'),
    ('request proof: dojang (not provable here) accepted', 'src/oprf/requestAuth.ts',
     'if (!isProvableCircuitId(circuitId) || !isOprfCircuitId(circuitId)) {', 'if (!isOprfCircuitId(circuitId)) {'),
    ('request proof: output check removed', 'src/oprf/requestProofRoute.ts',
     'const publicInputs = checkRequestAuthOutput(result.proof.toLowerCase(), result.publicInputs, request.expectedPublicInputs);',
     'const publicInputs = request.expectedPublicInputs;'),
    ('request proof: nitro refusal removed', 'src/oprf/requestProofRoute.ts',
     "if (deps.config.teeMode === 'nitro') {", 'if (false) {'),
    ('request proof: prover cap removed', 'src/oprf/requestProofRoute.ts',
     'if (running >= maxConcurrent) {', 'if (false) {'),
    ('request proof: gzip bodies inflated', 'src/oprf/requestProofRoute.ts',
     'inflate: false,', 'inflate: true,'),
    # The key-hash and proof-type tables are core's (0.4.0-beta.13); what is
    # ours is how the SDK turns core's proof types into networks.
    ('SDK networks: a staging proof type mapped to the public test network', 'packages/sdk/src/oprf/networks.ts',
     'rows[circuit] = proofType === null ? PUBLIC_TEST_NETWORK : stagingNetwork(proofType);',
     "rows[circuit] = proofType === null || circuit === 'giwa_attestation' ? PUBLIC_TEST_NETWORK : stagingNetwork(proofType);"),
    # GIWA v2 status statement (src/input/coinbaseStatement.ts).
    ('GIWA statement: expirationTime not appended', 'src/input/coinbaseStatement.ts',
     '  if (p.expirationTime !== undefined) {\n    const expiry', '  if (false) {\n    const expiry'),
    ('GIWA statement: an expiry at or before the statement time accepted', 'src/input/coinbaseStatement.ts',
     'if (p.expirationTime !== 0n && p.expirationTime <= BigInt(p.timestamp)) {', 'if (false) {'),
    ('statement: attester check removed', 'src/input/coinbaseStatement.ts',
     "if (!same(a.attester, spec.attester)) throw", "if (false) throw"),
    ('GIWA reader: schema filter on the Attested event removed', 'src/input/coinbaseStatement.ts',
     '    l.topics[3].toLowerCase() === q.schema.toLowerCase());', '    true);'),
    ('proof route: GIWA refusal codes unmapped', 'src/proof/proofRoutes.ts',
     '  GIWA_ATTESTATION_REVOKED: 403,\n', ''),
    # The approval's OprfRequest signature: server (store), SDK (consume, OPRF step).
    ('approval: OprfRequest signer not recovered', 'src/approval/store.ts',
     'if (recoverAddress(digest, signature) !== address) throw', 'if (false) throw'),
    ('approval: OprfRequest deadline window removed', 'src/approval/store.ts',
     'if (late !== null || (deadline as number) - now < REQUEST_AUTH_MIN_REMAINING_SECONDS) {', 'if (false) {'),
    ('approval: missing OprfRequest accepted', 'src/approval/store.ts',
     "    if (oprf === undefined) {\n      throw new ApprovalError(400, 'APPROVAL_OPRF_SIGNATURE_REQUIRED'", "    if (false) {\n      throw new ApprovalError(400, 'APPROVAL_OPRF_SIGNATURE_REQUIRED'"),
    ('approval: OprfRequest signature kept after consume', 'src/approval/store.ts',
     "  session.status = 'consumed'\n  session.signature = nil\n  session.oprfSignature = nil", "  session.status = 'consumed'\n  session.signature = nil"),
    ('approval: oprfDomain left out of the request hash', 'src/approval/validation.ts',
     "      ...(body.oprfDomain === undefined ? {} : { oprfDomain: body.oprfDomain }),\n    }));", "    }));"),
    ('SDK: consumed OprfRequest not checked against the wallet', 'packages/sdk/src/actionApproval.ts',
     'if (getAddress(recoverAddress(oprfRequestDigest(frozen.oprfDomain, frozen.scope, deadline), signature)) !== signer) throw invalid();', ''),
    ('SDK: presigned OprfRequest time left not checked', 'packages/sdk/src/oprf/index.ts',
     'if (late !== null || args.deadline - args.nowSeconds < OPRF_REQUEST_MIN_REMAINING_SECONDS) {', 'if (false) {'),
    ('SDK: presigned OprfRequest signer not checked', 'packages/sdk/src/oprf/index.ts',
     "  if (signedBy.toLowerCase() !== args.address.toLowerCase()) {\n    throw new Error(`The approval's", "  if (false) {\n    throw new Error(`The approval's"),
    ('SDK: request-proof retry waits past the usable deadline', 'packages/sdk/src/oprf/requestProof.ts',
     ' >= clock.minRemainingSeconds;', ' >= 0;'),
    ('SDK: request-proof retry on any status', 'packages/sdk/src/oprf/requestProof.ts',
     '  if (!REQUEST_PROOF_RETRY.statuses.includes(res.status)) return null;\n', ''),
    ('SDK: request-proof retry without a wait limit', 'packages/sdk/src/oprf/requestProof.ts',
     'waits >= REQUEST_PROOF_RETRY.maxWaits || ', ''),
]


def run_tests():
    r = subprocess.run(['npx', 'vitest', 'run', '--project', 'unit', *TESTS], capture_output=True, text=True,
                       env={**os.environ, 'APPROVAL_REDIS_INTEGRATION': '1'})
    out = r.stdout + r.stderr
    summary = [l.strip() for l in out.splitlines() if l.strip().startswith('Tests ')]
    return r.returncode, (summary[-1] if summary else '(no summary: the file may not have loaded)')


failed = 0
code, summary = run_tests()
print(f'baseline: exit {code}, {summary}')
if code != 0:
    print('baseline is not green; mutations would prove nothing')
    sys.exit(1)

for name, path, old, new in MUTATIONS:
    with open(path, 'rb') as f:
        original = f.read()
    text = original.decode()
    count = text.count(old)
    if count != 1:
        print(f'  NOT APPLIED  {name}: pattern found {count} times in {path}')
        failed += 1
        continue
    with open(path, 'w') as f:
        f.write(text.replace(old, new))
    with open(path, 'rb') as f:
        changed = f.read() != original
    try:
        if not changed:
            print(f'  NOT APPLIED  {name}: file unchanged')
            failed += 1
            continue
        code, summary = run_tests()
        caught = code != 0 and 'failed' in summary
        print(f"  {'caught ' if caught else 'MISSED '}     {name}: {summary}")
        if not caught:
            failed += 1
    finally:
        with open(path, 'wb') as f:
            f.write(original)
        with open(path, 'rb') as f:
            if f.read() != original:
                print(f'  RESTORE FAILED for {path}')
                sys.exit(2)

print(f'{len(MUTATIONS) - failed}/{len(MUTATIONS)} caught; every file restored byte for byte')
sys.exit(1 if failed else 0)
