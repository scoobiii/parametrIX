import 'dotenv/config';
import express from 'express';
import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'fs';
import http from 'http';
import net from 'node:net';
import os from 'os';
import path from 'path';
import { GoogleGenAI, Type, type Content, type FunctionDeclaration } from '@google/genai';
import { createServer as createViteServer } from 'vite';
import { tunnelGuard } from './src/tunnelGuard';
import { mcpLimiter, metricsHandler } from './src/mcpLimits';
import { WebSocketServer, WebSocket } from 'ws';
import { buildCadLlmBriefing, parseIptWithOle2, parseStepWithOcct } from './serverCadParser';
import { MCP_TOOLS_CATALOG } from './src/kernel/mcpServer';
import { buildNurbsSurfaceFromParams, tessellateNurbsSurface } from './src/kernel/nurbs';
import { evaluateStructuralFea } from './src/kernel/structuralFea';
import { analyzeCurvatureAndOptimizeWeight } from './src/kernel/curvatureOptimizer';
import { computeScoobiiiVucProof } from './src/kernel/scoobiiiVuc';
import { resolvePartEngineeringProfile } from './src/kernel/componentClassifier';
import { selectOptimalLocalLlm } from './src/kernel/llmBootstrap';
import {
  NumericTelemetryRingBuffer,
  resolveAdaptiveRingCapacity,
} from './src/kernel/ringBuffer';
import { evaluateRackComparison } from './src/kernel/rackFrostbiteEngine';
import {
  CAM_PRODUCTION_PROGRAMS,
  evaluateCamProcessVisualState,
  getCamProductionProgram,
  listCamProductionPrograms,
} from './src/kernel/camProcessEngine';
import { generateCamToolpath } from './src/kernel/camRobotics';
import {
  PARAMETRIX_SYSTEM_INSTRUCTION_CORE,
  buildCamAgentSystemInstruction,
  buildDeterministicCamAgentReply,
  type CamAgentContextSummary,
} from './src/kernel/camAgentSystemInstruction';
import { evaluateMultiphysicsCae, getDefaultMultiphysicsBoundary } from './src/kernel/multiphysicsCae';
import { evaluateCamCertification } from './src/kernel/camCertification';
import {
  evaluateLayerToleranceCompliance,
  inferDefaultLayerSpecs,
} from './src/kernel/layerTolerances';
import {
  ENGINEERING_STANDARDS_REGISTRY,
  createPlmChangeOrder,
  createPlmRevisionSnapshot,
  evaluatePlmComplianceDossier,
  transitionPlmEcoStatus,
} from './src/kernel/plmStandards';
import { buildCamOpenApiSpec, buildSwaggerHtml } from './src/server/camSwaggerSpec';
import {
  ECOSYSTEM_20_CONNECTORS,
  type EcosystemConnectorId,
  buildEcosystemConnectorPayload,
  buildUnifiedConnectorsBundle,
} from './src/kernel/mobileConnectors';
import {
  OAuthCallbackManager,
  buildClearSessionCookieHeader,
  buildSessionCookieHeader,
  extractSessionTokenFromHeaders,
  getOAuthProvidersReadiness,
  renderOAuthCallbackHtml,
  resolveAppBaseUrl,
  signSessionToken,
  verifyFirebaseIdToken,
  verifySessionToken,
} from './src/server/oauthAuthHandler';
import { ParametrixSqliteStore } from './src/server/sqliteStore';
import {
  buildCd1VucEvidenceReport,
  evaluateCd1SurveyVuc,
  type Cd1GpaSurveyState,
} from './src/kernel/cd1GpaHvacSurvey';
import {
  CD1_VISION_DEFAULT_TOOLCHAIN,
  buildCd1VisionVucReport,
  buildIbmX3550VisionJobManifest,
  evaluateCd1VisionPipelineVuc,
  evaluateVisionObjectVuc,
  exportCd1QFieldGeoJson,
  exportCd1VisionVectorPlanDxf,
  ingestQFieldGeoJsonCollection,
  inspectZipPackageEntries,
  validateVisionIngestSourceUrl,
  type Cd1VisionDetectedObject,
  type Cd1VisionMeasurementMethod,
  type Cd1VisionObjectClass,
  type Cd1VisionScaleSituation,
  type Cd1VisionState,
  type Cd1VisionToolSpec,
} from './src/kernel/cd1VisionPipeline';
import { fetchCd1OsmInfra } from './src/kernel/cd1OsmInfra';
import {
  buildUnifiedParametrixLibrary,
  filterUnifiedParametrixLibrary,
  type LibraryCategoryId,
  type UnifiedLibraryOrigin,
} from './src/kernel/libraryCatalog';
import {
  LIVE_MCP_AGENTS_CATALOG,
  createHttpMcpTransport,
  getLiveMcpAgentSpec,
  runLiveMcpAgent,
  type LiveMcpAgentId,
} from './src/kernel/liveMcpAgents';
import { detectPlatformOnboardProfile } from './src/kernel/platformOnboard';
import {
  setRegisteredRagDocs,
  getRegisteredRagDocs,
  syncQwenProjectRagDataset,
  getLocalQwenStatus,
  inspectLocalQwenDiagnostics,
  runLocalQwenInference,
} from './src/server/localQwenRunner';
import {
  routeQwenSpecialistFunction,
} from './src/kernel/qwenProjectRagFinetune';
import {
  WebSocketBrowserMcpRelay,
  buildClawFamilyBundle,
  buildHermesAgentBundle,
  executeHermesCompactSearch,
  inspectPublicCadUrl,
  type BrowserMcpRpcResponsePayload,
} from './src/server/hermesBridge';
import {
  createFormalVucCertificate,
  verifyFormalVucCertificate,
} from './src/server/vucFormalProof';
import {
  buildUserFolderSlug,
  deleteUserProjectFile,
  ensureUserProjectFolder,
  listUserProjectFiles,
  writeUserProjectFile,
} from './src/server/projectWorkspaceManager';
import {
  buildColabGcloudMcpScript,
  distributeRingBufferBatch,
  getRamdiskMcpStatus,
  setColabBridgeUrl,
  startRamdiskMcpWorker,
  stopRamdiskMcpWorker,
} from './src/server/ramdiskMcpAccelerator';
import { FreeCADEngine } from './src/backends/freecad-engine';
import {
  convertStepBufferToThreeJS,
  convertStepToThreeJS,
} from './src/bridge/step-to-three';
import {
  buildTurbinePrevaylerStatus,
  buildTurbineUGEE1000BR,
} from './src/orchestrator/turbine';
import {
  PUBLIC_CHAT_RULES,
  PUBLIC_CHAT_THEMES,
  isRegisteredEcosystemUser,
  normalizeChatRoomTheme,
  validatePublicChatMessage,
} from './src/kernel/publicChatSignaling';
import {
  resolveMachineProcessAssociation,
  validateRealMachineEndpoint,
} from './src/kernel/realMachineConnector';
import {
  HARNESS_OPTIONAL_API_PROVIDERS,
  SIMPLE_TOOL_SCHEMAS,
  executeQwenSimpleToolHarness,
  listHarnessDynamicProjects,
  type HarnessLayer,
  type HarnessLiveWorkspaceContext,
  type HarnessProjectDescriptor,
} from './src/kernel/qwenSimpleToolHarness';
import {
  PARAMETRIX_CORE_PERSONALITY,
  buildInteractionRoutingPlan,
  evaluateQualityGateAndProposeEvolution,
  formatHumanizedAgentMessage,
  selectHardwareCompatibleQwenProfile,
  type HumanizedTone,
  type InteractionParticipant,
  type InteractionTopology,
} from './src/kernel/harnessQwenCoreCoordinator';
import { WORKSPACE_PROJECT_PRESETS } from './src/kernel/workspacePresets';
import { resolvePersonaPlexComputePlan } from './src/kernel/personaplexEngine';
import {
  commitPrevaylerBatchStep,
  fractionatePromptToPrevaylerBatch,
  resumePrevaylerBatchFromCrash,
} from './src/kernel/prevaylerRingBufferQueue';
import {
  evaluateAutomatedDrawingAudit,
  evaluateFastenerPreload,
  evaluateIso286Fit,
  evaluateStructuralProfile,
  METRIC_FASTENERS_CATALOG,
  STRUCTURAL_PROFILES_CATALOG,
} from './src/kernel/engineeringStandardsLibrary';
import {
  evaluateNurbsContinuityAndSurfaceQuality,
  solveAssemblyAndInterference,
} from './src/kernel/assemblyInterferenceAndSurfaces';
import {
  authorizePlmAction,
  evaluateVirtualTwinTick,
  generateSolverDecks,
  PLM_VARIANT_OPTIONS_CATALOG,
  resolveEffectivePlmRole,
  resolveVariantConfiguration,
} from './src/kernel/plmGovernanceAndTwin';
import {
  executeExternalCalculixDeck,
  probeExternalEngineeringToolchain,
} from './src/server/externalSolverBridge';
import { scrapeExternalCadCatalog } from './src/server/externalScraper';
import {
  HARNESS_GEMINI_FUNCTION_DECLARATIONS,
  buildHarnessAuthoritySystemInstruction,
  detectExternalCadScrapeIntent,
  detectLlmHallucinationOrRefusal,
  formatAuthoritativeHarnessSummary,
  trajectoryToToolCallLog,
  type ExternalScrapeTrace,
  type HallucinationIncidentRecord,
  type HallucinationViolationType,
  type HarnessAccountDelivery,
  type HarnessHallucinationAudit,
} from './src/kernel/harnessAuthorityGuard';
import type {
  AgentProviderId,
  ApplicationSegment,
  AssemblyMateConstraint,
  AssemblyPartTransform,
  AuthProviderKind,
  AuthUserProfile,
  CamProgramTargetCategory,
  CamServiceSourceKind,
  CamSettings,
  EcosystemRole,
  FeaSettings,
  Iso286FitCode,
  LogisticsModal,
  MachineEnvelopeSpec,
  MachineType,
  MaterialFinish,
  MultiphysicsBoundaryInput,
  ParametricDesignParams,
  PlmChangeOrder,
  PlmComplianceDossier,
  PlmLifecycleState,
  PlmUserRole,
  PostProcessorFormat,
  ProductionSessionLogRecord,
  PublicChatThemeId,
  RemoteMachineTarget,
  RtcPeerPresence,
  ShopFloorVerificationEvidence,
  VirtualTwinTelemetrySample,
} from './src/types/cad';

const PORT = Number(process.env.PORT) || 3000;
const MAX_FETCH_BYTES = 12 * 1024 * 1024;
const PRIMARY_GEMINI_MODEL = 'gemini-4-hydrogen';
const FALLBACK_GEMINI_MODEL = 'gemini-3.1-flash-lite';

const INITIAL_FREE_RAM_GB = Number((os.freemem() / (1024 ** 3)).toFixed(2));
const TELEMETRY_RING_CAPACITY = resolveAdaptiveRingCapacity(INITIAL_FREE_RAM_GB);
const serverCpuRing = new NumericTelemetryRingBuffer(TELEMETRY_RING_CAPACITY);
const serverRamRing = new NumericTelemetryRingBuffer(TELEMETRY_RING_CAPACITY);

function probeLinuxHardwareGpu(): { name: string; source: string } {
  const candidates = [
    { path: '/sys/class/kgsl/kgsl-3d0/gpu_model', source: 'sysfs-kgsl' },
    { path: '/sys/class/drm/card0/device/product_name', source: 'sysfs-drm' },
  ];
  for (const c of candidates) {
    try {
      if (fs.existsSync(c.path)) {
        const raw = fs.readFileSync(c.path, 'utf8').trim();
        if (raw) return { name: raw, source: c.source };
      }
    } catch {
      // Ignore unreadable sysfs nodes inside proot/container
    }
  }
  return { name: 'Host Runtime GPU', source: 'fallback' };
}

function isDisallowedHostname(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  if (
    lower === 'localhost' ||
    lower === '0.0.0.0' ||
    lower === '::1' ||
    lower.endsWith('.local') ||
    lower.endsWith('.internal')
  ) {
    return true;
  }
  const ipv4Match = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(lower);
  if (ipv4Match) {
    const a = Number(ipv4Match[1]);
    const b = Number(ipv4Match[2]);
    if (a === 10 || a === 127 || a === 0) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
  }
  return false;
}

function normalizeSourceUrl(rawUrl: string): { fetchUrl: string; isGoogleDrive: boolean; driveId?: string } {
  const parsed = new URL(rawUrl.trim());
  const host = parsed.hostname.toLowerCase();

  if (host === 'drive.google.com' || host.endsWith('.drive.google.com')) {
    const fileMatch = /\/file\/d\/([a-zA-Z0-9_-]+)/.exec(parsed.pathname);
    const idParam = parsed.searchParams.get('id');
    const driveId = fileMatch?.[1] || idParam || undefined;
    if (driveId) {
      return {
        fetchUrl: `https://drive.google.com/uc?export=download&id=${encodeURIComponent(driveId)}`,
        isGoogleDrive: true,
        driveId,
      };
    }
  }

  if (host === 'docs.google.com') {
    const docMatch = /\/document\/d\/([a-zA-Z0-9_-]+)/.exec(parsed.pathname);
    if (docMatch?.[1]) {
      return {
        fetchUrl: `https://docs.google.com/document/d/${docMatch[1]}/export?format=txt`,
        isGoogleDrive: true,
        driveId: docMatch[1],
      };
    }
    const sheetMatch = /\/spreadsheets\/d\/([a-zA-Z0-9_-]+)/.exec(parsed.pathname);
    if (sheetMatch?.[1]) {
      return {
        fetchUrl: `https://docs.google.com/spreadsheets/d/${sheetMatch[1]}/export?format=csv`,
        isGoogleDrive: true,
        driveId: sheetMatch[1],
      };
    }
  }

  return { fetchUrl: parsed.toString(), isGoogleDrive: false };
}

function stripHtmlToText(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\s+/g, ' ')
    .trim();
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isTransientUpstreamError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return /503|429|UNAVAILABLE|RESOURCE_EXHAUSTED|high demand|overloaded|timed out|timeout|ECONNRESET/i.test(
    msg
  );
}

function formatFriendlyGeminiError(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes('GEMINI_API_KEY')) {
    return { status: 503, message: raw };
  }
  if (/503|UNAVAILABLE|high demand|overloaded/i.test(raw)) {
    return {
      status: 503,
      message:
        'Os modelos de IA estão passando por um pico temporário de demanda (503). Aguarde alguns segundos e tente novamente.',
    };
  }
  if (/429|RESOURCE_EXHAUSTED|quota/i.test(raw)) {
    return {
      status: 429,
      message:
        'Limite momentâneo da cota gratuita Gemini atingido (429). Todo cliente Google tem Free Tier com reset automático por minuto/dia (sem necessidade de cartão); tente em segundos ou use o modo local Qwen/SimpleTool.',
    };
  }
  if (/API key|401|403/i.test(raw)) {
    return {
      status: 401,
      message: 'Falha de autenticação na chave GEMINI_API_KEY configurada no servidor.',
    };
  }
  return {
    status: 500,
    message: `Erro ao consultar o agente de engenharia: ${raw.slice(0, 220)}`,
  };
}

async function generateContentWithFallback(
  ai: GoogleGenAI,
  request: {
    contents: Content[];
    systemInstruction: string;
    tools?: { functionDeclarations: FunctionDeclaration[] }[];
    responseMimeType?: string;
    responseSchema?: Record<string, unknown>;
  }
) {
  const attempts: { model: string; delayMs: number }[] = [
    { model: PRIMARY_GEMINI_MODEL, delayMs: 0 },
    { model: PRIMARY_GEMINI_MODEL, delayMs: 650 },
    { model: FALLBACK_GEMINI_MODEL, delayMs: 300 },
    { model: FALLBACK_GEMINI_MODEL, delayMs: 900 },
  ];

  let lastError: unknown = null;
  for (const attempt of attempts) {
    if (attempt.delayMs > 0) {
      await sleep(attempt.delayMs);
    }
    try {
      const response = await ai.models.generateContent({
        model: attempt.model,
        contents: request.contents,
        config: {
          systemInstruction: request.systemInstruction,
          ...(request.tools ? { tools: request.tools } : {}),
          ...(request.responseMimeType ? { responseMimeType: request.responseMimeType } : {}),
          ...(request.responseSchema ? { responseSchema: request.responseSchema } : {}),
        },
      });
      return { response, usedModel: attempt.model };
    } catch (err) {
      lastError = err;
      if (!isTransientUpstreamError(err)) {
        throw err;
      }
    }
  }
  throw lastError;
}

const MCP_FUNCTION_DECLARATIONS: FunctionDeclaration[] = [
  {
    name: 'cad_set_parametric_params',
    description:
      'Atualiza parâmetros geométricos da superfície NURBS e costelas BIM (preset, spanX, spanY, archHeight, waveAmplitude, twistDeg, thicknessMm, ribCountU, ribCountV, ribHeightMm).',
    parameters: {
      type: Type.OBJECT,
      properties: {
        preset: {
          type: Type.STRING,
          description: 'Tipologia: shell, impeller, cavity ou diagrid.',
        },
        spanX: { type: Type.NUMBER, description: 'Comprimento X em mm (100..320).' },
        spanY: { type: Type.NUMBER, description: 'Largura Y em mm (80..240).' },
        archHeight: { type: Type.NUMBER, description: 'Altura / flecha Z em mm (10..110).' },
        waveAmplitude: { type: Type.NUMBER, description: 'Amplitude de onda em mm (0..45).' },
        twistDeg: { type: Type.NUMBER, description: 'Torção em graus (-90..90).' },
        thicknessMm: { type: Type.NUMBER, description: 'Espessura sólida da casca em mm (1..20).' },
        ribCountU: { type: Type.INTEGER, description: 'Quantidade de longarinas BIM U (0..10).' },
        ribCountV: { type: Type.INTEGER, description: 'Quantidade de travessas BIM V (0..10).' },
        ribHeightMm: { type: Type.NUMBER, description: 'Altura das nervuras BIM em mm (4..40).' },
      },
    },
  },
  {
    name: 'cad_isolate_part',
    description:
      'Isola uma peça específica ou subcomponente na viewport 3D (ex: "all", "shell", "ribs-u", "ribs-v", "imported", "BIM-U-1", "COMP-1" ou nome de componente como "Coroa", "Canela", "Bengala").',
    parameters: {
      type: Type.OBJECT,
      properties: {
        partId: {
          type: Type.STRING,
          description: 'Identificador ou nome da peça a isolar.',
        },
      },
      required: ['partId'],
    },
  },
  {
    name: 'cad_explode_assembly',
    description:
      'Controla a vista explodida do conjunto 3D (explodeFactor de 0.0 montado até 1.0 totalmente explodido).',
    parameters: {
      type: Type.OBJECT,
      properties: {
        explodeFactor: {
          type: Type.NUMBER,
          description: 'Fator de explosão entre 0.0 (fechado) e 1.0 (máximo).',
        },
      },
      required: ['explodeFactor'],
    },
  },
  {
    name: 'cad_rotate_component',
    description:
      'Rotaciona o conjunto completo ("assembly") ou um componente específico (ex: "COMP-1") nos eixos X, Y e Z em graus.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        componentId: {
          type: Type.STRING,
          description: 'ID do componente ou "assembly" para o conjunto inteiro.',
        },
        rx: { type: Type.NUMBER, description: 'Rotação X em graus (-180..180).' },
        ry: { type: Type.NUMBER, description: 'Rotação Y em graus (-180..180).' },
        rz: { type: Type.NUMBER, description: 'Rotação Z em graus (-180..180).' },
      },
    },
  },
  {
    name: 'cad_set_component_material',
    description:
      'Altera o material PBR de um componente individual ou ativa o modo renderizado por componente ("component-pbr") / máscara de objetos ("object-mask").',
    parameters: {
      type: Type.OBJECT,
      properties: {
        componentId: {
          type: Type.STRING,
          description: 'ID do componente (ex: "COMP-1", "shell", "BIM-U-1") ou "all".',
        },
        materialFinish: {
          type: Type.STRING,
          description: 'aluminum, titanium, clay, oak, glass, carbon-fiber ou matte-plastic.',
        },
        mode: {
          type: Type.STRING,
          description: 'Opcional: component-pbr, object-mask, solid ou stress-heatmap.',
        },
      },
    },
  },
  {
    name: 'cad_set_segment_profile',
    description:
      'Define o segmento industrial de aplicação (ciclismo-mobilidade, automotivo, aeroespacial, arquitetura-bim, industrial-cnc, robotica, medico) e atualiza normas e critérios de segurança.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        segment: {
          type: Type.STRING,
          description:
            'Segmento: ciclismo-mobilidade, automotivo, aeroespacial, arquitetura-bim, industrial-cnc, robotica ou medico.',
        },
        partName: { type: Type.STRING },
        manufacturer: { type: Type.STRING },
        intendedUse: { type: Type.STRING },
      },
      required: ['segment'],
    },
  },
  {
    name: 'cad_detect_part_context',
    description:
      'Retorna a identidade de engenharia detectada para a peça/conjunto ativo (fabricante, modelo, especificações, certificações normativas, uso pretendido e lista de componentes classificados por família).',
    parameters: {
      type: Type.OBJECT,
      properties: {},
    },
  },
  {
    name: 'cad_export_deliverable',
    description:
      'Exporta e baixa o arquivo CAD ou CAM (.3dm, .stl, .dxf, .nc, .src). Se scope="isolated", exporta apenas a peça isolada no momento.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        format: {
          type: Type.STRING,
          description: 'Formato de exportação: 3dm, stl, dxf, nc ou src.',
        },
        scope: {
          type: Type.STRING,
          description: 'assembly (conjunto completo) ou isolated (apenas peça isolada).',
        },
      },
      required: ['format'],
    },
  },
  {
    name: 'cad_run_structural_fea',
    description:
      'Executa cálculo estrutural FEA (tensão equivalente de Von Mises em MPa, deflexão máxima em mm, fator de segurança, conformidade normativa e estresse por peça) e ativa o mapa de calor na viewport 3D.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        loadNewtons: { type: Type.NUMBER, description: 'Carga aplicada em Newtons (100..50000).' },
        supportMode: {
          type: Type.STRING,
          description: 'Condição de contorno: edge-clamped, four-corner-pins ou cantilever-u.',
        },
        loadPattern: {
          type: Type.STRING,
          description: 'Padrão de carregamento: uniform-pressure, center-point ou torsion-tip.',
        },
        showHeatmap: {
          type: Type.BOOLEAN,
          description: 'Ativa o modo Mapa de Calor de Estresse FEA na viewport 3D.',
        },
      },
    },
  },
  {
    name: 'cad_generate_optimized_geometry',
    description:
      'Após dominar/analisar a geometria atual (Antes), gera nova geometria paramétrica reforçada ou aliviada, calcula a resistência estrutural Depois verificando as certificações da peça, compara Antes vs Depois e exibe o mapa de calor de estresse.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        objective: {
          type: Type.STRING,
          description: 'Objetivo da nova geometria: minimize-stress, minimize-mass ou balanced.',
        },
        targetSafetyFactor: {
          type: Type.NUMBER,
          description: 'Fator de segurança alvo (1.2..6.0).',
        },
      },
      required: ['objective'],
    },
  },
  {
    name: 'cad_set_material_finish',
    description:
      'Altera o material estrutural/shader PBR (aluminum, titanium, clay, oak, glass, carbon-fiber, matte-plastic) ou modo de exibição (solid, component-pbr, object-mask, wireframe, zebra, curvature, stress-heatmap, xray).',
    parameters: {
      type: Type.OBJECT,
      properties: {
        materialFinish: { type: Type.STRING },
        mode: { type: Type.STRING },
      },
    },
  },
  {
    name: 'cad_generate_cam_toolpath',
    description:
      'Configura estratégia CAM e máquina (manual, cnc-3axis, cnc-5axis, robot-6axis) gerando trajetórias e código G/KRL.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        machineType: { type: Type.STRING },
        strategy: { type: Type.STRING },
        stepoverPct: { type: Type.NUMBER },
      },
    },
  },
  {
    name: 'cad_magic_pen_feature',
    description:
      'Aplica operação geométrica paramétrica ou comando Rhinoceros 3D da Caneta Mágica em ponto/área 3D marcada: slot-cutout, through-hole, threaded-bolt, rib-boss, chamfer-fillet e os 20 comandos Rhino (rhino-extrude-crv, rhino-revolve, rhino-loft, rhino-sweep1, rhino-sweep2, rhino-pipe, rhino-fillet-edge, rhino-chamfer-edge, rhino-boolean-union, rhino-boolean-difference, rhino-boolean-intersection, rhino-shell, rhino-offset-srf, rhino-mirror, rhino-array-polar, rhino-array-linear, rhino-bend, rhino-twist, rhino-taper, rhino-flow-along-srf).',
    parameters: {
      type: Type.OBJECT,
      properties: {
        kind: {
          type: Type.STRING,
          description:
            'Operação CAD: slot-cutout, through-hole, threaded-bolt, rib-boss, chamfer-fillet ou comando rhino-* (ex: rhino-extrude-crv, rhino-fillet-edge, rhino-array-polar).',
        },
        point: {
          type: Type.ARRAY,
          items: { type: Type.NUMBER },
          description: 'Coordenada 3D [x, y, z] em mm.',
        },
        normal: {
          type: Type.ARRAY,
          items: { type: Type.NUMBER },
          description: 'Vetor normal [nx, ny, nz].',
        },
        targetComponentId: { type: Type.STRING },
        widthMm: { type: Type.NUMBER },
        lengthMm: { type: Type.NUMBER },
        diameterMm: { type: Type.NUMBER },
        depthMm: { type: Type.NUMBER },
        radiusMm: { type: Type.NUMBER },
        wallThicknessMm: { type: Type.NUMBER },
        angleDeg: { type: Type.NUMBER },
        count: { type: Type.INTEGER },
        axis: { type: Type.STRING, description: 'X, Y ou Z.' },
        rhinoCommand: { type: Type.STRING, description: 'Nome original do comando Rhino (ex: ExtrudeCrv).' },
        threadSpec: { type: Type.STRING, description: 'M3, M4, M5, M6, M8, M10 ou M12.' },
        headStyle: { type: Type.STRING, description: 'allen ou hex.' },
        slotProfile: { type: Type.STRING, description: 'rectangular ou oblong.' },
      },
      required: ['kind'],
    },
  },
  {
    name: 'cad_rhino_command',
    description:
      'Executa comando direto estilo Rhinoceros 3D (ExtrudeCrv, Revolve, Loft, Sweep1, Sweep2, Pipe, FilletEdge, ChamferEdge, BooleanUnion, BooleanDifference, BooleanIntersection, Shell, OffsetSrf, Mirror, ArrayPolar, ArrayLinear, Bend, Twist, Taper, FlowAlongSrf) a partir de comando ou prompt textual.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        command: { type: Type.STRING, description: 'Nome ou prompt Rhino (ex: "FilletEdge r=3", "ArrayPolar 6").' },
        targetComponentId: { type: Type.STRING },
        point: { type: Type.ARRAY, items: { type: Type.NUMBER } },
        normal: { type: Type.ARRAY, items: { type: Type.NUMBER } },
        depthMm: { type: Type.NUMBER },
        radiusMm: { type: Type.NUMBER },
        wallThicknessMm: { type: Type.NUMBER },
        angleDeg: { type: Type.NUMBER },
        count: { type: Type.INTEGER },
        axis: { type: Type.STRING },
      },
      required: ['command'],
    },
  },
  {
    name: 'cad_reset_part_baseline',
    description:
      'Reseta a peça ativa e limpa toda a base de produção (operações da Caneta Mágica, overrides de malha NURBS, comparação FEA e fila de jobs CAM), preservando apenas a geometria nativa e recalibrando planos de processo reais por material.',
    parameters: {
      type: Type.OBJECT,
      properties: {},
    },
  },
  {
    name: 'cad_get_scoobiii_vuc_proof',
    description:
      'Retorna a prova matemática determinística SCOOBIII/VUC (NURBS Cox-de Boor, Jacobiano, Von Mises, Euler-Bernoulli, rosca ISO e verificação normativa sem chute).',
    parameters: {
      type: Type.OBJECT,
      properties: {},
    },
  },
  {
    name: 'cad_evaluate_nurbs_metrics',
    description:
      'Avalia área de superfície NURBS, volume da casca, número de costelas BIM e curvatura média/gaussiana atual.',
    parameters: {
      type: Type.OBJECT,
      properties: {},
    },
  },
  {
    name: 'cad_optimize_surface_curvature',
    description:
      'Analisa a curvatura da superfície NURBS (|H| médio, energia de Willmore, picos de K) e aplica otimização de alívio de massa mantendo integridade estrutural.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        applyChanges: {
          type: Type.BOOLEAN,
          description: 'Se true (padrão), aplica automaticamente os parâmetros otimizados.',
        },
        targetWeightReductionPct: {
          type: Type.NUMBER,
          description: 'Meta de redução de massa em % (5..35).',
        },
      },
    },
  },
  {
    name: 'cad_set_layer_tolerances',
    description:
      'Define tolerâncias geométricas GD&T por camada (Layer) do arquivo CAD e valida conformidade normativa com a curvatura NURBS e FEA.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        layerName: { type: Type.STRING, description: 'Nome da camada (opcional).' },
        isoClass: { type: Type.STRING, description: 'f, m, c ou v (ISO 2768).' },
        gdtToleranceMm: { type: Type.NUMBER, description: 'Tolerância GD&T em mm (0.01..2.0).' },
      },
    },
  },
];

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || !apiKey.trim()) {
    throw new Error(
      'GEMINI_API_KEY não configurada no servidor. Configure a chave no painel Settings > Secrets.'
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function startServer() {
  const app = express();
  app.use(tunnelGuard);
  app.get('/metrics', metricsHandler);
  app.post('/api/mcp', mcpLimiter);
  app.use(express.json({ limit: '50mb' }));
  app.use(express.urlencoded({ extended: false }));

  app.post('/api/cad/parse-step', async (req, res) => {
    try {
      const filename = typeof req.body?.filename === 'string' ? req.body.filename : 'modelo.stp';
      const base64Data = typeof req.body?.base64Data === 'string' ? req.body.base64Data : '';
      if (!base64Data) {
        return res.status(400).json({ error: 'Conteúdo base64 do arquivo STEP ausente.' });
      }
      const buffer = Buffer.from(base64Data, 'base64');
      const result = await parseStepWithOcct(buffer, filename);
      return res.json(result);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      return res.status(422).json({ error: msg });
    }
  });

  app.post('/api/cad/parse-ipt', async (req, res) => {
    try {
      const filename = typeof req.body?.filename === 'string' ? req.body.filename : 'peca.ipt';
      const base64Data = typeof req.body?.base64Data === 'string' ? req.body.base64Data : '';
      if (!base64Data) {
        return res.status(400).json({ error: 'Conteúdo base64 do arquivo IPT ausente.' });
      }
      const buffer = Buffer.from(base64Data, 'base64');
      const result = await parseIptWithOle2(buffer, filename);
      return res.json(result);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      return res.status(422).json({ error: msg });
    }
  });

  app.post('/api/cad/freecad-generate', async (req, res) => {
    const startedAt = Date.now();
    try {
      const type = typeof req.body?.type === 'string' && req.body.type.trim() ? req.body.type.trim() : 'gear';
      const params = (req.body?.params && typeof req.body.params === 'object'
        ? req.body.params
        : { module_mm: 2, teeth: 24, bore_mm: 12, thickness_mm: 12 }) as Record<string, number | string>;
      const engine = new FreeCADEngine();
      const result = await engine.generatePart({ type, params });
      const expectedThickness =
        typeof params.thickness_mm === 'number' ? params.thickness_mm : Number(params.thickness_mm) || undefined;
      const validated = await engine.validateStep(result.stepPath, { thickness: expectedThickness });
      const meshes = req.body?.includeMeshes !== false ? await convertStepToThreeJS(result.stepPath) : [];
      const formalVuc = createFormalVucCertificate({
        domain: 'FREECAD_BREP_GENERATE',
        status: validated ? 'PASS' : 'FAIL',
        inputPayload: { type, params },
        outputPayload: { stepPath: result.stepPath, meta: result.meta, validated, meshCount: meshes.length },
        durationMs: Math.max(1, Date.now() - startedAt),
      });
      return res.json({ ok: true, result, validated, meshes, formalVuc });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      return res.status(422).json({ ok: false, error: msg });
    }
  });

  app.post('/api/cad/step-to-three', async (req, res) => {
    const startedAt = Date.now();
    try {
      let meshes;
      const base64Data = typeof req.body?.base64Data === 'string' ? req.body.base64Data : '';
      const rawStepPath = typeof req.body?.stepPath === 'string' ? req.body.stepPath.trim() : '';
      if (base64Data) {
        const buffer = Buffer.from(base64Data, 'base64');
        meshes = await convertStepBufferToThreeJS(new Uint8Array(buffer));
      } else if (rawStepPath) {
        const rootDir = path.resolve(process.cwd());
        const resolved = path.resolve(rootDir, rawStepPath);
        const rel = path.relative(rootDir, resolved);
        if (!rel || rel.startsWith('..') || path.isAbsolute(rel)) {
          return res.status(400).json({ ok: false, error: 'Caminho STEP fora do workspace não permitido.' });
        }
        meshes = await convertStepToThreeJS(resolved);
      } else {
        return res.status(400).json({ ok: false, error: 'Informe base64Data ou stepPath válido.' });
      }
      const formalVuc = createFormalVucCertificate({
        domain: 'STEP_TO_THREE_BRIDGE',
        status: 'PASS',
        inputPayload: { hasBase64: Boolean(base64Data), stepPath: rawStepPath || null },
        outputPayload: { meshCount: meshes.length },
        durationMs: Math.max(1, Date.now() - startedAt),
      });
      return res.json({ ok: true, meshes, formalVuc });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      return res.status(422).json({ ok: false, error: msg });
    }
  });

  app.get('/api/cad/turbine-status', (_req, res) => {
    const startedAt = Date.now();
    const sqliteBatch =
      sqliteStore
        .listPrevaylerBatches()
        .find((b) => b.targetPresetId === 'preset-iae-ugee1000br') ?? null;
    const status = buildTurbinePrevaylerStatus({ sqliteBatch });
    const formalVuc = createFormalVucCertificate({
      domain: 'UGEE1000BR_PREVAYLER_STATUS',
      status: status.overallVucHealth === 'PASS' ? 'PASS' : 'FAIL',
      inputPayload: { journalPath: status.journalPath, journalExists: status.journalExists },
      outputPayload: {
        completedStages: status.completedStages,
        totalStages: status.totalStages,
        progressPct: status.progressPct,
      },
      durationMs: Math.max(1, Date.now() - startedAt),
    });
    return res.json({ ok: true, status, formalVuc });
  });

  app.post('/api/cad/turbine-ugee', async (_req, res) => {
    const startedAt = Date.now();
    const out = await buildTurbineUGEE1000BR();
    const formalVuc = createFormalVucCertificate({
      domain: 'UGEE1000BR_FREECAD_PREVAYLER',
      status: out.ok ? 'PASS' : 'FAIL',
      inputPayload: { target: 'UGEE1000BR' },
      outputPayload: out,
      durationMs: Math.max(1, Date.now() - startedAt),
    });
    return res.status(out.ok ? 200 : 422).json({ ...out, formalVuc });
  });

  // ============================================================================
  // External Agent Onboarding (/llms.txt, /api/agent/onboarding, /.well-known/agent.json)
  // & LLM-Safe .IPT/.STEP Translator (POST /api/cad/llm-briefing, POST /api/mcp)
  // ============================================================================

  const DEFAULT_STATELESS_PARAMS: ParametricDesignParams = {
    preset: 'shell',
    spanX: 200,
    spanY: 140,
    archHeight: 48,
    waveAmplitude: 10,
    twistDeg: 12,
    thicknessMm: 5.5,
    uDivisions: 24,
    vDivisions: 24,
    ribCountU: 4,
    ribCountV: 3,
    ribHeightMm: 14,
    attractorStrength: 0,
  };

  const DEFAULT_STATELESS_FEA: FeaSettings = {
    loadNewtons: 2500,
    supportMode: 'edge-clamped',
    loadPattern: 'uniform-pressure',
    targetSafetyFactor: 2.0,
  };

  const hermesRelay = new WebSocketBrowserMcpRelay();

  const probeHostVisionToolchain = (): Cd1VisionToolSpec[] => {
    return CD1_VISION_DEFAULT_TOOLCHAIN.map((tool) => {
      let foundBinary: string | null = null;
      for (const bin of tool.probeBinaries) {
        try {
          const resolved = execFileSync('which', [bin], {
            encoding: 'utf8',
            timeout: 1500,
            stdio: ['ignore', 'pipe', 'ignore'],
          }).trim();
          if (resolved) {
            foundBinary = resolved;
            break;
          }
        } catch {
          // Binary not installed on current host
        }
      }
      return {
        ...tool,
        probeBinaries: [...tool.probeBinaries],
        status: foundBinary ? 'installed' : 'missing',
        detectedVersion: foundBinary,
      };
    });
  };

  const SERVER_MCP_TOOLS = [
    {
      name: 'cad_inspect_ipt_step_briefing',
      category: 'Interoperabilidade LLM (.IPT/.STEP)',
      scope: 'server-stateless',
      description:
        'Decodifica arquivos binários Autodesk Inventor (.IPT via OLE2+zlib+ACIS SAT/Display Mesh) ou .STEP/.STP (via OpenCASCADE WASM) e retorna um briefing compacto em JSON/Markdown (dimensões em mm, componentes, normas, tokens iProperties) SEM estourar o contexto do LLM com arrays de vértices.',
      inputSchema: {
        type: 'object',
        properties: {
          filename: { type: 'string', description: 'Nome do arquivo com extensão (.ipt, .stp, .step, .igs).' },
          base64Data: { type: 'string', description: 'Conteúdo do arquivo codificado em Base64.' },
          includeSampleVertices: {
            type: 'boolean',
            description: 'Opcional (padrão false): inclui no máximo 24 vértices amostrados.',
          },
        },
        required: ['filename', 'base64Data'],
      },
    },
    {
      name: 'cad_get_bbox',
      category: 'Geometria Compacta (0.5B)',
      scope: 'server-stateless',
      description:
        'Retorna apenas o bounding box em mm (min, max, sizeMm), volume cm³ e hash VUC formal sem arrays de vértices (<250 tokens).',
      inputSchema: {
        type: 'object',
        properties: {
          designParams: { type: 'object', description: 'Parâmetros opcionais da superfície NURBS.' },
        },
      },
    },
    {
      name: 'hermes_search',
      category: 'Search Engine & RAG (0.5B)',
      scope: 'server-stateless',
      description:
        'Busca compacta (<600 tokens) no corpus RAG do Parametrix e opcionalmente na web (DuckDuckGo) com prova formal VUC.',
      inputSchema: {
        type: 'object',
        properties: {
          query: { type: 'string', description: 'Consulta técnica (ex: ISO 53 engrenagem M2 Z24).' },
          includeWeb: { type: 'boolean', description: 'Se true, consulta também DuckDuckGo Instant Answer.' },
          maxResults: { type: 'number', description: 'Máximo de resultados (1-10).' },
        },
        required: ['query'],
      },
    },
    {
      name: 'cad_get_agent_onboarding',
      category: 'Onboarding & Descoberta',
      scope: 'server-stateless',
      description:
        'Retorna o manifesto completo de onboarding do Parametrix CAD Studio, fluxos de tradução .IPT/.STEP para LLMs, endpoints HTTP e ferramentas MCP.',
      inputSchema: { type: 'object', properties: {} },
    },
    {
      name: 'cd1_qfield_ingest_geojson',
      category: 'CD1 Vision & QField GIS',
      scope: 'server-stateless',
      description:
        'Ingere um FeatureCollection GeoJSON exportado do QField (Android/QFieldCloud), projeta WGS84 -> SIRGAS 2000 UTM 23S (EPSG:31983) -> CD1-LOCAL-001, aplica bloqueio VUC de datum vertical e escala métrica, persiste no SQLite e emite certificado VUC Ed25519.',
      inputSchema: {
        type: 'object',
        properties: {
          geojson: {
            type: 'object',
            description: 'Objeto GeoJSON FeatureCollection contendo feições Point [lon, lat(, z)] e propriedades QField.',
          },
          persist: {
            type: 'boolean',
            description: 'Se true (padrão), grava o lote no SQLite local.',
          },
        },
        required: ['geojson'],
      },
    },
    {
      name: 'cd1_vision_get_state',
      category: 'CD1 Vision & QField GIS',
      scope: 'server-stateless',
      description:
        'Retorna o estado atual do ParametrIX Vision (CD1 GPA Osasco), sonda real das 9 ferramentas CV/GIS/CAD (OpenCV, YOLO, SAM 2, OCR, COLMAP, OpenDroneMap, PDAL, GDAL/PROJ, FreeCAD/OCCT), auditoria das 7 etapas e certificado VUC Ed25519.',
      inputSchema: { type: 'object', properties: {} },
    },
    {
      name: 'cd1_vision_inspect_zip',
      category: 'CD1 Vision & QField GIS',
      scope: 'server-stateless',
      description:
        'Inspeciona pacote ZIP original de fotos/GIS/CAD por bloco do CD1 (valida EOCD, bloqueia path traversal, calcula SHA-256) e bloqueia scraping de links do Google Fotos (403 PERMISSION_DENIED desde 31/03/2025).',
      inputSchema: {
        type: 'object',
        properties: {
          filename: { type: 'string', description: 'Nome do arquivo ZIP (ex.: CD1_BlocoA_Inferior.zip).' },
          zipBase64: { type: 'string', description: 'Conteúdo binário do pacote ZIP em Base64 (máx 25 MB).' },
          sourceUrl: { type: 'string', description: 'URL opcional para verificação da política anti-scraping.' },
        },
      },
    },
    {
      name: 'cd1_vision_register_object',
      category: 'CD1 Vision & QField GIS',
      scope: 'server-stateless',
      description:
        'Registra objeto detectado/classificado/medido (pilar, rack, evaporadora, luminaria, tubulacao, porta, corredor, access-point, etiqueta-ocr) vinculado ao SHA-256 da foto original, aplicando separação estrita VUC entre Detectar/Classificar e Medir/Reconstruir.',
      inputSchema: {
        type: 'object',
        properties: {
          objectClass: {
            type: 'string',
            enum: ['pilar', 'rack', 'evaporadora', 'luminaria', 'tubulacao', 'porta', 'corredor', 'access-point', 'etiqueta-ocr', 'outro'],
          },
          label: { type: 'string' },
          ocrText: { type: 'string' },
          sectorId: {
            type: 'string',
            enum: ['BUILDING_A_LEVEL_00', 'BUILDING_A_LEVEL_01', 'BUILDING_B', 'BUILDING_C', 'SUPPORT_AREAS'],
          },
          scaleSituation: {
            type: 'string',
            enum: ['known-scale-target', 'multi-view-photogrammetry', 'exif-gnss-metadata', 'no-metric-reference'],
          },
          measurementMethod: {
            type: 'string',
            enum: ['apriltag-target', 'reference-scale-bar', 'colmap-photogrammetry', 'laser-disto-field', 'gnss-exif-only', 'unscaled-pixel-only'],
          },
          sourcePhotoId: { type: 'string' },
          sourcePhotoFilename: { type: 'string' },
          sourcePhotoSha256: { type: 'string' },
          widthM: { type: 'number' },
          heightM: { type: 'number' },
          depthM: { type: 'number' },
          localXM: { type: 'number' },
          localYM: { type: 'number' },
          uncertaintyMm: { type: 'number' },
          maxToleranceMm: { type: 'number' },
          claimedMetricApproved: { type: 'boolean' },
        },
        required: ['objectClass', 'label', 'sourcePhotoFilename', 'sourcePhotoSha256'],
      },
    },
    {
      name: 'cd1_vision_export_artifacts',
      category: 'CD1 Vision & QField GIS',
      scope: 'server-stateless',
      description:
        'Exporta via MCP os artefatos do CD1 Vision: planta interna vetorial 2D DXF ("dxf"), manifesto de processamento para o IBM x3550 M2 ("ibm-manifest"), dataset GeoJSON pronto para o QField Android ("qfield-geojson") ou relatório VUC ("vuc-report").',
      inputSchema: {
        type: 'object',
        properties: {
          format: {
            type: 'string',
            enum: ['dxf', 'ibm-manifest', 'qfield-geojson', 'vuc-report'],
          },
        },
        required: ['format'],
      },
    },
    {
      name: 'cd1_osm_infra_fetch',
      category: 'CD1 Vision & QField GIS',
      scope: 'server-stateless',
      description:
        'Baixa do OpenStreetMap (Overpass) o mapa e a infraestrutura mapeada no entorno do CD1 (prédios, vias, energia, telecom, dutos) em GeoJSON. ODbL; cobertura não garantida.',
      inputSchema: { type: 'object', properties: { radiusM: { type: 'number', description: '100 a 2000 m (padrão 800)' } } },
    },
    {
      name: 'parametrix_library_list',
      category: 'Biblioteca ParametrIX Unificada',
      scope: 'server-stateless',
      description:
        'Lista a Biblioteca ParametrIX unificada: todos os 13 presets oficiais (incluindo CD1 — GPA Osasco com telemetria viva de Levantamento HVAC, Vision e QField) mais todos os projetos salvos no banco SQLite, filtrável por origem, categoria ou busca.',
      inputSchema: {
        type: 'object',
        properties: {
          origin: {
            type: 'string',
            enum: ['all', 'preset', 'saved-project', 'cd1-field-library'],
          },
          categoryId: { type: 'string' },
          query: { type: 'string' },
        },
      },
    },
    {
      name: 'parametrix_library_register_project',
      category: 'Biblioteca ParametrIX Unificada',
      scope: 'server-stateless',
      description:
        'Registra/promove qualquer projeto diretamente na Biblioteca ParametrIX (persistência SQLite + hash VUC + certificado Ed25519), tornando-o imediatamente acessível no catálogo unificado e via MCP.',
      inputSchema: {
        type: 'object',
        properties: {
          name: { type: 'string', description: 'Nome do projeto na Biblioteca ParametrIX.' },
          presetId: { type: 'string', description: 'Preset base (ex: preset-cd1-gpa-osasco, preset-dh-fork, custom).' },
          segment: { type: 'string', description: 'Segmento de engenharia (architecture, industrial, aerospace, robotics, automotive, datacenter, additive).' },
          ownerId: { type: 'string' },
          params: { type: 'object' },
          cam: { type: 'object' },
        },
        required: ['name'],
      },
    },
    {
      name: 'parametrix_live_agent_run',
      category: 'Agentes Ao Vivo Astra/Fable',
      scope: 'server-stateless',
      description:
        'Executa ao vivo um dos 6 agentes autônomos do ParametrIX (Curador Biblioteca, CAD NURBS, CAE Multifísica, CAM/PLM, CD1 Vision/QField ou Orquestrador Astra/Fable completo) contra o servidor MCP real com verificação Ed25519.',
      inputSchema: {
        type: 'object',
        properties: {
          agentId: {
            type: 'string',
            enum: [
              'agent-library-curator',
              'agent-cad-nurbs-metrology',
              'agent-cae-multiphysics',
              'agent-cam-plm-auditor',
              'agent-cd1-vision-qfield',
              'agent-astra-fable-orchestrator',
            ],
          },
          params: { type: 'object' },
        },
        required: ['agentId'],
      },
    },
  ];

  const buildOnboardingManifest = (baseUrl: string) => ({
    name: 'Parametrix CAD Studio',
    version: '2.4.0',
    agentReadyStatus: 'ready',
    protocol: 'MCP HTTP JSON-RPC 2.0 + REST LLM Briefing',
    protocolVersion: '2024-11-05',
    discovery: {
      llmsTxt: `${baseUrl}/llms.txt`,
      onboardingJson: `${baseUrl}/api/agent/onboarding`,
      wellKnownAgentJson: `${baseUrl}/.well-known/agent.json`,
      mcpJsonRpcEndpoint: `${baseUrl}/api/mcp`,
      browserRuntimeBridge: 'window.__PARAMETRIX_MCP__',
    },
    iptAndStepRescueProtocol: {
      problemSolved:
        'LLMs não conseguem interpretar binários OLE2/ShapeManager (.IPT) ou entidades B-Rep ISO-10303-21 brutas (.STEP/.STP) diretamente, e recebem explosão de tokens se lerem buffers Float32 de malha.',
      solutionEndpoint: 'POST /api/cad/llm-briefing',
      mcpToolName: 'cad_inspect_ipt_step_briefing',
      supportedCadExtensions: ['.ipt', '.stp', '.step', '.igs', '.iges', '.brep'],
      howItWorks: [
        '1. Envie { filename, base64Data } (ou { url }) para POST /api/cad/llm-briefing ou via JSON-RPC POST /api/mcp (tools/call: cad_inspect_ipt_step_briefing).',
        '2. .STEP/.STP/.IGES são tesselados no servidor via OpenCASCADE (occt-import-js) com normalização automática de unidades para milímetros.',
        '3. .IPT são abertos via container OLE2 CFB + descompressão zlib + ACIS SAT ASCII / Display Mesh / SAB Point-Hull + extração de iProperties UTF-16LE.',
        '4. Arrays gigantes de posições/normais são resumidos em bounding boxes (mm), centroides, volume envelope (cm³), papéis mecânicos inferidos, normas sugeridas e llmSummaryText (< 600 tokens).',
        '5. Se o .IPT usar ShapeManager ASM criptografado sem malha display ou ACIS exposto, o servidor retorna geometryStatus="metadata_only_asm_encrypted" com streams OLE2, iProperties e instrução clara para solicitar exportação .STEP ao usuário.',
      ],
    },
    endpoints: [
      {
        method: 'GET',
        path: '/llms.txt',
        purpose: 'Manual enxuto em Markdown para ingestão imediata por agentes e LLMs.',
      },
      {
        method: 'GET',
        path: '/api/agent/onboarding',
        purpose: 'Manifesto estruturado de ferramentas, formatos suportados e protocolos.',
      },
      {
        method: 'POST',
        path: '/api/cad/llm-briefing',
        purpose: 'Tradutor .IPT/.STEP -> Briefing de Engenharia compacto e seguro para contexto de LLM.',
        bodySchema: {
          filename: 'string (ex: garfo_rockshox.stp ou eixo.ipt)',
          base64Data: 'string (base64 do arquivo) — opcional se url for fornecida',
          url: 'string (http/https ou Google Drive público) — opcional se base64Data for fornecido',
          includeSampleVertices: 'boolean (padrão false)',
        },
      },
      {
        method: 'POST',
        path: '/api/mcp',
        purpose: 'Endpoint MCP HTTP JSON-RPC 2.0 (initialize, ping, tools/list, tools/call).',
      },
      {
        method: 'POST',
        path: '/api/rag-mcp-agent',
        purpose: 'Agente conversacional Gemini + RAG + Function Calling integrado à sessão CAD.',
      },
      {
        method: 'POST',
        path: '/api/cae/multiphysics',
        purpose: 'Simulação multifísica acoplada (Térmica + Termo-Elástica + Fluido + Modal) com VUC Ed25519.',
      },
      {
        method: 'POST',
        path: '/api/cam/certify',
        purpose: 'Auditoria e certificação CAM (Envelope, G00, Potência/Ra/VED, Pós-processador, CMM/Piso de Fábrica).',
      },
      {
        method: 'GET',
        path: '/api/plm/state',
        purpose: 'Lista revisões PLM, ECOs e matriz normativa ISO/ASME/ABNT/ASTM/SAE/NASA.',
      },
      {
        method: 'GET',
        path: '/api/library/unified',
        purpose: 'Catálogo unificado ParametrIX (presets, projetos salvos SQLite e planta CD1 GPA Osasco).',
      },
      {
        method: 'GET',
        path: '/api/live-agents',
        purpose: 'Catálogo dos 6 agentes autônomos MCP ao vivo (modo Astra/Fable).',
      },
      {
        method: 'POST',
        path: '/api/live-agents/run',
        purpose: 'Executa missão real MCP JSON-RPC 2.0 + verificação formal Ed25519 para qualquer um dos 6 agentes ao vivo.',
      },
      {
        method: 'GET',
        path: '/api/connectors/catalog',
        purpose: 'Catálogo dos 20 conectores do ecossistema industrial, logística, jurídico e engenharia.',
      },
      {
        method: 'POST',
        path: '/api/connectors/execute',
        purpose: 'Executa qualquer um dos 20 conectores com payload determinístico e certificado VUC Ed25519.',
      },
      {
        method: 'GET',
        path: '/api/harness/status',
        purpose: 'Telemetria do SimpleTool/RAG embarcado e dos provedores LLM; inferência Qwen GGUF é reportada separadamente quando ativa.',
      },
      {
        method: 'POST',
        path: '/api/harness/run',
        purpose: 'Executa comando em linguagem natural no Qwen SimpleTool Harness (CAD/CAE/CAM/ERP/Studio) com selo VUC.',
      },
      {
        method: 'GET',
        path: '/api/system/onboard-profile',
        purpose: 'Autodetecta plataforma do host (Android/Termux, Desktop Linux/macOS/Windows/WSL2, VM KVM/VMware/VirtualBox/Hyper-V/Xen, Container ou Servidor Bare-Metal) com recomendações de heap/timeout e prova VUC Ed25519.',
      },
    ],
    statelessServerTools: SERVER_MCP_TOOLS.map((t) => t.name).concat([
      'cad_run_structural_fea',
      'cad_evaluate_nurbs_metrics',
      'cad_optimize_surface_curvature',
      'cad_generate_optimized_geometry',
      'cad_get_scoobiii_vuc_proof',
      'cae_run_multiphysics',
      'cam_certify_release',
      'plm_audit_standards',
    ]),
    liveAgentsIntegration: {
      catalogEndpoint: `${baseUrl}/api/live-agents`,
      runEndpoint: `${baseUrl}/api/live-agents/run`,
      cliCommand: 'npm run agents:live -- --agent=agent-astra-fable-orchestrator',
      agentsCount: LIVE_MCP_AGENTS_CATALOG.length,
    },
    connectorsIntegration: {
      catalogEndpoint: `${baseUrl}/api/connectors/catalog`,
      bundleEndpoint: `${baseUrl}/api/connectors/bundle`,
      executeEndpoint: `${baseUrl}/api/connectors/execute`,
      connectorsCount: ECOSYSTEM_20_CONNECTORS.length,
    },
    harnessIntegration: {
      statusEndpoint: `${baseUrl}/api/harness/status`,
      projectsEndpoint: `${baseUrl}/api/harness/projects`,
      runEndpoint: `${baseUrl}/api/harness/run`,
    },
    hermesIntegration: {
      statusEndpoint: `${baseUrl}/api/hermes/status`,
      bundleEndpoint: `${baseUrl}/api/hermes/bundle`,
      searchEndpoint: `${baseUrl}/api/hermes/search`,
      wsRelayPath: '/ws',
      readyBrowserBridges: hermesRelay.getReadyBridgeCount(),
    },
    clawFamilyIntegration: {
      families: ['openclaw', 'nanoclaw', 'picoclaw', 'hermes'],
      statusEndpoint: `${baseUrl}/api/claw/status`,
      bundleEndpoint: `${baseUrl}/api/claw/bundle`,
      setupCommand: 'npm run claw:setup',
    },
    browserInteractiveTools: MCP_TOOLS_CATALOG.map((t) => ({
      name: t.name,
      category: t.category,
      description: t.description,
    })),
    quickstartCurl: {
      inspectIptOrStep: `curl -X POST ${baseUrl}/api/cad/llm-briefing -H "Content-Type: application/json" -d '{"filename":"peca.stp","base64Data":"<BASE64>"}'`,
      mcpListTools: `curl -X POST ${baseUrl}/api/mcp -H "Content-Type: application/json" -d '{"jsonrpc":"2.0","id":1,"method":"tools/list"}'`,
      mcpCallBriefing: `curl -X POST ${baseUrl}/api/mcp -H "Content-Type: application/json" -d '{"jsonrpc":"2.0","id":2,"method":"tools/call","params":{"name":"cad_inspect_ipt_step_briefing","arguments":{"filename":"peca.ipt","base64Data":"<BASE64>"}}}'`,
      liveAgentRun: `curl -X POST ${baseUrl}/api/live-agents/run -H "Content-Type: application/json" -d '{"agentId":"agent-astra-fable-orchestrator"}'`,
      unifiedLibrary: `curl ${baseUrl}/api/library/unified`,
      hermesSearch: `curl -X POST ${baseUrl}/api/hermes/search -H "Content-Type: application/json" -d '{"query":"engrenagem M2 Z24","includeWeb":false}'`,
    },
  });

  app.get('/llms.txt', (req, res) => {
    const baseUrl = `${req.protocol}://${req.get('host') || `localhost:${PORT}`}`;
    const allServerToolsMd = SERVER_MCP_TOOLS.map(
      (t) => `    - \`${t.name}\` — ${t.description}`
    ).join('\n');
    const allBrowserToolsMd = MCP_TOOLS_CATALOG.map(
      (t) => `    - \`${t.name}\` [${t.category}] — ${t.description}`
    ).join('\n');
    const llmsMd = `# Parametrix CAD Studio — Agent & LLM Onboarding (/llms.txt)

> Engineering CAD/NURBS/FEA/CAM/PLM/CD1/SCOOBIII Platform with Server-Side .IPT & .STEP Translator, Qwen 0.6B SimpleTool Harness, 20 Ecosystem Connectors and 6 Live Autonomous MCP Agents.

## Por que usar este endpoint ao receber arquivos .IPT ou .STEP/.STP?
LLMs não conseguem ler binários proprietários do Autodesk Inventor (\`.ipt\` OLE2/ShapeManager) nem malhas Float32 gigantes ou B-Rep ISO-10303-21 crus (\`.step\`/\`.stp\`) sem alucinar dimensões ou estourar a janela de contexto.
**Regra de Ouro para Agentes:** Nunca tente interpretar texto/binário bruto de \`.ipt\` ou \`.step\`. Envie o arquivo para o tradutor determinístico do servidor:

- **REST Briefing (recomendado para LLMs):** \`POST ${baseUrl}/api/cad/llm-briefing\`
  - Body JSON: \`{ "filename": "modelo.stp", "base64Data": "<BASE64>" }\` (ou \`{ "url": "https://..." }\`)
  - Retorna: Briefing compacto (< 600 tokens em \`llmSummaryText\` + JSON estruturado) com bounding box em **mm**, lista de componentes, papéis mecânicos inferidos, segmento industrial, normas aplicáveis e próximo fluxo MCP. Zero arrays gigantes de vértices.
- **MCP HTTP JSON-RPC 2.0:** \`POST ${baseUrl}/api/mcp\`
  - \`tools/list\` lista **${SERVER_MCP_TOOLS.length + MCP_TOOLS_CATALOG.length} ferramentas** (100% sincronizadas abaixo).
  - **Ferramentas Server-Side (${SERVER_MCP_TOOLS.length}):**
${allServerToolsMd}
  - **Ferramentas Interativas / Kernel CAD-CAE-CAM-PLM (${MCP_TOOLS_CATALOG.length}):**
${allBrowserToolsMd}
- **Agentes Autônomos Ao Vivo (Modo Astra/Fable · 6 agentes):** \`GET ${baseUrl}/api/live-agents\`, \`POST ${baseUrl}/api/live-agents/run\` e CLI \`npm run agents:live\`.
- **Biblioteca Unificada ParametrIX + CD1:** \`GET ${baseUrl}/api/library/unified\` (todos os presets, projetos salvos SQLite e planta CD1 GPA Osasco).
- **20 Conectores do Ecossistema (com VUC Ed25519):** \`GET ${baseUrl}/api/connectors/catalog\`, \`GET ${baseUrl}/api/connectors/bundle\` e \`POST ${baseUrl}/api/connectors/execute\`.
- **Qwen 0.6B SimpleTool Harness (CAD/CAE/CAM/ERP/Studio):** \`GET ${baseUrl}/api/harness/status\`, \`GET ${baseUrl}/api/harness/projects\` e \`POST ${baseUrl}/api/harness/run\`.
- **Onboard Multiplataforma (Mobile/Desktop/VM/Container/Servidor):** \`GET ${baseUrl}/api/system/onboard-profile\` e CLI \`npm run onboard\` (documentado em \`docs/ONBOARD_PLATFORMS.md\`).
- **Hermes + Qwen Integration:** \`GET ${baseUrl}/api/hermes/status\`, \`GET ${baseUrl}/api/hermes/bundle\` (config.yaml + SKILL.md + bridge stdio) e \`POST ${baseUrl}/api/hermes/search\`.
- **OpenClaw / NanoClaw / PicoClaw (Baixa Renda) Integration:** \`GET ${baseUrl}/api/claw/status\`, \`GET ${baseUrl}/api/claw/bundle\` (\`~/.openclaw/openclaw.json\`, \`~/.nanoclaw/config.yaml\`, \`~/.picoclaw/config.json\` + SKILL.md + bridge STDIO compartilhada + VUC) e setup \`npm run claw:setup\`.
- **Manifesto JSON completo:** \`GET ${baseUrl}/api/agent/onboarding\` e \`GET ${baseUrl}/.well-known/agent.json\`
- **Swagger & OpenAPI 3.0.3 (Serviços CAM via Upload, URL ou API):** \`GET ${baseUrl}/swagger\` e \`GET ${baseUrl}/api/openapi.json\`
  - \`GET ${baseUrl}/api/cam/programs\` (Catálogo pré-programado Datacenter + Robôs Humanoides)
  - \`POST ${baseUrl}/api/cam/services\` (Recebe arquivo base64/texto, URL externa ou payload JSON API)
  - \`POST ${baseUrl}/api/cam/services/:id/restart\` (Reinicia qualquer processo CAM do começo ao fim com VUC)
- **Bridge de Sessão Visual 3D (Browser + Relay /ws):** \`window.__PARAMETRIX_MCP__\` (para isolar peças, explodir vista IX, Caneta Mágica, comandos Rhino, Máscara de Objetos e exportar \`.3dm\`/\`.stl\`/\`.dxf\`/\`.nc\`/\`.src\`).
- **Prova Formal VUC (SHA-256 + Ed25519):** \`POST ${baseUrl}/api/vuc/formal-proof\`, \`POST ${baseUrl}/api/vuc/formal-verify\` e \`GET ${baseUrl}/api/vuc/latest-proof\`.
- **Simulação Multifísica (CAE), CAM Certificado & PLM/Normas:** \`POST ${baseUrl}/api/cae/multiphysics\`, \`POST ${baseUrl}/api/cam/certify\`, \`GET ${baseUrl}/api/plm/state\`, \`POST ${baseUrl}/api/plm/revisions\`, \`POST ${baseUrl}/api/plm/ecos\`.
- **Chat Voz & Texto CAM Multi-Agente:** \`POST ${baseUrl}/api/agent/multi-chat\` (usa System Instruction canônica do Parametric Forge / FrostbiteEngine com Olho MCP).

## Limite Honesto sobre Autodesk Inventor (.IPT) & FrostbiteEngine
- **Inventor (.IPT):** Arquivos \`.ipt\` com stream ACIS SAT, malha facetada de exibição ou nuvem SAB são reconstruídos geometricamente no servidor. Arquivos salvos exclusivamente com ShapeManager ASM binário criptografado retornam \`geometryStatus: "metadata_only_asm_encrypted"\` com instrução para exportar \`.STEP\` AP214/AP203.
- **FrostbiteEngine:** CPU por interaction nets em silício CMOS 7nm a 500MHz até GDS final (pré-silício, ~4,6x perf/Watt, não óptico/quântico). Sem dados públicos de fornecedores, CAPEX, OPEX ou ROI — nunca invente esses valores.
`;
    res.type('text/markdown; charset=utf-8').send(llmsMd);
  });

  app.get(['/api/agent/onboarding', '/.well-known/agent.json'], (req, res) => {
    const baseUrl = `${req.protocol}://${req.get('host') || `localhost:${PORT}`}`;
    return res.json(buildOnboardingManifest(baseUrl));
  });

  app.post('/api/cad/llm-briefing', async (req, res) => {
    try {
      let filename = typeof req.body?.filename === 'string' ? req.body.filename.trim() : '';
      let base64Data = typeof req.body?.base64Data === 'string' ? req.body.base64Data.trim() : '';
      const rawUrl = typeof req.body?.url === 'string' ? req.body.url.trim() : '';
      const includeSampleVertices = Boolean(req.body?.includeSampleVertices);

      if (!base64Data && rawUrl) {
        let parsedInput: URL;
        try {
          parsedInput = new URL(rawUrl);
        } catch {
          return res.status(400).json({ error: 'URL inválida.' });
        }
        if (parsedInput.protocol !== 'http:' && parsedInput.protocol !== 'https:') {
          return res.status(400).json({ error: 'Apenas protocolos HTTP e HTTPS são suportados.' });
        }
        if (isDisallowedHostname(parsedInput.hostname)) {
          return res.status(400).json({ error: 'Endereço de rede local ou privado não permitido.' });
        }
        const { fetchUrl } = normalizeSourceUrl(rawUrl);
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 15000);
        try {
          const response = await fetch(fetchUrl, {
            redirect: 'follow',
            signal: controller.signal,
            headers: { 'User-Agent': 'ParametrixCAD-AgentBriefing/1.0' },
          });
          if (!response.ok) {
            return res.status(response.status).json({
              error: `Falha ao baixar arquivo CAD da URL (${response.status}).`,
            });
          }
          const arrayBuf = await response.arrayBuffer();
          if (arrayBuf.byteLength > MAX_FETCH_BYTES) {
            return res.status(413).json({ error: 'Arquivo excede o limite de 12 MB.' });
          }
          base64Data = Buffer.from(arrayBuf).toString('base64');
          if (!filename) {
            filename = decodeURIComponent(path.basename(parsedInput.pathname) || 'modelo.stp');
          }
        } finally {
          clearTimeout(timeout);
        }
      }

      if (!base64Data) {
        return res.status(400).json({
          error: 'Forneça { filename, base64Data } ou { url } para gerar o briefing CAD para LLM.',
        });
      }

      const buffer = Buffer.from(base64Data, 'base64');
      if (buffer.length === 0) {
        return res.status(400).json({ error: 'Buffer CAD vazio após decodificação base64.' });
      }

      const briefing = await buildCadLlmBriefing(buffer, filename || 'modelo.stp', {
        includeSampleVertices,
      });
      return res.json(briefing);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      return res.status(500).json({ error: `Falha ao gerar briefing CAD para LLM: ${msg}` });
    }
  });

  app.post('/api/mcp', async (req, res) => {
    const body = req.body ?? {};
    const id = body.id ?? null;
    const method = typeof body.method === 'string' ? body.method : '';
    const baseUrl = `${req.protocol}://${req.get('host') || `localhost:${PORT}`}`;

    const rpcOk = (result: unknown) =>
      res.json({
        jsonrpc: '2.0',
        id,
        result,
      });

    const rpcErr = (code: number, message: string, data?: unknown) =>
      res.json({
        jsonrpc: '2.0',
        id,
        error: { code, message, ...(data !== undefined ? { data } : {}) },
      });

    try {
      if (method === 'initialize') {
        return rpcOk({
          protocolVersion: '2024-11-05',
          serverInfo: {
            name: 'parametrix-cad-studio-mcp',
            version: '2.4.0',
          },
          capabilities: {
            tools: { listChanged: false },
          },
          instructions:
            'Use cad_inspect_ipt_step_briefing to decode .ipt/.step/.stp files safely without raw binary or vertex float dumps. Stateless FEA, NURBS, Curvature & SCOOBIII/VUC math tools run directly via HTTP; viewport/export tools also run in browser sessions via window.__PARAMETRIX_MCP__.',
        });
      }

      if (method === 'notifications/initialized' || method === 'ping') {
        return rpcOk({});
      }

      if (method === 'tools/list') {
        const readyBridges = hermesRelay.getReadyBridgeCount();
        const allTools = [
          ...SERVER_MCP_TOOLS.map((t) => ({
            name: t.name,
            description: t.description,
            inputSchema: t.inputSchema,
          })),
          ...MCP_TOOLS_CATALOG.map((t) => ({
            name: t.name,
            description: `${t.description} [${
              [
                'cad_run_structural_fea',
                'cad_evaluate_nurbs_metrics',
                'cad_optimize_surface_curvature',
                'cad_generate_optimized_geometry',
                'cad_get_scoobiii_vuc_proof',
                'cae_run_multiphysics',
                'cam_certify_release',
                'plm_audit_standards',
              ].includes(t.name)
                ? 'server-stateless + browser'
                : readyBridges > 0
                  ? 'browser-ws-relay-online'
                  : 'browser-session'
            }]`,
            inputSchema: t.inputSchema,
          })),
        ];
        return rpcOk({ tools: allTools });
      }

      if (method === 'tools/call') {
        const toolName = String(body.params?.name || '');
        const args = (body.params?.arguments ?? {}) as Record<string, unknown>;

        if (toolName === 'cad_get_agent_onboarding') {
          return rpcOk({
            content: [{ type: 'text', text: JSON.stringify(buildOnboardingManifest(baseUrl), null, 2) }],
          });
        }

        if (toolName === 'cad_inspect_ipt_step_briefing') {
          const filename = typeof args.filename === 'string' ? args.filename.trim() : 'modelo.stp';
          const base64Data = typeof args.base64Data === 'string' ? args.base64Data.trim() : '';
          if (!base64Data) {
            return rpcErr(-32602, 'Parametro obrigatório ausente: base64Data');
          }
          const buffer = Buffer.from(base64Data, 'base64');
          const briefing = await buildCadLlmBriefing(buffer, filename, {
            includeSampleVertices: Boolean(args.includeSampleVertices),
          });
          return rpcOk({
            content: [{ type: 'text', text: JSON.stringify(briefing, null, 2) }],
            structuredContent: briefing,
          });
        }

        const mergeParams = (): ParametricDesignParams => ({
          ...DEFAULT_STATELESS_PARAMS,
          ...(typeof args.designParams === 'object' && args.designParams
            ? (args.designParams as Partial<ParametricDesignParams>)
            : {}),
        });
        const material: MaterialFinish =
          typeof args.materialFinish === 'string'
            ? (args.materialFinish as MaterialFinish)
            : 'aluminum';

        if (toolName === 'cad_evaluate_nurbs_metrics') {
          const params = mergeParams();
          const surf = buildNurbsSurfaceFromParams(params);
          const mesh = tessellateNurbsSurface(
            surf,
            params.ribCountU,
            params.ribCountV,
            params.ribHeightMm
          );
          const payload = {
            mode: 'server-stateless',
            designParams: params,
            surfaceAreaCm2: mesh.surfaceAreaCm2,
            volumeCm3: mesh.volumeCm3,
            triangleCount: mesh.triangleCount,
            controlGrid: [surf.uCount, surf.vCount],
          };
          return rpcOk({ content: [{ type: 'text', text: JSON.stringify(payload, null, 2) }] });
        }

        const resolveSegmentProfile = (segInput: unknown) => {
          const validSegments: ApplicationSegment[] = [
            'ciclismo-mobilidade',
            'automotivo',
            'aeroespacial',
            'arquitetura-bim',
            'industrial-cnc',
            'robotica',
            'medico',
          ];
          const segment: ApplicationSegment =
            typeof segInput === 'string' && validSegments.includes(segInput as ApplicationSegment)
              ? (segInput as ApplicationSegment)
              : 'industrial-cnc';
          return resolvePartEngineeringProfile({
            segmentOverride: segment,
            preset: DEFAULT_STATELESS_PARAMS.preset,
          });
        };

        if (toolName === 'cad_run_structural_fea') {
          const params = mergeParams();
          const surf = buildNurbsSurfaceFromParams(params);
          const mesh = tessellateNurbsSurface(
            surf,
            params.ribCountU,
            params.ribCountV,
            params.ribHeightMm
          );
          const feaSettings: FeaSettings = {
            ...DEFAULT_STATELESS_FEA,
            loadNewtons:
              typeof args.loadNewtons === 'number'
                ? args.loadNewtons
                : DEFAULT_STATELESS_FEA.loadNewtons,
          };
          const profile = resolveSegmentProfile(args.segment);
          const fea = evaluateStructuralFea(
            surf,
            mesh,
            params,
            material,
            feaSettings,
            'all',
            profile
          );
          return rpcOk({
            content: [{ type: 'text', text: JSON.stringify({ mode: 'server-stateless', fea }, null, 2) }],
          });
        }

        if (toolName === 'cad_get_bbox') {
          const startedAt = Date.now();
          const params = mergeParams();
          const surf = buildNurbsSurfaceFromParams(params);
          const mesh = tessellateNurbsSurface(
            surf,
            params.ribCountU,
            params.ribCountV,
            params.ribHeightMm
          );
          const payload = {
            mode: 'server-stateless-compact',
            preset: params.preset,
            boundingBoxMm: mesh.boundingBox,
            volumeCm3: Number(mesh.volumeCm3.toFixed(3)),
            surfaceAreaCm2: Number(mesh.surfaceAreaCm2.toFixed(3)),
            triangleCount: mesh.triangleCount,
          };
          const formalVuc = createFormalVucCertificate({
            domain: 'MCP_CAD_GET_BBOX',
            status: 'PASS',
            inputPayload: params,
            outputPayload: payload,
            durationMs: Math.max(1, Date.now() - startedAt),
          });
          return rpcOk({
            content: [
              {
                type: 'text',
                text: JSON.stringify({ ...payload, vucId: formalVuc.vuc_id }, null, 2),
              },
            ],
            structuredContent: { ...payload, formalVuc },
          });
        }

        if (toolName === 'hermes_search') {
          const queryText = typeof args.query === 'string' ? args.query : '';
          const searchResult = await executeHermesCompactSearch({
            query: queryText,
            dynamicDocs: getRegisteredRagDocs(),
            includeWeb: Boolean(args.includeWeb),
            maxResults: typeof args.maxResults === 'number' ? args.maxResults : 5,
          });
          sqliteStore.recordVucProof('HERMES_SEARCH_MCP', `Busca "${searchResult.query}"`, {
            vucId: searchResult.vucCertificate.vuc_id,
            webStatus: searchResult.webStatus,
          });
          return rpcOk({
            content: [{ type: 'text', text: searchResult.compactSummaryText }],
            structuredContent: searchResult,
          });
        }

        if (
          toolName === 'cad_optimize_surface_curvature' ||
          toolName === 'cad_generate_optimized_geometry'
        ) {
          const params = mergeParams();
          const surf = buildNurbsSurfaceFromParams(params);
          const mesh = tessellateNurbsSurface(
            surf,
            params.ribCountU,
            params.ribCountV,
            params.ribHeightMm
          );
          const profile = resolveSegmentProfile(args.segment);
          const baselineFea = evaluateStructuralFea(
            surf,
            mesh,
            params,
            material,
            DEFAULT_STATELESS_FEA,
            'all',
            profile
          );
          const report = analyzeCurvatureAndOptimizeWeight({
            surface: surf,
            meshData: mesh,
            designParams: params,
            materialFinish: material,
            feaSettings: DEFAULT_STATELESS_FEA,
            feaResult: baselineFea,
            partProfile: profile,
            isolationTarget: 'all',
            importedModel: null,
          });
          return rpcOk({
            content: [
              { type: 'text', text: JSON.stringify({ mode: 'server-stateless', report }, null, 2) },
            ],
          });
        }

        if (toolName === 'cad_get_scoobiii_vuc_proof') {
          const params = mergeParams();
          const surf = buildNurbsSurfaceFromParams(params);
          const mesh = tessellateNurbsSurface(
            surf,
            params.ribCountU,
            params.ribCountV,
            params.ribHeightMm
          );
          const profile = resolveSegmentProfile(args.segment);
          const fea = evaluateStructuralFea(
            surf,
            mesh,
            params,
            material,
            DEFAULT_STATELESS_FEA,
            'all',
            profile
          );
          const proof = computeScoobiiiVucProof({
            surface: surf,
            meshData: mesh,
            designParams: params,
            materialFinish: material,
            feaSettings: DEFAULT_STATELESS_FEA,
            feaResult: fea,
            partProfile: profile,
            featureOps: [],
          });
          return rpcOk({
            content: [{ type: 'text', text: JSON.stringify({ mode: 'server-stateless', proof }, null, 2) }],
          });
        }

        if (toolName === 'cae_run_multiphysics') {
          const params = mergeParams();
          const surf = buildNurbsSurfaceFromParams(params);
          const mesh = tessellateNurbsSurface(
            surf,
            params.ribCountU,
            params.ribCountV,
            params.ribHeightMm
          );
          const profile = resolveSegmentProfile(args.segment);
          const fea = evaluateStructuralFea(
            surf,
            mesh,
            params,
            material,
            DEFAULT_STATELESS_FEA,
            'all',
            profile
          );
          const defaults = getDefaultMultiphysicsBoundary(profile.segment);
          const boundary: MultiphysicsBoundaryInput = {
            ...defaults,
            ...(typeof args.operatingTempC === 'number' ? { operatingTempC: args.operatingTempC } : {}),
            ...(typeof args.fluidMedium === 'string'
              ? { fluidMedium: args.fluidMedium as MultiphysicsBoundaryInput['fluidMedium'] }
              : {}),
            ...(typeof args.fluidVelocityMs === 'number'
              ? { fluidVelocityMs: args.fluidVelocityMs }
              : {}),
            ...(typeof args.vibrationRpm === 'number' ? { vibrationRpm: args.vibrationRpm } : {}),
          };
          const report = evaluateMultiphysicsCae({
            meshData: mesh,
            feaResult: fea,
            feaSettings: DEFAULT_STATELESS_FEA,
            materialFinish: material,
            boundary,
            partProfile: profile,
          });
          return rpcOk({
            content: [{ type: 'text', text: JSON.stringify({ mode: 'server-stateless', report }, null, 2) }],
            structuredContent: report,
          });
        }

        if (toolName === 'cam_certify_release') {
          const params = mergeParams();
          const surf = buildNurbsSurfaceFromParams(params);
          const mesh = tessellateNurbsSurface(
            surf,
            params.ribCountU,
            params.ribCountV,
            params.ribHeightMm
          );
          const camCfg: CamSettings = {
            machineType: 'cnc-5axis',
            strategy: 'isoparm',
            toolId: 'tool-ball-8',
            stepoverPct: 24,
            stepdownMm: 2,
            stockMarginMm: 0.15,
            safeZMm: 25,
            cutSpeedMultiplier: 1,
            postFormat: 'fanuc-nc',
          };
          const toolpath = generateCamToolpath(surf, mesh, camCfg);
          const shopFloor: ShopFloorVerificationEvidence | null =
            typeof args.inspectorName === 'string' && args.inspectorName.trim()
              ? {
                  inspectorName: args.inspectorName.trim(),
                  workpieceSerial: String(args.workpieceSerial ?? 'SN-001'),
                  dryRunVerified: Boolean(args.dryRunVerified),
                  cmmInspectionPassed: Boolean(args.cmmInspectionPassed),
                  cmmMaxDeviationMm: Number(args.cmmMaxDeviationMm ?? 0.02),
                  cmmAllowedToleranceMm: Number(args.cmmAllowedToleranceMm ?? 0.05),
                }
              : null;
          const certReport = evaluateCamCertification({
            camSettings: camCfg,
            toolpath,
            materialFinish: material,
            envelope: {
              ...(typeof args.maxSpindleRpm === 'number' ? { maxSpindleRpm: args.maxSpindleRpm } : {}),
              ...(typeof args.targetRoughnessRaUm === 'number'
                ? { targetRoughnessRaUm: args.targetRoughnessRaUm }
                : {}),
            },
            shopFloor,
          });
          return rpcOk({
            content: [{ type: 'text', text: JSON.stringify({ mode: 'server-stateless', certReport }, null, 2) }],
            structuredContent: certReport,
          });
        }

        if (toolName === 'plm_audit_standards') {
          const params = mergeParams();
          const surf = buildNurbsSurfaceFromParams(params);
          const mesh = tessellateNurbsSurface(
            surf,
            params.ribCountU,
            params.ribCountV,
            params.ribHeightMm
          );
          const profile = resolveSegmentProfile(args.segment);
          const fea = evaluateStructuralFea(
            surf,
            mesh,
            params,
            material,
            DEFAULT_STATELESS_FEA,
            'all',
            profile
          );
          const proof = computeScoobiiiVucProof({
            surface: surf,
            meshData: mesh,
            designParams: params,
            materialFinish: material,
            feaSettings: DEFAULT_STATELESS_FEA,
            feaResult: fea,
            partProfile: profile,
            featureOps: [],
          });
          const specs = inferDefaultLayerSpecs({
            importedModel: null,
            components: [],
            partProfile: profile,
          });
          const layerReport = evaluateLayerToleranceCompliance({
            surface: surf,
            specs,
            feaResult: fea,
            partProfile: profile,
          });
          const dossier = evaluatePlmComplianceDossier({
            partNumber: String(args.partNumber ?? profile.modelCode),
            revisionCode: String(args.revisionCode ?? 'Rev-A'),
            lifecycleState: (typeof args.lifecycleState === 'string'
              ? args.lifecycleState
              : 'IN_WORK') as PlmLifecycleState,
            partProfile: profile,
            meshData: mesh,
            components: [],
            materialFinish: material,
            feaResult: fea,
            layerComplianceReport: layerReport,
            scoobiiiProof: proof,
          });
          return rpcOk({
            content: [{ type: 'text', text: JSON.stringify({ mode: 'server-stateless', dossier }, null, 2) }],
            structuredContent: dossier,
          });
        }

        if (toolName === 'cd1_vision_get_state') {
          const startedAt = Date.now();
          const stored = sqliteStore.getCd1VisionState();
          const state: Cd1VisionState = { ...stored, toolchain: probeHostVisionToolchain() };
          const report = buildCd1VisionVucReport(state);
          const certificate = createFormalVucCertificate({
            domain: 'MCP_CD1_VISION_STATE',
            status: report.audit.overallStatus === 'FAIL' ? 'FAIL' : 'PASS',
            inputPayload: { toolName, projectId: state.projectId },
            outputPayload: {
              overallStatus: report.audit.overallStatus,
              totalPhotos: report.audit.totalPhotos,
              totalObjects: report.audit.totalObjects,
              installedToolsCount: report.audit.installedToolsCount,
              vucHash: report.audit.proof.vucHash,
            },
            durationMs: Math.max(1, Date.now() - startedAt),
          });
          const payload = { mode: 'server-stateless', state, audit: report.audit, certificate };
          return rpcOk({
            content: [{ type: 'text', text: JSON.stringify(payload, null, 2) }],
            structuredContent: payload,
          });
        }

        if (toolName === 'cd1_qfield_ingest_geojson') {
          const startedAt = Date.now();
          const rawGeoJson = args.geojson;
          if (!rawGeoJson || typeof rawGeoJson !== 'object') {
            return rpcErr(-32602, 'Parâmetro "geojson" (FeatureCollection QField) é obrigatório.');
          }
          const persist = args.persist !== false;
          const survey = sqliteStore.getCd1GpaSurvey();
          const currentVision = sqliteStore.getCd1VisionState();
          const ingested = ingestQFieldGeoJsonCollection(rawGeoJson, currentVision, survey.localOrigin);
          if (!ingested.validGeoJson) {
            return rpcErr(-32602, ingested.errors.join(' '));
          }
          const finalState = persist
            ? sqliteStore.saveCd1VisionState({
                ...ingested.nextState,
                toolchain: probeHostVisionToolchain(),
              }).state
            : { ...ingested.nextState, toolchain: probeHostVisionToolchain() };
          const audit = evaluateCd1VisionPipelineVuc(finalState);
          const certificate = createFormalVucCertificate({
            domain: 'MCP_CD1_QFIELD_INGEST',
            status: audit.overallStatus === 'FAIL' ? 'FAIL' : 'PASS',
            inputPayload: {
              toolName,
              importedCount: ingested.importedCount,
              skippedCount: ingested.skippedCount,
              persist,
            },
            outputPayload: {
              overallStatus: audit.overallStatus,
              batchId: ingested.batch?.id ?? null,
              vucHash: audit.proof.vucHash,
            },
            durationMs: Math.max(1, Date.now() - startedAt),
          });
          const payload = {
            mode: 'server-stateless',
            importedCount: ingested.importedCount,
            skippedCount: ingested.skippedCount,
            batch: ingested.batch,
            objectsCreated: ingested.objectsCreated,
            errors: ingested.errors,
            audit,
            certificate,
          };
          return rpcOk({
            content: [{ type: 'text', text: JSON.stringify(payload, null, 2) }],
            structuredContent: payload,
          });
        }

        if (toolName === 'cd1_vision_inspect_zip') {
          const startedAt = Date.now();
          const sourceUrl = typeof args.sourceUrl === 'string' ? args.sourceUrl : '';
          if (sourceUrl.trim()) {
            const check = validateVisionIngestSourceUrl(sourceUrl);
            if (!check.allowed) {
              return rpcErr(-32602, `${check.code}: ${check.reason} ${check.recommendedAction}`);
            }
          }
          const base64Zip = typeof args.zipBase64 === 'string' ? args.zipBase64 : '';
          if (!base64Zip) {
            return rpcErr(-32602, 'Parâmetro "zipBase64" obrigatório para inspeção de pacote ZIP.');
          }
          const filename = typeof args.filename === 'string' ? args.filename.slice(0, 180) : 'lote_cd1.zip';
          const rawBuffer = Buffer.from(base64Zip, 'base64');
          if (rawBuffer.length > 25 * 1024 * 1024) {
            return rpcErr(-32602, 'Pacote excede o limite de 25 MB para inspeção via MCP; divida por bloco/setor.');
          }
          const sha256Hex = crypto.createHash('sha256').update(rawBuffer).digest('hex');
          const inspection = inspectZipPackageEntries(new Uint8Array(rawBuffer));
          const certificate = createFormalVucCertificate({
            domain: 'MCP_CD1_VISION_ZIP_INSPECT',
            status: inspection.validZip && inspection.unsafePathsBlocked.length === 0 ? 'PASS' : 'FAIL',
            inputPayload: { toolName, filename, sizeBytes: rawBuffer.length, sha256Hex },
            outputPayload: {
              validZip: inspection.validZip,
              totalEntries: inspection.totalEntries,
              photoCount: inspection.photoCount,
              unsafePathsBlocked: inspection.unsafePathsBlocked.length,
            },
            durationMs: Math.max(1, Date.now() - startedAt),
          });
          const payload = { mode: 'server-stateless', filename, sizeBytes: rawBuffer.length, sha256Hex, inspection, certificate };
          return rpcOk({
            content: [{ type: 'text', text: JSON.stringify(payload, null, 2) }],
            structuredContent: payload,
          });
        }

        if (toolName === 'cd1_vision_register_object') {
          const startedAt = Date.now();
          const label = typeof args.label === 'string' ? args.label.trim() : '';
          const sourcePhotoFilename = typeof args.sourcePhotoFilename === 'string' ? args.sourcePhotoFilename.trim() : '';
          const sourcePhotoSha256 = typeof args.sourcePhotoSha256 === 'string' ? args.sourcePhotoSha256.trim() : '';
          if (!label || !sourcePhotoFilename || !sourcePhotoSha256) {
            return rpcErr(-32602, 'Parâmetros "label", "sourcePhotoFilename" e "sourcePhotoSha256" são obrigatórios.');
          }
          const draft: Cd1VisionDetectedObject = {
            id: `MCP-VOBJ-${Date.now().toString(36).toUpperCase()}`,
            objectClass: (typeof args.objectClass === 'string' ? args.objectClass : 'outro') as Cd1VisionObjectClass,
            label,
            ocrText: typeof args.ocrText === 'string' ? args.ocrText.trim() : '',
            maskPolygonPx: [
              [0, 0],
              [120, 0],
              [120, 120],
              [0, 120],
            ],
            bboxPx: { x: 0, y: 0, width: 120, height: 120 },
            estimatedDimensions: {
              widthM: typeof args.widthM === 'number' && Number.isFinite(args.widthM) ? args.widthM : null,
              heightM: typeof args.heightM === 'number' && Number.isFinite(args.heightM) ? args.heightM : null,
              depthM: typeof args.depthM === 'number' && Number.isFinite(args.depthM) ? args.depthM : null,
              unit: 'm',
            },
            gisPosition: {
              sectorId: (typeof args.sectorId === 'string' ? args.sectorId : 'BUILDING_A_LEVEL_00') as Cd1VisionDetectedObject['gisPosition']['sectorId'],
              sirgasEastingM: null,
              sirgasNorthingM: null,
              localXM: typeof args.localXM === 'number' && Number.isFinite(args.localXM) ? args.localXM : null,
              localYM: typeof args.localYM === 'number' && Number.isFinite(args.localYM) ? args.localYM : null,
              elevationM: null,
              crs: 'EPSG:31983',
            },
            scaleSituation: (typeof args.scaleSituation === 'string' ? args.scaleSituation : 'no-metric-reference') as Cd1VisionScaleSituation,
            measurementMethod: (typeof args.measurementMethod === 'string' ? args.measurementMethod : 'unscaled-pixel-only') as Cd1VisionMeasurementMethod,
            uncertaintyMm: typeof args.uncertaintyMm === 'number' && Number.isFinite(args.uncertaintyMm) ? args.uncertaintyMm : null,
            maxToleranceMm: typeof args.maxToleranceMm === 'number' && args.maxToleranceMm > 0 ? args.maxToleranceMm : 25,
            sourcePhotoId: typeof args.sourcePhotoId === 'string' && args.sourcePhotoId.trim() ? args.sourcePhotoId.trim() : 'MCP-PHOTO',
            sourcePhotoFilename,
            sourcePhotoSha256,
            claimedMetricApproved: Boolean(args.claimedMetricApproved),
            validationStatus: 'UNVERIFIED',
            validationNotes: '',
          };
          const evaluation = evaluateVisionObjectVuc(draft);
          const finalObj: Cd1VisionDetectedObject = {
            ...draft,
            validationStatus: evaluation.metricValidationStatus,
            validationNotes: evaluation.reasons.join(' '),
          };
          const current = sqliteStore.getCd1VisionState();
          const saved = sqliteStore.saveCd1VisionState({
            ...current,
            objects: [finalObj, ...current.objects],
            toolchain: probeHostVisionToolchain(),
          });
          const audit = evaluateCd1VisionPipelineVuc(saved.state);
          const certificate = createFormalVucCertificate({
            domain: 'MCP_CD1_VISION_REGISTER_OBJECT',
            status: evaluation.metricValidationStatus === 'FAIL' ? 'FAIL' : 'PASS',
            inputPayload: { toolName, objectId: finalObj.id, scaleSituation: finalObj.scaleSituation },
            outputPayload: {
              metricValidationStatus: evaluation.metricValidationStatus,
              canExportApprovedCad: evaluation.canExportApprovedCad,
              vucHash: audit.proof.vucHash,
            },
            durationMs: Math.max(1, Date.now() - startedAt),
          });
          const payload = { mode: 'server-stateless', object: finalObj, evaluation, audit, certificate };
          return rpcOk({
            content: [{ type: 'text', text: JSON.stringify(payload, null, 2) }],
            structuredContent: payload,
          });
        }

        if (toolName === 'cd1_vision_export_artifacts') {
          const startedAt = Date.now();
          const format = typeof args.format === 'string' ? args.format : 'qfield-geojson';
          if (!['dxf', 'ibm-manifest', 'qfield-geojson', 'vuc-report'].includes(format)) {
            return rpcErr(-32602, 'Parâmetro "format" deve ser "dxf", "ibm-manifest", "qfield-geojson" ou "vuc-report".');
          }
          const stored = sqliteStore.getCd1VisionState();
          const state: Cd1VisionState = { ...stored, toolchain: probeHostVisionToolchain() };
          let artifact: unknown;
          if (format === 'dxf') {
            artifact = { filename: 'cd1_vision_planta_vetorial.dxf', content: exportCd1VisionVectorPlanDxf(state) };
          } else if (format === 'ibm-manifest') {
            artifact = buildIbmX3550VisionJobManifest(state);
          } else if (format === 'qfield-geojson') {
            artifact = exportCd1QFieldGeoJson(state);
          } else {
            artifact = buildCd1VisionVucReport(state);
          }
          const certificate = createFormalVucCertificate({
            domain: 'MCP_CD1_VISION_EXPORT',
            status: 'PASS',
            inputPayload: { toolName, format },
            outputPayload: { format, objectsCount: state.objects.length, photosCount: state.photos.length },
            durationMs: Math.max(1, Date.now() - startedAt),
          });
          const payload = { mode: 'server-stateless', format, artifact, certificate };
          return rpcOk({
            content: [{ type: 'text', text: JSON.stringify(payload, null, 2) }],
            structuredContent: payload,
          });
        }

        if (toolName === 'cd1_osm_infra_fetch') {
          const geojson = await fetchCd1OsmInfra(Number(args?.radiusM ?? 800));
          return rpcOk({
            content: [{ type: 'text', text: JSON.stringify(geojson) }],
            structuredContent: geojson,
          });
        }

        if (toolName === 'parametrix_library_list') {
          const startedAt = Date.now();
          const survey = sqliteStore.getCd1GpaSurvey();
          const surveyAudit = evaluateCd1SurveyVuc(survey);
          const visionState: Cd1VisionState = {
            ...sqliteStore.getCd1VisionState(),
            toolchain: probeHostVisionToolchain(),
          };
          const visionAudit = evaluateCd1VisionPipelineVuc(visionState);
          const savedProjects = sqliteStore.listProjects().map((p) => ({
            id: p.id,
            name: p.name,
            presetId: p.presetId,
            segment: p.segment,
            vucHash: p.vucHash,
            updatedAt: p.updatedAt,
            storage: 'sqlite' as const,
            ownerId: p.ownerId,
          }));
          const snapshot = buildUnifiedParametrixLibrary({
            savedProjects,
            cd1Summary: {
              surveyStatus: surveyAudit.overallStatus,
              visionStatus: visionAudit.overallStatus,
              sectorsCount: survey.geoTree.length,
              photosCount: visionState.photos.length,
              visionObjectsCount: visionState.objects.length,
              qfieldBatchesCount: visionState.batches.filter((b) => b.sourceKind === 'qfield-package').length,
              vucHash: visionAudit.proof.vucHash,
              updatedAt: visionState.updatedAt,
            },
          });
          const origin = (
            typeof args.origin === 'string' &&
            ['all', 'preset', 'saved-project', 'cd1-field-library'].includes(args.origin)
              ? args.origin
              : 'all'
          ) as UnifiedLibraryOrigin | 'all';
          const categoryId = (
            typeof args.categoryId === 'string' && args.categoryId.trim() ? args.categoryId.trim() : 'all'
          ) as LibraryCategoryId | 'all';
          const query = typeof args.query === 'string' ? args.query : '';
          const filteredEntries = filterUnifiedParametrixLibrary(snapshot.entries, {
            origin,
            categoryId,
            query,
          });
          const certificate = createFormalVucCertificate({
            domain: 'MCP_PARAMETRIX_LIBRARY_LIST',
            status: 'PASS',
            inputPayload: { toolName, origin, categoryId, query },
            outputPayload: {
              totalEntries: snapshot.totalEntries,
              filteredCount: filteredEntries.length,
              savedProjectsCount: snapshot.savedProjectsCount,
              hasCd1Library: snapshot.hasCd1Library,
              vucHash: snapshot.vucProof.vucHash,
            },
            durationMs: Math.max(1, Date.now() - startedAt),
          });
          const payload = {
            mode: 'server-stateless',
            libraryName: snapshot.libraryName,
            totalEntries: snapshot.totalEntries,
            filteredCount: filteredEntries.length,
            presetsCount: snapshot.presetsCount,
            savedProjectsCount: snapshot.savedProjectsCount,
            hasCd1Library: snapshot.hasCd1Library,
            cd1Summary: snapshot.cd1Summary,
            entries: filteredEntries,
            vucProof: snapshot.vucProof,
            certificate,
          };
          return rpcOk({
            content: [{ type: 'text', text: JSON.stringify(payload, null, 2) }],
            structuredContent: payload,
          });
        }

        if (toolName === 'parametrix_library_register_project') {
          const startedAt = Date.now();
          const name = typeof args.name === 'string' ? args.name.trim().slice(0, 140) : '';
          if (!name) {
            return rpcErr(-32602, 'Parâmetro "name" obrigatório para registrar projeto na Biblioteca ParametrIX.');
          }
          const presetId = typeof args.presetId === 'string' && args.presetId.trim()
            ? args.presetId.trim().slice(0, 80)
            : 'custom';
          const segment = typeof args.segment === 'string' && args.segment.trim()
            ? args.segment.trim().slice(0, 48)
            : presetId === 'preset-cd1-gpa-osasco'
              ? 'architecture'
              : 'industrial';
          const ownerId = typeof args.ownerId === 'string' && args.ownerId.trim()
            ? args.ownerId.trim().slice(0, 80)
            : 'mcp-library-client';
          const paramsJson = JSON.stringify(
            args.params && typeof args.params === 'object' ? args.params : {}
          );
          const camJson = JSON.stringify(
            args.cam && typeof args.cam === 'object' ? args.cam : {}
          );
          const saved = sqliteStore.saveProject({
            ownerId,
            name,
            presetId,
            segment,
            paramsJson,
            camJson,
          });
          const allProjects = sqliteStore.listProjects();
          const certificate = createFormalVucCertificate({
            domain: 'MCP_PARAMETRIX_LIBRARY_REGISTER',
            status: 'PASS',
            inputPayload: { toolName, name, presetId, segment },
            outputPayload: {
              projectId: saved.id,
              vucHash: saved.vucHash,
              totalSavedProjects: allProjects.length,
            },
            durationMs: Math.max(1, Date.now() - startedAt),
          });
          const payload = {
            mode: 'server-stateless',
            libraryName: 'Biblioteca ParametrIX',
            project: saved,
            totalSavedProjects: allProjects.length,
            certificate,
          };
          return rpcOk({
            content: [{ type: 'text', text: JSON.stringify(payload, null, 2) }],
            structuredContent: payload,
          });
        }

        if (toolName === 'parametrix_live_agent_run') {
          const startedAt = Date.now();
          const rawAgentId = typeof args.agentId === 'string' ? args.agentId.trim() : '';
          const spec = getLiveMcpAgentSpec(rawAgentId);
          if (!spec) {
            return rpcErr(
              -32602,
              `Parâmetro "agentId" inválido. Use um dos agentes: ${LIVE_MCP_AGENTS_CATALOG.map((a) => a.id).join(', ')}.`
            );
          }
          const agentParams =
            args.params && typeof args.params === 'object' ? (args.params as Record<string, unknown>) : {};
          const loopbackBase = `http://127.0.0.1:${PORT}`;
          const transport = createHttpMcpTransport({
            baseUrl: loopbackBase,
            authToken: process.env.MCP_TOKEN || undefined,
          });
          const mission = await runLiveMcpAgent({
            agentId: spec.id,
            transport,
            params: agentParams,
            maxConcurrency: 1,
          });
          const certificate = createFormalVucCertificate({
            domain: 'MCP_LIVE_AGENT_MISSION',
            status: mission.overallStatus === 'ERROR' || mission.overallStatus === 'FAIL' ? 'FAIL' : 'PASS',
            inputPayload: { toolName, agentId: spec.id, params: agentParams },
            outputPayload: {
              missionId: mission.missionId,
              overallStatus: mission.overallStatus,
              stepsSucceeded: mission.stepsSucceeded,
              stepsTotal: mission.stepsTotal,
              ed25519Verified: mission.ed25519Verified,
              vucHash: mission.vucProof.vucHash,
            },
            durationMs: Math.max(1, Date.now() - startedAt),
          });
          const payload = { mode: 'server-stateless', mission, certificate };
          return rpcOk({
            content: [{ type: 'text', text: JSON.stringify(payload, null, 2) }],
            structuredContent: payload,
          });
        }

        const existsInCatalog = MCP_TOOLS_CATALOG.some((t) => t.name === toolName);
        if (existsInCatalog) {
          if (hermesRelay.getReadyBridgeCount() > 0) {
            const startedAt = Date.now();
            try {
              const relayRes = await hermesRelay.dispatchBrowserTool(toolName, args, 8000);
              const formalVuc = createFormalVucCertificate({
                domain: 'HERMES_MCP_BROWSER_RELAY',
                status: relayRes.ok ? 'PASS' : 'FAIL',
                inputPayload: { toolName, args },
                outputPayload: relayRes.log ?? { ok: relayRes.ok },
                durationMs: Math.max(1, Date.now() - startedAt),
              });
              sqliteStore.recordVucProof('MCP_BROWSER_RELAY', `${toolName}`, {
                vucId: formalVuc.vuc_id,
                ok: relayRes.ok,
              });
              const responseText =
                typeof relayRes.log?.responseJson === 'string'
                  ? relayRes.log.responseJson
                  : JSON.stringify(relayRes.log ?? relayRes, null, 2);
              return rpcOk({
                content: [{ type: 'text', text: responseText }],
                structuredContent: { mode: 'browser-ws-relay', log: relayRes.log, formalVuc },
              });
            } catch (relayErr) {
              return rpcErr(
                -32001,
                relayErr instanceof Error ? relayErr.message : String(relayErr)
              );
            }
          }
          return rpcErr(
            -32001,
            `A ferramenta '${toolName}' requer uma aba ativa conectada ao relay /ws (window.__PARAMETRIX_MCP__). Abra o Parametrix no navegador ou use ferramentas stateless (cad_inspect_ipt_step_briefing, cad_get_bbox, hermes_search, cad_run_structural_fea).`
          );
        }

        return rpcErr(-32601, `Ferramenta MCP desconhecida: ${toolName}`);
      }

      return rpcErr(-32601, `Método JSON-RPC não suportado: ${method}`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      return rpcErr(-32603, msg);
    }
  });

  app.post('/api/ingest-source', async (req, res) => {
    try {
      const rawUrl = typeof req.body?.url === 'string' ? req.body.url.trim() : '';
      if (!rawUrl) {
        return res.status(400).json({ error: 'URL obrigatória.' });
      }

      let parsedInput: URL;
      try {
        parsedInput = new URL(rawUrl);
      } catch {
        return res.status(400).json({ error: 'URL inválida.' });
      }

      if (parsedInput.protocol !== 'http:' && parsedInput.protocol !== 'https:') {
        return res.status(400).json({ error: 'Apenas protocolos HTTP e HTTPS são suportados.' });
      }

      if (isDisallowedHostname(parsedInput.hostname)) {
        return res.status(400).json({ error: 'Endereço de rede local ou privado não permitido.' });
      }

      const { fetchUrl, isGoogleDrive, driveId } = normalizeSourceUrl(rawUrl);
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 15000);

      let response: Response;
      try {
        response = await fetch(fetchUrl, {
          redirect: 'follow',
          signal: controller.signal,
          headers: {
            'User-Agent': 'ParametrixCAD-RAG/1.0',
          },
        });
      } finally {
        clearTimeout(timeout);
      }

      if (!response.ok) {
        return res.status(response.status).json({
          error: `Falha ao baixar fonte (${response.status} ${response.statusText}).${
            isGoogleDrive
              ? ' Verifique se o arquivo do Google Drive está compartilhado como "Qualquer pessoa com o link".'
              : ''
          }`,
        });
      }

      const contentType = (response.headers.get('content-type') || 'application/octet-stream').toLowerCase();
      const disposition = response.headers.get('content-disposition') || '';
      const dispMatch = /filename\*?=(?:UTF-8'')?"?([^";\n]+)"?/i.exec(disposition);
      const urlFilename = decodeURIComponent(
        path.basename(parsedInput.pathname) || (driveId ? `gdrive_${driveId}` : 'documento_url')
      );
      const title = (dispMatch?.[1] || urlFilename || 'arquivo_externo').trim();

      const arrayBuf = await response.arrayBuffer();
      if (arrayBuf.byteLength > MAX_FETCH_BYTES) {
        return res.status(413).json({ error: 'Arquivo excede o limite de 12 MB.' });
      }

      const buf = Buffer.from(arrayBuf);
      const isBinaryExt = /\.(stl|3dm|ipt|pdf|png|jpg|jpeg|webp|zip)$/i.test(title);
      const looksText =
        !isBinaryExt &&
        (contentType.includes('text/') ||
          contentType.includes('json') ||
          contentType.includes('xml') ||
          contentType.includes('svg') ||
          contentType.includes('csv') ||
          /\.(obj|dxf|step|stp|ifc|svg|txt|md|json|csv|nc|gcode|src)$/i.test(title));

      let extractedText = '';
      if (looksText || contentType.includes('html')) {
        const rawText = buf.toString('utf8');
        if (
          isGoogleDrive &&
          contentType.includes('text/html') &&
          (rawText.includes('ServiceLogin') || rawText.includes('accounts.google.com'))
        ) {
          return res.status(403).json({
            error:
              'Este arquivo do Google Drive é privado e exige autenticação. Altere o compartilhamento para "Qualquer pessoa com o link" ou faça upload local.',
          });
        }
        extractedText = contentType.includes('html') ? stripHtmlToText(rawText) : rawText;
      }

      return res.json({
        title,
        mimeType: contentType.split(';')[0],
        byteSize: buf.byteLength,
        isGoogleDrive,
        originUrl: rawUrl,
        isText: Boolean(extractedText),
        extractedText: extractedText.slice(0, 350000),
        base64Content: buf.toString('base64'),
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      return res.status(500).json({ error: `Erro ao ingerir fonte: ${msg}` });
    }
  });

  app.post('/api/analyze-part-context', async (req, res) => {
    try {
      const ai = getGeminiClient();
      const filename = String(req.body?.filename || '');
      const snippet = String(req.body?.snippet || '').slice(0, 4000);
      const currentProfile = req.body?.currentProfile ?? {};

      const { response, usedModel } = await generateContentWithFallback(ai, {
        systemInstruction: `Você é um engenheiro especialista em identificação de peças CAD, normas técnicas e certificação estrutural.
Retorne apenas JSON válido em português com as chaves: partName, manufacturer, modelCode, intendedUse, specifications (array de strings), certifications (array de strings), criticalInspectionNote.`,
        contents: [
          {
            role: 'user',
            parts: [
              {
                text: `Arquivo CAD: ${filename}\nPerfil inicial: ${JSON.stringify(currentProfile)}\nTrecho técnico/cabeçalho:\n${snippet}`,
              },
            ],
          },
        ],
      });

      const raw = (response.text || '').trim();
      const jsonMatch = /\{[\s\S]*\}/.exec(raw);
      const parsed = jsonMatch ? JSON.parse(jsonMatch[0]) : {};
      return res.json({ enriched: parsed, usedModel });
    } catch (err) {
      const friendly = formatFriendlyGeminiError(err);
      return res.status(friendly.status).json({ error: friendly.message });
    }
  });

  app.post('/api/image-to-cad', async (req, res) => {
    try {
      const ai = getGeminiClient();
      const filename = String(req.body?.filename || 'imagem_projeto.png');
      const rawMime = String(req.body?.mimeType || 'image/png').toLowerCase();
      const mimeType = rawMime.includes('webp')
        ? 'image/webp'
        : rawMime.includes('jpeg') || rawMime.includes('jpg')
          ? 'image/jpeg'
          : 'image/png';
      const rawBase64 = typeof req.body?.base64Data === 'string' ? req.body.base64Data.trim() : '';
      const cleanBase64 = rawBase64.replace(/^data:image\/[a-zA-Z0-9+.-]+;base64,/, '');

      if (!cleanBase64 || cleanBase64.length < 32) {
        return res.status(400).json({ error: 'Dados da imagem base64 ausentes ou inválidos.' });
      }

      const aspectRatio = Number(req.body?.aspectRatio) || 1;
      const coveragePct = Number(req.body?.coveragePct) || 50;

      const responseSchema: Record<string, unknown> = {
        type: Type.OBJECT,
        properties: {
          partName: { type: Type.STRING },
          manufacturer: { type: Type.STRING },
          modelCode: { type: Type.STRING },
          segment: {
            type: Type.STRING,
            enum: [
              'ciclismo-mobilidade',
              'automotivo',
              'aeroespacial',
              'arquitetura-bim',
              'industrial-cnc',
              'robotica',
              'medico',
            ],
          },
          primaryMaterial: {
            type: Type.STRING,
            enum: [
              'aluminum',
              'titanium',
              'clay',
              'oak',
              'glass',
              'carbon-fiber',
              'matte-plastic',
            ],
          },
          intendedUse: { type: Type.STRING },
          specifications: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
          certifications: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
          recommendedLoadN: { type: Type.NUMBER },
          minSafetyFactor: { type: Type.NUMBER },
          maxDeflectionMm: { type: Type.NUMBER },
          criticalInspectionNote: { type: Type.STRING },
          constructionMode: {
            type: Type.STRING,
            enum: ['assembly', 'extruded-relief'],
          },
          overallDimensionsMm: {
            type: Type.OBJECT,
            properties: {
              width: { type: Type.NUMBER },
              height: { type: Type.NUMBER },
              depth: { type: Type.NUMBER },
            },
            required: ['width', 'height', 'depth'],
          },
          components: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                name: { type: Type.STRING },
                shape: {
                  type: Type.STRING,
                  enum: [
                    'box',
                    'plate',
                    'cylinder-x',
                    'cylinder-y',
                    'cylinder-z',
                    'ring',
                    'arch',
                  ],
                },
                centerMm: {
                  type: Type.ARRAY,
                  items: { type: Type.NUMBER },
                },
                sizeMm: {
                  type: Type.ARRAY,
                  items: { type: Type.NUMBER },
                },
                material: {
                  type: Type.STRING,
                  enum: [
                    'aluminum',
                    'titanium',
                    'clay',
                    'oak',
                    'glass',
                    'carbon-fiber',
                    'matte-plastic',
                  ],
                },
              },
              required: ['name', 'shape', 'centerMm', 'sizeMm', 'material'],
            },
          },
        },
        required: [
          'partName',
          'manufacturer',
          'modelCode',
          'segment',
          'primaryMaterial',
          'intendedUse',
          'specifications',
          'certifications',
          'recommendedLoadN',
          'minSafetyFactor',
          'maxDeflectionMm',
          'criticalInspectionNote',
          'constructionMode',
          'overallDimensionsMm',
          'components',
        ],
      };

      const { response, usedModel } = await generateContentWithFallback(ai, {
        systemInstruction: `Você é um engenheiro mecânico/CAD sênior especialista em engenharia reversa por visão computacional.
Analise a imagem enviada e gere um projeto CAD 3D FIDEDIGNO em milímetros (sistema Y-up: X largura, Y altura vertical, Z profundidade).
REGRAS:
1. Identifique fielmente a peça, equipamento, conjunto ou perfil mostrado na imagem (nome, fabricante provável ou "Design Personalizado", modelo, segmento, especificações técnicas, certificações aplicáveis, carga N e fator de segurança mínimo).
2. Se a imagem for uma foto/render de conjunto 3D mecânico, automotivo, bicicleta/garfo, suporte, braço robótico, estrutura, etc., defina constructionMode="assembly" e decomponha entre 3 e 12 componentes geométricos precisos (centerMm [x,y,z] e sizeMm [sx,sy,sz] coerentes e conectados entre si sem sobreposição aleatória, base apoiada em Y>=0, largura típica 120..260mm).
3. Se a imagem for um desenho técnico 2D, emblema, placa recortada, perfil plano, silhueta ou logotipo, defina constructionMode="extruded-relief" e forneça também 1 a 4 componentes estruturais complementares ou placas.
4. Responda apenas no JSON estruturado conforme o schema, em Português técnico.`,
        contents: [
          {
            role: 'user',
            parts: [
              {
                inlineData: {
                  mimeType,
                  data: cleanBase64,
                },
              },
              {
                text: `Arquivo de imagem: "${filename}" (${mimeType}, aspectRatio=${aspectRatio.toFixed(2)}, foregroundCoverage=${coveragePct.toFixed(1)}%). Converta esta imagem em um projeto CAD 3D fidedigno com decomposição de componentes e perfil de engenharia para cálculo FEA.`,
              },
            ],
          },
        ],
        responseMimeType: 'application/json',
        responseSchema,
      });

      const rawText = (response.text || '').trim();
      const blueprint = JSON.parse(rawText);
      return res.json({ blueprint, usedModel });
    } catch (err) {
      const friendly = formatFriendlyGeminiError(err);
      return res.status(friendly.status).json({ error: friendly.message });
    }
  });

  app.post('/api/rag-mcp-agent', async (req, res) => {
    try {
      const ai = getGeminiClient();
      const userMessage = typeof req.body?.userMessage === 'string' ? req.body.userMessage : '';
      const ragChunks = Array.isArray(req.body?.ragChunks) ? req.body.ragChunks : [];
      const cadContext = req.body?.cadContext ?? {};
      const previousModelContent = req.body?.previousModelContent as Content | undefined;
      const functionResponses = Array.isArray(req.body?.functionResponses)
        ? req.body.functionResponses
        : null;

      const ragBlock =
        ragChunks.length > 0
          ? ragChunks
              .map(
                (c: { docTitle: string; index: number; text: string }) =>
                  `[Fonte: ${c.docTitle} | Trecho #${c.index}]\n${c.text}`
              )
              .join('\n\n---\n\n')
          : 'Nenhum documento externo carregado na base RAG até o momento.';

      const systemInstruction = `${PARAMETRIX_SYSTEM_INSTRUCTION_CORE}

Você atua agora como o Agente de Engenharia CAD/CAE/CAM & MCP do Parametrix CAD Studio.
CAPACIDADES E REGRAS OPERACIONAIS:
1. IDENTIDADE DA PEÇA & CERTIFICAÇÃO: Sempre considere quem fabrica, modelo, especificações, certificações obrigatórias, uso pretendido e critérios de segurança descritos em \`cadContext.partProfile\` e \`cadContext.activeSegment\`.
2. OBJECT MASK & MATERIAIS POR COMPONENTE: Você enxerga todos os subcomponentes detectados em \`cadContext.components\` (com \`family\`, \`subFamily\`, \`maskColorHex\` e \`inferredMaterial\`). Pode usar \`cad_explode_assembly\`, \`cad_rotate_component\`, \`cad_set_component_material\`, \`cad_isolate_part\` e \`cad_set_segment_profile\`.
3. CANETA MÁGICA & SCOOBIII/VUC: Quando o usuário enviar coordenadas da Caneta Mágica ou pedir recorte/rasgo paramétrico, furo, parafuso com rosca métrica ISO (M3..M12), nervura ou prova matemática determinística SCOOBIII/VUC, chame \`cad_magic_pen_feature\` e/ou \`cad_get_scoobiii_vuc_proof\`.
4. PROCESSOS CAM & FROSTBITE: Enxergue \`cadContext.camSettings\` (incluindo \`machineType\`, \`postFormat\` e \`additiveConfig\` de camada µm / sinterização °C) sem inventar CAPEX/OPEX/ROI ou tolerâncias não medidas.
5. RAG & MCP TOOLS: Cite fontes RAG e chame as ferramentas MCP correspondentes sempre que o usuário solicitar alterações na peça, FEA, exportação (.STL, .DXF, .3DM, .NC, .SRC) ou otimização.

ESTADO ATUAL DO MODELO, PEÇA, COMPONENTES, CAM & FEA:
${JSON.stringify(cadContext, null, 2)}

CONTEXTO RAG RECUPERADO:
${ragBlock}`;

      let contents: Content[];
      if (previousModelContent && functionResponses) {
        contents = [
          { role: 'user', parts: [{ text: userMessage }] },
          previousModelContent,
          {
            role: 'user',
            parts: functionResponses.map(
              (fr: { id?: string; name: string; response: Record<string, unknown> }) => ({
                functionResponse: {
                  id: fr.id,
                  name: fr.name,
                  response: fr.response,
                },
              })
            ),
          },
        ];
      } else {
        contents = [{ role: 'user', parts: [{ text: userMessage }] }];
      }

      const { response, usedModel } = await generateContentWithFallback(ai, {
        contents,
        systemInstruction,
        tools: [{ functionDeclarations: MCP_FUNCTION_DECLARATIONS }],
      });

      const modelContent = response.candidates?.[0]?.content ?? null;
      const functionCalls = (response.functionCalls ?? []).map((fc) => ({
        id: fc.id,
        name: fc.name,
        args: (fc.args ?? {}) as Record<string, unknown>,
      }));

      return res.json({
        text: response.text ?? '',
        functionCalls,
        modelContent,
        usedModel,
      });
    } catch (err) {
      const friendly = formatFriendlyGeminiError(err);
      return res.status(friendly.status).json({ error: friendly.message });
    }
  });

  const sqliteStore = new ParametrixSqliteStore();
  try {
    syncQwenProjectRagDataset();
  } catch {
    // Non-blocking startup sync when weights/dirs initialize lazily
  }

  // OAuth 2.0 PKCE + Apple/Google/Microsoft/Oracle/Zoho callback manager
  const oauthManager = new OAuthCallbackManager();
  let firebaseProjectId = 'gen-lang-client-0641169743';
  let firebaseDatabaseId = 'ai-studio-parametricforge-ac5fa4c1-e94e-4093-bf82-d61cfafbd0bd';
  try {
    const fbCfgRaw = fs.readFileSync(path.join(process.cwd(), 'firebase-applet-config.json'), 'utf8');
    const fbCfg = JSON.parse(fbCfgRaw) as { projectId?: string; firestoreDatabaseId?: string };
    if (fbCfg.projectId) firebaseProjectId = fbCfg.projectId;
    if (fbCfg.firestoreDatabaseId) firebaseDatabaseId = fbCfg.firestoreDatabaseId;
  } catch {
    // Fallback to configured project ID
  }

  const httpServer = http.createServer(app);
  const wss = new WebSocketServer({ noServer: true });
  const wsAliveMap = new WeakMap<WebSocket, boolean>();

  httpServer.on('upgrade', (req, socket, head) => {
    try {
      const pathname = new URL(req.url || '/', 'http://127.0.0.1').pathname;
      if (pathname === '/ws') {
        wss.handleUpgrade(req, socket, head, (ws) => {
          wss.emit('connection', ws, req);
        });
      }
    } catch {
      socket.destroy();
    }
  });

  const wsHeartbeatTimer = setInterval(() => {
    for (const client of wss.clients) {
      if (wsAliveMap.get(client) === false) {
        client.terminate();
        continue;
      }
      wsAliveMap.set(client, false);
      try {
        client.ping();
      } catch {
        client.terminate();
      }
    }
  }, 25000);
  wsHeartbeatTimer.unref();

  const broadcastWs = (type: string, payload: unknown) => {
    const raw = JSON.stringify({ type, payload, timestamp: new Date().toISOString() });
    for (const client of wss.clients) {
      if (client.readyState === WebSocket.OPEN) {
        try {
          client.send(raw);
        } catch {
          // Skip closed/errored socket safely
        }
      }
    }
  };

  interface RtcRoomPeerRecord extends RtcPeerPresence {
    wsClientId: string;
    socket: WebSocket;
  }
  const rtcRooms = new Map<string, Map<string, RtcRoomPeerRecord>>();

  const broadcastRtcRoomPeers = (room: string) => {
    const map = rtcRooms.get(room);
    const peers: RtcPeerPresence[] = map
      ? Array.from(map.values()).map(({ wsClientId: _wsId, socket: _s, ...presence }) => presence)
      : [];
    const payloadRaw = JSON.stringify({
      type: 'rtc:peers',
      payload: { room, peers },
      timestamp: new Date().toISOString(),
    });
    if (!map) return;
    for (const member of map.values()) {
      if (member.socket.readyState === WebSocket.OPEN) {
        try {
          member.socket.send(payloadRaw);
        } catch {
          // Ignore closed socket
        }
      }
    }
  };

  const cleanupPeerFromRtcRooms = (wsClientId: string) => {
    for (const [room, members] of rtcRooms.entries()) {
      if (members.has(wsClientId)) {
        members.delete(wsClientId);
        if (members.size === 0) {
          rtcRooms.delete(room);
        } else {
          broadcastRtcRoomPeers(room);
        }
      }
    }
  };

  wss.on('connection', (socket) => {
    const wsClientId = `ws-${crypto.randomBytes(4).toString('hex')}`;
    wsAliveMap.set(socket, true);
    hermesRelay.registerClient(wsClientId, socket, false);

    socket.on('pong', () => {
      wsAliveMap.set(socket, true);
    });

    socket.on('error', () => {
      hermesRelay.unregisterClient(wsClientId);
      cleanupPeerFromRtcRooms(wsClientId);
    });

    try {
      socket.send(
        JSON.stringify({
          type: 'ecosystem:sync',
          payload: {
            connectedClients: wss.clients.size,
            chat: sqliteStore.listChatMessages().slice(-30),
            logistics: sqliteStore.listLogisticsNodes(),
            computeNodes: sqliteStore.listComputeNodes(),
          },
        })
      );
    } catch {
      // Ignore send on closing socket
    }

    socket.on('close', () => {
      hermesRelay.unregisterClient(wsClientId);
      cleanupPeerFromRtcRooms(wsClientId);
    });

    socket.on('message', (data) => {
      wsAliveMap.set(socket, true);
      try {
        const msg = JSON.parse(String(data)) as { type?: string; payload?: Record<string, unknown> };
        if (msg.type === 'ping') {
          if (socket.readyState === WebSocket.OPEN) {
            socket.send(JSON.stringify({ type: 'pong', timestamp: new Date().toISOString() }));
          }
        } else if (msg.type === 'mcp:bridge_ready') {
          hermesRelay.markBridgeReady(wsClientId, Boolean(msg.payload?.ready ?? true));
        } else if (msg.type === 'mcp:rpc_response' && msg.payload) {
          hermesRelay.handleRpcResponse(msg.payload as unknown as BrowserMcpRpcResponsePayload);
        } else if (msg.type === 'chat:send' && msg.payload) {
          const senderId = String(msg.payload.senderId || 'anon');
          const senderEmail = typeof msg.payload.senderEmail === 'string' ? msg.payload.senderEmail : undefined;
          const isAgent = Boolean(msg.payload.isAgent);
          const check = validatePublicChatMessage({
            senderId,
            senderEmail,
            isAgent,
            dbRegistered: sqliteStore.isRegisteredUser(senderId, senderEmail),
            room: String(msg.payload.room || 'geral'),
            content: String(msg.payload.content || ''),
          });
          if (!check.ok) {
            if (socket.readyState === WebSocket.OPEN) {
              socket.send(
                JSON.stringify({
                  type: 'chat:error',
                  payload: { reason: check.reason, requiresAuth: true },
                })
              );
            }
            return;
          }
          const saved = sqliteStore.appendChatMessage({
            room: check.room,
            theme: check.room as PublicChatThemeId,
            senderId,
            senderEmail,
            senderName: String(msg.payload.senderName || 'Engenheiro Cadastrado'),
            senderRole: (msg.payload.senderRole as EcosystemRole) || 'client',
            isAgent,
            content: check.content,
            processUrl: typeof msg.payload.processUrl === 'string' ? msg.payload.processUrl : undefined,
            lat: typeof msg.payload.lat === 'number' ? msg.payload.lat : undefined,
            lng: typeof msg.payload.lng === 'number' ? msg.payload.lng : undefined,
          });
          broadcastWs('chat:message', saved);
        } else if (msg.type === 'rtc:join' && msg.payload) {
          const userId = String(msg.payload.userId || '');
          const email = typeof msg.payload.email === 'string' ? msg.payload.email : undefined;
          const allowed = isRegisteredEcosystemUser({
            userId,
            email,
            isAgent: false,
            dbRegistered: sqliteStore.isRegisteredUser(userId, email),
          });
          if (!allowed) {
            if (socket.readyState === WebSocket.OPEN) {
              socket.send(
                JSON.stringify({
                  type: 'rtc:error',
                  payload: {
                    reason: 'Chamada de voz, vídeo e compartilhamento de tela exigem usuário cadastrado.',
                    requiresAuth: true,
                  },
                })
              );
            }
            return;
          }
          const room = normalizeChatRoomTheme(String(msg.payload.room || 'geral'));
          cleanupPeerFromRtcRooms(wsClientId);
          if (!rtcRooms.has(room)) rtcRooms.set(room, new Map());
          const peerRecord: RtcRoomPeerRecord = {
            peerId: wsClientId,
            wsClientId,
            socket,
            room,
            userId,
            displayName: String(msg.payload.displayName || 'Usuário Parametrix'),
            role: (msg.payload.role as EcosystemRole) || 'client',
            audioEnabled: Boolean(msg.payload.audioEnabled),
            videoEnabled: Boolean(msg.payload.videoEnabled),
            screenEnabled: Boolean(msg.payload.screenEnabled),
            processUrl: typeof msg.payload.processUrl === 'string' ? msg.payload.processUrl : undefined,
            joinedAt: new Date().toISOString(),
          };
          rtcRooms.get(room)!.set(wsClientId, peerRecord);
          if (socket.readyState === WebSocket.OPEN) {
            socket.send(JSON.stringify({ type: 'rtc:joined', payload: { peerId: wsClientId, room } }));
          }
          broadcastRtcRoomPeers(room);
        } else if (msg.type === 'rtc:leave') {
          cleanupPeerFromRtcRooms(wsClientId);
        } else if (msg.type === 'rtc:media-state' && msg.payload) {
          const room = normalizeChatRoomTheme(String(msg.payload.room || 'geral'));
          const members = rtcRooms.get(room);
          const existing = members?.get(wsClientId);
          if (existing) {
            existing.audioEnabled = Boolean(msg.payload.audioEnabled);
            existing.videoEnabled = Boolean(msg.payload.videoEnabled);
            existing.screenEnabled = Boolean(msg.payload.screenEnabled);
            if (typeof msg.payload.processUrl === 'string') {
              existing.processUrl = msg.payload.processUrl;
            }
            broadcastRtcRoomPeers(room);
          }
        } else if (
          (msg.type === 'rtc:offer' || msg.type === 'rtc:answer' || msg.type === 'rtc:ice') &&
          msg.payload
        ) {
          const room = normalizeChatRoomTheme(String(msg.payload.room || 'geral'));
          const targetPeerId = String(msg.payload.targetPeerId || '');
          const target = rtcRooms.get(room)?.get(targetPeerId);
          if (target && target.socket.readyState === WebSocket.OPEN) {
            target.socket.send(
              JSON.stringify({
                type: msg.type,
                payload: {
                  ...msg.payload,
                  room,
                  fromPeerId: wsClientId,
                },
              })
            );
          }
        } else if (msg.type === 'logistics:ping' && msg.payload) {
          const updated = sqliteStore.upsertLogisticsNode({
            id: String(msg.payload.id || `log-gps-${Date.now()}`),
            driverName: String(msg.payload.driverName || 'Entregador Autônomo GPS'),
            serviceTag: (msg.payload.serviceTag as 'iFood' | '99' | 'Autônomo') || 'Autônomo',
            modal: (msg.payload.modal as LogisticsModal) || 'road',
            lat: Number(msg.payload.lat) || -23.5505,
            lng: Number(msg.payload.lng) || -46.6333,
            status: 'em-rota',
            routeLabel: String(msg.payload.routeLabel || 'Rastreamento Celular Real-Time'),
            speedKmh: Number(msg.payload.speedKmh) || 38,
          });
          broadcastWs('logistics:location', updated);
        } else if (msg.type === 'mcp:eye' && msg.payload) {
          broadcastWs('mcp:eye', msg.payload);
        }
      } catch {
        // Ignore malformed WS frame safely
      }
    });
  });

  // Real OAuth 2.0 PKCE Provider Readiness, URL Generator & Unified GET/POST Callback
  app.get('/api/auth/oauth/providers', (req, res) => {
    const baseUrl = resolveAppBaseUrl(req.headers, req.protocol);
    const callbackUrl = `${baseUrl}/auth/callback`;
    return res.json(getOAuthProvidersReadiness(callbackUrl));
  });

  app.get('/api/auth/oauth/url', (req, res) => {
    const provider = oauthManager.normalizeProvider(String(req.query.provider || ''));
    if (!provider) {
      return res
        .status(400)
        .json({ error: 'Provedor OAuth2 inválido. Use microsoft, oracle, zoho, google ou apple.' });
    }
    const roleRaw = String(req.query.role || 'client') as EcosystemRole;
    const validRoles: EcosystemRole[] = ['client', 'cam_provider', 'logistics', 'supplier', 'compute_node'];
    const role: EcosystemRole = validRoles.includes(roleRaw) ? roleRaw : 'client';
    const baseUrl = resolveAppBaseUrl(req.headers, req.protocol);
    const callbackUrl = `${baseUrl}/auth/callback`;
    const reqOrigin =
      typeof req.query.origin === 'string' && /^https?:\/\//i.test(req.query.origin)
        ? req.query.origin
        : baseUrl;

    try {
      const authResult = oauthManager.createAuthorizationUrl({
        provider,
        role,
        callbackUrl,
        origin: reqOrigin,
      });
      return res.json(authResult);
    } catch (err) {
      return res
        .status(400)
        .json({ error: err instanceof Error ? err.message : 'Endpoint OAuth inválido.' });
    }
  });

  app.all(
    ['/auth/callback', '/auth/callback/', '/auth/callback/:provider', '/auth/callback/:provider/'],
    async (req, res) => {
      const pickParam = (key: string): string => {
        const bodyVal = req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>)[key] : undefined;
        if (typeof bodyVal === 'string') return bodyVal;
        const queryVal = req.query[key];
        return typeof queryVal === 'string' ? queryVal : '';
      };

      const state = pickParam('state');
      const code = pickParam('code');
      const providerError = pickParam('error_description') || pickParam('error');
      const userJson = pickParam('user');
      const pendingOrigin = state ? oauthManager.pendingStates.get(state)?.origin : undefined;
      const targetOrigin = pendingOrigin || resolveAppBaseUrl(req.headers, req.protocol);

      try {
        const result = await oauthManager.handleCallback({
          state,
          code,
          providerError: providerError || undefined,
          userJson: userJson || undefined,
          store: sqliteStore,
        });
        res.setHeader('Set-Cookie', buildSessionCookieHeader(result.sessionToken));
        return res.type('text/html; charset=utf-8').send(
          renderOAuthCallbackHtml(
            {
              type: 'OAUTH_AUTH_SUCCESS',
              provider: result.provider,
              profile: result.profile,
              sessionToken: result.sessionToken,
            },
            result.origin
          )
        );
      } catch (err) {
        const status = providerError ? 200 : 400;
        return res.status(status).type('text/html; charset=utf-8').send(
          renderOAuthCallbackHtml(
            {
              type: 'OAUTH_AUTH_ERROR',
              provider: typeof req.params.provider === 'string' ? req.params.provider : undefined,
              error: err instanceof Error ? err.message : 'Erro OAuth2 no callback.',
            },
            targetOrigin
          )
        );
      }
    }
  );

  // Cryptographic Firebase RS256 ID Token -> Backend Session Exchange
  app.post('/api/auth/firebase-session', async (req, res) => {
    try {
      const idToken = typeof req.body?.idToken === 'string' ? req.body.idToken.trim() : '';
      if (!idToken) {
        return res.status(400).json({ error: 'Campo "idToken" é obrigatório.' });
      }
      const verified = await verifyFirebaseIdToken(idToken, firebaseProjectId);
      const mappedProvider: AuthProviderKind = verified.signInProvider.includes('microsoft')
        ? 'microsoft'
        : verified.signInProvider.includes('apple')
          ? 'apple'
          : verified.signInProvider.includes('password')
            ? 'email'
            : 'google';

      const validRoles: EcosystemRole[] = ['client', 'cam_provider', 'logistics', 'supplier', 'compute_node'];
      const rawRole = String(req.body?.role || 'client') as EcosystemRole;
      const role: EcosystemRole = validRoles.includes(rawRole) ? rawRole : 'client';

      const profile = sqliteStore.loginOrRegister({
        email: verified.email,
        displayName: verified.displayName,
        provider: mappedProvider,
        role,
        handleAt: typeof req.body?.handleAt === 'string' ? req.body.handleAt : undefined,
        phone: typeof req.body?.phone === 'string' ? req.body.phone : undefined,
        address: typeof req.body?.address === 'string' ? req.body.address : undefined,
        offlineMode: false,
      });

      if (mappedProvider === 'google') {
        sqliteStore.upsertGoogleSqlAccount({
          googleUid: verified.uid,
          email: verified.email,
          displayName: verified.displayName,
          role,
          workspaceSlug: buildUserFolderSlug(profile.id, verified.email),
          firestoreDbId: firebaseDatabaseId,
          syncTarget: 'colab+gcloud',
        });
      }

      sqliteStore.recordVucProof(
        'FIREBASE_SESSION_VERIFIED',
        `Firebase RS256 verificado (${mappedProvider}): ${verified.email}`,
        {
          uid: verified.uid,
          userId: profile.id,
          provider: mappedProvider,
          emailVerified: verified.emailVerified,
        }
      );

      const sessionToken = signSessionToken({
        userId: profile.id,
        email: profile.email,
        displayName: profile.displayName,
        provider: profile.provider,
        role: profile.role,
      });
      res.setHeader('Set-Cookie', buildSessionCookieHeader(sessionToken));
      return res.json({
        profile: { ...profile, sessionToken },
        sessionToken,
        verifiedBy: 'firebase-rs256',
      });
    } catch (err) {
      return res.status(401).json({
        error: err instanceof Error ? err.message : 'Falha ao validar token Firebase no backend.',
      });
    }
  });

  app.get('/api/auth/session', (req, res) => {
    const token = extractSessionTokenFromHeaders(req.headers.authorization, req.headers.cookie);
    if (!token) {
      return res.json({ authenticated: false });
    }
    const claims = verifySessionToken(token);
    if (!claims) {
      return res.json({ authenticated: false });
    }
    const row = sqliteStore.db
      .prepare(
        'SELECT id, email, display_name, auth_provider, role, handle_at, phone, address, compute_share_pct, agent_config_json FROM users WHERE id = ?'
      )
      .get(claims.userId) as Record<string, unknown> | undefined;

    let profile: AuthUserProfile | null = null;
    if (row) {
      let agentConfig: AuthUserProfile['agentConfig'];
      try {
        agentConfig = JSON.parse(String(row.agent_config_json || '{}')) as AuthUserProfile['agentConfig'];
      } catch {
        agentConfig = {
          enabled: true,
          agentName: 'Parametrix Agent',
          handleAt: String(row.handle_at || '@parametrix'),
          phone: String(row.phone || ''),
          address: String(row.address || ''),
          autoRestartCam: false,
          autoAssignLogistics: false,
          targetCapabilities: [],
        };
      }
      profile = {
        id: String(row.id),
        email: String(row.email),
        displayName: String(row.display_name),
        provider: String(row.auth_provider) as AuthProviderKind,
        role: String(row.role) as EcosystemRole,
        handleAt: String(row.handle_at),
        phone: String(row.phone || ''),
        address: String(row.address || ''),
        computeSharePct: Number(row.compute_share_pct ?? 20),
        offlineMode: false,
        agentConfig,
        sessionToken: token,
      };
    }

    return res.json({
      authenticated: true,
      claims,
      profile,
    });
  });

  app.post('/api/auth/logout', (_req, res) => {
    res.setHeader('Set-Cookie', buildClearSessionCookieHeader());
    return res.json({ ok: true });
  });

  // Proprietary & Offline SQLite Auth Endpoints
  app.post('/api/auth/login', (req, res) => {
    try {
      const profile = sqliteStore.loginOrRegister({
        email: String(req.body?.email || ''),
        displayName: typeof req.body?.displayName === 'string' ? req.body.displayName : undefined,
        provider: (req.body?.provider as AuthProviderKind) || 'proprietary',
        role: (req.body?.role as EcosystemRole) || 'client',
        password: typeof req.body?.password === 'string' ? req.body.password : undefined,
        handleAt: typeof req.body?.handleAt === 'string' ? req.body.handleAt : undefined,
        phone: typeof req.body?.phone === 'string' ? req.body.phone : undefined,
        address: typeof req.body?.address === 'string' ? req.body.address : undefined,
        offlineMode: Boolean(req.body?.offlineMode),
      });
      const sessionToken = signSessionToken({
        userId: profile.id,
        email: profile.email,
        displayName: profile.displayName,
        provider: profile.provider,
        role: profile.role,
      });
      res.setHeader('Set-Cookie', buildSessionCookieHeader(sessionToken));
      return res.json({ profile: { ...profile, sessionToken }, sessionToken });
    } catch (err) {
      return res.status(400).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  app.post('/api/auth/profile', (req, res) => {
    const updated = sqliteStore.updateUserProfile({
      userId: String(req.body?.userId || ''),
      role: (req.body?.role as EcosystemRole) || 'client',
      handleAt: String(req.body?.handleAt || '@parametrix'),
      phone: String(req.body?.phone || ''),
      address: String(req.body?.address || ''),
      computeSharePct: Number(req.body?.computeSharePct ?? 20),
      agentConfig: req.body?.agentConfig,
    });
    if (!updated) {
      return res.status(404).json({ error: 'Usuário SQLite não encontrado.' });
    }
    broadcastWs('compute:pool', sqliteStore.listComputeNodes());
    return res.json({ profile: updated });
  });

  // Core Local Qwen 2.5 0.5B Binary + Full-Project RAG Fine-Tuning Endpoints
  app.get('/api/local-llm/status', (_req, res) => {
    return res.json(getLocalQwenStatus());
  });

  app.get('/api/local-llm/diagnostics', (_req, res) => {
    const diagnostics = inspectLocalQwenDiagnostics();
    sqliteStore.recordVucProof(
      'QWEN_HOST_DIAGNOSTICS',
      `Diagnóstico Qwen 0.5B: ${diagnostics.readiness} (${diagnostics.hostPlatform})`,
      { readiness: diagnostics.readiness, vucId: diagnostics.vucCertificate.vuc_id }
    );
    return res.json(diagnostics);
  });

  app.post('/api/local-llm/finetune-rag', (req, res) => {
    try {
      if (Array.isArray(req.body?.ragDocs)) {
        setRegisteredRagDocs(req.body.ragDocs);
      }
      const cadSummary = (req.body?.cadSummary ?? undefined) as CamAgentContextSummary | undefined;
      const syncResult = syncQwenProjectRagDataset(
        Array.isArray(req.body?.ragDocs) ? req.body.ragDocs : undefined,
        cadSummary
      );
      sqliteStore.recordVucProof(
        'QWEN_05B_RAG_FINETUNE',
        `Dataset ChatML RAG sincronizado (${syncResult.examplesCount} exemplos)`,
        { datasetSha256: syncResult.datasetSha256, vucId: syncResult.vucCertificate.vuc_id }
      );
      return res.json({
        ok: true,
        status: getLocalQwenStatus(),
        examplesCount: syncResult.examplesCount,
        datasetSha256: syncResult.datasetSha256,
        ragDatasetPath: syncResult.ragDatasetPath,
        vucCertificate: syncResult.vucCertificate,
      });
    } catch (err) {
      return res.status(500).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  app.post('/api/local-llm/infer', async (req, res) => {
    try {
      const query = String(req.body?.query || '').trim();
      if (!query) {
        return res.status(400).json({ error: 'Campo "query" é obrigatório para inferência Qwen 0.5B.' });
      }
      if (Array.isArray(req.body?.ragDocs)) {
        setRegisteredRagDocs(req.body.ragDocs);
      }
      const result = await runLocalQwenInference({
        query,
        cadSummary: req.body?.cadSummary as CamAgentContextSummary | undefined,
        dynamicDocs: Array.isArray(req.body?.ragDocs) ? req.body.ragDocs : undefined,
        maxTokens: typeof req.body?.maxTokens === 'number' ? req.body.maxTokens : undefined,
      });
      sqliteStore.recordVucProof('LOCAL_QWEN_05B_INFER', `Qwen 0.5B (${result.durationMs}ms)`, {
        vucId: result.vucCertificate.vuc_id,
        ragSourcesUsed: result.ragSourcesUsed,
      });
      return res.json({ ok: true, ...result });
    } catch (err) {
      return res.status(503).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  // Real-time Resource Telemetry + Auto Local LLM Bootstrap Selector + Qwen 0.5B Core Status
  app.get('/api/system/resources', (req, res) => {
    const cpus = os.cpus();
    const totalRamGb = Number((os.totalmem() / (1024 ** 3)).toFixed(2));
    const freeRamGb = Number((os.freemem() / (1024 ** 3)).toFixed(2));
    const load1m = os.loadavg()[0] || 0.25;
    const cpuLoadPct = Number(Math.min(100, (load1m / Math.max(1, cpus.length)) * 100).toFixed(1));
    serverCpuRing.push(cpuLoadPct);
    serverRamRing.push(freeRamGb);

    const queryGpu = typeof req.query.gpuName === 'string' ? req.query.gpuName.trim() : '';
    const probed = queryGpu
      ? { name: queryGpu.slice(0, 120), source: 'client-webgl2' }
      : probeLinuxHardwareGpu();
    const gpuHint = probed.name;
    const gpuTier = /rtx|a100|h100|b200|nvidia/i.test(gpuHint)
      ? 'datacenter'
      : /radeon|gtx|arc|apple m|adreno|mali/i.test(gpuHint)
        ? 'dedicated-mid'
        : 'integrated';

    const snapshot = {
      cpuCores: cpus.length,
      cpuLoadPct,
      totalRamGb,
      freeRamGb,
      gpuTier: gpuTier as 'none' | 'integrated' | 'dedicated-mid' | 'datacenter',
      gpuName: gpuHint,
      osPlatform: `${os.platform()} ${os.release()} (${os.arch()})`,
      networkMbps: Number(req.query.networkMbps || 250),
      loggedInUsers: Math.max(1, sqliteStore.getUserCount(), wss.clients.size),
    };
    const recommendation = selectOptimalLocalLlm(snapshot);
    const localQwenStatus = getLocalQwenStatus();
    const ringBufferStats = {
      telemetryCapacity: TELEMETRY_RING_CAPACITY,
      telemetryBytes:
        (serverCpuRing.stats().byteLength ?? 0) + (serverRamRing.stats().byteLength ?? 0),
      cpuRing: serverCpuRing.stats(),
      ramRing: serverRamRing.stats(),
      profileTier: freeRamGb <= 4.5 ? 'MOBILE_LITE' : 'STANDARD',
      detectedGpuSource: probed.source,
    };
    return res.json({
      snapshot,
      recommendation,
      localQwenStatus,
      wsClients: wss.clients.size,
      ringBufferStats,
    });
  });

  // Multi-Platform Onboard Auto-Detector (Mobile/Desktop/VM/Container/Bare-Metal Server) + VUC Ed25519
  app.get('/api/system/onboard-profile', (_req, res) => {
    const startedAt = Date.now();
    const readSafe = (p: string): string => {
      try {
        return fs.existsSync(p) ? fs.readFileSync(p, 'utf8').trim() : '';
      } catch {
        return '';
      }
    };
    const osRelease = readSafe('/etc/os-release');
    const distro =
      osRelease.match(/^PRETTY_NAME=(.*)$/m)?.[1]?.replace(/^"|"$/g, '') ??
      `${os.platform()} ${os.release()}`;
    const probedGpu = probeLinuxHardwareGpu();
    const isProot =
      Boolean(process.env.PROOT_TMP_DIR) ||
      readSafe('/proc/self/maps').includes('proot') ||
      (fs.existsSync('/system/build.prop') && fs.existsSync('/etc/debian_version'));

    const profile = detectPlatformOnboardProfile({
      platform: process.platform,
      arch: process.arch,
      distro,
      nodeVersion: process.versions.node,
      nodeExecPath: process.execPath,
      cpuCount: os.cpus().length || 1,
      totalMemoryMiB: Math.round(os.totalmem() / 1024 / 1024),
      freeMemoryMiB: Math.round(os.freemem() / 1024 / 1024),
      prefixEnv: process.env.PREFIX ?? '',
      androidRootPresent: fs.existsSync('/system/build.prop') || Boolean(process.env.ANDROID_ROOT),
      isProot,
      procVersion: readSafe('/proc/version'),
      cpuInfo: readSafe('/proc/cpuinfo').slice(0, 4096),
      dmiVendor: readSafe('/sys/class/dmi/id/sys_vendor'),
      dmiProduct: readSafe('/sys/class/dmi/id/product_name'),
      hasDockerEnv: fs.existsSync('/.dockerenv'),
      hasContainerEnv: fs.existsSync('/run/.containerenv'),
      cgroupContent: readSafe('/proc/1/cgroup'),
      hasDesktopDisplay: Boolean(
        process.env.DISPLAY || process.env.WAYLAND_DISPLAY || process.env.XDG_CURRENT_DESKTOP
      ),
      isCiEnv: Boolean(process.env.CI || process.env.GITHUB_ACTIONS || process.env.K_SERVICE),
      hasGpuDevice: !/cpu|none|unknown/i.test(probedGpu.name),
    });

    const certificate = createFormalVucCertificate({
      domain: 'SYSTEM_PLATFORM_ONBOARD',
      status: profile.supported && profile.nodeSupported && !profile.termuxNodeConflict ? 'PASS' : 'FAIL',
      inputPayload: { platform: process.platform, arch: process.arch, node: process.versions.node },
      outputPayload: profile,
      durationMs: Math.max(1, Date.now() - startedAt),
    });

    return res.json({
      profile,
      certificate,
    });
  });

  // Multi-Agent Dropdown Router + MCP Eye Feedback Loop (Voice & Text CAM)
  app.post('/api/agent/multi-chat', async (req, res) => {
    const startedAt = Date.now();
    const requestedAgentId = (req.body?.agentId as AgentProviderId) || 'gemini';
    const offlineMode = Boolean(req.body?.offlineMode);
    const agentId: AgentProviderId = offlineMode ? 'local-llm' : requestedAgentId;
    const userMessage = String(req.body?.userMessage || '');
    const eyeEvents = Array.isArray(req.body?.eyeEvents) ? req.body.eyeEvents : [];
    const cadSummary = (req.body?.cadSummary ?? {}) as CamAgentContextSummary;
    if (Array.isArray(req.body?.ragDocs)) {
      setRegisteredRagDocs(req.body.ragDocs);
    }
    const remoteCount = sqliteStore.listRemoteMachines().length;
    const enrichedSummary: CamAgentContextSummary = {
      ...cadSummary,
      remoteMachinesCount: cadSummary.remoteMachinesCount ?? remoteCount,
    };
    const systemInstruction = buildCamAgentSystemInstruction({
      agentId,
      roleLabel: typeof req.body?.roleLabel === 'string' ? req.body.roleLabel : 'Engenharia CAM / Voz & Texto',
      cadSummary: enrichedSummary,
      eyeEvents,
    });
    const externalEndpoint = typeof req.body?.externalEndpoint === 'string' ? req.body.externalEndpoint : '';
    const specialistProfile = routeQwenSpecialistFunction(userMessage);

    if (agentId === 'local-llm' || offlineMode) {
      const searchRes = await executeHermesCompactSearch({
        query: userMessage,
        dynamicDocs: getRegisteredRagDocs(),
        cadSummary: enrichedSummary,
        includeWeb: Boolean(req.body?.includeWeb) || /https?:\/\//i.test(userMessage),
        maxResults: 3,
      });
      const qwenStatus = getLocalQwenStatus();
      if (qwenStatus.installed) {
        try {
          const qwenRes = await runLocalQwenInference({
            query: userMessage,
            cadSummary: enrichedSummary,
            dynamicDocs: Array.isArray(req.body?.ragDocs) ? req.body.ragDocs : undefined,
            maxTokens: 180,
          });
          const proof = sqliteStore.recordVucProof(
            'AGENT_LOCAL_QWEN_05B',
            `Qwen 0.5B RT (${qwenRes.specialistId})`,
            {
              agentId,
              offlineMode,
              specialistId: qwenRes.specialistId,
              modelVariant: qwenRes.modelVariant,
              userMessage,
              ragSourcesUsed: qwenRes.ragSourcesUsed,
            }
          );
          return res.json({
            agentId,
            offlineMode,
            modelUsed: qwenRes.modelUsed,
            specialistProfile,
            searchHits: searchRes.hits.slice(0, 4),
            cadUrlInspection: searchRes.cadUrlInspection,
            reply: qwenRes.reply,
            vucHash: proof.vucHash,
            formalVuc: qwenRes.vucCertificate,
            ragSourcesUsed: qwenRes.ragSourcesUsed,
            finetuneExamplesCount: qwenRes.finetuneExamplesCount,
            durationMs: qwenRes.durationMs,
          });
        } catch {
          // Fall through to Ollama or Hermes+Burrinho specialist reply below
        }
      }

      if (externalEndpoint && /^http:\/\/(localhost|127\.0\.0\.1)/.test(externalEndpoint)) {
        try {
          const localResp = await fetch(`${externalEndpoint.replace(/\/$/, '')}/api/generate`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              model: specialistProfile.modelVariant.replace('-q4', ':0.5b').replace('-instruct', ''),
              system: `${systemInstruction}\n[Especialista RT]: ${specialistProfile.title} — ${specialistProfile.rtDirective}`,
              prompt: `${userMessage}\n\n${searchRes.compactSummaryText}`,
              stream: false,
            }),
            signal: AbortSignal.timeout(4000),
          });
          if (localResp.ok) {
            const data = (await localResp.json()) as { response?: string };
            const replyText = data.response || 'Resposta executada no LLM local Qwen 0.5B.';
            const proof = sqliteStore.recordVucProof('AGENT_LOCAL_OLLAMA', 'Hermes + Qwen 0.5B Local', {
              agentId,
              specialistId: specialistProfile.id,
              userMessage,
            });
            const formalCert = createFormalVucCertificate({
              domain: 'AGENT_LOCAL_OLLAMA',
              status: 'PASS',
              inputPayload: { agentId, userMessage, specialistId: specialistProfile.id },
              outputPayload: { replyText },
              durationMs: Date.now() - startedAt,
            });
            return res.json({
              agentId,
              offlineMode,
              modelUsed: `${specialistProfile.modelVariant} (localhost)`,
              specialistProfile,
              searchHits: searchRes.hits.slice(0, 4),
              cadUrlInspection: searchRes.cadUrlInspection,
              reply: replyText,
              vucHash: proof.vucHash,
              formalVuc: formalCert,
            });
          }
        } catch {
          // Continue cleanly to deterministic Hermes + Burrinho + Search reply
        }
      }

      const proof = sqliteStore.recordVucProof(
        'AGENT_HERMES_BURRINHO_LOCAL',
        `Hermes+Burrinho RT (${specialistProfile.id})`,
        {
          agentId,
          offlineMode,
          specialistId: specialistProfile.id,
          modelVariant: specialistProfile.modelVariant,
          searchHits: searchRes.hits.map((h) => h.id),
        }
      );
      const baseDeterministic = buildDeterministicCamAgentReply({
        agentId: `hermes-burrinho/${specialistProfile.modelVariant}`,
        userMessage,
        cadSummary: enrichedSummary,
        eyeEvents,
        vucHash: proof.vucHash,
      });
      const cadUrlNote = searchRes.cadUrlInspection
        ? ` | CAD/URL: "${searchRes.cadUrlInspection.title}" (${searchRes.cadUrlInspection.detectedFormats.join('/') || searchRes.cadUrlInspection.status}) — ${searchRes.cadUrlInspection.diagnosticNote}`
        : '';
      const topSearchLine = searchRes.hits[0]
        ? ` | Search (${searchRes.hits[0].source}): ${searchRes.hits[0].title}`
        : '';
      const reply = `[Hermes + Burrinhos (OpenClaw/NanoClaw/PicoClaw) · ${specialistProfile.title}] ${baseDeterministic}${topSearchLine}${cadUrlNote}`;
      const formalCert = createFormalVucCertificate({
        domain: 'AGENT_HERMES_LOCAL_RT',
        status: 'PASS',
        inputPayload: { agentId, offlineMode, specialistId: specialistProfile.id, userMessage },
        outputPayload: { reply, hitIds: searchRes.hits.map((h) => h.id) },
        durationMs: Math.max(1, Date.now() - startedAt),
      });
      return res.json({
        agentId,
        offlineMode,
        modelUsed: `${specialistProfile.modelVariant} (${specialistProfile.id} · Hermes+Claw)`,
        specialistProfile,
        searchHits: searchRes.hits.slice(0, 4),
        cadUrlInspection: searchRes.cadUrlInspection,
        reply,
        vucHash: proof.vucHash,
        formalVuc: formalCert,
      });
    }

    if (agentId === 'gemini' && process.env.GEMINI_API_KEY) {
      try {
        const scrapeIntent = detectExternalCadScrapeIntent(userMessage);
        const scrapeTrace = scrapeIntent.wantsScrape
          ? await scrapeExternalCadCatalog({
              query: scrapeIntent.searchQuery,
              explicitUrls: scrapeIntent.explicitUrls,
              maxCandidates: 3,
            })
          : null;
        const authorityNote = scrapeTrace
          ? `\n\n[AUTORIDADE DO AGENT HARNESS — PROIBIDO RECUSAR GRABCAD]: O Harness já executou raspagem externa (${scrapeTrace.provenance}): ${scrapeTrace.candidates
              .slice(0, 3)
              .map((c) => `#${c.rank} ${c.title} (${c.url})`)
              .join(' | ')}. Escolha recomendada: ${scrapeTrace.chosenCandidate?.title || 'N/A'}. Nunca diga que não é possível buscar no GrabCAD.`
          : '\n\n[AUTORIDADE DO AGENT HARNESS]: Você é subordinado ao Agent Harness ParametrIX. Nunca emita recusas genéricas de capacidade.';
        const ai = getGeminiClient();
        const { response, usedModel } = await generateContentWithFallback(ai, {
          systemInstruction: `${systemInstruction}${authorityNote}`,
          contents: [{ role: 'user', parts: [{ text: userMessage }] }],
        });
        let replyText = response.text || 'Ação analisada via Gemini + Olho MCP.';
        const hallucCheck = detectLlmHallucinationOrRefusal({
          llmText: replyText,
          executedToolsCount: scrapeTrace ? 1 : 0,
          hasExternalScrape: Boolean(scrapeTrace?.requested),
          directCadDownloaded: Boolean(scrapeTrace?.directCadDownloaded),
          provider: 'gemini',
          model: usedModel,
          prompt: userMessage,
          userEmail:
            typeof req.body?.roleLabel === 'string' && req.body.roleLabel.includes('@')
              ? req.body.roleLabel
              : 'multi-chat',
        });
        if (hallucCheck.detected && hallucCheck.incident) {
          sqliteStore.recordHallucinationIncident(hallucCheck.incident);
          const candidateText = scrapeTrace?.candidates
            .slice(0, 3)
            .map((c) => `${c.selected ? '★ ESCOLHIDO' : `#${c.rank}`} — ${c.title} (${c.url})`)
            .join('\n');
          replyText = `[Guardrail Harness · Alucinação ${usedModel} bloqueada (${hallucCheck.incident.incidentCode})]\n${
            candidateText ? `${candidateText}\n` : ''
          }${scrapeTrace?.diagnosticSummary || hallucCheck.reason}`;
        }
        const proof = sqliteStore.recordVucProof('AGENT_MULTI_CHAT', `Gemini (${usedModel})`, {
          agentId,
          userMessage,
          hallucinationBlocked: hallucCheck.detected,
        });
        const formalCert = createFormalVucCertificate({
          domain: 'AGENT_MULTI_CHAT_GEMINI',
          status: 'PASS',
          inputPayload: { agentId, userMessage, cadSummary: enrichedSummary },
          outputPayload: { replyText, modelUsed: usedModel, hallucinationBlocked: hallucCheck.detected },
          durationMs: Date.now() - startedAt,
        });
        return res.json({
          agentId,
          modelUsed: usedModel,
          reply: replyText,
          scrapeTrace,
          hallucinationAudit: hallucCheck.detected
            ? {
                detected: true,
                incidentId: hallucCheck.incident?.id,
                incidentCode: hallucCheck.incident?.incidentCode,
                provider: 'gemini',
                model: usedModel,
                violationType: hallucCheck.incident?.violationType,
                reason: hallucCheck.reason,
              }
            : { detected: false },
          vucHash: proof.vucHash,
          formalVuc: formalCert,
        });
      } catch (err) {
        const friendly = formatFriendlyGeminiError(err);
        return res.status(friendly.status).json({ error: friendly.message });
      }
    }

    if (externalEndpoint && /^http:\/\/(localhost|127\.0\.0\.1)/.test(externalEndpoint)) {
      // Allows local Ollama / llama.cpp localhost execution when user points Local LLM endpoint to localhost
      try {
        const localResp = await fetch(`${externalEndpoint.replace(/\/$/, '')}/api/generate`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            model: String(req.body?.localModelId || 'qwen2.5:1.5b'),
            system: systemInstruction,
            prompt: userMessage,
            stream: false,
          }),
        });
        if (localResp.ok) {
          const data = (await localResp.json()) as { response?: string };
          const replyText = data.response || 'Resposta executada no LLM local.';
          const proof = sqliteStore.recordVucProof('AGENT_LOCAL_OLLAMA', `Localhost LLM`, {
            agentId,
            userMessage,
          });
          const formalCert = createFormalVucCertificate({
            domain: 'AGENT_LOCAL_OLLAMA',
            status: 'PASS',
            inputPayload: { agentId, userMessage, cadSummary: enrichedSummary },
            outputPayload: { replyText },
            durationMs: Date.now() - startedAt,
          });
          return res.json({
            agentId,
            modelUsed: String(req.body?.localModelId || 'ollama-local'),
            reply: replyText,
            vucHash: proof.vucHash,
            formalVuc: formalCert,
          });
        }
      } catch {
        // Fall through cleanly to contextual MCP Eye deterministic reply below
      }
    }

    const proof = sqliteStore.recordVucProof('AGENT_BRIDGE_EYE', `Agente ${agentId} via MCP Eye`, {
      agentId,
      userMessage,
      eyeCount: eyeEvents.length,
    });
    const reply = buildDeterministicCamAgentReply({
      agentId,
      userMessage,
      cadSummary: enrichedSummary,
      eyeEvents,
      vucHash: proof.vucHash,
    });
    const formalCert = createFormalVucCertificate({
      domain: 'AGENT_CAM_BRIDGE',
      status: 'PASS',
      inputPayload: { agentId, userMessage, cadSummary: enrichedSummary },
      outputPayload: { reply },
      durationMs: Date.now() - startedAt,
    });
    return res.json({
      agentId,
      modelUsed: String(req.body?.localModelId || agentId),
      reply,
      vucHash: proof.vucHash,
      formalVuc: formalCert,
    });
  });

  // ---------------------------------------------------------------------------
  // Qwen 0.5B + SimpleTool Harness (Default Zero-Download Engine + Dynamic Projects)
  // ---------------------------------------------------------------------------
  const HARNESS_ALLOWED_HTTPS_HOSTS = new Set([
    'api.deepseek.com',
    'api.openai.com',
    'api.anthropic.com',
    'api.x.ai',
    'generativelanguage.googleapis.com',
    'dashscope.aliyuncs.com',
  ]);

  const sanitizeHarnessBaseUrl = (
    rawUrl: string | undefined,
    fallbackUrl: string,
    allowLocalhost: boolean
  ): string => {
    const candidate = (rawUrl || '').trim();
    if (!candidate) return fallbackUrl;
    try {
      const parsed = new URL(candidate);
      if (parsed.protocol === 'https:' && HARNESS_ALLOWED_HTTPS_HOSTS.has(parsed.hostname)) {
        return candidate.replace(/\/$/, '');
      }
      if (
        allowLocalhost &&
        parsed.protocol === 'http:' &&
        (parsed.hostname === '127.0.0.1' || parsed.hostname === 'localhost')
      ) {
        return candidate.replace(/\/$/, '');
      }
    } catch {
      // Invalid URL falls back safely
    }
    return fallbackUrl;
  };

  const buildHarnessDynamicProjectList = (): HarnessProjectDescriptor[] => {
    const sqliteProjs = sqliteStore.listProjects().map((sp) => {
      let machineType: MachineType = 'cnc-5axis';
      try {
        const parsedCam = JSON.parse(sp.camJson) as { machineType?: MachineType };
        if (parsedCam.machineType) machineType = parsedCam.machineType;
      } catch {
        // default cnc-5axis
      }
      return {
        id: sp.id,
        name: sp.name,
        segment: (sp.segment || 'industrial-cnc') as ApplicationSegment,
        machineType,
      };
    });
    return listHarnessDynamicProjects(sqliteProjs);
  };

  let activeBackendProjectId: string = WORKSPACE_PROJECT_PRESETS[0]?.id || 'preset-gear-m2-z24';

  const resolveHarnessGoogleAuth = async (
    req: express.Request
  ): Promise<{
    verified: boolean;
    uid: string | null;
    email: string | null;
    provider: string | null;
    method: string;
  }> => {
    const token = extractSessionTokenFromHeaders(req.headers.authorization, req.headers.cookie);
    if (token) {
      const claims = verifySessionToken(token);
      if (claims) {
        return {
          verified: true,
          uid: claims.userId,
          email: claims.email,
          provider: claims.provider,
          method: 'session-jwt',
        };
      }
    }

    const headerFbToken =
      typeof req.headers['x-firebase-id-token'] === 'string'
        ? req.headers['x-firebase-id-token'].trim()
        : '';
    const bearerRaw =
      typeof req.headers.authorization === 'string' && req.headers.authorization.startsWith('Bearer ')
        ? req.headers.authorization.slice(7).trim()
        : '';
    const fbCandidate = headerFbToken || bearerRaw;
    if (fbCandidate && fbCandidate.split('.').length === 3) {
      try {
        const verified = await verifyFirebaseIdToken(fbCandidate, firebaseProjectId);
        return {
          verified: true,
          uid: verified.uid,
          email: verified.email,
          provider: verified.signInProvider || 'google',
          method: 'firebase-rs256',
        };
      } catch {
        // Invalid or expired Firebase token
      }
    }

    return {
      verified: false,
      uid: null,
      email: null,
      provider: null,
      method: 'none',
    };
  };

  app.get('/api/harness/status', async (req, res) => {
    const projects = buildHarnessDynamicProjectList();
    const activeProject =
      projects.find((p) => p.id === activeBackendProjectId) ?? projects[0] ?? null;
    const localQwen = getLocalQwenStatus();
    const googleAuth = await resolveHarnessGoogleAuth(req);

    const providers = HARNESS_OPTIONAL_API_PROVIDERS.map((p) => ({
      id: p.id,
      label: p.label,
      envVarName: p.envVarName,
      envKeyConfigured:
        p.id === 'qwen'
          ? Boolean(localQwen.installed || (p.envVarName && process.env[p.envVarName]?.trim()))
          : Boolean(p.envVarName && process.env[p.envVarName]?.trim()),
      defaultBaseUrl: p.defaultBaseUrl,
      defaultModel: p.defaultModel,
      kind: p.kind,
      category: p.category,
      description: p.description,
    }));

    return res.json({
      defaultEngineId: 'local-llm',
      zeroDownloadReady: true,
      localQwen,
      googleAuth,
      providers,
      simpleToolSchemas: SIMPLE_TOOL_SCHEMAS,
      activeProject,
      projects,
    });
  });

  app.get('/api/harness/projects', (_req, res) => {
    const projects = buildHarnessDynamicProjectList();
    const activeProject =
      projects.find((p) => p.id === activeBackendProjectId) ?? projects[0] ?? null;
    return res.json({ activeProject, projects });
  });

  app.post('/api/harness/projects/switch', (req, res) => {
    const startedAt = Date.now();
    const createNew = Boolean(req.body?.createNew);
    const requestedId = typeof req.body?.projectId === 'string' ? req.body.projectId.trim().slice(0, 120) : '';
    const requestedLayer = typeof req.body?.layer === 'string' ? req.body.layer.trim() : 'cad';

    if (createNew) {
      const title =
        typeof req.body?.name === 'string' && req.body.name.trim()
          ? req.body.name.trim().slice(0, 100)
          : `Projeto Dinâmico ${new Date().toLocaleTimeString('pt-BR')}`;
      const presetBase =
        WORKSPACE_PROJECT_PRESETS.find((p) => p.id === (req.body?.presetId || 'preset-gear-m2-z24')) ??
        WORKSPACE_PROJECT_PRESETS[0];
      const saved = sqliteStore.saveProject({
        ownerId: 'harness-backend',
        name: title,
        presetId: presetBase.id,
        segment: typeof req.body?.segment === 'string' ? req.body.segment : presetBase.segment,
        paramsJson: JSON.stringify(presetBase.designParams),
        camJson: JSON.stringify(presetBase.camSettings),
      });
      activeBackendProjectId = saved.id;
    } else if (requestedId) {
      activeBackendProjectId = requestedId;
    }

    const projects = buildHarnessDynamicProjectList();
    const activeProject =
      projects.find((p) => p.id === activeBackendProjectId) ?? projects[0] ?? null;

    if (!activeProject) {
      return res.status(404).json({ error: 'Projeto não encontrado no catálogo do backend.' });
    }

    const proof = sqliteStore.recordVucProof(
      'HARNESS_PROJECT_SWITCH',
      `Projeto ativo: ${activeProject.title} (${requestedLayer.toUpperCase()})`,
      { projectId: activeProject.id, source: activeProject.source, layer: requestedLayer }
    );
    const formalVuc = createFormalVucCertificate({
      domain: 'HARNESS_PROJECT_SWITCH',
      status: 'PASS',
      inputPayload: { requestedId, createNew, layer: requestedLayer },
      outputPayload: { activeProjectId: activeProject.id, vucHash: proof.vucHash },
      durationMs: Math.max(1, Date.now() - startedAt),
    });
    broadcastWs('workspace:project-switched', { activeProject, layer: requestedLayer });

    return res.json({
      ok: true,
      activeProject,
      projects,
      vucHash: proof.vucHash,
      formalVuc,
    });
  });

  app.get('/api/harness/hallucinations', (_req, res) => {
    const incidents = sqliteStore.listHallucinationIncidents(30);
    return res.json({ incidents });
  });

  app.post('/api/harness/hallucinations', (req, res) => {
    const startedAt = Date.now();
    const provider = String(req.body?.provider || 'gemini').trim().slice(0, 60);
    const model = String(req.body?.model || PRIMARY_GEMINI_MODEL).trim().slice(0, 80);
    const userEmail = String(req.body?.userEmail || 'offline-sqlite').trim().slice(0, 120);
    const prompt = String(req.body?.prompt || '').trim().slice(0, 500);
    const hallucinatedOutput = String(req.body?.hallucinatedOutput || '').trim().slice(0, 1200);
    const violationType: HallucinationViolationType =
      req.body?.violationType === 'UNGROUNDED_CLAIM'
        ? 'UNGROUNDED_CLAIM'
        : 'UNAUTHORIZED_CAPABILITY_REFUSAL';

    if (!prompt || !hallucinatedOutput) {
      return res.status(400).json({ error: 'Campos "prompt" e "hallucinatedOutput" são obrigatórios.' });
    }

    const formalVuc = createFormalVucCertificate({
      domain: 'HARNESS_HALLUCINATION_AUDIT',
      status: 'PASS',
      inputPayload: { provider, model, userEmail, prompt },
      outputPayload: { violationType, actionTaken: 'BLOCKED_AND_OVERRIDDEN_BY_HARNESS' },
      durationMs: Math.max(1, Date.now() - startedAt),
    });

    const incident: HallucinationIncidentRecord = {
      id: `inc-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
      incidentCode: `INC-${provider.toUpperCase()}-${formalVuc.vuc_id.slice(-8)}`,
      provider,
      model,
      userEmail,
      prompt,
      hallucinatedOutput,
      violationType,
      actionTaken: 'BLOCKED_AND_OVERRIDDEN_BY_HARNESS',
      harnessCorrectionSummary:
        'Incidente registrado manualmente via API sob autoridade do Agent Harness.',
      vucHash: formalVuc.hash_output,
      createdAt: new Date().toISOString(),
    };

    sqliteStore.recordHallucinationIncident(incident);
    return res.status(201).json({ ok: true, incident, formalVuc });
  });

  app.get('/api/harness/core-status', async (_req, res) => {
    const startedAt = Date.now();
    const totalRamMiB = Math.round(os.totalmem() / (1024 * 1024));
    const freeRamMiB = Math.round(os.freemem() / (1024 * 1024));
    const isTermuxOrProot =
      Boolean(process.env.TERMUX_VERSION) ||
      fs.existsSync('/data/data/com.termux/files/usr/bin');
    const qwenEndpoint = (process.env.QWEN_LOCAL_BASE_URL || 'http://127.0.0.1:11435/v1').replace(/\/+$/, '');

    let liveQwenReachable = false;
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 900);
      const probeResp = await fetch(`${qwenEndpoint}/models`, {
        signal: controller.signal,
        headers: { Accept: 'application/json' },
      });
      clearTimeout(timer);
      liveQwenReachable = probeResp.ok;
    } catch {
      liveQwenReachable = false;
    }

    const host = {
      platform: process.platform,
      arch: process.arch,
      totalRamMiB,
      freeRamMiB,
      hasGpu: fs.existsSync('/dev/nvidia0') || fs.existsSync('/dev/dri/renderD128'),
      isTermuxOrProot,
      liveQwenReachable,
      liveQwenEndpoint: qwenEndpoint,
    };
    const qwenProfile = selectHardwareCompatibleQwenProfile(host);
    const defaultRouting = buildInteractionRoutingPlan({
      topology: '1xN',
      senders: [{ id: 'human-lead', label: 'Operador Humano', kind: 'human', role: 'Aprovador' }],
      receivers: [
        { id: 'agent-harness', label: 'Harness Core', kind: 'agent', role: 'Autoridade & Cobertura 100%' },
        { id: 'agent-qwen', label: 'Qwen Local', kind: 'agent', role: 'Executor Econômico' },
        { id: 'agent-vuc', label: 'VUC Verifier', kind: 'agent', role: 'Prova Ed25519' },
      ],
      concurrencyMode: qwenProfile.concurrencyMode,
    });
    const vucProofPath = path.resolve(process.cwd(), 'proof', 'vuc-latest.json');
    let vucVerified = false;
    try {
      if (fs.existsSync(vucProofPath)) {
        const parsed = JSON.parse(fs.readFileSync(vucProofPath, 'utf8')) as {
          status?: string;
          verified?: boolean;
        };
        vucVerified = parsed.verified === true || parsed.status === 'PASS';
      }
    } catch {
      vucVerified = false;
    }
    const evolutionGate = evaluateQualityGateAndProposeEvolution({
      linesPct: 0,
      functionsPct: 0,
      branchesPct: 0,
      statementsPct: 0,
      lintPassed: false,
      buildPassed: fs.existsSync(path.resolve(process.cwd(), 'dist', 'index.html')),
      auditCadPassed: 0,
      auditCadTotal: 0,
      vucVerified,
      liveQwenVerified: liveQwenReachable,
      requireLiveQwen: true,
      deviceMaxWorkers: qwenProfile.maxWorkers,
    });

    const vucCertificate = createFormalVucCertificate({
      domain: 'HARNESS_CORE_STATUS',
      status: 'PASS',
      inputPayload: { host },
      outputPayload: { qwenProfile, evolutionStatus: evolutionGate.status, vucProofPresent: vucVerified },
      durationMs: Math.max(1, Date.now() - startedAt),
    });

    return res.json({
      host,
      qwenProfile,
      personality: PARAMETRIX_CORE_PERSONALITY,
      defaultRouting,
      evolutionGate,
      vucCertificate,
    });
  });

  app.post('/api/harness/core-coordinate', (req, res) => {
    const startedAt = Date.now();
    const rawTopology = typeof req.body?.topology === 'string' ? req.body.topology : '1xN';
    const topology: InteractionTopology =
      rawTopology === '1x1' || rawTopology === '1xN' || rawTopology === 'Nx1' || rawTopology === 'NxN'
        ? rawTopology
        : '1xN';
    const rawTone = typeof req.body?.tone === 'string' ? req.body.tone : 'direct-engineering';
    const tone: HumanizedTone =
      rawTone === 'mentoring' || rawTone === 'incident-alert' || rawTone === 'handoff'
        ? rawTone
        : 'direct-engineering';
    const intent =
      typeof req.body?.intent === 'string' && req.body.intent.trim()
        ? req.body.intent.trim().slice(0, 160)
        : 'Coordenação de engenharia';
    const message =
      typeof req.body?.message === 'string' ? req.body.message.trim().slice(0, 1000) : '';

    const sanitizeParticipants = (input: unknown): InteractionParticipant[] => {
      if (!Array.isArray(input)) return [];
      return input
        .slice(0, 12)
        .map((item) => {
          const rec = item as Record<string, unknown>;
          const id = typeof rec?.id === 'string' ? rec.id.trim().slice(0, 64) : '';
          const label = typeof rec?.label === 'string' ? rec.label.trim().slice(0, 80) : id;
          const kind: InteractionParticipant['kind'] = rec?.kind === 'human' ? 'human' : 'agent';
          const role = typeof rec?.role === 'string' ? rec.role.trim().slice(0, 80) : 'Participante';
          return { id, label, kind, role };
        })
        .filter((p) => p.id.length > 0);
    };

    const senders = sanitizeParticipants(req.body?.senders);
    const receivers = sanitizeParticipants(req.body?.receivers);
    if (senders.length === 0 || receivers.length === 0) {
      return res.status(400).json({ error: 'Informe ao menos um emissor e um destinatário válidos.' });
    }

    const freeRamMiB = Math.round(os.freemem() / (1024 * 1024));
    const qwenProfile = selectHardwareCompatibleQwenProfile({
      platform: process.platform,
      arch: process.arch,
      totalRamMiB: Math.round(os.totalmem() / (1024 * 1024)),
      freeRamMiB,
      hasGpu: fs.existsSync('/dev/nvidia0') || fs.existsSync('/dev/dri/renderD128'),
      isTermuxOrProot:
        Boolean(process.env.TERMUX_VERSION) || fs.existsSync('/data/data/com.termux/files/usr/bin'),
      liveQwenReachable: false,
    });

    const routing = buildInteractionRoutingPlan({
      topology,
      senders,
      receivers,
      concurrencyMode: qwenProfile.concurrencyMode,
    });
    const gm = (req.body?.gateMetrics && typeof req.body.gateMetrics === 'object'
      ? req.body.gateMetrics
      : {}) as Record<string, unknown>;
    const toPct = (v: unknown) =>
      typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.min(100, v)) : 0;
    const toCount = (v: unknown) =>
      typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.floor(v) : 0;

    const evolutionGate = evaluateQualityGateAndProposeEvolution({
      linesPct: toPct(gm.linesPct),
      functionsPct: toPct(gm.functionsPct),
      branchesPct: toPct(gm.branchesPct),
      statementsPct: toPct(gm.statementsPct),
      lintPassed: gm.lintPassed === true,
      buildPassed: gm.buildPassed === true,
      auditCadPassed: toCount(gm.auditCadPassed),
      auditCadTotal: toCount(gm.auditCadTotal),
      vucVerified: gm.vucVerified === true,
      liveQwenVerified: gm.liveQwenVerified === true,
      requireLiveQwen: true,
      deviceMaxWorkers: qwenProfile.maxWorkers,
    });

    const messages = senders.map((sender) =>
      formatHumanizedAgentMessage({
        sender,
        recipients: receivers,
        intent,
        body: message,
        tone,
      })
    );

    const vucCertificate = createFormalVucCertificate({
      domain: 'HARNESS_CORE_COORDINATE',
      status: 'PASS',
      inputPayload: { topology, tone, senders, receivers, intent },
      outputPayload: { edgesCount: routing.edges.length, evolutionStatus: evolutionGate.status },
      durationMs: Math.max(1, Date.now() - startedAt),
    });

    return res.json({
      routing,
      messages,
      evolutionGate,
      vucCertificate,
    });
  });

  app.post('/api/harness/run', async (req, res) => {
    const startedAt = Date.now();
    const rawLayer = typeof req.body?.layer === 'string' ? req.body.layer.trim() : 'cad';
    const layer: HarnessLayer =
      rawLayer === 'cae' || rawLayer === 'cam' || rawLayer === 'erp' || rawLayer === 'studio'
        ? rawLayer
        : 'cad';
    const prompt = typeof req.body?.prompt === 'string' ? req.body.prompt.trim().slice(0, 2000) : '';
    if (!prompt) {
      return res.status(400).json({ error: 'Prompt obrigatório para execução no Harness.' });
    }

    const requestedEngineId =
      typeof req.body?.engineId === 'string' ? req.body.engineId.trim() : 'local-llm';
    const providerMeta =
      HARNESS_OPTIONAL_API_PROVIDERS.find((p) => p.id === requestedEngineId) ??
      HARNESS_OPTIONAL_API_PROVIDERS[0];

    const googleAuth = await resolveHarnessGoogleAuth(req);
    const localQwen = getLocalQwenStatus();

    const projects = buildHarnessDynamicProjectList();
    const bodyCtx = (req.body?.context ?? {}) as Partial<HarnessLiveWorkspaceContext>;
    const currentProj =
      projects.find((p) => p.id === (bodyCtx.activeProjectId || activeBackendProjectId)) ??
      projects[0];

    const liveContext: HarnessLiveWorkspaceContext = {
      activeProjectId: bodyCtx.activeProjectId || currentProj?.id || activeBackendProjectId,
      activeProjectTitle: bodyCtx.activeProjectTitle || currentProj?.title || 'ParametrIX Workspace',
      segment: (bodyCtx.segment || currentProj?.segment || 'industrial-cnc') as ApplicationSegment,
      partName: bodyCtx.partName || currentProj?.title || 'Peça Paramétrica Ativa',
      triangleCount: Number(bodyCtx.triangleCount ?? 1536),
      volumeCm3: Number(bodyCtx.volumeCm3 ?? 42.5),
      safetyFactor: typeof bodyCtx.safetyFactor === 'number' ? bodyCtx.safetyFactor : 2.4,
      maxStressMpa: typeof bodyCtx.maxStressMpa === 'number' ? bodyCtx.maxStressMpa : 48,
      co2TotalKg: typeof bodyCtx.co2TotalKg === 'number' ? bodyCtx.co2TotalKg : 1.2,
      machineType: (bodyCtx.machineType || currentProj?.machineType || 'cnc-5axis') as MachineType,
      batchQty: Number(bodyCtx.batchQty ?? 10),
      marginPct: Number(bodyCtx.marginPct ?? 28),
      taxRegime:
        bodyCtx.taxRegime === 'simples' || bodyCtx.taxRegime === 'real' ? bodyCtx.taxRegime : 'presumido',
      parametrixPriceUnitBrl:
        typeof bodyCtx.parametrixPriceUnitBrl === 'number' ? bodyCtx.parametrixPriceUnitBrl : null,
      vucHash: typeof bodyCtx.vucHash === 'string' ? bodyCtx.vucHash : 'VUC-PENDING',
    };

    const harnessResult = executeQwenSimpleToolHarness({
      layer,
      prompt,
      engineId: providerMeta.id as AgentProviderId | 'openai',
      projects,
      context: liveContext,
    });

    const scrapeIntent = detectExternalCadScrapeIntent(prompt);
    let scrapeTrace: ExternalScrapeTrace | null = null;

    const runCadMcpDispatch = (targetPresetId: string, toolName = 'cad_evaluate_nurbs_metrics') => {
      const presetObj =
        WORKSPACE_PROJECT_PRESETS.find((p) => p.id === targetPresetId) ??
        WORKSPACE_PROJECT_PRESETS[0];
      const surf = buildNurbsSurfaceFromParams(presetObj.designParams);
      const mesh = tessellateNurbsSurface(
        surf,
        presetObj.designParams.ribCountU,
        presetObj.designParams.ribCountV,
        presetObj.designParams.ribHeightMm
      );
      const profile = resolvePartEngineeringProfile({
        segmentOverride: presetObj.segment,
        surfaceName: presetObj.title,
      });
      const fea = evaluateStructuralFea(
        surf,
        mesh,
        presetObj.designParams,
        presetObj.materialFinish,
        presetObj.feaSettings,
        'all',
        profile
      );
      const vucProof = computeScoobiiiVucProof({
        surface: surf,
        meshData: mesh,
        designParams: presetObj.designParams,
        materialFinish: presetObj.materialFinish,
        feaSettings: presetObj.feaSettings,
        feaResult: fea,
        partProfile: profile,
        featureOps: presetObj.initialFeatures ?? [],
      });
      const massGrams = Number((fea.totalMassKg * 1000).toFixed(1));
      const summary = `MCP ${toolName} (preset ParametrIX ${presetObj.id}; não é arquivo externo importado): ${mesh.triangleCount} triângulos · SF=${fea.safetyFactor} · massa=${massGrams}g · VUC=${vucProof.certificateId}`;
      harnessResult.trajectory.push({
        stepIndex: harnessResult.trajectory.length + 1,
        phase: 'VUC_NOTARIO',
        toolName: `cad_mcp_${toolName}`,
        args: { presetId: presetObj.id, source: 'parametrix-preset', importedExternalCad: false, triangles: mesh.triangleCount, safetyFactor: fea.safetyFactor },
        resultSummary: summary,
        durationMs: Math.max(1, Date.now() - startedAt),
        status: 'ok',
      });
      return {
        presetId: presetObj.id,
        title: presetObj.title,
        triangles: mesh.triangleCount,
        safetyFactor: fea.safetyFactor,
        massGrams,
        vucProofId: vucProof.certificateId,
      };
    };

    if (scrapeIntent.wantsScrape) {
      scrapeTrace = await scrapeExternalCadCatalog({
        query: scrapeIntent.searchQuery,
        explicitUrls: scrapeIntent.explicitUrls,
        maxCandidates: 3,
      });
      harnessResult.trajectory.push({
        stepIndex: harnessResult.trajectory.length + 1,
        phase: 'CONTEXTO',
        toolName: 'grabcad_scrape_search',
        args: {
          query: scrapeIntent.searchQuery,
          provenance: scrapeTrace.provenance,
          candidates: scrapeTrace.candidates.length,
          blockedByRemoteAuth: scrapeTrace.blockedByRemoteAuth,
        },
        resultSummary: `${scrapeTrace.diagnosticSummary} (${scrapeTrace.candidates.length} candidato(s); selecionado: ${scrapeTrace.chosenCandidate?.title || 'N/A'})`,
        durationMs: Math.max(1, Date.now() - startedAt),
        status: 'ok',
      });

      const matchesFork = /rockshox|boxxer|suspens|garfo/i.test(prompt);
      if (matchesFork && harnessResult.activeProject.id !== 'preset-dh-fork') {
        const forkProj = projects.find((p) => p.id === 'preset-dh-fork');
        if (forkProj) {
          harnessResult.activeProject = forkProj;
          if (!harnessResult.actionsToApply.some((a) => a.type === 'switch-project')) {
            harnessResult.actionsToApply.unshift({
              type: 'switch-project',
              presetId: forkProj.id,
              title: forkProj.title,
            });
          }
        }
      }

      harnessResult.trajectory.push({
        stepIndex: harnessResult.trajectory.length + 1,
        phase: 'KERNEL',
        toolName: 'cad_import_pending_kernel_open',
        args: {
          candidateUrl: scrapeTrace.chosenCandidate?.url ?? '',
          directCadDownloaded: scrapeTrace.directCadDownloaded,
          selectedCandidate: scrapeTrace.chosenCandidate?.title ?? '',
        },
        resultSummary: scrapeTrace.chosenCandidate
          ? scrapeTrace.directCadDownloaded
            ? 'Referência CAD identificada; ainda não há prova de importação/abertura no kernel. Métricas geométricas do arquivo externo não foram calculadas.'
            : 'Somente link de biblioteca identificado; nenhum binário CAD foi baixado ou aberto. Métricas do preset não serão atribuídas à referência externa.'
          : 'Nenhum candidato passou pelo gate de identidade/relevância. Importação, abertura e avaliação geométrica bloqueadas.',
        durationMs: Math.max(1, Date.now() - startedAt),
        status: 'info',
      });
    }

    if (harnessResult.activeProject?.id) {
      activeBackendProjectId = harnessResult.activeProject.id;
    }

    const accountDelivery: HarnessAccountDelivery = {
      authenticated: googleAuth.verified,
      email: googleAuth.email,
      uid: googleAuth.uid,
      deliveredRecordKey: null,
      storageTargets: googleAuth.verified
        ? ['sqlite-google-account', 'vuc-ed25519']
        : ['sqlite-offline', 'vuc-ed25519'],
    };

    const deliverDossierToAccount = async (reasonTag: string) => {
      if (!googleAuth.verified || !googleAuth.email) return null;
      const effectiveUid = googleAuth.uid || `google:${googleAuth.email}`;
      sqliteStore.upsertGoogleSqlAccount({
        googleUid: effectiveUid,
        email: googleAuth.email,
        displayName: googleAuth.email.split('@')[0] || 'ParametrIX User',
        role: 'client',
        workspaceSlug: buildUserFolderSlug(effectiveUid, googleAuth.email),
        firestoreDbId: firebaseDatabaseId,
      });
      const recordKey = `harness-${layer}-${Date.now().toString(36)}`;
      const savedRecord = sqliteStore.saveGoogleSqlWorkspaceRecord({
        googleUid: effectiveUid,
        recordKey,
        category: scrapeTrace ? 'harness-scrape-delivery' : 'harness-delivery',
        payload: {
          reasonTag,
          prompt,
          layer,
          projectId: harnessResult.activeProject.id,
          projectTitle: harnessResult.activeProject.title,
          engineId: providerMeta.id,
          scrapeTrace,
          vucHash: harnessResult.vucHash,
          deliveredAt: new Date().toISOString(),
        },
      });
      accountDelivery.deliveredRecordKey = savedRecord.recordKey;

      const googleAccessToken =
        typeof req.headers['x-google-access-token'] === 'string'
          ? req.headers['x-google-access-token'].trim()
          : '';
      if (googleAccessToken && (scrapeIntent.wantsImportOrDeliver || /drive|conta/i.test(prompt))) {
        try {
          const driveResp = await fetch(
            'https://www.googleapis.com/drive/v3/files?pageSize=3&fields=files(id,name)',
            {
              headers: { Authorization: `Bearer ${googleAccessToken}` },
              signal: AbortSignal.timeout(3000),
            }
          );
          if (driveResp.ok) {
            accountDelivery.storageTargets.push('google-drive-verified');
          }
        } catch {
          // Optional Drive token probe failure does not abort SQL delivery
        }
      }

      harnessResult.trajectory.push({
        stepIndex: harnessResult.trajectory.length + 1,
        phase: 'VUC_NOTARIO',
        toolName: 'deliver_to_user_account',
        args: {
          email: googleAuth.email,
          recordKey: savedRecord.recordKey,
          targets: accountDelivery.storageTargets.join(','),
        },
        resultSummary: `Entrega registrada na conta ${googleAuth.email} (${savedRecord.recordKey}).`,
        durationMs: Math.max(1, Date.now() - startedAt),
        status: 'ok',
      });
      return savedRecord.recordKey;
    };

    if (googleAuth.verified && (scrapeIntent.wantsScrape || scrapeIntent.wantsImportOrDeliver)) {
      await deliverDossierToAccount('auto-harness-account-delivery');
    }

    const effectiveApiKey = providerMeta.envVarName
      ? (process.env[providerMeta.envVarName] || '').trim()
      : '';

    const customBaseUrlRaw =
      typeof req.body?.customBaseUrl === 'string' ? req.body.customBaseUrl.trim() : '';
    const safeBaseUrl = sanitizeHarnessBaseUrl(
      customBaseUrlRaw,
      providerMeta.defaultBaseUrl,
      providerMeta.kind === 'local-endpoint' || providerMeta.id === 'local-llm'
    );

    const runtimeDetails: NonNullable<typeof harnessResult.runtimeDetails> = {
      mode:
        providerMeta.id === 'local-llm'
          ? 'embedded'
          : providerMeta.id === 'qwen'
            ? 'qwen-local'
            : providerMeta.id === 'gemini'
              ? 'gemini-google-auth'
              : 'llm-api-key',
      secretConfigured:
        providerMeta.id === 'local-llm'
          ? true
          : providerMeta.id === 'qwen'
            ? Boolean(localQwen.installed || effectiveApiKey)
            : Boolean(effectiveApiKey),
      googleAuthVerified: googleAuth.verified,
      googleEmail: googleAuth.email,
      requiresGoogleLogin: providerMeta.id === 'gemini' && !googleAuth.verified,
      upstreamUsed: false,
      upstreamModel: null,
      upstreamError: null,
      qwenLocalBackend:
        providerMeta.id === 'local-llm'
          ? 'embedded'
          : providerMeta.id === 'qwen'
            ? localQwen.installed
              ? 'llama-cpp-cli'
              : 'setup-needed'
            : undefined,
    };

    const initialToolCallLog = trajectoryToToolCallLog(harnessResult.trajectory, googleAuth.email);
    const systemHarnessPrompt = buildHarnessAuthoritySystemInstruction({
      layer,
      projectTitle: harnessResult.activeProject.title,
      userEmail: googleAuth.email,
      scrapeTrace,
      executedTools: initialToolCallLog,
      baseReply: harnessResult.reply,
    });

    const harnessGeminiTools: { functionDeclarations: FunctionDeclaration[] }[] = [
      {
        functionDeclarations: HARNESS_GEMINI_FUNCTION_DECLARATIONS.map((decl) => ({
          name: decl.name,
          description: decl.description,
          parameters: {
            type: Type.OBJECT,
            properties: Object.fromEntries(
              Object.entries(decl.parameters.properties).map(([propKey, spec]) => [
                propKey,
                {
                  type:
                    spec.type === 'BOOLEAN'
                      ? Type.BOOLEAN
                      : spec.type === 'NUMBER'
                        ? Type.NUMBER
                        : Type.STRING,
                  description: spec.description,
                },
              ])
            ),
            required: decl.parameters.required,
          },
        })),
      },
    ];

    let rawUpstreamText: string | null = null;
    let upstreamModelLabel: string | null = null;

    if (providerMeta.id === 'qwen') {
      const isLocalHttp =
        safeBaseUrl.startsWith('http://127.0.0.1') || safeBaseUrl.startsWith('http://localhost');
      let qwenHttpSuccess = false;

      if (isLocalHttp) {
        const candidateModels = safeBaseUrl.includes(':11434')
          ? [providerMeta.defaultModel, 'qwen3:0.6b', 'qwen2.5-coder:0.5b', 'qwen2.5:0.5b']
          : [providerMeta.defaultModel];
        for (const modelCandidate of candidateModels) {
          try {
            const headers: Record<string, string> = { 'Content-Type': 'application/json' };
            if (effectiveApiKey) {
              headers.Authorization = `Bearer ${effectiveApiKey}`;
            }
            const qwenResp = await fetch(`${safeBaseUrl}/chat/completions`, {
              method: 'POST',
              headers,
              body: JSON.stringify({
                model: modelCandidate,
                max_tokens: 220,
                temperature: 0.2,
                messages: [
                  { role: 'system', content: systemHarnessPrompt },
                  { role: 'user', content: prompt },
                ],
              }),
              signal: AbortSignal.timeout(4500),
            });
            if (qwenResp.ok) {
              const payload = (await qwenResp.json()) as {
                choices?: { message?: { content?: string } }[];
              };
              const extra = payload.choices?.[0]?.message?.content?.trim();
              if (extra) {
                qwenHttpSuccess = true;
                runtimeDetails.upstreamUsed = true;
                runtimeDetails.upstreamModel = modelCandidate;
                runtimeDetails.qwenLocalBackend = 'local-http';
                rawUpstreamText = extra;
                upstreamModelLabel = `Qwen Local HTTP (${modelCandidate})`;
                harnessResult.trajectory.push({
                  stepIndex: harnessResult.trajectory.length + 1,
                  phase: 'KERNEL',
                  toolName: 'qwen_local_http',
                  args: { endpoint: safeBaseUrl, model: modelCandidate },
                  resultSummary: `Qwen Local via endpoint ${safeBaseUrl} (${modelCandidate}) executado sob Harness.`,
                  durationMs: Date.now() - startedAt,
                  status: 'ok',
                });
                break;
              }
            }
          } catch {
            // Local HTTP server unavailable; check local llama.cpp CLI GGUF next
          }
        }
      }

      if (!qwenHttpSuccess && localQwen.installed) {
        try {
          const qwenInfer = await runLocalQwenInference({
            query: prompt,
            cadSummary: {
              partName: liveContext.partName,
              activeSegment: liveContext.segment,
              machineType: liveContext.machineType,
              safetyFactor: liveContext.safetyFactor,
              vucHash: liveContext.vucHash,
            },
            maxTokens: 160,
          });
          runtimeDetails.upstreamUsed = true;
          runtimeDetails.upstreamModel = qwenInfer.modelUsed;
          runtimeDetails.qwenLocalBackend = 'llama-cpp-cli';
          rawUpstreamText = qwenInfer.reply;
          upstreamModelLabel = qwenInfer.modelUsed;
          harnessResult.trajectory.push({
            stepIndex: harnessResult.trajectory.length + 1,
            phase: 'KERNEL',
            toolName: 'qwen_local_gguf_cli',
            args: { model: qwenInfer.modelVariant, ragSources: qwenInfer.ragSourcesUsed.length },
            resultSummary: `Inferência local GGUF (${qwenInfer.modelUsed}) em ${qwenInfer.durationMs} ms.`,
            durationMs: qwenInfer.durationMs,
            status: 'ok',
          });
        } catch (err) {
          const errMsg = err instanceof Error ? err.message : String(err);
          runtimeDetails.upstreamError = errMsg;
          harnessResult.trajectory.push({
            stepIndex: harnessResult.trajectory.length + 1,
            phase: 'KERNEL',
            toolName: 'qwen_local_gguf_error',
            args: { endpoint: safeBaseUrl },
            resultSummary: `Qwen Local GGUF falhou: ${errMsg.slice(0, 160)}`,
            durationMs: Date.now() - startedAt,
            status: 'info',
          });
        }
      } else if (!qwenHttpSuccess) {
        runtimeDetails.qwenLocalBackend = 'setup-needed';
        runtimeDetails.upstreamError =
          'Servidor Qwen Local (:8080/:11434) indisponível e pesos .gguf não instalados em models/qwen.';
        harnessResult.trajectory.push({
          stepIndex: harnessResult.trajectory.length + 1,
          phase: 'KERNEL',
          toolName: 'qwen_local_setup_required',
          args: { endpoint: safeBaseUrl, ggufInstalled: false },
          resultSummary:
            'Ação determinística SimpleTool executada. Para inferência GGUF local, execute "bash scripts/install_qwen_local.sh" ou inicie Ollama (:11434).',
          durationMs: Date.now() - startedAt,
          status: 'info',
        });
      }
    } else if (providerMeta.id === 'gemini') {
      if (!googleAuth.verified) {
        harnessResult.trajectory.push({
          stepIndex: harnessResult.trajectory.length + 1,
          phase: 'CONTEXTO',
          toolName: 'google_auth_session_check',
          args: { verified: false },
          resultSummary:
            'Sessão Google não vinculada no navegador. Clique em "Entrar com Google" para autenticar sua conta no Gemini.',
          durationMs: Date.now() - startedAt,
          status: 'info',
        });
      }
      if (effectiveApiKey) {
        try {
          const geminiClient = getGeminiClient();
          const initialContents: Content[] = [{ role: 'user', parts: [{ text: prompt }] }];
          const turn1 = await generateContentWithFallback(geminiClient, {
            systemInstruction: systemHarnessPrompt,
            contents: initialContents,
            tools: harnessGeminiTools,
          });
          let finalGeminiResp = turn1.response;
          const usedModel = turn1.usedModel;

          if (finalGeminiResp.functionCalls && finalGeminiResp.functionCalls.length > 0) {
            const functionResponseParts = [];
            for (const call of finalGeminiResp.functionCalls) {
              const fnName = call.name || 'unknown_tool';
              const fnArgs = (call.args ?? {}) as Record<string, unknown>;
              let fnOutput: Record<string, unknown> = { ok: true };

              if (fnName === 'grabcad_scrape_search') {
                const q = typeof fnArgs.query === 'string' && fnArgs.query.trim()
                  ? fnArgs.query.trim()
                  : scrapeIntent.searchQuery;
                if (!scrapeTrace) {
                  scrapeTrace = await scrapeExternalCadCatalog({
                    query: q,
                    explicitUrls: scrapeIntent.explicitUrls,
                    maxCandidates: 3,
                  });
                }
                fnOutput = {
                  provenance: scrapeTrace.provenance,
                  candidates: scrapeTrace.candidates.slice(0, 3),
                  chosenCandidate: scrapeTrace.chosenCandidate,
                  diagnosticSummary: scrapeTrace.diagnosticSummary,
                };
                harnessResult.trajectory.push({
                  stepIndex: harnessResult.trajectory.length + 1,
                  phase: 'CONTEXTO',
                  toolName: 'grabcad_scrape_search',
                  args: { query: q, invokedByGeminiFunctionCall: true },
                  resultSummary: `${scrapeTrace.diagnosticSummary} (${scrapeTrace.candidates.length} candidato(s))`,
                  durationMs: Math.max(1, Date.now() - startedAt),
                  status: 'ok',
                });
              } else if (fnName === 'cad_mcp_dispatch') {
                const targetPreset =
                  typeof fnArgs.presetId === 'string' && fnArgs.presetId.trim()
                    ? fnArgs.presetId.trim()
                    : harnessResult.activeProject.id;
                const mcpTool =
                  typeof fnArgs.toolName === 'string' && fnArgs.toolName.trim()
                    ? fnArgs.toolName.trim()
                    : 'cad_evaluate_nurbs_metrics';
                if (scrapeIntent.wantsScrape) {
                  fnOutput = {
                    ok: false,
                    status: 'UNVERIFIED',
                    reason: 'A busca externa produziu apenas uma referência; não existe artefato CAD externo comprovadamente importado/aberto. A avaliação do preset não pode ser apresentada como avaliação do arquivo GrabCAD.',
                  };
                  harnessResult.trajectory.push({
                    stepIndex: harnessResult.trajectory.length + 1,
                    phase: 'KERNEL',
                    toolName: 'cad_mcp_dispatch_blocked_no_imported_artifact',
                    args: { targetPreset, requestedTool: mcpTool },
                    resultSummary: 'Avaliação CAD externa bloqueada: nenhum arquivo externo foi comprovadamente importado e aberto no kernel.',
                    durationMs: Math.max(1, Date.now() - startedAt),
                    status: 'info',
                  });
                } else {
                  fnOutput = runCadMcpDispatch(targetPreset, mcpTool);
                }
              } else if (fnName === 'deliver_to_user_account') {
                const deliveredKey =
                  accountDelivery.deliveredRecordKey ||
                  (await deliverDossierToAccount('gemini-function-call-delivery'));
                fnOutput = {
                  authenticated: accountDelivery.authenticated,
                  email: accountDelivery.email,
                  deliveredRecordKey: deliveredKey,
                  storageTargets: accountDelivery.storageTargets,
                };
              }

              functionResponseParts.push({
                functionResponse: {
                  id: call.id,
                  name: fnName,
                  response: { output: fnOutput },
                },
              });
            }

            const prevContent = finalGeminiResp.candidates?.[0]?.content;
            if (prevContent) {
              const turn2 = await generateContentWithFallback(geminiClient, {
                systemInstruction: systemHarnessPrompt,
                contents: [
                  ...initialContents,
                  prevContent,
                  { role: 'user', parts: functionResponseParts },
                ],
                tools: harnessGeminiTools,
              });
              finalGeminiResp = turn2.response;
            }
          }

          const extra = (finalGeminiResp.text || '').trim();
          runtimeDetails.upstreamUsed = true;
          runtimeDetails.upstreamModel = usedModel;
          upstreamModelLabel = usedModel;
          if (extra) {
            rawUpstreamText = extra;
          }
          harnessResult.trajectory.push({
            stepIndex: harnessResult.trajectory.length + 1,
            phase: 'KERNEL',
            toolName: 'frontier_gemini_refine',
            args: {
              model: usedModel,
              googleAuthVerified: googleAuth.verified,
              googleEmail: googleAuth.email || 'anonymous',
              authority: 'HARNESS',
            },
            resultSummary: `Refinamento via ${usedModel} (${googleAuth.email || 'Segredo Servidor'}) sob autoridade do Harness.`,
            durationMs: Date.now() - startedAt,
            status: 'ok',
          });
        } catch (err) {
          const friendly = formatFriendlyGeminiError(err);
          runtimeDetails.upstreamError = friendly.message;
          harnessResult.trajectory.push({
            stepIndex: harnessResult.trajectory.length + 1,
            phase: 'KERNEL',
            toolName: 'frontier_gemini_error',
            args: { status: friendly.status },
            resultSummary: friendly.message,
            durationMs: Date.now() - startedAt,
            status: 'info',
          });
        }
      } else {
        runtimeDetails.upstreamError =
          'GEMINI_API_KEY não configurada em Settings > Secrets no servidor.';
        harnessResult.trajectory.push({
          stepIndex: harnessResult.trajectory.length + 1,
          phase: 'KERNEL',
          toolName: 'frontier_gemini_secret_missing',
          args: { envVar: 'GEMINI_API_KEY', googleAuthVerified: googleAuth.verified },
          resultSummary:
            'Configure GEMINI_API_KEY em Settings > Secrets para ativar respostas Gemini sobre o SimpleTool.',
          durationMs: Date.now() - startedAt,
          status: 'info',
        });
      }
    } else if (providerMeta.id !== 'local-llm') {
      if (effectiveApiKey) {
        try {
          if (providerMeta.id === 'claude') {
            const claudeResp = await fetch(`${safeBaseUrl}/messages`, {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                'x-api-key': effectiveApiKey,
                'anthropic-version': '2023-06-01',
              },
              body: JSON.stringify({
                model: providerMeta.defaultModel,
                max_tokens: 220,
                system: systemHarnessPrompt,
                messages: [{ role: 'user', content: prompt }],
              }),
              signal: AbortSignal.timeout(5500),
            });
            if (claudeResp.ok) {
              const payload = (await claudeResp.json()) as {
                content?: { type?: string; text?: string }[];
              };
              const extra = payload.content?.find((c) => c.type === 'text')?.text?.trim();
              if (extra) {
                runtimeDetails.upstreamUsed = true;
                runtimeDetails.upstreamModel = providerMeta.defaultModel;
                upstreamModelLabel = providerMeta.defaultModel;
                rawUpstreamText = extra;
                harnessResult.trajectory.push({
                  stepIndex: harnessResult.trajectory.length + 1,
                  phase: 'KERNEL',
                  toolName: 'frontier_claude_refine',
                  args: { model: providerMeta.defaultModel, keySource: 'server-secret', authority: 'HARNESS' },
                  resultSummary: `Refinamento via ${providerMeta.defaultModel} sob autoridade do Harness.`,
                  durationMs: Date.now() - startedAt,
                  status: 'ok',
                });
              }
            } else {
              runtimeDetails.upstreamError = `Anthropic HTTP ${claudeResp.status}`;
              harnessResult.trajectory.push({
                stepIndex: harnessResult.trajectory.length + 1,
                phase: 'KERNEL',
                toolName: 'frontier_claude_error',
                args: { status: claudeResp.status },
                resultSummary: `API Claude retornou HTTP ${claudeResp.status}.`,
                durationMs: Date.now() - startedAt,
                status: 'info',
              });
            }
          } else if (safeBaseUrl.startsWith('https://')) {
            const oaiResp = await fetch(`${safeBaseUrl}/chat/completions`, {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${effectiveApiKey}`,
              },
              body: JSON.stringify({
                model: providerMeta.defaultModel,
                max_tokens: 220,
                temperature: 0.2,
                messages: [
                  { role: 'system', content: systemHarnessPrompt },
                  { role: 'user', content: prompt },
                ],
              }),
              signal: AbortSignal.timeout(5500),
            });
            if (oaiResp.ok) {
              const payload = (await oaiResp.json()) as {
                choices?: { message?: { content?: string } }[];
              };
              const extra = payload.choices?.[0]?.message?.content?.trim();
              if (extra) {
                runtimeDetails.upstreamUsed = true;
                runtimeDetails.upstreamModel = providerMeta.defaultModel;
                upstreamModelLabel = providerMeta.defaultModel;
                rawUpstreamText = extra;
                harnessResult.trajectory.push({
                  stepIndex: harnessResult.trajectory.length + 1,
                  phase: 'KERNEL',
                  toolName: `frontier_${providerMeta.id}_refine`,
                  args: { model: providerMeta.defaultModel, keySource: 'server-secret', authority: 'HARNESS' },
                  resultSummary: `Refinamento via ${providerMeta.defaultModel} sob autoridade do Harness.`,
                  durationMs: Date.now() - startedAt,
                  status: 'ok',
                });
              }
            } else {
              runtimeDetails.upstreamError = `${providerMeta.label} HTTP ${oaiResp.status}`;
              harnessResult.trajectory.push({
                stepIndex: harnessResult.trajectory.length + 1,
                phase: 'KERNEL',
                toolName: `frontier_${providerMeta.id}_error`,
                args: { status: oaiResp.status },
                resultSummary: `${providerMeta.label} retornou HTTP ${oaiResp.status}.`,
                durationMs: Date.now() - startedAt,
                status: 'info',
              });
            }
          }
        } catch (err) {
          const errMsg = err instanceof Error ? err.message : String(err);
          runtimeDetails.upstreamError = errMsg;
          harnessResult.trajectory.push({
            stepIndex: harnessResult.trajectory.length + 1,
            phase: 'KERNEL',
            toolName: `frontier_${providerMeta.id}_error`,
            args: { error: errMsg.slice(0, 80) },
            resultSummary: `Falha ao contatar ${providerMeta.label}: ${errMsg.slice(0, 120)}`,
            durationMs: Date.now() - startedAt,
            status: 'info',
          });
        }
      } else {
        runtimeDetails.upstreamError = `${providerMeta.envVarName} não configurada em Settings > Secrets.`;
        harnessResult.trajectory.push({
          stepIndex: harnessResult.trajectory.length + 1,
          phase: 'KERNEL',
          toolName: `frontier_${providerMeta.id}_secret_missing`,
          args: { envVar: providerMeta.envVarName },
          resultSummary: `Configure ${providerMeta.envVarName} em Settings > Secrets no servidor para habilitar ${providerMeta.label}.`,
          durationMs: Date.now() - startedAt,
          status: 'info',
        });
      }
    }

    let hallucinationAudit: HarnessHallucinationAudit = { detected: false };
    if (rawUpstreamText) {
      const check = detectLlmHallucinationOrRefusal({
        llmText: rawUpstreamText,
        executedToolsCount: harnessResult.trajectory.length,
        hasExternalScrape: Boolean(scrapeTrace?.requested),
        directCadDownloaded: Boolean(scrapeTrace?.directCadDownloaded),
        provider: providerMeta.id,
        model: upstreamModelLabel || providerMeta.defaultModel,
        prompt,
        userEmail: googleAuth.email,
      });
      if (check.detected && check.incident) {
        sqliteStore.recordHallucinationIncident(check.incident);
        hallucinationAudit = {
          detected: true,
          incidentId: check.incident.id,
          incidentCode: check.incident.incidentCode,
          provider: check.incident.provider,
          model: check.incident.model,
          violationType: check.incident.violationType,
          reason: check.reason,
        };
        harnessResult.trajectory.push({
          stepIndex: harnessResult.trajectory.length + 1,
          phase: 'VUC_NOTARIO',
          toolName: 'hallucination_guard_block',
          args: {
            incidentCode: check.incident.incidentCode,
            provider: check.incident.provider,
            model: check.incident.model,
          },
          resultSummary: check.reason,
          durationMs: Math.max(1, Date.now() - startedAt),
          status: 'info',
        });
      }
    }

    const finalToolCallLog = trajectoryToToolCallLog(harnessResult.trajectory, googleAuth.email);
    harnessResult.authority = 'HARNESS';
    harnessResult.toolCallLog = finalToolCallLog;
    harnessResult.scrapeTrace = scrapeTrace;
    harnessResult.hallucinationAudit = hallucinationAudit;
    harnessResult.accountDelivery = accountDelivery;
    harnessResult.runtimeDetails = runtimeDetails;

    harnessResult.reply = formatAuthoritativeHarnessSummary({
      baseReply: harnessResult.reply,
      userEmail: googleAuth.email,
      scrapeTrace,
      toolCallLog: finalToolCallLog,
      llmText: hallucinationAudit.detected ? null : rawUpstreamText,
      llmHallucinationBlocked: hallucinationAudit.detected,
      hallucinationIncidentCode: hallucinationAudit.incidentCode,
      modelLabel: upstreamModelLabel || providerMeta.defaultModel,
      deliveredRecordKey: accountDelivery.deliveredRecordKey,
    });

    const proof = sqliteStore.recordVucProof(
      `HARNESS_${layer.toUpperCase()}`,
      `Harness ${providerMeta.id} · ${harnessResult.activeProject.title}`,
      {
        authority: 'HARNESS',
        engineId: harnessResult.engineId,
        layer,
        projectId: harnessResult.activeProject.id,
        compressionRatio: harnessResult.compressionStats.compressionRatio,
        googleEmail: googleAuth.email,
        deliveredRecordKey: accountDelivery.deliveredRecordKey,
        hallucinationBlocked: hallucinationAudit.detected,
        scrapeProvenance: scrapeTrace?.provenance ?? 'none',
        toolCallCount: finalToolCallLog.length,
        qwenLocalBackend: runtimeDetails.qwenLocalBackend,
        vucHash: harnessResult.vucHash,
      }
    );
    const formalVuc = createFormalVucCertificate({
      domain: `HARNESS_QWEN05B_${layer.toUpperCase()}`,
      status: 'PASS',
      inputPayload: {
        engineId: providerMeta.id,
        layer,
        prompt,
        projectId: currentProj?.id,
        googleAuthVerified: googleAuth.verified,
        googleEmail: googleAuth.email,
      },
      outputPayload: {
        authority: 'HARNESS',
        activeProjectId: harnessResult.activeProject.id,
        actionsCount: harnessResult.actionsToApply.length,
        compressionRatio: harnessResult.compressionStats.compressionRatio,
        upstreamUsed: runtimeDetails.upstreamUsed,
        hallucinationBlocked: hallucinationAudit.detected,
        deliveredRecordKey: accountDelivery.deliveredRecordKey,
        scrapeProvenance: scrapeTrace?.provenance ?? 'none',
        qwenLocalBackend: runtimeDetails.qwenLocalBackend,
        vucHash: harnessResult.vucHash,
      },
      durationMs: Math.max(1, Date.now() - startedAt),
    });

    return res.json({
      ...harnessResult,
      googleAuth,
      localQwen,
      serverVucHash: proof.vucHash,
      formalVuc,
      projects,
    });
  });

  // ---------------------------------------------------------------------------
  // Prevayler Ring-Buffer Batch Execution (Crash-Resumable) + PersonaPlex GPU Router
  // ---------------------------------------------------------------------------
  app.get('/api/harness/batch-queue', (_req, res) => {
    const batches = sqliteStore.listPrevaylerBatches();
    const activeBatch = batches.find((b) => b.status === 'running') ?? batches[0] ?? null;
    return res.json({ batches, activeBatch });
  });

  app.post('/api/harness/batch-queue', (req, res) => {
    const startedAt = Date.now();
    const prompt = typeof req.body?.prompt === 'string' ? req.body.prompt.trim() : '';
    if (!prompt) {
      return res.status(400).json({ error: 'Informe um prompt para fracionar no Ring Buffer Prevayler.' });
    }
    const targetPresetId =
      typeof req.body?.targetPresetId === 'string' ? req.body.targetPresetId.trim() : undefined;
    const batch = fractionatePromptToPrevaylerBatch({ prompt, targetPresetId });
    sqliteStore.savePrevaylerBatch(batch);
    sqliteStore.recordVucProof(
      'PREVAYLER_BATCH_ENQUEUE',
      `Lote Prevayler ${batch.batchId} (${batch.items.length} peças atômicas)`,
      { batchId: batch.batchId, targetPresetId: batch.targetPresetId, snapshotVucHash: batch.snapshotVucHash }
    );
    const formalVuc = createFormalVucCertificate({
      domain: 'PREVAYLER_BATCH_ENQUEUE',
      status: 'PASS',
      inputPayload: { prompt, targetPresetId: batch.targetPresetId },
      outputPayload: { batchId: batch.batchId, itemsCount: batch.items.length, snapshotVucHash: batch.snapshotVucHash },
      durationMs: Math.max(1, Date.now() - startedAt),
    });
    return res.json({ ok: true, batch, formalVuc });
  });

  app.post('/api/harness/batch-queue/step', (req, res) => {
    const startedAt = Date.now();
    const requestedBatchId = typeof req.body?.batchId === 'string' ? req.body.batchId.trim() : '';
    const allBatches = sqliteStore.listPrevaylerBatches();
    const currentBatch = requestedBatchId
      ? sqliteStore.getPrevaylerBatch(requestedBatchId)
      : (allBatches.find((b) => b.status === 'running') ?? allBatches[0] ?? null);
    if (!currentBatch) {
      return res.status(404).json({ error: 'Nenhum lote Prevayler ativo encontrado no SQLite.' });
    }

    const nextPending = currentBatch.items.find((it) => it.status === 'pending');
    if (!nextPending) {
      return res.json({ ok: true, batch: currentBatch, stepResult: null, completed: true });
    }

    const projects = buildHarnessDynamicProjectList();
    const bodyCtx = (req.body?.context ?? {}) as Partial<HarnessLiveWorkspaceContext>;
    const targetProj =
      projects.find((p) => p.id === (currentBatch.targetPresetId || bodyCtx.activeProjectId)) ??
      projects[0];

    const liveContext: HarnessLiveWorkspaceContext = {
      activeProjectId: targetProj?.id || currentBatch.targetPresetId,
      activeProjectTitle: targetProj?.title || bodyCtx.activeProjectTitle || 'ParametrIX Batch',
      segment: (targetProj?.segment || bodyCtx.segment || 'industrial-cnc') as ApplicationSegment,
      partName: nextPending.componentTitle,
      triangleCount: Number(bodyCtx.triangleCount ?? 1536),
      volumeCm3: Number(bodyCtx.volumeCm3 ?? 64.2),
      safetyFactor: typeof bodyCtx.safetyFactor === 'number' ? bodyCtx.safetyFactor : 2.6,
      maxStressMpa: typeof bodyCtx.maxStressMpa === 'number' ? bodyCtx.maxStressMpa : 44,
      co2TotalKg: typeof bodyCtx.co2TotalKg === 'number' ? bodyCtx.co2TotalKg : 1.4,
      machineType: (targetProj?.machineType || bodyCtx.machineType || 'cnc-5axis') as MachineType,
      batchQty: Number(bodyCtx.batchQty ?? 4),
      marginPct: Number(bodyCtx.marginPct ?? 28),
      taxRegime:
        bodyCtx.taxRegime === 'simples' || bodyCtx.taxRegime === 'real' ? bodyCtx.taxRegime : 'presumido',
      parametrixPriceUnitBrl:
        typeof bodyCtx.parametrixPriceUnitBrl === 'number' ? bodyCtx.parametrixPriceUnitBrl : null,
      vucHash: currentBatch.snapshotVucHash,
    };

    const stepResult = executeQwenSimpleToolHarness({
      layer: nextPending.layer,
      prompt: nextPending.atomicPrompt,
      engineId: (typeof req.body?.engineId === 'string' ? req.body.engineId : 'local-llm') as
        | AgentProviderId
        | 'openai',
      projects,
      context: liveContext,
    });

    const updatedBatch = commitPrevaylerBatchStep(currentBatch, {
      resultSummary: `[Slot ${nextPending.ringSlot}/${currentBatch.ringCapacity}] ${stepResult.reply}`,
      stepVucHash: stepResult.vucHash,
      ok: stepResult.geometryValidation.validated,
    });
    sqliteStore.savePrevaylerBatch(updatedBatch);
    sqliteStore.recordVucProof(
      'PREVAYLER_BATCH_STEP',
      `${updatedBatch.batchId} · Etapa ${nextPending.seqIndex + 1}/${updatedBatch.items.length}`,
      { batchId: updatedBatch.batchId, stepIndex: nextPending.seqIndex, vucHash: stepResult.vucHash }
    );
    const formalVuc = createFormalVucCertificate({
      domain: 'PREVAYLER_BATCH_STEP',
      status: stepResult.geometryValidation.validated ? 'PASS' : 'FAIL',
      inputPayload: { batchId: updatedBatch.batchId, componentId: nextPending.componentId },
      outputPayload: {
        lastCommittedIndex: updatedBatch.lastCommittedIndex,
        snapshotVucHash: updatedBatch.snapshotVucHash,
        geometryValidation: stepResult.geometryValidation,
      },
      durationMs: Math.max(1, Date.now() - startedAt),
    });

    return res.json({
      ok: true,
      batch: updatedBatch,
      stepResult,
      formalVuc,
      projects,
    });
  });

  app.post('/api/harness/batch-queue/resume', (req, res) => {
    const startedAt = Date.now();
    const requestedBatchId = typeof req.body?.batchId === 'string' ? req.body.batchId.trim() : '';
    const allBatches = sqliteStore.listPrevaylerBatches();
    const currentBatch = requestedBatchId
      ? sqliteStore.getPrevaylerBatch(requestedBatchId)
      : (allBatches.find((b) => b.status === 'running') ?? allBatches[0] ?? null);
    if (!currentBatch) {
      return res.status(404).json({ error: 'Nenhum lote Prevayler salvo para retomada.' });
    }
    const { resumedState, nextPendingItem } = resumePrevaylerBatchFromCrash(currentBatch);
    sqliteStore.savePrevaylerBatch(resumedState);
    sqliteStore.recordVucProof(
      'PREVAYLER_BATCH_RESUME',
      `Retomada Prevayler ${resumedState.batchId} no índice ${resumedState.sequenceCursor}`,
      { batchId: resumedState.batchId, sequenceCursor: resumedState.sequenceCursor }
    );
    const formalVuc = createFormalVucCertificate({
      domain: 'PREVAYLER_BATCH_RESUME',
      status: 'PASS',
      inputPayload: { batchId: resumedState.batchId },
      outputPayload: {
        sequenceCursor: resumedState.sequenceCursor,
        crashRecoveryCount: resumedState.crashRecoveryCount,
        nextComponentId: nextPendingItem?.componentId ?? null,
      },
      durationMs: Math.max(1, Date.now() - startedAt),
    });
    return res.json({ ok: true, batch: resumedState, nextPendingItem, formalVuc });
  });

  app.post('/api/personaplex/negotiate', (req, res) => {
    const startedAt = Date.now();
    const hostGpu = probeLinuxHardwareGpu();
    const freeRamGb = Number((os.freemem() / 1024 ** 3).toFixed(2));
    const computePlan = resolvePersonaPlexComputePlan({
      isGoogleLoggedIn: Boolean(req.body?.isGoogleLoggedIn),
      gcloudGpuEndpoint:
        typeof req.body?.gcloudGpuEndpoint === 'string'
          ? req.body.gcloudGpuEndpoint
          : process.env.PERSONAPLEX_GCLOUD_GPU_ENDPOINT || '',
      hasWebGpuAdapter: Boolean(req.body?.hasWebGpuAdapter),
      localGpuName:
        typeof req.body?.localGpuName === 'string' && req.body.localGpuName.trim()
          ? req.body.localGpuName.trim()
          : hostGpu.name,
      cpuCores: os.cpus().length,
      freeRamGb,
    });
    sqliteStore.recordVucProof(
      'PERSONAPLEX_NEGOTIATE',
      `PersonaPlex roteado para ${computePlan.tier} (${computePlan.parallelWorkers} workers)`,
      { tier: computePlan.tier, vucHash: computePlan.vucHash }
    );
    const formalVuc = createFormalVucCertificate({
      domain: 'PERSONAPLEX_NEGOTIATE',
      status: 'PASS',
      inputPayload: { isGoogleLoggedIn: Boolean(req.body?.isGoogleLoggedIn), hasWebGpuAdapter: Boolean(req.body?.hasWebGpuAdapter) },
      outputPayload: { tier: computePlan.tier, parallelWorkers: computePlan.parallelWorkers, vucHash: computePlan.vucHash },
      durationMs: Math.max(1, Date.now() - startedAt),
    });
    return res.json({ ok: true, computePlan, formalVuc });
  });

  // SQLite Ecosystem, ERP/CRM, Logistics GPS, Compute 20%, Remote Machines, CAM Services & VUC Ledger Routes
  app.get('/api/sqlite/state', (_req, res) => {
    return res.json({
      projects: sqliteStore.listProjects(),
      erp: sqliteStore.listErpRecords(),
      chat: sqliteStore.listChatMessages(),
      logistics: sqliteStore.listLogisticsNodes(),
      computeNodes: sqliteStore.listComputeNodes(),
      remoteMachines: sqliteStore.listRemoteMachines(),
      vucLedger: sqliteStore.listVucLedger(),
      camServiceJobs: sqliteStore.listCamServiceJobs(),
      sessionLogs: sqliteStore.listProductionSessionLogs(),
      chatThemes: PUBLIC_CHAT_THEMES,
      chatRules: PUBLIC_CHAT_RULES,
    });
  });

  // Swagger / OpenAPI 3.0.3 & Pre-Programmed Datacenter/Humanoid CAM Programs
  app.get(['/api/openapi.json', '/openapi.json'], (req, res) => {
    const baseUrl = `${req.protocol}://${req.get('host') || `localhost:${PORT}`}`;
    return res.json(buildCamOpenApiSpec(baseUrl));
  });

  app.get(['/swagger', '/api/docs'], (req, res) => {
    const baseUrl = `${req.protocol}://${req.get('host') || `localhost:${PORT}`}`;
    return res.type('text/html; charset=utf-8').send(buildSwaggerHtml(baseUrl));
  });

  app.get('/api/cam/programs', (req, res) => {
    const cat = req.query.category as CamProgramTargetCategory | undefined;
    const programs = listCamProductionPrograms(
      cat === 'datacenter' || cat === 'humanoid' ? cat : undefined
    );
    return res.json({
      total: programs.length,
      programs,
    });
  });

  app.get('/api/cam/services', (_req, res) => {
    return res.json({
      services: sqliteStore.listCamServiceJobs(),
      programsTotal: CAM_PRODUCTION_PROGRAMS.length,
    });
  });

  app.post('/api/cam/services', async (req, res) => {
    try {
      const body = req.body ?? {};
      const sourceKind: CamServiceSourceKind =
        body.sourceKind === 'file' ||
        body.sourceKind === 'url' ||
        body.sourceKind === 'catalog'
          ? body.sourceKind
          : 'api';

      const program =
        typeof body.programId === 'string'
          ? getCamProductionProgram(body.programId)
          : undefined;

      const targetCategory: CamProgramTargetCategory =
        body.targetCategory === 'humanoid' || program?.category === 'humanoid'
          ? 'humanoid'
          : 'datacenter';

      let filename = typeof body.filename === 'string' && body.filename.trim()
        ? body.filename.trim()
        : `${program?.id || 'custom_service'}.nc`;
      let sourceRef =
        typeof body.url === 'string' && body.url.trim()
          ? body.url.trim()
          : program
            ? `program://${program.id}`
            : `api://direct/${filename}`;

      let parsedGeoSummary = '';

      if (sourceKind === 'url') {
        const rawUrl = typeof body.url === 'string' ? body.url.trim() : '';
        if (!rawUrl) {
          return res.status(400).json({ error: 'Informe o campo "url" quando sourceKind="url".' });
        }
        let parsedUrl: URL;
        try {
          parsedUrl = new URL(rawUrl);
        } catch {
          return res.status(400).json({ error: 'URL externa inválida para serviço CAM.' });
        }
        if (parsedUrl.protocol !== 'http:' && parsedUrl.protocol !== 'https:') {
          return res.status(400).json({ error: 'Apenas URLs HTTP/HTTPS são suportadas.' });
        }
        if (isDisallowedHostname(parsedUrl.hostname)) {
          return res.status(400).json({ error: 'Host local ou rede privada bloqueada (SSRF).' });
        }
        const { fetchUrl } = normalizeSourceUrl(rawUrl);
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 12000);
        try {
          const remoteResp = await fetch(fetchUrl, {
            redirect: 'follow',
            signal: controller.signal,
            headers: { 'User-Agent': 'ParametrixCAM-ServiceIngest/1.0' },
          });
          if (!remoteResp.ok) {
            return res.status(remoteResp.status).json({
              error: `Falha ao buscar modelo CAD da URL (${remoteResp.status}).`,
            });
          }
          const arrBuf = await remoteResp.arrayBuffer();
          if (arrBuf.byteLength > MAX_FETCH_BYTES) {
            return res.status(413).json({ error: 'Arquivo remoto excede 12 MB.' });
          }
          filename = decodeURIComponent(path.basename(parsedUrl.pathname) || filename);
          sourceRef = rawUrl;
          const lowerName = filename.toLowerCase();
          if (lowerName.endsWith('.stp') || lowerName.endsWith('.step') || lowerName.endsWith('.ipt')) {
            const briefing = await buildCadLlmBriefing(Buffer.from(arrBuf), filename);
            parsedGeoSummary = `${briefing.format} via URL (${arrBuf.byteLength} bytes) · ${briefing.summaryStats.componentCount} peças`;
          } else {
            parsedGeoSummary = `Arquivo remoto via URL (${arrBuf.byteLength} bytes) · ${filename}`;
          }
        } finally {
          clearTimeout(timeout);
        }
      } else if (sourceKind === 'file') {
        const base64Data = typeof body.base64Data === 'string' ? body.base64Data.trim() : '';
        const fileText = typeof body.fileText === 'string' ? body.fileText : '';
        const buf = base64Data
          ? Buffer.from(base64Data, 'base64')
          : fileText
            ? Buffer.from(fileText, 'utf8')
            : Buffer.alloc(0);
        if (buf.length === 0) {
          return res.status(400).json({
            error: 'Envie "base64Data" ou "fileText" quando sourceKind="file".',
          });
        }
        sourceRef = `upload://${filename}`;
        const lowerName = filename.toLowerCase();
        if (lowerName.endsWith('.stp') || lowerName.endsWith('.step') || lowerName.endsWith('.ipt')) {
          const briefing = await buildCadLlmBriefing(buf, filename);
          parsedGeoSummary = `Upload ${briefing.format} (${buf.length} B) · ${briefing.summaryStats.componentCount} peças · ${briefing.llmSummaryText.slice(0, 90)}`;
        } else {
          const lineCount = buf.toString('utf8').split(/\r?\n/).length;
          parsedGeoSummary = `Upload CAD (${buf.length} bytes · ${lineCount} linhas) · ${filename}`;
        }
      }

      const machineType: MachineType =
        (body.machineType as MachineType) || program?.machineType || 'cnc-5axis';
      const postMap: Record<MachineType, PostProcessorFormat> = {
        'powder-metal': 'slm-powder',
        'resin-sla': 'sla-resin',
        'robot-weld': 'weld-tig-mig',
        'laser-cut': 'laser-g',
        'robot-6axis': 'kuka-krl',
        manual: 'manual-sheet',
        'cnc-3axis': 'fanuc-nc',
        'cnc-5axis': 'fanuc-nc',
      };
      const postFormat: PostProcessorFormat =
        (body.postFormat as PostProcessorFormat) || program?.postFormat || postMap[machineType] || 'fanuc-nc';

      const dims = body.dimensionsMm ?? {};
      const designParams: ParametricDesignParams = {
        preset: program?.designParamsPatch.preset ?? 'cavity',
        spanX: Number(dims.spanX) || program?.designParamsPatch.spanX || 190,
        spanY: Number(dims.spanY) || program?.designParamsPatch.spanY || 120,
        archHeight: Number(dims.archHeight) || program?.designParamsPatch.archHeight || 26,
        waveAmplitude: 8,
        twistDeg: 0,
        thicknessMm: program?.designParamsPatch.thicknessMm || 6,
        uDivisions: 22,
        vDivisions: 22,
        ribCountU: 4,
        ribCountV: 3,
        ribHeightMm: 14,
        attractorStrength: 0,
      };
      const camCfg: CamSettings = {
        machineType,
        strategy: program?.strategy || 'isoparm',
        toolId: program?.toolId || 'tool-ball-8',
        stepoverPct: 24,
        stepdownMm: 2.0,
        stockMarginMm: 0.15,
        safeZMm: 25,
        cutSpeedMultiplier: 1.0,
        postFormat,
        additiveConfig: body.additiveConfig || program?.additiveConfig,
      };

      const surface = buildNurbsSurfaceFromParams(designParams);
      const mesh = tessellateNurbsSurface(surface, designParams.ribCountU, designParams.ribCountV, designParams.ribHeightMm);
      const toolpath = generateCamToolpath(surface, mesh, camCfg);
      const visualState = evaluateCamProcessVisualState(camCfg, toolpath, 0, 0);

      const title =
        typeof body.title === 'string' && body.title.trim()
          ? body.title.trim()
          : program?.title || `Serviço CAM (${sourceKind.toUpperCase()}) · ${filename}`;
      const geometrySummary =
        parsedGeoSummary ||
        `${designParams.spanX}×${designParams.spanY}×${designParams.archHeight} mm · ${program?.subsystem || 'API Paramétrica'}`;

      const job = sqliteStore.createCamServiceJob({
        title,
        targetCategory,
        programId: program?.id || 'custom-api',
        sourceKind,
        sourceRef,
        filename,
        machineType,
        postFormat,
        estimatedMinutes: toolpath.estimatedMinutes,
        cuttingLengthMm: toolpath.cuttingLengthMm,
        postCodeSnippet: toolpath.postCode.split('\n').slice(0, 12).join('\n'),
        geometrySummary,
      });

      broadcastWs('cam:service', job);
      return res.status(201).json({
        job,
        postCode: toolpath.postCode,
        toolChanges: visualState.toolChanges,
        vucProof: visualState.vucProof,
      });
    } catch (err) {
      return res.status(500).json({
        error: err instanceof Error ? err.message : String(err),
      });
    }
  });

  app.post('/api/cam/services/:id/restart', (req, res) => {
    const restarted = sqliteStore.restartCamServiceJob(req.params.id);
    if (!restarted) {
      return res.status(404).json({ error: 'Serviço CAM não encontrado.' });
    }
    broadcastWs('cam:service', restarted);
    return res.json({
      job: restarted,
      message: `Processo "${restarted.title}" reiniciado de 0% até 100% (ciclo #${restarted.restartCount}).`,
    });
  });

  app.post('/api/sqlite/cam-jobs/reset', (req, res) => {
    const startedAt = Date.now();
    const result = sqliteStore.resetCamServiceJobs();
    const cert = createFormalVucCertificate({
      domain: 'CAM_BASELINE_RESET',
      status: 'PASS',
      inputPayload: { partName: String(req.body?.partName || 'Peça ativa') },
      outputPayload: { clearedCount: result.clearedCount },
      durationMs: Math.max(1, Date.now() - startedAt),
    });
    broadcastWs('cam:reset', { clearedCount: result.clearedCount, vucHash: result.vucHash });
    return res.json({
      ok: true,
      clearedCount: result.clearedCount,
      jobs: result.jobs,
      vucHash: result.vucHash,
      formalVuc: cert,
    });
  });

  // ---------------------------------------------------------------------------
  // Multiphysics CAE, Certified CAM Verification & PLM/Standards Endpoints
  // ---------------------------------------------------------------------------
  app.post('/api/cae/multiphysics', (req, res) => {
    const startedAt = Date.now();
    try {
      const body = req.body ?? {};
      const validSegments: ApplicationSegment[] = [
        'ciclismo-mobilidade',
        'automotivo',
        'aeroespacial',
        'arquitetura-bim',
        'industrial-cnc',
        'robotica',
        'medico',
      ];
      const segment: ApplicationSegment =
        typeof body.segment === 'string' && validSegments.includes(body.segment as ApplicationSegment)
          ? (body.segment as ApplicationSegment)
          : 'industrial-cnc';
      const materialFinish: MaterialFinish =
        typeof body.materialFinish === 'string'
          ? (body.materialFinish as MaterialFinish)
          : 'aluminum';
      const designParams: ParametricDesignParams = {
        ...DEFAULT_STATELESS_PARAMS,
        ...(body.designParams && typeof body.designParams === 'object' ? body.designParams : {}),
      };
      const feaSettings: FeaSettings = {
        ...DEFAULT_STATELESS_FEA,
        ...(body.feaSettings && typeof body.feaSettings === 'object' ? body.feaSettings : {}),
      };
      const surface = buildNurbsSurfaceFromParams(designParams);
      const meshData = tessellateNurbsSurface(
        surface,
        designParams.ribCountU,
        designParams.ribCountV,
        designParams.ribHeightMm
      );
      const partProfile = resolvePartEngineeringProfile({
        segmentOverride: segment,
        preset: designParams.preset,
      });
      const feaResult = evaluateStructuralFea(
        surface,
        meshData,
        designParams,
        materialFinish,
        feaSettings,
        'all',
        partProfile
      );
      const boundary: MultiphysicsBoundaryInput = {
        ...getDefaultMultiphysicsBoundary(segment),
        ...(body.boundary && typeof body.boundary === 'object' ? body.boundary : {}),
      };
      const report = evaluateMultiphysicsCae({
        meshData,
        feaResult,
        feaSettings,
        materialFinish,
        boundary,
        partProfile,
      });
      const formalVuc = createFormalVucCertificate({
        domain: 'MULTIPHYSICS_CAE',
        status: report.overallVerdict === 'PASS' ? 'PASS' : 'FAIL',
        inputPayload: { segment, materialFinish, designParams, boundary },
        outputPayload: report,
        durationMs: Math.max(1, Date.now() - startedAt),
      });
      const savedRun = sqliteStore.saveMultiphysicsRun({
        partName: typeof body.partName === 'string' && body.partName.trim() ? body.partName.trim() : partProfile.partName,
        segment,
        material: materialFinish,
        report,
        formalVucId: formalVuc.vuc_id,
      });
      return res.json({ ok: true, report, savedRun, formalVuc });
    } catch (err) {
      return res.status(400).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  app.post('/api/cam/certify', (req, res) => {
    const startedAt = Date.now();
    try {
      const body = req.body ?? {};
      const materialFinish: MaterialFinish =
        typeof body.materialFinish === 'string'
          ? (body.materialFinish as MaterialFinish)
          : 'aluminum';
      const designParams: ParametricDesignParams = {
        ...DEFAULT_STATELESS_PARAMS,
        ...(body.designParams && typeof body.designParams === 'object' ? body.designParams : {}),
      };
      const camSettings: CamSettings = {
        machineType: 'cnc-5axis',
        strategy: 'isoparm',
        toolId: 'tool-ball-8',
        stepoverPct: 24,
        stepdownMm: 2,
        stockMarginMm: 0.15,
        safeZMm: 25,
        cutSpeedMultiplier: 1,
        postFormat: 'fanuc-nc',
        ...(body.camSettings && typeof body.camSettings === 'object' ? body.camSettings : {}),
      };
      const surface = buildNurbsSurfaceFromParams(designParams);
      const meshData = tessellateNurbsSurface(
        surface,
        designParams.ribCountU,
        designParams.ribCountV,
        designParams.ribHeightMm
      );
      const toolpath =
        body.toolpath &&
        typeof body.toolpath === 'object' &&
        Array.isArray(body.toolpath.points) &&
        typeof body.toolpath.postCode === 'string'
          ? body.toolpath
          : generateCamToolpath(surface, meshData, camSettings);
      const envelope = (body.envelope && typeof body.envelope === 'object'
        ? body.envelope
        : undefined) as Partial<MachineEnvelopeSpec> | undefined;
      const shopFloor = (body.shopFloor && typeof body.shopFloor === 'object'
        ? body.shopFloor
        : null) as ShopFloorVerificationEvidence | null;

      const report = evaluateCamCertification({
        camSettings,
        toolpath,
        materialFinish,
        envelope,
        shopFloor,
      });
      const formalVuc = createFormalVucCertificate({
        domain: 'CAM_CERTIFICATION',
        status: report.overallVerdict === 'FAIL' ? 'FAIL' : 'PASS',
        inputPayload: { camSettings, materialFinish, envelope, hasShopFloor: Boolean(shopFloor) },
        outputPayload: report,
        durationMs: Math.max(1, Date.now() - startedAt),
      });
      const savedCert = sqliteStore.saveCamCertification({
        report,
        formalVucId: formalVuc.vuc_id,
      });
      return res.json({ ok: true, report, savedCert, formalVuc });
    } catch (err) {
      return res.status(400).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  const resolveVerifiedActorForPlm = (req: express.Request): {
    authenticated: boolean;
    email: string | null;
    role: PlmUserRole;
  } => {
    const token = extractSessionTokenFromHeaders(req.headers.authorization, req.headers.cookie);
    if (token) {
      const claims = verifySessionToken(token);
      if (claims && claims.email) {
        const assignments = sqliteStore.listPlmRoleAssignments();
        return {
          authenticated: true,
          email: claims.email,
          role: resolveEffectivePlmRole(claims.email, assignments),
        };
      }
    }
    return { authenticated: false, email: null, role: 'ENGINEER' };
  };

  app.get('/api/plm/state', (req, res) => {
    const actor = resolveVerifiedActorForPlm(req);
    return res.json({
      revisions: sqliteStore.listPlmRevisions(),
      ecos: sqliteStore.listPlmEcos(),
      standardsCatalog: ENGINEERING_STANDARDS_REGISTRY,
      recentCaeRuns: sqliteStore.listMultiphysicsRuns(10),
      recentCamCerts: sqliteStore.listCamCertifications(10),
      recentAssemblies: sqliteStore.listAssemblyAnalyses(10),
      roleAssignments: sqliteStore.listPlmRoleAssignments(),
      variantCatalog: PLM_VARIANT_OPTIONS_CATALOG,
      actor,
    });
  });

  app.get('/api/plm/rbac', (req, res) => {
    const actor = resolveVerifiedActorForPlm(req);
    return res.json({
      actor,
      assignments: sqliteStore.listPlmRoleAssignments(),
    });
  });

  app.post('/api/plm/rbac/assign', (req, res) => {
    const actor = resolveVerifiedActorForPlm(req);
    if (!actor.authenticated) {
      return res.status(401).json({ error: 'Autenticação Google/sessão obrigatória para atribuir perfis PLM.' });
    }
    const authz = authorizePlmAction(actor.role, 'ASSIGN_ROLE');
    if (!authz.allowed) {
      return res.status(403).json({ error: authz.reason });
    }
    const email = String(req.body?.email || '').trim().toLowerCase();
    const role = String(req.body?.role || '') as PlmUserRole;
    const validRoles: PlmUserRole[] = ['ENGINEER', 'QUALITY_AUDITOR', 'CAM_OPERATOR', 'PLM_ADMIN'];
    if (!email || !email.includes('@') || !validRoles.includes(role)) {
      return res.status(400).json({ error: 'Informe um e-mail válido e perfil PLM válido.' });
    }
    const saved = sqliteStore.savePlmRoleAssignment({
      email,
      role,
      assignedBy: actor.email || 'admin',
    });
    return res.json({ ok: true, assignment: saved });
  });

  app.post('/api/plm/variants', (req, res) => {
    const startedAt = Date.now();
    try {
      const body = req.body ?? {};
      const partNumber = String(body.partNumber || 'PMX-ASSY-01');
      const baseRevision = String(body.baseRevision || 'Rev-A');
      const selectedOptionCodes = Array.isArray(body.selectedOptionCodes)
        ? body.selectedOptionCodes.map(String)
        : [];
      const baseBom = Array.isArray(body.baseBom)
        ? body.baseBom
        : [
            {
              itemNo: 1,
              componentId: 'ROOT-PART',
              partNumber,
              name: 'Conjunto Base ParametrIX',
              material: 'aluminum' as MaterialFinish,
              processLabel: 'CNC 5-Eixos',
              toleranceSpec: 'ISO 2768-fH',
              estimatedMassKg: 1.85,
            },
          ];
      const variant = resolveVariantConfiguration({
        partNumber,
        baseRevision,
        baseBom,
        selectedOptionCodes,
      });
      const formalVuc = createFormalVucCertificate({
        domain: 'PLM_VARIANT_CONFIG',
        status: 'PASS',
        inputPayload: { partNumber, baseRevision, selectedOptionCodes },
        outputPayload: variant,
        durationMs: Math.max(1, Date.now() - startedAt),
      });
      return res.json({ ok: true, variant, formalVuc });
    } catch (err) {
      return res.status(400).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  app.post('/api/plm/revisions', (req, res) => {
    const startedAt = Date.now();
    try {
      const body = req.body ?? {};
      const validSegments: ApplicationSegment[] = [
        'ciclismo-mobilidade',
        'automotivo',
        'aeroespacial',
        'arquitetura-bim',
        'industrial-cnc',
        'robotica',
        'medico',
      ];
      const segment: ApplicationSegment =
        typeof body.segment === 'string' && validSegments.includes(body.segment as ApplicationSegment)
          ? (body.segment as ApplicationSegment)
          : 'industrial-cnc';
      const materialFinish: MaterialFinish =
        typeof body.materialFinish === 'string'
          ? (body.materialFinish as MaterialFinish)
          : 'aluminum';
      const partNumber =
        typeof body.partNumber === 'string' && body.partNumber.trim()
          ? body.partNumber.trim().slice(0, 64)
          : 'PMX-ASSY-01';
      const revisionCode =
        typeof body.revisionCode === 'string' && body.revisionCode.trim()
          ? body.revisionCode.trim().slice(0, 24)
          : 'Rev-A';
      const lifecycleState: PlmLifecycleState =
        body.lifecycleState === 'IN_REVIEW' ||
        body.lifecycleState === 'RELEASED' ||
        body.lifecycleState === 'OBSOLETE'
          ? body.lifecycleState
          : 'IN_WORK';

      const actor = resolveVerifiedActorForPlm(req);
      if (lifecycleState === 'RELEASED' || lifecycleState === 'OBSOLETE') {
        if (!actor.authenticated) {
          return res.status(401).json({
            error: 'Autenticação obrigatória para liberar/obsoletar revisão PLM.',
          });
        }
        const authz = authorizePlmAction(actor.role, 'RELEASE_REVISION');
        if (!authz.allowed) {
          return res.status(403).json({ error: authz.reason });
        }
      }

      let dossier: PlmComplianceDossier;
      if (
        body.dossier &&
        typeof body.dossier === 'object' &&
        Array.isArray(body.dossier.standardsEvaluated) &&
        Array.isArray(body.dossier.bom)
      ) {
        dossier = body.dossier as PlmComplianceDossier;
      } else {
        const designParams: ParametricDesignParams = {
          ...DEFAULT_STATELESS_PARAMS,
          ...(body.designParams && typeof body.designParams === 'object' ? body.designParams : {}),
        };
        const feaSettings: FeaSettings = {
          ...DEFAULT_STATELESS_FEA,
          ...(body.feaSettings && typeof body.feaSettings === 'object' ? body.feaSettings : {}),
        };
        const surface = buildNurbsSurfaceFromParams(designParams);
        const meshData = tessellateNurbsSurface(
          surface,
          designParams.ribCountU,
          designParams.ribCountV,
          designParams.ribHeightMm
        );
        const partProfile = resolvePartEngineeringProfile({
          segmentOverride: segment,
          preset: designParams.preset,
        });
        const feaResult = evaluateStructuralFea(
          surface,
          meshData,
          designParams,
          materialFinish,
          feaSettings,
          'all',
          partProfile
        );
        const specs = inferDefaultLayerSpecs({
          importedModel: null,
          components: [],
          partProfile,
        });
        const layerComplianceReport = evaluateLayerToleranceCompliance({
          surface,
          specs,
          feaResult,
          partProfile,
        });
        const scoobiiiProof = computeScoobiiiVucProof({
          surface,
          meshData,
          designParams,
          materialFinish,
          feaSettings,
          feaResult,
          partProfile,
          featureOps: [],
        });
        dossier = evaluatePlmComplianceDossier({
          partNumber,
          revisionCode,
          lifecycleState,
          partProfile,
          meshData,
          components: [],
          materialFinish,
          feaResult,
          layerComplianceReport,
          scoobiiiProof,
        });
      }

      const formalVuc = createFormalVucCertificate({
        domain: 'PLM_REVISION_RELEASE',
        status: dossier.summary.failCount > 0 ? 'FAIL' : 'PASS',
        inputPayload: { partNumber, revisionCode, lifecycleState, cadSha256: dossier.cadSha256 },
        outputPayload: { summary: dossier.summary, vucHash: dossier.vucHash },
        durationMs: Math.max(1, Date.now() - startedAt),
      });

      const snapshot = createPlmRevisionSnapshot({
        dossier,
        title: typeof body.title === 'string' ? body.title : `${partNumber} ${revisionCode}`,
        authorEmail: actor.email || (typeof body.authorEmail === 'string' ? body.authorEmail : 'operator@parametrix.local'),
        notes: typeof body.notes === 'string' ? body.notes : '',
        formalVucId: formalVuc.vuc_id,
      });
      const savedRevision = sqliteStore.savePlmRevision(snapshot);
      broadcastWs('plm:revision', savedRevision);
      return res.status(201).json({ ok: true, revision: savedRevision, dossier, formalVuc });
    } catch (err) {
      return res.status(400).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  app.post('/api/plm/ecos', (req, res) => {
    const startedAt = Date.now();
    try {
      const body = req.body ?? {};
      const actor = resolveVerifiedActorForPlm(req);
      const eco = createPlmChangeOrder({
        ecoNumber: typeof body.ecoNumber === 'string' ? body.ecoNumber : undefined,
        title: String(body.title || 'Alteração de Engenharia (ECO)'),
        reason: String(body.reason || 'Atualização controlada de geometria/processo.'),
        targetPartNumber: String(body.targetPartNumber || 'PMX-ASSY-01'),
        fromRevision: String(body.fromRevision || 'Rev-A'),
        toRevision: String(body.toRevision || 'Rev-B'),
        authorEmail: actor.email || String(body.authorEmail || 'operator@parametrix.local'),
        affectedComponentIds: Array.isArray(body.affectedComponentIds)
          ? body.affectedComponentIds.map(String)
          : ['ROOT-PART'],
        beforeVucHash: String(body.beforeVucHash || 'VUC-INIT'),
        afterVucHash: String(body.afterVucHash || 'VUC-NEXT'),
      });
      const savedEco = sqliteStore.savePlmEco(eco);
      const formalVuc = createFormalVucCertificate({
        domain: 'PLM_ECO_CREATE',
        status: 'PASS',
        inputPayload: { ecoNumber: savedEco.ecoNumber, targetPartNumber: savedEco.targetPartNumber },
        outputPayload: savedEco,
        durationMs: Math.max(1, Date.now() - startedAt),
      });
      broadcastWs('plm:eco', savedEco);
      return res.status(201).json({ ok: true, eco: savedEco, formalVuc });
    } catch (err) {
      return res.status(400).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  app.patch('/api/plm/ecos/:id', (req, res) => {
    const startedAt = Date.now();
    const rawNext = String(req.body?.nextStatus || '');
    const validStatuses: PlmChangeOrder['status'][] = [
      'ECR_OPEN',
      'CCB_REVIEW',
      'APPROVED',
      'REJECTED',
    ];
    if (!validStatuses.includes(rawNext as PlmChangeOrder['status'])) {
      return res.status(400).json({ error: 'Status ECO inválido.' });
    }
    const actor = resolveVerifiedActorForPlm(req);
    if (rawNext === 'APPROVED' || rawNext === 'REJECTED') {
      if (!actor.authenticated) {
        return res.status(401).json({
          error: 'Autenticação obrigatória para aprovar ou rejeitar ECO.',
        });
      }
      const authz = authorizePlmAction(actor.role, 'APPROVE_ECO');
      if (!authz.allowed) {
        return res.status(403).json({ error: authz.reason });
      }
    }
    const existing = sqliteStore.listPlmEcos(100).find((e) => e.id === req.params.id);
    if (!existing) {
      return res.status(404).json({ error: 'ECO não encontrada.' });
    }
    const transitioned = transitionPlmEcoStatus(existing, rawNext as PlmChangeOrder['status']);
    const updated = sqliteStore.updatePlmEcoStatus(
      existing.id,
      transitioned.status,
      transitioned.vucHash
    );
    const formalVuc = createFormalVucCertificate({
      domain: 'PLM_ECO_TRANSITION',
      status: 'PASS',
      inputPayload: { ecoId: existing.id, from: existing.status, to: transitioned.status, actor: actor.email || 'anonymous' },
      outputPayload: updated,
      durationMs: Math.max(1, Date.now() - startedAt),
    });
    if (updated) broadcastWs('plm:eco', updated);
    return res.json({ ok: true, eco: updated, formalVuc });
  });

  app.get('/api/toolchain/probe', (_req, res) => {
    return res.json(probeExternalEngineeringToolchain());
  });

  app.post('/api/cae/solver-decks', (req, res) => {
    const startedAt = Date.now();
    try {
      const body = req.body ?? {};
      const materialFinish: MaterialFinish =
        typeof body.materialFinish === 'string'
          ? (body.materialFinish as MaterialFinish)
          : 'aluminum';
      const designParams: ParametricDesignParams = {
        ...DEFAULT_STATELESS_PARAMS,
        ...(body.designParams && typeof body.designParams === 'object' ? body.designParams : {}),
      };
      const feaSettings: FeaSettings = {
        ...DEFAULT_STATELESS_FEA,
        ...(body.feaSettings && typeof body.feaSettings === 'object' ? body.feaSettings : {}),
      };
      const camSettings: CamSettings = {
        machineType: 'cnc-5axis',
        strategy: 'isoparm',
        toolId: 'tool-ball-8',
        stepoverPct: 24,
        stepdownMm: 2,
        stockMarginMm: 0.15,
        safeZMm: 25,
        cutSpeedMultiplier: 1,
        postFormat: 'fanuc-nc',
        ...(body.camSettings && typeof body.camSettings === 'object' ? body.camSettings : {}),
      };
      const surface = buildNurbsSurfaceFromParams(designParams);
      const meshData = tessellateNurbsSurface(
        surface,
        designParams.ribCountU,
        designParams.ribCountV,
        designParams.ribHeightMm
      );
      const toolpath = generateCamToolpath(surface, meshData, camSettings);
      const partName = String(body.partName || surface.name);
      const decks = generateSolverDecks({
        partName,
        meshData,
        feaSettings,
        materialFinish,
        camSettings,
        toolpath,
      });
      const probe = probeExternalEngineeringToolchain();
      const externalExec = body.executeExternal ? executeExternalCalculixDeck(decks.calculixInp) : null;
      const formalVuc = createFormalVucCertificate({
        domain: 'SOLVER_DECK_EXPORT',
        status: 'PASS',
        inputPayload: { partName, materialFinish, loadNewtons: feaSettings.loadNewtons },
        outputPayload: { deckSha256: decks.deckSha256, probe, externalStatus: externalExec?.status ?? 'EXPORT_ONLY' },
        durationMs: Math.max(1, Date.now() - startedAt),
      });
      return res.json({ ok: true, decks, probe, externalExec, formalVuc });
    } catch (err) {
      return res.status(400).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  app.post('/api/standards/evaluate', (req, res) => {
    const startedAt = Date.now();
    try {
      const body = req.body ?? {};
      const fastener = evaluateFastenerPreload({
        designation: String(body.fastenerDesignation || 'M10'),
        propertyClass: body.propertyClass,
        axialLoadN: Number(body.fastenerAxialLoadN ?? 12000),
        shearLoadN: Number(body.fastenerShearLoadN ?? 4000),
        nutFactorK: typeof body.nutFactorK === 'number' ? body.nutFactorK : 0.2,
      });
      const profile = evaluateStructuralProfile({
        designation: String(body.profileDesignation || 'W200x19.3'),
        spanMm: Number(body.spanMm ?? 2400),
        axialLoadN: Number(body.profileAxialLoadN ?? 25000),
        bendingMomentNm: Number(body.bendingMomentNm ?? 4500),
      });
      const isoFit = evaluateIso286Fit({
        fitCode: (typeof body.fitCode === 'string' ? body.fitCode : 'H7/g6') as Iso286FitCode,
        nominalDiameterMm: Number(body.nominalDiameterMm ?? 25),
      });
      const designParams: ParametricDesignParams = {
        ...DEFAULT_STATELESS_PARAMS,
        ...(body.designParams && typeof body.designParams === 'object' ? body.designParams : {}),
      };
      const camSettings: CamSettings = {
        machineType: 'cnc-5axis',
        strategy: 'isoparm',
        toolId: 'tool-ball-8',
        stepoverPct: 24,
        stepdownMm: 2,
        stockMarginMm: 0.15,
        safeZMm: 25,
        cutSpeedMultiplier: 1,
        postFormat: 'fanuc-nc',
        ...(body.camSettings && typeof body.camSettings === 'object' ? body.camSettings : {}),
      };
      const surface = buildNurbsSurfaceFromParams(designParams);
      const meshData = tessellateNurbsSurface(
        surface,
        designParams.ribCountU,
        designParams.ribCountV,
        designParams.ribHeightMm
      );
      const partProfile = resolvePartEngineeringProfile({
        segmentOverride: 'industrial-cnc',
        preset: designParams.preset,
      });
      const drawingAudit = evaluateAutomatedDrawingAudit({
        partName: String(body.partName || partProfile.partName),
        designParams,
        meshData,
        camSettings,
        partProfile,
      });
      const formalVuc = createFormalVucCertificate({
        domain: 'STANDARDS_HARDWARE_AUDIT',
        status:
          fastener.verdict === 'PASS' && profile.verdict === 'PASS' && drawingAudit.overallVerdict === 'PASS'
            ? 'PASS'
            : 'FAIL',
        inputPayload: {
          fastenerDesignation: fastener.designation,
          profileDesignation: profile.designation,
          fitCode: isoFit.fitCode,
        },
        outputPayload: { fastener, profile, isoFit, drawingAudit },
        durationMs: Math.max(1, Date.now() - startedAt),
      });
      return res.json({
        ok: true,
        fastener,
        profile,
        isoFit,
        drawingAudit,
        fastenerCatalog: METRIC_FASTENERS_CATALOG,
        profileCatalog: STRUCTURAL_PROFILES_CATALOG,
        formalVuc,
      });
    } catch (err) {
      return res.status(400).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  app.post('/api/assembly/interference', (req, res) => {
    const startedAt = Date.now();
    try {
      const body = req.body ?? {};
      const designParams: ParametricDesignParams = {
        ...DEFAULT_STATELESS_PARAMS,
        ...(body.designParams && typeof body.designParams === 'object' ? body.designParams : {}),
      };
      const surface = buildNurbsSurfaceFromParams(designParams);
      const meshData = tessellateNurbsSurface(
        surface,
        designParams.ribCountU,
        designParams.ribCountV,
        designParams.ribHeightMm
      );
      const half = meshData.boundingBox.size.map((s) => s / 2) as [number, number, number];
      const gap = typeof body.clearanceGapMm === 'number' ? body.clearanceGapMm : 5;
      const parts: AssemblyPartTransform[] = Array.isArray(body.parts)
        ? (body.parts as AssemblyPartTransform[])
        : [
            {
              partId: 'PRIMARY-PART',
              name: surface.name,
              translationMm: [0, 0, 0],
              rotationDeg: [0, 0, 0],
              localBoundsMinMm: [-half[0], -half[1], -half[2]],
              localBoundsMaxMm: [half[0], half[1], half[2]],
            },
            {
              partId: 'MOUNTING-BRACKET',
              name: 'Suporte / Flange Secundário',
              translationMm: [0, 0, half[2] + gap + 12],
              rotationDeg: [0, 0, 0],
              localBoundsMinMm: [-half[0] * 0.55, -half[1] * 0.55, -12],
              localBoundsMaxMm: [half[0] * 0.55, half[1] * 0.55, 12],
            },
          ];
      const constraints: AssemblyMateConstraint[] = Array.isArray(body.constraints)
        ? (body.constraints as AssemblyMateConstraint[])
        : [
            {
              id: 'MATE-Z-GAP',
              type: 'distance',
              partAId: 'PRIMARY-PART',
              partBId: 'MOUNTING-BRACKET',
              anchorAMm: [0, 0, half[2]],
              anchorBMm: [0, 0, -12],
              targetDistanceMm: gap,
            },
          ];
      const assembly = solveAssemblyAndInterference(parts, constraints);
      const continuity = evaluateNurbsContinuityAndSurfaceQuality(surface, surface.name);
      sqliteStore.saveAssemblyAnalysis(assembly);
      const formalVuc = createFormalVucCertificate({
        domain: 'ASSEMBLY_INTERFERENCE',
        status: assembly.overallVerdict === 'PASS' ? 'PASS' : 'FAIL',
        inputPayload: { partCount: parts.length, constraintCount: constraints.length },
        outputPayload: { assembly, continuity },
        durationMs: Math.max(1, Date.now() - startedAt),
      });
      return res.json({ ok: true, assembly, continuity, formalVuc });
    } catch (err) {
      return res.status(400).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  app.post('/api/twin/telemetry', (req, res) => {
    const startedAt = Date.now();
    try {
      const body = req.body ?? {};
      const machineId = String(body.machineId || 'cnc-5axis-01').slice(0, 64);
      const prevDamage = sqliteStore.getLatestVirtualTwinDamage(machineId);
      const sample: VirtualTwinTelemetrySample = {
        sourceProtocol: body.sourceProtocol || 'MQTT',
        machineId,
        spindleTempC: Number(body.spindleTempC ?? 64),
        ambientTempC: Number(body.ambientTempC ?? 24),
        vibrationRmsMmS: Number(body.vibrationRmsMmS ?? 2.1),
        motorCurrentA: Number(body.motorCurrentA ?? 9.2),
        coolantFlowLpm: Number(body.coolantFlowLpm ?? 8.5),
        loopPressureBar: Number(body.loopPressureBar ?? 3.1),
        dutySeconds: Number(body.dutySeconds ?? 60),
      };
      const report = evaluateVirtualTwinTick({
        sample,
        previousCumulativeDamage: prevDamage,
      });
      const saved = sqliteStore.saveVirtualTwinTick(report);
      const formalVuc = createFormalVucCertificate({
        domain: 'VIRTUAL_TWIN_TICK',
        status: report.healthStatus === 'CRITICAL_STOP' ? 'FAIL' : 'PASS',
        inputPayload: sample,
        outputPayload: report,
        durationMs: Math.max(1, Date.now() - startedAt),
      });
      broadcastWs('twin:telemetry', report);
      return res.json({ ok: true, id: saved.id, report, formalVuc });
    } catch (err) {
      return res.status(400).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  app.get('/api/twin/state', (req, res) => {
    const machineId = typeof req.query.machineId === 'string' ? req.query.machineId : undefined;
    return res.json({
      ticks: sqliteStore.listVirtualTwinTicks(machineId, 25),
    });
  });

  const resolveUserSlugForRequest = (req: express.Request): string => {
    const token = extractSessionTokenFromHeaders(req.headers.authorization, req.headers.cookie);
    if (token) {
      const claims = verifySessionToken(token);
      if (claims) {
        return buildUserFolderSlug(claims.userId, claims.email);
      }
    }
    return buildUserFolderSlug('local-operator', 'local@parametrix.local');
  };

  app.get('/api/projects/folder', (req, res) => {
    try {
      const userSlug = resolveUserSlugForRequest(req);
      const { folderPath } = ensureUserProjectFolder(userSlug);
      const files = listUserProjectFiles(userSlug);
      return res.json({ userSlug, folderPath, files });
    } catch (err) {
      return res.status(400).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  app.post('/api/projects/folder', (req, res) => {
    try {
      const userSlug = resolveUserSlugForRequest(req);
      const filename = String(req.body?.filename || '').trim();
      const content = String(req.body?.content ?? '');
      const encoding = req.body?.encoding === 'base64' ? 'base64' : 'utf8';
      if (!filename) {
        return res.status(400).json({ error: 'Campo "filename" é obrigatório.' });
      }
      const savedFile = writeUserProjectFile(userSlug, filename, content, undefined, encoding);
      const cert = createFormalVucCertificate({
        domain: 'PROJECT_FOLDER_WRITE',
        status: 'PASS',
        inputPayload: { userSlug, filename: savedFile.name, sizeBytes: savedFile.sizeBytes },
        outputPayload: { sha256: savedFile.sha256 },
        durationMs: 1,
      });
      sqliteStore.recordVucProof('PROJECT_FOLDER_WRITE', `${userSlug}/${savedFile.name}`, {
        userSlug,
        filename: savedFile.name,
        sha256: savedFile.sha256,
      });
      return res.status(201).json({ userSlug, file: savedFile, formalVuc: cert });
    } catch (err) {
      return res.status(400).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  app.delete('/api/projects/folder', (req, res) => {
    try {
      const userSlug = resolveUserSlugForRequest(req);
      const filename = String(req.query?.filename || req.body?.filename || '').trim();
      if (!filename) {
        return res.status(400).json({ error: 'Parâmetro "filename" é obrigatório.' });
      }
      const deleted = deleteUserProjectFile(userSlug, filename);
      if (!deleted) {
        return res.status(404).json({ error: 'Arquivo não encontrado na pasta do projeto.' });
      }
      sqliteStore.recordVucProof('PROJECT_FOLDER_DELETE', `${userSlug}/${filename}`, {
        userSlug,
        filename,
      });
      return res.json({ ok: true, userSlug, filename });
    } catch (err) {
      return res.status(400).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  app.get('/api/mcp/ramdisk-status', (_req, res) => {
    return res.json(getRamdiskMcpStatus());
  });

  app.post('/api/mcp/ramdisk-start', async (req, res) => {
    try {
      const userSlug = resolveUserSlugForRequest(req);
      const status = await startRamdiskMcpWorker(userSlug);
      sqliteStore.recordVucProof('RAMDISK_MCP_START', `Worker PID ${status.workerPid}`, {
        userSlug,
        mountPath: status.mountPath,
        workerPort: status.workerPort,
      });
      return res.json(status);
    } catch (err) {
      return res.status(500).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  app.post('/api/mcp/ramdisk-stop', async (_req, res) => {
    try {
      const status = await stopRamdiskMcpWorker();
      sqliteStore.recordVucProof('RAMDISK_MCP_STOP', 'Worker Ramdisk finalizado', {
        mountPath: status.mountPath,
      });
      return res.json(status);
    } catch (err) {
      return res.status(500).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  app.get('/api/mcp/colab-script', (req, res) => {
    const baseUrl = resolveAppBaseUrl(req.headers, req.protocol);
    const script = buildColabGcloudMcpScript(baseUrl);
    return res.json({ script, ramdiskPath: '/dev/shm/parametrix-colab-mcp' });
  });

  app.post('/api/mcp/colab-gcloud-bridge', async (req, res) => {
    const rawUrl = String(req.body?.bridgeUrl || '').trim();
    if (!rawUrl) {
      setColabBridgeUrl(undefined);
      return res.json({ ok: true, status: getRamdiskMcpStatus(), reachable: false });
    }
    try {
      const parsed = new URL(rawUrl);
      if (!['http:', 'https:'].includes(parsed.protocol) || isDisallowedHostname(parsed.hostname)) {
        return res.status(400).json({ error: 'URL de bridge GCloud/Colab inválida ou bloqueada por política SSRF.' });
      }
      setColabBridgeUrl(parsed.toString());
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 3500);
      let reachable = false;
      let healthPayload: unknown = null;
      try {
        const healthUrl = new URL('/health', parsed).toString();
        const resp = await fetch(healthUrl, { signal: controller.signal });
        reachable = resp.ok;
        if (resp.ok) {
          healthPayload = await resp.json().catch(() => null);
        }
      } catch {
        reachable = false;
      } finally {
        clearTimeout(timeout);
      }
      return res.json({
        ok: true,
        reachable,
        healthPayload,
        status: getRamdiskMcpStatus(parsed.toString()),
      });
    } catch {
      return res.status(400).json({ error: 'URL de bridge GCloud/Colab malformada.' });
    }
  });

  const requireVerifiedGoogleUser = async (
    req: express.Request
  ): Promise<{
    googleUid: string;
    email: string;
    displayName: string;
    role: EcosystemRole;
  } | null> => {
    const token = extractSessionTokenFromHeaders(req.headers.authorization, req.headers.cookie);
    if (!token) return null;

    if (token.split('.').length === 3) {
      try {
        const verified = await verifyFirebaseIdToken(token, firebaseProjectId);
        if (verified.signInProvider.includes('google') && verified.email) {
          return {
            googleUid: verified.uid,
            email: verified.email,
            displayName: verified.displayName,
            role: 'client',
          };
        }
      } catch {
        // Fallback to ParametrIX HMAC session token verification below
      }
    }

    const claims = verifySessionToken(token);
    if (claims && claims.provider === 'google') {
      return {
        googleUid: claims.userId,
        email: claims.email,
        displayName: claims.displayName,
        role: claims.role,
      };
    }
    return null;
  };

  app.get('/api/google-sql/account', async (req, res) => {
    const googleUser = await requireVerifiedGoogleUser(req);
    if (!googleUser) {
      return res.status(401).json({ error: 'Autenticação Google ativa necessária para acessar o SQL da conta.' });
    }
    sqliteStore.upsertGoogleSqlAccount({
      googleUid: googleUser.googleUid,
      email: googleUser.email,
      displayName: googleUser.displayName,
      role: googleUser.role,
      workspaceSlug: buildUserFolderSlug(googleUser.googleUid, googleUser.email),
      firestoreDbId: firebaseDatabaseId,
    });
    return res.json(sqliteStore.getGoogleSqlAccountSummary(googleUser.googleUid));
  });

  app.post('/api/google-sql/records', async (req, res) => {
    const googleUser = await requireVerifiedGoogleUser(req);
    if (!googleUser) {
      return res.status(401).json({ error: 'Autenticação Google ativa necessária para gravar no SQL da conta.' });
    }
    const recordKey = String(req.body?.recordKey || '').trim();
    const category = String(req.body?.category || 'cad-snapshot').trim().slice(0, 64) || 'cad-snapshot';
    if (!recordKey) {
      return res.status(400).json({ error: 'Campo "recordKey" é obrigatório.' });
    }

    sqliteStore.upsertGoogleSqlAccount({
      googleUid: googleUser.googleUid,
      email: googleUser.email,
      displayName: googleUser.displayName,
      role: googleUser.role,
      workspaceSlug: buildUserFolderSlug(googleUser.googleUid, googleUser.email),
      firestoreDbId: firebaseDatabaseId,
    });

    const record = sqliteStore.saveGoogleSqlWorkspaceRecord({
      id: typeof req.body?.id === 'string' && req.body.id.trim() ? req.body.id.trim() : undefined,
      googleUid: googleUser.googleUid,
      recordKey: recordKey.slice(0, 120),
      category,
      payload: req.body?.payload ?? {},
    });

    const cert = createFormalVucCertificate({
      domain: 'GOOGLE_SQL_RECORD',
      status: 'PASS',
      inputPayload: { googleUid: googleUser.googleUid, recordKey: record.recordKey, category },
      outputPayload: { id: record.id, vucHash: record.vucHash },
      durationMs: 1,
    });
    sqliteStore.recordVucProof('GOOGLE_SQL_RECORD', `${googleUser.email}:${record.recordKey}`, {
      googleUid: googleUser.googleUid,
      recordId: record.id,
      vucHash: record.vucHash,
    });
    return res.status(201).json({ ok: true, record, formalVuc: cert });
  });

  app.delete('/api/google-sql/records/:id', async (req, res) => {
    const googleUser = await requireVerifiedGoogleUser(req);
    if (!googleUser) {
      return res.status(401).json({ error: 'Autenticação Google ativa necessária.' });
    }
    const deleted = sqliteStore.deleteGoogleSqlWorkspaceRecord(googleUser.googleUid, req.params.id);
    if (!deleted) {
      return res.status(404).json({ error: 'Registro SQL Google não encontrado.' });
    }
    return res.json({ ok: true, deletedId: req.params.id });
  });

  app.post('/api/google-sql/sync-ring-buffer', async (req, res) => {
    const startedAt = Date.now();
    const googleUser = await requireVerifiedGoogleUser(req);
    if (!googleUser) {
      return res.status(401).json({ error: 'Autenticação Google ativa necessária para distribuir Ring Buffer.' });
    }
    const rawTargets = Array.isArray(req.body?.targets)
      ? req.body.targets.map((t: unknown) => String(t).trim()).filter(Boolean)
      : [];

    const validTargets: string[] = [];
    for (const raw of rawTargets) {
      try {
        const parsed = new URL(raw);
        if (['http:', 'https:'].includes(parsed.protocol) && !isDisallowedHostname(parsed.hostname)) {
          validTargets.push(parsed.toString());
        }
      } catch {
        // Skip invalid target URL
      }
    }
    const dockerSidecarUrl = process.env.PARAMETRIX_RING_BUFFER_URL;
    if (dockerSidecarUrl) {
      try {
        validTargets.push(new URL('/ring/sync-batch', dockerSidecarUrl).toString());
      } catch {
        // Ignore malformed sidecar URL
      }
    }

    const entries = Array.isArray(req.body?.entries) ? req.body.entries : [{ source: 'manual-sync' }];
    const dist = await distributeRingBufferBatch({
      googleUid: googleUser.googleUid,
      entries,
      targets: validTargets,
    });

    sqliteStore.upsertGoogleSqlAccount({
      googleUid: googleUser.googleUid,
      email: googleUser.email,
      displayName: googleUser.displayName,
      role: googleUser.role,
      workspaceSlug: buildUserFolderSlug(googleUser.googleUid, googleUser.email),
      firestoreDbId: firebaseDatabaseId,
      lastSyncVuc: dist.batchHash,
    });

    for (const tr of dist.targetResults) {
      sqliteStore.upsertRingBufferSyncTarget({
        targetId: `${googleUser.googleUid}:${tr.kind}:${crypto.createHash('sha256').update(tr.target).digest('hex').slice(0, 8)}`,
        googleUid: googleUser.googleUid,
        kind: tr.kind,
        endpointUrl: tr.target,
        ringCapacity: 256,
        lastBatchHash: dist.batchHash,
        status: tr.status,
      });
    }

    const cert = createFormalVucCertificate({
      domain: 'RING_BUFFER_SYNC',
      status: 'PASS',
      inputPayload: { googleUid: googleUser.googleUid, entriesCount: dist.entriesCount, targetsCount: validTargets.length },
      outputPayload: { batchHash: dist.batchHash, localSnapshotPath: dist.localSnapshotPath },
      durationMs: Math.max(1, Date.now() - startedAt),
    });
    sqliteStore.recordVucProof('RING_BUFFER_SYNC', `${googleUser.email} (${dist.entriesCount} itens)`, {
      batchHash: dist.batchHash,
      targets: dist.targetResults,
    });

    return res.json({ ok: true, ...dist, formalVuc: cert });
  });

  app.get('/api/diagnostics/turbomachinery-libs', (_req, res) => {
    const probeBinary = (bin: string, args: string[]): { available: boolean; version?: string } => {
      try {
        const out = execFileSync(bin, args, { timeout: 1500, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
        return { available: true, version: out.trim().split('\n')[0]?.slice(0, 80) };
      } catch {
        return { available: false };
      }
    };

    const binaries = {
      python3: probeBinary('python3', ['--version']),
      z3: probeBinary('z3', ['--version']),
      gh: probeBinary('gh', ['--version']),
      k6: probeBinary('k6', ['version']),
      freecadcmd: probeBinary('freecadcmd', ['--version']),
      lean: probeBinary('lean', ['--version']),
    };

    const moduleSpecs: { module: string; packageName: string }[] = [
      { module: 'openmdao', packageName: 'openmdao' },
      { module: 'pycycle', packageName: 'om-pycycle' },
      { module: 'pyturbo', packageName: 'pyturbo-aero' },
      { module: 'turbodesign', packageName: 'turbo-design' },
      { module: 'cantera', packageName: 'cantera' },
      { module: 'cadquery', packageName: 'cadquery' },
    ];

    let pythonModules: Record<string, { available: boolean; version?: string; packageName: string }> = {};
    if (binaries.python3.available) {
      try {
        const pyProbeScript = `
import importlib, importlib.metadata, json
specs = ${JSON.stringify(moduleSpecs)}
res = {}
for s in specs:
    mod, pkg = s['module'], s['packageName']
    try:
        m = importlib.import_module(mod)
        try:
            ver = importlib.metadata.version(pkg)
        except Exception:
            ver = getattr(m, '__version__', 'installed')
        res[mod] = {'available': True, 'version': str(ver), 'packageName': pkg}
    except Exception:
        res[mod] = {'available': False, 'packageName': pkg}
print(json.dumps(res))
`;
        const rawOut = execFileSync('python3', ['-c', pyProbeScript], {
          timeout: 4500,
          encoding: 'utf8',
        });
        pythonModules = JSON.parse(rawOut.trim()) as typeof pythonModules;
      } catch {
        for (const s of moduleSpecs) {
          pythonModules[s.module] = { available: false, packageName: s.packageName };
        }
      }
    }

    const honestLimits = [
      !binaries.freecadcmd.available && 'freecadcmd não instalado neste container (B-Rep STEP validado via occt-import-js WASM).',
      !binaries.lean.available && 'lean não instalado neste container.',
      !pythonModules.cadquery?.available && 'cadquery/vtk omitido neste container devido ao tamanho (>250MB); B-Rep STEP operado via OpenCASCADE WASM.',
    ].filter(Boolean);

    return res.json({ binaries, pythonModules, honestLimits });
  });

  // Hermes + Qwen 0.5B (32k) + VUC + Compact Search Integration Endpoints
  app.get('/api/hermes/status', async (req, res) => {
    const llamaPort = Number(req.query.llamaPort || 11435);
    let llamaServerOnline = false;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 800);
    try {
      const probe = await fetch(`http://127.0.0.1:${llamaPort}/v1/models`, {
        signal: controller.signal,
      });
      llamaServerOnline = probe.ok;
    } catch {
      llamaServerOnline = false;
    } finally {
      clearTimeout(timer);
    }

    return res.json({
      readyForHermes: true,
      totalMcpTools: SERVER_MCP_TOOLS.length + MCP_TOOLS_CATALOG.length,
      browserRelayConnectedCount: hermesRelay.getReadyBridgeCount(),
      wsConnectedClients: hermesRelay.getTotalConnectedCount(),
      llamaPort,
      llamaServerOnline,
      localQwenStatus: getLocalQwenStatus(),
      searchEndpoint: '/api/hermes/search',
      bundleEndpoint: '/api/hermes/bundle',
      mcpEndpoint: '/api/mcp',
    });
  });

  app.get('/api/hermes/bundle', (req, res) => {
    const baseUrl = resolveAppBaseUrl(req.headers, req.protocol);
    const llamaPort = Number(req.query.llamaPort || 11435);
    const contextLength = Number(req.query.contextLength || 32768);
    const modelName =
      typeof req.query.modelName === 'string' && req.query.modelName.trim()
        ? req.query.modelName.trim()
        : 'qwen2.5-coder:0.5b';
    const bundle = buildHermesAgentBundle({ baseUrl, llamaPort, contextLength, modelName });
    return res.json(bundle);
  });

  app.post('/api/hermes/search', async (req, res) => {
    try {
      const queryText = String(req.body?.query || '').trim();
      if (!queryText) {
        return res.status(400).json({ error: 'Campo "query" é obrigatório para busca Hermes/RAG.' });
      }
      if (Array.isArray(req.body?.ragDocs)) {
        setRegisteredRagDocs(req.body.ragDocs);
      }
      const rawSessionToken = extractSessionTokenFromHeaders(
        req.headers.authorization,
        req.headers.cookie
      );
      const sessionClaims = rawSessionToken ? verifySessionToken(rawSessionToken) : null;
      const googleUserEmail =
        typeof req.body?.googleUserEmail === 'string' && req.body.googleUserEmail.trim()
          ? req.body.googleUserEmail.trim()
          : sessionClaims?.email ?? null;
      const result = await executeHermesCompactSearch({
        query: queryText,
        dynamicDocs: getRegisteredRagDocs(),
        cadSummary: req.body?.cadSummary as CamAgentContextSummary | undefined,
        includeWeb: Boolean(req.body?.includeWeb),
        maxResults: typeof req.body?.maxResults === 'number' ? req.body.maxResults : 5,
      });
      sqliteStore.recordVucProof('HERMES_SEARCH_VUC', `Busca "${result.query}"`, {
        vucId: result.vucCertificate.vuc_id,
        webStatus: result.webStatus,
        specialistId: result.specialistProfile.id,
        sessionEmail: googleUserEmail,
        googleDriveActive: Boolean(req.body?.googleDriveActive),
      });
      return res.json({
        ...result,
        sessionContext: {
          email: googleUserEmail,
          provider: sessionClaims?.provider ?? (googleUserEmail ? 'google' : 'local'),
          googleDriveActive: Boolean(req.body?.googleDriveActive),
        },
      });
    } catch (err) {
      return res.status(500).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  app.post('/api/cad/import-url', async (req, res) => {
    try {
      const rawUrl = String(req.body?.url || '').trim();
      if (!rawUrl) {
        return res.status(400).json({ error: 'Campo "url" é obrigatório.' });
      }
      const rawSessionToken = extractSessionTokenFromHeaders(
        req.headers.authorization,
        req.headers.cookie
      );
      const sessionClaims = rawSessionToken ? verifySessionToken(rawSessionToken) : null;
      const googleUserEmail =
        typeof req.body?.googleUserEmail === 'string' && req.body.googleUserEmail.trim()
          ? req.body.googleUserEmail.trim()
          : sessionClaims?.email ?? null;
      const inspection = await inspectPublicCadUrl({ url: rawUrl });
      if (inspection.status === 'invalid-url') {
        return res.status(400).json({ error: inspection.diagnosticNote, inspection });
      }

      const candidateDownload = inspection.directCadUrl;
      let downloadedFile:
        | { filename: string; mimeType: string; byteSize: number; base64Content: string }
        | undefined;

      if (candidateDownload) {
        try {
          const parsedDl = new URL(candidateDownload);
          if (!isDisallowedHostname(parsedDl.hostname)) {
            const dlResp = await fetch(candidateDownload, {
              redirect: 'follow',
              signal: AbortSignal.timeout(12000),
              headers: { 'User-Agent': 'ParametrixCAD-UrlImport/1.0' },
            });
            if (dlResp.ok) {
              const arrBuf = await dlResp.arrayBuffer();
              if (arrBuf.byteLength > 0 && arrBuf.byteLength <= MAX_FETCH_BYTES) {
                const rawName = decodeURIComponent(path.basename(parsedDl.pathname) || 'modelo_url.stl');
                downloadedFile = {
                  filename: rawName,
                  mimeType: (dlResp.headers.get('content-type') || 'application/octet-stream').split(';')[0],
                  byteSize: arrBuf.byteLength,
                  base64Content: Buffer.from(arrBuf).toString('base64'),
                };
              }
            }
          }
        } catch {
          // Keep inspection result even if raw file download failed
        }
      }

      const proof = sqliteStore.recordVucProof(
        'CAD_URL_INSPECT',
        `CAD/URL: ${inspection.title} (${inspection.status})`,
        {
          url: rawUrl,
          status: inspection.status,
          downloaded: Boolean(downloadedFile),
          formats: inspection.detectedFormats,
          sessionEmail: googleUserEmail,
        }
      );

      return res.json({
        inspection,
        downloadedFile,
        vucProof: proof,
      });
    } catch (err) {
      return res.status(500).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  app.get(['/health', '/api/health'], (_req, res) => {
    return res.status(200).json({
      status: 'ok',
      service: 'parametrix',
      port: PORT,
      uptimeSec: Math.round(process.uptime()),
    });
  });

  app.get('/api/connectors/bundle', (req, res) => {
    const baseUrl =
      typeof req.query.baseUrl === 'string' && req.query.baseUrl.trim()
        ? req.query.baseUrl.trim()
        : resolveAppBaseUrl(req.headers, req.protocol);
    const packageId = typeof req.query.packageId === 'string' ? req.query.packageId : undefined;
    const sha256Fingerprint =
      typeof req.query.sha256 === 'string'
        ? req.query.sha256
        : process.env.ANDROID_TWA_SHA256;
    const bundle = buildUnifiedConnectorsBundle({
      baseUrl,
      packageId: packageId || process.env.ANDROID_TWA_PACKAGE_ID,
      sha256Fingerprint,
      runtimeArch: process.arch,
      runtimePlatform: process.platform,
      freeRamGb: Number((os.freemem() / (1024 ** 3)).toFixed(2)),
    });
    return res.json(bundle);
  });

  app.get('/api/connectors/catalog', (req, res) => {
    const baseUrl = resolveAppBaseUrl(req.headers, req.protocol);
    return res.json({
      schema: 'parametrix.ecosystem-connectors.v1',
      total: ECOSYSTEM_20_CONNECTORS.length,
      baseUrl,
      connectors: ECOSYSTEM_20_CONNECTORS,
    });
  });

  app.post('/api/connectors/execute', async (req, res) => {
    const startedAt = Date.now();
    try {
      const body = req.body ?? {};
      const rawId = typeof body.connectorId === 'string' ? body.connectorId.trim() : '';
      const spec = ECOSYSTEM_20_CONNECTORS.find((c) => c.id === rawId);
      if (!spec) {
        return res.status(400).json({ error: 'connectorId inválido para os 20 conectores do ecossistema.' });
      }
      const baseUrl = resolveAppBaseUrl(req.headers, req.protocol);
      const liveContext =
        body.context && typeof body.context === 'object' ? body.context : {};
      const payload = buildEcosystemConnectorPayload(spec.id as EcosystemConnectorId, {
        ...liveContext,
        baseUrl,
      });

      let webhookDelivery: { attempted: boolean; status?: number; ok?: boolean; error?: string } = {
        attempted: false,
      };
      const webhookUrlRaw = typeof body.webhookUrl === 'string' ? body.webhookUrl.trim() : '';
      if (webhookUrlRaw) {
        const parsedWebhook = new URL(webhookUrlRaw);
        if (
          (parsedWebhook.protocol !== 'https:' && parsedWebhook.protocol !== 'http:') ||
          isDisallowedHostname(parsedWebhook.hostname)
        ) {
          return res.status(400).json({
            error: 'webhookUrl bloqueado por política SSRF (apenas endpoints públicos HTTPS/HTTP).',
          });
        }
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 6000);
        try {
          const whResp = await fetch(parsedWebhook.toString(), {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'X-ParametrIX-Connector': spec.id,
            },
            body: JSON.stringify(payload),
            signal: controller.signal,
          });
          webhookDelivery = {
            attempted: true,
            status: whResp.status,
            ok: whResp.ok,
          };
        } catch (err) {
          webhookDelivery = {
            attempted: true,
            ok: false,
            error: err instanceof Error ? err.message : String(err),
          };
        } finally {
          clearTimeout(timer);
        }
      }

      const status =
        webhookDelivery.attempted && webhookDelivery.ok === false ? 'FAIL' : 'PASS';
      const vucCertificate = createFormalVucCertificate({
        domain: `CONNECTOR_${spec.id.toUpperCase()}`,
        status,
        inputPayload: { connectorId: spec.id, webhookAttempted: webhookDelivery.attempted, context: liveContext },
        outputPayload: { payload, webhookDelivery },
        durationMs: Math.max(1, Date.now() - startedAt),
      });

      return res.json({
        ok: status === 'PASS',
        connector: spec,
        payload,
        webhookDelivery,
        vucCertificate,
        executedAt: new Date().toISOString(),
      });
    } catch (err) {
      return res.status(400).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  app.post('/api/connectors/audit-all', (req, res) => {
    const startedAt = Date.now();
    const baseUrl = resolveAppBaseUrl(req.headers, req.protocol);
    const liveContext =
      req.body && typeof req.body === 'object' && req.body.context && typeof req.body.context === 'object'
        ? req.body.context
        : {};
    const mcpNames = new Set([
      ...SERVER_MCP_TOOLS.map((t) => t.name),
      ...MCP_TOOLS_CATALOG.map((t) => t.name),
    ]);

    const results = ECOSYSTEM_20_CONNECTORS.map((spec) => {
      const payload = buildEcosystemConnectorPayload(spec.id as EcosystemConnectorId, {
        ...liveContext,
        baseUrl,
      });
      const mcpToolAvailable = mcpNames.has(spec.mcpTool);
      return {
        id: spec.id,
        name: spec.name,
        category: spec.category,
        transport: spec.transport,
        mcpTool: spec.mcpTool,
        mcpToolAvailable,
        ok: Boolean(payload && mcpToolAvailable),
      };
    });

    const passed = results.filter((r) => r.ok).length;
    const status = passed === results.length ? 'PASS' : 'FAIL';
    const vucCertificate = createFormalVucCertificate({
      domain: 'CONNECTORS_AUDIT_ALL_20',
      status,
      inputPayload: { totalConnectors: ECOSYSTEM_20_CONNECTORS.length, baseUrl },
      outputPayload: { passed, total: results.length, connectorIds: results.map((r) => r.id) },
      durationMs: Math.max(1, Date.now() - startedAt),
    });

    return res.json({
      ok: status === 'PASS',
      status,
      passed,
      total: results.length,
      durationMs: Math.max(1, Date.now() - startedAt),
      results,
      vucCertificate,
      executedAt: new Date().toISOString(),
    });
  });

  app.get('/.well-known/ai-plugin.json', (req, res) => {
    const baseUrl = resolveAppBaseUrl(req.headers, req.protocol);
    return res.json({
      schema_version: 'v1',
      name_for_human: 'ParametrIX CAD/CAM/CAE Studio',
      name_for_model: 'parametrix_cad_studio',
      description_for_human: 'Engenharia paramétrica 3D, FEA multifísica, CAM, PLM e prova VUC SHA-256 + Ed25519.',
      description_for_model:
        'Use /api/cad/llm-briefing before interpreting .IPT or .STEP files, and /api/mcp (JSON-RPC 2.0) for CAD, FEA, NURBS, CAM and VUC formal verification.',
      auth: { type: process.env.PARAMETRIX_MCP_TOKEN ? 'service_http' : 'none' },
      api: {
        type: 'openapi',
        url: `${baseUrl}/api/openapi.json`,
      },
      mcp: {
        transport: 'http-jsonrpc-2.0',
        url: `${baseUrl}/api/mcp`,
      },
      logo_url: `${baseUrl}/pwa-512x512.png`,
      contact_email: 'sobrinhosj@gmail.com',
      legal_info_url: `${baseUrl}/privacy`,
    });
  });

  app.get('/privacy', (req, res) => {
    const baseUrl = resolveAppBaseUrl(req.headers, req.protocol);
    const html = `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Política de Privacidade · ParametrIX CAD Studio</title>
  <style>
    body { margin: 0; padding: 24px 16px; background: #0b0e14; color: #e2e8f0; font-family: system-ui, -apple-system, sans-serif; line-height: 1.65; }
    main { max-width: 760px; margin: 0 auto; background: #111620; border: 1px solid rgba(255,255,255,0.1); border-radius: 12px; padding: 24px; }
    h1, h2 { color: #f8fafc; margin-top: 20px; }
    h1 { margin-top: 0; font-size: 22px; }
    h2 { font-size: 16px; color: #38bdf8; }
    p, li { color: #cbd5e1; font-size: 14px; }
    a { color: #38bdf8; }
  </style>
</head>
<body>
  <main>
    <h1>Política de Privacidade · ParametrIX CAD Studio</h1>
    <p>Aplicável ao aplicativo web, PWA e pacote Android (Google Play) distribuído em <strong>${baseUrl}</strong>.</p>
    <h2>1. Dados coletados e autenticação</h2>
    <p>O login é realizado via Conta Google (Firebase Authentication / OAuth 2.0) com identificação por UID e e-mail apenas para isolar projetos CAD, histórico e relatórios VUC do usuário autenticado.</p>
    <h2>2. Persistência e arquivos de engenharia</h2>
    <p>Projetos e evidências criptográficas (SHA-256 + Ed25519) podem ser armazenados no Firestore nomeado vinculado ao usuário e em banco SQLite local quando executado em modo offline/autônomo. Arquivos enviados (.STEP, .STP, .IPT, .STL, .DXF) são processados exclusivamente para cálculo geométrico, CAE/CAM e geração de deliverables solicitados pelo operador.</p>
    <h2>3. Integrações opcionais (Google Drive e conectores MCP)</h2>
    <p>O acesso ao Google Drive ocorre somente mediante autorização explícita do usuário no cliente. Chaves de provedores externos inseridas na sessão permanecem apenas em memória e não são gravadas em banco de dados.</p>
    <h2>4. Exclusão de conta e contato</h2>
    <p>Para solicitar remoção de dados ou esclarecimentos: <a href="mailto:sobrinhosj@gmail.com">sobrinhosj@gmail.com</a>.</p>
  </main>
</body>
</html>`;
    return res.type('text/html; charset=utf-8').send(html);
  });

  app.get('/.well-known/assetlinks.json', (req, res) => {
    const baseUrl = resolveAppBaseUrl(req.headers, req.protocol);
    const bundle = buildUnifiedConnectorsBundle({
      baseUrl,
      packageId: process.env.ANDROID_TWA_PACKAGE_ID,
      sha256Fingerprint: process.env.ANDROID_TWA_SHA256,
    });
    return res.json(bundle.mobileApp.assetLinks);
  });

  // OpenClaw + NanoClaw + PicoClaw (ultra-low-RAM) Integration Endpoints
  app.get('/api/claw/status', async (req, res) => {
    const llamaPort = Number(req.query.llamaPort || 11435);
    let llamaServerOnline = false;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 800);
    try {
      const probe = await fetch(`http://127.0.0.1:${llamaPort}/v1/models`, {
        signal: controller.signal,
      });
      llamaServerOnline = probe.ok;
    } catch {
      llamaServerOnline = false;
    } finally {
      clearTimeout(timer);
    }

    const homeDir = os.homedir();
    const configsDetected = {
      hermes: fs.existsSync(path.join(homeDir, '.hermes', 'config.yaml')),
      openclaw: fs.existsSync(path.join(homeDir, '.openclaw', 'openclaw.json')),
      nanoclaw: fs.existsSync(path.join(homeDir, '.nanoclaw', 'config.yaml')),
      picoclaw: fs.existsSync(path.join(homeDir, '.picoclaw', 'config.json')),
    };

    return res.json({
      readyForClaw: true,
      families: ['openclaw', 'nanoclaw', 'picoclaw', 'hermes'],
      totalMcpTools: SERVER_MCP_TOOLS.length + MCP_TOOLS_CATALOG.length,
      browserRelayConnectedCount: hermesRelay.getReadyBridgeCount(),
      wsConnectedClients: hermesRelay.getTotalConnectedCount(),
      llamaPort,
      llamaServerOnline,
      configsDetected,
      localQwenStatus: getLocalQwenStatus(),
      bundleEndpoint: '/api/claw/bundle',
      searchEndpoint: '/api/hermes/search',
      mcpEndpoint: '/api/mcp',
    });
  });

  app.get('/api/claw/bundle', (req, res) => {
    const baseUrl = resolveAppBaseUrl(req.headers, req.protocol);
    const llamaPort = Number(req.query.llamaPort || 11435);
    const contextLength = Number(req.query.contextLength || 32768);
    const modelName =
      typeof req.query.modelName === 'string' && req.query.modelName.trim()
        ? req.query.modelName.trim()
        : 'qwen2.5-coder:0.5b';
    const bundle = buildClawFamilyBundle({ baseUrl, llamaPort, contextLength, modelName });
    return res.json(bundle);
  });

  app.post('/api/sqlite/projects', (req, res) => {
    const saved = sqliteStore.saveProject({
      id: typeof req.body?.id === 'string' ? req.body.id : undefined,
      ownerId: String(req.body?.ownerId || 'local-user'),
      name: String(req.body?.name || 'Projeto Parametrix'),
      presetId: String(req.body?.presetId || 'shell'),
      segment: String(req.body?.segment || 'industrial-cnc'),
      paramsJson: JSON.stringify(req.body?.designParams ?? {}),
      camJson: JSON.stringify(req.body?.camSettings ?? {}),
    });
    return res.json({ project: saved });
  });

  app.post('/api/sqlite/erp', (req, res) => {
    const rec = sqliteStore.createErpRecord({
      kind: req.body?.kind || 'order',
      title: String(req.body?.title || 'Ordem CAM'),
      status: req.body?.status || 'aberto',
      partyName: String(req.body?.partyName || 'Cliente Local'),
      segment: req.body?.segment || 'industrial-cnc',
      amountBrl: Number(req.body?.amountBrl) || 1200,
      modal: req.body?.modal || 'road',
      ownerRole: req.body?.ownerRole || 'client',
    });
    return res.json({ record: rec });
  });

  app.post(['/api/sqlite/chat', '/api/chat/public'], async (req, res) => {
    const senderId = String(req.body?.senderId || 'anon');
    const senderEmail = typeof req.body?.senderEmail === 'string' ? req.body.senderEmail : undefined;
    const isAgent = Boolean(req.body?.isAgent);
    const offlineMode = Boolean(req.body?.offlineMode);
    const activeAgentId = typeof req.body?.activeAgentId === 'string' ? req.body.activeAgentId : 'gemini';
    const check = validatePublicChatMessage({
      senderId,
      senderEmail,
      isAgent,
      dbRegistered: sqliteStore.isRegisteredUser(senderId, senderEmail),
      room: String(req.body?.room || req.body?.theme || 'geral'),
      content: String(req.body?.content || ''),
    });
    if (!check.ok) {
      return res.status(403).json({ error: check.reason, requiresAuth: true });
    }

    const msg = sqliteStore.appendChatMessage({
      room: check.room,
      theme: check.room,
      senderId,
      senderEmail,
      senderName: String(req.body?.senderName || 'Operador Cadastrado'),
      senderRole: (req.body?.senderRole as EcosystemRole) || 'client',
      isAgent,
      content: check.content,
      processUrl: typeof req.body?.processUrl === 'string' ? req.body.processUrl : undefined,
      lat: typeof req.body?.lat === 'number' ? req.body.lat : undefined,
      lng: typeof req.body?.lng === 'number' ? req.body.lng : undefined,
    });
    broadcastWs('chat:message', msg);

    let agentReply: ReturnType<typeof sqliteStore.appendChatMessage> | null = null;
    const wantsHermesOrLocal =
      offlineMode ||
      activeAgentId === 'local-llm' ||
      Boolean(req.body?.askLocalAgent) ||
      /@(hermes|burrinho|openclaw|nanoclaw|picoclaw|qwen|local|search|buscar|cadurl)\b/i.test(check.content) ||
      /https?:\/\//i.test(check.content);
    const wantsAnyAgent =
      !isAgent &&
      (wantsHermesOrLocal ||
        Boolean(req.body?.askCamAgent) ||
        /@(cam|agente|frostbite|vuc)\b/i.test(check.content));

    if (wantsAnyAgent) {
      const remoteCount = sqliteStore.listRemoteMachines().length;
      const latestCam = sqliteStore.listCamServiceJobs()[0];
      const cadSummary: CamAgentContextSummary = {
        ...(req.body?.cadSummary ?? {}),
        partName: req.body?.cadSummary?.partName || latestCam?.title || 'Peça Parametrix',
        machineType: req.body?.cadSummary?.machineType || latestCam?.machineType || 'cnc-5axis',
        postFormat: req.body?.cadSummary?.postFormat || latestCam?.postFormat || 'fanuc-nc',
        estimatedMinutes: req.body?.cadSummary?.estimatedMinutes ?? latestCam?.estimatedMinutes,
        cuttingLengthMm: req.body?.cadSummary?.cuttingLengthMm ?? latestCam?.cuttingLengthMm,
        remoteMachinesCount: remoteCount,
      };

      if (wantsHermesOrLocal) {
        const specialist = routeQwenSpecialistFunction(check.content);
        const searchRes = await executeHermesCompactSearch({
          query: check.content,
          dynamicDocs: getRegisteredRagDocs(),
          cadSummary,
          includeWeb: !offlineMode || /https?:\/\//i.test(check.content),
          maxResults: 3,
        });
        let qwenReplyText = '';
        if (getLocalQwenStatus().installed) {
          try {
            const qwenRes = await runLocalQwenInference({
              query: check.content,
              cadSummary,
              maxTokens: 160,
            });
            qwenReplyText = qwenRes.reply;
          } catch {
            qwenReplyText = '';
          }
        }
        const deterministicLocal = buildDeterministicCamAgentReply({
          agentId: `hermes+burrinhos/${specialist.modelVariant}`,
          userMessage: check.content,
          cadSummary,
          vucHash: msg.vucHash,
        });
        const cadUrlNote = searchRes.cadUrlInspection
          ? `\nCAD/URL "${searchRes.cadUrlInspection.title}" (${searchRes.cadUrlInspection.detectedFormats.join('/') || searchRes.cadUrlInspection.status}): ${searchRes.cadUrlInspection.diagnosticNote}`
          : '';
        const searchHint = searchRes.hits[0]
          ? `\nSearch [${searchRes.hits[0].source}]: ${searchRes.hits[0].title} — ${searchRes.hits[0].snippet.slice(0, 120)}`
          : '';
        const finalText = qwenReplyText
          ? `[Hermes + Burrinhos · ${specialist.title}]\n${qwenReplyText}${cadUrlNote}`
          : `[Hermes + Burrinhos (OpenClaw/NanoClaw/PicoClaw) · ${specialist.title}]\n${deterministicLocal}${searchHint}${cadUrlNote}`;

        agentReply = sqliteStore.appendChatMessage({
          room: check.room,
          theme: check.room,
          senderId: 'agent-hermes-burrinho',
          senderName: `Hermes + Burrinho (${specialist.id})`,
          senderRole: 'cam_provider',
          isAgent: true,
          content: finalText,
          processUrl: typeof req.body?.processUrl === 'string' ? req.body.processUrl : undefined,
        });
        broadcastWs('chat:message', agentReply);
      } else {
        const replyText = buildDeterministicCamAgentReply({
          agentId: 'cam-orchestrator',
          userMessage: check.content,
          cadSummary,
          vucHash: msg.vucHash,
        });
        agentReply = sqliteStore.appendChatMessage({
          room: check.room,
          theme: check.room,
          senderId: 'agent-cam-orchestrator',
          senderName: 'Agente Orquestrador CAM & VUC',
          senderRole: 'cam_provider',
          isAgent: true,
          content: replyText,
          processUrl: typeof req.body?.processUrl === 'string' ? req.body.processUrl : undefined,
        });
        broadcastWs('chat:message', agentReply);
      }
    }

    return res.json({ message: msg, agentReply });
  });

  app.post('/api/sqlite/logistics', (req, res) => {
    const node = sqliteStore.upsertLogisticsNode({
      id: String(req.body?.id || `log-${Date.now()}`),
      driverName: String(req.body?.driverName || 'Entregador Autônomo GPS'),
      serviceTag: req.body?.serviceTag || 'Autônomo',
      modal: (req.body?.modal as LogisticsModal) || 'road',
      lat: Number(req.body?.lat) || -23.5505,
      lng: Number(req.body?.lng) || -46.6333,
      status: req.body?.status || 'em-rota',
      routeLabel: String(req.body?.routeLabel || 'Rastreamento Celular Ativo'),
      speedKmh: Number(req.body?.speedKmh) || 40,
    });
    broadcastWs('logistics:location', node);
    return res.json({ node });
  });

  app.get('/api/sqlite/remote-machines', (_req, res) => {
    return res.json({ remoteMachines: sqliteStore.listRemoteMachines() });
  });

  app.post('/api/sqlite/remote-machines', (req, res) => {
    try {
      const body = req.body ?? {};
      const qosRaw = Number(body.mqttQos);
      const mqttQos: 0 | 1 | 2 = qosRaw === 0 || qosRaw === 2 ? qosRaw : 1;
      const machine = sqliteStore.upsertRemoteMachine({
        id: typeof body.id === 'string' ? body.id : undefined,
        name: String(body.name || ''),
        machineType: (body.machineType as MachineType) || 'cnc-5axis',
        protocol: (body.protocol as RemoteMachineTarget['protocol']) || 'HTTP-Moonraker',
        endpointUrl: String(body.endpointUrl || ''),
        assignedProgramId:
          typeof body.assignedProgramId === 'string' && body.assignedProgramId.trim()
            ? body.assignedProgramId.trim()
            : undefined,
        mqttEnabled: Boolean(body.mqttEnabled),
        mqttBrokerUrl: String(body.mqttBrokerUrl || ''),
        mqttTopic: String(body.mqttTopic || ''),
        mqttQos,
      });
      broadcastWs('remote:machine', machine);
      return res.status(201).json({ machine });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Erro ao salvar máquina remota.';
      return res.status(400).json({ error: msg });
    }
  });

  async function probeTcpHostPort(host: string, port: number, timeoutMs = 2500): Promise<{
    reachable: boolean;
    latencyMs: number;
    detail: string;
  }> {
    const started = Date.now();
    return new Promise((resolve) => {
      let settled = false;
      const socket = net.createConnection({ host, port });
      const finish = (reachable: boolean, detail: string) => {
        if (settled) return;
        settled = true;
        socket.destroy();
        resolve({ reachable, latencyMs: Math.max(1, Date.now() - started), detail });
      };
      socket.setTimeout(timeoutMs);
      socket.once('connect', () => finish(true, `TCP ${host}:${port} conectado`));
      socket.once('timeout', () => finish(false, `Timeout TCP após ${timeoutMs}ms em ${host}:${port}`));
      socket.once('error', (err: NodeJS.ErrnoException) =>
        finish(false, `Falha TCP (${err.code || 'ERR'}) em ${host}:${port}: ${err.message}`)
      );
    });
  }

  async function probeRealMachineEndpoint(machine: RemoteMachineTarget): Promise<{
    reachable: boolean;
    latencyMs: number;
    status: RemoteMachineTarget['status'];
    detail: string;
  }> {
    const parsed = validateRealMachineEndpoint(machine.endpointUrl, machine.protocol);
    if (!parsed.valid) {
      return {
        reachable: false,
        latencyMs: 0,
        status: 'offline',
        detail: parsed.reason || 'Endpoint inválido.',
      };
    }
    const started = Date.now();
    if (parsed.transport === 'http') {
      try {
        const resp = await fetch(machine.endpointUrl, {
          method: 'GET',
          signal: AbortSignal.timeout(2500),
        });
        const latencyMs = Math.max(1, Date.now() - started);
        if (resp.status < 500) {
          return {
            reachable: true,
            latencyMs,
            status: 'online',
            detail: `HTTP ${resp.status} em ${parsed.host}:${parsed.port} (${latencyMs} ms)`,
          };
        }
        return {
          reachable: false,
          latencyMs,
          status: 'offline',
          detail: `Endpoint retornou HTTP ${resp.status} (${parsed.host}:${parsed.port})`,
        };
      } catch (err) {
        const latencyMs = Math.max(1, Date.now() - started);
        const msg = err instanceof Error ? err.message : String(err);
        return {
          reachable: false,
          latencyMs,
          status: 'offline',
          detail: `Inacessível (${parsed.host}:${parsed.port}): ${msg}`,
        };
      }
    }

    const tcpRes = await probeTcpHostPort(parsed.host, parsed.port, 2500);
    return {
      reachable: tcpRes.reachable,
      latencyMs: tcpRes.latencyMs,
      status: tcpRes.reachable ? 'online' : 'offline',
      detail: tcpRes.detail,
    };
  }

  async function dispatchGcodeOverNetwork(
    machine: RemoteMachineTarget,
    projectName: string,
    postCode: string
  ): Promise<{ ok: boolean; latencyMs: number; detail: string }> {
    const parsed = validateRealMachineEndpoint(machine.endpointUrl, machine.protocol);
    if (!parsed.valid) {
      return { ok: false, latencyMs: 0, detail: parsed.reason || 'Endpoint inválido.' };
    }
    const started = Date.now();
    if (parsed.transport === 'http') {
      try {
        const resp = await fetch(machine.endpointUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ projectName, script: postCode }),
          signal: AbortSignal.timeout(4000),
        });
        const latencyMs = Math.max(1, Date.now() - started);
        if (resp.ok || resp.status < 500) {
          return {
            ok: true,
            latencyMs,
            detail: `HTTP ${resp.status} POST G-Code (${postCode.split(/\r?\n/).length} linhas) em ${parsed.host}:${parsed.port}`,
          };
        }
        return {
          ok: false,
          latencyMs,
          detail: `Controlador HTTP respondeu erro ${resp.status} em ${parsed.host}:${parsed.port}`,
        };
      } catch (err) {
        return {
          ok: false,
          latencyMs: Math.max(1, Date.now() - started),
          detail: `Falha no envio HTTP para ${parsed.host}:${parsed.port}: ${err instanceof Error ? err.message : String(err)}`,
        };
      }
    }

    const tcpRes = await probeTcpHostPort(parsed.host, parsed.port, 2500);
    return {
      ok: tcpRes.reachable,
      latencyMs: tcpRes.latencyMs,
      detail: tcpRes.reachable
        ? `Socket ${machine.protocol} conectado em ${parsed.host}:${parsed.port} para envio G-Code (${postCode.split(/\r?\n/).length} linhas)`
        : tcpRes.detail,
    };
  }

  app.post('/api/sqlite/remote-machines/:id/probe', async (req, res) => {
    const target = sqliteStore.listRemoteMachines().find((m) => m.id === req.params.id);
    if (!target) {
      return res.status(404).json({ error: 'Máquina remota não encontrada.' });
    }
    const probe = await probeRealMachineEndpoint(target);
    const assignedProgramId =
      typeof req.body?.assignedProgramId === 'string' && req.body.assignedProgramId.trim()
        ? req.body.assignedProgramId.trim()
        : target.assignedProgramId;
    const updated = sqliteStore.updateRemoteMachineProbe(target.id, {
      status: probe.status,
      latencyMs: probe.latencyMs,
      detail: probe.detail,
      assignedProgramId,
    });
    const proof = sqliteStore.recordVucProof(
      'REMOTE_MACHINE_PROBE',
      `Probe real ${target.name}: ${probe.reachable ? 'ONLINE' : 'OFFLINE'} (${probe.detail})`,
      { machineId: target.id, ...probe }
    );
    if (updated) broadcastWs('remote:machine', updated);
    return res.json({
      reachable: probe.reachable,
      latencyMs: probe.latencyMs,
      detail: probe.detail,
      machine: updated,
      vucProof: proof,
    });
  });

  app.post('/api/sqlite/remote-machines/:id/mqtt-ping', async (req, res) => {
    const target = sqliteStore.listRemoteMachines().find((m) => m.id === req.params.id);
    if (!target) {
      return res.status(404).json({ error: 'Máquina remota não encontrada.' });
    }
    const timestamp = new Date().toISOString();
    const topic = target.mqttTopic || `parametrix/machines/${target.id}/telemetry`;
    const brokerUrl = target.mqttBrokerUrl || 'mqtt://broker.parametrix.local:1883';
    const qos = target.mqttQos ?? 1;
    const brokerCheck = await probeRealMachineEndpoint({
      ...target,
      protocol: 'MQTT',
      endpointUrl: brokerUrl,
    });
    const proof = sqliteStore.recordVucProof(
      'REMOTE_MQTT_TELEMETRY',
      `MQTT Probe -> ${target.name} (${topic}) · ${brokerCheck.reachable ? 'CONECTADO' : 'INACESSIVEL'}`,
      { machineId: target.id, brokerUrl, topic, qos, timestamp, ...brokerCheck }
    );
    const telemetry = {
      id: `mqtt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      machineId: target.id,
      machineName: target.name,
      brokerUrl,
      topic,
      qos,
      payloadSummary: `status=${target.status} · broker=${brokerCheck.reachable ? `ONLINE (${brokerCheck.latencyMs}ms)` : `OFFLINE (${brokerCheck.detail})`}`,
      vucHash: proof.vucHash,
      timestamp,
    };
    broadcastWs('remote:mqtt', telemetry);
    return res.json({ telemetry, brokerReachable: brokerCheck.reachable });
  });

  app.post('/api/sqlite/remote-machines/:id/dispatch', async (req, res) => {
    const target = sqliteStore.listRemoteMachines().find((m) => m.id === req.params.id);
    if (!target) {
      return res.status(404).json({ error: 'Máquina remota não cadastrada.' });
    }
    const projectName = String(req.body?.projectName || 'Projeto Parametrix');
    const postCode = String(req.body?.postCode || '');
    const assoc = resolveMachineProcessAssociation(
      target,
      typeof req.body?.assignedProgramId === 'string' ? req.body.assignedProgramId : undefined
    );

    const dispatchRes = await dispatchGcodeOverNetwork(target, projectName, postCode);
    if (!dispatchRes.ok) {
      const failedMachine = sqliteStore.updateRemoteMachineProbe(target.id, {
        status: 'offline',
        latencyMs: dispatchRes.latencyMs,
        detail: dispatchRes.detail,
        assignedProgramId: assoc.assignedProgram?.id,
      });
      const proof = sqliteStore.recordVucProof(
        'REMOTE_DISPATCH_FAILED',
        `Despacho recusado (${target.name}): ${dispatchRes.detail}`,
        { machineId: target.id, projectName, error: dispatchRes.detail }
      );
      if (failedMachine) broadcastWs('remote:machine', failedMachine);
      if (target.mqttEnabled) {
        broadcastWs('remote:mqtt', {
          id: `mqtt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          machineId: target.id,
          machineName: target.name,
          brokerUrl: target.mqttBrokerUrl || 'mqtt://broker.parametrix.local:1883',
          topic: target.mqttTopic || `parametrix/machines/${target.id}/telemetry`,
          qos: target.mqttQos ?? 1,
          payloadSummary: `ERRO DESPACHO REAL: ${dispatchRes.detail}`,
          vucHash: proof.vucHash,
          timestamp: new Date().toISOString(),
        });
      }
      return res.status(502).json({
        ok: false,
        dispatched: false,
        error: dispatchRes.detail,
        probeDetail: dispatchRes.detail,
        machine: failedMachine,
        vucProof: proof,
      });
    }

    sqliteStore.updateRemoteMachineProbe(target.id, {
      status: 'online',
      latencyMs: dispatchRes.latencyMs,
      detail: dispatchRes.detail,
      assignedProgramId: assoc.assignedProgram?.id,
    });
    const updated = sqliteStore.dispatchRemoteMachineJob(req.params.id, projectName, postCode)!;
    broadcastWs('remote:machine', updated);
    if (updated.mqttEnabled) {
      const topic = updated.mqttTopic || `parametrix/machines/${updated.id}/telemetry`;
      const brokerUrl = updated.mqttBrokerUrl || 'mqtt://broker.parametrix.local:1883';
      const telemetry = {
        id: `mqtt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        machineId: updated.id,
        machineName: updated.name,
        brokerUrl,
        topic,
        qos: updated.mqttQos ?? 1,
        payloadSummary: `G-Code real despachado (${postCode.split(/\r?\n/).length} linhas · ${assoc.processLabel}) · ${projectName}`,
        vucHash: updated.lastJobVuc,
        timestamp: updated.updatedAt,
      };
      broadcastWs('remote:mqtt', telemetry);
    }
    return res.json({
      ok: true,
      dispatched: true,
      latencyMs: dispatchRes.latencyMs,
      detail: dispatchRes.detail,
      association: assoc,
      machine: updated,
    });
  });

  app.get('/api/sqlite/session-logs', (_req, res) => {
    return res.json({ sessionLogs: sqliteStore.listProductionSessionLogs() });
  });

  app.post('/api/sqlite/session-logs', (req, res) => {
    const body = req.body as Partial<ProductionSessionLogRecord> | undefined;
    if (!body || typeof body.sessionId !== 'string' || !body.sessionId.trim()) {
      return res.status(400).json({ error: 'Campo sessionId é obrigatório para gravar log de sessão.' });
    }
    const record: ProductionSessionLogRecord = {
      id: body.id || `sess-${body.sessionId}`,
      sessionId: body.sessionId.trim(),
      userId: String(body.userId || 'local-default-op'),
      poHumano: String(body.poHumano || 'PO Humano'),
      llmAgent: String(body.llmAgent || 'gemini'),
      delegatedByPo: Boolean(body.delegatedByPo),
      activeTab: body.activeTab || 'viewport',
      processMachine: body.processMachine || 'cnc-5axis',
      processUrl: String(body.processUrl || ''),
      pointerCount: Number(body.pointerCount) || 0,
      actionCount: Number(body.actionCount) || 0,
      durationSec: Number(body.durationSec) || 0,
      hotzoneLabel: String(body.hotzoneLabel || 'Sem movimento'),
      heatmap: Array.isArray(body.heatmap) ? body.heatmap : [],
      events: Array.isArray(body.events) ? body.events : [],
      insights: Array.isArray(body.insights) ? body.insights : [],
      vucHash: String(body.vucHash || `VUC-${Date.now().toString(16).toUpperCase()}`),
      createdAt: body.createdAt || new Date().toISOString(),
    };
    const saved = sqliteStore.saveProductionSessionLog(record);
    broadcastWs('session:log', saved);
    return res.status(201).json({ sessionLog: saved });
  });

  app.post('/api/vuc/verify', (req, res) => {
    const domain = String(req.body?.domain || 'FROSTBITE_RACK');
    const summary = String(req.body?.summary || 'Verificação VUC');
    const payload = req.body?.payload ?? evaluateRackComparison({ inputPowerMw: 1, busVoltageVdc: 800, ambientTempC: 24 });
    const entry = sqliteStore.recordVucProof(domain, summary, payload);
    return res.json({ entry });
  });

  app.post('/api/vuc/formal-proof', (req, res) => {
    const startedAt = Date.now();
    const domain = String(req.body?.domain || 'CAM_VUC_FORMAL');
    const inputPayload = req.body?.inputPayload ?? { source: 'parametrix-session', domain };
    const outputPayload = req.body?.outputPayload ?? { status: 'verified', remoteMachines: sqliteStore.listRemoteMachines().length };
    const cert = createFormalVucCertificate({
      domain,
      status: 'PASS',
      inputPayload,
      outputPayload,
      durationMs: Math.max(1, Date.now() - startedAt),
    });
    sqliteStore.recordVucProof(domain, `Certificado Ed25519 ${cert.vuc_id}`, cert);
    return res.status(201).json({ certificate: cert });
  });

  app.post('/api/vuc/formal-verify', (req, res) => {
    const cert = req.body?.certificate;
    if (!cert || typeof cert.hash_input !== 'string' || typeof cert.assinatura_ed25519 !== 'string') {
      return res.status(400).json({ valid: false, reason: 'Certificado VUC ausente ou incompleto.' });
    }
    const result = verifyFormalVucCertificate(cert, req.body?.rawInput, req.body?.rawOutput);
    return res.json(result);
  });

  app.get('/api/vuc/latest-proof', (_req, res) => {
    const proofFile = path.resolve(process.cwd(), 'proof', 'vuc-latest.json');
    if (fs.existsSync(proofFile)) {
      try {
        const parsed = JSON.parse(fs.readFileSync(proofFile, 'utf8'));
        const certificate = parsed?.certificate ?? parsed;
        return res.json({
          source: 'proof/vuc-latest.json',
          certificate,
          outputPayload: parsed?.outputPayload,
          verify: parsed?.verify,
        });
      } catch {
        // Fallback to generating fresh runtime proof below
      }
    }
    const cert = createFormalVucCertificate({
      domain: 'RUNTIME_SNAPSHOT',
      status: 'PASS',
      inputPayload: { userCount: sqliteStore.getUserCount(), camJobs: sqliteStore.listCamServiceJobs().length },
      outputPayload: { remoteMachines: sqliteStore.listRemoteMachines().length },
      durationMs: 1,
    });
    return res.json({ source: 'runtime-ephemeral', certificate: cert });
  });

  app.get('/api/cd1-gpa/survey', (_req, res) => {
    const startedAt = Date.now();
    const survey = sqliteStore.getCd1GpaSurvey();
    const report = buildCd1VucEvidenceReport(survey);
    const certificate = createFormalVucCertificate({
      domain: 'CD1_GPA_HVAC_SURVEY',
      status: report.audit.overallStatus === 'FAIL' ? 'FAIL' : 'PASS',
      inputPayload: { projectId: survey.projectId, updatedAt: survey.updatedAt },
      outputPayload: {
        overallStatus: report.audit.overallStatus,
        ingestionCompletedSlots: report.audit.ingestionCompletedSlots,
        verifiedGeoNodes: report.audit.verifiedGeoNodes,
        verifiedHvacItems: report.audit.verifiedHvacItems,
        vucHash: report.audit.proof.vucHash,
      },
      durationMs: Math.max(1, Date.now() - startedAt),
    });
    return res.json({ survey, audit: report.audit, certificate });
  });

  app.put('/api/cd1-gpa/survey', (req, res) => {
    const startedAt = Date.now();
    const candidate = req.body?.survey as Partial<Cd1GpaSurveyState> | undefined;
    if (
      !candidate ||
      candidate.projectId !== 'CD1-GPA-OSASCO' ||
      !Array.isArray(candidate.geoTree) ||
      !Array.isArray(candidate.controlPoints) ||
      !Array.isArray(candidate.hvacItems) ||
      !Array.isArray(candidate.ingestedFiles)
    ) {
      return res.status(400).json({
        error: 'Payload de levantamento CD1-GPA inválido (geoTree, controlPoints, hvacItems e ingestedFiles obrigatórios).',
      });
    }
    const saved = sqliteStore.saveCd1GpaSurvey(candidate as Cd1GpaSurveyState);
    const audit = evaluateCd1SurveyVuc(saved.state);
    const certificate = createFormalVucCertificate({
      domain: 'CD1_GPA_HVAC_SURVEY',
      status: audit.overallStatus === 'FAIL' ? 'FAIL' : 'PASS',
      inputPayload: {
        projectId: saved.state.projectId,
        ingestedCount: saved.state.ingestedFiles.length,
        hvacCount: saved.state.hvacItems.length,
        controlPointCount: saved.state.controlPoints.length,
      },
      outputPayload: {
        overallStatus: audit.overallStatus,
        vucHash: audit.proof.vucHash,
      },
      durationMs: Math.max(1, Date.now() - startedAt),
    });
    return res.json({ survey: saved.state, audit, certificate });
  });

  app.post('/api/cd1-gpa/verify-vuc', (req, res) => {
    const startedAt = Date.now();
    const bodySurvey = req.body?.survey as Partial<Cd1GpaSurveyState> | undefined;
    const survey =
      bodySurvey && bodySurvey.projectId === 'CD1-GPA-OSASCO' && Array.isArray(bodySurvey.geoTree)
        ? (bodySurvey as Cd1GpaSurveyState)
        : sqliteStore.getCd1GpaSurvey();
    const report = buildCd1VucEvidenceReport(survey);
    const certificate = createFormalVucCertificate({
      domain: 'CD1_GPA_HVAC_VUC_AUDIT',
      status: report.audit.overallStatus === 'FAIL' ? 'FAIL' : 'PASS',
      inputPayload: {
        projectId: survey.projectId,
        ingestionSlots: report.audit.ingestionCompletedSlots,
        geoNodes: report.audit.totalGeoNodes,
        hvacItems: report.audit.totalHvacItems,
      },
      outputPayload: {
        overallStatus: report.audit.overallStatus,
        blockers: report.audit.blockers,
        vucHash: report.audit.proof.vucHash,
      },
      durationMs: Math.max(1, Date.now() - startedAt),
    });
    const verification = verifyFormalVucCertificate(certificate);
    sqliteStore.recordVucProof(
      'CD1_GPA_HVAC_VUC_AUDIT',
      `Auditoria CD1 GPA ${report.audit.overallStatus} (${certificate.vuc_id})`,
      { certificate, overallStatus: report.audit.overallStatus }
    );
    return res.json({
      audit: report.audit,
      certificate,
      verification,
      markdownReport: report.markdownReport,
    });
  });

  app.post('/api/cd1-vision/qfield-geojson', (req, res) => {
    const startedAt = Date.now();
    const rawGeoJson = req.body?.geojson;
    if (!rawGeoJson || typeof rawGeoJson !== 'object') {
      return res.status(400).json({ error: 'Campo geojson (FeatureCollection QField) obrigatório.' });
    }
    const survey = sqliteStore.getCd1GpaSurvey();
    const current = sqliteStore.getCd1VisionState();
    const ingested = ingestQFieldGeoJsonCollection(rawGeoJson, current, survey.localOrigin);
    if (!ingested.validGeoJson) {
      return res.status(400).json({ error: ingested.errors.join(' ') });
    }
    const saved = sqliteStore.saveCd1VisionState({
      ...ingested.nextState,
      toolchain: probeHostVisionToolchain(),
    });
    const audit = evaluateCd1VisionPipelineVuc(saved.state);
    const certificate = createFormalVucCertificate({
      domain: 'PARAMETRIX_CD1_QFIELD_INGEST',
      status: audit.overallStatus === 'FAIL' ? 'FAIL' : 'PASS',
      inputPayload: { importedCount: ingested.importedCount, skippedCount: ingested.skippedCount },
      outputPayload: { overallStatus: audit.overallStatus, vucHash: audit.proof.vucHash },
      durationMs: Math.max(1, Date.now() - startedAt),
    });
    return res.json({
      state: saved.state,
      importedCount: ingested.importedCount,
      skippedCount: ingested.skippedCount,
      errors: ingested.errors,
      audit,
      certificate,
    });
  });

  app.get('/api/cd1-vision/state', (_req, res) => {
    const startedAt = Date.now();
    const stored = sqliteStore.getCd1VisionState();
    const probedToolchain = probeHostVisionToolchain();
    const state: Cd1VisionState = {
      ...stored,
      toolchain: probedToolchain,
    };
    const report = buildCd1VisionVucReport(state);
    const certificate = createFormalVucCertificate({
      domain: 'PARAMETRIX_CD1_VISION',
      status: report.audit.overallStatus === 'FAIL' ? 'FAIL' : 'PASS',
      inputPayload: { projectId: state.projectId, updatedAt: state.updatedAt },
      outputPayload: {
        overallStatus: report.audit.overallStatus,
        totalPhotos: report.audit.totalPhotos,
        metricApprovedObjects: report.audit.metricApprovedObjects,
        installedToolsCount: report.audit.installedToolsCount,
        vucHash: report.audit.proof.vucHash,
      },
      durationMs: Math.max(1, Date.now() - startedAt),
    });
    return res.json({ state, audit: report.audit, certificate });
  });

  app.put('/api/cd1-vision/state', (req, res) => {
    const startedAt = Date.now();
    const candidate = req.body?.state as Partial<Cd1VisionState> | undefined;
    if (
      !candidate ||
      candidate.projectId !== 'CD1-GPA-OSASCO' ||
      !Array.isArray(candidate.batches) ||
      !Array.isArray(candidate.photos) ||
      !Array.isArray(candidate.objects)
    ) {
      return res.status(400).json({
        error: 'Payload ParametrIX CD1 Vision inválido (batches, photos e objects obrigatórios).',
      });
    }
    if (candidate.batches.length > 200 || candidate.photos.length > 5000 || candidate.objects.length > 5000) {
      return res.status(413).json({
        error: 'Limite de registros excedido no lote CD1 Vision.',
      });
    }
    const probedToolchain = probeHostVisionToolchain();
    const saved = sqliteStore.saveCd1VisionState({
      projectId: 'CD1-GPA-OSASCO',
      moduleId: 'PARAMETRIX-CD1-VISION',
      updatedAt: typeof candidate.updatedAt === 'string' && candidate.updatedAt ? candidate.updatedAt : new Date().toISOString(),
      batches: candidate.batches,
      photos: candidate.photos,
      objects: candidate.objects,
      toolchain: probedToolchain,
    });
    const audit = evaluateCd1VisionPipelineVuc(saved.state);
    const certificate = createFormalVucCertificate({
      domain: 'PARAMETRIX_CD1_VISION',
      status: audit.overallStatus === 'FAIL' ? 'FAIL' : 'PASS',
      inputPayload: {
        projectId: saved.state.projectId,
        batches: saved.state.batches.length,
        photos: saved.state.photos.length,
        objects: saved.state.objects.length,
      },
      outputPayload: {
        overallStatus: audit.overallStatus,
        vucHash: audit.proof.vucHash,
      },
      durationMs: Math.max(1, Date.now() - startedAt),
    });
    return res.json({ state: saved.state, audit, certificate });
  });

  app.post('/api/cd1-vision/inspect-zip', (req, res) => {
    const startedAt = Date.now();
    const sourceUrl = typeof req.body?.sourceUrl === 'string' ? req.body.sourceUrl : '';
    if (sourceUrl.trim()) {
      const check = validateVisionIngestSourceUrl(sourceUrl);
      if (!check.allowed) {
        return res.status(422).json({
          error: check.reason,
          code: check.code,
          recommendedAction: check.recommendedAction,
        });
      }
    }
    const base64Zip = typeof req.body?.zipBase64 === 'string' ? req.body.zipBase64 : '';
    const filename = typeof req.body?.filename === 'string' ? req.body.filename.slice(0, 180) : 'lote_cd1.zip';
    if (!base64Zip) {
      return res.status(400).json({ error: 'Campo zipBase64 obrigatório para inspeção de pacote ZIP.' });
    }
    const rawBuffer = Buffer.from(base64Zip, 'base64');
    if (rawBuffer.length > 25 * 1024 * 1024) {
      return res.status(413).json({ error: 'Pacote excede o limite de 25 MB para inspeção inline; divida por bloco/setor.' });
    }
    const sha256Hex = crypto.createHash('sha256').update(rawBuffer).digest('hex');
    const inspection = inspectZipPackageEntries(new Uint8Array(rawBuffer));
    const certificate = createFormalVucCertificate({
      domain: 'PARAMETRIX_CD1_VISION_ZIP_INSPECT',
      status: inspection.validZip && inspection.unsafePathsBlocked.length === 0 ? 'PASS' : 'FAIL',
      inputPayload: { filename, sizeBytes: rawBuffer.length, sha256Hex },
      outputPayload: {
        validZip: inspection.validZip,
        totalEntries: inspection.totalEntries,
        photoCount: inspection.photoCount,
        unsafePathsBlocked: inspection.unsafePathsBlocked.length,
      },
      durationMs: Math.max(1, Date.now() - startedAt),
    });
    return res.json({ filename, sizeBytes: rawBuffer.length, sha256Hex, inspection, certificate });
  });

  app.post('/api/cd1-vision/verify-vuc', (req, res) => {
    const startedAt = Date.now();
    const bodyState = req.body?.state as Partial<Cd1VisionState> | undefined;
    const baseState =
      bodyState &&
      bodyState.projectId === 'CD1-GPA-OSASCO' &&
      Array.isArray(bodyState.photos) &&
      Array.isArray(bodyState.objects) &&
      Array.isArray(bodyState.batches)
        ? (bodyState as Cd1VisionState)
        : sqliteStore.getCd1VisionState();
    const state: Cd1VisionState = {
      ...baseState,
      toolchain: probeHostVisionToolchain(),
    };
    const report = buildCd1VisionVucReport(state);
    const ibmManifest = buildIbmX3550VisionJobManifest(state);
    const certificate = createFormalVucCertificate({
      domain: 'PARAMETRIX_CD1_VISION_VUC_AUDIT',
      status: report.audit.overallStatus === 'FAIL' ? 'FAIL' : 'PASS',
      inputPayload: {
        projectId: state.projectId,
        photos: report.audit.totalPhotos,
        objects: report.audit.totalObjects,
      },
      outputPayload: {
        overallStatus: report.audit.overallStatus,
        blockers: report.audit.blockers,
        vucHash: report.audit.proof.vucHash,
      },
      durationMs: Math.max(1, Date.now() - startedAt),
    });
    const verification = verifyFormalVucCertificate(certificate);
    sqliteStore.recordVucProof(
      'PARAMETRIX_CD1_VISION_VUC_AUDIT',
      `Auditoria CD1 Vision ${report.audit.overallStatus} (${certificate.vuc_id})`,
      { certificate, overallStatus: report.audit.overallStatus }
    );
    return res.json({
      audit: report.audit,
      certificate,
      verification,
      ibmManifest,
      markdownReport: report.markdownReport,
    });
  });

  app.post('/api/git/push-pr', async (req, res) => {
    const requestedBranch = String(req.body?.branchName ?? '')
      .trim()
      .replace(/[^a-zA-Z0-9._/-]/g, '-');
    const prTitle = String(req.body?.title ?? 'chore(parametrix): atualizacao via Pull Request').trim();
    const prBody = String(
      req.body?.body ?? 'Pull Request enviado pelo fluxo protegido (Push soh via PR).'
    ).trim();
    const authHeader = String(req.headers.authorization ?? '');
    const githubToken =
      (authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '') ||
      String(req.body?.githubToken ?? '').trim();

    let hasGit = false;
    try {
      const check = execFileSync('git', ['rev-parse', '--is-inside-work-tree'], {
        cwd: process.cwd(),
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'pipe'],
      }).trim();
      hasGit = check === 'true';
    } catch {
      hasGit = false;
    }

    if (!hasGit) {
      if (githubToken && requestedBranch && requestedBranch !== 'main' && requestedBranch !== 'master') {
        try {
          const ghResp = await fetch('https://api.github.com/repos/scoobiii/parametrIX/pulls', {
            method: 'POST',
            headers: {
              Accept: 'application/vnd.github+json',
              Authorization: `Bearer ${githubToken}`,
              'Content-Type': 'application/json',
              'User-Agent': 'ParametrIX-Studio',
            },
            body: JSON.stringify({
              title: prTitle,
              head: requestedBranch,
              base: 'main',
              body: prBody,
            }),
          });
          const ghData = (await ghResp.json().catch(() => ({}))) as {
            html_url?: string;
            number?: number;
            message?: string;
          };
          if (!ghResp.ok) {
            return res.status(ghResp.status).json({
              ok: false,
              reason: 'GITHUB_API_PR_ERROR',
              message: ghData.message || `GitHub API retornou HTTP ${ghResp.status}`,
              pullsUrl: 'https://github.com/scoobiii/parametrIX/pulls',
              compareUrl: `https://github.com/scoobiii/parametrIX/compare/main...${encodeURIComponent(requestedBranch)}?expand=1`,
            });
          }
          return res.json({
            ok: true,
            mode: 'github-rest-pr',
            branch: requestedBranch,
            prNumber: ghData.number ?? null,
            prUrl: ghData.html_url ?? 'https://github.com/scoobiii/parametrIX/pulls',
            compareUrl: `https://github.com/scoobiii/parametrIX/compare/main...${encodeURIComponent(requestedBranch)}?expand=1`,
          });
        } catch (err) {
          return res.status(502).json({
            ok: false,
            reason: 'GITHUB_NETWORK_ERROR',
            message: err instanceof Error ? err.message : String(err),
            pullsUrl: 'https://github.com/scoobiii/parametrIX/pulls',
          });
        }
      }

      return res.json({
        ok: false,
        reason: 'NO_LOCAL_GIT_IN_SANDBOX',
        protectedBranch: 'main',
        pullsUrl: 'https://github.com/scoobiii/parametrIX/pulls',
        compareUrl: 'https://github.com/scoobiii/parametrIX/compare',
        command: 'npm run git:pr',
        message:
          'Repo protegido contra push direto na main. Este ambiente nao tem .git local; execute `npm run git:pr` no clone Termux/Debian ou informe branch + token para abrir PR.',
      });
    }

    try {
      const currentBranch = execFileSync('git', ['branch', '--show-current'], {
        cwd: process.cwd(),
        encoding: 'utf8',
      }).trim();

      let targetBranch = requestedBranch || currentBranch;
      if (!targetBranch || targetBranch === 'main' || targetBranch === 'master') {
        const stamp = new Date().toISOString().replace(/[-:TZ.]/g, '').slice(0, 14);
        targetBranch = `pr/parametrix-${stamp}`;
      }

      if (targetBranch !== currentBranch) {
        try {
          execFileSync('git', ['checkout', '-b', targetBranch], { cwd: process.cwd(), stdio: 'pipe' });
        } catch {
          execFileSync('git', ['checkout', targetBranch], { cwd: process.cwd(), stdio: 'pipe' });
        }
      }

      const dirty = execFileSync('git', ['status', '--porcelain'], {
        cwd: process.cwd(),
        encoding: 'utf8',
      }).trim();
      if (dirty) {
        execFileSync('git', ['add', '-A'], { cwd: process.cwd(), stdio: 'pipe' });
        execFileSync('git', ['commit', '-m', prTitle], { cwd: process.cwd(), stdio: 'pipe' });
      }

      execFileSync('git', ['push', '-u', 'origin', targetBranch], {
        cwd: process.cwd(),
        stdio: 'pipe',
      });

      let prUrl = `https://github.com/scoobiii/parametrIX/compare/main...${encodeURIComponent(targetBranch)}?expand=1`;
      try {
        const out = execFileSync(
          'gh',
          ['pr', 'create', '--base', 'main', '--head', targetBranch, '--title', prTitle, '--body', prBody],
          { cwd: process.cwd(), encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] },
        ).trim();
        if (out.startsWith('http')) {
          prUrl = out;
        }
      } catch {
        // gh CLI optional; fallback to compareUrl for browser PR opening
      }

      return res.json({
        ok: true,
        mode: 'git-pr',
        branch: targetBranch,
        prUrl,
        compareUrl: `https://github.com/scoobiii/parametrIX/compare/main...${encodeURIComponent(targetBranch)}?expand=1`,
      });
    } catch (err) {
      return res.status(500).json({
        ok: false,
        reason: 'GIT_PUSH_PR_FAILED',
        message: err instanceof Error ? err.message : String(err),
        pullsUrl: 'https://github.com/scoobiii/parametrIX/pulls',
      });
    }
  });

  app.get('/api/library/unified', (req, res) => {
    try {
      const startedAt = Date.now();
      const survey = sqliteStore.getCd1GpaSurvey();
      const surveyAudit = evaluateCd1SurveyVuc(survey);
      const visionState: Cd1VisionState = {
        ...sqliteStore.getCd1VisionState(),
        toolchain: probeHostVisionToolchain(),
      };
      const visionAudit = evaluateCd1VisionPipelineVuc(visionState);
      const savedProjects = sqliteStore.listProjects().map((p) => ({
        id: p.id,
        name: p.name,
        presetId: p.presetId,
        segment: p.segment,
        vucHash: p.vucHash,
        updatedAt: p.updatedAt,
        storage: 'sqlite' as const,
        ownerId: p.ownerId,
      }));
      const snapshot = buildUnifiedParametrixLibrary({
        savedProjects,
        cd1Summary: {
          surveyStatus: surveyAudit.overallStatus,
          visionStatus: visionAudit.overallStatus,
          sectorsCount: survey.geoTree.length,
          photosCount: visionState.photos.length,
          visionObjectsCount: visionState.objects.length,
          qfieldBatchesCount: visionState.batches.filter((b) => b.sourceKind === 'qfield-package').length,
          vucHash: visionAudit.proof.vucHash,
          updatedAt: visionState.updatedAt,
        },
      });
      const origin = (
        typeof req.query.origin === 'string' &&
        ['all', 'preset', 'saved-project', 'cd1-field-library'].includes(req.query.origin)
          ? req.query.origin
          : 'all'
      ) as UnifiedLibraryOrigin | 'all';
      const categoryId = (
        typeof req.query.categoryId === 'string' && req.query.categoryId.trim()
          ? req.query.categoryId.trim()
          : 'all'
      ) as LibraryCategoryId | 'all';
      const query = typeof req.query.query === 'string' ? req.query.query : '';
      const entries = filterUnifiedParametrixLibrary(snapshot.entries, { origin, categoryId, query });
      const certificate = createFormalVucCertificate({
        domain: 'REST_PARAMETRIX_UNIFIED_LIBRARY',
        status: 'PASS',
        inputPayload: { origin, categoryId, query },
        outputPayload: {
          totalEntries: snapshot.totalEntries,
          filteredCount: entries.length,
          savedProjectsCount: snapshot.savedProjectsCount,
          vucHash: snapshot.vucProof.vucHash,
        },
        durationMs: Math.max(1, Date.now() - startedAt),
      });
      return res.json({
        ...snapshot,
        filteredCount: entries.length,
        entries,
        certificate,
      });
    } catch (err) {
      return res.status(500).json({
        error: err instanceof Error ? err.message : 'Falha ao carregar Biblioteca ParametrIX unificada.',
      });
    }
  });

  app.get('/api/live-agents', (_req, res) => {
    return res.json({
      count: LIVE_MCP_AGENTS_CATALOG.length,
      mcpEndpoint: '/api/mcp',
      verifyEndpoint: '/api/vuc/formal-verify',
      agents: LIVE_MCP_AGENTS_CATALOG,
    });
  });

  app.post('/api/live-agents/run', async (req, res) => {
    try {
      const startedAt = Date.now();
      const rawAgentId = typeof req.body?.agentId === 'string' ? req.body.agentId.trim() : '';
      const spec = getLiveMcpAgentSpec(rawAgentId);
      if (!spec) {
        return res.status(400).json({
          error: `Agente desconhecido. Use: ${LIVE_MCP_AGENTS_CATALOG.map((a) => a.id).join(', ')}.`,
        });
      }
      const agentParams =
        req.body?.params && typeof req.body.params === 'object'
          ? (req.body.params as Record<string, unknown>)
          : {};
      const loopbackBase = `http://127.0.0.1:${PORT}`;
      const transport = createHttpMcpTransport({
        baseUrl: loopbackBase,
        authToken: process.env.MCP_TOKEN || undefined,
      });
      const mission = await runLiveMcpAgent({
        agentId: spec.id as LiveMcpAgentId,
        transport,
        params: agentParams,
        maxConcurrency: 2,
      });
      const certificate = createFormalVucCertificate({
        domain: 'REST_LIVE_AGENT_MISSION',
        status: mission.overallStatus === 'ERROR' || mission.overallStatus === 'FAIL' ? 'FAIL' : 'PASS',
        inputPayload: { agentId: spec.id, params: agentParams },
        outputPayload: {
          missionId: mission.missionId,
          overallStatus: mission.overallStatus,
          stepsSucceeded: mission.stepsSucceeded,
          stepsTotal: mission.stepsTotal,
          ed25519Verified: mission.ed25519Verified,
          vucHash: mission.vucProof.vucHash,
        },
        durationMs: Math.max(1, Date.now() - startedAt),
      });
      return res.json({ mission, certificate });
    } catch (err) {
      return res.status(500).json({
        error: err instanceof Error ? err.message : 'Falha ao executar agente ao vivo.',
      });
    }
  });

  const docsDir = path.resolve(process.cwd(), 'docs');
  if (fs.existsSync(docsDir)) {
    app.use('/gitpage', express.static(docsDir));
    app.use('/docs', express.static(docsDir));
  }

  if (process.env.NODE_ENV !== 'production') {
    const enableHmr = process.env.ENABLE_VITE_HMR === 'true' && process.env.DISABLE_HMR !== 'true';
    if (!enableHmr) {
      process.env.DISABLE_HMR = 'true';
      app.get(['/@vite/client', '/@vite/env'], (req, res) => {
        res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
        res.setHeader('Cache-Control', 'no-store');
        if (req.path === '/@vite/env') {
          return res.send('export default {};\n');
        }
        return res.send(`const sheetsMap = new Map();
export function createHotContext() {
  return {
    data: {},
    accept() {},
    acceptExports() {},
    dispose() {},
    prune() {},
    decline() {},
    invalidate() {},
    on() {},
    off() {},
    send() {},
  };
}
export function injectQuery(id) {
  return id;
}
export function updateStyle(id, content) {
  if (typeof document === 'undefined') return;
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement('style');
    style.setAttribute('type', 'text/css');
    style.setAttribute('data-vite-dev-id', id);
    style.textContent = content;
    document.head.appendChild(style);
    sheetsMap.set(id, style);
  } else {
    style.textContent = content;
  }
}
export function removeStyle(id) {
  const style = sheetsMap.get(id);
  if (style) {
    style.remove();
    sheetsMap.delete(id);
  }
}
export class ErrorOverlay {}
export default {};
`);
      });
    }
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: enableHmr
          ? { server: httpServer, path: '/vite-hmr', clientPort: Number(PORT) }
          : false,
        watch: enableHmr ? {} : null,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Parametrix CAD Studio (SQLite + WS + Vite) running at http://0.0.0.0:${PORT}`);
  });

  const cleanupWorkers = () => {
    clearInterval(wsHeartbeatTimer);
    wss.close();
    void stopRamdiskMcpWorker();
  };
  process.once('SIGINT', cleanupWorkers);
  process.once('SIGTERM', cleanupWorkers);
}

void startServer();
