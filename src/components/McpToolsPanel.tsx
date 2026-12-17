import React, { useRef, useState } from 'react';
import {
  Activity,
  Banknote,
  BarChart3,
  Bot,
  Box,
  Check,
  Copy,
  CreditCard,
  Database,
  Download,
  Factory,
  FileText,
  FileUp,
  Globe,
  HardDrive,
  Landmark,
  Link2,
  Loader2,
  Lock,
  MessageCircle,
  Network,
  Package,
  PenTool,
  Play,
  Plug,
  Radar,
  Receipt,
  Repeat,
  Send,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Terminal,
  Trash2,
  Truck,
  Wrench,
  Zap,
} from 'lucide-react';
import { SEGMENT_CATALOG } from '../kernel/componentClassifier';
import {
  ECOSYSTEM_20_CONNECTORS,
  type ConnectorClientTarget,
  type EcosystemConnectorCategory,
  type EcosystemConnectorId,
  buildEcosystemConnectorPayload,
  buildUnifiedConnectorsBundle,
} from '../kernel/mobileConnectors';
import { PWAInstallButton } from './PWAInstallBanner';
import { verifyFormalVucAndNotify } from '../kernel/vucToastNotifier';
import type { FormalVucCertificate } from '../types/cad';
import {
  MCP_TOOLS_CATALOG,
  type McpRuntimeContext,
  executeMcpToolCall,
} from '../kernel/mcpServer';
import { convertImageToCadModel, isRasterImageFilename } from '../kernel/imageToCad';
import {
  base64ToArrayBuffer,
  retrieveTopRagChunks,
  tryBuildCadAndRagDoc,
  tryBuildCadAndRagDocAsync,
} from '../kernel/ragEngine';
import type {
  AgentChatMessage,
  AgentToolCallLog,
  ApplicationSegment,
  ImportedCadModel,
  McpExecutionLog,
  McpToolDefinition,
  RagSourceDocument,
} from '../types/cad';

interface McpToolsPanelProps {
  runtimeContext: McpRuntimeContext;
  ragDocs: RagSourceDocument[];
  onAddRagDoc: (doc: RagSourceDocument, importedCad: ImportedCadModel | null) => void;
  onRemoveRagDoc: (id: string) => void;
  chatMessages: AgentChatMessage[];
  onAddChatMessage: (msg: AgentChatMessage) => void;
  onOpenViewport: () => void;
  requestedSubView?: 'agent' | 'rpc' | 'connectors';
  requestedSubViewTrigger?: number;
  liveQuoteSummary?: {
    batchQty: number;
    unitPriceBrl: number | null;
    batchTotalBrl: number | null;
    freightBrl: number | null;
    cargoMassKg: number;
    commercialDisclosureBlocked: boolean;
    modelCode: string;
    partName: string;
  };
  onOpenErpMonetization?: () => void;
}

const MCP_CLIENT_CONFIG = JSON.stringify(
  {
    agentOnboarding: {
      llmsTxt: '/llms.txt',
      manifest: '/api/agent/onboarding',
      wellKnown: '/.well-known/agent.json',
      cadLlmBriefing: {
        method: 'POST',
        endpoint: '/api/cad/llm-briefing',
        body: { filename: 'peca.stp | peca.ipt', base64Data: '<BASE64>' },
      },
    },
    mcpServers: {
      'parametrix-cad-studio': {
        transport: 'http-jsonrpc-2.0',
        endpoint: '/api/mcp',
        browserBridge: 'window.__PARAMETRIX_MCP__',
        capabilities: ['initialize', 'tools/list', 'tools/call'],
        statelessServerTools: [
          'cad_inspect_ipt_step_briefing',
          'cad_get_agent_onboarding',
          'cad_run_structural_fea',
          'cad_evaluate_nurbs_metrics',
          'cad_optimize_surface_curvature',
          'cad_get_scoobiii_vuc_proof',
          'cd1_init',
          'cd1_list_layers',
          'cd1_add_feature',
          'cd1_add_evidence',
          'cd1_validate',
        ],
      },
    },
  },
  null,
  2
);

const QUICK_PROMPTS = [
  'Identificar peça, fabricante, normas e executar FEA Antes/Depois',
  'Explodir conjunto em 60% e ativar Máscara de Objetos por família',
  'Calcular estresse FEA e ativar mapa de calor',
  'Isolar peça crítica e exportar STL',
];

function extractToolPayloadFromLog(log: McpExecutionLog): Record<string, unknown> {
  try {
    const parsed = JSON.parse(log.responseJson);
    if (parsed.error) {
      return { error: parsed.error.message || 'Erro ao executar ferramenta MCP.' };
    }
    const textContent = parsed.result?.content?.[0]?.text;
    if (typeof textContent === 'string') {
      return JSON.parse(textContent) as Record<string, unknown>;
    }
  } catch {
    // Fallback below
  }
  return { raw: log.responseJson };
}

const ECOSYSTEM_ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  'credit-card': CreditCard,
  landmark: Landmark,
  banknote: Banknote,
  repeat: Repeat,
  receipt: Receipt,
  'bar-chart-3': BarChart3,
  package: Package,
  truck: Truck,
  factory: Factory,
  radar: Radar,
  'pen-tool': PenTool,
  'file-text': FileText,
  lock: Lock,
  'shield-check': ShieldCheck,
  plug: Plug,
  database: Database,
  network: Network,
  zap: Zap,
  'message-circle': MessageCircle,
  wrench: Wrench,
};

