# Deployment

PC KEY needs one stable HTTPS origin so the phone browser can use WebAuthn. The PWA and API are served from the same origin.

## Before deployment

- Choose a hostname you control, for example `pc-key.example.com`.
- Point DNS to a trusted hosting server or configure a trusted HTTPS tunnel.
- Use a persistent volume for SQLite data.
- Keep the service behind HTTPS. Do not expose the API over plain public HTTP.

## Configure

1. Copy `.env.example` to `.env`.
2. Set:
   - `NODE_ENV=production`
   - `RP_ID` to the hostname only (no scheme or path)
   - `EXPECTED_ORIGIN` to the exact HTTPS origin
   - `APP_BASE_URL` to that exact same HTTPS origin
   - `ADMIN_TOKEN` and `DESKTOP_TOKEN` to two different random values
3. Set the desktop client's `PC_KEY_API_URL` to the public HTTPS origin. Copy the desktop token to the trusted Pardus machine only; never put it in browser code.
4. Keep `REQUIRE_SINGLE_DEVICE_CREDENTIAL=true` for the requested one-device policy.

Example hostname settings (replace the example domain):
```dotenv
NODE_ENV=production
RP_ID=pc-key.example.com
EXPECTED_ORIGIN=https://pc-key.example.com
APP_BASE_URL=https://pc-key.example.com
```

Generate secrets on the host:
```bash
openssl rand -hex 32
openssl rand -hex 32
```
Use the first value for `ADMIN_TOKEN` and the second for `DESKTOP_TOKEN`. Store them in a password manager or deployment secret store; do not commit them.

## Run with Docker Compose

```bash
cp .env.example .env
# Edit .env as described above.
docker compose up -d --build
docker compose logs -f pc-key
```

The container listens on port 3000, but Compose binds it to host loopback only (`127.0.0.1`). Configure a trusted HTTPS reverse proxy or tunnel for the chosen hostname and forward it to `http://127.0.0.1:3000`.

## First-device enrollment

Only after HTTPS is correctly configured and the server is reachable:

```bash
PC_KEY_API_URL=https://pc-key.example.com \
PC_KEY_ADMIN_TOKEN="$ADMIN_TOKEN" \
node desktop/pc-key-cli.js enroll
```

The CLI prints a short-lived QR URL. Scan it with the iPhone camera and complete the passkey registration. Strict mode rejects credentials marked as eligible for multi-device backup/sync.

## Test a login approval

On the trusted Pardus machine, with the desktop token configured:

```bash
PC_KEY_API_URL=https://pc-key.example.com \
PC_KEY_DESKTOP_TOKEN="$DESKTOP_TOKEN" \
PC_KEY_DEVICE_NAME="Pardus XFCE bilgisayarı" \
node desktop/pc-key-cli.js login
```

This is still a CLI test only. It does not unlock LightDM. Do not connect the CLI result to PAM until the separate LightDM integration and recovery plan have been implemented and reviewed.
