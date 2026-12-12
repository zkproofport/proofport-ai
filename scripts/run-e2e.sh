#!/bin/bash
set -euo pipefail

# ─── E2E Test Runner ─────────────────────────────────────────────────────
# Runs the E2E suite against a container, in two phases:
#
#   free  — PAYMENT_MODE=disabled, every suite except the paying one
#   paid  — PAYMENT_MODE=testnet,  the paying one (spends testnet USDC)
#
# Locally the server runs on this Mac against the pinned native bb
# (~/.bb/bb, arm64, the same build that produced the committed verification
# keys). That is the accurate prover and it needs no image.
#
# --container runs it in the image instead, on the same default Docker VM as
# the rest of the stack. The image carries the official bb release built for
# its own architecture, so it proves natively on arm64 and on amd64.
#
# Locally only the free phase runs. Paying is exercised against staging, where
# the wallets, the settler key and the facilitator are the ones customers meet;
# a local container settles with the same code but proves nothing about them,
# and it spends real testnet USDC to do it.
#
# Both phases name the URL and the payment mode they measured, because a green
# line that does not say where it came from is the failure this repo keeps
# hitting: every earlier local run of this script was aimed at deployed
# staging, since .env.test sets E2E_BASE_URL and nothing here overrode it.
#
# Usage:
#   ./scripts/run-e2e.sh                     # server on this Mac, native bb, free phase
#   ./scripts/run-e2e.sh --container         # in the container instead
#   ./scripts/run-e2e.sh --build             # rebuild the image first
#   ./scripts/run-e2e.sh --with-payment      # also pay locally (spends testnet USDC)
#   ./scripts/run-e2e.sh --only sdk-client   # one suite (substring of the file name)
#   E2E_BASE_URL=https://stg-ai.zkproofport.app ./scripts/run-e2e.sh --remote
#
# --remote leaves the deployment alone: no container is started and no payment
# mode is switched, because neither is ours to change on a deployed service.
# ──────────────────────────────────────────────────────────────────────────

cd "$(dirname "$0")/.."

BUILD_FLAG=""
REMOTE=false
CONTAINER=false
ONLY=""
# Paying is off locally and on against a deployment; --with-payment / --skip-payment override.
WANT_PAYMENT=""

while [ $# -gt 0 ]; do
  case "$1" in
    --build) BUILD_FLAG="--build" ;;
    --skip-payment) WANT_PAYMENT=false ;;
    --with-payment) WANT_PAYMENT=true ;;
    --remote) REMOTE=true ;;
    --container) CONTAINER=true ;;
    --only) shift; ONLY="${1:?--only needs a suite name}" ;;
    *) echo "Unknown arg: $1"; exit 1 ;;
  esac
  shift
done

# Colors
GREEN='\033[0;32m'
RED='\033[0;31m'
YELLOW='\033[0;33m'
CYAN='\033[0;36m'
NC='\033[0m'

log() { echo -e "${CYAN}[E2E]${NC} $1"; }
ok()  { echo -e "${GREEN}[OK]${NC} $1"; }
err() { echo -e "${RED}[FAIL]${NC} $1"; }
warn() { echo -e "${YELLOW}[WARN]${NC} $1"; }

BASE_URL="${E2E_BASE_URL:-http://localhost:4002}"

# The bb the circuit artifacts were built with (circuits/toolchain.env).
PINNED_BB_VERSION="$(sed -n 's/^BB_VERSION=//p' ../circuits/toolchain.env 2>/dev/null)"
if [ -z "$PINNED_BB_VERSION" ]; then
  echo "No BB_VERSION in ../circuits/toolchain.env -- is the circuits repo next to this one?"
  exit 1
fi

if [ -z "$WANT_PAYMENT" ]; then
  WANT_PAYMENT=$REMOTE
fi

# --remote with no URL would quietly measure localhost, which is the exact
# mistake this script was rewritten to stop making.
if [ "$REMOTE" = true ] && [ -z "${E2E_BASE_URL:-}" ]; then
  err "--remote needs E2E_BASE_URL. Example:"
  echo "        E2E_BASE_URL=https://stg-ai.zkproofport.app $0 --remote"
  exit 1
fi

# Same Docker target as ai-dev.sh, chosen for this process only.
#
# These were plain `docker compose`, which uses whatever context is current.
# On a machine with two Colima VMs that is how an E2E run talks to a daemon the
# stack is not on -- containers "missing", logs empty, and a failure that reads
# like a broken service. Teammates on Docker Desktop or plain Linux Docker are
# left exactly as configured.
REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
if [ "$REMOTE" = false ] && [ -f "$REPO_ROOT/scripts/lib/dev-docker.sh" ]; then
  # shellcheck source=/dev/null
  source "$REPO_ROOT/scripts/lib/dev-docker.sh"
  dev_docker_init || exit 1
  docker() { command docker "${DEV_DOCKER_ARGS[@]}" "$@"; }