export const McpToolsPanel: React.FC<McpToolsPanelProps> = ({
  runtimeContext,
  ragDocs,
  onAddRagDoc,
  onRemoveRagDoc,
  chatMessages,
  onAddChatMessage,
  onOpenViewport,
  requestedSubView,
  requestedSubViewTrigger = 0,
  liveQuoteSummary,
  onOpenErpMonetization,
}) => {
  const [subView, setSubView] = useState<'agent' | 'rpc' | 'connectors'>(
    requestedSubView ?? 'agent'
  );
  // Mobile pane switcher prevents side-by-side column crushing on phones
  const [mobilePane, setMobilePane] = useState<'left' | 'right'>('right');
  const [connectorTarget, setConnectorTarget] = useState<ConnectorClientTarget>('claude');
  const [connectorOrigin, setConnectorOrigin] = useState<string>(() =>
    typeof window !== 'undefined' ? window.location.origin : 'https://parametrix-cad-studio.run.app'
  );
  const [androidPackageId, setAndroidPackageId] = useState<string>('br.com.parametrix.studio');
  const [androidSha256, setAndroidSha256] = useState<string>('');
  const [connectorCopiedKey, setConnectorCopiedKey] = useState<string | null>(null);
  const [connectorProbeResult, setConnectorProbeResult] = useState<string | null>(null);
  const [connectorProbeBusy, setConnectorProbeBusy] = useState(false);
  const [ecosystemFilter, setEcosystemFilter] = useState<'all' | EcosystemConnectorCategory>('all');
  const [selectedEcoId, setSelectedEcoId] = useState<EcosystemConnectorId>('mollie');
  const [ecoWebhookUrl, setEcoWebhookUrl] = useState<string>('');
  const [ecoExecBusy, setEcoExecBusy] = useState(false);
  const [ecoDispatchedIds, setEcoDispatchedIds] = useState<Record<string, string>>({});
  const [ecoLastResponse, setEcoLastResponse] = useState<string | null>(null);

  React.useEffect(() => {
    if (requestedSubView) {
      setSubView(requestedSubView);
    }
  }, [requestedSubView, requestedSubViewTrigger]);

  // RAG ingestion state
  const [urlInput, setUrlInput] = useState('');
  const [ingestBusy, setIngestBusy] = useState(false);
  const [ingestError, setIngestError] = useState<string | null>(null);
  const [ingestInfo, setIngestInfo] = useState<string | null>(null);

  // Agent chat state
  const [promptInput, setPromptInput] = useState('');
  const [agentBusy, setAgentBusy] = useState(false);
  const [agentError, setAgentError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Manual JSON-RPC console state
  const [categoryFilter, setCategoryFilter] = useState<
    'Todas' | 'Segmento Ativo' | McpToolDefinition['category']
  >('Todas');
  const [selectedToolName, setSelectedToolName] = useState<string>(MCP_TOOLS_CATALOG[0].name);
  const [argsText, setArgsText] = useState<string>(
    JSON.stringify(MCP_TOOLS_CATALOG[0].exampleArgs, null, 2)
  );
  const [logs, setLogs] = useState<McpExecutionLog[]>([]);
  const [copiedConfig, setCopiedConfig] = useState(false);
  const [serverMcpTools, setServerMcpTools] = useState<McpToolDefinition[]>([]);
  const [serverMcpStatus, setServerMcpStatus] = useState<'loading' | 'online' | 'offline'>('loading');
  const [serverMcpError, setServerMcpError] = useState<string | null>(null);

  // Hermes + Claw Family (OpenClaw / NanoClaw / PicoClaw) + Qwen 0.5B + Search + VUC state
  const [selectedAgentFamily, setSelectedAgentFamily] = useState<
    'hermes' | 'openclaw' | 'nanoclaw' | 'picoclaw'
  >('hermes');
  const [hermesStatus, setHermesStatus] = useState<{
    browserRelayConnectedCount: number;
    wsConnectedClients: number;
    llamaPort: number;
    llamaServerOnline: boolean;
    localQwenStatus: {
      installed: boolean;
      modelId: string;
    };
  } | null>(null);
  const [hermesBundle, setHermesBundle] = useState<{
    configYaml: string;
    skillMarkdown: string;
    mcpBridgePy: string;
    llamaServerCmd: string;
    contextLength: number;
  } | null>(null);
  const [clawStatus, setClawStatus] = useState<{
    configsDetected: Record<'hermes' | 'openclaw' | 'nanoclaw' | 'picoclaw', boolean>;
  } | null>(null);
  const [clawBundle, setClawBundle] = useState<{
    openclawJson: string;
    nanoclawYaml: string;
    picoclawJson: string;
    clawSkillMarkdown: string;
    mcpBridgePy: string;
    llamaServerCmd: string;
  } | null>(null);
  const [hermesCopiedKind, setHermesCopiedKind] = useState<'yaml' | 'bridge' | null>(null);
  const [hermesSearchBusy, setHermesSearchBusy] = useState(false);
  const [hermesSearchPreview, setHermesSearchPreview] = useState<{
    compactSummaryText: string;
    approxTokens: number;
    vucId: string;
  } | null>(null);

  React.useEffect(() => {
    let mounted = true;
    const loadAgents = async () => {
      try {
        const [stResp, bResp, clawStResp, clawBResp] = await Promise.all([
          fetch('/api/hermes/status'),
          fetch('/api/hermes/bundle'),
          fetch('/api/claw/status'),
          fetch('/api/claw/bundle'),
        ]);
        if (stResp.ok && mounted) {
          setHermesStatus(await stResp.json());
        }
        if (bResp.ok && mounted) {
          setHermesBundle(await bResp.json());
        }
        if (clawStResp.ok && mounted) {
          setClawStatus(await clawStResp.json());
        }
        if (clawBResp.ok && mounted) {
          setClawBundle(await clawBResp.json());
        }
      } catch {
        // Offline tolerance
      }
    };
    void loadAgents();
    return () => {
      mounted = false;
    };
  }, []);

  const refreshServerMcpTools = React.useCallback(async (recordLog = false) => {
    const startedAt = performance.now();
    const initializeRequest = {
      jsonrpc: '2.0',
      id: Date.now(),
      method: 'initialize',
      params: {
        protocolVersion: '2024-11-05',
        capabilities: {},
        clientInfo: { name: 'ParametrIX GUI', version: '1.0.0' },
      },
    };
    const request = { jsonrpc: '2.0', id: Date.now() + 1, method: 'tools/list' };
    try {
      const initializeResponse = await fetch('/api/mcp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(initializeRequest),
      });
      const initializePayload = await initializeResponse.json();
      if (!initializeResponse.ok || initializePayload.error || initializePayload.result?.protocolVersion !== '2024-11-05') {
        throw new Error(initializePayload.error?.message || `MCP initialize negotiation failed (HTTP ${initializeResponse.status}).`);
      }
      const initializedResponse = await fetch('/api/mcp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' }),
      });
      if (!initializedResponse.ok) throw new Error(`MCP notifications/initialized HTTP ${initializedResponse.status}`);
      const response = await fetch('/api/mcp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(request),
      });
      const payload = (await response.json()) as {
        error?: { message?: string; code?: number };
        result?: { tools?: Array<{ name: string; description?: string; inputSchema?: Record<string, unknown> }> };
      };
      if (!response.ok || payload.error) {
        throw new Error(payload.error?.message || `MCP HTTP ${response.status}`);
      }
      if (!Array.isArray(payload.result?.tools)) {
        throw new Error('Resposta tools/list inválida: catálogo ausente.');
      }
      const staticNames = new Set(MCP_TOOLS_CATALOG.map((tool) => tool.name));
      const discovered = (payload.result?.tools ?? [])
        .filter((tool) => tool.name && !staticNames.has(tool.name))
        .map((tool): McpToolDefinition => ({
          name: tool.name,
          category: tool.name.startsWith('cd1_') ? 'CD1 Geoespacial' : 'Servidor HTTP',
          description: tool.description || 'Ferramenta publicada pelo servidor MCP HTTP.',
          inputSchema: tool.inputSchema ?? { type: 'object', properties: {} },
          exampleArgs: {},
        }));
      setServerMcpTools(discovered);
      setServerMcpStatus('online');
      setServerMcpError(null);
      if (recordLog) {
        setLogs((prev) => [{
          id: `mcp-${Date.now()}`,
          toolName: 'tools/list',
          requestJson: JSON.stringify(request, null, 2),
          responseJson: JSON.stringify(payload, null, 2),
          durationMs: Math.round(performance.now() - startedAt),
          status: 'ok',
          timestamp: new Date().toLocaleTimeString('pt-BR'),
        }, ...prev]);
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      setServerMcpStatus('offline');
      setServerMcpError(message);
      if (recordLog) {
        setLogs((prev) => [{
          id: `mcp-${Date.now()}`,
          toolName: 'tools/list',
          requestJson: JSON.stringify(request, null, 2),
          responseJson: JSON.stringify({ error: message }, null, 2),
          durationMs: Math.round(performance.now() - startedAt),
          status: 'error',
          timestamp: new Date().toLocaleTimeString('pt-BR'),
        }, ...prev]);
      }
    }
  }, []);

  const runServerMcpTool = async (toolName: string, parsedArgs: Record<string, unknown>) => {
    const request = {
      jsonrpc: '2.0',
      id: Date.now(),
      method: 'tools/call',
      params: { name: toolName, arguments: parsedArgs },
    };
    const startedAt = performance.now();
    try {
      const response = await fetch('/api/mcp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(request),
      });
      const payload = await response.json();
      const failed = !response.ok || Boolean(payload.error) || Boolean(payload.result?.isError);
      setLogs((prev) => [{
        id: `mcp-${Date.now()}`,
        toolName,
        requestJson: JSON.stringify(request, null, 2),
        responseJson: JSON.stringify(payload, null, 2),
        durationMs: Math.round(performance.now() - startedAt),
        status: failed ? 'error' : 'ok',
        timestamp: new Date().toLocaleTimeString('pt-BR'),
      }, ...prev]);
      if (!failed) setServerMcpStatus('online');
      else setServerMcpError(payload.error?.message || `MCP HTTP ${response.status}`);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      setServerMcpStatus('offline');
      setServerMcpError(message);
      setLogs((prev) => [{
        id: `mcp-${Date.now()}`,
        toolName,
        requestJson: JSON.stringify(request, null, 2),
        responseJson: JSON.stringify({ error: message }, null, 2),
        durationMs: Math.round(performance.now() - startedAt),
        status: 'error',
        timestamp: new Date().toLocaleTimeString('pt-BR'),
      }, ...prev]);
    }
  };

  React.useEffect(() => {
    void refreshServerMcpTools();
  }, [refreshServerMcpTools]);

  const allTools = [
    ...MCP_TOOLS_CATALOG,
    ...serverMcpTools,
  ];
  const selectedTool =
    allTools.find((t) => t.name === selectedToolName) ?? allTools[0];

  const filteredTools = allTools.filter((t) => {
    if (categoryFilter === 'Todas') return true;
    if (categoryFilter === 'Segmento Ativo') {
      return t.category !== 'CD1 Geoespacial' && t.category !== 'Servidor HTTP' && (!t.segments || t.segments.includes(runtimeContext.activeSegment));
    }
    return t.category === categoryFilter;
  });

  const handleLocalUpload = async (file: File) => {
    setIngestError(null);
    setIngestInfo(null);
    setIngestBusy(true);
    try {
      const lower = file.name.toLowerCase();
      if (isRasterImageFilename(file.name, file.type)) {
        setIngestInfo('Convertendo imagem em projeto CAD 3D fidedigno...');
        const { model, ragTextSummary } = await convertImageToCadModel({
          filename: file.name,
          mimeType: file.type,
          blobOrBuffer: file,
        });
        const { ragDoc, importedCad } = tryBuildCadAndRagDoc({
          title: file.name,
          kind: 'upload',
          mimeType: file.type || 'image/png',
          byteSize: file.size,
          extractedText: ragTextSummary,
          preBuiltCad: model,
        });
        onAddRagDoc(ragDoc, importedCad);
        setIngestInfo(
          `Imagem "${ragDoc.title}" convertida em projeto CAD 3D fidedigno (${
            importedCad?.components?.length ?? 1
          } sub-componentes) + Visualizador 3D aberto.`
        );
        return;
      }

      const isBinary =
        lower.endsWith('.stl') ||
        lower.endsWith('.3dm') ||
        lower.endsWith('.ipt') ||
        lower.endsWith('.step') ||
        lower.endsWith('.stp');
      const buffer = isBinary ? await file.arrayBuffer() : undefined;
      const extractedText = isBinary ? undefined : await file.text();

      const { ragDoc, importedCad } = await tryBuildCadAndRagDocAsync({
        title: file.name,
        kind: 'upload',
        mimeType: file.type || 'application/octet-stream',
        byteSize: file.size,
        extractedText,
        buffer,
      });
      onAddRagDoc(ragDoc, importedCad);
      setIngestInfo(
        `Fonte "${ragDoc.title}" indexada (${ragDoc.chunkCount} trechos RAG)${
          importedCad ? ' + Visualizador 3D aberto.' : '.'
        }`
      );
    } catch (err) {
      setIngestInfo(null);
      setIngestError(err instanceof Error ? err.message : 'Erro ao processar upload local.');
    } finally {
      setIngestBusy(false);
    }
  };

  const handleIngestUrl = async (e: React.FormEvent) => {
    e.preventDefault();
    const target = urlInput.trim();
    if (!target) return;
    setIngestError(null);
    setIngestInfo(null);
    setIngestBusy(true);
    try {
      const resp = await fetch('/api/ingest-source', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: target }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data.error || `Falha HTTP ${resp.status}`);
      }

      const buffer =
        typeof data.base64Content === 'string' && data.base64Content
          ? base64ToArrayBuffer(data.base64Content)
          : undefined;

      const sourceTitle = String(data.title || 'documento_externo');
      const sourceMime = String(data.mimeType || 'application/octet-stream');
      let preBuiltCad: ImportedCadModel | null = null;
      let extractedText =
        typeof data.extractedText === 'string' ? data.extractedText : undefined;

      if (buffer && isRasterImageFilename(sourceTitle, sourceMime)) {
        setIngestInfo('Convertendo imagem remota em projeto CAD 3D fidedigno...');
        const converted = await convertImageToCadModel({
          filename: sourceTitle,
          mimeType: sourceMime,
          blobOrBuffer: buffer,
        });
        preBuiltCad = converted.model;
        extractedText = converted.ragTextSummary;
      }

      const { ragDoc, importedCad } = await tryBuildCadAndRagDocAsync({
        title: sourceTitle,
        kind: data.isGoogleDrive ? 'gdrive' : 'url',
        originUrl: String(data.originUrl || target),
        mimeType: sourceMime,
        byteSize: Number(data.byteSize || 0),
        extractedText,
        buffer,
        preBuiltCad,
      });

      onAddRagDoc(ragDoc, importedCad);
      setUrlInput('');
      setIngestInfo(
        `${data.isGoogleDrive ? 'Google Drive' : 'URL'} "${ragDoc.title}" indexado (${
          ragDoc.chunkCount
        } trechos)${importedCad ? ' + Visualizador 3D aberto.' : '.'}`
      );
    } catch (err) {
      setIngestInfo(null);
      setIngestError(err instanceof Error ? err.message : 'Erro ao importar URL / Google Drive.');
    } finally {
      setIngestBusy(false);
    }
  };

  const buildCadContextSnapshot = () => ({
    activeSegment: runtimeContext.activeSegment,
    partProfile: runtimeContext.partProfile,
    components: runtimeContext.components.map((c) => ({
      id: c.id,
      name: c.name,
      family: c.family,
      subFamily: c.subFamily,
      maskColorHex: c.maskColorHex,
      material: runtimeContext.display.componentMaterials[c.id] ?? c.inferredMaterial,
      triangleCount: c.triangleCount,
    })),
    surface: {
      id: runtimeContext.surface.id,
      name: runtimeContext.surface.name,
      thicknessMm: runtimeContext.surface.thicknessMm,
    },
    designParams: runtimeContext.designParams,
    display: {
      mode: runtimeContext.display.mode,
      materialFinish: runtimeContext.display.materialFinish,
      isolationTarget: runtimeContext.display.isolationTarget,
      explodeFactor: runtimeContext.display.explodeFactor,
      stressComparisonView: runtimeContext.display.stressComparisonView,
    },
    feaResult: {
      materialName: runtimeContext.feaResult.materialName,
      yieldStrengthMpa: runtimeContext.feaResult.yieldStrengthMpa,
      loadNewtons: runtimeContext.feaResult.loadNewtons,
      supportMode: runtimeContext.feaResult.supportMode,
      loadPattern: runtimeContext.feaResult.loadPattern,
      maxStressMpa: runtimeContext.feaResult.maxStressMpa,
      meanStressMpa: runtimeContext.feaResult.meanStressMpa,
      maxDeflectionMm: runtimeContext.feaResult.maxDeflectionMm,
      safetyFactor: runtimeContext.feaResult.safetyFactor,
      totalMassKg: runtimeContext.feaResult.totalMassKg,
      status: runtimeContext.feaResult.status,
      complianceNote: runtimeContext.feaResult.complianceNote,
    },
    feaComparison: runtimeContext.feaComparison
      ? {
          strategySummary: runtimeContext.feaComparison.strategySummary,
          stressDeltaPct: runtimeContext.feaComparison.stressDeltaPct,
          deflectionDeltaPct: runtimeContext.feaComparison.deflectionDeltaPct,
          safetyFactorDeltaPct: runtimeContext.feaComparison.safetyFactorDeltaPct,
          massDeltaPct: runtimeContext.feaComparison.massDeltaPct,
          estimatedThresholdsPassedBefore: runtimeContext.feaComparison.estimatedThresholdsPassedBefore,
          estimatedThresholdsPassedAfter: runtimeContext.feaComparison.estimatedThresholdsPassedAfter,
        }
      : null,
    camSettings: runtimeContext.camSettings,
  });

  const handleSendAgentPrompt = async (customText?: string) => {
    const query = (customText ?? promptInput).trim();
    if (!query || agentBusy) return;

    setMobilePane('right');
    setAgentError(null);
    if (!customText) setPromptInput('');

    const userMsg: AgentChatMessage = {
      id: `msg-u-${Date.now()}`,
      role: 'user',
      text: query,
      timestamp: new Date().toLocaleTimeString('pt-BR'),
    };
    onAddChatMessage(userMsg);
    setAgentBusy(true);

    try {
      const topChunks = retrieveTopRagChunks(ragDocs, query, 6);
      const citations = topChunks.map((c) => ({
        docTitle: c.docTitle,
        chunkIndex: c.index,
        snippet: c.text.slice(0, 140),
      }));

      let payloadBody: Record<string, unknown> = {
        userMessage: query,
        ragChunks: topChunks.map((c) => ({
          docTitle: c.docTitle,
          index: c.index,
          text: c.text,
        })),
        cadContext: buildCadContextSnapshot(),
      };

      const executedToolCalls: AgentToolCallLog[] = [];
      let finalText = '';

      for (let round = 0; round < 3; round++) {
        const resp = await fetch('/api/rag-mcp-agent', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payloadBody),
        });
        const data = await resp.json();
        if (!resp.ok) {
          throw new Error(data.error || `Erro HTTP ${resp.status}`);
        }

        const fcs: { id?: string; name: string; args: Record<string, unknown> }[] = Array.isArray(
          data.functionCalls
        )
          ? data.functionCalls
          : [];

        if (fcs.length === 0) {
          finalText = String(data.text || '').trim();
          break;
        }

        const functionResponses: {
          id?: string;
          name: string;
          response: Record<string, unknown>;
        }[] = [];

        for (const fc of fcs) {
          const execLog = executeMcpToolCall(fc.name, fc.args || {}, runtimeContext);
          setLogs((prev) => [execLog, ...prev]);
          const parsedResult = extractToolPayloadFromLog(execLog);

          executedToolCalls.push({
            name: fc.name,
            args: fc.args || {},
            status: execLog.status,
            summary:
              execLog.status === 'ok'
                ? JSON.stringify(parsedResult).slice(0, 110)
                : String(parsedResult.error || 'Erro'),
          });

          functionResponses.push({
            id: fc.id,
            name: fc.name,
            response: parsedResult,
          });
        }

        payloadBody = {
          userMessage: query,
          ragChunks: topChunks.map((c) => ({
            docTitle: c.docTitle,
            index: c.index,
            text: c.text,
          })),
          cadContext: buildCadContextSnapshot(),
          previousModelContent: data.modelContent,
          functionResponses,
        };
        if (typeof data.text === 'string' && data.text.trim()) {
          finalText = data.text.trim();
        }
      }

      onAddChatMessage({
        id: `msg-a-${Date.now()}`,
        role: 'assistant',
        text:
          finalText ||
          (executedToolCalls.length > 0
            ? 'Ferramentas MCP executadas com sucesso sobre o modelo CAD ativo.'
            : 'Nenhuma resposta retornada.'),
        toolCalls: executedToolCalls.length > 0 ? executedToolCalls : undefined,
        citations: citations.length > 0 ? citations : undefined,
        timestamp: new Date().toLocaleTimeString('pt-BR'),
      });
    } catch (err) {
      setAgentError(
        err instanceof Error ? err.message : 'Falha na comunicação com o Agente RAG + MCP.'
      );
    } finally {
      setAgentBusy(false);
    }
  };

  const handleSelectTool = (tool: McpToolDefinition) => {
    setSelectedToolName(tool.name);
    setArgsText(JSON.stringify(tool.exampleArgs, null, 2));
    setMobilePane('right');
  };

  const handleRunTool = (overrideToolName?: string) => {
    const targetName = overrideToolName ?? selectedToolName;
    if (targetName === 'tools/list') {
      void refreshServerMcpTools(true);
      return;
    }
    let parsedArgs: Record<string, unknown> = {};
    if (!overrideToolName) {
      try {
        parsedArgs = argsText.trim() ? JSON.parse(argsText) : {};
      } catch (err) {
        const errLog: McpExecutionLog = {
          id: `mcp-${Date.now()}`,
          toolName: targetName,
          requestJson: argsText,
          responseJson: JSON.stringify(
            {
              jsonrpc: '2.0',
              error: {
                code: -32700,
                message: `JSON inválido nos argumentos: ${
                  err instanceof Error ? err.message : String(err)
                }`,
              },
            },
            null,
            2
          ),
          durationMs: 0,
          status: 'error',
          timestamp: new Date().toLocaleTimeString('pt-BR'),
        };
        setLogs((prev) => [errLog, ...prev]);
        return;
      }
    }

    if (serverMcpTools.some((tool) => tool.name === targetName)) {
      void runServerMcpTool(targetName, parsedArgs);
      return;
    }
    const log = executeMcpToolCall(targetName, parsedArgs, runtimeContext);
    setLogs((prev) => [log, ...prev]);
  };

  const handleCopyConfig = async () => {
    try {
      await navigator.clipboard.writeText(MCP_CLIENT_CONFIG);
      setCopiedConfig(true);
      setTimeout(() => setCopiedConfig(false), 1800);
    } catch {
      // Clipboard blocked in sandbox
    }
  };

  const activeFamilyConfigText = (() => {
    if (selectedAgentFamily === 'openclaw' && clawBundle) return clawBundle.openclawJson;
    if (selectedAgentFamily === 'nanoclaw' && clawBundle) return clawBundle.nanoclawYaml;
    if (selectedAgentFamily === 'picoclaw' && clawBundle) return clawBundle.picoclawJson;
    if (hermesBundle) return hermesBundle.configYaml;
    return '';
  })();

  const handleCopyHermesYaml = async () => {
    if (!activeFamilyConfigText) return;
    try {
      const cmd = hermesBundle?.llamaServerCmd ?? clawBundle?.llamaServerCmd ?? '';
      await navigator.clipboard.writeText(
        `${activeFamilyConfigText}\n# Subir Qwen 0.5B:\n# ${cmd}\n`
      );
      setHermesCopiedKind('yaml');
      setTimeout(() => setHermesCopiedKind(null), 1800);
    } catch {
      // Clipboard blocked in sandbox
    }
  };

  const handleCopyHermesBridge = async () => {
    const py = hermesBundle?.mcpBridgePy ?? clawBundle?.mcpBridgePy;
    const md = hermesBundle?.skillMarkdown ?? clawBundle?.clawSkillMarkdown;
    if (!py || !md) return;
    try {
      await navigator.clipboard.writeText(
        `# === ~/.hermes/mcp/parametrix_mcp_stdio.py ===\n${py}\n# === SKILL.md ===\n${md}`
      );
      setHermesCopiedKind('bridge');
      setTimeout(() => setHermesCopiedKind(null), 1800);
    } catch {
      // Clipboard blocked in sandbox
    }
  };

  const handleTestHermesSearch = async () => {
    setHermesSearchBusy(true);
    try {
      const resp = await fetch('/api/hermes/search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: runtimeContext.partProfile?.partName || 'engrenagem M2 Z24',
          includeWeb: false,
          maxResults: 4,
          cadSummary: {
            partName: runtimeContext.partProfile?.partName || 'Modelo Parametrix',
            activeSegment: runtimeContext.activeSegment,
            machineType: runtimeContext.camSettings.machineType,
            estimatedMinutes: runtimeContext.toolpath.estimatedMinutes,
            cuttingLengthMm: runtimeContext.toolpath.cuttingLengthMm,
            safetyFactor: runtimeContext.feaResult.safetyFactor,
          },
        }),
      });
      if (resp.ok) {
        const data = (await resp.json()) as {
          compactSummaryText: string;
          approxTokens: number;
          vucCertificate?: FormalVucCertificate;
        };
        if (data.vucCertificate) {
          void verifyFormalVucAndNotify(data.vucCertificate);
        }
        setHermesSearchPreview({
          compactSummaryText: data.compactSummaryText,
          approxTokens: data.approxTokens,
          vucId: data.vucCertificate?.vuc_id ?? 'N/A',
        });
      }
    } finally {
      setHermesSearchBusy(false);
    }
  };

  const { feaResult, feaComparison, partProfile, activeSegment } = runtimeContext;

  return (
    <div className="w-full h-full flex flex-col bg-[#0b0e14] overflow-hidden">
      {/* Top Sub-navigation Bar + Segment Selector */}
      <div className="px-3 sm:px-5 py-2 border-b border-white/10 bg-[#111620] flex items-center justify-between gap-2 overflow-x-auto scrollbar-none shrink-0">
        <div className="flex items-center gap-1.5 sm:gap-2 flex-nowrap shrink-0">
          <button
            type="button"
            onClick={() => setSubView('agent')}
            aria-label="Agente RAG + MCP"
            title="Agente RAG + MCP"
            className={`min-h-[40px] sm:min-h-0 flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 text-xs font-semibold rounded-xl transition-colors cursor-pointer shrink-0 ${
              subView === 'agent'
                ? 'bg-sky-500 text-slate-950'
                : 'bg-[#0c1017] border border-white/10 text-slate-300 hover:text-white'
            }`}
          >
            <span aria-hidden="true">🤖</span>
            <Bot className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Agente RAG + MCP</span>
          </button>
          <button
            type="button"
            onClick={() => setSubView('rpc')}
            aria-label={`Console JSON-RPC (${allTools.length} ferramentas)`}
            title={`JSON-RPC (${allTools.length})`}
            className={`min-h-[40px] sm:min-h-0 flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 text-xs font-semibold rounded-xl transition-colors cursor-pointer shrink-0 ${
              subView === 'rpc'
                ? 'bg-amber-500 text-slate-950'
                : 'bg-[#0c1017] border border-white/10 text-slate-300 hover:text-white'
            }`}
          >
            <span aria-hidden="true">⚡</span>
            <Terminal className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">JSON-RPC ({allTools.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setSubView('connectors')}
            aria-label="20 Conectores Ecossistema e App Mobile"
            title="Conectores Ecossistema (20) · Monetização · App"
            className={`min-h-[40px] sm:min-h-0 flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 text-xs font-semibold rounded-xl transition-colors cursor-pointer shrink-0 ${
              subView === 'connectors'
                ? 'bg-emerald-500 text-slate-950'
                : 'bg-[#0c1017] border border-emerald-500/35 text-emerald-200 hover:text-white'
            }`}
          >
            <span aria-hidden="true">🧩</span>
            <Smartphone className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Conectores (20) &amp; App</span>
          </button>

          {/* Segment Selector for Segment-Specific MCP Tools & Standards */}
          <select
            aria-label="Segmento de aplicação para MCP Tools"
            value={activeSegment}
            onChange={(e) => runtimeContext.onSetSegment(e.target.value as ApplicationSegment)}
            className="min-h-[40px] sm:min-h-0 px-2 py-1.5 text-xs bg-[#0c1017] border border-emerald-500/35 text-emerald-200 rounded-xl focus:outline-none focus:border-emerald-400 shrink-0"
          >
            {SEGMENT_CATALOG.map((seg) => (
              <option key={seg.id} value={seg.id}>
                {seg.shortLabel}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={onOpenViewport}
            aria-label="Abrir Editor 3D"
            title="Editor 3D"
            className="min-h-[40px] sm:min-h-0 flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 text-xs font-medium bg-sky-500/15 border border-sky-400/40 text-sky-200 hover:bg-sky-500/25 rounded-xl cursor-pointer shrink-0"
          >
            <span aria-hidden="true">🧊</span>
            <Box className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Editor 3D</span>
          </button>
        </div>

        {subView !== 'connectors' && (
          <div className="hidden md:flex flex-wrap items-center gap-3 text-[11px] font-mono-tabular text-slate-300 shrink-0">
            <span className="truncate max-w-[200px] text-sky-300">
              {partProfile.manufacturer}
            </span>
            <span>
              Peça: <strong className="text-amber-300">{runtimeContext.display.isolationTarget}</strong>
            </span>
            <span>
              σ: <strong className="text-rose-300">{feaResult.maxStressMpa} MPa</strong>
            </span>
            <span>
              SF:{' '}
              <strong
                className={
                  feaResult.status === 'seguro'
                    ? 'text-emerald-400'
                    : feaResult.status === 'alerta'
                      ? 'text-amber-400'
                      : 'text-rose-400'
                }
              >
                {feaResult.safetyFactor}
              </strong>
            </span>
            <span>
              RAG: <strong className="text-sky-300">{ragDocs.length}</strong>
            </span>
          </div>
        )}
      </div>

      {/* Mobile Sub-Pane Switcher (< md only) */}
      {subView !== 'connectors' && (
        <div className="flex md:hidden border-b border-white/10 bg-[#0e131c] px-3 py-1.5 gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setMobilePane('right')}
            className={`flex-1 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
              mobilePane === 'right'
                ? 'bg-sky-500/20 border border-sky-400/50 text-sky-200'
                : 'text-slate-400'
            }`}
          >
            {subView === 'agent' ? 'Chat Agente + FEA' : 'Execução JSON-RPC'}
          </button>
          <button
            type="button"
            onClick={() => setMobilePane('left')}
            className={`flex-1 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
              mobilePane === 'left'
                ? 'bg-sky-500/20 border border-sky-400/50 text-sky-200'
                : 'text-slate-400'
            }`}
          >
            {subView === 'agent' ? `Upload / RAG (${ragDocs.length})` : 'Catálogo MCP'}
          </button>
        </div>
      )}

      {subView === 'connectors' ? (() => {
        const unifiedBundle = buildUnifiedConnectorsBundle({
          baseUrl: connectorOrigin,
          packageId: androidPackageId,
          sha256Fingerprint: androidSha256,
        });
        const activeConnector = unifiedBundle.connectors[connectorTarget];
        const filteredEcoConnectors = ECOSYSTEM_20_CONNECTORS.filter(
          (item) => ecosystemFilter === 'all' || item.category === ecosystemFilter
        );
        const activeEco =
          ECOSYSTEM_20_CONNECTORS.find((item) => item.id === selectedEcoId) ??
          ECOSYSTEM_20_CONNECTORS[0];
        const liveEcoPayload = buildEcosystemConnectorPayload(activeEco.id, {
          baseUrl: unifiedBundle.baseUrl,
          partName: liveQuoteSummary?.partName ?? partProfile.partName,
          modelCode: liveQuoteSummary?.modelCode ?? partProfile.modelCode,
          segment: activeSegment,
          machineType: runtimeContext.camSettings.machineType,
          batchQty: liveQuoteSummary?.batchQty ?? 1,
          unitPriceBrl: liveQuoteSummary?.unitPriceBrl ?? 0,
          batchTotalBrl: liveQuoteSummary?.batchTotalBrl ?? 0,
          freightBrl: liveQuoteSummary?.freightBrl ?? 0,
          cargoMassKg: liveQuoteSummary?.cargoMassKg ?? feaResult.totalMassKg,
          safetyFactor: feaResult.safetyFactor,
          commercialDisclosureBlocked: liveQuoteSummary?.commercialDisclosureBlocked ?? false,
        });
        const liveEcoPayloadJson = JSON.stringify(liveEcoPayload, null, 2);

        const copyValue = async (key: string, value: string) => {
          try {
            await navigator.clipboard.writeText(value);
            setConnectorCopiedKey(key);
            setTimeout(() => setConnectorCopiedKey(null), 1800);
          } catch {
            // Clipboard permission fallback
          }
        };

        const downloadJsonArtifact = (filename: string, contents: string) => {
          const blob = new Blob([contents], { type: 'application/json;charset=utf-8' });
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = filename;
          a.click();
          URL.revokeObjectURL(url);
        };

        const executeEcosystemConnector = async () => {
          setEcoExecBusy(true);
          try {
            const resp = await fetch('/api/connectors/execute', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                connectorId: activeEco.id,
                webhookUrl: ecoWebhookUrl.trim() || undefined,
                context: {
                  baseUrl: unifiedBundle.baseUrl,
                  partName: liveQuoteSummary?.partName ?? partProfile.partName,
                  modelCode: liveQuoteSummary?.modelCode ?? partProfile.modelCode,
                  segment: activeSegment,
                  machineType: runtimeContext.camSettings.machineType,
                  batchQty: liveQuoteSummary?.batchQty ?? 1,
                  unitPriceBrl: liveQuoteSummary?.unitPriceBrl ?? 0,
                  batchTotalBrl: liveQuoteSummary?.batchTotalBrl ?? 0,
                  freightBrl: liveQuoteSummary?.freightBrl ?? 0,
                  cargoMassKg: liveQuoteSummary?.cargoMassKg ?? feaResult.totalMassKg,
                  safetyFactor: feaResult.safetyFactor,
                  commercialDisclosureBlocked: liveQuoteSummary?.commercialDisclosureBlocked ?? false,
                },
              }),
            });
            const data = (await resp.json()) as {
              ok?: boolean;
              vucCertificate?: FormalVucCertificate;
              webhookDelivery?: Record<string, unknown>;
              payload?: Record<string, unknown>;
              error?: string;
            };
            if (data.vucCertificate) {
              void verifyFormalVucAndNotify(data.vucCertificate, {
                domain: `CONNECTOR_${activeEco.id.toUpperCase()}`,
              });
              setEcoDispatchedIds((prev) => ({
                ...prev,
                [activeEco.id]: data.vucCertificate?.vuc_id ?? 'PASS',
              }));
            }
            setEcoLastResponse(JSON.stringify(data, null, 2));
          } catch (err) {
            setEcoLastResponse(
              JSON.stringify(
                { error: err instanceof Error ? err.message : String(err) },
                null,
                2
              )
            );
          } finally {
            setEcoExecBusy(false);
          }
        };

        const runConnectorHealthProbe = async () => {
          setConnectorProbeBusy(true);
          try {
            const params = new URLSearchParams({
              baseUrl: unifiedBundle.baseUrl,
              packageId: unifiedBundle.mobileApp.packageId,
            });
            if (androidSha256.trim()) params.set('sha256', androidSha256.trim());
            const [bundleResp, healthResp, catalogResp] = await Promise.all([
              fetch(`/api/connectors/bundle?${params.toString()}`),
              fetch('/health'),
              fetch('/api/connectors/catalog'),
            ]);
            const healthJson = healthResp.ok ? await healthResp.json() : { status: `HTTP ${healthResp.status}` };
            const bundleJson = bundleResp.ok ? await bundleResp.json() : { status: `HTTP ${bundleResp.status}` };
            const catalogJson = catalogResp.ok ? await catalogResp.json() : { total: 0 };
            setConnectorProbeResult(
              JSON.stringify(
                {
                  health: healthJson,
                  bundleSchema: bundleJson.schema,
                  ecosystemConnectors: catalogJson.total,
                  profile: bundleJson.recursiveMobile?.profile,
                  keystoreStatus: bundleJson.mobileApp?.keystoreStatus,
                  aiClients: Object.keys(bundleJson.connectors ?? {}),
                },
                null,
                2
              )
            );
          } catch (err) {
            setConnectorProbeResult(`Erro de rede: ${err instanceof Error ? err.message : String(err)}`);
          } finally {
            setConnectorProbeBusy(false);
          }
        };

        const ActiveEcoIcon = ECOSYSTEM_ICON_MAP[activeEco.iconKey] ?? Zap;

        return (
          <div className="flex-1 overflow-y-auto p-3 sm:p-5 space-y-4">
            {/* Zero-Text Emoji + Icon Hub (20 Real CAD/CAE/CAM + Monetization Connectors) */}
            <div className="bg-[#111620] border border-white/10 rounded-2xl p-3 sm:p-4 space-y-3">
              {/* Top Icon+Emoji Filter & Action Bar (0-Text Controls) */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5" role="group" aria-label="Filtrar 20 conectores por categoria">
                  {(
                    [
                      { id: 'all', emoji: '✨', icon: Sparkles, label: 'Todos os 20 conectores' },
                      { id: 'monetize', emoji: '💰', icon: CreditCard, label: 'Monetização e pagamentos CAD/CAM' },
                      { id: 'logistics', emoji: '📦', icon: Truck, label: 'Logística e entrega de peças' },
                      { id: 'legal', emoji: '⚖️', icon: ShieldCheck, label: 'Contratos, assinatura e prova VUC' },
                      { id: 'engineering', emoji: '⚙️', icon: Plug, label: 'APIs CAD/CAE/CAM, SQL e WhatsApp' },
                    ] as const
                  ).map((cat) => {
                    const CatIcon = cat.icon;
                    const active = ecosystemFilter === cat.id;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setEcosystemFilter(cat.id)}
                        aria-label={cat.label}
                        title={cat.label}
                        className={`min-h-[44px] min-w-[44px] px-2.5 rounded-xl border inline-flex items-center justify-center gap-1 cursor-pointer transition-colors ${
                          active
                            ? 'bg-emerald-500/20 border-emerald-400 text-emerald-100'
                            : 'bg-[#080a0f] border-white/10 text-slate-300 hover:border-white/25'
                        }`}
                      >
                        <span className="text-base leading-none" aria-hidden="true">{cat.emoji}</span>
                        <CatIcon className="w-3.5 h-3.5 opacity-80" aria-hidden="true" />
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center gap-1.5">
                  <PWAInstallButton compact />
                  {onOpenErpMonetization && (
                    <button
                      type="button"
                      onClick={onOpenErpMonetization}
                      aria-label="Abrir painel completo de monetização ERP/CRM"
                      title="Abrir painel ERP, orçamento e cobrança"
                      className="min-h-[44px] min-w-[44px] px-2.5 rounded-xl bg-amber-500/15 border border-amber-400/45 text-amber-200 hover:bg-amber-500/25 inline-flex items-center justify-center gap-1 cursor-pointer"
                    >
                      <span className="text-base leading-none" aria-hidden="true">🪙</span>
                      <Banknote className="w-4 h-4" aria-hidden="true" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => void runConnectorHealthProbe()}
                    disabled={connectorProbeBusy}
                    aria-label="Validar endpoints reais dos conectores e servidor"
                    title="Validar /health, /api/connectors/catalog e /api/connectors/bundle"
                    className="min-h-[44px] min-w-[44px] px-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 inline-flex items-center justify-center gap-1 cursor-pointer disabled:opacity-50"
                  >
                    {connectorProbeBusy ? (
                      <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                    ) : (
                      <>
                        <span className="text-base leading-none" aria-hidden="true">✅</span>
                        <Play className="w-3.5 h-3.5" aria-hidden="true" />
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* 20 Ecosystem Connector Tiles — Strictly 0 Visible Text (Emoji + Icon Only) */}
              <div
                className="grid grid-cols-4 sm:grid-cols-5 lg:grid-cols-10 gap-2"
                role="grid"
                aria-label="Grade de 20 conectores visuais com ícones e emojis"
              >
                {filteredEcoConnectors.map((conn) => {
                  const TileIcon = ECOSYSTEM_ICON_MAP[conn.iconKey] ?? Zap;
                  const isSelected = activeEco.id === conn.id;
                  const isExecuted = Boolean(ecoDispatchedIds[conn.id]);
                  return (
                    <button
                      key={conn.id}
                      type="button"
                      onClick={() => setSelectedEcoId(conn.id)}
                      aria-label={`${conn.name} · ${conn.category} · ${conn.transport}`}
                      title={`${conn.name} (${conn.transport})`}
                      className={`relative min-h-[60px] rounded-2xl border flex items-center justify-center transition-transform active:scale-95 cursor-pointer ${
                        isSelected
                          ? 'bg-sky-500/20 border-sky-400 shadow-sm'
                          : isExecuted
                            ? 'bg-emerald-500/10 border-emerald-400/50'
                            : 'bg-[#080a0f] border-white/10 hover:border-white/25'
                      }`}
                    >
                      <span className="text-2xl leading-none select-none" aria-hidden="true">
                        {conn.emoji}
                      </span>
                      <TileIcon
                        className={`w-3 h-3 absolute bottom-1.5 right-1.5 ${
                          isSelected ? 'text-sky-300' : 'text-slate-400'
                        }`}
                        aria-hidden="true"
                      />
                      {conn.monetizes && (
                        <span
                          className="text-[10px] leading-none absolute top-1.5 left-1.5"
                          aria-hidden="true"
                        >
                          💵
                        </span>
                      )}
                      {isExecuted && (
                        <Check
                          className="w-3 h-3 text-emerald-400 absolute top-1.5 right-1.5"
                          aria-hidden="true"
                        />
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Action Sheet for Tapped Connector */}
              <div className="p-3 bg-[#080a0f] border border-white/10 rounded-xl space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-xl leading-none" aria-hidden="true">{activeEco.emoji}</span>
                    <ActiveEcoIcon className="w-4 h-4 text-sky-400 shrink-0" aria-hidden="true" />
                    <span className="text-xs font-semibold text-slate-100 truncate">
                      {activeEco.name}
                    </span>
                    <span className="text-[11px] font-mono-tabular text-slate-400 truncate">
                      · {activeEco.transport}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={ecoExecBusy}
                      onClick={() => void executeEcosystemConnector()}
                      aria-label={`Executar conector ${activeEco.name} com prova VUC`}
                      title={`Disparar ${activeEco.name} via /api/connectors/execute + VUC Ed25519`}
                      className="min-h-[42px] px-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 inline-flex items-center justify-center gap-1.5 text-xs font-semibold cursor-pointer disabled:opacity-50"
                    >
                      {ecoExecBusy ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <>
                          <span aria-hidden="true">⚡</span>
                          <Zap className="w-3.5 h-3.5" aria-hidden="true" />
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => void copyValue(`eco-${activeEco.id}`, liveEcoPayloadJson)}
                      aria-label={`Copiar payload JSON de ${activeEco.name}`}
                      title="Copiar payload CAD/CAM/Monetização"
                      className="min-h-[42px] min-w-[42px] px-2.5 rounded-xl bg-[#111620] border border-white/15 hover:border-sky-400 text-slate-200 inline-flex items-center justify-center cursor-pointer"
                    >
                      {connectorCopiedKey === `eco-${activeEco.id}` ? (
                        <Check className="w-4 h-4 text-emerald-400" />
                      ) : (
                        <Copy className="w-4 h-4" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => downloadJsonArtifact(`${activeEco.id}-parametrix.json`, liveEcoPayloadJson)}
                      aria-label={`Baixar configuração JSON de ${activeEco.name}`}
                      title={`Baixar ${activeEco.id}-parametrix.json`}
                      className="min-h-[42px] min-w-[42px] px-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 inline-flex items-center justify-center cursor-pointer"
                    >
                      <Download className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="url"
                    aria-label="URL de Webhook HTTPS opcional para despacho real"
                    value={ecoWebhookUrl}
                    onChange={(e) => setEcoWebhookUrl(e.target.value)}
                    placeholder={`Webhook HTTPS ${activeEco.name} (opcional)`}
                    className="flex-1 min-h-[40px] px-3 py-1.5 text-xs font-mono-tabular bg-[#111620] border border-white/12 rounded-lg text-slate-100 focus:outline-none focus:border-sky-400"
                  />
                  <div className="flex items-center gap-2 px-3 py-1.5 bg-[#111620] border border-white/10 rounded-lg text-[11px] font-mono-tabular text-emerald-300 shrink-0">
                    <span aria-hidden="true">💰</span>
                    <span>
                      {liveQuoteSummary?.commercialDisclosureBlocked
                        ? 'FROSTBITE_NDA'
                        : `R$ ${(liveQuoteSummary?.batchTotalBrl ?? 0).toFixed(2)}`}
                    </span>
                  </div>
                </div>

                <pre className="p-2.5 bg-[#05070B] border border-white/10 rounded-lg font-mono-tabular text-[11px] text-slate-200 max-h-40 overflow-auto">
                  {ecoLastResponse ?? liveEcoPayloadJson}
                </pre>
              </div>
            </div>

            {connectorProbeResult && (
              <pre className="p-3 bg-[#080a0f] border border-emerald-500/30 rounded-xl font-mono-tabular text-[11px] text-emerald-300 overflow-x-auto">
                {connectorProbeResult}
              </pre>
            )}

            {/* 4 Zero-Text Emoji+Icon AI & Mobile Targets (Claude, Manus, GPT, App Android) */}
            <div className="grid grid-cols-4 gap-2" role="tablist" aria-label="Clientes MCP e App Android">
              {(
                [
                  { id: 'claude', emoji: '🤖', icon: Bot, label: 'Claude App/Web/Desktop MCP' },
                  { id: 'manus', emoji: '🦾', icon: Sparkles, label: 'Manus Streamable MCP' },
                  { id: 'gpt', emoji: '🧠', icon: Plug, label: 'ChatGPT OpenAPI Actions + MCP' },
                  { id: 'app', emoji: '📱', icon: Smartphone, label: 'App Mobile PWA / TWA .aab' },
                ] as const
              ).map((opt) => {
                const OptIcon = opt.icon;
                const active = connectorTarget === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    aria-label={opt.label}
                    title={opt.label}
                    onClick={() => setConnectorTarget(opt.id)}
                    className={`min-h-[56px] rounded-2xl border flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                      active
                        ? 'bg-sky-500/20 border-sky-400 text-slate-100'
                        : 'bg-[#111620] border-white/10 text-slate-300 hover:border-white/25'
                    }`}
                  >
                    <span className="text-xl leading-none" aria-hidden="true">{opt.emoji}</span>
                    <OptIcon className="w-4 h-4 opacity-80" aria-hidden="true" />
                  </button>
                );
              })}
            </div>

            {/* Active AI / TWA Bundle Inspector + Mobile Params */}
            <div className="bg-[#111620] border border-white/10 rounded-2xl p-3 sm:p-4 space-y-3">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                <input
                  id="connector-base-url"
                  aria-label="URL Base Pública Cloud Run ou Domínio"
                  type="url"
                  value={connectorOrigin}
                  onChange={(e) => setConnectorOrigin(e.target.value)}
                  placeholder="https://..."
                  className="w-full min-h-[42px] px-3 py-1.5 text-xs font-mono-tabular bg-[#080a0f] border border-white/15 rounded-lg text-slate-100 focus:outline-none focus:border-sky-400"
                />
                <input
                  id="android-pkg-id"
                  aria-label="Android Package ID para Play Store"
                  type="text"
                  value={androidPackageId}
                  onChange={(e) => setAndroidPackageId(e.target.value)}
                  placeholder="br.com.parametrix.studio"
                  className="w-full min-h-[42px] px-3 py-1.5 text-xs font-mono-tabular bg-[#080a0f] border border-white/15 rounded-lg text-slate-100 focus:outline-none focus:border-sky-400"
                />
                <input
                  id="android-sha256"
                  aria-label="SHA-256 Keystore Release"
                  type="text"
                  value={androidSha256}
                  onChange={(e) => setAndroidSha256(e.target.value)}
                  placeholder="SHA-256 Keystore (.aab)"
                  className="w-full min-h-[42px] px-3 py-1.5 text-xs font-mono-tabular bg-[#080a0f] border border-white/15 rounded-lg text-slate-100 focus:outline-none focus:border-sky-400"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-semibold text-sky-300 truncate">
                  {activeConnector.title}
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => void copyValue('endpoint', activeConnector.endpointUrl)}
                    aria-label="Copiar URL do conector"
                    title="Copiar URL MCP/OpenAPI"
                    className="min-h-[40px] min-w-[40px] px-2.5 rounded-lg bg-[#0c1017] border border-white/15 hover:border-sky-400 text-slate-200 inline-flex items-center justify-center cursor-pointer"
                  >
                    {connectorCopiedKey === 'endpoint' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Link2 className="w-3.5 h-3.5" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => void copyValue('json', activeConnector.configJson)}
                    aria-label="Copiar JSON de configuração"
                    title="Copiar JSON"
                    className="min-h-[40px] min-w-[40px] px-2.5 rounded-lg bg-[#0c1017] border border-white/15 hover:border-emerald-400 text-slate-200 inline-flex items-center justify-center cursor-pointer"
                  >
                    {connectorCopiedKey === 'json' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => downloadJsonArtifact(activeConnector.configFilename, activeConnector.configJson)}
                    aria-label={`Baixar ${activeConnector.configFilename}`}
                    title={`Baixar ${activeConnector.configFilename}`}
                    className="min-h-[40px] min-w-[40px] px-2.5 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 inline-flex items-center justify-center cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <pre className="p-3 bg-[#080a0f] border border-white/10 rounded-lg font-mono-tabular text-[11px] text-slate-200 max-h-56 overflow-auto">
                {activeConnector.configJson}
              </pre>
            </div>
          </div>
        );
      })() : subView === 'agent' ? (
        <div className="flex-1 min-h-0 flex flex-col md:flex-row overflow-hidden">
          {/* Left: RAG Sources Ingestion (Upload, URL & Google Drive Link) */}
          <aside
            className={`${
              mobilePane === 'left' ? 'flex' : 'hidden md:flex'
            } w-full md:w-[350px] lg:w-[370px] h-full border-r border-white/10 bg-[#111620] flex-col shrink-0 overflow-hidden`}
          >
            <div className="px-4 py-3 border-b border-white/10 space-y-1">
              <h2 className="font-display text-sm font-semibold text-slate-100">
                Base RAG (Upload, URL & Google Drive)
              </h2>
              <p className="text-[11px] text-slate-400">
                Envie arquivos CAD (.STEP/.STP, .IPT, .SVG, .STL, .OBJ, .DXF, .3DM, .IFC) ou imagens (.PNG, .JPG, .WEBP) para abrir no Editor 3D e indexar no agente.
              </p>
            </div>

            <div className="p-4 border-b border-white/8 space-y-3">
              <input
                ref={fileInputRef}
                type="file"
                accept=".stl,.obj,.dxf,.3dm,.step,.stp,.ifc,.ipt,.svg,.png,.jpg,.jpeg,.webp,.txt,.md,.json,.csv"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void handleLocalUpload(f);
                  e.target.value = '';
                }}
                className="hidden"
              />
              <button
                type="button"
                disabled={ingestBusy}
                onClick={() => fileInputRef.current?.click()}
                className="w-full flex items-center justify-center gap-2 px-3 py-2.5 text-xs font-medium bg-[#0c1017] border border-dashed border-sky-400/45 hover:border-sky-400 text-slate-100 rounded-xl transition-colors cursor-pointer disabled:opacity-50"
              >
                <FileUp className="w-4 h-4 text-sky-400" />
                Upload Local (.STP, .IPT, .SVG, .PNG, .JPG, .WEBP, .STL...)
              </button>

              <form onSubmit={(e) => void handleIngestUrl(e)} className="space-y-2">
                <label className="block text-[11px] text-slate-400">
                  Link Google Drive Público ou URL HTTP/HTTPS
                </label>
                <div className="flex gap-1.5">
                  <input
                    type="url"
                    value={urlInput}
                    onChange={(e) => setUrlInput(e.target.value)}
                    placeholder="https://drive.google.com/file/d/... ou URL"
                    className="flex-1 min-w-0 px-2.5 py-1.5 text-xs bg-[#0c1017] border border-white/12 rounded-lg text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-sky-400"
                  />
                  <button
                    type="submit"
                    disabled={ingestBusy || !urlInput.trim()}
                    className="px-3 py-1.5 text-xs font-semibold bg-sky-500 text-slate-950 rounded-lg hover:bg-sky-400 disabled:opacity-50 shrink-0 cursor-pointer"
                  >
                    {ingestBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : 'Ingerir'}
                  </button>
                </div>
              </form>

              {ingestError && (
                <div className="p-2.5 bg-rose-500/10 border border-rose-500/30 rounded-lg text-[11px] text-rose-300">
                  {ingestError}
                </div>
              )}
              {ingestInfo && (
                <div className="p-2.5 bg-emerald-500/10 border border-emerald-500/30 rounded-lg text-[11px] text-emerald-300 space-y-1.5">
                  <div>{ingestInfo}</div>
                  <button
                    type="button"
                    onClick={onOpenViewport}
                    className="px-2.5 py-1 text-[11px] font-semibold bg-emerald-500 text-slate-950 rounded-md cursor-pointer"
                  >
                    Ir para Editor 3D
                  </button>
                </div>
              )}
            </div>

            <div className="flex-1 overflow-y-auto p-3 space-y-2">
              <div className="text-[11px] font-medium text-slate-400 px-1">
                Documentos Indexados ({ragDocs.length})
              </div>

              {ragDocs.length === 0 ? (
                <div className="p-4 bg-[#0c1017] border border-white/8 rounded-xl text-[11px] text-slate-400 leading-relaxed">
                  Nenhuma fonte externa carregada. O agente já lê o modelo, fabricante, certificações e componentes ativos.
                </div>
              ) : (
                ragDocs.map((doc) => (
                  <div
                    key={doc.id}
                    className="p-3 bg-[#0c1017] border border-white/10 rounded-xl space-y-1.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-1.5 min-w-0">
                        {doc.kind === 'gdrive' ? (
                          <HardDrive className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                        ) : doc.kind === 'url' ? (
                          <Globe className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                        ) : (
                          <Link2 className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                        )}
                        <span className="text-xs font-semibold text-slate-100 truncate">
                          {doc.title}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => onRemoveRagDoc(doc.id)}
                        title="Remover fonte RAG"
                        className="text-slate-500 hover:text-rose-400 shrink-0 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <div className="flex items-center gap-2 text-[10px] font-mono-tabular text-slate-400">
                      <span className="text-sky-300">{doc.kind.toUpperCase()}</span>
                      <span>·</span>
                      <span>{doc.formatTag}</span>
                      <span>·</span>
                      <span>{doc.chunkCount} chunks</span>
                    </div>
                    <p className="text-[11px] text-slate-400 line-clamp-2">{doc.summary}</p>
                  </div>
                ))
              )}
            </div>
          </aside>

          {/* Right: Gemini RAG + MCP Chat & Engineering Context */}
          <div
            className={`${
              mobilePane === 'right' ? 'flex' : 'hidden md:flex'
            } flex-1 min-w-0 h-full flex-col overflow-hidden`}
          >
            {/* Active Part Context + Declared Standards Reference */}
            <div className="px-4 py-2 border-b border-white/8 bg-[#0e131c] flex flex-wrap items-center justify-between gap-2 text-[11px] shrink-0">
              <div className="flex items-center gap-2 min-w-0">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <span className="font-semibold text-slate-100 truncate">{partProfile.partName}</span>
                <span className="text-slate-500 hidden sm:inline">·</span>
                <span className="text-slate-400 hidden sm:inline truncate">
                  Referência declarada: {partProfile.certifications[0]}
                </span>
              </div>
              <span className="text-[10px] font-mono-tabular text-slate-400">
                {runtimeContext.components.length} componentes classificados
              </span>
            </div>

            {/* Before vs After Comparison Strip */}
            {feaComparison && (
              <div className="px-4 py-3 border-b border-sky-500/25 bg-[#0f1622] shrink-0">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                  <span className="flex items-center gap-1.5 text-xs font-semibold text-sky-300">
                    <Activity className="w-3.5 h-3.5" />
                    Comparação Estrutural Estimada (não FEM): Antes vs Depois
                  </span>
                  <span className="text-[11px] text-slate-300">{feaComparison.strategySummary}</span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] font-mono-tabular">
                  <div className="p-2 bg-[#0c1017] border border-white/8 rounded-lg">
                    <div className="text-slate-400">Tensão estimada máx.</div>
                    <div className="text-slate-100 mt-0.5">
                      {feaComparison.before.maxStressMpa} → {feaComparison.after.maxStressMpa} MPa
                    </div>
                  </div>
                  <div className="p-2 bg-[#0c1017] border border-white/8 rounded-lg">
                    <div className="text-slate-400">Deflexão Máx</div>
                    <div className="text-slate-100 mt-0.5">
                      {feaComparison.before.maxDeflectionMm} → {feaComparison.after.maxDeflectionMm} mm
                    </div>
                  </div>
                  <div className="p-2 bg-[#0c1017] border border-white/8 rounded-lg">
                    <div className="text-slate-400">Fator de Segurança</div>
                    <div className="text-emerald-300 mt-0.5">
                      {feaComparison.before.safetyFactor} → {feaComparison.after.safetyFactor}
                    </div>
                  </div>
                  <div className="p-2 bg-[#0c1017] border border-white/8 rounded-lg">
                    <div className="text-slate-400">Limites estimados</div>
                    <div
                      className={`mt-0.5 ${
                        feaComparison.estimatedThresholdsPassedAfter ? 'text-emerald-400' : 'text-amber-300'
                      }`}
                    >
                      {feaComparison.estimatedThresholdsPassedAfter ? 'Atende aos limites' : 'Fora dos limites'}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Chat Messages */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
              {chatMessages.length === 0 ? (
                <div className="max-w-2xl mx-auto my-4 p-5 bg-[#111620] border border-white/10 rounded-xl space-y-4">
                  <div className="flex items-center gap-2">
                    <Bot className="w-5 h-5 text-sky-400" />
                    <h3 className="font-display text-base font-semibold text-slate-100">
                      Agente Autônomo CAD/CAE + RAG + MCP
                    </h3>
                  </div>
                  <p className="text-xs text-slate-400 leading-relaxed">
                    O agente conhece o fabricante, modelo, normas de certificação e subcomponentes da peça ativa.
                    Peça para explodir o conjunto, ativar Object Mask, alterar materiais por componente, isolar peças,
                    exportar STL/DXF/3DM ou gerar nova geometria com mapa de calor Antes vs Depois.
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                    {QUICK_PROMPTS.map((q) => (
                      <button
                        key={q}
                        type="button"
                        onClick={() => void handleSendAgentPrompt(q)}
                        className="text-left p-2.5 text-xs bg-[#0c1017] border border-white/10 hover:border-sky-400/50 text-slate-200 rounded-lg transition-colors cursor-pointer"
                      >
                        {q}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                chatMessages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                  >
                    <div
                      className={`max-w-3xl rounded-xl px-4 py-3 text-xs space-y-2.5 ${
                        msg.role === 'user'
                          ? 'bg-sky-500/18 border border-sky-400/40 text-slate-100'
                          : 'bg-[#111620] border border-white/10 text-slate-200'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-4 text-[10px] text-slate-400">
                        <span className="font-semibold uppercase">
                          {msg.role === 'user' ? 'Engenheiro' : 'Agente RAG + MCP'}
                        </span>
                        <span className="font-mono-tabular">{msg.timestamp}</span>
                      </div>

                      <div className="whitespace-pre-wrap leading-relaxed">{msg.text}</div>

                      {msg.toolCalls && msg.toolCalls.length > 0 && (
                        <div className="pt-2 border-t border-white/8 space-y-1.5">
                          <div className="text-[10px] font-medium text-amber-300 flex items-center gap-1">
                            <Wrench className="w-3 h-3" />
                            Ferramentas MCP Executadas
                          </div>
                          {msg.toolCalls.map((tc, i) => (
                            <div
                              key={`${tc.name}-${i}`}
                              className="p-2 bg-[#080a0f] border border-white/8 rounded-lg font-mono-tabular text-[11px]"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-sky-300 font-semibold">{tc.name}</span>
                                <span
                                  className={
                                    tc.status === 'ok' ? 'text-emerald-400' : 'text-rose-400'
                                  }
                                >
                                  {tc.status.toUpperCase()}
                                </span>
                              </div>
                              <div className="text-slate-400 truncate mt-0.5">{tc.summary}</div>
                            </div>
                          ))}
                        </div>
                      )}

                      {msg.citations && msg.citations.length > 0 && (
                        <div className="pt-2 border-t border-white/8 space-y-1">
                          <div className="text-[10px] font-medium text-emerald-300">
                            Fontes RAG Consultadas
                          </div>
                          {msg.citations.map((cit, i) => (
                            <div
                              key={`${cit.docTitle}-${i}`}
                              className="text-[11px] text-slate-400 truncate"
                            >
                              <strong className="text-slate-200">{cit.docTitle}</strong> (#
                              {cit.chunkIndex}): {cit.snippet}…
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                ))
              )}

              {agentError && (
                <div className="p-3 bg-rose-500/10 border border-rose-500/30 rounded-lg text-xs text-rose-300">
                  {agentError}
                </div>
              )}
            </div>

            {/* Prompt Input Bar */}
            <div className="p-3 sm:p-4 border-t border-white/10 bg-[#111620] space-y-2 shrink-0">
              {chatMessages.length > 0 && (
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                  {QUICK_PROMPTS.map((q) => (
                    <button
                      key={q}
                      type="button"
                      disabled={agentBusy}
                      onClick={() => void handleSendAgentPrompt(q)}
                      className="px-2.5 py-1 text-[11px] bg-[#0c1017] border border-white/10 hover:border-sky-400/50 text-slate-300 rounded-md whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {q}
                    </button>
                  ))}
                </div>
              )}

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void handleSendAgentPrompt();
                }}
                className="flex gap-2"
              >
                <input
                  type="text"
                  value={promptInput}
                  onChange={(e) => setPromptInput(e.target.value)}
                  disabled={agentBusy}
                  placeholder="Comande o agente (explodir, rotacionar, isolar peça, FEA Antes/Depois)..."
                  className="flex-1 min-w-0 px-3 py-2.5 text-xs bg-[#0c1017] border border-white/12 rounded-xl text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-sky-400"
                />
                <button
                  type="submit"
                  disabled={agentBusy || !promptInput.trim()}
                  className="flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-semibold bg-sky-500 text-slate-950 rounded-xl hover:bg-sky-400 disabled:opacity-50 shrink-0 cursor-pointer"
                >
                  {agentBusy ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Send className="w-3.5 h-3.5" />
                  )}
                  <span className="hidden sm:inline">{agentBusy ? 'Processando' : 'Enviar'}</span>
                </button>
              </form>
            </div>
          </div>
        </div>
      ) : (
        /* JSON-RPC 2.0 Console View (Segment-Filterable MCP Tools) */
        <div className="flex-1 min-h-0 flex flex-col md:flex-row overflow-hidden">
          <aside
            className={`${
              mobilePane === 'left' ? 'flex' : 'hidden md:flex'
            } w-full md:w-[360px] h-full border-r border-white/10 bg-[#111620] flex-col shrink-0 overflow-hidden`}
          >
            <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Terminal className="w-4 h-4 text-amber-400" />
                <h2 className="font-display text-sm font-semibold text-slate-100">
                  MCP Tools ({filteredTools.length})
                </h2>
                <span className={`text-[10px] rounded-md px-2 py-1 border ${serverMcpStatus === 'online' ? 'text-emerald-300 border-emerald-500/30' : serverMcpStatus === 'offline' ? 'text-rose-300 border-rose-500/30' : 'text-amber-300 border-amber-500/30'}`} title={serverMcpError || 'Catálogo HTTP MCP'}>
                  {serverMcpStatus === 'online' ? 'HTTP online' : serverMcpStatus === 'offline' ? 'HTTP offline' : 'HTTP…'}
                </span>
              </div>

              <button
                type="button"
                onClick={() => handleRunTool('tools/list')}
                className="px-2.5 py-1 text-[11px] font-mono-tabular bg-[#0c1017] border border-white/12 hover:border-sky-400/50 text-sky-300 rounded-md cursor-pointer"
              >
                tools/list
              </button>
            </div>

            <div className="px-3 py-2 border-b border-white/8 flex items-center gap-1 overflow-x-auto">
              {(
                [
                  'Todas',
                  'Segmento Ativo',
                  'Geometria',
                  'FEA / Otimização',
                  'CAM',
                  'Plugins',
                  'Sessão',
                  'Servidor HTTP',
                  'CD1 Geoespacial',
                ] as const
              ).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategoryFilter(cat)}
                  className={`px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    categoryFilter === cat
                      ? 'bg-sky-500 text-slate-950'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            <div className="flex-1 overflow-y-auto p-3 space-y-2">
              {filteredTools.map((tool) => {
                const active = tool.name === selectedToolName;
                const appliesToSeg =
                  !tool.segments || tool.segments.includes(activeSegment);
                return (
                  <button
                    key={tool.name}
                    type="button"
                    onClick={() => handleSelectTool(tool)}
                    className={`w-full text-left p-3 rounded-xl border transition-colors cursor-pointer ${
                      active
                        ? 'border-amber-400/70 bg-amber-500/10'
                        : 'border-white/8 bg-[#0c1017] hover:border-white/16'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono-tabular text-xs font-semibold text-slate-100 truncate">
                        {tool.name}
                      </span>
                      <span
                        className={`text-[10px] shrink-0 ${
                          appliesToSeg ? 'text-emerald-400' : 'text-slate-500'
                        }`}
                      >
                        {appliesToSeg ? 'Aplicável' : tool.category}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-400 mt-1.5 leading-relaxed">
                      {tool.description}
                    </p>
                  </button>
                );
              })}
            </div>
          </aside>

          <div
            className={`${
              mobilePane === 'right' ? 'flex' : 'hidden md:flex'
            } flex-1 h-full flex-col overflow-hidden`}
          >
            <div className="px-4 sm:px-6 py-3.5 border-b border-white/10 bg-[#111620] flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-mono-tabular text-sm font-semibold text-amber-300">
                  {selectedTool.name}
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">{selectedTool.description}</p>
              </div>

              <button
                type="button"
                onClick={() => handleRunTool()}
                className="flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-emerald-500 text-slate-950 rounded-lg hover:bg-emerald-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Play className="w-3.5 h-3.5" />
                Executar Tool (JSON-RPC)
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="block text-xs font-medium text-slate-300">
                    Argumentos JSON (`params.arguments`)
                  </label>
                  <textarea
                    aria-label="Argumentos JSON da ferramenta MCP"
                    value={argsText}
                    onChange={(e) => setArgsText(e.target.value)}
                    spellCheck={false}
                    rows={9}
                    className="w-full p-3.5 bg-[#080a0f] border border-white/10 rounded-xl font-mono-tabular text-xs text-slate-200 outline-none focus:border-sky-400 resize-none"
                  />
                </div>

                <div className="space-y-2">
                  <div className="text-xs font-medium text-slate-300">
                    Schema de Entrada (`inputSchema`)
                  </div>
                  <pre className="p-3.5 bg-[#080a0f] border border-white/10 rounded-xl font-mono-tabular text-[11px] text-sky-300 h-[196px] overflow-auto">
                    {JSON.stringify(selectedTool.inputSchema, null, 2)}
                  </pre>
                </div>
              </div>

              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="font-display text-sm font-semibold text-slate-100">
                    Respostas JSON-RPC 2.0
                  </h4>
                  {logs.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setLogs([])}
                      className="text-xs text-slate-400 hover:text-slate-200 cursor-pointer"
                    >
                      Limpar Histórico
                    </button>
                  )}
                </div>

                {logs.length === 0 ? (
                  <div className="p-5 bg-[#111620] border border-white/8 rounded-xl text-xs text-slate-400">
                    Clique em <strong className="text-slate-200">Executar Tool (JSON-RPC)</strong> para
                    invocar a ferramenta diretamente sobre o modelo, componentes ou FEA ativos.
                  </div>
                ) : (
                  <div className="space-y-3">
                    {logs.map((entry) => (
                      <div
                        key={entry.id}
                        className="p-4 bg-[#111620] border border-white/10 rounded-xl space-y-2"
                      >
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-mono-tabular font-semibold text-slate-100">
                            {entry.toolName}
                          </span>
                          <span
                            className={`font-mono-tabular text-[11px] ${
                              entry.status === 'ok' ? 'text-emerald-400' : 'text-rose-400'
                            }`}
                          >
                            {entry.status.toUpperCase()} · {entry.durationMs} ms · {entry.timestamp}
                          </span>
                        </div>
                        <pre className="p-3 bg-[#080a0f] border border-white/8 rounded-lg font-mono-tabular text-[11px] text-slate-300 max-h-64 overflow-auto">
                          {entry.responseJson}
                        </pre>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="p-5 bg-[#111620] border border-white/10 rounded-xl space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h4 className="font-display text-sm font-semibold text-slate-100">
                      Onboarding de Agentes Externos &amp; Tradutor .IPT / .STEP para LLM
                    </h4>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Endpoints reais sem placeholder: <code className="text-sky-300">/llms.txt</code>,{' '}
                      <code className="text-sky-300">/api/agent/onboarding</code>,{' '}
                      <code className="text-emerald-300">POST /api/cad/llm-briefing</code> (salva LLMs de
                      binários .IPT/.STEP sem explodir tokens) e{' '}
                      <code className="text-amber-300">POST /api/mcp</code> (JSON-RPC 2.0) +{' '}
                      <code className="text-sky-300">window.__PARAMETRIX_MCP__</code>.
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <a
                      href="/llms.txt"
                      target="_blank"
                      rel="noreferrer"
                      className="px-2.5 py-1.5 text-xs font-medium bg-[#0c1017] border border-sky-400/30 hover:border-sky-400 text-sky-300 rounded-lg"
                    >
                      Abrir /llms.txt
                    </a>
                    <a
                      href="/api/agent/onboarding"
                      target="_blank"
                      rel="noreferrer"
                      className="px-2.5 py-1.5 text-xs font-medium bg-[#0c1017] border border-emerald-400/30 hover:border-emerald-400 text-emerald-300 rounded-lg"
                    >
                      JSON Onboarding
                    </a>
                    <button
                      type="button"
                      onClick={handleCopyConfig}
                      className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#0c1017] border border-white/12 hover:border-sky-400/50 text-slate-200 rounded-lg cursor-pointer"
                    >
                      {copiedConfig ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-400" />
                          Copiado
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          Copiar Manifesto
                        </>
                      )}
                    </button>
                  </div>
                </div>
                <pre className="p-3.5 bg-[#080a0f] border border-white/8 rounded-lg font-mono-tabular text-[11px] text-slate-300 overflow-x-auto">
                  {MCP_CLIENT_CONFIG}
                </pre>
              </div>

              <div className="p-5 bg-[#111620] border border-emerald-500/25 rounded-xl space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h4 className="font-display text-sm font-semibold text-emerald-300">
                      Hermes + Família Claw Baixa Renda (OpenClaw / NanoClaw / PicoClaw) + Qwen 0.5B + VUC
                    </h4>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Setup Termux/Debian Proot: <code className="text-emerald-300">npm run hermes:setup</code>{' '}
                      ou <code className="text-sky-300">npm run claw:setup</code> para gravar{' '}
                      <code className="text-slate-200">~/.openclaw/openclaw.json</code>,{' '}
                      <code className="text-slate-200">~/.nanoclaw/config.yaml</code>,{' '}
                      <code className="text-slate-200">~/.picoclaw/config.json</code> e bridge STDIO &lt;600 tokens.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`px-2 py-1 text-[11px] font-mono-tabular rounded border ${
                        hermesStatus && hermesStatus.browserRelayConnectedCount > 0
                          ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-300'
                          : 'bg-[#0c1017] border-white/10 text-slate-300'
                      }`}
                    >
                      Relay /ws:{' '}
                      {hermesStatus ? `${hermesStatus.browserRelayConnectedCount} aba(s)` : '...'}
                    </span>
                    <button
                      type="button"
                      onClick={handleCopyHermesYaml}
                      disabled={!activeFamilyConfigText}
                      className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium bg-[#0c1017] border border-white/12 hover:border-emerald-400/50 text-slate-200 rounded-lg cursor-pointer disabled:opacity-50"
                    >
                      {hermesCopiedKind === 'yaml' ? (
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      Copiar Config ({selectedAgentFamily})
                    </button>
                    <button
                      type="button"
                      onClick={handleCopyHermesBridge}
                      disabled={!hermesBundle && !clawBundle}
                      className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium bg-[#0c1017] border border-white/12 hover:border-sky-400/50 text-slate-200 rounded-lg cursor-pointer disabled:opacity-50"
                    >
                      {hermesCopiedKind === 'bridge' ? (
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      Copiar STDIO + SKILL
                    </button>
                    <button
                      type="button"
                      onClick={handleTestHermesSearch}
                      disabled={hermesSearchBusy}
                      className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold bg-emerald-500 hover:bg-emerald-400 text-slate-950 rounded-lg cursor-pointer disabled:opacity-50"
                    >
                      {hermesSearchBusy ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Play className="w-3.5 h-3.5" />
                      )}
                      Testar Search + VUC
                    </button>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {(
                    [
                      { id: 'hermes', label: 'Hermes Git (YAML)' },
                      { id: 'openclaw', label: 'OpenClaw (JSON5/Zod)' },
                      { id: 'nanoclaw', label: 'NanoClaw (Sandbox YAML)' },
                      { id: 'picoclaw', label: 'PicoClaw (Go ~10MB JSON)' },
                    ] as const
                  ).map((tab) => {
                    const installedHere = clawStatus?.configsDetected?.[tab.id];
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setSelectedAgentFamily(tab.id)}
                        className={`px-2.5 py-1 text-[11px] font-medium rounded-md border transition-colors cursor-pointer ${
                          selectedAgentFamily === tab.id
                            ? 'bg-emerald-500/20 border-emerald-400/60 text-emerald-200'
                            : 'bg-[#080a0f] border-white/10 text-slate-300 hover:border-white/25'
                        }`}
                      >
                        {tab.label}
                        {installedHere ? ' ✓' : ''}
                      </button>
                    );
                  })}
                </div>

                {activeFamilyConfigText && (
                  <pre className="p-3 bg-[#080a0f] border border-white/8 rounded-lg font-mono-tabular text-[11px] text-slate-300 max-h-44 overflow-auto">
                    {activeFamilyConfigText}
                  </pre>
                )}

                {hermesStatus && (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] font-mono-tabular">
                    <div className="p-2 bg-[#080a0f] border border-white/8 rounded">
                      <span className="text-slate-400 block">Modelo Qwen</span>
                      <span className="text-slate-100">
                        {hermesStatus.localQwenStatus?.installed ? 'Instalado' : 'Pendente'} (
                        {hermesStatus.localQwenStatus?.modelId ?? 'qwen2.5-0.5b'})
                      </span>
                    </div>
                    <div className="p-2 bg-[#080a0f] border border-white/8 rounded">
                      <span className="text-slate-400 block">Porta llama-server</span>
                      <span className="text-slate-100">
                        127.0.0.1:{hermesStatus.llamaPort}{' '}
                        {hermesStatus.llamaServerOnline ? '(ON)' : '(OFF)'}
                      </span>
                    </div>
                    <div className="p-2 bg-[#080a0f] border border-white/8 rounded">
                      <span className="text-slate-400 block">Contexto / Gate</span>
                      <span className="text-slate-100">
                        {hermesBundle?.contextLength ?? 32768} tok
                      </span>
                    </div>
                    <div className="p-2 bg-[#080a0f] border border-white/8 rounded">
                      <span className="text-slate-400 block">Clientes WS</span>
                      <span className="text-slate-100">{hermesStatus.wsConnectedClients}</span>
                    </div>
                  </div>
                )}

                {hermesSearchPreview && (
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-[11px] font-mono-tabular text-emerald-300">
                      <span>VUC: {hermesSearchPreview.vucId}</span>
                      <span>~{hermesSearchPreview.approxTokens} tokens</span>
                    </div>
                    <pre className="p-3 bg-[#080a0f] border border-white/8 rounded-lg font-mono-tabular text-[11px] text-slate-300 max-h-40 overflow-auto whitespace-pre-wrap">
                      {hermesSearchPreview.compactSummaryText}
                    </pre>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
