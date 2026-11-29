import React, { useEffect, useState } from 'react';
import { Download, WifiOff } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  const { canInstall, install } = usePWAInstall();
  if (!canInstall) return null;

  return (
    <button
      type="button"
      onClick={() => void install()}
      title="Instalar ParametrIX como aplicativo Android / Desktop"
      className="min-h-[38px] px-2.5 py-1.5 rounded-lg border border-cyan-400/45 bg-cyan-500/15 text-cyan-200 hover:bg-cyan-500/25 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
    >
      <Download className="w-3.5 h-3.5 shrink-0" />
      <span>{compact ? 'App' : 'Instalar App'}</span>
    </button>
  );
};

export const OfflineIndicator: React.FC = () => {
  const [online, setOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    const goOnline = () => setOnline(true);
    const goOffline = () => setOnline(false);
    window.addEventListener('online', goOnline);
    window.addEventListener('offline', goOffline);
    return () => {
      window.removeEventListener('online', goOnline);
      window.removeEventListener('offline', goOffline);
    };
  }, []);

  if (online) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="px-3 py-1 bg-amber-500/15 border-b border-amber-400/35 text-amber-200 text-[11px] font-mono-tabular flex items-center justify-center gap-2 shrink-0"
    >
      <WifiOff className="w-3.5 h-3.5 shrink-0" />
      <span>Modo Offline Ativo · Persistência SQLite + Prevayler + Qwen 0.5B Local operacionais</span>
    </div>
  );
};
