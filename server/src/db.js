import Database from 'better-sqlite3';
import fs from 'node:fs';
import path from 'node:path';

const databasePath = process.env.DB_PATH || './data/pc-key.sqlite';
fs.mkdirSync(path.dirname(path.resolve(databasePath)), { recursive: true });

export const db = new Database(databasePath);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

db.exec(`
  CREATE TABLE IF NOT EXISTS credentials (
    credential_id TEXT PRIMARY KEY,
    public_key_b64 TEXT NOT NULL,
    counter INTEGER NOT NULL DEFAULT 0,
    transports_json TEXT NOT NULL DEFAULT '[]',
    device_type TEXT NOT NULL,
    backed_up INTEGER NOT NULL DEFAULT 0,
    created_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS enrollments (
    token TEXT PRIMARY KEY,
    challenge TEXT NOT NULL,
    options_json TEXT NOT NULL,
    expires_at INTEGER NOT NULL,
    used INTEGER NOT NULL DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS login_sessions (
    id TEXT PRIMARY KEY,
    challenge TEXT NOT NULL,
    options_json TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending',
    created_at INTEGER NOT NULL,
    expires_at INTEGER NOT NULL,
    device_label TEXT NOT NULL DEFAULT 'Pardus bilgisayarı',
    approved_credential_id TEXT,
    consumed_at INTEGER
  );
`);

export function cleanupExpiredRows(now = Date.now()) {
  db.prepare('DELETE FROM enrollments WHERE expires_at <= ? OR used = 1').run(now);
  db.prepare("DELETE FROM login_sessions WHERE expires_at <= ? OR status = 'consumed'").run(now);
}

const loginSessionColumns = db.pragma('table_info(login_sessions)');
if (!loginSessionColumns.some((column) => column.name === 'device_label')) {
  db.exec("ALTER TABLE login_sessions ADD COLUMN device_label TEXT NOT NULL DEFAULT 'Pardus bilgisayarı'");
}
