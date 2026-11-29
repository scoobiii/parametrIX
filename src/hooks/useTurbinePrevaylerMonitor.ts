import { useCallback, useEffect, useState } from 'react';
import { verifyFormalVucAndNotify } from '../kernel/vucToastNotifier';

export interface TurbineStageMonitorItem {
  stageIndex: number;
  id: string;
  label: string;
  type: string;
  expectedThicknessMm: number;
  status: 'validated' | 'pending';
  vucHealth: 'PASS' | 'PENDING';
  volumeMm3: number | null;
  bbox: { x: number; y: number; z: number } | null;
  sha256: string | null;
  stepPath: string | null;
  source: 'freecad-jsonl' | 'sqlite-prevayler' | 'pending';
}

export interface TurbinePrevaylerMonitorSnapshot {
  journalPath: string;
  journalExists: boolean;
  totalStages: number;
  completedStages: number;
  progressPct: number;
  overallVucHealth: 'PASS' | 'IN_PROGRESS' | 'PENDING';
  stages: TurbineStageMonitorItem[];
  formalVuc?: {
    vuc_id: string;
    hash_processo: string;
    assinatura_ed25519?: string;
    status: string;
  };
}

export interface UseTurbinePrevaylerMonitorResult {
  snapshot: TurbinePrevaylerMonitorSnapshot | null;
  loading: boolean;
  triggering: boolean;
  error: string | null;
  lastUpdatedAt: string | null;
  refresh: () => Promise<void>;
  runFreeCadBatch: () => Promise<void>;
}

export function useTurbinePrevaylerMonitor(
  pollIntervalMs = 3500,
  enabled = true
): UseTurbinePrevaylerMonitorResult {
  const [snapshot, setSnapshot] = useState<TurbinePrevaylerMonitorSnapshot | null>(null);
  const [loading, setLoading] = useState(false);
  const [triggering, setTriggering] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastUpdatedAt, setLastUpdatedAt] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/cad/turbine-status');
      const data = await res.json();
      if (!res.ok || !data?.ok) {
        throw new Error(data?.error || `HTTP ${res.status} ao consultar .parametrix_turbine.jsonl`);
      }
      setSnapshot(data.status as TurbinePrevaylerMonitorSnapshot);
      if (data.formalVuc) {
        setSnapshot((prev) =>
          prev
            ? { ...prev, formalVuc: data.formalVuc }
            : { ...(data.status as TurbinePrevaylerMonitorSnapshot), formalVuc: data.formalVuc }
        );
      }
      setError(null);
      setLastUpdatedAt(new Date().toLocaleTimeString('pt-BR'));
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }, []);

  const runFreeCadBatch = useCallback(async () => {
    setTriggering(true);
    setError(null);
    try {
      const res = await fetch('/api/cad/turbine-ugee', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      });
      const data = await res.json();
      if (!res.ok || !data?.ok) {
        throw new Error(
          data?.error || 'FreeCAD não disponível neste host — execute via CLI após apt install freecad.'
        );
      }
      if (data?.formalVuc) {
        void verifyFormalVucAndNotify(data.formalVuc, {
          domain: 'UGEE1000BR_FREECAD_PREVAYLER',
        });
      }
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      await refresh();
    } finally {
      setTriggering(false);
    }
  }, [refresh]);

  useEffect(() => {
    if (!enabled) return;
    void refresh();
    const timer = window.setInterval(() => {
      void refresh();
    }, pollIntervalMs);
    return () => {
      window.clearInterval(timer);
    };
  }, [enabled, pollIntervalMs, refresh]);

  return {
    snapshot,
    loading,
    triggering,
    error,
    lastUpdatedAt,
    refresh,
    runFreeCadBatch,
  };
}
