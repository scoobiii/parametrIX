import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  Bot,
  Check,
  CheckCircle2,
  Copy,
  Cpu,
  FileCheck2,
  Loader2,
  PlugZap,
  Play,
  Radio,
  Send,
  ShieldCheck,
  Volume2,
} from 'lucide-react';
import {
  LIVE_MCP_AGENTS_CATALOG,
  type LiveAgentMissionReport,
  type LiveMcpAgentId,
} from '../kernel/liveMcpAgents';
import {
  type HarnessLayer,
  type HarnessRunResult,
} from '../kernel/qwenSimpleToolHarness';

interface LiveMissionApiResponse {
  mission: LiveAgentMissionReport;
  certificate?: {
    vuc_id?: string;
    assinatura_ed25519?: string;
  };
  error?: string;
}

interface ConnectorsAuditAllResponse {
  ok: boolean;
  status: string;
  passed: number;
  total: number;
  durationMs: number;
  results: Array<{
    id: string;
    name: string;
    category: string;
    mcpTool: string;
    mcpToolAvailable: boolean;
    ok: boolean;
  }>;
  vucCertificate?: {
    vuc_id?: string;
  };
  error?: string;
}

interface DocsDiscoveryAuditReport {
  checkedAt: string;
  passed: number;
  total: number;
  mcpToolsCount: number;
  llmsCoveragePct: number;
  checks: Array<{
    endpoint: string;
    status: number;
    ok: boolean;
    detail: string;
  }>;
}

function statusBadgeStyle(status: string): string {
  if (status === 'PASS' || status === 'OK') {
    return 'bg-emerald-500/15 border-emerald-400/40 text-emerald-200';
  }
  if (status === 'FAIL' || status === 'ERROR') {
    return 'bg-rose-500/15 border-rose-400/40 text-rose-200';
  }
  return 'bg-amber-500/15 border-amber-400/40 text-amber-200';
}

function inferHarnessLayerFromPrompt(prompt: string): HarnessLayer {
  const q = prompt.toLowerCase();
  if (/(fea|von mises|termic|modal|fluido|carbono|lca|fadiga|cae)/.test(q)) return 'cae';
  if (/(cam|gcode|cnc|kuka|laser|solda|resina|lpbf|po metalico)/.test(q)) return 'cam';
  if (/(erp|bom|preco|lote|margem|simples|tributo|frete|pedido)/.test(q)) return 'erp';
  if (/(studio|camiseta|cartao|identidade|gan)/.test(q)) return 'studio';
  return 'cad';
}

function inferLiveAgentFromPrompt(prompt: string): LiveMcpAgentId {
  const q = prompt.toLowerCase();
  if (/(cd1|qfield|geojson|visao|camera|osasco|gpa|apriltag)/.test(q)) {
    return 'agent-cd1-vision-qfield';
  }
  if (/(biblioteca|library|catalogo|preset|registrar projeto)/.test(q)) {
    return 'agent-library-curator';
  }
  if (/(fea|multifisic|termic|fluido|modal|cae|solver)/.test(q)) {
    return 'agent-cae-multiphysics';
  }
  if (/(cam|plm|norma|iso|asme|certific|hardware|g-code|gcode)/.test(q)) {
    return 'agent-cam-plm-auditor';
  }
  if (/(nurbs|curvatura|bbox|engrenagem|gear|metrologia)/.test(q)) {
    return 'agent-cad-nurbs-metrology';
  }
  return 'agent-astra-fable-orchestrator';
}

const HARNESS_QWEN_QUICK_MISSIONS: Array<{ label: string; prompt: string }> = [
  {
    label: 'Orquestrador Astra/Fable 10 MCP',
    prompt: 'Executar auditoria completa CAD CAE CAM PLM CD1 com prova VUC Ed25519',
  },
  {
    label: 'CD1 Visão + QField GeoJSON',
    prompt: 'Ingerir GeoJSON QField CD1 Osasco GPA e validar escala com AprilTag',
  },
  {
    label: 'Engrenagem M2 Z24 + NURBS',
    prompt: 'Desenha engrenagem M2 Z24 ISO 53 e audita metrologia NURBS bbox',
  },
  {
    label: 'CAE Multifísica + FEA',
    prompt: 'Rodar FEA multifísica térmica e modal em Al 7075-T6',
  },
  {
    label: 'CAM LPBF + Normas PLM',
    prompt: 'Configurar CAM pó metálico LPBF e certificar normas PLM ISO',
  },
];

