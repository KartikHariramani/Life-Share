import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

/**
 * Load key=value pairs from .env into process.env without overwriting existing env vars.
 */
export function loadDotEnv(envPath = path.resolve(process.cwd(), '.env')) {
  if (!fs.existsSync(envPath)) return;
  const raw = fs.readFileSync(envPath, 'utf8');
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq <= 0) continue;
    const key = trimmed.slice(0, eq).trim();
    let val = trimmed.slice(eq + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (process.env[key] === undefined) {
      process.env[key] = val;
    }
  }
}

export function initTelegramSchema(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS telegram_link_tokens (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      token TEXT UNIQUE NOT NULL,
      expires_at TEXT NOT NULL,
      used INTEGER DEFAULT 0,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(user_id) REFERENCES profiles(id)
    );
    CREATE INDEX IF NOT EXISTS idx_tg_link_token ON telegram_link_tokens(token);
    CREATE TABLE IF NOT EXISTS notification_preferences (
      id TEXT PRIMARY KEY,
      user_id TEXT UNIQUE NOT NULL,
      emergency_alerts INTEGER DEFAULT 1,
      campaign_notifications INTEGER DEFAULT 1,
      donation_reminders INTEGER DEFAULT 1,
      request_updates INTEGER DEFAULT 1,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(user_id) REFERENCES profiles(id)
    );
  `);
}

export function getOrCreatePrefs(db, userId) {
  let row = db.prepare('SELECT * FROM notification_preferences WHERE user_id = ?').get(userId);
  if (!row) {
    db.prepare('INSERT INTO notification_preferences(id, user_id) VALUES(?, ?)').run(crypto.randomUUID(), userId);
    row = db.prepare('SELECT * FROM notification_preferences WHERE user_id = ?').get(userId);
  }
  return {
    emergency_alerts: Boolean(row.emergency_alerts),
    campaign_notifications: Boolean(row.campaign_notifications),
    donation_reminders: Boolean(row.donation_reminders),
    request_updates: Boolean(row.request_updates),
  };
}

export async function sendTelegramWithRetry(chatId, text, replyMarkup = null, maxAttempts = 3) {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token) return { ok: false, error: 'TELEGRAM_BOT_TOKEN is not configured.' };
  if (!chatId) return { ok: false, error: 'No Telegram chat_id linked.' };

  const payload = { chat_id: chatId, text, parse_mode: 'HTML' };
  if (replyMarkup) payload.reply_markup = replyMarkup;

  let lastErr = 'Unknown error';
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const resp = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(6000),
      });
      if (resp.ok) return { ok: true, error: null };
      lastErr = `Telegram HTTP ${resp.status}`;
      if (resp.status >= 400 && resp.status < 500 && resp.status !== 429) break;
    } catch (e) {
      lastErr = e?.message || String(e);
    }
    if (attempt < maxAttempts) {
      await new Promise((r) => setTimeout(r, 400 * attempt));
    }
  }
  return { ok: false, error: lastErr };
}

export function redeemLinkToken(db, tokenStr, chatId, auditFn) {
  const tok = db.prepare('SELECT * FROM telegram_link_tokens WHERE token = ?').get(String(tokenStr || '').trim());
  if (!tok) return { ok: false, message: 'Invalid linking token. Please generate a fresh link from Rakt Setu.' };
  if (tok.used) return { ok: false, message: 'This linking token has already been used. Please generate a new one in Rakt Setu.' };
  if (new Date(tok.expires_at).getTime() < Date.now()) {
    return { ok: false, message: 'This linking token has expired. Please generate a new one in Rakt Setu.' };
  }

  const existingOther = db
    .prepare('SELECT id FROM profiles WHERE telegram_chat_id = ? AND id != ?')
    .get(String(chatId), tok.user_id);
  if (existingOther) {
    return {
      ok: false,
      message: 'This Telegram account is already linked to another Rakt Setu account. Disconnect it first with /disconnect.',
    };
  }

  const user = db.prepare('SELECT * FROM profiles WHERE id = ?').get(tok.user_id);
  if (!user) return { ok: false, message: 'Account no longer exists.' };

  db.prepare('UPDATE profiles SET telegram_chat_id = ?, updated_at = ? WHERE id = ?').run(
    String(chatId),
    new Date().toISOString(),
    user.id
  );
  db.prepare('UPDATE telegram_link_tokens SET used = 1 WHERE id = ?').run(tok.id);
  getOrCreatePrefs(db, user.id);
  if (auditFn) auditFn(user, 'telegram.linked', 'user', user.id);
  return { ok: true, message: `Your Rakt Setu account (${user.full_name}) is now securely linked to Telegram!` };
}

export async function handleTelegramUpdate(db, update, auditFn) {
  try {
    if (!update?.message) return;
    const msg = update.message;
    const chatId = String(msg.chat.id);
    const firstName = msg.from?.first_name || 'Friend';
    const text = (msg.text || '').trim();
    const linkedUser = db.prepare('SELECT * FROM profiles WHERE telegram_chat_id = ?').get(chatId);

    if (text.startsWith('/start')) {
      const parts = text.split(/\s+/);
      if (parts.length > 1 && parts[1]) {
        const res = redeemLinkToken(db, parts[1], chatId, auditFn);
        await sendTelegramWithRetry(
          chatId,
          `${res.ok ? '✅' : '⚠️'} <b>Rakt Setu Account Linking</b>\n\n${res.message}\n\nUse /help to view all commands.`
        );
        return;
      }
      const welcome =
        `👋 <b>Welcome to Rakt Setu, ${firstName}!</b>\n` +
        `<i>“Connecting Lives, One Drop at a Time”</i>\n\n` +
        (linkedUser
          ? `✅ Linked to your Rakt Setu account.\n\n`
          : `ℹ️ Your Telegram is not yet linked to a Rakt Setu account.\nLog into Rakt Setu → Donor Dashboard → <b>Connect Telegram</b>.\n\n`) +
        `<b>Commands:</b>\n/status · /connect · /disconnect · /notifications · /stop · /drives · /help`;
      await sendTelegramWithRetry(chatId, welcome);
      return;
    }

    if (text.startsWith('/connect')) {
      const parts = text.split(/\s+/);
      if (parts.length < 2 || !parts[1]) {
        await sendTelegramWithRetry(
          chatId,
          '🔗 Sign in to Rakt Setu, click <b>Connect Telegram</b> in your dashboard, and paste the <code>/connect &lt;token&gt;</code> command here.'
        );
        return;
      }
      const res = redeemLinkToken(db, parts[1], chatId, auditFn);
      await sendTelegramWithRetry(chatId, `${res.ok ? '✅' : '⚠️'} ${res.message}`);
      return;
    }

    if (text === '/disconnect') {
      if (!linkedUser) {
        await sendTelegramWithRetry(chatId, 'ℹ️ This Telegram account is not currently linked to any Rakt Setu profile.');
        return;
      }
      db.prepare('UPDATE profiles SET telegram_chat_id = NULL, updated_at = ? WHERE id = ?').run(
        new Date().toISOString(),
        linkedUser.id
      );
      if (auditFn) auditFn(linkedUser, 'telegram.disconnected', 'user', linkedUser.id);
      await sendTelegramWithRetry(chatId, '✅ Your Telegram account has been disconnected from Rakt Setu.');
      return;
    }

    if (text === '/status') {
      if (!linkedUser) {
        await sendTelegramWithRetry(chatId, '🔒 <b>Not Connected</b>\nSign in to Rakt Setu and click <b>Connect Telegram</b>.');
        return;
      }
      const prefs = getOrCreatePrefs(db, linkedUser.id);
      const activeCount = db
        .prepare("SELECT COUNT(*) as c FROM registrations WHERE donor_id = ? AND status IN ('confirmed','registered','waitlisted')")
        .get(linkedUser.id)?.c;
      await sendTelegramWithRetry(
        chatId,
        `📋 <b>Rakt Setu Status</b>\n• <b>Connected:</b> Yes\n• <b>Role:</b> ${linkedUser.role}\n• <b>Active Registrations:</b> ${activeCount || 0}\n• <b>Campaign Alerts:</b> ${prefs.campaign_notifications ? 'On' : 'Off'}\n• <b>Reminders:</b> ${prefs.donation_reminders ? 'On' : 'Off'}`
      );
      return;
    }

    if (text === '/notifications') {
      if (!linkedUser) {
        await sendTelegramWithRetry(chatId, '🔒 Please link your Rakt Setu account first using /connect.');
        return;
      }
      const prefs = getOrCreatePrefs(db, linkedUser.id);
      await sendTelegramWithRetry(
        chatId,
        `🔔 <b>Notification Preferences</b>\n• Emergency Alerts: ${prefs.emergency_alerts ? 'On' : 'Off'}\n• Campaign Updates: ${prefs.campaign_notifications ? 'On' : 'Off'}\n• Donation Reminders: ${prefs.donation_reminders ? 'On' : 'Off'}\n• Request Updates: ${prefs.request_updates ? 'On' : 'Off'}`
      );
      return;
    }

    if (text === '/stop') {
      if (!linkedUser) {
        await sendTelegramWithRetry(chatId, 'ℹ️ Your Telegram account is not linked to Rakt Setu.');
        return;
      }
      getOrCreatePrefs(db, linkedUser.id);
      db.prepare(
        'UPDATE notification_preferences SET emergency_alerts=0, campaign_notifications=0, donation_reminders=0, request_updates=0, updated_at=? WHERE user_id=?'
      ).run(new Date().toISOString(), linkedUser.id);
      await sendTelegramWithRetry(chatId, '⏸️ All Rakt Setu Telegram notifications have been paused.');
      return;
    }

    if (text === '/drives') {
      const drives = db.prepare("SELECT name, drive_date, start_time, end_time, venue FROM campaigns WHERE status IN ('live','approved') LIMIT 5").all();
      if (!drives.length) {
        await sendTelegramWithRetry(chatId, 'ℹ️ No live blood donation drives right now.');
        return;
      }
      const lines = drives.map((c) => `• <b>${c.name}</b>\n  📅 ${c.drive_date} | ⏰ ${c.start_time}-${c.end_time}\n  📍 ${c.venue}`);
      await sendTelegramWithRetry(chatId, `🩸 <b>Active Blood Donation Drives:</b>\n\n${lines.join('\n\n')}`);
      return;
    }

    await sendTelegramWithRetry(
      chatId,
      '🩸 <b>Rakt Setu Bot Help</b>\n/start · /connect &lt;token&gt; · /disconnect · /status · /notifications · /stop · /drives · /help'
    );
  } catch (err) {
    console.error('Telegram update error:', err);
  }
}

export function startTelegramPolling(db, auditFn) {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token) return () => {};
  let active = true;
  let offset = 0;

  (async () => {
    try {
      await fetch(`https://api.telegram.org/bot${token}/deleteWebhook`, { method: 'POST', signal: AbortSignal.timeout(5000) });
    } catch {}
    while (active) {
      try {
        const resp = await fetch(`https://api.telegram.org/bot${token}/getUpdates?offset=${offset + 1}&timeout=8`, {
          signal: AbortSignal.timeout(12000),
        });
        if (resp.ok) {
          const data = await resp.json();
          for (const upd of data.result || []) {
            offset = upd.update_id;
            await handleTelegramUpdate(db, upd, auditFn);
          }
        }
      } catch {
        await new Promise((r) => setTimeout(r, 2000));
      }
      await new Promise((r) => setTimeout(r, 500));
    }
  })();

  return () => {
    active = false;
  };
}
