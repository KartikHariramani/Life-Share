import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { Logo } from '../components/common/Logo';
import { getApiErrorMessage } from '../services/api';
import {
  LogIn,
  AlertCircle,
  Eye,
  EyeOff,
  ShieldCheck,
  QrCode,
  TrendingUp,
  Bell,
  Loader2,
  Mail,
  Lock,
} from 'lucide-react';

interface LoginPageProps {
  setCurrentTab: (tab: string) => void;
  onAuthSuccess?: () => void;
}

export const LoginPage: React.FC<LoginPageProps> = ({ setCurrentTab, onAuthSuccess }) => {
  const { login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedEmail = email.trim().toLowerCase();
    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      setError('Please enter a valid email address.');
      return;
    }
    if (password.length < 4) {
      setError('Please enter your password.');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      await login(trimmedEmail, password);
      if (onAuthSuccess) {
        onAuthSuccess();
      } else {
        setCurrentTab('landing');
      }
    } catch (err: any) {
      setError(getApiErrorMessage(err, 'Invalid email or password.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-4rem)] pt-20 pb-12 px-4 sm:px-6 flex items-center justify-center bg-gradient-to-br from-rose-50/70 via-white to-slate-50">
      <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-2 rounded-3xl overflow-hidden shadow-2xl shadow-slate-200/80 border border-slate-200/80 bg-white">
        {/* Left Brand Panel */}
        <div className="hidden lg:flex flex-col justify-between p-10 bg-gradient-to-br from-brand-800 via-brand-700 to-slate-900 text-white relative overflow-hidden">
          <div className="absolute -top-24 -right-24 w-72 h-72 rounded-full bg-rose-400/15 blur-3xl pointer-events-none" />
          <div className="absolute -bottom-24 -left-16 w-72 h-72 rounded-full bg-brand-400/15 blur-3xl pointer-events-none" />

          <div className="relative z-10">
            <Logo size="lg" variant="light" showTagline />
            <h2 className="mt-10 text-3xl font-extrabold leading-tight tracking-tight">
              Turn every donation pledge into a verified arrival.
            </h2>
            <p className="mt-4 text-sm text-rose-100/85 leading-relaxed">
              Sign in to manage campaigns, track ML-predicted turnout, receive instant Telegram reminders, or verify attendance with single-use QR passes.
            </p>
          </div>

          <div className="relative z-10 space-y-3.5 mt-10">
            {[
              { icon: TrendingUp, text: 'ML-powered turnout prediction for every slot' },
              { icon: Bell, text: 'Consent-first Telegram alerts & waitlist promotion' },
              { icon: QrCode, text: 'Anti-duplicate single-use QR pass check-in' },
              { icon: ShieldCheck, text: 'Role-based access with immutable audit logs' },
            ].map(({ icon: Icon, text }) => (
              <div key={text} className="flex items-center gap-3 text-xs text-rose-50/90">
                <div className="w-8 h-8 rounded-lg bg-white/10 border border-white/15 flex items-center justify-center flex-shrink-0">
                  <Icon className="w-4 h-4 text-rose-200" />
                </div>
                <span>{text}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Right Form Panel */}
        <div className="p-7 sm:p-10 lg:p-12 flex flex-col justify-center">
          <div className="mb-8">
            <div className="lg:hidden mb-6">
              <Logo size="md" variant="dark" showTagline />
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
              Welcome back
            </h1>
            <p className="text-sm text-slate-500 mt-1.5">
              Sign in to your <span className="font-semibold text-brand-700">Rakt Setu</span> account
            </p>
          </div>

          {error && (
            <div
              role="alert"
              className="mb-6 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm flex items-start gap-2.5"
            >
              <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-5" noValidate>
            <div>
              <label htmlFor="login-email" className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-2">
                Email Address
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="login-email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full pl-10 pr-4 py-3 rounded-xl border border-slate-300 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-brand-500/30 focus:border-brand-600 transition-all text-sm placeholder-slate-400"
                />
              </div>
            </div>

            <div>
              <label htmlFor="login-password" className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-2">
                Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="w-full pl-10 pr-11 py-3 rounded-xl border border-slate-300 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-brand-500/30 focus:border-brand-600 transition-all text-sm placeholder-slate-400"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-1 rounded-md transition-colors"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3.5 bg-brand-600 hover:bg-brand-700 active:scale-[0.99] text-white font-bold rounded-xl shadow-lg shadow-brand-600/25 transition-all flex items-center justify-center gap-2 disabled:opacity-60 disabled:cursor-not-allowed text-sm"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Signing in...</span>
                </>
              ) : (
                <>
                  <LogIn className="w-4 h-4" />
                  <span>Sign In</span>
                </>
              )}
            </button>
          </form>

          <div className="mt-7 pt-6 border-t border-slate-200 text-center text-sm text-slate-500">
            <span>New to Rakt Setu? </span>
            <button
              onClick={() => setCurrentTab('register')}
              className="font-bold text-brand-600 hover:text-brand-700 transition-colors"
            >
              Create an account
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
