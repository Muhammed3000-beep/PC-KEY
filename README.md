# PC KEY

PC KEY is an experimental, password-preserving phone approval project for Pardus XFCE / LightDM.

> **Status: development scaffold — not ready to protect or unlock a real desktop.**
> The current code implements a WebAuthn/passkey enrollment and login-approval service plus a small iPhone-friendly web companion. GitHub Actions currently passes dependency installation, JavaScript syntax, web build, and API health smoke checks. It does **not** yet integrate with LightDM/PAM, and it must not be installed as a replacement greeter.

## Goal

Keep the normal Pardus account password available and add a second route:

- **ŞİFRE:** the existing Linux password, unchanged.
- **QR KOD:** a short-lived QR link opens the PC KEY web companion on the enrolled phone; the phone must approve using its registered passkey with user verification.

The QR code is only a short-lived session locator. It is not an authentication secret by itself. The server verifies the passkey assertion before a desktop agent can receive an approval result.

## What exists in this repository

- `server/`: Express API, SQLite storage, and server-side WebAuthn verification.
- `web/`: iPhone-friendly PWA companion using the WebAuthn browser API.
- `desktop/`: command-line proof-of-concept that requests a login session, prints its QR code in a terminal, and polls for approval.
- `docs/`: architecture, security limitations, and staged integration plan.

## Important limitations

1. **No LightDM/PAM integration yet.** The CLI is a test harness, not a system login method.
2. **No real cloud deployment is included.** The server must be deployed at a stable HTTPS origin reachable by both the computer and phone.
3. **USB is not the enrollment transport in this first version.** A browser PWA cannot read its own iOS app document container through `ifuse`. A native iOS app or an explicit file-export workflow would be needed for that.
4. **Passkeys may sync through iCloud Keychain.** This prototype restricts approval to the enrolled WebAuthn credential, but it cannot honestly promise a single-physical-iPhone lock when the passkey is synced to other devices on the same Apple Account. See `docs/SECURITY.md`.
5. **The project is not a substitute for the normal Linux password.** Keep the password route intact at every stage.

## Requirements

- Node.js 20 or newer (Node.js 22 LTS recommended).
- npm.
- A server with HTTPS and a stable hostname for real iPhone testing.
- SQLite storage with persistent backups.

## Development

1. Copy `.env.example` to `.env` and set unique random secrets. Never commit `.env`.
2. Set `RP_ID` to the hostname only (for example, `pc-key.example.com`).
3. Set `EXPECTED_ORIGIN` to the exact HTTPS origin (for example, `https://pc-key.example.com`).
4. Set `APP_BASE_URL` to that same origin.
5. Install dependencies with `npm install`.
6. Start the API with `npm run server` and Vite with `npm run web`.
7. Open the Vite URL on a trusted development device. WebAuthn production testing requires HTTPS; browsers make a localhost exception for local development.

The desktop CLI requires `PC_KEY_API_URL` and `PC_KEY_DESKTOP_TOKEN`. First-device enrollment additionally requires `PC_KEY_ADMIN_TOKEN`.

## Safe first-device enrollment

Run the server in a trusted environment. Use the admin-only enrollment command while the owner has already authenticated locally. The command returns a short-lived enrollment URL/QR. Do not enable open self-registration.

## Before any real desktop integration

- Complete API and browser tests.
- Review the threat model and secret storage.
- Deploy behind HTTPS and confirm correct RP ID/origin.
- Add a root-owned desktop agent configuration and a strict timeout.
- Implement a fail-closed, reversible LightDM/PAM integration with a tested recovery path.
- Keep password authentication available and test it from a separate TTY before any display-manager change.

## License

No license has been selected yet. All rights reserved by the repository owner until a license is added.

## Deployment

A Dockerfile and Compose configuration are included. See [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) for HTTPS, domain, secret, and persistent-volume requirements. Do not expose the service publicly over plain HTTP.
