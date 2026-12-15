import React, { useState, useEffect, useCallback } from 'react';
import { telegramService, getApiErrorMessage } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import {
  Send,
  CheckCircle2,
  Link2,
  Unlink,
  Bell,
  ExternalLink,
  Copy,
  RefreshCw,
  AlertCircle,
  Loader2,
} from 'lucide-react';

interface Preferences {
  emergency_alerts: boolean;
  campaign_notifications: boolean;
  donation_reminders: boolean;
  request_updates: boolean;
}

export const TelegramSettingsCard: React.FC = () => {
  const { refreshUser } = useAuth();
  const [connected, setConnected] = useState(false);
  const [botUsername, setBotUsername] = useState('@raktsetuubot');
  const [botConfigured, setBotConfigured] = useState(true);
  const [prefs, setPrefs] = useState<Preferences>({
    emergency_alerts: true,
    campaign_notifications: true,
    donation_reminders: true,
    request_updates: true,
  });
  const [linkData, setLinkData] = useState<{ token: string; deep_link: string; expires_at: string } | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [copied, setCopied] = useState(false);

  const loadStatus = useCallback(async () => {
    setLoading(true);
    try {
      const data = await telegramService.getConnectionStatus();
      setConnected(Boolean(data.connected));
      setBotConfigured(Boolean(data.bot_configured));
      if (data.bot_username) setBotUsername(data.bot_username);
      if (data.preferences) setPrefs(data.preferences);
      if (data.connected) setLinkData(null);
    } catch (err: any) {
      setFeedback({ type: 'error', text: getApiErrorMessage(err, 'Unable to load Telegram status.') });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadStatus();
  }, [loadStatus]);

  // Auto-poll connection status every 3s while a linking token is active
  useEffect(() => {
    if (!linkData || connected) return;
    const timer = setInterval(async () => {
      try {
        const data = await telegramService.getConnectionStatus();
        if (data.connected) {
          setConnected(true);
          setLinkData(null);
          setFeedback({ type: 'success', text: 'Telegram connected! You will now receive Rakt Setu alerts.' });
          await refreshUser();
        }
      } catch {
        // Ignore transient polling errors
      }
    }, 3000);
    return () => clearInterval(timer);
  }, [linkData, connected, refreshUser]);

  const handleGenerateLink = async () => {
    setBusy(true);
    setFeedback(null);
    try {
      const data = await telegramService.generateLinkToken();
      setLinkData(data);
    } catch (err: any) {
      setFeedback({ type: 'error', text: getApiErrorMessage(err, 'Could not generate linking token.') });
    } finally {
      setBusy(false);
    }
  };

  const handleDisconnect = async () => {
    setBusy(true);
    setFeedback(null);
    try {
      await telegramService.disconnect();
      setConnected(false);
      setLinkData(null);
      setFeedback({ type: 'success', text: 'Telegram account disconnected.' });
    } catch (err: any) {
      setFeedback({ type: 'error', text: getApiErrorMessage(err, 'Failed to disconnect Telegram.') });
    } finally {
      setBusy(false);
    }
  };

  const handleSendTest = async () => {
    setBusy(true);
    setFeedback(null);
    try {
      const res = await telegramService.sendTestNotification();
      setFeedback({ type: 'success', text: res.message || 'Test alert delivered to your Telegram!' });
    } catch (err: any) {
      setFeedback({ type: 'error', text: getApiErrorMessage(err, 'Failed to deliver test notification.') });
    } finally {
      setBusy(false);
    }
  };

  const handleTogglePref = async (key: keyof Preferences) => {
    const nextVal = !prefs[key];
    setPrefs((prev) => ({ ...prev, [key]: nextVal }));
    try {
      const updated = await telegramService.updatePreferences({ [key]: nextVal });
      setPrefs(updated);
    } catch (err: any) {
      setPrefs((prev) => ({ ...prev, [key]: !nextVal }));
      setFeedback({ type: 'error', text: getApiErrorMessage(err, 'Could not update preference.') });
    }
  };

  const copyCommand = () => {
    if (!linkData) return;
    navigator.clipboard?.writeText(`/connect ${linkData.token}`);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="bg-slate-900 rounded-3xl border border-slate-800 p-5 sm:p-6 space-y-5 text-white">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-sky-500/15 border border-sky-500/30 text-sky-400 flex items-center justify-center flex-shrink-0">
            <Send className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-bold text-white">Telegram Notifications</h3>
            <p className="text-xs text-slate-400">
              Link {botUsername} for instant drive reminders &amp; waitlist alerts
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span
            className={`px-2.5 py-1 rounded-full text-[11px] font-bold flex items-center gap-1.5 ${
              connected
                ? 'bg-emerald-900/40 text-emerald-300 border border-emerald-700/60'
                : 'bg-slate-800 text-slate-300 border border-slate-700'
            }`}
          >
            {connected ? <CheckCircle2 className="w-3.5 h-3.5" /> : <Link2 className="w-3.5 h-3.5" />}
            {connected ? 'Connected' : 'Not Connected'}
          </span>
          <button
            type="button"
            onClick={loadStatus}
            disabled={loading}
            aria-label="Refresh Telegram connection status"
            className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 transition-colors"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {!botConfigured && (
        <div className="p-3 rounded-xl bg-amber-950/40 border border-amber-800/60 text-amber-300 text-xs flex items-start gap-2">
          <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
          <span>Telegram bot token is not configured on the server. Live delivery is unavailable.</span>
        </div>
      )}

      {feedback && (
        <div
          className={`p-3 rounded-xl text-xs flex items-start gap-2 border ${
            feedback.type === 'success'
              ? 'bg-emerald-950/40 border-emerald-800/60 text-emerald-300'
              : 'bg-rose-950/40 border-rose-800/60 text-rose-300'
          }`}
        >
          <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
          <span>{feedback.text}</span>
        </div>
      )}

      {connected ? (
        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={handleSendTest}
            disabled={busy}
            className="flex-1 sm:flex-none px-4 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold flex items-center justify-center gap-1.5 transition-colors disabled:opacity-50"
          >
            {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
            Send Test Alert
          </button>
          <button
            type="button"
            onClick={handleDisconnect}
            disabled={busy}
            className="flex-1 sm:flex-none px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-rose-950/60 hover:text-rose-300 border border-slate-700 text-slate-300 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors disabled:opacity-50"
          >
            <Unlink className="w-3.5 h-3.5" />
            Disconnect Telegram
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {!linkData ? (
            <button
              type="button"
              onClick={handleGenerateLink}
              disabled={busy}
              className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold flex items-center justify-center gap-2 transition-colors disabled:opacity-50"
            >
              {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Link2 className="w-4 h-4" />}
              Connect Telegram
            </button>
          ) : (
            <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-3">
              <p className="text-xs text-slate-300 leading-relaxed">
                1. Tap <strong>Open {botUsername} in Telegram</strong> and press <strong>Start</strong>.
                <br />
                2. If Telegram opens an existing chat without a Start button, tap <strong>Copy /connect command</strong> and paste it into the chat. This card updates automatically once linked (expires in 10 min).
              </p>
              <div className="flex flex-col sm:flex-row gap-2">
                <a
                  href={linkData.deep_link}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-4 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold flex items-center justify-center gap-1.5"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  Open {botUsername} in Telegram
                </a>
                <button
                  type="button"
                  onClick={copyCommand}
                  className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold flex items-center justify-center gap-1.5 border border-slate-700"
                >
                  <Copy className="w-3.5 h-3.5" />
                  {copied ? 'Copied /connect command!' : 'Copy /connect command'}
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Notification Preferences */}
      <div className="pt-4 border-t border-slate-800 space-y-3">
        <p className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
          <Bell className="w-3.5 h-3.5 text-brand-400" />
          Notification Preferences
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {[
            { key: 'campaign_notifications' as const, label: 'Campaign Updates & Waitlist' },
            { key: 'donation_reminders' as const, label: 'Pre-Drive Reminders (T-3 / T-1)' },
            { key: 'emergency_alerts' as const, label: 'Emergency Blood Alerts' },
            { key: 'request_updates' as const, label: 'Request Status Updates' },
          ].map((item) => (
            <label
              key={item.key}
              className="flex items-center justify-between gap-3 p-3 rounded-xl bg-slate-950 border border-slate-800 cursor-pointer hover:border-slate-700"
            >
              <span className="text-xs font-medium text-slate-200">{item.label}</span>
              <input
                type="checkbox"
                checked={prefs[item.key]}
                onChange={() => handleTogglePref(item.key)}
                className="w-4 h-4 rounded accent-brand-600 cursor-pointer"
              />
            </label>
          ))}
        </div>
      </div>
    </div>
  );
};
