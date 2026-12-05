import 'dotenv/config';
import crypto from 'node:crypto';
import path from 'node:path';
import express from 'express';
import helmet from 'helmet';\nimport cors from 'cors';
import rateLimit from 'express-rate-limit';
import {
  generateRegistrationOptions,
  verifyRegistrationResponse,
  generateAuthenticationOptions,
  verifyAuthenticationResponse
} from '@simplewebauthn/server';
import { db, cleanupExpiredRows } from './db.js';

const {
  NODE_ENV = 'development',
  HOST = '127.0.0.1',
  PORT = '3000',
  RP_NAME = 'PC KEY',
  RP_ID,
  EXPECTED_ORIGIN,
  APP_BASE_URL,
  ADMIN_TOKEN,
  DESKTOP_TOKEN,
  REQUIRE_SINGLE_DEVICE_CREDENTIAL = 'true'
} = process.env;

for (const [name, value] of Object.entries({
  RP_ID, EXPECTED_ORIGIN, APP_BASE_URL, ADMIN_TOKEN, DESKTOP_TOKEN
})) {
  if (!value) {
    console.error(`Missing required environment variable: ${name}`);
    process.exit(1);
  }
}
if (ADMIN_TOKEN.length < 32 || DESKTOP_TOKEN.length < 32 || ADMIN_TOKEN === DESKTOP_TOKEN) {
  console.error('ADMIN_TOKEN and DESKTOP_TOKEN must be different secrets of at least 32 characters.');
  process.exit(1);
}
if (NODE_ENV === 'production' && !EXPECTED_ORIGIN.startsWith('https://')) {
  console.error('Production WebAuthn requires an HTTPS EXPECTED_ORIGIN.');
  process.exit(1);
}
const appOrigin = new URL(APP_BASE_URL);
const expectedOriginUrl = new URL(EXPECTED_ORIGIN);
if (appOrigin.hostname !== RP_ID || expectedOriginUrl.hostname !== RP_ID ||
    appOrigin.origin !== expectedOriginUrl.origin) {
  console.error('APP_BASE_URL and EXPECTED_ORIGIN must use the same origin whose hostname equals RP_ID.');
  process.exit(1);
}
if (NODE_ENV === 'production' && appOrigin.protocol !== 'https:') {
  console.error('Production APP_BASE_URL must use HTTPS.');
  process.exit(1);
}

