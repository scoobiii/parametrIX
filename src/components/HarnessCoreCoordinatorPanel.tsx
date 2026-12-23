import { useCallback, useEffect, useState } from 'react';
import {
  Cpu,
  GitPullRequest,
  MessageSquare,
  RefreshCw,
  Send,
  ShieldCheck,
  Users,
} from 'lucide-react';
import {
  PARAMETRIX_CORE_PERSONALITY,
  type HumanizedTone,
  type InteractionParticipant,
  type InteractionRoutingPlan,
  type InteractionTopology,
  type QwenDeviceProfile,
  type SelfEvolutionProposal,
} from '../kernel/harnessQwenCoreCoordinator';

interface CoreStatusApiResponse {
  host: {
    platform: string;
    arch: string;
    totalRamMiB: number;
    freeRamMiB: number;
    liveQwenReachable: boolean;
  };
  qwenProfile: QwenDeviceProfile;
  personality: typeof PARAMETRIX_CORE_PERSONALITY;
  defaultRouting: InteractionRoutingPlan;
  evolutionGate: SelfEvolutionProposal;
  vucCertificate?: {
    vuc_id?: string;
  };
}

interface CoreCoordinateApiResponse {
  routing: InteractionRoutingPlan;
  messages: string[];
  evolutionGate: SelfEvolutionProposal;
  vucCertificate?: {
    vuc_id?: string;
  };
  error?: string;
}

const DEFAULT_HUMANS: InteractionParticipant[] = [
  { id: 'human-lead', label: 'Marcos (Engenharia)', kind: 'human', role: 'Aprovador Humano' },
  { id: 'human-qa', label: 'Qualidade / CMM', kind: 'human', role: 'Auditor de Bancada' },
];

const DEFAULT_AGENTS: InteractionParticipant[] = [
  { id: 'agent-harness', label: 'Harness Core', kind: 'agent', role: 'Autoridade & Cobertura 100%' },
  { id: 'agent-qwen', label: 'Qwen Local', kind: 'agent', role: 'Executor Econômico' },
  { id: 'agent-cad', label: 'CAD / VUC Guard', kind: 'agent', role: 'Geometria & Prova Ed25519' },
];

const TOPOLOGY_OPTIONS: Array<{ id: InteractionTopology; label: string; desc: string }> = [
  { id: '1x1', label: '1×1', desc: 'Humano ↔ Agente' },
  { id: '1xN', label: '1×N', desc: '1 Humano → N Agentes' },
  { id: 'Nx1', label: 'N×1', desc: 'N Agentes → 1 Aprovador' },
  { id: 'NxN', label: 'N×N', desc: 'Malha com trava de loop' },
];

const TONE_OPTIONS: Array<{ id: HumanizedTone; label: string }> = [
  { id: 'direct-engineering', label: 'Direto' },
  { id: 'mentoring', label: 'Didático' },
  { id: 'incident-alert', label: 'Alerta' },
  { id: 'handoff', label: 'Bastão' },
];

