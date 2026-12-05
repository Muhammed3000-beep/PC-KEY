# Architecture

## Intended flow

1. The owner signs in to Pardus normally and explicitly arms first-device enrollment.
2. The trusted desktop agent calls the admin API. The server creates a random, one-time enrollment URL that expires after five minutes.
3. The owner opens the URL on their iPhone. The browser creates a platform passkey and performs local user verification.
4. The server verifies the WebAuthn registration and stores only the public key, credential identifier, counter, transports, and backup/device flags.
5. At a later login attempt, the desktop agent creates a random login session (90-second expiry) and displays its URL as a QR code.
6. The iPhone opens the link and signs the server's one-use challenge with the enrolled credential. The server verifies the signature and user-verification flag.
7. The desktop agent polls using its separate machine token. An approval can be consumed once.

## Trust boundaries

- The QR code is a session locator, not proof of identity.
- The private credential key is held by the authenticator; it is never uploaded by this server.
- The admin token can enroll or revoke the phone and must only be used after the owner has authenticated.
- The desktop token can create and consume login sessions. It belongs in a root-owned file and must never be sent to the phone or embedded in the web app.
- The web app and API must share a correctly configured HTTPS origin in production.

## Why USB is not in v0.1

The iPhone was successfully paired to the user's Pardus machine at the libimobiledevice layer. That confirms USB trust with the computer, but it does not make Safari/PWA browser storage appear as a normal app Documents folder. A PWA has no iOS app container for ifuse to mount. A future native iOS app or a carefully reviewed exported-file workflow is needed before USB can participate in enrollment.

## Why LightDM is not modified yet

A remote approval API must not be wired into PAM until the failure behavior, service timeouts, root-owned machine credentials, recovery path, and password fallback have been tested. The CLI in this repository proves the remote request/approval protocol only. It is not a display-manager plugin.
