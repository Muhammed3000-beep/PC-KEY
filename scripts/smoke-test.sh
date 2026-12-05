#!/usr/bin/env bash
set -euo pipefail

TMP_DIR="$(mktemp -d)"
PORT="38765"
ADMIN_TOKEN="$(node -e "process.stdout.write(require('node:crypto').randomBytes(32).toString('hex'))")"
DESKTOP_TOKEN="$(node -e "process.stdout.write(require('node:crypto').randomBytes(32).toString('hex'))")"
LOG_FILE="$TMP_DIR/server.log"

cleanup() {
  if [[ -n "${SERVER_PID:-}" ]]; then
    kill "$SERVER_PID" 2>/dev/null || true
    wait "$SERVER_PID" 2>/dev/null || true
  fi
  rm -rf "$TMP_DIR"
}
trap cleanup EXIT

NODE_ENV=development \
HOST=127.0.0.1 \
PORT="$PORT" \
DB_PATH="$TMP_DIR/pc-key.sqlite" \
RP_NAME="PC KEY CI" \
RP_ID=localhost \
EXPECTED_ORIGIN=http://localhost:5173 \
APP_BASE_URL=http://localhost:5173 \
ADMIN_TOKEN="$ADMIN_TOKEN" \
DESKTOP_TOKEN="$DESKTOP_TOKEN" \
REQUIRE_SINGLE_DEVICE_CREDENTIAL=true \
node server/src/server.js >"$LOG_FILE" 2>&1 &
SERVER_PID=$!

for _ in $(seq 1 20); do
  if node --input-type=module -e "const r=await fetch('http://127.0.0.1:$PORT/api/v1/health'); if(!r.ok) process.exit(1); const j=await r.json(); if(j.ok!==true) process.exit(1);" 2>/dev/null; then
    echo "PC KEY API smoke test passed."
    exit 0
  fi
  sleep 1
done

cat "$LOG_FILE"
echo "PC KEY API did not become healthy." >&2
exit 1
