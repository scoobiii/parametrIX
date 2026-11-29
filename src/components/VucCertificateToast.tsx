import React, { useCallback, useEffect, useRef, useState } from 'react';
import { CheckCircle2, ShieldCheck, X } from 'lucide-react';
import {
  VUC_TOAST_EVENT_NAME,
  dismissVucToast,
  enqueueVucToast,
  type VucCertificateToastNotification,
} from '../kernel/vucToastNotifier';

interface VucCertificateToastProps {
  autoDismissMs?: number;
  maxVisible?: number;
}

export const VucCertificateToast: React.FC<VucCertificateToastProps> = ({
  autoDismissMs = 6000,
  maxVisible = 4,
}) => {
  const [toasts, setToasts] = useState<VucCertificateToastNotification[]>([]);
  const timersRef = useRef<Map<string, number>>(new Map());

  const handleDismiss = useCallback((id: string) => {
    const existingTimer = timersRef.current.get(id);
    if (existingTimer !== undefined) {
      window.clearTimeout(existingTimer);
      timersRef.current.delete(id);
    }
    setToasts((prev) => dismissVucToast(prev, id));
  }, []);

  useEffect(() => {
    const onVerified = (evt: Event) => {
      const customEvt = evt as CustomEvent<VucCertificateToastNotification>;
      const detail = customEvt.detail;
      if (!detail || !detail.id || !detail.vucId) return;

      setToasts((prev) => {
        const next = enqueueVucToast(prev, detail, maxVisible);
        if (next.some((item) => item.id === detail.id) && !timersRef.current.has(detail.id)) {
          const timerId = window.setTimeout(() => {
            timersRef.current.delete(detail.id);
            setToasts((curr) => dismissVucToast(curr, detail.id));
          }, autoDismissMs);
          timersRef.current.set(detail.id, timerId);
        }
        return next;
      });
    };

    window.addEventListener(VUC_TOAST_EVENT_NAME, onVerified as EventListener);
    return () => {
      window.removeEventListener(VUC_TOAST_EVENT_NAME, onVerified as EventListener);
      timersRef.current.forEach((timerId) => window.clearTimeout(timerId));
      timersRef.current.clear();
    };
  }, [autoDismissMs, maxVisible]);

  if (toasts.length === 0) return null;

  return (
    <aside
      aria-label="Notificações de Certificado VUC Ed25519"
      className="fixed top-4 right-4 z-[60] flex flex-col gap-2.5 w-[min(92vw,390px)] pointer-events-none"
    >
      {toasts.map((toast) => (
        <div
          key={toast.id}
          role="status"
          aria-live="polite"
          data-testid="vuc-certificate-toast"
          className="pointer-events-auto rounded-xl bg-[#0d1420]/95 backdrop-blur-md border border-emerald-400/45 shadow-2xl shadow-emerald-950/40 px-3.5 py-3 text-slate-100"
        >
          <div className="flex items-start gap-2.5">
            <div className="mt-0.5 p-1.5 rounded-lg bg-emerald-500/15 border border-emerald-400/35 shrink-0">
              <ShieldCheck className="w-4 h-4 text-emerald-300" />
            </div>

            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 min-w-0">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <span className="text-xs font-semibold text-emerald-200 truncate">
                    Certificado VUC (Ed25519) Verificado
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => handleDismiss(toast.id)}
                  aria-label="Fechar notificação VUC"
                  className="p-0.5 rounded text-slate-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer shrink-0"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-mono-tabular">
                <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 border border-emerald-400/30 text-emerald-300 font-semibold">
                  {toast.vucId}
                </span>
                <span className="px-1.5 py-0.5 rounded bg-[#141c2b] border border-white/10 text-sky-300 truncate max-w-[170px]">
                  {toast.domain}
                </span>
              </div>

              <p className="text-[11px] text-slate-300 leading-snug">{toast.reason}</p>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5 text-[10px] font-mono-tabular text-slate-400">
                <span className="truncate">SHA-256: {toast.hashProcesso.slice(0, 14)}...</span>
                <span className="truncate">Ed25519: {toast.signaturePreview}</span>
              </div>
            </div>
          </div>
        </div>
      ))}
    </aside>
  );
};
