import React, { useCallback, useEffect, useState } from 'react';
import {
  CloudUpload,
  Database,
  Loader2,
  Plus,
  RefreshCw,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { verifyFormalVucAndNotify } from '../kernel/vucToastNotifier';
import type { FormalVucCertificate } from '../types/cad';

interface GoogleSqlAccountRow {
  googleUid: string;
  email: string;
  displayName: string;
  role: string;
  workspaceSlug: string;
  firestoreDbId: string;
  syncTarget: string;
  lastSyncVuc: string;
  updatedAt: string;
}

interface GoogleSqlWorkspaceRecord {
  id: string;
  googleUid: string;
  recordKey: string;
  category: string;
  payloadJson: string;
  vucHash: string;
  updatedAt: string;
}

interface RingBufferSyncTargetRow {
  targetId: string;
  googleUid: string;
  kind: 'colab' | 'gcloud' | 'docker-shm';
  endpointUrl: string;
  ringCapacity: number;
  lastBatchHash: string;
  lastSyncAt: string;
  status: string;
}

interface GoogleSqlAccountSummary {
  account: GoogleSqlAccountRow | null;
  records: GoogleSqlWorkspaceRecord[];
  syncTargets: RingBufferSyncTargetRow[];
}

interface GoogleSqlAccountCardProps {
  compact?: boolean;
  activePartName?: string;
  activePresetId?: string;
  onNotify?: (msg: string) => void;
}

export const GoogleSqlAccountCard: React.FC<GoogleSqlAccountCardProps> = ({
  compact = false,
  activePartName = 'Modelo CAD Ativo',
  activePresetId = 'custom',
  onNotify,
}) => {
  const {
    user,
    backendProfile,
    sessionToken,
    firebaseIdToken,
    authBusy,
    reuseOrSignInGoogle,
  } = useAuth();

  const [summary, setSummary] = useState<GoogleSqlAccountSummary | null>(null);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [recordKeyInput, setRecordKeyInput] = useState('');
  const [recordCategoryInput, setRecordCategoryInput] = useState('cad-snapshot');
  const [ringTargetUrl, setRingTargetUrl] = useState('');

  const bearerToken = firebaseIdToken || sessionToken;
  const activeGoogleEmail =
    user?.email || (backendProfile?.provider === 'google' ? backendProfile.email : null);

  const authHeaders = useCallback((): Record<string, string> => {
    const headers: Record<string, string> = {};
    if (bearerToken) {
      headers.Authorization = `Bearer ${bearerToken}`;
    }
    return headers;
  }, [bearerToken]);

  const loadAccountSummary = useCallback(async () => {
    if (!bearerToken && !activeGoogleEmail) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      const resp = await fetch('/api/google-sql/account', {
        credentials: 'include',
        headers: authHeaders(),
      });
      if (!resp.ok) {
        if (resp.status === 401) {
          setSummary(null);
          return;
        }
        const errData = (await resp.json().catch(() => ({}))) as { error?: string };
        throw new Error(errData.error || 'Falha ao consultar SQL Google associado à conta.');
      }
      const data = (await resp.json()) as GoogleSqlAccountSummary;
      setSummary(data);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }, [activeGoogleEmail, authHeaders, bearerToken]);

  useEffect(() => {
    void loadAccountSummary();
  }, [loadAccountSummary]);

  const handleSaveSqlRecord = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const key =
      recordKeyInput.trim() ||
      `${activePartName.replace(/\s+/g, '_').toLowerCase()}_${new Date().toISOString().slice(11, 19)}`;
    setBusy(true);
    setErrorMsg(null);
    try {
      const resp = await fetch('/api/google-sql/records', {
        method: 'POST',
        credentials: 'include',
        headers: { ...authHeaders(), 'Content-Type': 'application/json' },
        body: JSON.stringify({
          recordKey: key,
          category: recordCategoryInput,
          payload: {
            partName: activePartName,
            presetId: activePresetId,
            savedAt: new Date().toISOString(),
          },
        }),
      });
      const data = (await resp.json()) as {
        record?: GoogleSqlWorkspaceRecord;
        formalVuc?: FormalVucCertificate;
        error?: string;
      };
      if (!resp.ok) throw new Error(data.error || 'Falha ao gravar registro no SQL Google.');
      setRecordKeyInput('');
      const msg = `Registro SQL "${key}" vinculado à conta Google (${data.record?.vucHash.slice(0, 12)}).`;
      setStatusMsg(msg);
      onNotify?.(msg);
      if (data.formalVuc) {
        void verifyFormalVucAndNotify(data.formalVuc, { domain: 'GOOGLE_SQL_RECORD' });
      }
      await loadAccountSummary();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteRecord = async (id: string) => {
    setBusy(true);
    setErrorMsg(null);
    try {
      const resp = await fetch(`/api/google-sql/records/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        credentials: 'include',
        headers: authHeaders(),
      });
      if (!resp.ok) throw new Error('Falha ao excluir registro SQL Google.');
      await loadAccountSummary();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  const handleSyncRingBuffer = async () => {
    setBusy(true);
    setErrorMsg(null);
    try {
      const targets = ringTargetUrl.trim() ? [ringTargetUrl.trim()] : [];
      const resp = await fetch('/api/google-sql/sync-ring-buffer', {
        method: 'POST',
        credentials: 'include',
        headers: { ...authHeaders(), 'Content-Type': 'application/json' },
        body: JSON.stringify({
          targets,
          entries: [
            {
              key: activePartName,
              presetId: activePresetId,
              timestamp: new Date().toISOString(),
            },
          ],
        }),
      });
      const data = (await resp.json()) as {
        batchHash?: string;
        targetResults?: Array<{ status: string; target: string }>;
        formalVuc?: FormalVucCertificate;
        error?: string;
      };
      if (!resp.ok) throw new Error(data.error || 'Erro ao distribuir Ring Buffer.');
      const msg = `Ring Buffer sincronizado (batch ${data.batchHash?.slice(0, 12)}) · ${(data.targetResults ?? []).length} destino(s).`;
      setStatusMsg(msg);
      onNotify?.(msg);
      if (data.formalVuc) {
        void verifyFormalVucAndNotify(data.formalVuc, { domain: 'RING_BUFFER_SYNC' });
      }
      await loadAccountSummary();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  if (!activeGoogleEmail) {
    return (
      <div className="p-4 bg-[#111620] border border-sky-500/25 rounded-xl space-y-3">
        <div className="flex items-center gap-2">
          <Database className="w-4 h-4 text-sky-400 shrink-0" />
          <div className="text-xs font-semibold text-slate-100">
            SQL Google Associado à Conta &amp; Ring Buffer
          </div>
        </div>
        <p className="text-[11px] text-slate-400 leading-relaxed">
          Autentique-se ou reaproveite sua sessão Google ativa para vincular tabelas SQLite relacionais + Firestore nomeado ao seu UID Google e distribuir o Ring Buffer local para Colab/GCloud.
        </p>
        <button
          type="button"
          disabled={authBusy || busy}
          onClick={async () => {
            await reuseOrSignInGoogle('client');
            await loadAccountSummary();
          }}
          className="min-h-[38px] px-3.5 py-1.5 text-xs font-semibold bg-sky-500 text-slate-950 rounded-lg hover:bg-sky-400 disabled:opacity-50 inline-flex items-center gap-2 cursor-pointer"
        >
          {authBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ShieldCheck className="w-3.5 h-3.5" />}
          <span>Conectar / Reaproveitar Conta Google</span>
        </button>
      </div>
    );
  }

  return (
    <div className="p-4 bg-[#111620] border border-sky-500/25 rounded-xl space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Database className="w-4 h-4 text-sky-400 shrink-0" />
          <div className="min-w-0">
            <h3 className="font-display text-xs sm:text-sm font-semibold text-slate-100 truncate">
              SQL Google Associado à Conta
            </h3>
            <p className="text-[10px] font-mono-tabular text-slate-400 truncate">
              {activeGoogleEmail} · Firestore: {summary?.account?.firestoreDbId || 'ai-studio-parametricforge'}
            </p>
          </div>
        </div>
        <button
          type="button"
          disabled={busy}
          onClick={() => void loadAccountSummary()}
          className="px-2.5 py-1 text-[11px] border border-white/12 bg-[#0c1017] text-slate-200 hover:text-white rounded-lg inline-flex items-center gap-1 cursor-pointer"
        >
          <RefreshCw className={`w-3 h-3 ${busy ? 'animate-spin' : ''}`} />
          Sincronizar
        </button>
      </div>

      {summary?.account && (
        <div className="grid grid-cols-2 gap-2 p-2.5 bg-[#0c1017] border border-white/8 rounded-lg text-[10px] font-mono-tabular text-slate-300">
          <div className="truncate">
            <span className="text-slate-500">Workspace: </span>
            {summary.account.workspaceSlug}
          </div>
          <div className="truncate">
            <span className="text-slate-500">Último VUC: </span>
            {summary.account.lastSyncVuc.slice(0, 14)}
          </div>
          <div className="truncate">
            <span className="text-slate-500">Registros SQL: </span>
            {summary.records.length}
          </div>
          <div className="truncate">
            <span className="text-slate-500">Atualizado: </span>
            {summary.account.updatedAt.slice(11, 19)} UTC
          </div>
        </div>
      )}

      <form onSubmit={handleSaveSqlRecord} className="flex flex-wrap gap-2">
        <input
          type="text"
          value={recordKeyInput}
          onChange={(e) => setRecordKeyInput(e.target.value)}
          placeholder={`Chave SQL (${activePartName.slice(0, 22)})`}
          className="flex-1 min-w-[140px] px-2.5 py-1.5 text-xs bg-[#0c1017] border border-white/12 rounded-lg text-slate-100 outline-none focus:border-sky-400"
        />
        {!compact && (
          <select
            value={recordCategoryInput}
            onChange={(e) => setRecordCategoryInput(e.target.value)}
            className="px-2.5 py-1.5 text-xs bg-[#0c1017] border border-white/12 rounded-lg text-slate-200"
          >
            <option value="cad-snapshot">CAD Snapshot</option>
            <option value="cae-telemetry">CAE Telemetria</option>
            <option value="cam-batch">Lote CAM</option>
            <option value="turbine-vuc">Dossiê Turbina</option>
          </select>
        )}
        <button
          type="submit"
          disabled={busy}
          className="px-3 py-1.5 text-xs font-semibold bg-emerald-500 text-slate-950 rounded-lg hover:bg-emerald-400 disabled:opacity-50 inline-flex items-center gap-1 cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          Salvar SQL
        </button>
      </form>

      <div className="flex flex-wrap gap-2">
        {!compact && (
          <input
            type="url"
            value={ringTargetUrl}
            onChange={(e) => setRingTargetUrl(e.target.value)}
            placeholder="Endpoint opcional Colab/GCloud FastAPI (https://.../ring/sync-batch)"
            className="flex-1 min-w-[180px] px-2.5 py-1.5 text-xs bg-[#0c1017] border border-white/12 rounded-lg text-slate-100 font-mono-tabular outline-none focus:border-sky-400"
          />
        )}
        <button
          type="button"
          disabled={busy}
          onClick={() => void handleSyncRingBuffer()}
          className="px-3 py-1.5 text-xs font-semibold bg-amber-400 text-slate-950 rounded-lg hover:bg-amber-300 disabled:opacity-50 inline-flex items-center gap-1.5 cursor-pointer"
        >
          <CloudUpload className="w-3.5 h-3.5" />
          Distribuir Ring Buffer (/dev/shm + Colab/GCloud)
        </button>
      </div>

      {!compact && summary && summary.records.length > 0 && (
        <div className="space-y-1.5 max-h-36 overflow-y-auto pt-1 border-t border-white/8">
          {summary.records.map((rec) => (
            <div
              key={rec.id}
              className="flex items-center justify-between gap-2 px-2.5 py-1.5 bg-[#0c1017] border border-white/8 rounded text-[11px]"
            >
              <div className="min-w-0">
                <div className="text-slate-100 font-medium truncate">
                  {rec.recordKey} <span className="text-slate-500">({rec.category})</span>
                </div>
                <div className="text-[10px] font-mono-tabular text-slate-500 truncate">
                  VUC {rec.vucHash.slice(0, 14)} · {rec.updatedAt.slice(0, 19)}
                </div>
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleDeleteRecord(rec.id)}
                className="p-1 text-slate-400 hover:text-rose-400 cursor-pointer shrink-0"
                title="Excluir registro SQL Google"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}

      {statusMsg && (
        <div className="p-2 bg-emerald-500/10 border border-emerald-400/30 rounded text-[11px] text-emerald-300">
          {statusMsg}
        </div>
      )}
      {errorMsg && (
        <div className="p-2 bg-rose-500/10 border border-rose-400/30 rounded text-[11px] text-rose-300">
          {errorMsg}
        </div>
      )}
    </div>
  );
};
