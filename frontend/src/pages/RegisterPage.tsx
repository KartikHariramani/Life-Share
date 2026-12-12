import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { authService, getApiErrorMessage } from '../services/api';
import { Logo } from '../components/common/Logo';
import {
  UserPlus,
  AlertCircle,
  Heart,
  Users,
  Eye,
  EyeOff,
  Loader2,
  Mail,
  Lock,
  Phone,
  User as UserIcon,
  CheckCircle2,
} from 'lucide-react';

interface RegisterPageProps {
  setCurrentTab: (tab: string) => void;
  onAuthSuccess?: (role: 'donor' | 'organizer') => void;
}

export const RegisterPage: React.FC<RegisterPageProps> = ({ setCurrentTab, onAuthSuccess }) => {
  const { login } = useAuth();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [phone, setPhone] = useState('+91 ');
  const [role, setRole] = useState<'donor' | 'organizer'>('donor');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = fullName.trim();
    const trimmedEmail = email.trim().toLowerCase();

    if (trimmedName.length < 2) {
      setError('Please enter your full name.');
      return;
    }
    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      setError('Please enter a valid email address.');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters long.');
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const data = await authService.register({
        full_name: trimmedName,
        email: trimmedEmail,
        password,
        phone: phone.trim(),
        role,
      });
      localStorage.setItem('raktsetu_token', data.access_token);
      localStorage.removeItem('lifeshare_token');
      await login(trimmedEmail, password);
      if (onAuthSuccess) {
        onAuthSuccess(role);
      } else {
        setCurrentTab(role);
      }
    } catch (err: any) {
      setError(getApiErrorMessage(err, 'Registration failed.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-4rem)] pt-20 pb-12 px-4 sm:px-6 flex items-center justify-center bg-gradient-to-br from-rose-50/70 via-white to-slate-50">
      <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-2 rounded-3xl overflow-hidden shadow-2xl shadow-slate-200/80 border border-slate-200/80 bg-white">
        {/* Left Brand Panel */}
        <div className="hidden lg:flex flex-col justify-between p-10 bg-gradient-to-br from-slate-900 via-brand-900 to-brand-700 text-white relative overflow-hidden">
          <div className="absolute -top-20 -left-20 w-72 h-72 rounded-full bg-rose-400/15 blur-3xl pointer-events-none" />
          <div className="relative z-10">
            <Logo size="lg" variant="light" showTagline />
            <h2 className="mt-10 text-3xl font-extrabold leading-tight tracking-tight">
              Be the bridge between intention and a life saved.
            </h2>
            <p className="mt-4 text-sm text-rose-100/85 leading-relaxed">
              Create a free Rakt Setu profile as a Blood Donor or Drive Organizer and join a transparent, consent-first blood donation mobilisation network.
            </p>
          </div>

          <div className="relative z-10 space-y-3 mt-10 bg-white/10 border border-white/15 rounded-2xl p-5 backdrop-blur-sm">
            <p className="text-xs font-bold uppercase tracking-wider text-rose-200">Why register on Rakt Setu?</p>
            {[
              'Book exact 30-minute time slots with zero queue stress',
              '2-tier explicit consent — you control every notification',
              'Instant digital QR pass for verified check-in at drives',
              'Organizers get live ML turnout prediction & waitlist tools',
            ].map((item) => (
              <div key={item} className="flex items-start gap-2.5 text-xs text-white/90">
                <CheckCircle2 className="w-4 h-4 text-emerald-300 flex-shrink-0 mt-0.5" />
                <span>{item}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Right Form Panel */}
        <div className="p-7 sm:p-10">
          <div className="mb-6">
            <div className="lg:hidden mb-5">
              <Logo size="md" variant="dark" showTagline />
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
              Join Rakt Setu
            </h1>
            <p className="text-sm text-slate-500 mt-1">
              Create your account and start connecting lives.
            </p>
          </div>

          {error && (
            <div
              role="alert"
              className="mb-5 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm flex items-start gap-2.5"
            >
              <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleRegister} className="space-y-4" noValidate>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-2">
                Register as
              </label>
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setRole('donor')}
                  className={`p-3.5 rounded-xl border-2 text-left transition-all flex items-start gap-2.5 ${
                    role === 'donor'
                      ? 'bg-brand-50 border-brand-600 text-brand-900 shadow-sm'
                      : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300'
                  }`}
                >
                  <Heart className={`w-4 h-4 mt-0.5 flex-shrink-0 ${role === 'donor' ? 'text-brand-600' : 'text-slate-400'}`} />
                  <div>
                    <span className="block text-sm font-bold leading-tight">Blood Donor</span>
                    <span className="text-[11px] text-slate-500">Book slots & QR pass</span>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setRole('organizer')}
                  className={`p-3.5 rounded-xl border-2 text-left transition-all flex items-start gap-2.5 ${
                    role === 'organizer'
                      ? 'bg-brand-50 border-brand-600 text-brand-900 shadow-sm'
                      : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300'
                  }`}
                >
                  <Users className={`w-4 h-4 mt-0.5 flex-shrink-0 ${role === 'organizer' ? 'text-brand-600' : 'text-slate-400'}`} />
                  <div>
                    <span className="block text-sm font-bold leading-tight">Organizer</span>
                    <span className="text-[11px] text-slate-500">Host & manage drives</span>
                  </div>
                </button>
              </div>
            </div>

            <div>
              <label htmlFor="reg-name" className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                Full Name
              </label>
              <div className="relative">
                <UserIcon className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="reg-name"
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="e.g. Aarav Patel"
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-brand-500/30 focus:border-brand-600 transition-all text-sm placeholder-slate-400"
                />
              </div>
            </div>

            <div>
              <label htmlFor="reg-email" className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                Email Address
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="reg-email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-brand-500/30 focus:border-brand-600 transition-all text-sm placeholder-slate-400"
                />
              </div>
            </div>

            <div>
              <label htmlFor="reg-phone" className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                Phone Number
              </label>
              <div className="relative">
                <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="reg-phone"
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 98765 43210"
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-brand-500/30 focus:border-brand-600 transition-all text-sm placeholder-slate-400"
                />
              </div>
            </div>

            <div>
              <label htmlFor="reg-password" className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="reg-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={6}
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimum 6 characters"
                  className="w-full pl-10 pr-11 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-brand-500/30 focus:border-brand-600 transition-all text-sm placeholder-slate-400"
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
              className="w-full py-3.5 mt-2 bg-brand-600 hover:bg-brand-700 active:scale-[0.99] text-white font-bold rounded-xl shadow-lg shadow-brand-600/25 transition-all flex items-center justify-center gap-2 disabled:opacity-60 disabled:cursor-not-allowed text-sm"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Creating Account...</span>
                </>
              ) : (
                <>
                  <UserPlus className="w-4 h-4" />
                  <span>Create Rakt Setu Account</span>
                </>
              )}
            </button>
          </form>

          <div className="mt-6 pt-5 border-t border-slate-200 text-center text-sm text-slate-500">
            Already registered?{' '}
            <button
              onClick={() => setCurrentTab('login')}
              className="font-bold text-brand-600 hover:text-brand-700 transition-colors"
            >
              Sign in here
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