export const LiveMcpAgentsDeck: React.FC = () => {
  const [runningAgentId, setRunningAgentId] = useState<LiveMcpAgentId | null>(null);
  const [lastMission, setLastMission] = useState<LiveAgentMissionReport | null>(null);
  const [missionCertId, setMissionCertId] = useState<string | null>(null);
  const [history, setHistory] = useState<Array<{ mission: LiveAgentMissionReport; vucId: string | null }>>([]);
  const [autoPoll, setAutoPoll] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedCmd, setCopiedCmd] = useState(false);

  // Qwen + SimpleTool Harness Command Bar state
  const [qwenEngine, setQwenEngine] = useState<'local-llm' | 'qwen' | 'gemini'>('local-llm');
  const [qwenPrompt, setQwenPrompt] = useState('');
  const [qwenBusy, setQwenBusy] = useState(false);
  const [lastHarnessResult, setLastHarnessResult] = useState<HarnessRunResult | null>(null);

  // 100% Connectors (20/20) & 100% Docs/Discovery Live Audit state
  const [connectorsBusy, setConnectorsBusy] = useState(false);
  const [connectorsAudit, setConnectorsAudit] = useState<ConnectorsAuditAllResponse | null>(null);
  const [docsBusy, setDocsBusy] = useState(false);
  const [docsAudit, setDocsAudit] = useState<DocsDiscoveryAuditReport | null>(null);

  const speakSummary = useCallback((text: string) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = 'pt-BR';
    utter.rate = 1.05;
    window.speechSynthesis.speak(utter);
  }, []);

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
      return json;
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Falha ao executar agente MCP ao vivo.');
      return null;
    } finally {
      setRunningAgentId(null);
    }
  }, []);

  const runQwenHarnessAndAgent = useCallback(
    async (rawText?: string) => {
      const prompt = (rawText ?? qwenPrompt).trim();
      if (!prompt || qwenBusy || runningAgentId !== null) return;
      setQwenBusy(true);
      setErrorMsg(null);
      try {
        const layer = inferHarnessLayerFromPrompt(prompt);
        const targetAgent = inferLiveAgentFromPrompt(prompt);

        const harnessResp = await fetch('/api/harness/run', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            layer,
            prompt,
            engineId: qwenEngine,
            context: {
              activeProjectId: 'preset-gear-m2-z24',
              activeProjectTitle: 'Engrenagem M2 Z24 + Biblioteca Unificada ParametrIX',
              segment: 'industrial-cnc',
              partName: 'Engrenagem Cilíndrica M2 Z24',
              triangleCount: 4496,
              volumeCm3: 17.556,
              machineType: 'cnc-3axis',
              batchQty: 10,
              marginPct: 28,
              taxRegime: 'simples',
              vucHash: missionCertId ?? 'live-harness-qwen',
            },
          }),
        });
        const harnessJson = (await harnessResp.json()) as HarnessRunResult & { error?: string };
        if (!harnessResp.ok) {
          throw new Error(harnessJson.error || `Harness HTTP ${harnessResp.status}`);
        }
        setLastHarnessResult(harnessJson);
        if (!rawText) setQwenPrompt('');

        await runAgent(targetAgent);
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : 'Falha ao executar Qwen Harness + Agente Ao Vivo.');
      } finally {
        setQwenBusy(false);
      }
    },
    [qwenPrompt, qwenBusy, runningAgentId, qwenEngine, missionCertId, runAgent]
  );

  const runAll20ConnectorsAudit = useCallback(async () => {
    setConnectorsBusy(true);
    setErrorMsg(null);
    try {
      const resp = await fetch('/api/connectors/audit-all', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          context: { source: 'ux-gui-harness-qwen-cockpit' },
        }),
      });
      const json = (await resp.json()) as ConnectorsAuditAllResponse;
      if (!resp.ok) {
        throw new Error(json.error || `HTTP ${resp.status}`);
      }
      setConnectorsAudit(json);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Falha ao auditar os 20 conectores.');
    } finally {
      setConnectorsBusy(false);
    }
  }, []);

  const runDocsDiscoveryAudit = useCallback(async () => {
    setDocsBusy(true);
    setErrorMsg(null);
    try {
      const endpoints = [
        '/llms.txt',
        '/api/agent/onboarding',
        '/api/openapi.json',
        '/api/library/unified',
        '/api/live-agents',
        '/api/connectors/catalog',
        '/api/harness/status',
        '/api/vuc/latest-proof',
      ];
      const [mcpResp, ...epResps] = await Promise.all([
        fetch('/api/mcp', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list', params: {} }),
        }),
        ...endpoints.map((ep) => fetch(ep)),
      ]);

      const mcpJson = (await mcpResp.json().catch(() => ({}))) as {
        result?: { tools?: Array<{ name: string }> };
      };
      const mcpTools = (mcpJson.result?.tools ?? []).map((t) => t.name);

      let llmsText = '';
      const checks: DocsDiscoveryAuditReport['checks'] = [];
      for (let i = 0; i < endpoints.length; i++) {
        const ep = endpoints[i];
        const r = epResps[i];
        const txt = await r.text();
        if (ep === '/llms.txt') llmsText = txt;
        checks.push({
          endpoint: ep,
          status: r.status,
          ok: r.ok && txt.length > 10,
          detail: r.ok ? `${txt.length} bytes verificados` : `HTTP ${r.status}`,
        });
      }

      const covered = mcpTools.filter((name) => llmsText.includes(name)).length;
      const llmsCoveragePct =
        mcpTools.length > 0 ? Math.round((covered / mcpTools.length) * 100) : 0;

      setDocsAudit({
        checkedAt: new Date().toISOString(),
        passed: checks.filter((c) => c.ok).length,
        total: checks.length,
        mcpToolsCount: mcpTools.length,
        llmsCoveragePct,
        checks,
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Falha ao auditar documentação e descoberta.');
    } finally {
      setDocsBusy(false);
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
              Cockpit Qwen + Harness + 6 Agentes Ao Vivo (MCP JSON-RPC 2.0)
            </h2>
            <p className="text-xs text-slate-400">
              Roteamento em linguagem natural via <code className="text-sky-300">/api/harness/run</code> (Qwen 0.6B SimpleTool), execução real em <code className="text-sky-300">/api/mcp</code>, 20 conectores em <code className="text-sky-300">/api/connectors/audit-all</code> e prova formal Ed25519.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={runningAgentId !== null || qwenBusy}
              onClick={() => void runAgent('agent-astra-fable-orchestrator')}
              className="min-h-[40px] px-4 py-2 text-xs font-semibold bg-sky-500 text-slate-950 hover:bg-sky-400 rounded-lg inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
            >
              {runningAgentId === 'agent-astra-fable-orchestrator' ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Play className="w-4 h-4" />
              )}
              Orquestrador 10 MCP
            </button>

            <button
              type="button"
              disabled={connectorsBusy}
              onClick={() => void runAll20ConnectorsAudit()}
              className="min-h-[40px] px-3.5 py-2 text-xs font-semibold bg-[#111620] border border-emerald-400/40 hover:border-emerald-300 text-emerald-200 rounded-lg inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              {connectorsBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <PlugZap className="w-3.5 h-3.5" />}
              Auditar 20 Conectores
            </button>

            <button
              type="button"
              disabled={docsBusy}
              onClick={() => void runDocsDiscoveryAudit()}
              className="min-h-[40px] px-3.5 py-2 text-xs font-semibold bg-[#111620] border border-sky-400/40 hover:border-sky-300 text-sky-200 rounded-lg inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              {docsBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <FileCheck2 className="w-3.5 h-3.5" />}
              Auditar 100% Docs
            </button>

            <button
              type="button"
              onClick={() => setAutoPoll((prev) => !prev)}
              className={`min-h-[40px] px-3 py-2 text-xs font-medium rounded-lg border inline-flex items-center gap-1.5 cursor-pointer ${
                autoPoll
                  ? 'bg-emerald-500/15 border-emerald-400/50 text-emerald-200'
                  : 'bg-[#111620] border-white/12 text-slate-200 hover:border-white/30'
              }`}
            >
              <Radio className={`w-3.5 h-3.5 ${autoPoll ? 'animate-pulse text-emerald-300' : ''}`} />
              {autoPoll ? 'Loop 15s ON' : 'Loop 15s'}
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

        {/* Qwen + SimpleTool Harness Direct Command Console */}
        <section className="p-4 bg-[#111620] border border-sky-500/35 rounded-xl space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-100">
              <Cpu className="w-4 h-4 text-emerald-400" />
              Comando Direto Qwen + SimpleTool Harness → Agente MCP Ao Vivo
            </div>
            <div className="flex items-center gap-1.5 text-[11px]">
              <label htmlFor="live-qwen-engine-select" className="text-slate-400">
                Motor:
              </label>
              <select
                id="live-qwen-engine-select"
                value={qwenEngine}
                onChange={(e) => setQwenEngine(e.target.value as 'local-llm' | 'qwen' | 'gemini')}
                className="bg-[#0b0e14] border border-white/15 rounded px-2 py-1 text-xs text-slate-100 outline-none focus:border-sky-400"
              >
                <option value="local-llm">Qwen 0.6B Nativo (Offline SimpleTool)</option>
                <option value="qwen">Qwen Local GGUF / Ollama (:8080 · :11434)</option>
                <option value="gemini">Google Gemini (Servidor)</option>
              </select>
            </div>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void runQwenHarnessAndAgent();
            }}
            className="flex flex-col sm:flex-row gap-2"
          >
            <input
              type="text"
              value={qwenPrompt}
              onChange={(e) => setQwenPrompt(e.target.value)}
              placeholder="Ex.: Ingerir QField CD1 Osasco, rodar FEA multifísica, certificar CAM LPBF ou auditar engrenagem M2 Z24..."
              className="flex-1 min-h-[40px] px-3 py-2 text-xs bg-[#0b0e14] border border-white/15 rounded-lg text-slate-100 placeholder:text-slate-500 outline-none focus:border-sky-400"
            />
            <button
              type="submit"
              disabled={qwenBusy || runningAgentId !== null || !qwenPrompt.trim()}
              className="min-h-[40px] px-4 py-2 text-xs font-semibold bg-emerald-500 text-slate-950 hover:bg-emerald-400 rounded-lg inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 shrink-0"
            >
              {qwenBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
              Executar Qwen + Agente
            </button>
          </form>

          <div className="flex flex-wrap gap-1.5">
            {HARNESS_QWEN_QUICK_MISSIONS.map((m) => (
              <button
                key={m.label}
                type="button"
                disabled={qwenBusy || runningAgentId !== null}
                onClick={() => void runQwenHarnessAndAgent(m.prompt)}
                className="px-2.5 py-1 text-[11px] bg-[#0c1017] border border-white/10 hover:border-sky-400/60 text-slate-200 rounded-md cursor-pointer disabled:opacity-50"
              >
                {m.label}
              </button>
            ))}
          </div>

          {lastHarnessResult && (
            <div className="p-3 bg-[#0c1017] border border-emerald-400/30 rounded-lg space-y-1.5 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2 font-mono-tabular text-[11px]">
                <span className="text-emerald-300 font-semibold">
                  {lastHarnessResult.engineLabel} · {lastHarnessResult.layer.toUpperCase()} · Autoridade {lastHarnessResult.authority ?? 'HARNESS'}
                </span>
                <span className="text-slate-400">
                  {lastHarnessResult.compressionStats.compressionRatio}× SimpleTool · {lastHarnessResult.compressionStats.decodedHeadLatencyMs} ms · {lastHarnessResult.vucHash.slice(0, 16)}
                </span>
              </div>
              <p className="text-slate-200 leading-relaxed">{lastHarnessResult.reply}</p>
            </div>
          )}
        </section>

        {errorMsg && (
          <div className="p-3 bg-rose-500/10 border border-rose-400/40 rounded-lg text-xs text-rose-200">
            {errorMsg}
          </div>
        )}

        {/* Live 100% Connectors (20/20) & 100% Docs/Discovery Telemetry */}
        {(connectorsAudit || docsAudit) && (
          <section className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
            {connectorsAudit && (
              <div className="p-4 bg-[#111620] border border-emerald-400/30 rounded-xl space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-2">
                  <div className="text-xs font-semibold text-slate-100 inline-flex items-center gap-2">
                    <PlugZap className="w-4 h-4 text-emerald-400" />
                    Conectores Ecossistema: {connectorsAudit.passed}/{connectorsAudit.total}
                  </div>
                  <span
                    className={`text-[10px] font-mono-tabular px-2 py-0.5 rounded border ${statusBadgeStyle(
                      connectorsAudit.status
                    )}`}
                  >
                    {connectorsAudit.status} · {connectorsAudit.durationMs} ms
                  </span>
                </div>
                {connectorsAudit.vucCertificate?.vuc_id && (
                  <div className="text-[11px] font-mono-tabular text-emerald-300 inline-flex items-center gap-1">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    {connectorsAudit.vucCertificate.vuc_id}
                  </div>
                )}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 text-[10px] font-mono-tabular">
                  {connectorsAudit.results.map((c) => (
                    <div
                      key={c.id}
                      className="px-2 py-1 bg-[#0c1017] border border-white/8 rounded flex items-center justify-between gap-1"
                    >
                      <span className="truncate text-slate-200">{c.name}</span>
                      <CheckCircle2
                        className={`w-3 h-3 shrink-0 ${c.ok ? 'text-emerald-400' : 'text-rose-400'}`}
                      />
                    </div>
                  ))}
                </div>
              </div>
            )}

            {docsAudit && (
              <div className="p-4 bg-[#111620] border border-sky-400/30 rounded-xl space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-2">
                  <div className="text-xs font-semibold text-slate-100 inline-flex items-center gap-2">
                    <FileCheck2 className="w-4 h-4 text-sky-400" />
                    Docs &amp; Descoberta: {docsAudit.passed}/{docsAudit.total} · /llms.txt {docsAudit.llmsCoveragePct}% ({docsAudit.mcpToolsCount} MCP)
                  </div>
                  <span
                    className={`text-[10px] font-mono-tabular px-2 py-0.5 rounded border ${statusBadgeStyle(
                      docsAudit.passed === docsAudit.total && docsAudit.llmsCoveragePct === 100
                        ? 'PASS'
                        : 'WARN'
                    )}`}
                  >
                    {docsAudit.passed === docsAudit.total && docsAudit.llmsCoveragePct === 100
                      ? '100% PASS'
                      : 'ATENÇÃO'}
                  </span>
                </div>
                <div className="space-y-1 text-[11px] font-mono-tabular">
                  {docsAudit.checks.map((chk) => (
                    <div
                      key={chk.endpoint}
                      className="px-2 py-1 bg-[#0c1017] border border-white/8 rounded flex items-center justify-between gap-2"
                    >
                      <code className="text-sky-300">{chk.endpoint}</code>
                      <span className={chk.ok ? 'text-emerald-300' : 'text-rose-300'}>
                        HTTP {chk.status} · {chk.detail}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>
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
                  disabled={runningAgentId !== null || qwenBusy}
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