fi

# docker-compose.kms.yml: the container needs the Cloud KMS statement key and
# credentials for it (coinbase_attestation v2); it refuses to start without them.
# The Mac-native path starts only Redis from compose and passes the same two
# settings to the server process itself (start_mac_server).
KMS_COMPOSE=""
[ "$CONTAINER" = true ] && KMS_COMPOSE="-f docker-compose.kms.yml"
COMPOSE_FREE="docker compose -f docker-compose.yml -f docker-compose.e2e-free.yml $KMS_COMPOSE"
COMPOSE_PAYMENT="docker compose -f docker-compose.yml -f docker-compose.e2e-payment.yml $KMS_COMPOSE"

# ─── Which suites run in which phase ─────────────────────────────────────
# Derived from the directory, never a hand-kept list: this script spent months
# pointing at tests/e2e/x402-e2e.test.ts and tests/e2e/a2a-llm-inference.test.ts
# after both were deleted, so its paid phase could only ever report FAILED.
#
# A suite that pays says so in its own file with the line
#     // e2e-phase: paid
# It used to be one hardcoded name, payment.test.ts, so the two paying suites
# added later (mcp-payment, mcp-step-flow) ran in the payment-disabled phase
# and failed there on "this suite must exercise a paid deployment" every time.
PAID_MARKER='^// e2e-phase: paid$'
FREE_SUITES=()
PAID_SUITES=()
while IFS= read -r f; do
  [ -n "$ONLY" ] && [[ "$f" != *"$ONLY"* ]] && continue
  if grep -q "$PAID_MARKER" "$f"; then PAID_SUITES+=("$f"); else FREE_SUITES+=("$f"); fi
