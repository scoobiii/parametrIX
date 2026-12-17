import React, { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Bot,
  ChevronDown,
  ChevronUp,
  Cpu,
  ExternalLink,
  FolderGit2,
  GitBranch,
  Layers,
  ListChecks,
  MessageSquare,
  Mic,
  MicOff,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  Send,
  Settings2,
  ShieldCheck,
  Sparkles,
  Terminal,
  Video,
  VideoOff,
  X,
} from 'lucide-react';
import {
  HARNESS_OPTIONAL_API_PROVIDERS,
  type HarnessLayer,
  type HarnessProjectDescriptor,
  type HarnessRunResult,
} from '../kernel/qwenSimpleToolHarness';
import {
  PERSONAPLEX_REPO_URL,
  type PersonaPlexComputePlan,
} from '../kernel/personaplexEngine';
import type { PrevaylerBatchQueueState } from '../kernel/prevaylerRingBufferQueue';
import type { AgentProviderId } from '../types/cad';

export interface HarnessProviderEnvStatus {
  id: string;
  envKeyConfigured: boolean;
  category?: 'qwen-local' | 'gemini-google-auth' | 'llm-api-key';
}

export interface AgentHarnessDockProps {
  layer: HarnessLayer;
  title?: string;
  defaultExpanded?: boolean;
  selectedEngineId: AgentProviderId | 'openai';
  onSelectEngine: (id: AgentProviderId | 'openai') => void;
  projects: HarnessProjectDescriptor[];
  activeProjectId?: string;
  onSwitchDynamicProject: (projectId: string, layer: HarnessLayer) => Promise<void>;
  onCreateDynamicProject?: (name: string, layer: HarnessLayer) => Promise<void>;
  onRunHarness: (layer: HarnessLayer, prompt: string) => Promise<HarnessRunResult>;
  history: {
    id: string;
    prompt: string;
    result: HarnessRunResult;
  }[];
  customBaseUrls: Record<string, string>;
  onChangeCustomBaseUrl: (providerId: string, baseUrl: string) => void;
  providerEnvStatuses?: HarnessProviderEnvStatus[];
  googleUserEmail?: string | null;
  googleAuthBusy?: boolean;
  onSignInGoogle?: () => Promise<void>;
  onLogoutGoogle?: () => Promise<void>;
  localQwenStatus?: {
    installed: boolean;
    ragExamplesCount: number;
    ready: boolean;
    modelId?: string;
    modelSizeBytes?: number;
    httpEndpoint?: { available: boolean; url: string | null; models: string[]; checkedAt: string; error?: string };
  } | null;
  onSyncQwenRag?: () => Promise<string>;
  // PersonaPlex Full-Duplex (Voice + Video + Text) + 3-Tier GPU Router
  personaPlexPlan?: PersonaPlexComputePlan | null;
  personaPlexVoiceActive?: boolean;
  personaPlexVideoActive?: boolean;
  onTogglePersonaPlexVoice?: () => void;
  onTogglePersonaPlexVideo?: () => void;
  onNegotiatePersonaPlex?: () => Promise<void>;
  // Prevayler Ring-Buffer Batch Execution (Crash-Resumable)
  prevaylerBatch?: PrevaylerBatchQueueState | null;
  onEnqueuePrevaylerBatch?: (prompt: string) => Promise<void>;
  onStepPrevaylerBatch?: () => Promise<void>;
  onResumePrevaylerBatch?: () => Promise<void>;
}

const LAYER_LABELS: Record<
  HarnessLayer,
  { label: string; accent: string; quickPrompts: { label: string; cmd: string }[] }
> = {
  cad: {
    label: 'CAD · Geometria & B-Rep',
    accent: 'text-sky-300 border-sky-400/40 bg-sky-500/10',
    quickPrompts: [
      { label: 'Desenha Peça CAD (M2 Z24)', cmd: 'desenha uma peça cad no scoobiii/parametrIX' },
      { label: 'Turbina Etanol IAE UGEE1000BR', cmd: 'trocar projeto para turbina ugee1000br etanol' },
      { label: 'Trocar → Garfo Downhill', cmd: 'trocar projeto para garfo downhill' },
      { label: 'Trocar → Rack Frostbite 1MW', cmd: 'trocar projeto para rack frostbite 1 mw' },
    ],
  },
  cae: {
    label: 'CAE · FEA, Fadiga & LCA',
    accent: 'text-emerald-300 border-emerald-400/40 bg-emerald-500/10',
    quickPrompts: [
      { label: 'Rodar FEA + Otimizar Curvatura', cmd: 'rodar FEA e otimizar curvatura massa' },
      { label: 'Avaliar Carbono + Trocar Hélice', cmd: 'trocar projeto para helice titanio e avaliar carbono' },
      { label: 'Auditar Fator de Segurança', cmd: 'rodar FEA verificar seguranca estrutural' },
    ],
  },
  cam: {
    label: 'CAM · Toolpath & Robótica',
    accent: 'text-amber-300 border-amber-400/40 bg-amber-500/10',
    quickPrompts: [
      { label: 'Pó Metálico LPBF + Reiniciar', cmd: 'modo po metalico e reiniciar cam' },
      { label: 'Resina SLA UV + Reiniciar', cmd: 'modo resina sla e reiniciar cam' },
      { label: 'Robô KUKA 6-Eixos KRL', cmd: 'ativar kuka 6 eixos e gerar gcode' },
      { label: 'Laser 4 kW', cmd: 'ativar laser e reiniciar cam' },
    ],
  },
  erp: {
    label: 'ERP · Custos, Tributos & CRM',
    accent: 'text-violet-300 border-violet-400/40 bg-violet-500/10',
    quickPrompts: [
      { label: 'Lote 25 un · Simples Nacional', cmd: 'lote 25 un simples margem 32' },
      { label: 'Lucro Real + Gravar Pedido', cmd: 'lote 15 un lucro real registrar pedido' },
      { label: 'Modal Ferroviário + Rack', cmd: 'trocar projeto para rack frostbite lote 10 un ferro' },
    ],
  },
  studio: {
    label: 'Studio 1.0 · Marca & GAN',
    accent: 'text-cyan-300 border-cyan-400/40 bg-cyan-500/10',
    quickPrompts: [
      { label: 'Camiseta Oficial + Malha CAD', cmd: 'gerar camiseta oficial identidade visual parametrix' },
      { label: 'Cartão de Visita Vetorial', cmd: 'criar cartao de visita identidade visual gan' },
      { label: 'Turbina UGEE1000BR no Studio', cmd: 'trocar projeto para turbina ugee1000br etanol media studio' },
    ],
  },
};

