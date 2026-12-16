import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  Bot,
  Check,
  Copy,
  Loader2,
  Play,
  Radio,
  ShieldCheck,
  Volume2,
} from 'lucide-react';
import {
  LIVE_MCP_AGENTS_CATALOG,
  type LiveAgentMissionReport,
  type LiveMcpAgentId,
} from '../kernel/liveMcpAgents';

interface LiveMissionApiResponse {
  mission: LiveAgentMissionReport;
  certificate?: {
    vuc_id?: string;
    assinatura_ed25519?: string;
  };
  error?: string;
}

function statusBadgeStyle(status: string): string {
  if (status === 'PASS') return 'bg-emerald-500/15 border-emerald-400/40 text-emerald-200';
  if (status === 'FAIL' || status === 'ERROR') return 'bg-rose-500/15 border-rose-400/40 text-rose-200';
  return 'bg-amber-500/15 border-amber-400/40 text-amber-200';
}

export const LiveMcpAgentsDeck: React.FC = () => {
  const [runningAgentId, setRunningAgentId] = useState<LiveMcpAgentId | null>(null);
  const [lastMission, setLastMission] = useState<LiveAgentMissionReport | null>(null);
  const [missionCertId, setMissionCertId] = useState<string | null>(null);
  const [history, setHistory] = useState<Array<{ mission: LiveAgentMissionReport; vucId: string | null }>>([]);
  const [autoPoll, setAutoPoll] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedCmd, setCopiedCmd] = useState(false);

  const runAgent = useCallback(async (agentId: LiveMcpAgentId) => {
    setRunningAgentId(agentId);
    setErrorMsg(null);
    try {
      const resp = await fetch('/api/live-agents/run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ agentId }),
      });
      const json = (await resp.json()) as LiveMissionApiResponse;
      if (!resp.ok || !json.mission) {
        throw new Error(json.error || `HTTP ${resp.status}`);
      }
      const vucId = json.certificate?.vuc_id ?? null;
      setLastMission(json.mission);
      setMissionCertId(vucId);
      setHistory((prev) => [{ mission: json.mission, vucId }, ...prev].slice(0, 8));
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Falha ao executar agente MCP ao vivo.');
    } finally {
      setRunningAgentId(null);
    }
  }, []);

  useEffect(() => {
    if (!autoPoll) return;
    const timer = window.setInterval(() => {
      if (!runningAgentId) {
        void runAgent('agent-astra-fable-orchestrator');
      }
    }, 15000);
    return () => window.clearInterval(timer);
  }, [autoPoll, runningAgentId, runAgent]);

  const speakSummary = useCallback((text: string) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = 'pt-BR';
    utter.rate = 1.05;
    window.speechSynthesis.speak(utter);
  }, []);

  const copyCliCommand = useCallback(async () => {
    try {
      await navigator.clipboard.writeText('npm run agents:live -- --agent=agent-astra-fable-orchestrator');
      setCopiedCmd(true);
      window.setTimeout(() => setCopiedCmd(false), 1800);
    } catch {
      // Clipboard unavailable in restricted context
    }
  }, []);

  return (
    <div className="flex-1 min-h-0 overflow-y-auto bg-[#0b0e14] text-slate-100 p-4 sm:p-6">
      <div className="max-w-6xl mx-auto space-y-5">
        <header className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-white/10">
          <div className="space-y-1">
            <h2 className="font-display text-lg sm:text-xl font-bold text-slate-100 flex items-center gap-2">
              <Bot className="w-5 h-5 text-sky-400" />
              Agentes Ao Vivo ParametrIX (Modo Astra/Fable · MCP JSON-RPC 2.0)
            </h2>
            <p className="text-xs text-slate-400">
              Cada agente executa chamadas reais em <code className="text-sky-300">POST /api/mcp</code>, verifica assinaturas Ed25519 em <code className="text-sky-300">POST /api/vuc/formal-verify</code> e reporta apenas telemetria medida.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={runningAgentId !== null}
              onClick={() => void runAgent('agent-astra-fable-orchestrator')}
              className="min-h-[40px] px-4 py-2 text-xs font-semibold bg-sky-500 text-slate-950 hover:bg-sky-400 rounded-lg inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
            >
              {runningAgentId === 'agent-astra-fable-orchestrator' ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Play className="w-4 h-4" />
              )}
              Executar Orquestrador Completo
            </button>

            <button
              type="button"
              onClick={() => setAutoPoll((prev) => !prev)}
              className={`min-h-[40px] px-3.5 py-2 text-xs font-medium rounded-lg border inline-flex items-center gap-1.5 cursor-pointer ${
                autoPoll
                  ? 'bg-emerald-500/15 border-emerald-400/50 text-emerald-200'
                  : 'bg-[#111620] border-white/12 text-slate-200 hover:border-white/30'
              }`}
            >
              <Radio className={`w-3.5 h-3.5 ${autoPoll ? 'animate-pulse text-emerald-300' : ''}`} />
              {autoPoll ? 'Loop 15s Ativo' : 'Ativar Loop 15s'}
            </button>

            <button
              type="button"
              onClick={() => void copyCliCommand()}
              className="min-h-[40px] px-3 py-2 text-xs font-medium bg-[#111620] border border-white/12 hover:border-sky-400/50 text-slate-200 rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
            >
              {copiedCmd ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              {copiedCmd ? 'CLI Copiado' : 'Copiar CLI'}
            </button>
          </div>
        </header>

        {errorMsg && (
          <div className="p-3 bg-rose-500/10 border border-rose-400/40 rounded-lg text-xs text-rose-200">
            {errorMsg}
          </div>
        )}

        {/* 6 Executable Live Agents Grid */}
        <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {LIVE_MCP_AGENTS_CATALOG.map((agent) => {
            const isBusy = runningAgentId === agent.id;
            return (
              <div
                key={agent.id}
                className={`p-4 bg-[#111620] border rounded-xl flex flex-col justify-between gap-3 ${
                  agent.mode === 'orchestrator' ? 'border-sky-500/45' : 'border-white/10'
                }`}
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-semibold text-slate-100 leading-snug">{agent.name}</h3>
                      <div className="text-[11px] text-sky-300 mt-0.5">{agent.role}</div>
                    </div>
                    <span className="text-[10px] font-mono-tabular px-2 py-0.5 rounded bg-[#0c1017] border border-white/10 text-slate-300 shrink-0">
                      {agent.mcpTools.length} MCP
                    </span>
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed">{agent.description}</p>
                  <p className="text-[11px] text-amber-200/85 leading-snug border-t border-white/8 pt-2">
                    {agent.honestScopeGuard}
                  </p>
                </div>

                <button
                  type="button"
                  disabled={runningAgentId !== null}
                  onClick={() => void runAgent(agent.id)}
                  className="min-h-[38px] w-full px-3 py-2 text-xs font-semibold bg-[#182030] hover:bg-sky-500 hover:text-slate-950 border border-white/15 rounded-lg inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-50"
                >
                  {isBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3.5 h-3.5" />}
                  {isBusy ? 'Executando ao vivo...' : 'Executar Ao Vivo'}
                </button>
              </div>
            );
          })}
        </section>

        {/* Latest Live Mission Telemetry + Ed25519 Proofs */}
        {lastMission && (
          <section className="p-4 sm:p-5 bg-[#111620] border border-white/12 rounded-xl space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-semibold text-slate-100">{lastMission.agentName}</span>
                  <span
                    className={`text-[10px] font-mono-tabular px-2 py-0.5 rounded border ${statusBadgeStyle(
                      lastMission.overallStatus
                    )}`}
                  >
                    {lastMission.overallStatus}
                  </span>
                  <span className="text-[11px] font-mono-tabular text-slate-400">
                    {lastMission.totalDurationMs} ms · {lastMission.stepsSucceeded}/{lastMission.stepsTotal} MCP · {lastMission.ed25519Verified}/{lastMission.ed25519Checked} Ed25519
                  </span>
                </div>
                <div className="text-[11px] font-mono-tabular text-slate-400 flex flex-wrap items-center gap-3">
                  <span className="inline-flex items-center gap-1 text-emerald-300">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    {missionCertId ?? lastMission.vucProof.vucHash}
                  </span>
                  <span>Missão: {lastMission.missionId}</span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => speakSummary(lastMission.ttsSummaryPtBr)}
                className="min-h-[36px] px-3 py-1.5 text-xs font-medium bg-[#0c1017] border border-white/15 hover:border-sky-400/50 text-slate-200 rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Volume2 className="w-3.5 h-3.5 text-sky-400" />
                Ouvir Resumo (TTS)
              </button>
            </div>

            <div className="space-y-2">
              {lastMission.steps.map((step) => (
                <div
                  key={step.stepId}
                  className="p-3 bg-[#0c1017] border border-white/8 rounded-lg flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                >
                  <div className="space-y-0.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`text-[10px] font-mono-tabular px-1.5 py-0.5 rounded border ${statusBadgeStyle(
                          step.status
                        )}`}
                      >
                        {step.status}
                      </span>
                      <code className="text-sky-300 font-mono-tabular">{step.toolName}</code>
                      <span className="text-[11px] font-mono-tabular text-slate-500">{step.durationMs} ms</span>
                    </div>
                    <p className="text-slate-300 text-[11px]">{step.summary}</p>
                  </div>
                  {step.vucId && (
                    <div className="text-[10px] font-mono-tabular text-emerald-300 shrink-0">
                      {step.vucId} {step.ed25519Verified === true ? '· Ed25519 OK' : ''}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Recent Mission Execution Log */}
        {history.length > 1 && (
          <section className="p-4 bg-[#111620] border border-white/10 rounded-xl space-y-2">
            <div className="text-xs font-semibold text-slate-200 inline-flex items-center gap-2">
              <Activity className="w-4 h-4 text-sky-400" />
              Histórico de Missões Ao Vivo ({history.length})
            </div>
            <div className="space-y-1.5 text-[11px] font-mono-tabular">
              {history.map((item) => (
                <div
                  key={item.mission.missionId}
                  className="flex flex-wrap items-center justify-between gap-2 px-2.5 py-1.5 bg-[#0c1017] rounded border border-white/6"
                >
                  <span className="text-slate-200">{item.mission.agentName}</span>
                  <span className="text-slate-400">
                    {item.mission.overallStatus} · {item.mission.stepsSucceeded}/{item.mission.stepsTotal} MCP · {item.vucId ?? item.mission.vucProof.vucHash}
                  </span>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
};
