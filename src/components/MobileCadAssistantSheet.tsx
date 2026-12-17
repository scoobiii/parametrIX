import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  ChevronDown,
  Cpu,
  ExternalLink,
  Globe,
  ListChecks,
  Mic,
  MicOff,
  Send,
  ShieldCheck,
  Sparkles,
  Terminal,
  X,
} from 'lucide-react';
import { probeMobileNeuralCapability } from '../kernel/qwenNative06bEngine';
import {
  HARNESS_OPTIONAL_API_PROVIDERS,
  type HarnessLayer,
  type HarnessRunResult,
} from '../kernel/qwenSimpleToolHarness';
import type { AgentProviderId } from '../types/cad';
import type { HarnessProviderEnvStatus } from './AgentHarnessDock';

interface MobileCadAssistantSheetProps {
  open: boolean;
  onClose: () => void;
  layer: HarnessLayer;
  selectedEngineId: AgentProviderId | 'openai';
  onSelectEngine: (id: AgentProviderId | 'openai') => void;
  providerEnvStatuses: HarnessProviderEnvStatus[];
  onRunHarness: (layer: HarnessLayer, prompt: string) => Promise<HarnessRunResult>;
  onUploadFile?: (file: File) => Promise<void>;
  onEnqueuePrevaylerBatch?: (prompt: string) => Promise<void>;
  history: { id: string; prompt: string; result: HarnessRunResult }[];
  activeProjectTitle: string;
  serverQwenReady?: boolean;
  serverQwenEndpointAvailable?: boolean;
  serverQwenEndpointLabel?: string | null;
  googleUserEmail?: string | null;
  googleAuthBusy?: boolean;
  onSignInGoogle?: () => Promise<void>;
  customBaseUrls?: Record<string, string>;
  onChangeCustomBaseUrl?: (providerId: string, baseUrl: string) => void;
}

const QUICK_MOBILE_PROMPTS: { label: string; cmd: string; layer?: HarnessLayer }[] = [
  {
    label: 'GrabCAD RockShox Top 3',
    cmd: 'Liste rockshox suspension no grabcad escolha a melhor',
    layer: 'cad',
  },
  { label: 'Engrenagem M2 Z24', cmd: 'desenha uma peça cad no scoobiii/parametrIX', layer: 'cad' },
  { label: 'Turbina UGEE1000BR', cmd: 'trocar projeto para turbina ugee1000br etanol', layer: 'cad' },
  { label: 'Simular FEA', cmd: 'rodar FEA e otimizar curvatura massa', layer: 'cae' },
  { label: 'CAM KUKA 6-Eixos', cmd: 'ativar kuka 6 eixos e gerar gcode', layer: 'cam' },
  { label: 'Garfo Downhill', cmd: 'trocar projeto para garfo downhill', layer: 'cad' },
];