done < <(ls tests/e2e/*.test.ts)
grep -q "$PAID_MARKER" tests/e2e/payment.test.ts \
  || { echo "tests/e2e/payment.test.ts lost its '// e2e-phase: paid' line" >&2; exit 1; }

if [ -n "$ONLY" ] && [ ${#FREE_SUITES[@]} -eq 0 ] && [ ${#PAID_SUITES[@]} -eq 0 ]; then
  err "--only '$ONLY' matches no file in tests/e2e/"
  ls tests/e2e/*.test.ts
  exit 1
fi

# ─── Load attestation wallet keys from .env.development (if present) ────
if [ -f .env.development ]; then
  while IFS='=' read -r key value; do
    case "$key" in
      E2E_ATTESTATION_WALLET_KEY|E2E_ATTESTATION_WALLET_ADDRESS)
        export "$key=$value"
        ;;
    esac
  done < <(grep -E '^E2E_' .env.development)
fi

if [ -n "${E2E_ATTESTATION_WALLET_KEY:-}" ]; then
  log "Attestation wallet loaded — proof generation tests will run"
else
  warn "No E2E_ATTESTATION_WALLET_KEY — proof generation tests will be SKIPPED"
fi

# ─── Wait for the service to answer, in the mode this phase asked for ────
MAX_WAIT=90
wait_for_mode() {
  local want="$1" waited=0 health=""
  log "Waiting for $BASE_URL/health to report paymentMode=$want ..."
  while true; do
    health=$(curl -sf "$BASE_URL/health" 2>/dev/null || echo "")
    if echo "$health" | grep -q "\"paymentMode\":\"$want\""; then
      ok "Service up at $BASE_URL, paymentMode=$want (${waited}s)"
      return 0
    fi
    if [ $waited -ge $MAX_WAIT ]; then
      err "No paymentMode=$want at $BASE_URL after ${MAX_WAIT}s"
      echo "last /health: ${health:-<no answer>}"
      [ "$REMOTE" = false ] && $COMPOSE_FREE logs ai --tail 30
      return 1
    fi
    sleep 2
    waited=$((waited + 2))
  done
}

# Ask the prover its version before running a suite that expects proofs. A bb
# built for another architecture does not refuse to start under emulation; it
# aborts mid-arithmetic, and every proof test then fails with a bb assertion
# that reads like a broken circuit. The image now carries a native bb, so this
# catches a regression in the Dockerfile rather than a choice of VM.
check_prover() {
  local out
  if out=$(docker exec proofport-ai /usr/local/bin/bb-wrapper --version 2>&1); then
    if [ "$out" != "$PINNED_BB_VERSION" ]; then
      err "The container's bb is $out; ../circuits/toolchain.env pins $PINNED_BB_VERSION. Rebuild the image (--build)."
      return 1
    fi
    ok "Prover runs here: bb ${out}"
    return 0
  fi
  err "The prover cannot run in this container — every proof test below would fail:"
  echo "$out" | sed 's/^/        /'
  echo "        This is the image's bb, not the circuits: check that the Dockerfile"
  echo "        fetched the bb release asset for this daemon's architecture."
  return 1
}

# The published MCP and SDK, installed from the registry into a scratch
# directory, for the suites that must not measure this workspace.
#
# node_modules/@zkproofport-ai/* here are symlinks to packages/*, so a suite
# importing them by name tests the working tree. The published step-flow suite
# refuses to run without these two paths rather than quietly doing that, and
# this is what supplies them.
ensure_published_packages() {
  if [ -n "${E2E_MCP_ENTRY:-}" ] && [ -n "${E2E_PUBLISHED_SDK_ENTRY:-}" ]; then
    ok "Published package entries taken from the environment"
    return 0
  fi
  # Each package at ITS OWN version. Until 2026-11-17 the SDK was asked for
  # at the MCP's version (sdk@0.4.9 next to mcp@0.4.9), which does not exist
  # since the two diverged, so the install always failed and the published
  # step-flow suite never ran locally.
  local ver sdk_ver dir
  ver="$(node -p "require('./packages/mcp/package.json').version")"
  sdk_ver="$(node -p "require('./packages/sdk/package.json').version")"
  dir="${TMPDIR:-/tmp}/proofport-published-mcp$ver-sdk$sdk_ver"
  if [ ! -f "$dir/node_modules/@zkproofport-ai/mcp/dist/index.js" ]; then
    log "Installing @zkproofport-ai/mcp@$ver and sdk@$sdk_ver from the registry into $dir"
    mkdir -p "$dir"
    # The optional wallet peers come too. The SDK leaves CDP support to the
    # consumer so nobody pulls Coinbase's SDK to pay with a private key -- and
    # a fixture without them fails as "Could not load the CDP wallet support",
    # which reads like a broken published package.
    if ! (cd "$dir" && npm init -y >/dev/null 2>&1 && npm install --silent \
      "@zkproofport-ai/mcp@$ver" "@zkproofport-ai/sdk@$sdk_ver" \
      "@coinbase/cdp-sdk@>=1.55.0" "@x402/extensions@>=2.25.0" \
      "@x402/core@>=2.25.0" "@x402/evm@>=2.25.0" "@x402/svm@>=2.25.0" >/dev/null 2>&1); then
      if [ "$REMOTE" = true ]; then
        err "Could not install mcp@$ver / sdk@$sdk_ver from the registry. A deployment is only tested with the published packages; publish them first."
        exit 1
      fi
      warn "Could not install mcp@$ver / sdk@$sdk_ver from the registry — are they published yet?"
      warn "The published MCP step-flow suite will refuse to run, which is the honest outcome."
      return 0
    fi
  fi
  export E2E_MCP_ENTRY="$dir/node_modules/@zkproofport-ai/mcp/dist/index.js"
  export E2E_PUBLISHED_SDK_ENTRY="$dir/node_modules/@zkproofport-ai/sdk/dist/index.js"
  ok "Published packages mcp@$ver, sdk@$sdk_ver from the registry: $dir"
}

run_suites() {
  local mode="$1"; shift
  [ $# -eq 0 ] && { warn "no suites to run in the $mode phase"; return 0; }
  log "Running against $BASE_URL with payment $mode:"
  printf '         %s\n' "$@"
  # A deployment is tested with the registry packages (the published config
  # aliases @zkproofport-ai/sdk to them); only a server on this Mac uses the
  # workspace source.
  local config=()
  [ "$REMOTE" = true ] && config=(--config vitest.published.config.ts)
  E2E_BASE_URL="$BASE_URL" npx vitest run ${config[@]+"${config[@]}"} --project e2e "$@" --reporter=verbose 2>&1
}

# ─── The server on this Mac, against the native prover ───────────────────
#
# Every value below is here because leaving it out stopped this dead once. The
# reasons are in .claude/agents/ai-dev.md under "Proving on the Mac".
MAC_SERVER_PID=""
stop_mac_server() {
  [ -n "$MAC_SERVER_PID" ] && kill "$MAC_SERVER_PID" 2>/dev/null
  MAC_SERVER_PID=""
}
# A run that dies on an error must not exit 0. On macOS bash 3.2 an EXIT trap
# sees $? = 0 after a `set -u` abort, so the run ended with status 0 --
# measured 2026-11-17, "unbound variable" followed by exit 0. Only the final
# `exit $EXIT_CODE` sets FINISHED; any other way out with status 0 becomes 1.
FINISHED=false
trap 'rc=$?; stop_mac_server; [ "$FINISHED" = true ] || [ $rc -ne 0 ] || rc=1; exit $rc' EXIT

start_mac_server() {
  # The pinned bb from its versioned folder, not ~/.bb/bb, which points at
  # whichever set was installed as the default.
  local bb="${BB_PATH:-$HOME/.bb/versions/$PINNED_BB_VERSION/bb}"
  if [ ! -x "$bb" ]; then
    err "No prover at $bb. Install the pinned pair: ../circuits/scripts/install-toolchain.sh"
    return 1
  fi
  local version
  version="$("$bb" --version 2>&1 | tail -1)"
  if [ "$version" != "$PINNED_BB_VERSION" ]; then
    err "$bb is bb $version; ../circuits/toolchain.env pins $PINNED_BB_VERSION"
    return 1
  fi
  ok "Prover: $bb — $version"

  # Redis, and nothing else, from the stack. It publishes 6380.
  $COMPOSE_FREE up -d redis 2>&1 | tail -2
  # Free the port in case a container is serving.
  $COMPOSE_FREE stop ai >/dev/null 2>&1 || true

  # `. .env.development` expands $0 inside PAYMENT_PROOF_PRICE='$0.10' to this
  # script's own name, which reaches the server as an unparseable price.
  set -a
  # shellcheck source=/dev/null
  . ./.env.development
  set +a
  PAYMENT_PROOF_PRICE='$0.10'
  PAYMENT_MODE=disabled
  CHAIN_NETWORK=testnet
  # docker-compose.yml sets this for the container; without it the server
  # refuses every wallet credential proof ("did not name an OPRF environment").
  OPRF_ENVIRONMENT=local
  BB_PATH="$bb"
  CIRCUITS_DIR="$PWD/circuits"
  # The artifacts scripts/ai-dev.sh copied and pinned, never main's over them.
  CIRCUITS_AUTO_UPDATE=false
  REDIS_URL="${MAC_REDIS_URL:-redis://localhost:6380}"
  # docker-compose supplies these two; .env.development does not.
  A2A_BASE_URL="http://localhost:4002"
  SIGN_PAGE_URL="http://localhost:4002/sign"
  export PAYMENT_PROOF_PRICE PAYMENT_MODE CHAIN_NETWORK OPRF_ENVIRONMENT BB_PATH CIRCUITS_DIR CIRCUITS_AUTO_UPDATE REDIS_URL A2A_BASE_URL SIGN_PAGE_URL

  # The server refuses to start without the Cloud KMS statement key (Coinbase v2
  # and OIDC statements), here exactly as in the container. Same two settings as
  # docker-compose.kms.yml; the credentials file becomes
  # GOOGLE_APPLICATION_CREDENTIALS unless that is already set. Asked for here,
  # by name, instead of letting the server die 90 s later behind a /health wait.
  if [ -z "${COINBASE_STATEMENT_KMS_KEY:-}" ]; then
    err "COINBASE_STATEMENT_KMS_KEY is not set: export the key version the circuits pin (see docker-compose.kms.yml)"
    return 1
  fi
  if [ -z "${GOOGLE_APPLICATION_CREDENTIALS:-}" ]; then
    if [ -z "${PROOFPORT_AI_GCP_ADC:-}" ]; then
      err "Neither GOOGLE_APPLICATION_CREDENTIALS nor PROOFPORT_AI_GCP_ADC is set: point one at a gcloud credentials file allowed to sign with the key (see docker-compose.kms.yml)"
      return 1
    fi
    GOOGLE_APPLICATION_CREDENTIALS="$PROOFPORT_AI_GCP_ADC"
  fi
  if [ ! -f "$GOOGLE_APPLICATION_CREDENTIALS" ]; then
    err "No credentials file at $GOOGLE_APPLICATION_CREDENTIALS"
    return 1
  fi
  export COINBASE_STATEMENT_KMS_KEY GOOGLE_APPLICATION_CREDENTIALS

  MAC_SERVER_LOG="${TMPDIR:-/tmp}/proofport-ai-mac-server.log"
  log "Starting the server on this Mac, log: $MAC_SERVER_LOG"
  npx tsx src/index.ts > "$MAC_SERVER_LOG" 2>&1 &
  MAC_SERVER_PID=$!
  return 0
}

# ─── Phase 1: payment disabled ───────────────────────────────────────────

if [ "$REMOTE" = false ] && [ "$CONTAINER" = false ]; then
  start_mac_server || exit 1
  wait_for_mode disabled || { err "server log:"; tail -40 "$MAC_SERVER_LOG"; exit 1; }
elif [ "$REMOTE" = true ]; then
  warn "--remote: not starting a container and not switching payment mode"
  log "Measuring whatever $BASE_URL is already serving"
  curl -sf "$BASE_URL/health" | head -c 300; echo
else
  log "Starting containers with payment disabled..."
  if [ -n "$BUILD_FLAG" ]; then
    # Bake first, as scripts/ai-dev.sh does: the image copies circuits/ as it
    # stands, so without this a changed circuit list or pin builds an image
    # with the previous bake and the server refuses to boot (2026-12-12:
    # giwa-attestation-v2 missing after the GIWA v2 switch).
    log "Baking circuit artifacts from ../circuits (local stamp)..."
    ./scripts/bake-circuits.sh ../circuits local || { err "Could not bake the circuit artifacts"; exit 1; }
    log "Rebuilding image (--build)..."
    $COMPOSE_FREE up --build -d 2>&1 | tail -5
  else
    $COMPOSE_FREE up -d 2>&1 | tail -5
  fi
  wait_for_mode disabled || exit 1
  check_prover || exit 1
fi

ensure_published_packages

FREE_RESULT=0
# ${a[@]+"${a[@]}"}: macOS bash 3.2 under `set -u` treats an empty array as
# unbound. `--only` naming a paying suite left FREE_SUITES empty, and the
# script died here -- and reported exit 0 (see the trap above).
run_suites disabled ${FREE_SUITES[@]+"${FREE_SUITES[@]}"} || FREE_RESULT=$?
[ $FREE_RESULT -eq 0 ] && ok "Free-tier suites passed" || err "Free-tier suites FAILED (exit $FREE_RESULT)"

# ─── Phase 2: payment on ─────────────────────────────────────────────────

PAYMENT_RESULT=0
PAYMENT_RAN=false

if [ "$WANT_PAYMENT" != true ]; then
  warn "Paying suite not run: local runs do not spend. Pay on staging, or pass --with-payment"
elif [ ${#PAID_SUITES[@]} -eq 0 ]; then
  warn "Skipping the paying suites (--only '$ONLY' matches none of them)"
elif [ "$REMOTE" = true ]; then
  PAYMENT_RAN=true
  run_suites "as the deployment has it" ${PAID_SUITES[@]+"${PAID_SUITES[@]}"} || PAYMENT_RESULT=$?
elif [ "$CONTAINER" = false ]; then
  warn "Paying suite not run: the server on this Mac is started with payment off"
else
  log "Switching to PAYMENT_MODE=testnet (no rebuild)..."
  $COMPOSE_PAYMENT up -d ai 2>&1 | tail -3
  if wait_for_mode testnet; then
    PAYMENT_RAN=true
    run_suites testnet ${PAID_SUITES[@]+"${PAID_SUITES[@]}"} || PAYMENT_RESULT=$?
  else
    PAYMENT_RESULT=1
  fi

  log "Switching back to payment disabled..."
  $COMPOSE_FREE up -d ai 2>&1 | tail -3
fi

[ "$PAYMENT_RAN" = true ] && { [ $PAYMENT_RESULT -eq 0 ] && ok "Paying suite passed" || err "Paying suite FAILED (exit $PAYMENT_RESULT)"; }

# ─── Summary ──────────────────────────────────────────────────────────────

echo ""
echo "════════════════════════════════════════════"
echo -e " ${CYAN}E2E Test Summary${NC}"
echo "════════════════════════════════════════════"
echo " measured against: $BASE_URL"
[ $FREE_RESULT -eq 0 ] && ok "Free tier (payment disabled), ${#FREE_SUITES[@]} files: PASSED" \
                       || err "Free tier (payment disabled), ${#FREE_SUITES[@]} files: FAILED"
if [ "$PAYMENT_RAN" = true ]; then
  [ $PAYMENT_RESULT -eq 0 ] && ok "Paying suite: PASSED" || err "Paying suite: FAILED"
else
  warn "Paying suite: SKIPPED (nothing spent)"
fi
echo "════════════════════════════════════════════"

EXIT_CODE=0
[ $FREE_RESULT -ne 0 ] && EXIT_CODE=1
[ $PAYMENT_RESULT -ne 0 ] && EXIT_CODE=1
FINISHED=true
exit $EXIT_CODE
