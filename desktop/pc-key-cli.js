#!/usr/bin/env node
import 'dotenv/config';
import qrcode from 'qrcode-terminal';

const apiUrl = process.env.PC_KEY_API_URL;
const adminToken = process.env.PC_KEY_ADMIN_TOKEN;
const desktopToken = process.env.PC_KEY_DESKTOP_TOKEN;

if (!apiUrl) {
  console.error('Set PC_KEY_API_URL.');
  process.exit(2);
}

async function request(path, { token, method = 'GET', body } = {}) {
  const response = await fetch(new URL(path, apiUrl), {
    method,
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(body ? { 'Content-Type': 'application/json' } : {})
    },
    ...(body ? { body: JSON.stringify(body) } : {})
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || `API returned HTTP ${response.status}`);
  return data;
}

function printQr(url) {
  console.log('\nScan this QR code with the enrolled phone:');
  qrcode.generate(url, { small: true });
  console.log(url + '\n');
}

async function enroll() {
  if (!adminToken) throw new Error('PC_KEY_ADMIN_TOKEN is required for enrollment.');
  const data = await request('/api/v1/admin/enrollments', { token: adminToken, method: 'POST', body: {} });
  printQr(data.enrollmentUrl);
  console.log(`Enrollment link expires in ${data.expiresInSeconds} seconds.`);
}

async function login() {
  if (!desktopToken) throw new Error('PC_KEY_DESKTOP_TOKEN is required.');
  const data = await request('/api/v1/desktop/login-sessions', {
    token: desktopToken,
    method: 'POST',
    body: { deviceLabel: process.env.PC_KEY_DEVICE_NAME || 'Pardus bilgisayarı' }
  });
  printQr(data.loginUrl);
  console.log(`Waiting up to ${data.expiresInSeconds} seconds for phone approval...`);

  const deadline = Date.now() + data.expiresInSeconds * 1000;
  while (Date.now() < deadline) {
    const status = await request(`/api/v1/desktop/login-sessions/${encodeURIComponent(data.sessionId)}`, { token: desktopToken });
    if (status.status === 'approved') {
      console.log('PHONE APPROVED. This is a CLI test only; LightDM is not integrated.');
      return;
    }
    if (status.status === 'expired' || status.status === 'consumed') {
      throw new Error(`Login request status: ${status.status}`);
    }
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
  throw new Error('Phone approval timed out.');
}

const command = process.argv[2];
try {
  if (command === 'enroll') await enroll();
  else if (command === 'login') await login();
  else {
    console.log('Usage: node desktop/pc-key-cli.js <enroll|login>');
    process.exitCode = 2;
  }
} catch (error) {
  console.error(`PC KEY: ${error.message}`);
  process.exitCode = 1;
}
