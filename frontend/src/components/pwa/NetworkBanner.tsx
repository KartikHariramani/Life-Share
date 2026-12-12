import React, { useState, useEffect } from 'react';
import { WifiOff, RefreshCw, Sparkles } from 'lucide-react';

export const NetworkBanner: React.FC = () => {
  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [lastSyncedAt, setLastSyncedAt] = useState<string>(() =>
    new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  );
  const [updateWaiting, setUpdateWaiting] = useState<ServiceWorkerRegistration | null>(null);

  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      setLastSyncedAt(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
    };
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    const handleSwUpdate = (event: Event) => {
      const customEvent = event as CustomEvent<ServiceWorkerRegistration>;
      if (customEvent.detail) {
        setUpdateWaiting(customEvent.detail);
      }
    };
    window.addEventListener('raktsetu:sw-update', handleSwUpdate);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('raktsetu:sw-update', handleSwUpdate);
    };
  }, []);

  const applyUpdate = () => {
    if (updateWaiting?.waiting) {
      updateWaiting.waiting.postMessage({ type: 'SKIP_WAITING' });
      window.location.reload();
    }
  };

  if (!isOnline) {
    return (
      <div
        role="status"
        className="fixed top-16 inset-x-0 z-40 bg-amber-600 text-white px-4 py-2 text-xs font-semibold shadow-md flex items-center justify-center gap-2"
      >
        <WifiOff className="w-3.5 h-3.5 flex-shrink-0" />
        <span>
          You are offline. Last synced at {lastSyncedAt}. Live submissions require an active connection.
        </span>
      </div>
    );
  }

  if (updateWaiting) {
    return (
      <div
        role="status"
        className="fixed top-16 inset-x-0 z-40 bg-slate-900 text-white px-4 py-2 text-xs font-medium shadow-md flex items-center justify-center gap-3 border-b border-slate-700"
      >
        <Sparkles className="w-3.5 h-3.5 text-rose-400 flex-shrink-0" />
        <span>A new version of Rakt Setu is ready.</span>
        <button
          onClick={applyUpdate}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-brand-600 hover:bg-brand-700 text-white font-bold text-[11px] transition-colors"
        >
          <RefreshCw className="w-3 h-3" />
          Update Now
        </button>
      </div>
    );
  }

  return null;
};
