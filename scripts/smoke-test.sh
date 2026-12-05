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
    break
  fi
  sleep 1
done

node --input-type=module <<NODE
const base = 'http://127.0.0.1:$PORT';
const health = await fetch(base + '/api/v1/health');
if (!health.ok || (await health.json()).ok !== true) throw new Error('Health endpoint failed.');

const enrollment = await fetch(base + '/api/v1/admin/enrollments', {
  method: 'POST',
  headers: {
    Authorization: 'Bearer $ADMIN_TOKEN',
    'Content-Type': 'application/json'
  },
  body: '{}'
});
const enrollmentBody = await enrollment.json();
if (enrollment.status !== 201 || !enrollmentBody.enrollmentUrl ||
    !enrollmentBody.options?.challenge) {
  throw new Error('WebAuthn registration options could not be generated: ' + JSON.stringify(enrollmentBody));
}

const login = await fetch(base + '/api/v1/desktop/login-sessions', {
  method: 'POST',
  headers: {
    Authorization: 'Bearer $DESKTOP_TOKEN',
    'Content-Type': 'application/json'
  },
  body: '{}'
});
if (login.status !== 409) {
  throw new Error('Login must be blocked until a phone is enrolled; expected HTTP 409, received ' + login.status);
}
console.log('PC KEY API, WebAuthn option generation, and unpaired-device guard passed.');
NODE
