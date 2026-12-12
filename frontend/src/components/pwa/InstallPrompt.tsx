import React, { useState, useEffect } from 'react';
import { Download, X, Share, Smartphone } from 'lucide-react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const DISMISS_KEY = 'raktsetu_pwa_install_dismissed';

export const InstallPrompt: React.FC = () => {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState<boolean>(false);
  const [dismissed, setDismissed] = useState<boolean>(() => {
    try {
      return localStorage.getItem(DISMISS_KEY) === '1';
    } catch {
      return false;
    }
  });
  const [showGuide, setShowGuide] = useState(false);

  const isIOS =
    typeof navigator !== 'undefined' &&
    /iPad|iPhone|iPod/.test(navigator.userAgent) &&
    !(window as unknown as { MSStream?: unknown }).MSStream;

  useEffect(() => {
    const checkStandalone = () => {
      const standalone =
        window.matchMedia('(display-mode: standalone)').matches ||
        (window.navigator as unknown as { standalone?: boolean }).standalone === true;
      setIsInstalled(standalone);
    };
    checkStandalone();

    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const handleAppInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    window.addEventListener('appinstalled', handleAppInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  if (isInstalled || dismissed) return null;

  // Show prompt card either when native install prompt is ready OR on iOS Safari
  const shouldShow = Boolean(deferredPrompt) || isIOS;
  if (!shouldShow) return null;

  const handleInstall = async () => {
    if (deferredPrompt) {
      await deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      if (outcome === 'accepted') {
        setIsInstalled(true);
      }
      setDeferredPrompt(null);
    } else {
      setShowGuide(true);
    }
  };

  const handleDismiss = () => {
    setDismissed(true);
    try {
      localStorage.setItem(DISMISS_KEY, '1');
    } catch {
      // Ignore storage errors
    }
  };

  return (
    <div className="fixed bottom-20 md:bottom-5 right-4 left-4 md:left-auto md:w-80 z-40">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 p-4">
        <div className="flex items-start gap-3">
          <img
            src="/icons/icon-192.png"
            alt="Rakt Setu"
            className="w-11 h-11 rounded-xl flex-shrink-0 shadow-sm"
          />
          <div className="flex-1 min-w-0">
            <p className="text-sm font-extrabold text-slate-900">Install Rakt Setu</p>
            <p className="text-xs text-slate-500 mt-0.5 leading-snug">
              Add to your home screen for quick access, offline fallback, and an app-like experience.
            </p>
          </div>
          <button
            onClick={handleDismiss}
            aria-label="Dismiss install banner"
            className="p-1 text-slate-400 hover:text-slate-600 rounded-lg"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {showGuide || isIOS ? (
          <div className="mt-3 p-3 rounded-xl bg-rose-50 border border-rose-100 text-[11px] text-slate-700 space-y-1.5">
            <p className="font-bold text-brand-700 flex items-center gap-1.5">
              <Smartphone className="w-3.5 h-3.5" />
              {isIOS ? 'Install on iPhone / iPad' : 'Manual Install Steps'}
            </p>
            {isIOS ? (
              <p>
                Tap the <Share className="w-3 h-3 inline mx-0.5" /> <strong>Share</strong> button in Safari, then choose <strong>Add to Home Screen</strong>.
              </p>
            ) : (
              <p>Open your browser menu and select <strong>Install Rakt Setu</strong> or <strong>Add to Home Screen</strong>.</p>
            )}
          </div>
        ) : (
          <button
            onClick={handleInstall}
            className="mt-3 w-full py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-bold flex items-center justify-center gap-1.5 transition-colors shadow-sm"
          >
            <Download className="w-3.5 h-3.5" />
            Install App
          </button>
        )}
      </div>
    </div>
  );
};