const app = express();
app.disable('x-powered-by');
app.use(cors({
  origin: EXPECTED_ORIGIN,
  methods: ['GET', 'POST', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  maxAge: 600
}));
app.use(helmet());
app.use(express.json({ limit: '48kb', strict: true }));

const apiLimiter = rateLimit({
  windowMs: 60_000,
  limit: 120,
  standardHeaders: 'draft-7',
  legacyHeaders: false
});
app.use('/api/', apiLimiter);

const now = () => Date.now();
const randomToken = () => crypto.randomBytes(32).toString('base64url');

function safeTokenEqual(received, expected) {
  if (typeof received !== 'string' || typeof expected !== 'string') return false;
  const a = Buffer.from(received);
  const b = Buffer.from(expected);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
function requireToken(expected) {
  return (req, res, next) => {
    const header = req.get('authorization') || '';
    const received = header.startsWith('Bearer ') ? header.slice(7) : '';
    if (!safeTokenEqual(received, expected)) {
      return res.status(401).json({ error: 'unauthorized' });
    }
    next();
  };
}
function validExpiry(row) {
  return Boolean(row && row.expires_at > now() && !row.used);
}
function appUrl(route) {
  return new URL(route, APP_BASE_URL.endsWith('/') ? APP_BASE_URL : APP_BASE_URL + '/').toString();
}
function credentials() {
  return db.prepare('SELECT * FROM credentials ORDER BY created_at ASC').all();
}

app.get('/api/v1/health', (_req, res) => {
  cleanupExpiredRows();
  res.json({ ok: true, service: 'PC KEY', stage: 'prototype-no-lightdm-integration' });
});

// Owner-only operation. The enrollment URL is a one-time bearer link; keep it private.
app.post('/api/v1/admin/enrollments', requireToken(ADMIN_TOKEN), async (_req, res, next) => {
  try {
    cleanupExpiredRows();
    if (credentials().length > 0) {
      return res.status(409).json({ error: 'A device is already enrolled. Revoke it before enrolling another.' });
    }

    const token = randomToken();
    const options = await generateRegistrationOptions({
      rpName: RP_NAME,
      rpID: RP_ID,
      userID: new Uint8Array(Buffer.from('pc-key-owner', 'utf8')),
      userName: 'pc-key-owner',
      userDisplayName: 'PC KEY owner',
      attestationType: 'none',
      authenticatorSelection: {
        authenticatorAttachment: 'platform',
        residentKey: 'required',
        userVerification: 'required'
      }
    });

    const created = now();
    db.prepare(`
      INSERT INTO enrollments (token, challenge, options_json, expires_at)
      VALUES (?, ?, ?, ?)
    `).run(token, options.challenge, JSON.stringify(options), created + 5 * 60_000);

    res.status(201).json({
      enrollmentUrl: appUrl(`#/enroll/${token}`),
      expiresInSeconds: 300,
      options
    });
  } catch (error) {
    next(error);
  }
});

app.get('/api/v1/enrollments/:token/options', (req, res) => {
  cleanupExpiredRows();
  const row = db.prepare('SELECT * FROM enrollments WHERE token = ?').get(req.params.token);
  if (!validExpiry(row)) return res.status(410).json({ error: 'Enrollment link expired or already used.' });
  res.json(JSON.parse(row.options_json));
});

app.post('/api/v1/enrollments/:token/verify', async (req, res, next) => {
  try {
    cleanupExpiredRows();
    const row = db.prepare('SELECT * FROM enrollments WHERE token = ?').get(req.params.token);
    if (!validExpiry(row)) return res.status(410).json({ error: 'Enrollment link expired or already used.' });
    if (credentials().length > 0) return res.status(409).json({ error: 'A device is already enrolled.' });

    const verification = await verifyRegistrationResponse({
      response: req.body,
      expectedChallenge: row.challenge,
      expectedOrigin: EXPECTED_ORIGIN,
      expectedRPID: RP_ID,
      requireUserVerification: true
    });
    if (!verification.verified || !verification.registrationInfo) {
      return res.status(400).json({ error: 'Passkey registration could not be verified.' });
    }

    const info = verification.registrationInfo;
    const isSingleDevice = info.credentialDeviceType === 'singleDevice' && info.credentialBackedUp === false;
    if (REQUIRE_SINGLE_DEVICE_CREDENTIAL !== 'false' && !isSingleDevice) {
      db.prepare('DELETE FROM enrollments WHERE token = ?').run(req.params.token);
      return res.status(403).json({
        error: 'This credential can be synced or backed up to other devices. PC KEY strict mode accepts only a single-device credential.',
        code: 'SYNCABLE_CREDENTIAL_REJECTED',
        deviceType: info.credentialDeviceType,
        backedUp: info.credentialBackedUp
      });
    }

    const credential = info.credential;
    db.prepare(`
      INSERT INTO credentials
        (credential_id, public_key_b64, counter, transports_json, device_type, backed_up, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(
      credential.id,
      Buffer.from(credential.publicKey).toString('base64'),
      credential.counter,
      JSON.stringify(credential.transports || []),
      info.credentialDeviceType,
      info.credentialBackedUp ? 1 : 0,
      now()
    );
    db.prepare('DELETE FROM enrollments WHERE token = ?').run(req.params.token);
    res.json({
      verified: true,
      deviceType: info.credentialDeviceType,
      backedUp: info.credentialBackedUp,
      message: 'Only the public credential data was saved. The private key remains with the authenticator.'
    });
  } catch (error) {
    next(error);
  }
});

// Revoke the current enrolled phone. This does not reset or change the Linux password.
app.delete('/api/v1/admin/device', requireToken(ADMIN_TOKEN), (_req, res) => {
  db.prepare('DELETE FROM credentials').run();
  db.prepare('DELETE FROM login_sessions').run();
  res.json({ revoked: true });
});

// This endpoint is for a root-owned desktop agent only; it is not a LightDM/PAM module.
app.post('/api/v1/desktop/login-sessions', requireToken(DESKTOP_TOKEN), async (_req, res, next) => {
  try {
    cleanupExpiredRows();
    const enrolled = credentials();
    if (enrolled.length !== 1) {
      return res.status(409).json({ error: 'Exactly one phone credential must be enrolled before QR login.' });
    }

    const credential = enrolled[0];
    const transports = JSON.parse(credential.transports_json);
    const options = await generateAuthenticationOptions({
      rpID: RP_ID,
      allowCredentials: [{ id: credential.credential_id, transports }],
      userVerification: 'required'
    });

    const id = randomToken();
    const created = now();
    const requestedLabel = typeof _req.body?.deviceLabel === 'string' ? _req.body.deviceLabel.trim() : '';
    const deviceLabel = (requestedLabel || 'Pardus bilgisayarı').slice(0, 48);
    db.prepare(`
      INSERT INTO login_sessions (id, challenge, options_json, created_at, expires_at, device_label)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(id, options.challenge, JSON.stringify(options), created, created + 90_000, deviceLabel);

    res.status(201).json({
      sessionId: id,
      loginUrl: appUrl(`#/login/${id}`),
      expiresInSeconds: 90
    });
  } catch (error) {
    next(error);
  }
});

app.get('/api/v1/login-sessions/:id/info', (req, res) => {
  const row = db.prepare('SELECT * FROM login_sessions WHERE id = ?').get(req.params.id);
  if (!row || row.expires_at <= now() || row.status !== 'pending') {
    return res.status(410).json({ error: 'Login request expired or no longer pending.' });
  }
  res.json({
    deviceLabel: row.device_label,
    expiresInSeconds: Math.max(0, Math.ceil((row.expires_at - now()) / 1000))
  });
});

app.get('/api/v1/login-sessions/:id/options', (req, res) => {
  cleanupExpiredRows();
  const row = db.prepare('SELECT * FROM login_sessions WHERE id = ?').get(req.params.id);
  if (!row || row.expires_at <= now() || row.status !== 'pending') {
    return res.status(410).json({ error: 'Login request expired or no longer pending.' });
  }
  res.json(JSON.parse(row.options_json));
});

app.post('/api/v1/login-sessions/:id/verify', async (req, res, next) => {
  try {
    const session = db.prepare('SELECT * FROM login_sessions WHERE id = ?').get(req.params.id);
    if (!session || session.expires_at <= now() || session.status !== 'pending') {
      return res.status(410).json({ error: 'Login request expired or already used.' });
    }

    const credential = credentials()[0];
    if (!credential || req.body?.id !== credential.credential_id) {
      return res.status(403).json({ error: 'This phone is not enrolled.' });
    }

    const verification = await verifyAuthenticationResponse({
      response: req.body,
      expectedChallenge: session.challenge,
      expectedOrigin: EXPECTED_ORIGIN,
      expectedRPID: RP_ID,
      requireUserVerification: true,
      credential: {
        id: credential.credential_id,
        publicKey: new Uint8Array(Buffer.from(credential.public_key_b64, 'base64')),
        counter: credential.counter,
        transports: JSON.parse(credential.transports_json)
      }
    });

    if (!verification.verified || !verification.authenticationInfo.userVerified) {
      return res.status(403).json({ error: 'Phone verification failed.' });
    }
    const authInfo = verification.authenticationInfo;
    if (REQUIRE_SINGLE_DEVICE_CREDENTIAL !== 'false' &&
        (authInfo.credentialDeviceType !== 'singleDevice' || authInfo.credentialBackedUp)) {
      return res.status(403).json({ error: 'A syncable credential is not allowed in strict device mode.' });
    }

    db.prepare('UPDATE credentials SET counter = ? WHERE credential_id = ?')
      .run(authInfo.newCounter, authInfo.credentialID);
    const result = db.prepare(`
      UPDATE login_sessions
      SET status = 'approved', approved_credential_id = ?
      WHERE id = ? AND status = 'pending'
    `).run(authInfo.credentialID, req.params.id);

    if (result.changes !== 1) return res.status(409).json({ error: 'Login request was already processed.' });
    res.json({ verified: true, approved: true, message: 'Phone approval accepted by PC KEY server.' });
  } catch (error) {
    next(error);
  }
});

// One-time status consumption by the desktop agent.
app.get('/api/v1/desktop/login-sessions/:id', requireToken(DESKTOP_TOKEN), (req, res) => {
  const session = db.prepare('SELECT * FROM login_sessions WHERE id = ?').get(req.params.id);
  if (!session) return res.status(404).json({ status: 'unknown' });
  if (session.expires_at <= now() && ['pending', 'approved'].includes(session.status)) {
    db.prepare("UPDATE login_sessions SET status = 'expired' WHERE id = ?").run(req.params.id);
    return res.json({ status: 'expired' });
  }
  if (session.status === 'approved') {
    db.prepare(`
      UPDATE login_sessions SET status = 'consumed', consumed_at = ? WHERE id = ? AND status = 'approved'
    `).run(now(), req.params.id);
    return res.json({ status: 'approved' });
  }
  res.json({ status: session.status });
});

if (NODE_ENV === 'production') {
  // In production the built PWA and API share one HTTPS origin.
  const webDist = path.resolve(process.cwd(), 'dist');
  app.use(express.static(webDist, { index: 'index.html', fallthrough: true }));
}

app.use((error, _req, res, _next) => {
  // Do not leak cryptographic details or tokens to callers.
  console.error('[PC KEY]', error?.message || 'Unexpected server error');
  res.status(400).json({ error: 'The request could not be completed. Check server configuration and WebAuthn origin.' });
});

app.listen(Number(PORT), HOST, () => {
  console.log(`PC KEY API listening on http://${HOST}:${PORT}`);
  console.log(`WebAuthn RP ID: ${RP_ID}`);
  console.log(`Strict single-device credential mode: ${REQUIRE_SINGLE_DEVICE_CREDENTIAL !== 'false'}`);
});
