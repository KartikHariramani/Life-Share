import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import crypto from 'node:crypto';
import { initTelegramSchema, getOrCreatePrefs, redeemLinkToken } from '../src/telegram.js';

test('Telegram schema, link-token single-use, duplicate chat guard, and preferences', () => {
  const db = new DatabaseSync(':memory:');
  db.exec(`
    CREATE TABLE profiles (
      id TEXT PRIMARY KEY,
      email TEXT UNIQUE NOT NULL,
      hashed_password TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'donor',
      full_name TEXT NOT NULL,
      telegram_chat_id TEXT,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE registrations (
      id TEXT PRIMARY KEY,
      donor_id TEXT NOT NULL,
      status TEXT DEFAULT 'registered'
    );
  `);
  initTelegramSchema(db);

  const u1 = crypto.randomUUID();
  const u2 = crypto.randomUUID();
  db.prepare('INSERT INTO profiles(id, email, hashed_password, role, full_name) VALUES(?, ?, ?, ?, ?)').run(u1, 'd1@test.com', 'hash', 'donor', 'Donor One');
  db.prepare('INSERT INTO profiles(id, email, hashed_password, role, full_name) VALUES(?, ?, ?, ?, ?)').run(u2, 'd2@test.com', 'hash', 'donor', 'Donor Two');

  const tok1 = 'tok_one_123456';
  const tok2 = 'tok_two_123456';
  const future = new Date(Date.now() + 600_000).toISOString();
  db.prepare('INSERT INTO telegram_link_tokens(id, user_id, token, expires_at, used) VALUES(?, ?, ?, ?, 0)').run(crypto.randomUUID(), u1, tok1, future);
  db.prepare('INSERT INTO telegram_link_tokens(id, user_id, token, expires_at, used) VALUES(?, ?, ?, ?, 0)').run(crypto.randomUUID(), u2, tok2, future);

  const res1 = redeemLinkToken(db, tok1, '999000111');
  assert.equal(res1.ok, true);

  // Single-use enforcement
  const resReuse = redeemLinkToken(db, tok1, '999000111');
  assert.equal(resReuse.ok, false);

  // Duplicate chat_id for another user must fail
  const resDup = redeemLinkToken(db, tok2, '999000111');
  assert.equal(resDup.ok, false);

  // Default preferences created
  const prefs = getOrCreatePrefs(db, u1);
  assert.equal(prefs.emergency_alerts, true);
  assert.equal(prefs.donation_reminders, true);
});
