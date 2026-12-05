# Security notes

## Strict single-device mode

The default configuration requires WebAuthn registration metadata to report:

- `credentialDeviceType === "singleDevice"`
- `credentialBackedUp === false`

This is deliberately strict. SimpleWebAuthn exposes these flags so a relying party can distinguish credentials that are eligible for backup/synchronization from credentials that stay on one authenticator. If an iPhone's passkey is backed up or syncable through iCloud Keychain, strict mode rejects enrollment instead of silently weakening the user's requested single-phone rule.

For testing only, setting `REQUIRE_SINGLE_DEVICE_CREDENTIAL=false` allows a syncable credential. That means another device with access to the same credential-provider account may also be able to authenticate. It is not equivalent to a physical-device-only guarantee.

## What this prototype does not prove

- It does not cryptographically attest that a specific retail iPhone 11 is genuine.
- A passkey's user-verification flag proves that the authenticator performed its configured user-verification ceremony; it does not identify a legal person.
- A credential marked multi-device may be available on other devices in the same platform vendor's sync ecosystem.
- The API's SQLite database and tokens need secure hosting, backups, rotation, and access control before real use.
- The desktop CLI is not a secure login integration and must not be used as one.

## Required production controls

- HTTPS only; strict RP ID and origin configuration.
- Random, distinct admin and desktop bearer secrets (32+ random bytes).
- Keep secrets outside Git and outside the phone's QR URL.
- Short expiry and one-time use for enrollment and login sessions.
- Rate limiting and generic error messages.
- Root-owned desktop token file with mode 0600 if/when installed.
- Revoke the enrolled credential immediately if the phone is lost.
- Keep the ordinary Linux password path enabled and tested.
- Review dependency updates and security advisories before deployment.
