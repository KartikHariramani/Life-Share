import React from 'react';
import { Lock, LogIn, UserPlus, X } from 'lucide-react';

interface LoginRequiredModalProps {
  campaignName?: string;
  onLogin: () => void;
  onRegister: () => void;
  onClose: () => void;
}

export const LoginRequiredModal: React.FC<LoginRequiredModalProps> = ({
  campaignName,
  onLogin,
  onRegister,
  onClose,
}) => {
  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="login-required-title"
    >
      <div className="bg-white w-full max-w-md rounded-3xl shadow-2xl border border-slate-200 overflow-hidden animate-in zoom-in-95 duration-200">
        <div className="p-6 pb-4 flex items-start justify-between border-b border-slate-100">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-brand-50 border border-brand-100 flex items-center justify-center text-brand-600 flex-shrink-0">
              <Lock className="w-5 h-5" />
            </div>
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-brand-600">
                Authentication Required
              </p>
              <h2 id="login-required-title" className="text-lg font-extrabold text-slate-900 leading-tight">
                {campaignName ? campaignName : 'Blood Donation Drive'}
              </h2>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          <p className="text-sm text-slate-700 leading-relaxed">
            Please log in to your Rakt Setu account to register for this blood donation drive.
          </p>

          <div className="p-3.5 rounded-xl bg-rose-50/70 border border-rose-100 text-xs text-slate-600 leading-relaxed">
            Signing in ensures your time slot, explicit communication consent, and single-use QR pass are securely linked to your account.
          </div>

          <div className="grid grid-cols-2 gap-3 pt-1">
            <button
              onClick={onLogin}
              className="py-3 px-4 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-bold text-sm flex items-center justify-center gap-2 shadow-md shadow-brand-600/20 transition-all"
            >
              <LogIn className="w-4 h-4" />
              Login
            </button>
            <button
              onClick={onRegister}
              className="py-3 px-4 rounded-xl bg-white hover:bg-rose-50 text-slate-900 border border-slate-300 hover:border-brand-300 font-bold text-sm flex items-center justify-center gap-2 transition-all"
            >
              <UserPlus className="w-4 h-4 text-brand-600" />
              Register
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