export function HarnessCoreCoordinatorPanel() {
  const [status, setStatus] = useState<CoreStatusApiResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [topology, setTopology] = useState<InteractionTopology>('1xN');
  const [tone, setTone] = useState<HumanizedTone>('direct-engineering');
  const [messageText, setMessageText] = useState(
    'Executar bateria de testes com cobertura 100% e propor correções apenas via PR/Issue.'
  );
  const [coordResult, setCoordResult] = useState<CoreCoordinateApiResponse | null>(null);
  const [coordBusy, setCoordBusy] = useState(false);

  const loadCoreStatus = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const resp = await fetch('/api/harness/core-status', {
        headers: { Accept: 'application/json' },
        cache: 'no-store',
      });
      if (!resp.ok) {
        setError(`HTTP ${resp.status} ao consultar núcleo Harness + Qwen.`);
        return;
      }
      const data = (await resp.json()) as CoreStatusApiResponse;
      setStatus(data);
    } catch {
      setError('Servidor indisponível ao consultar /api/harness/core-status.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadCoreStatus();
  }, [loadCoreStatus]);

  const handleCoordinate = async () => {
    setCoordBusy(true);
    setError(null);
    const senders =
      topology === '1x1'
        ? [DEFAULT_HUMANS[0]]
        : topology === '1xN'
          ? [DEFAULT_HUMANS[0]]
          : topology === 'Nx1'
            ? DEFAULT_AGENTS.slice(0, 2)
            : [DEFAULT_HUMANS[0], DEFAULT_AGENTS[0]];
    const receivers =
      topology === '1x1'
        ? [DEFAULT_AGENTS[0]]
        : topology === '1xN'
          ? DEFAULT_AGENTS
          : topology === 'Nx1'
            ? [DEFAULT_HUMANS[0]]
            : [DEFAULT_HUMANS[1], DEFAULT_AGENTS[1], DEFAULT_AGENTS[2]];

    try {
      const resp = await fetch('/api/harness/core-coordinate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topology,
          tone,
          intent: 'Coordenação de qualidade e auto-evolução via PR',
          message: messageText,
          senders,
          receivers,
        }),
      });
      const payload = (await resp.json()) as CoreCoordinateApiResponse;
      if (!resp.ok) {
        setError(payload.error || `HTTP ${resp.status} ao coordenar interação.`);
        return;
      }
      setCoordResult(payload);
    } catch {
      setError('Falha ao enviar coordenação para /api/harness/core-coordinate.');
    } finally {
      setCoordBusy(false);
    }
  };

  return (
    <section
      aria-labelledby="harness-core-coordinator-heading"
      className="space-y-6 border-t border-white/10 pt-6"
    >
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <Cpu className="w-4 h-4 text-sky-400 shrink-0" aria-hidden="true" />
            <span>Núcleo Harness + Qwen</span>
            <span aria-hidden="true">·</span>
            <span>Auto-evolução via PR e Issue</span>
          </div>
          <h2
            id="harness-core-coordinator-heading"
            className="font-display text-lg md:text-xl font-semibold text-slate-100"
          >
            Coordenação Humanizada (1×1, 1×N, N×1 e N×N)
          </h2>
          <p className="text-xs md:text-sm text-slate-400 max-w-3xl leading-relaxed">
            {PARAMETRIX_CORE_PERSONALITY.motto} {PARAMETRIX_CORE_PERSONALITY.voiceStyle}
          </p>
        </div>

        <button
          type="button"
          onClick={() => void loadCoreStatus()}
          disabled={loading}
          className="hig-touch-target inline-flex items-center gap-2 rounded-lg border border-white/15 bg-white/[0.04] hover:bg-white/[0.08] px-4 py-2 text-xs font-medium text-slate-100 disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
          <span>{loading ? 'Atualizando…' : 'Atualizar diagnóstico'}</span>
        </button>
      </div>

      {error && (
        <div role="alert" className="ds-inset-card border border-rose-400/35 bg-rose-500/10 text-xs text-rose-200">
          {error}
        </div>
      )}

      {/* Hardware-matched Qwen Profile & Personality Traits */}
      <div className="ant-grid-24">
        <article className="ant-col-24 ant-col-lg-12 ds-inset-card border border-white/10 bg-white/[0.03] space-y-2.5">
          <div className="flex items-center justify-between gap-2 text-xs text-slate-400">
            <span className="inline-flex items-center gap-1.5 font-medium text-slate-200">
              <Cpu className="w-3.5 h-3.5 text-sky-400 shrink-0" aria-hidden="true" />
              Perfil Qwen compatível com o host
            </span>
            <span className="font-mono-tabular text-sky-300">
              {status?.qwenProfile.tier ?? 'carregando'}
            </span>
          </div>
          {status ? (
            <>
              <div className="text-sm font-semibold text-slate-100">
                {status.qwenProfile.recommendedModel}{' '}
                <span className="font-mono-tabular text-xs font-normal text-slate-400">
                  ({status.qwenProfile.quantization})
                </span>
              </div>
              <p className="text-xs text-slate-400 leading-relaxed">
                {status.qwenProfile.honestyNote}
              </p>
              <div className="text-[11px] font-mono-tabular text-slate-300 flex flex-wrap gap-x-3 gap-y-1">
                <span>
                  Host: {status.host.platform}/{status.host.arch}
                </span>
                <span>
                  RAM livre: {status.host.freeRamMiB} / {status.host.totalRamMiB} MiB
                </span>
                <span>Workers: {status.qwenProfile.maxWorkers}</span>
                <span>
                  Qwen :11435: {status.host.liveQwenReachable ? 'online' : 'offline'}
                </span>
              </div>
              {status.vucCertificate?.vuc_id && (
                <div className="text-[11px] font-mono-tabular text-emerald-300">
                  VUC: {status.vucCertificate.vuc_id}
                </div>
              )}
            </>
          ) : (
            <p className="text-xs text-slate-400">Lendo memória, arquitetura e endpoint :11435…</p>
          )}
        </article>

        <article className="ant-col-24 ant-col-lg-12 ds-inset-card border border-white/10 bg-white/[0.03] space-y-2.5">
          <div className="flex items-center gap-1.5 text-xs font-medium text-slate-200">
            <ShieldCheck className="w-3.5 h-3.5 text-sky-400 shrink-0" aria-hidden="true" />
            <span>Personalidade do ParametrIX Core</span>
          </div>
          <ul className="space-y-2 text-xs">
            {PARAMETRIX_CORE_PERSONALITY.traits.map((trait) => (
              <li key={trait.id} className="space-y-0.5">
                <div className="font-medium text-slate-100">{trait.principle}</div>
                <div className="text-slate-400 leading-relaxed">{trait.behavior}</div>
              </li>
            ))}
          </ul>
        </article>
      </div>

      {/* Interactive 1x1 / 1xN / Nx1 / NxN Router */}
      <div className="ds-inset-card border border-white/10 bg-white/[0.02] space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-100">
            <Users className="w-4 h-4 text-sky-400 shrink-0" aria-hidden="true" />
            <span>Roteador Agente ↔ Humano e Agente ↔ Agente</span>
          </div>
          <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-900/80 p-1 border border-white/10">
            {TOPOLOGY_OPTIONS.map((opt) => {
              const active = topology === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setTopology(opt.id)}
                  title={opt.desc}
                  className={`min-h-[40px] px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-sky-500/20 text-sky-200'
                      : 'text-slate-400 hover:text-slate-100 hover:bg-white/5'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="ant-grid-24 items-start">
          <div className="ant-col-24 ant-col-lg-16 space-y-2">
            <label htmlFor="core-coord-message" className="text-xs font-medium text-slate-300 block">
              Instrução ou alinhamento
            </label>
            <textarea
              id="core-coord-message"
              rows={2}
              value={messageText}
              onChange={(e) => setMessageText(e.target.value)}
              className="w-full rounded-lg border border-white/15 bg-[#0b1018] px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500"
              placeholder="Descreva a tarefa para coordenar humanos e agentes..."
            />
          </div>

          <div className="ant-col-24 ant-col-lg-8 space-y-2">
            <span className="text-xs font-medium text-slate-300 block">Tom humanizado</span>
            <div className="flex flex-wrap gap-1 rounded-lg bg-slate-900/80 p-1 border border-white/10">
              {TONE_OPTIONS.map((opt) => {
                const active = tone === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setTone(opt.id)}
                    className={`min-h-[40px] px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'bg-sky-500/20 text-sky-200'
                        : 'text-slate-400 hover:text-slate-100 hover:bg-white/5'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs text-slate-400">
            {TOPOLOGY_OPTIONS.find((o) => o.id === topology)?.desc} · Sem auto-merge e sem push direto na main
          </span>
          <button
            type="button"
            onClick={() => void handleCoordinate()}
            disabled={coordBusy || !messageText.trim()}
            className="hig-touch-target inline-flex items-center gap-2 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 px-4 py-2 text-xs font-semibold disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Send className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>{coordBusy ? 'Coordenando…' : 'Simular roteamento e PR gate'}</span>
          </button>
        </div>

        {coordResult && (
          <div className="border-t border-white/10 pt-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-300">
              <span className="inline-flex items-center gap-1.5">
                <MessageSquare className="w-3.5 h-3.5 text-sky-400 shrink-0" aria-hidden="true" />
                {coordResult.routing.summaryPtBr}
              </span>
              {coordResult.vucCertificate?.vuc_id && (
                <span className="font-mono-tabular text-emerald-300">
                  {coordResult.vucCertificate.vuc_id}
                </span>
              )}
            </div>

            <div className="space-y-2">
              {coordResult.messages.map((msg, idx) => (
                <div
                  key={idx}
                  className="rounded-lg border border-white/10 bg-[#0b1018] px-3 py-2.5 text-xs text-slate-200 leading-relaxed"
                >
                  {msg}
                </div>
              ))}
            </div>

            <div className="rounded-lg border border-amber-400/25 bg-amber-500/[0.05] px-3 py-2.5 text-xs space-y-1">
              <div className="flex items-center gap-1.5 font-semibold text-amber-200">
                <GitPullRequest className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>
                  {coordResult.evolutionGate.kind === 'issue' ? 'Issue de auto-evolução' : 'Draft PR pronto para revisão'}{' '}
                  ({coordResult.evolutionGate.status})
                </span>
              </div>
              <div className="text-slate-300">{coordResult.evolutionGate.title}</div>
              {coordResult.evolutionGate.deficits.length > 0 && (
                <ul className="list-disc list-inside text-slate-400 space-y-0.5">
                  {coordResult.evolutionGate.deficits.map((d) => (
                    <li key={d}>{d}</li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