export const AgentHarnessDock: React.FC<AgentHarnessDockProps> = ({
  layer,
  title,
  defaultExpanded = false,
  selectedEngineId,
  onSelectEngine,
  projects,
  activeProjectId,
  onSwitchDynamicProject,
  onCreateDynamicProject,
  onRunHarness,
  history,
  customBaseUrls,
  onChangeCustomBaseUrl,
  providerEnvStatuses = [],
  googleUserEmail = null,
  googleAuthBusy = false,
  onSignInGoogle,
  onLogoutGoogle,
  localQwenStatus = null,
  onSyncQwenRag,
  personaPlexPlan = null,
  personaPlexVoiceActive = false,
  personaPlexVideoActive = false,
  onTogglePersonaPlexVoice,
  onTogglePersonaPlexVideo,
  onNegotiatePersonaPlex,
  prevaylerBatch = null,
  onEnqueuePrevaylerBatch,
  onStepPrevaylerBatch,
  onResumePrevaylerBatch,
}) => {
  const [expanded, setExpanded] = useState(defaultExpanded);
  const [subView, setSubView] = useState<'chat' | 'trajectory' | 'batch'>('chat');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [promptDraft, setPromptDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const [ragSyncBusy, setRagSyncBusy] = useState(false);
  const [ragSyncNotice, setRagSyncNotice] = useState<string | null>(null);
  const [batchBusy, setBatchBusy] = useState(false);
  const [switchingProject, setSwitchingProject] = useState(false);
  const [newProjectModal, setNewProjectModal] = useState(false);
  const [newProjectTitle, setNewProjectTitle] = useState('');

  const layerMeta = LAYER_LABELS[layer];
  const currentEngineMeta =
    HARNESS_OPTIONAL_API_PROVIDERS.find((p) => p.id === selectedEngineId) ??
    HARNESS_OPTIONAL_API_PROVIDERS[0];

  const activeProject = useMemo(
    () => projects.find((p) => p.id === activeProjectId) ?? projects[0] ?? null,
    [projects, activeProjectId]
  );

  const latestEntry = history[0] ?? null;

  const batchCommittedCount = useMemo(
    () => (prevaylerBatch ? prevaylerBatch.items.filter((it) => it.status === 'committed').length : 0),
    [prevaylerBatch]
  );

  const handleSubmitPrompt = async (rawPrompt?: string) => {
    const clean = (rawPrompt ?? promptDraft).trim();
    if (!clean || busy) return;
    setBusy(true);
    setExpanded(true);
    try {
      await onRunHarness(layer, clean);
      if (!rawPrompt) setPromptDraft('');
    } finally {
      setBusy(false);
    }
  };

  const handleTriggerPrevaylerEnqueue = async (customPrompt?: string) => {
    if (!onEnqueuePrevaylerBatch || batchBusy) return;
    const text = (customPrompt ?? promptDraft).trim() || 'IAE UGEE1000BR Turbina Nacional a Etanol';
    setBatchBusy(true);
    setExpanded(true);
    setSubView('batch');
    try {
      await onEnqueuePrevaylerBatch(text);
    } finally {
      setBatchBusy(false);
    }
  };

  const handleStepBatch = async () => {
    if (!onStepPrevaylerBatch || batchBusy) return;
    setBatchBusy(true);
    try {
      await onStepPrevaylerBatch();
    } finally {
      setBatchBusy(false);
    }
  };

  const handleProjectSelect = async (nextId: string) => {
    if (!nextId || switchingProject) return;
    setSwitchingProject(true);
    try {
      await onSwitchDynamicProject(nextId, layer);
    } finally {
      setSwitchingProject(false);
    }
  };

  return (
    <div className="bg-[#0e131c] border border-white/12 rounded-xl overflow-hidden text-xs">
      {/* Compact Header Bar — Chat Oficial de Produção ParametrIX */}
      <div className="px-3 py-2 bg-[#131924] border-b border-white/10 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0 flex-wrap">
          <span
            className={`px-2 py-0.5 rounded border text-[10px] font-mono-tabular font-semibold ${layerMeta.accent}`}
          >
            {title || layerMeta.label}
          </span>
          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[10px] font-mono-tabular cursor-pointer transition-colors ${
              currentEngineMeta.id === 'gemini'
                ? 'bg-sky-500/12 border-sky-400/40 text-sky-200 hover:bg-sky-500/20'
                : currentEngineMeta.id === 'qwen'
                  ? 'bg-emerald-500/15 border-emerald-400/45 text-emerald-200 hover:bg-emerald-500/25'
                  : 'bg-emerald-500/12 border-emerald-400/35 text-emerald-200 hover:bg-emerald-500/20'
            }`}
            title="Selecionar motor LLM (Qwen Local, Gemini Auth Google ou LLM API Key)"
          >
            <Cpu className="w-3 h-3 shrink-0" />
            {currentEngineMeta.id === 'local-llm'
              ? 'Harness Local + VUC'
              : currentEngineMeta.id === 'qwen'
                ? localQwenStatus?.httpEndpoint?.available
                  ? `Qwen HTTP · ${localQwenStatus.httpEndpoint.models[0] || localQwenStatus.httpEndpoint.url}`
                  : localQwenStatus?.installed
                    ? 'Qwen GGUF CLI'
                    : 'Qwen endpoint :11435/:8080/:11434'
                : currentEngineMeta.id === 'gemini'
                  ? `Gemini · ${googleUserEmail ? googleUserEmail.split('@')[0] : 'Auth Google'}`
                  : `${currentEngineMeta.label.split('(')[0].trim()} (API Key)`}
          </button>
          {currentEngineMeta.id === 'gemini' && !googleUserEmail && onSignInGoogle && (
            <button
              type="button"
              disabled={googleAuthBusy}
              onClick={() => void onSignInGoogle()}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-sky-500 text-slate-950 font-semibold text-[10px] hover:bg-sky-400 cursor-pointer disabled:opacity-50"
            >
              {googleAuthBusy ? 'Conectando...' : 'Entrar Google'}
            </button>
          )}
          {personaPlexPlan && (
            <span className="hidden md:inline-flex items-center gap-1 px-2 py-0.5 rounded bg-cyan-500/10 border border-cyan-400/35 text-[10px] font-mono-tabular text-cyan-200">
              PersonaPlex · {personaPlexPlan.tierLabel} ({personaPlexPlan.parallelWorkers}w)
            </span>
          )}
          {latestEntry && (
            <span className="hidden sm:inline-flex items-center gap-1 text-[10px] font-mono-tabular text-sky-300">
              {latestEntry.result.compressionStats.compressionRatio}× SimpleTool ·{' '}
              {latestEntry.result.compressionStats.decodedHeadLatencyMs} ms
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          {/* Dynamic Backend Project Selector */}
          <div className="flex items-center gap-1 bg-[#090d14] border border-white/12 rounded px-1.5 py-0.5">
            <FolderGit2 className="w-3 h-3 text-sky-400 shrink-0" />
            <select
              aria-label={`Projeto dinâmico do backend (${layer.toUpperCase()})`}
              value={activeProject?.id ?? ''}
              disabled={switchingProject}
              onChange={(e) => void handleProjectSelect(e.target.value)}
              className="bg-transparent text-[11px] text-slate-100 outline-none cursor-pointer max-w-[155px] sm:max-w-[205px]"
            >
              {projects.map((p) => (
                <option key={p.id} value={p.id} className="bg-[#0b0f17] text-slate-100">
                  {p.source === 'sqlite-project' ? `[SQLite] ${p.title}` : p.title}
                </option>
              ))}
            </select>
            {switchingProject && <RefreshCw className="w-3 h-3 text-sky-400 animate-spin" />}
          </div>

          {onCreateDynamicProject && (
            <button
              type="button"
              onClick={() => {
                setExpanded(true);
                setNewProjectModal((v) => !v);
              }}
              className="px-1.5 py-1 rounded border border-white/12 bg-[#090d14] text-slate-300 hover:text-white cursor-pointer"
              title="Criar novo projeto dinâmico no backend SQLite"
            >
              <Plus className="w-3 h-3" />
            </button>
          )}

          {/* PersonaPlex Quick Voice / Video Duplex Controls */}
          {onTogglePersonaPlexVoice && (
            <button
              type="button"
              onClick={onTogglePersonaPlexVoice}
              title="Alternar Voz Full-Duplex PersonaPlex"
              className={`px-2 py-1 rounded border flex items-center gap-1 text-[10px] font-semibold cursor-pointer ${
                personaPlexVoiceActive
                  ? 'border-emerald-400 bg-emerald-500/20 text-emerald-200'
                  : 'border-white/12 bg-[#090d14] text-slate-300 hover:text-white'
              }`}
            >
              {personaPlexVoiceActive ? <Mic className="w-3 h-3" /> : <MicOff className="w-3 h-3" />}
              <span className="hidden md:inline">Voz</span>
            </button>
          )}

          {onTogglePersonaPlexVideo && (
            <button
              type="button"
              onClick={onTogglePersonaPlexVideo}
              title="Alternar Vídeo Full-Duplex PersonaPlex"
              className={`px-2 py-1 rounded border flex items-center gap-1 text-[10px] font-semibold cursor-pointer ${
                personaPlexVideoActive
                  ? 'border-cyan-400 bg-cyan-500/20 text-cyan-200'
                  : 'border-white/12 bg-[#090d14] text-slate-300 hover:text-white'
              }`}
            >
              {personaPlexVideoActive ? <Video className="w-3 h-3" /> : <VideoOff className="w-3 h-3" />}
              <span className="hidden md:inline">Vídeo</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            className="px-2 py-1 rounded border border-white/12 bg-[#090d14] text-slate-200 hover:border-sky-400/50 flex items-center gap-1 text-[10px] font-medium cursor-pointer"
            title="Configurações do Harness (modo determinístico, Qwen GGUF ou API opcional)"
          >
            <Settings2 className="w-3 h-3 text-amber-400" />
            <span className="hidden sm:inline">Configurações</span>
          </button>

          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="px-2 py-1 rounded border border-sky-400/35 bg-sky-500/12 text-sky-200 hover:bg-sky-500/20 flex items-center gap-1 text-[10px] font-semibold cursor-pointer"
          >
            {expanded ? (
              <>
                <ChevronUp className="w-3 h-3" />
                Recolher
              </>
            ) : (
              <>
                <ChevronDown className="w-3 h-3" />
                Produção &amp; Lote ({history.length})
              </>
            )}
          </button>
        </div>
      </div>

      {/* Quick Inline Create SQLite Project Bar */}
      {newProjectModal && onCreateDynamicProject && (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!newProjectTitle.trim()) return;
            setSwitchingProject(true);
            try {
              await onCreateDynamicProject(newProjectTitle.trim(), layer);
              setNewProjectTitle('');
              setNewProjectModal(false);
            } finally {
              setSwitchingProject(false);
            }
          }}
          className="px-3 py-2 bg-[#0a0f17] border-b border-white/10 flex flex-wrap items-center gap-2"
        >
          <input
            type="text"
            value={newProjectTitle}
            onChange={(e) => setNewProjectTitle(e.target.value)}
            placeholder="Nome do novo projeto dinâmico no backend..."
            className="flex-1 min-w-[180px] px-2.5 py-1 text-[11px] bg-[#06090e] border border-white/15 rounded text-slate-100 outline-none focus:border-sky-400"
          />
          <button
            type="submit"
            disabled={switchingProject}
            className="px-2.5 py-1 text-[11px] font-semibold bg-sky-500 text-slate-950 rounded hover:bg-sky-400 cursor-pointer disabled:opacity-50"
          >
            Criar &amp; Alternar
          </button>
          <button
            type="button"
            onClick={() => setNewProjectModal(false)}
            className="px-2 py-1 text-[11px] text-slate-400 hover:text-white cursor-pointer"
          >
            Cancelar
          </button>
        </form>
      )}

      {/* Expanded Official Production Chat Workspace */}
      {expanded && (
        <div className="p-3 space-y-2.5">
          {/* PersonaPlex Full-Duplex Tier & Switcher */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/8 pb-2">
            <div className="flex items-center gap-1 flex-wrap">
              <button
                type="button"
                onClick={() => setSubView('chat')}
                className={`px-2.5 py-1 rounded text-[11px] font-semibold flex items-center gap-1 cursor-pointer transition-colors ${
                  subView === 'chat'
                    ? 'bg-sky-500/20 text-sky-200 border border-sky-400/50'
                    : 'text-slate-400 hover:text-slate-200 border border-transparent'
                }`}
              >
                <MessageSquare className="w-3 h-3" />
                Chat Produção
              </button>
              <button
                type="button"
                onClick={() => setSubView('trajectory')}
                className={`px-2.5 py-1 rounded text-[11px] font-semibold flex items-center gap-1 cursor-pointer transition-colors ${
                  subView === 'trajectory'
                    ? 'bg-emerald-500/20 text-emerald-200 border border-emerald-400/50'
                    : 'text-slate-400 hover:text-slate-200 border border-transparent'
                }`}
              >
                <Activity className="w-3 h-3" />
                Trajetória ({latestEntry ? latestEntry.result.trajectory.length : 0})
              </button>
              <button
                type="button"
                onClick={() => setSubView('batch')}
                className={`px-2.5 py-1 rounded text-[11px] font-semibold flex items-center gap-1 cursor-pointer transition-colors ${
                  subView === 'batch'
                    ? 'bg-amber-500/20 text-amber-200 border border-amber-400/50'
                    : 'text-slate-400 hover:text-slate-200 border border-transparent'
                }`}
              >
                <ListChecks className="w-3 h-3" />
                Ring-Buffer Prevayler (
                {prevaylerBatch ? `${batchCommittedCount}/${prevaylerBatch.items.length}` : '0'})
              </button>
            </div>

            <div className="text-[10px] font-mono-tabular text-slate-400 flex items-center gap-2 flex-wrap">
              {onNegotiatePersonaPlex && (
                <button
                  type="button"
                  onClick={() => void onNegotiatePersonaPlex()}
                  className="px-2 py-0.5 rounded bg-cyan-500/12 border border-cyan-400/35 text-cyan-200 hover:bg-cyan-500/20 cursor-pointer"
                >
                  {personaPlexPlan ? personaPlexPlan.tierLabel : 'Negociar GPU PersonaPlex'}
                </button>
              )}
              <a
                href={PERSONAPLEX_REPO_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="text-sky-300 hover:text-sky-200 inline-flex items-center gap-1"
              >
                PersonaPlex <ExternalLink className="w-2.5 h-2.5" />
              </a>
            </div>
          </div>

          {subView === 'chat' && (
            <>
              {/* Chat Feed */}
              <div className="max-h-56 overflow-y-auto space-y-2 pr-1">
                {history.length === 0 ? (
                  <div className="p-2.5 rounded-lg bg-[#090d14] border border-white/8 text-[11px] text-slate-300 space-y-1">
                    <div className="flex items-center gap-1.5 text-sky-300 font-semibold">
                      <Sparkles className="w-3.5 h-3.5" />
                      ParametrIX Chat Oficial de Produção · {layer.toUpperCase()}
                    </div>
                    <p className="text-slate-400">
                      Projeto backend atual: <strong className="text-slate-200">{activeProject?.title}</strong>.
                      Solicite peças CAD, análises FEA/LCA, percursos CAM, arte no Studio 1.0 ou fraccione montagens complexas (ex: Turbina Nacional IAE UGEE1000BR a Etanol) no Ring-Buffer Prevayler com validação VUC nativa (NURBS · BIM · Grasshopper).
                    </p>
                  </div>
                ) : (
                  history.slice(0, 6).map((item) => (
                    <div key={item.id} className="space-y-1.5">
                      <div className="flex justify-end">
                        <div className="px-2.5 py-1.5 rounded-lg bg-sky-500/15 border border-sky-400/35 text-slate-100 text-[11px] max-w-[90%]">
                          {item.prompt}
                        </div>
                      </div>
                      <div className="p-2.5 rounded-lg bg-[#090d14] border border-white/10 space-y-1.5">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] font-mono-tabular">
                          <span className="text-emerald-300 font-semibold flex items-center gap-1">
                            <Bot className="w-3 h-3" />
                            {item.result.engineLabel} · {item.result.activeProject.title}
                          </span>
                          <span className="text-slate-400">
                            {item.result.compressionStats.compressionRatio}× SimpleTool ·{' '}
                            {item.result.compressionStats.decodedHeadLatencyMs} ms ·{' '}
                            <span className="text-emerald-400">{item.result.vucHash.slice(0, 12)}</span>
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-200 whitespace-pre-wrap leading-relaxed">
                          {item.result.reply}
                        </p>
                        {item.result.hallucinationAudit?.detected && (
                          <div className="p-2 rounded bg-rose-500/15 border border-rose-400/45 text-[10px] text-rose-100 flex items-start gap-1.5">
                            <AlertTriangle className="w-3.5 h-3.5 text-rose-300 shrink-0 mt-0.5" />
                            <div>
                              <span className="font-mono-tabular font-semibold text-rose-200">
                                Alucinação bloqueada ({item.result.hallucinationAudit.incidentCode}):{' '}
                              </span>
                              {item.result.hallucinationAudit.reason}
                            </div>
                          </div>
                        )}
                        <div className="flex flex-wrap items-center gap-1 pt-0.5">
                          <span className="px-1.5 py-0.5 rounded bg-indigo-500/15 border border-indigo-400/40 text-[9px] font-mono-tabular text-indigo-200">
                            Autoridade: {item.result.authority || 'HARNESS'}
                          </span>
                          {item.result.accountDelivery?.deliveredRecordKey && (
                            <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 border border-emerald-400/40 text-[9px] font-mono-tabular text-emerald-200">
                              Conta entregue: {item.result.accountDelivery.email} ({item.result.accountDelivery.deliveredRecordKey})
                            </span>
                          )}
                          {item.result.geometryValidation && (
                            <span className="px-1.5 py-0.5 rounded bg-cyan-500/12 border border-cyan-400/35 text-[9px] font-mono-tabular text-cyan-200 inline-flex items-center gap-1">
                              <ShieldCheck className="w-2.5 h-2.5" />
                              VUC Nativo ({item.result.geometryValidation.toleranceIsoClass}) ·{' '}
                              {item.result.geometryValidation.nurbsValid ? 'NURBS' : ''}{' '}
                              {item.result.geometryValidation.bimIfcValid ? '· BIM' : ''}{' '}
                              {item.result.geometryValidation.grasshopperDagValid ? '· GH' : ''}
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
                            <span className="px-1.5 py-0.5 rounded bg-sky-500/15 border border-sky-400/40 text-[9px] font-mono-tabular text-sky-200">
                              Google Auth: {item.result.runtimeDetails.googleEmail || 'ativo'}
                            </span>
                          )}
                          {item.result.runtimeDetails?.qwenLocalBackend &&
                            item.result.runtimeDetails.qwenLocalBackend !== 'embedded' && (
                              <span className="px-1.5 py-0.5 rounded bg-amber-500/15 border border-amber-400/35 text-[9px] font-mono-tabular text-amber-200">
                                Qwen Local: {item.result.runtimeDetails.qwenLocalBackend}
                              </span>
                            )}
                          {item.result.runtimeDetails?.upstreamError && (
                            <span className="px-1.5 py-0.5 rounded bg-amber-500/10 border border-amber-400/30 text-[9px] font-mono-tabular text-amber-200">
                              {item.result.runtimeDetails.upstreamError}
                            </span>
                          )}
                          {item.result.actionsToApply.map((act, idx) => (
                            <span
                              key={`${item.id}-act-${idx}`}
                              className="px-1.5 py-0.5 rounded bg-emerald-500/12 border border-emerald-400/35 text-[9px] font-mono-tabular text-emerald-200"
                            >
                              ✓ {act.type}
                            </span>
                          ))}
                        </div>
                        {(item.result.toolCallLog?.length || item.result.scrapeTrace?.requested) && (
                          <details
                            className="pt-1 border-t border-white/10"
                            open={Boolean(
                              item.result.scrapeTrace?.requested ||
                                item.result.hallucinationAudit?.detected
                            )}
                          >
                            <summary className="text-[10px] font-mono-tabular text-cyan-300 cursor-pointer flex items-center gap-1.5 select-none">
                              <Terminal className="w-3 h-3 shrink-0" />
                              Log CAD/MCP &amp; Raspagem Externa (
                              {item.result.toolCallLog?.length ?? item.result.trajectory.length}{' '}
                              chamadas)
                            </summary>
                            <div className="mt-1.5 space-y-1">
                              {item.result.scrapeTrace?.requested && (
                                <div className="p-1.5 rounded bg-[#070b12] border border-cyan-400/30 space-y-1">
                                  <div className="text-[9px] font-mono-tabular text-cyan-200">
                                    Raspagem ({item.result.scrapeTrace.provenance}) ·{' '}
                                    {item.result.scrapeTrace.candidates.length} candidato(s)
                                  </div>
                                  {item.result.scrapeTrace.candidates.slice(0, 3).map((cand) => (
                                    <a
                                      key={`${item.id}-dock-cand-${cand.rank}`}
                                      href={cand.url}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="flex items-center justify-between gap-1.5 text-[10px] text-sky-200 hover:text-white"
                                    >
                                      <span className="truncate">
                                        {cand.selected ? '★ ESCOLHIDO ' : `#${cand.rank} `}
                                        {cand.title}
                                      </span>
                                      <ExternalLink className="w-3 h-3 shrink-0" />
                                    </a>
                                  ))}
                                </div>
                              )}
                              {item.result.toolCallLog?.map((tc) => (
                                <div
                                  key={`${item.id}-dock-tc-${tc.seq}`}
                                  className="text-[9px] font-mono-tabular text-slate-300 truncate"
                                >
                                  #{tc.seq} [{tc.authority}] {tc.toolName} ({tc.durationMs}ms ·{' '}
                                  {tc.status}) — {tc.resultSummary}
                                </div>
                              ))}
                            </div>
                          </details>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>

              {/* Prompt Form & Quick Chips */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void handleSubmitPrompt();
                }}
                className="flex flex-wrap items-center gap-1.5"
              >
                <input
                  type="text"
                  value={promptDraft}
                  onChange={(e) => setPromptDraft(e.target.value)}
                  placeholder={`Comando ${layer.toUpperCase()} (ex: turbina ugee1000br etanol, desenha engrenagem m2 z24, lote 20 un)...`}
                  className="flex-1 min-w-[200px] px-2.5 py-1.5 text-[11px] bg-[#080b10] border border-white/15 rounded-lg text-slate-100 outline-none focus:border-sky-400"
                />
                <button
                  type="submit"
                  disabled={busy || !promptDraft.trim()}
                  className="px-3 py-1.5 text-[11px] font-semibold bg-sky-500 text-slate-950 rounded-lg hover:bg-sky-400 disabled:opacity-50 flex items-center gap-1 cursor-pointer"
                >
                  <Send className="w-3 h-3" />
                  {busy ? 'Executando...' : 'Executar Harness'}
                </button>
                {onEnqueuePrevaylerBatch && (
                  <button
                    type="button"
                    disabled={batchBusy}
                    onClick={() => void handleTriggerPrevaylerEnqueue()}
                    className="px-2.5 py-1.5 text-[11px] font-semibold bg-amber-500/15 border border-amber-400/45 text-amber-200 rounded-lg hover:bg-amber-500/25 disabled:opacity-50 flex items-center gap-1 cursor-pointer"
                    title="Quebrar demanda em tarefas atômicas no Ring Buffer Prevayler para o Harness executar e validar uma peça por vez; Qwen GGUF é opcional"
                  >
                    <ListChecks className="w-3 h-3" />
                    Fracionar Lote
                  </button>
                )}
              </form>

              <div className="flex flex-wrap gap-1.5">
                {layerMeta.quickPrompts.map((chip) => (
                  <button
                    key={chip.label}
                    type="button"
                    disabled={busy}
                    onClick={() => void handleSubmitPrompt(chip.cmd)}
                    className="px-2 py-0.5 text-[10px] font-mono-tabular bg-[#141a24] border border-white/10 text-slate-300 hover:border-sky-400 hover:text-sky-200 rounded cursor-pointer disabled:opacity-50"
                  >
                    {chip.label}
                  </button>
                ))}
              </div>
            </>
          )}

          {subView === 'trajectory' && (
            <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
              {!latestEntry ? (
                <div className="p-3 rounded-lg bg-[#090d14] border border-white/8 text-[11px] text-slate-400">
                  Execute qualquer comando no Chat Produção para inspecionar a trajetória SimpleTool + Prova VUC.
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    <div className="p-2 rounded bg-[#090d14] border border-white/10">
                      <div className="text-[9px] text-slate-400">Compressão Schema</div>
                      <div className="text-xs font-mono-tabular font-semibold text-sky-300">
                        {latestEntry.result.compressionStats.rawChars} →{' '}
                        {latestEntry.result.compressionStats.compressedChars} ch (
                        {latestEntry.result.compressionStats.compressionRatio}×)
                      </div>
                    </div>
                    <div className="p-2 rounded bg-[#090d14] border border-white/10">
                      <div className="text-[9px] text-slate-400">Cabeças Paralelas</div>
                      <div className="text-xs font-mono-tabular font-semibold text-emerald-300">
                        {latestEntry.result.compressionStats.parallelHeadsDecoded} slots ·{' '}
                        {latestEntry.result.compressionStats.decodedHeadLatencyMs} ms
                      </div>
                    </div>
                    <div className="p-2 rounded bg-[#090d14] border border-white/10">
                      <div className="text-[9px] text-slate-400">Validação Geometria VUC</div>
                      <div className="text-xs font-mono-tabular font-semibold text-cyan-300 truncate">
                        {latestEntry.result.geometryValidation?.toleranceIsoClass ?? 'ISO 2768-mK'}
                      </div>
                    </div>
                    <div className="p-2 rounded bg-[#090d14] border border-white/10">
                      <div className="text-[9px] text-slate-400">Contrato VUC</div>
                      <div className="text-xs font-mono-tabular font-semibold text-emerald-400 flex items-center gap-1">
                        <ShieldCheck className="w-3 h-3" />
                        {latestEntry.result.vucHash.slice(0, 14)}
                      </div>
                    </div>
                  </div>

                  {latestEntry.result.scrapeTrace?.requested && (
                    <div className="p-2 rounded-lg bg-[#090d14] border border-cyan-400/30 space-y-1">
                      <div className="text-[10px] font-mono-tabular text-cyan-300 font-semibold">
                        Rastreio Raspagem Externa ({latestEntry.result.scrapeTrace.provenance})
                      </div>
                      {latestEntry.result.scrapeTrace.httpStatuses.map((att, idx) => (
                        <div
                          key={`traj-http-${idx}`}
                          className="text-[10px] font-mono-tabular text-slate-400 break-all"
                        >
                          HTTP {att.status ?? 'ERR'} · {att.url} — {att.note}
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="space-y-1.5">
                    {latestEntry.result.trajectory.map((step) => (
                      <div
                        key={`traj-${step.stepIndex}-${step.toolName}`}
                        className="p-2 rounded-lg bg-[#090d14] border border-white/10 space-y-1"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] font-mono-tabular">
                          <span className="text-sky-300 font-semibold flex items-center gap-1.5">
                            <GitBranch className="w-3 h-3" />
                            #{step.stepIndex} [{step.phase}] · {step.toolName}
                          </span>
                          <span className="text-emerald-300">{step.durationMs} ms · OK</span>
                        </div>
                        <div className="text-[11px] text-slate-200">{step.resultSummary}</div>
                        <div className="text-[10px] font-mono-tabular text-slate-400 break-all">
                          args: {JSON.stringify(step.args)}
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>
          )}

          {subView === 'batch' && (
            <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
              <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-lg bg-[#090d14] border border-amber-400/25">
                <div className="space-y-0.5">
                  <div className="text-[11px] font-semibold text-amber-200">
                    Ring-Buffer Prevayler · Execução por Lote (Harness + Retomada Anti-Crash)
                  </div>
                  <div className="text-[10px] font-mono-tabular text-slate-400">
                    {prevaylerBatch
                      ? `Lote ${prevaylerBatch.batchId} · Capacidade ${prevaylerBatch.ringCapacity} slots · Cursor ${prevaylerBatch.sequenceCursor}/${prevaylerBatch.items.length} · Recoveries ${prevaylerBatch.crashRecoveryCount}`
                      : 'Nenhum lote ativo. Inicie a Turbina IAE UGEE1000BR (7 peças) ou fracione qualquer comando.'}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {onEnqueuePrevaylerBatch && (
                    <button
                      type="button"
                      disabled={batchBusy}
                      onClick={() =>
                        void handleTriggerPrevaylerEnqueue(
                          'IAE UGEE1000BR Turbina Nacional a Etanol'
                        )
                      }
                      className="px-2.5 py-1 text-[10px] font-semibold bg-amber-500 text-slate-950 rounded hover:bg-amber-400 cursor-pointer disabled:opacity-50"
                    >
                      + Lote Turbina UGEE1000BR
                    </button>
                  )}
                  {onStepPrevaylerBatch && prevaylerBatch && prevaylerBatch.status !== 'completed' && (
                    <button
                      type="button"
                      disabled={batchBusy}
                      onClick={() => void handleStepBatch()}
                      className="px-2.5 py-1 text-[10px] font-semibold bg-emerald-500 text-slate-950 rounded hover:bg-emerald-400 inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                    >
                      <Play className="w-3 h-3" />
                      Executar Próxima Peça
                    </button>
                  )}
                  {onResumePrevaylerBatch && prevaylerBatch && (
                    <button
                      type="button"
                      disabled={batchBusy}
                      onClick={() => void onResumePrevaylerBatch()}
                      className="px-2.5 py-1 text-[10px] font-semibold border border-sky-400/45 bg-sky-500/10 text-sky-200 rounded hover:bg-sky-500/20 inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                    >
                      <RotateCcw className="w-3 h-3" />
                      Retomar Buffer
                    </button>
                  )}
                </div>
              </div>

              {prevaylerBatch && (
                <div className="space-y-1.5">
                  {prevaylerBatch.items.map((item) => (
                    <div
                      key={item.componentId}
                      className={`p-2 rounded-lg border text-[11px] flex flex-col gap-1 ${
                        item.status === 'committed'
                          ? 'bg-emerald-500/8 border-emerald-400/30'
                          : 'bg-[#090d14] border-white/10'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 font-mono-tabular">
                        <span className="font-semibold text-slate-100">
                          [Slot {item.ringSlot}] {item.componentTitle}
                        </span>
                        <span
                          className={`text-[10px] px-1.5 py-0.5 rounded ${
                            item.status === 'committed'
                              ? 'bg-emerald-500/20 text-emerald-200'
                              : 'bg-slate-800 text-slate-300'
                          }`}
                        >
                          {item.status.toUpperCase()} · {item.layer.toUpperCase()}
                        </span>
                      </div>
                      <div className="text-[10px] text-slate-400 font-mono-tabular">
                        BIM: {item.bimClass} · Grasshopper: {item.grasshopperNodeType} · NURBS{' '}
                        {item.nurbsCheck.uDivisions}×{item.nurbsCheck.vDivisions} · VUC{' '}
                        {item.vucHash.slice(0, 14)}
                      </div>
                      <div className="text-[11px] text-slate-300">{item.resultSummary}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Modal de Configurações do Harness (modo local + provedores server-side) */}
      {settingsOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-3">
          <div className="w-full max-w-2xl bg-[#111620] border border-white/15 rounded-2xl overflow-hidden shadow-2xl max-h-[90vh] flex flex-col">
            <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Layers className="w-4 h-4 text-sky-400" />
                <h3 className="font-display text-sm font-bold text-slate-100">
                  Configurações do Harness · Modelo local opcional + Segredos do Servidor
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSettingsOpen(false)}
                className="p-1 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 overflow-y-auto space-y-4 text-xs">
              <div className="p-2.5 rounded-lg bg-emerald-500/10 border border-emerald-400/35 text-[11px] text-emerald-200">
                <strong>LLM Harness ParametrIX:</strong> escolha entre{' '}
                <strong>Harness offline determinístico</strong>,{' '}
                <strong>Gemini via Login Auth Google</strong> ou{' '}
                <strong>Provedores LLM via API Key</strong> (configuradas com segurança nos{' '}
                <strong>Segredos do Servidor · Settings &gt; Secrets</strong>).
              </div>

              {(
                [
                  {
                    key: 'qwen-local',
                    heading: '1. Harness offline e Qwen GGUF opcional (llama.cpp / Ollama)',
                  },
                  {
                    key: 'gemini-google-auth',
                    heading: '2. Google Gemini via Login Auth Google',
                  },
                  {
                    key: 'llm-api-key',
                    heading: '3. Opções LLM via API Key (Segredos do Servidor)',
                  },
                ] as const
              ).map((group) => {
                const groupProviders = HARNESS_OPTIONAL_API_PROVIDERS.filter(
                  (p) => p.category === group.key
                );
                return (
                  <div key={group.key} className="space-y-2">
                    <div className="text-[10px] font-mono-tabular font-semibold uppercase tracking-wider text-sky-300">
                      {group.heading}
                    </div>
                    {groupProviders.map((prov) => {
                      const isSelected = selectedEngineId === prov.id;
                      const envStatus = providerEnvStatuses.find((s) => s.id === prov.id);
                      const baseUrlVal = customBaseUrls[prov.id] ?? prov.defaultBaseUrl;
                      return (
                        <div
                          key={prov.id}
                          className={`p-3 rounded-xl border transition-colors space-y-2 ${
                            isSelected
                              ? 'border-sky-400/60 bg-sky-500/8'
                              : 'border-white/10 bg-[#0b0f17]'
                          }`}
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <label className="flex items-center gap-2 cursor-pointer font-semibold text-slate-100">
                              <input
                                type="radio"
                                name="harness-engine-selector"
                                checked={isSelected}
                                onChange={() => onSelectEngine(prov.id as AgentProviderId | 'openai')}
                                className="accent-sky-400 cursor-pointer"
                              />
                              <span>{prov.label}</span>
                            </label>
                            <div className="flex items-center gap-1.5 text-[10px] font-mono-tabular">
                              {prov.id === 'local-llm' ? (
                                <span className="px-1.5 py-0.5 rounded border border-emerald-400/40 bg-emerald-500/15 text-emerald-200">
                                  Harness determinístico · Offline/Online
                                </span>
                              ) : prov.id === 'qwen' ? (
                                <span
                                  className={`px-1.5 py-0.5 rounded border ${
                                    (localQwenStatus?.installed || localQwenStatus?.httpEndpoint?.available)
                                      ? 'border-emerald-400/40 bg-emerald-500/15 text-emerald-200'
                                      : 'border-amber-400/35 bg-amber-500/10 text-amber-200'
                                  }`}
                                >
                                  {localQwenStatus?.httpEndpoint?.available
                                    ? `HTTP ONLINE · ${localQwenStatus.httpEndpoint.models[0] || localQwenStatus.httpEndpoint.url}`
                                    : localQwenStatus?.installed
                                      ? `GGUF CLI OK (${Math.round((localQwenStatus.modelSizeBytes || 0) / (1024 * 1024))} MB)`
                                      : 'Endpoint :11435/:8080/:11434'}
                                </span>
                              ) : (
                                <span
                                  className={`px-1.5 py-0.5 rounded border ${
                                    envStatus?.envKeyConfigured
                                      ? 'border-emerald-400/40 bg-emerald-500/10 text-emerald-300'
                                      : 'border-white/15 bg-white/5 text-slate-400'
                                  }`}
                                >
                                  {envStatus?.envKeyConfigured
                                    ? `${prov.envVarName} ativa`
                                    : `${prov.envVarName} (Settings > Secrets)`}
                                </span>
                              )}
                            </div>
                          </div>

                          <p className="text-[11px] text-slate-400">
                            {prov.description} · Modelo: <span className="text-slate-300 font-mono-tabular">{prov.defaultModel}</span>
                          </p>

                          {prov.id === 'gemini' && (
                            <div className="p-2.5 rounded-lg bg-[#080c13] border border-sky-400/25 flex flex-wrap items-center justify-between gap-2">
                              <div className="text-[11px] text-slate-200">
                                {googleUserEmail ? (
                                  <span>
                                    Conta Google vinculada:{' '}
                                    <strong className="text-sky-300">{googleUserEmail}</strong>
                                  </span>
                                ) : (
                                  <span className="text-amber-200">
                                    Conecte sua conta Google para vincular a sessão ao Gemini.
                                  </span>
                                )}
                              </div>
                              <div className="flex items-center gap-1.5">
                                {googleUserEmail ? (
                                  onLogoutGoogle && (
                                    <button
                                      type="button"
                                      disabled={googleAuthBusy}
                                      onClick={() => void onLogoutGoogle()}
                                      className="px-2.5 py-1 rounded border border-white/15 bg-[#121824] text-[10px] text-slate-300 hover:text-white cursor-pointer disabled:opacity-50"
                                    >
                                      Desconectar Google
                                    </button>
                                  )
                                ) : (
                                  onSignInGoogle && (
                                    <button
                                      type="button"
                                      disabled={googleAuthBusy}
                                      onClick={() => {
                                        onSelectEngine('gemini');
                                        void onSignInGoogle();
                                      }}
                                      className="px-3 py-1 rounded bg-sky-500 text-slate-950 font-semibold text-[11px] hover:bg-sky-400 cursor-pointer disabled:opacity-50"
                                    >
                                      {googleAuthBusy ? 'Conectando...' : 'Entrar com Google'}
                                    </button>
                                  )
                                )}
                              </div>
                            </div>
                          )}

                          {prov.kind === 'local-endpoint' && (
                            <div className="pt-1 space-y-2">
                              <div className="flex flex-wrap items-center justify-between gap-1.5">
                                <label className="block text-[10px] text-slate-400">
                                  Endpoint Localhost llama.cpp / Ollama
                                </label>
                                <div className="flex items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      onChangeCustomBaseUrl(prov.id, 'http://127.0.0.1:8080/v1')
                                    }
                                    className="px-2 py-0.5 rounded border border-white/15 bg-[#070a0f] text-[10px] font-mono-tabular text-sky-300 hover:border-sky-400 cursor-pointer"
                                  >
                                    llama.cpp :8080
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      onChangeCustomBaseUrl(prov.id, 'http://127.0.0.1:11434/v1')
                                    }
                                    className="px-2 py-0.5 rounded border border-white/15 bg-[#070a0f] text-[10px] font-mono-tabular text-emerald-300 hover:border-emerald-400 cursor-pointer"
                                  >
                                    Ollama :11434
                                  </button>
                                </div>
                              </div>
                              <input
                                type="text"
                                value={baseUrlVal}
                                onChange={(e) => onChangeCustomBaseUrl(prov.id, e.target.value)}
                                className="w-full px-2.5 py-1.5 text-[11px] bg-[#070a0f] border border-white/12 rounded text-slate-300 font-mono-tabular outline-none focus:border-sky-400"
                              />
                              <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] font-mono-tabular text-slate-400">
                                <span>
                                  {localQwenStatus
                                    ? `RAG dataset: ${localQwenStatus.ragExamplesCount} exemplos · Instale GGUF local: npm run llm:install-qwen`
                                    : 'Instale pesos locais: npm run llm:install-qwen'}
                                </span>
                                {onSyncQwenRag && (
                                  <button
                                    type="button"
                                    disabled={ragSyncBusy}
                                    onClick={() => {
                                      setRagSyncBusy(true);
                                      void onSyncQwenRag()
                                        .then((msg) => setRagSyncNotice(msg))
                                        .finally(() => setRagSyncBusy(false));
                                    }}
                                    className="px-2 py-0.5 rounded border border-sky-400/40 bg-sky-500/15 text-sky-200 hover:bg-sky-500/25 cursor-pointer disabled:opacity-50"
                                  >
                                    {ragSyncBusy ? 'Sincronizando...' : 'Sync RAG Qwen'}
                                  </button>
                                )}
                              </div>
                              {ragSyncNotice && (
                                <div className="text-[10px] text-emerald-300 font-mono-tabular">
                                  {ragSyncNotice}
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                );
              })}
            </div>

            <div className="px-4 py-3 border-t border-white/10 flex justify-end gap-2 bg-[#0c1017]">
              <button
                type="button"
                onClick={() => setSettingsOpen(false)}
                className="px-4 py-1.5 text-xs font-semibold bg-sky-500 text-slate-950 rounded-lg hover:bg-sky-400 cursor-pointer"
              >
                Aplicar &amp; Fechar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