export const MobileCadAssistantSheet: React.FC<MobileCadAssistantSheetProps> = ({
  open,
  onClose,
  layer,
  selectedEngineId,
  onSelectEngine,
  providerEnvStatuses,
  onRunHarness,
  onUploadFile,
  onEnqueuePrevaylerBatch,
  history,
  activeProjectTitle,
  serverQwenReady = false,
  serverQwenEndpointAvailable = false,
  serverQwenEndpointLabel = null,
  googleUserEmail = null,
  googleAuthBusy = false,
  onSignInGoogle,
  customBaseUrls = {},
  onChangeCustomBaseUrl,
}) => {
  const [prompt, setPrompt] = useState('');
  const [busy, setBusy] = useState(false);
  const [engineMenuOpen, setEngineMenuOpen] = useState(false);
  const [listening, setListening] = useState(false);
  const [statusNote, setStatusNote] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const neuralProbe = useMemo(
    () =>
      probeMobileNeuralCapability({
        serverGgufInstalled: serverQwenReady,
        serverHttpEndpointAvailable: serverQwenEndpointAvailable,
        serverHttpModel: serverQwenEndpointLabel,
      }),
    [serverQwenReady, serverQwenEndpointAvailable, serverQwenEndpointLabel]
  );

  const selectedProvider =
    HARNESS_OPTIONAL_API_PROVIDERS.find((p) => p.id === selectedEngineId) ??
    HARNESS_OPTIONAL_API_PROVIDERS[0];

  const selectedEnvReady =
    selectedProvider.kind === 'embedded' ||
    (selectedProvider.id === 'qwen' && (serverQwenReady || serverQwenEndpointAvailable)) ||
    (selectedProvider.id === 'gemini'
      ? Boolean(
          googleUserEmail &&
            providerEnvStatuses.find((s) => s.id === selectedProvider.id)?.envKeyConfigured
        )
      : Boolean(providerEnvStatuses.find((s) => s.id === selectedProvider.id)?.envKeyConfigured));

  if (!open) return null;

  const handleSubmit = async (e?: React.FormEvent, overridePrompt?: string, overrideLayer?: HarnessLayer) => {
    if (e) e.preventDefault();
    const clean = (overridePrompt ?? prompt).trim();
    if (!clean || busy) return;
    setBusy(true);
    setStatusNote(null);
    try {
      await onRunHarness(overrideLayer ?? layer, clean);
      if (!overridePrompt) setPrompt('');
    } finally {
      setBusy(false);
    }
  };

  const handleVoiceCapture = () => {
    const win = window as unknown as {
      SpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        maxAlternatives: number;
        onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
        onerror: (() => void) | null;
        onend: (() => void) | null;
        start: () => void;
      };
      webkitSpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        maxAlternatives: number;
        onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
        onerror: (() => void) | null;
        onend: (() => void) | null;
        start: () => void;
      };
    };
    const RecCtor = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!RecCtor) {
      setStatusNote('Voz nativa indisponível neste navegador; digite o comando abaixo.');
      return;
    }
    const rec = new RecCtor();
    rec.lang = 'pt-BR';
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    rec.onresult = (ev) => {
      const text = ev.results?.[0]?.[0]?.transcript ?? '';
      if (text) {
        setPrompt(text);
        void handleSubmit(undefined, text);
      }
      setListening(false);
    };
    rec.onerror = () => setListening(false);
    rec.onend = () => setListening(false);
    setListening(true);
    rec.start();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Assistente CAD"
      className="fixed inset-0 z-50 flex flex-col justify-end bg-black/60 backdrop-blur-[2px]"
      onClick={(ev) => {
        if (ev.target === ev.currentTarget) onClose();
      }}
    >
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*,.stp,.step,.stl,.obj,.dxf,.ipt,.3dm,.ifc,.svg"
        className="hidden"
        onChange={async (e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          if (!f || !onUploadFile) return;
          setBusy(true);
          setStatusNote(`Convertendo "${f.name}" em modelo 3D...`);
          try {
            await onUploadFile(f);
            onClose();
          } catch (err) {
            setStatusNote(err instanceof Error ? err.message : 'Falha ao importar arquivo.');
          } finally {
            setBusy(false);
          }
        }}
      />

      <div className="w-full max-w-xl mx-auto bg-[#111520] border-t border-x border-sky-400/45 rounded-t-3xl shadow-2xl flex flex-col max-h-[84vh] mobile-safe-bottom">
        {/* Top Handle */}
        <div className="pt-2.5 pb-1 flex justify-center">
          <div className="w-10 h-1 rounded-full bg-slate-600/80" />
        </div>

        {/* Header */}
        <div className="px-4 pb-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Sparkles className="w-5 h-5 text-indigo-400 shrink-0" />
            <h2 className="text-base font-bold text-slate-50 truncate">Assistente CAD</h2>
          </div>
          <button
            type="button"
            aria-label="Fechar Assistente CAD"
            onClick={onClose}
            className="min-h-[40px] min-w-[40px] rounded-full flex items-center justify-center text-slate-400 hover:text-white hover:bg-white/10 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Engine Pill Selector */}
        <div className="px-4 pb-2 relative space-y-2">
          <button
            type="button"
            onClick={() => setEngineMenuOpen((v) => !v)}
            className="w-full min-h-[44px] px-4 py-2 rounded-full bg-[#192033] border border-indigo-400/35 flex items-center justify-between gap-2 text-left cursor-pointer"
          >
            <span className="flex items-center gap-2 min-w-0">
              <Sparkles className="w-4 h-4 text-indigo-300 shrink-0" />
              <span className="text-xs font-bold tracking-wide text-indigo-200 truncate uppercase">
                {selectedProvider.id === 'local-llm'
                  ? 'HARNESS LOCAL · VUC'
                  : selectedProvider.id === 'qwen'
                    ? serverQwenEndpointAvailable ? 'QWEN LOCAL HTTP' : 'QWEN LOCAL GGUF'
                    : selectedProvider.id === 'gemini'
                      ? `GEMINI · ${googleUserEmail ? googleUserEmail.split('@')[0] : 'AUTH GOOGLE'}`
                      : `${selectedProvider.label.split('(')[0].trim()} (API KEY)`}
              </span>
            </span>
            <span className="flex items-center gap-1.5 text-[11px] font-mono-tabular text-slate-300 shrink-0">
              <span
                className={`w-2 h-2 rounded-full ${
                  selectedEnvReady ? 'bg-emerald-400' : 'bg-amber-400'
                }`}
              />
              <span>
                {selectedEnvReady
                  ? 'Pronto'
                  : selectedProvider.id === 'gemini' && !googleUserEmail
                    ? 'Login Google'
                    : 'Local Fallback'}
              </span>
              <ChevronDown className="w-4 h-4 text-slate-400" />
            </span>
          </button>

          {selectedProvider.id === 'gemini' && !googleUserEmail && onSignInGoogle && (
            <div className="px-3 py-2 rounded-2xl bg-sky-500/12 border border-sky-400/35 flex items-center justify-between gap-2">
              <span className="text-[11px] text-sky-100">
                Conecte sua conta Google para usar o Gemini autenticado.
              </span>
              <button
                type="button"
                disabled={googleAuthBusy}
                onClick={() => void onSignInGoogle()}
                className="px-3 py-1.5 rounded-full bg-sky-500 text-slate-950 font-semibold text-[11px] shrink-0 cursor-pointer disabled:opacity-50"
              >
                {googleAuthBusy ? 'Conectando...' : 'Entrar Google'}
              </button>
            </div>
          )}

          {engineMenuOpen && (
            <div className="p-2.5 rounded-2xl bg-[#0b0f18] border border-white/15 space-y-2.5 max-h-72 overflow-y-auto shadow-xl">
              <div className="px-1.5 py-1 text-[10px] font-mono-tabular text-cyan-300 flex items-center gap-1.5">
                <Cpu className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{neuralProbe.capabilitySummary}</span>
              </div>

              {(
                [
                  { key: 'qwen-local', heading: 'Harness Local & Qwen GGUF' },
                  { key: 'gemini-google-auth', heading: 'Gemini via Auth Google' },
                  { key: 'llm-api-key', heading: 'LLM via API Key (Segredos Servidor)' },
                ] as const
              ).map((group) => (
                <div key={group.key} className="space-y-1">
                  <div className="px-2 text-[9px] font-mono-tabular uppercase tracking-wider text-slate-400">
                    {group.heading}
                  </div>
                  {HARNESS_OPTIONAL_API_PROVIDERS.filter((p) => p.category === group.key).map(
                    (prov) => {
                      const envReady =
                        prov.kind === 'embedded' ||
                        (prov.id === 'qwen' && (serverQwenReady || serverQwenEndpointAvailable)) ||
                        Boolean(providerEnvStatuses.find((s) => s.id === prov.id)?.envKeyConfigured);
                      const active = selectedEngineId === prov.id;
                      return (
                        <div key={prov.id} className="space-y-1">
                          <button
                            type="button"
                            onClick={() => {
                              onSelectEngine(prov.id as AgentProviderId | 'openai');
                              if (prov.id !== 'qwen') setEngineMenuOpen(false);
                            }}
                            className={`w-full px-3 py-2 rounded-xl flex items-center justify-between gap-2 text-left text-xs cursor-pointer ${
                              active
                                ? 'bg-indigo-500/25 border border-indigo-400/50 text-white'
                                : 'hover:bg-white/5 text-slate-300'
                            }`}
                          >
                            <span className="truncate font-medium">{prov.label}</span>
                            <span
                              className={`text-[10px] font-mono-tabular shrink-0 ${
                                envReady ? 'text-emerald-300' : 'text-slate-400'
                              }`}
                            >
                              {prov.id === 'local-llm'
                                ? 'HARNESS'
                                : prov.id === 'qwen'
                                  ? serverQwenEndpointAvailable
                                    ? `HTTP · ${serverQwenEndpointLabel || 'ONLINE'}`
                                    : serverQwenReady
                                      ? 'GGUF CLI OK'
                                      : ':11435/:8080/:11434'
                                  : prov.id === 'gemini'
                                    ? googleUserEmail
                                      ? envReady
                                        ? 'GOOGLE OK'
                                        : 'SECRET'
                                      : 'AUTH GOOGLE'
                                    : envReady
                                      ? 'API KEY OK'
                                      : 'SECRETS'}
                            </span>
                          </button>
                          {prov.id === 'qwen' && active && onChangeCustomBaseUrl && (
                            <div className="px-2 pb-1 space-y-1.5">
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => {
                                    onChangeCustomBaseUrl('qwen', 'http://127.0.0.1:8080/v1');
                                    setEngineMenuOpen(false);
                                  }}
                                  className="px-2 py-1 rounded-lg bg-[#141a28] border border-sky-400/35 text-[10px] font-mono-tabular text-sky-200 cursor-pointer"
                                >
                                  llama.cpp :8080
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    onChangeCustomBaseUrl('qwen', 'http://127.0.0.1:11434/v1');
                                    setEngineMenuOpen(false);
                                  }}
                                  className="px-2 py-1 rounded-lg bg-[#141a28] border border-emerald-400/35 text-[10px] font-mono-tabular text-emerald-200 cursor-pointer"
                                >
                                  Ollama :11434
                                </button>
                              </div>
                              <input
                                type="text"
                                value={customBaseUrls.qwen ?? prov.defaultBaseUrl}
                                onChange={(e) => onChangeCustomBaseUrl('qwen', e.target.value)}
                                className="w-full px-2.5 py-1 rounded-lg bg-[#070a0f] border border-white/15 text-[10px] font-mono-tabular text-slate-200 outline-none focus:border-sky-400"
                              />
                            </div>
                          )}
                        </div>
                      );
                    }
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Conversation Feed */}
        <div className="flex-1 overflow-y-auto px-4 py-2 space-y-2.5">
          <div className="p-3.5 rounded-2xl bg-[#181e2c] border border-white/10 text-xs text-slate-200 leading-relaxed max-w-[92%]">
            Descreva o objeto ou envie uma foto; vou criar um modelo 3D editável em{' '}
            <strong className="text-sky-300">{activeProjectTitle}</strong> e selar com prova VUC.
          </div>

          {statusNote && (
            <div className="p-2.5 rounded-xl bg-sky-500/15 border border-sky-400/35 text-[11px] text-sky-100">
              {statusNote}
            </div>
          )}

          {history.slice(0, 6).map((item) => (
            <div key={item.id} className="space-y-1.5">
              <div className="flex justify-end">
                <div className="px-3 py-2 rounded-2xl rounded-tr-sm bg-[#4f6bff]/25 border border-[#4f6bff]/45 text-xs text-slate-50 max-w-[85%]">
                  {item.prompt}
                </div>
              </div>
              <div className="p-3 rounded-2xl rounded-tl-sm bg-[#161c28] border border-white/10 space-y-1.5 max-w-[94%]">
                <div className="flex items-center justify-between gap-2 text-[10px] font-mono-tabular text-emerald-300">
                  <span className="truncate">{item.result.engineLabel}</span>
                  <span className="inline-flex items-center gap-1 shrink-0">
                    <ShieldCheck className="w-3 h-3" />
                    {item.result.vucHash.slice(0, 10)}
                  </span>
                </div>
                <p className="text-xs text-slate-200 leading-relaxed whitespace-pre-wrap">
                  {item.result.reply}
                </p>
                {item.result.hallucinationAudit?.detected && (
                  <div className="p-2 rounded-xl bg-rose-500/15 border border-rose-400/45 text-[10px] text-rose-100 flex items-start gap-1.5">
                    <AlertTriangle className="w-3.5 h-3.5 text-rose-300 shrink-0 mt-0.5" />
                    <div>
                      <div className="font-mono-tabular font-semibold text-rose-200">
                        Alucinação bloqueada pelo Harness · {item.result.hallucinationAudit.incidentCode}
                      </div>
                      <div className="text-rose-100/90">
                        {item.result.hallucinationAudit.reason}
                      </div>
                    </div>
                  </div>
                )}
                <div className="flex flex-wrap items-center gap-1 pt-0.5">
                  <span className="px-1.5 py-0.5 rounded bg-indigo-500/18 border border-indigo-400/40 text-[9px] font-mono-tabular text-indigo-200">
                    Autoridade: {item.result.authority || 'HARNESS'}
                  </span>
                  {item.result.accountDelivery?.deliveredRecordKey && (
                    <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 border border-emerald-400/40 text-[9px] font-mono-tabular text-emerald-200">
                      Entrega Conta: {item.result.accountDelivery.email} ({item.result.accountDelivery.deliveredRecordKey})
                    </span>
                  )}
                  {item.result.runtimeDetails?.mode === 'embedded' && (
                    <span className="px-1.5 py-0.5 rounded bg-slate-500/15 border border-slate-400/30 text-[9px] font-mono-tabular text-slate-200">
                      Harness determinístico · sem inferência neural
                    </span>
                  )}
                  {item.result.runtimeDetails?.mode === 'qwen-local' && (
                    <span className={`px-1.5 py-0.5 rounded border text-[9px] font-mono-tabular ${item.result.runtimeDetails.upstreamUsed ? 'bg-emerald-500/15 border-emerald-400/35 text-emerald-200' : 'bg-amber-500/15 border-amber-400/35 text-amber-200'}`}>
                      {item.result.runtimeDetails.upstreamUsed
                        ? `Inferência Qwen executada · ${item.result.runtimeDetails.upstreamModel || item.result.runtimeDetails.qwenLocalBackend}`
                        : 'Inferência Qwen não executada'}
                    </span>
                  )}
                  {item.result.runtimeDetails?.googleAuthVerified && (
                    <span className="px-1.5 py-0.5 rounded bg-sky-500/15 border border-sky-400/35 text-[9px] font-mono-tabular text-sky-200">
                      Auth Google: {item.result.runtimeDetails.googleEmail || 'ativo'}
                    </span>
                  )}
                  {item.result.runtimeDetails?.qwenLocalBackend &&
                    item.result.runtimeDetails.qwenLocalBackend !== 'embedded' && (
                      <span className="px-1.5 py-0.5 rounded bg-emerald-500/12 border border-emerald-400/35 text-[9px] font-mono-tabular text-emerald-200">
                        Qwen Local: {item.result.runtimeDetails.qwenLocalBackend}
                      </span>
                    )}
                  {item.result.runtimeDetails?.upstreamError && (
                    <span className="px-1.5 py-0.5 rounded bg-amber-500/10 border border-amber-400/30 text-[9px] font-mono-tabular text-amber-200">
                      {item.result.runtimeDetails.upstreamError}
                    </span>
                  )}
                </div>

                {(item.result.toolCallLog?.length || item.result.scrapeTrace?.requested) && (
                  <details className="pt-1 border-t border-white/10 group" open={Boolean(item.result.scrapeTrace?.requested || item.result.hallucinationAudit?.detected)}>
                    <summary className="text-[10px] font-mono-tabular text-cyan-300 cursor-pointer flex items-center gap-1.5 select-none">
                      <Terminal className="w-3 h-3 shrink-0" />
                      Log CAD/MCP &amp; Raspagem Externa ({item.result.toolCallLog?.length ?? item.result.trajectory.length} chamadas)
                    </summary>
                    <div className="mt-1.5 space-y-1.5">
                      {item.result.scrapeTrace?.requested && (
                        <div className="p-2 rounded-xl bg-[#0b101b] border border-cyan-400/30 space-y-1">
                          <div className="flex items-center justify-between gap-2 text-[9px] font-mono-tabular text-cyan-200">
                            <span className="inline-flex items-center gap-1">
                              <Globe className="w-3 h-3" />
                              Raspagem: {item.result.scrapeTrace.provenance}
                            </span>
                            <span>{item.result.scrapeTrace.candidates.length} cand.</span>
                          </div>
                          {item.result.scrapeTrace.httpStatuses.map((att, idx) => (
                            <div
                              key={`${item.id}-http-${idx}`}
                              className="text-[9px] font-mono-tabular text-slate-400 truncate"
                            >
                              HTTP {att.status ?? 'ERR'} · {att.url}
                            </div>
                          ))}
                          <div className="space-y-1 pt-0.5">
                            {item.result.scrapeTrace.candidates.slice(0, 3).map((cand) => (
                              <a
                                key={`${item.id}-cand-${cand.rank}`}
                                href={cand.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className={`flex items-center justify-between gap-1.5 px-2 py-1 rounded-lg border text-[10px] ${
                                  cand.selected
                                    ? 'bg-emerald-500/15 border-emerald-400/45 text-emerald-100'
                                    : 'bg-white/5 border-white/10 text-slate-200'
                                }`}
                              >
                                <span className="truncate">
                                  {cand.selected ? '★ ESCOLHIDO ' : `#${cand.rank} `}
                                  {cand.title} [{cand.detectedFormats.join('/') || cand.source}]
                                </span>
                                <ExternalLink className="w-3 h-3 shrink-0 text-cyan-300" />
                              </a>
                            ))}
                          </div>
                        </div>
                      )}

                      {item.result.toolCallLog && item.result.toolCallLog.length > 0 && (
                        <div className="space-y-1">
                          {item.result.toolCallLog.map((tc) => (
                            <div
                              key={`${item.id}-tc-${tc.seq}`}
                              className="px-2 py-1 rounded-lg bg-[#0b0f17] border border-white/8 text-[9px] font-mono-tabular space-y-0.5"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-sky-300 truncate">
                                  #{tc.seq} [{tc.authority}] {tc.toolName}
                                </span>
                                <span className="text-emerald-300 shrink-0">
                                  {tc.durationMs}ms · {tc.status.toUpperCase()}
                                </span>
                              </div>
                              <div className="text-slate-300 leading-snug">{tc.resultSummary}</div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </details>
                )}
              </div>
            </div>
          ))}
        </div>

        {/* Quick Chips */}
        <div className="px-4 py-2 flex items-center gap-1.5 overflow-x-auto scrollbar-none">
          {QUICK_MOBILE_PROMPTS.map((chip) => (
            <button
              key={chip.label}
              type="button"
              disabled={busy}
              onClick={() => void handleSubmit(undefined, chip.cmd, chip.layer)}
              className="px-3 py-1.5 rounded-full bg-[#1a2130] border border-white/12 text-[11px] font-medium text-slate-200 hover:border-sky-400 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
            >
              {chip.label}
            </button>
          ))}
          {onEnqueuePrevaylerBatch && (
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                setBusy(true);
                void onEnqueuePrevaylerBatch('IAE UGEE1000BR Turbina Nacional a Etanol')
                  .then(() => setStatusNote('Lote Prevayler UGEE1000BR enfileirado em 7 peças.'))
                  .finally(() => setBusy(false));
              }}
              className="px-3 py-1.5 rounded-full bg-amber-500/15 border border-amber-400/40 text-[11px] font-medium text-amber-200 inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ListChecks className="w-3 h-3" />
              Lote Prevayler
            </button>
          )}
        </div>

        {/* Bottom Prompt Bar */}
        <form
          onSubmit={(e) => void handleSubmit(e)}
          className="px-4 pt-1 pb-3 flex items-center gap-2"
        >
          <input
            type="text"
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="Descreva o objeto, ex.: suporte CNC ou engrenagem"
            className="flex-1 min-w-0 min-h-[46px] px-4 rounded-full bg-[#181e2c] border border-white/15 text-xs text-slate-100 placeholder:text-slate-400 outline-none focus:border-sky-400"
          />
          <button
            type="button"
            aria-label={listening ? 'Parar ditado por voz' : 'Ditar comando por voz'}
            onClick={handleVoiceCapture}
            className={`min-h-[44px] min-w-[44px] rounded-full border flex items-center justify-center shrink-0 cursor-pointer ${
              listening
                ? 'bg-rose-500/25 border-rose-400 text-rose-200'
                : 'bg-[#181e2c] border-white/15 text-slate-300 hover:text-white'
            }`}
          >
            {listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
          </button>
          {onUploadFile && (
            <button
              type="button"
              aria-label="Enviar foto ou arquivo CAD"
              onClick={() => fileInputRef.current?.click()}
              className="min-h-[44px] min-w-[44px] rounded-full bg-[#181e2c] border border-white/15 text-slate-300 hover:text-white flex items-center justify-center shrink-0 cursor-pointer"
            >
              <Camera className="w-4 h-4" />
            </button>
          )}
          <button
            type="submit"
            disabled={busy || !prompt.trim()}
            aria-label="Enviar comando CAD/IA"
            className="min-h-[46px] min-w-[46px] rounded-full bg-[#4f6bff] hover:bg-[#3e5bff] disabled:opacity-50 text-white flex items-center justify-center shrink-0 cursor-pointer shadow-lg"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  );
};
