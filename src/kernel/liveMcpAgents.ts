import { buildVucExecutionProof } from './vucHash';
import { ASTRA_FABLE_DESIGN_BRIEF } from './astraFableDoctrine';
import type { VucExecutionProof } from '../types/cad';

export type LiveMcpAgentId =
  | 'agent-library-curator'
  | 'agent-cad-nurbs-metrology'
  | 'agent-cae-multiphysics'
  | 'agent-cam-plm-auditor'
  | 'agent-cd1-vision-qfield'
  | 'agent-astra-fable-orchestrator';

export type LiveAgentStepStatus = 'PASS' | 'UNVERIFIED' | 'BLOCKED' | 'FAIL' | 'ERROR';

export interface LiveMcpAgentSpec {
  id: LiveMcpAgentId;
  name: string;
  role: string;
  mode: 'specialist' | 'orchestrator';
  mcpTools: readonly string[];
  honestScopeGuard: string;
  description: string;
  designLoop: readonly string[];
}

export interface LiveAgentPlannedStep {
  stepId: string;
  toolName: string;
  arguments: Record<string, unknown>;
  expectCertificate: boolean;
}

export interface McpJsonRpcCallResult {
  ok: boolean;
  durationMs: number;
  data: Record<string, unknown> | null;
  errorMessage: string | null;
}

export interface FormalVucVerifyResult {
  valid: boolean;
  reason: string;
}

export interface LiveMcpTransport {
  callTool: (toolName: string, args: Record<string, unknown>) => Promise<McpJsonRpcCallResult>;
  verifyCertificate?: (certificate: Record<string, unknown>) => Promise<FormalVucVerifyResult>;
}

export interface LiveAgentStepExecution {
  stepId: string;
  toolName: string;
  ok: boolean;
  status: LiveAgentStepStatus;
  durationMs: number;
  vucId: string | null;
  ed25519Verified: boolean | null;
  summary: string;
  errorMessage: string | null;
  data: Record<string, unknown> | null;
}

export interface LiveAgentMissionReport {
  missionId: string;
  agentId: LiveMcpAgentId;
  agentName: string;
  startedAt: string;
  finishedAt: string;
  totalDurationMs: number;
  overallStatus: LiveAgentStepStatus;
  stepsTotal: number;
  stepsSucceeded: number;
  ed25519Checked: number;
  ed25519Verified: number;
  steps: LiveAgentStepExecution[];
  ttsSummaryPtBr: string;
  vucProof: VucExecutionProof;
}

export const LIVE_MCP_AGENTS_CATALOG: readonly LiveMcpAgentSpec[] = [
  {
    id: 'agent-library-curator',
    name: 'Curador da Biblioteca ParametrIX',
    role: 'Biblioteca Unificada & Projetos',
    mode: 'specialist',
    mcpTools: ['parametrix_library_list'],
    honestScopeGuard:
      'Lista exclusivamente presets reais, projetos salvos no SQLite e o estado vivo do CD1 sem fabricar itens.',
    description:
      'Inspeciona ao vivo todos os 13 presets, projetos salvos e o CD1 na Biblioteca ParametrIX com validação Ed25519.',
    designLoop: ASTRA_FABLE_DESIGN_BRIEF.qualityLoop,
  },
  {
    id: 'agent-cad-nurbs-metrology',
    name: 'Agente CAD NURBS & Metrologia',
    role: 'Geometria Cox-de Boor & SCOOBIII',
    mode: 'specialist',
    mcpTools: ['cad_get_bbox', 'cad_evaluate_nurbs_metrics', 'cad_get_scoobiii_vuc_proof'],
    honestScopeGuard:
      'Reporta apenas dimensões, volume, área, triângulos e hashes calculados no kernel NURBS determinístico.',
    description:
      'Mede envoltória 3D, área superficial, volume em cm³, malha triangulada e prova SCOOBIII/VUC ao vivo.',
    designLoop: ASTRA_FABLE_DESIGN_BRIEF.qualityLoop,
  },
  {
    id: 'agent-cae-multiphysics',
    name: 'Agente CAE Estrutural & Multifísica',
    role: 'Estimativa Analítica & Acoplamento',
    mode: 'specialist',
    mcpTools: ['cad_run_structural_fea', 'cae_run_multiphysics'],
    honestScopeGuard:
      'Rotula explicitamente estimativas analíticas preliminares; nunca declara aprovação FEM sem solver CalculiX real.',
    description:
      'Executa avaliação estrutural preliminar e acoplamento termo-fluido-modal com fronteiras honestas.',
    designLoop: ASTRA_FABLE_DESIGN_BRIEF.qualityLoop,
  },
  {
    id: 'agent-cam-plm-auditor',
    name: 'Agente CAM & Auditoria PLM',
    role: 'Liberação de Máquina & Normas',
    mode: 'specialist',
    mcpTools: ['cam_certify_release', 'plm_audit_standards'],
    honestScopeGuard:
      'Bloqueia execução em máquina real sem evidência CMM/dry-run e preserva normas sem ensaio físico como UNVERIFIED/FAIL.',
    description:
      'Audita prontidão CAM de chão de fábrica e conformidade documental ISO/ASME/ABNT em tempo real.',
    designLoop: ASTRA_FABLE_DESIGN_BRIEF.qualityLoop,
  },
  {
    id: 'agent-cd1-vision-qfield',
    name: 'Agente CD1 Vision & QField GIS',
    role: 'Levantamento CD1 GPA Osasco',
    mode: 'specialist',
    mcpTools: ['cd1_vision_get_state', 'cd1_vision_export_artifacts'],
    honestScopeGuard:
      'Mantém separação estrita VUC entre detecção visual e medição métrica; informa binários ausentes no host sem simular.',
    description:
      'Consulta estado CD1 Vision/SIRGAS 2000, audita toolchain real do host e exporta FeatureCollection QField GeoJSON.',
    designLoop: ASTRA_FABLE_DESIGN_BRIEF.qualityLoop,
  },
  {
    id: 'agent-astra-fable-orchestrator',
    name: 'Orquestrador Ao Vivo Astra/Fable',
    role: 'Missão Completa Multi-Agente MCP',
    mode: 'orchestrator',
    mcpTools: [
      'parametrix_library_list',
      'cad_get_bbox',
      'cad_evaluate_nurbs_metrics',
      'cad_run_structural_fea',
      'cae_run_multiphysics',
      'cam_certify_release',
      'plm_audit_standards',
      'cad_get_scoobiii_vuc_proof',
      'cd1_vision_get_state',
      'cd1_vision_export_artifacts',
    ],
    honestScopeGuard:
      'Executa todos os agentes especialistas em paralelo via MCP JSON-RPC 2.0 e verifica assinaturas Ed25519 em /api/vuc/formal-verify.',
    description:
      'Orquestração completa estilo Astra/Fable sobre biblioteca, NURBS, CAE, CAM, PLM, CD1 Vision e QField com prova VUC.',
    designLoop: ASTRA_FABLE_DESIGN_BRIEF.qualityLoop,
  },
] as const;

export function getLiveMcpAgentSpec(agentId: string): LiveMcpAgentSpec | undefined {
  return LIVE_MCP_AGENTS_CATALOG.find((a) => a.id === agentId);
}

export function buildAgentExecutionPlan(
  agentId: LiveMcpAgentId,
  params: Record<string, unknown> = {}
): LiveAgentPlannedStep[] {
  const query = typeof params.query === 'string' ? params.query : '';
  const loadNewtons =
    typeof params.loadNewtons === 'number' && Number.isFinite(params.loadNewtons) && params.loadNewtons > 0
      ? params.loadNewtons
      : 5400;
  const exportFormat =
    typeof params.exportFormat === 'string' &&
    ['dxf', 'ibm-manifest', 'qfield-geojson', 'vuc-report'].includes(params.exportFormat)
      ? params.exportFormat
      : 'qfield-geojson';

  const librarySteps: LiveAgentPlannedStep[] = [
    {
      stepId: 'library-list',
      toolName: 'parametrix_library_list',
      arguments: { origin: 'all', ...(query ? { query } : {}) },
      expectCertificate: true,
    },
  ];
  const cadSteps: LiveAgentPlannedStep[] = [
    { stepId: 'cad-bbox', toolName: 'cad_get_bbox', arguments: {}, expectCertificate: true },
    { stepId: 'cad-nurbs', toolName: 'cad_evaluate_nurbs_metrics', arguments: {}, expectCertificate: false },
    { stepId: 'cad-scoobiii', toolName: 'cad_get_scoobiii_vuc_proof', arguments: {}, expectCertificate: false },
  ];
  const caeSteps: LiveAgentPlannedStep[] = [
    {
      stepId: 'cae-fea',
      toolName: 'cad_run_structural_fea',
      arguments: { feaSettings: { loadNewtons, targetSafetyFactor: 2.0 } },
      expectCertificate: false,
    },
    { stepId: 'cae-multiphysics', toolName: 'cae_run_multiphysics', arguments: {}, expectCertificate: false },
  ];
  const camPlmSteps: LiveAgentPlannedStep[] = [
    { stepId: 'cam-certify', toolName: 'cam_certify_release', arguments: {}, expectCertificate: false },
    { stepId: 'plm-audit', toolName: 'plm_audit_standards', arguments: {}, expectCertificate: false },
  ];
  const cd1Steps: LiveAgentPlannedStep[] = [
    { stepId: 'cd1-state', toolName: 'cd1_vision_get_state', arguments: {}, expectCertificate: true },
    {
      stepId: 'cd1-export',
      toolName: 'cd1_vision_export_artifacts',
      arguments: { format: exportFormat },
      expectCertificate: true,
    },
  ];

  switch (agentId) {
    case 'agent-library-curator':
      return librarySteps;
    case 'agent-cad-nurbs-metrology':
      return cadSteps;
    case 'agent-cae-multiphysics':
      return caeSteps;
    case 'agent-cam-plm-auditor':
      return camPlmSteps;
    case 'agent-cd1-vision-qfield':
      return cd1Steps;
    case 'agent-astra-fable-orchestrator':
      return [...librarySteps, ...cadSteps, ...caeSteps, ...camPlmSteps, ...cd1Steps];
  }
}

function extractCertificate(data: Record<string, unknown> | null): Record<string, unknown> | null {
  if (!data) return null;
  if (data.certificate && typeof data.certificate === 'object') {
    return data.certificate as Record<string, unknown>;
  }
  if (data.formalVuc && typeof data.formalVuc === 'object') {
    return data.formalVuc as Record<string, unknown>;
  }
  return null;
}

function classifyStepOutcome(
  toolName: string,
  data: Record<string, unknown> | null,
  ed25519Verified: boolean | null
): { status: LiveAgentStepStatus; summary: string } {
  if (ed25519Verified === false) {
    return { status: 'FAIL', summary: `${toolName}: assinatura Ed25519 rejeitada.` };
  }
  if (!data) {
    return { status: 'UNVERIFIED', summary: `${toolName}: resposta vazia.` };
  }

  if (toolName === 'parametrix_library_list') {
    const total = Number(data.totalEntries ?? 0);
    const saved = Number(data.savedProjectsCount ?? 0);
    return {
      status: 'PASS',
      summary: `Biblioteca ParametrIX: ${total} itens (${saved} projetos salvos, CD1 integrado).`,
    };
  }

  if (toolName === 'cad_get_bbox') {
    const vol = Number(data.volumeCm3 ?? 0);
    const area = Number(data.surfaceAreaCm2 ?? 0);
    const tris = Number(data.triangleCount ?? 0);
    return {
      status: 'PASS',
      summary: `BBox NURBS: ${vol} cm³, área ${area} cm², ${tris} triângulos.`,
    };
  }

  if (toolName === 'cad_evaluate_nurbs_metrics') {
    const area = Number(data.surfaceAreaCm2 ?? 0);
    const tris = Number(data.triangleCount ?? 0);
    return {
      status: 'PASS',
      summary: `Métricas NURBS: área ${area} cm², ${tris} triângulos.`,
    };
  }

  if (toolName === 'cad_run_structural_fea' || toolName === 'cae_run_multiphysics') {
    return {
      status: 'BLOCKED',
      summary: `${toolName}: bloqueado; solver externo CalculiX/CFD real não está conectado.`,
    };
  }

  if (toolName === 'cam_certify_release') {
    const verdict = String(data.releaseVerdict ?? 'UNVERIFIED');
    const canExec = Boolean(data.canExecuteOnMachine);
    return {
      status: canExec ? 'PASS' : 'BLOCKED',
      summary: canExec
        ? `CAM release: ${verdict} (execução máquina=SIM).`
        : `CAM release: ${verdict}; execução bloqueada até evidência real de dry-run/CMM e chão de fábrica.`,
    };
  }

  if (toolName === 'plm_audit_standards') {
    const summaryObj = (data.summary ?? {}) as Record<string, unknown>;
    const verdict = String(summaryObj.overallComplianceVerdict ?? 'UNVERIFIED');
    const passCount = Number(summaryObj.passCount ?? 0);
    const failCount = Number(summaryObj.failCount ?? 0);
    const unverifiedCount = Number(summaryObj.unverifiedCount ?? 0);
    const status: LiveAgentStepStatus =
      verdict === 'PASS' ? 'PASS' : verdict === 'FAIL' ? 'FAIL' : 'UNVERIFIED';
    return {
      status,
      summary: `PLM normas: ${verdict} (${passCount} PASS, ${unverifiedCount} UNVERIFIED, ${failCount} FAIL).`,
    };
  }

  if (toolName === 'cd1_vision_get_state') {
    const audit = (data.audit ?? {}) as Record<string, unknown>;
    const overall = String(audit.overallStatus ?? 'UNVERIFIED');
    const photos = Number(audit.totalPhotos ?? 0);
    const objects = Number(audit.totalObjects ?? 0);
    const installed = Number(audit.installedToolsCount ?? 0);
    const status: LiveAgentStepStatus =
      overall === 'PASS' ? 'PASS' : overall === 'FAIL' ? 'FAIL' : 'UNVERIFIED';
    return {
      status,
      summary: `CD1 Vision: ${overall} (${photos} fotos, ${objects} objetos, ${installed}/9 binários no host).`,
    };
  }

  if (toolName === 'cd1_vision_export_artifacts') {
    const format = String(data.format ?? 'qfield-geojson');
    const artifact = (data.artifact ?? {}) as Record<string, unknown>;
    const features = Array.isArray(artifact.features) ? artifact.features.length : 0;
    return {
      status: 'PASS',
      summary: `Exportação CD1 (${format}): ${features > 0 ? `${features} features` : 'artefato emitido'}.`,
    };
  }

  return {
    status: 'PASS',
    summary: `${toolName}: executado ao vivo com resposta estruturada.`,
  };
}

export async function runLiveMcpAgent(input: {
  agentId: LiveMcpAgentId;
  transport: LiveMcpTransport;
  params?: Record<string, unknown>;
  nowIso?: string;
  maxConcurrency?: number;
}): Promise<LiveAgentMissionReport> {
  const spec = getLiveMcpAgentSpec(input.agentId);
  if (!spec) {
    throw new Error(`Agente MCP desconhecido: ${String(input.agentId)}`);
  }

  const startedAt = input.nowIso ?? new Date().toISOString();
  const missionStartMs = Date.now();
  const plan = buildAgentExecutionPlan(spec.id, input.params);
  const concurrency = Math.max(1, Math.min(plan.length, Math.floor(input.maxConcurrency ?? 2)));
  const steps: LiveAgentStepExecution[] = new Array(plan.length);
  let cursor = 0;

  const executeOne = async (step: LiveAgentPlannedStep): Promise<LiveAgentStepExecution> => {
    try {
      const res = await input.transport.callTool(step.toolName, step.arguments);
      if (!res.ok) {
        return {
          stepId: step.stepId,
          toolName: step.toolName,
          ok: false,
          status: 'ERROR',
          durationMs: res.durationMs,
          vucId: null,
          ed25519Verified: null,
          summary: `${step.toolName}: erro MCP (${res.errorMessage ?? 'desconhecido'}).`,
          errorMessage: res.errorMessage ?? 'Falha na chamada MCP.',
          data: res.data,
        };
      }

      const cert = extractCertificate(res.data);
      const vucId = cert && typeof cert.vuc_id === 'string' ? cert.vuc_id : null;
      let ed25519Verified: boolean | null = null;
      if (cert && input.transport.verifyCertificate) {
        const v = await input.transport.verifyCertificate(cert);
        ed25519Verified = Boolean(v.valid);
      }

      const classified = classifyStepOutcome(step.toolName, res.data, ed25519Verified);
      return {
        stepId: step.stepId,
        toolName: step.toolName,
        ok: true,
        status: classified.status,
        durationMs: res.durationMs,
        vucId,
        ed25519Verified,
        summary: classified.summary,
        errorMessage: null,
        data: res.data,
      };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      return {
        stepId: step.stepId,
        toolName: step.toolName,
        ok: false,
        status: 'ERROR',
        durationMs: 0,
        vucId: null,
        ed25519Verified: null,
        summary: `${step.toolName}: falha de transporte (${msg}).`,
        errorMessage: msg,
        data: null,
      };
    }
  };

  await Promise.all(
    Array.from({ length: concurrency }, async () => {
      while (cursor < plan.length) {
        const idx = cursor++;
        steps[idx] = await executeOne(plan[idx]);
      }
    })
  );

  const finishedAt = input.nowIso ?? new Date().toISOString();
  const totalDurationMs = Math.max(1, Date.now() - missionStartMs);
  const stepsSucceeded = steps.filter((s) => s.ok).length;
  const ed25519Checked = steps.filter((s) => s.ed25519Verified !== null).length;
  const ed25519Verified = steps.filter((s) => s.ed25519Verified === true).length;

  let overallStatus: LiveAgentStepStatus = 'PASS';
  if (steps.some((s) => s.status === 'ERROR')) {
    overallStatus = 'ERROR';
  } else if (steps.some((s) => s.status === 'FAIL')) {
    overallStatus = 'FAIL';
  } else if (steps.some((s) => s.status === 'BLOCKED')) {
    overallStatus = 'BLOCKED';
  } else if (steps.some((s) => s.status === 'UNVERIFIED')) {
    overallStatus = 'UNVERIFIED';
  }

  const missionId = `LIVE-${spec.id.replace('agent-', '').toUpperCase()}-${Date.now().toString(36).toUpperCase()}`;
  const vucProof = buildVucExecutionProof(
    'PARAMETRIX_LIVE_AGENT_MISSION',
    `${spec.name}: ${stepsSucceeded}/${steps.length} ferramentas MCP, ${ed25519Verified}/${ed25519Checked} provas Ed25519`,
    {
      agentId: spec.id,
      overallStatus,
      steps: steps.map((s) => ({
        stepId: s.stepId,
        toolName: s.toolName,
        status: s.status,
        vucId: s.vucId,
        ed25519Verified: s.ed25519Verified,
      })),
    },
    finishedAt
  );

  const ttsSummaryPtBr =
    `${spec.name} concluído com status ${overallStatus}. ` +
    `${stepsSucceeded} de ${steps.length} chamadas MCP respondidas ao vivo e ` +
    `${ed25519Verified} de ${ed25519Checked} certificados Ed25519 validados. ` +
    `Hash VUC ${vucProof.vucHash}.`;

  return {
    missionId,
    agentId: spec.id,
    agentName: spec.name,
    startedAt,
    finishedAt,
    totalDurationMs,
    overallStatus,
    stepsTotal: steps.length,
    stepsSucceeded,
    ed25519Checked,
    ed25519Verified,
    steps,
    ttsSummaryPtBr,
    vucProof,
  };
}

export function createHttpMcpTransport(input: {
  baseUrl: string;
  authToken?: string;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
}): LiveMcpTransport {
  const cleanBase = input.baseUrl.replace(/\/+$/, '');
  const fetchFn = input.fetchImpl ?? fetch;
  const timeoutMs = input.timeoutMs ?? 15000;
  let nextRpcId = 1;

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(input.authToken ? { Authorization: `Bearer ${input.authToken}` } : {}),
  };

  return {
    async callTool(toolName: string, args: Record<string, unknown>): Promise<McpJsonRpcCallResult> {
      const started = Date.now();
      const resp = await fetchFn(`${cleanBase}/api/mcp`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          jsonrpc: '2.0',
          id: nextRpcId++,
          method: 'tools/call',
          params: { name: toolName, arguments: args },
        }),
        signal: AbortSignal.timeout(timeoutMs),
      });
      const durationMs = Math.max(1, Date.now() - started);
      if (!resp.ok) {
        return {
          ok: false,
          durationMs,
          data: null,
          errorMessage: `HTTP ${resp.status}`,
        };
      }
      const json = (await resp.json()) as {
        error?: { message?: string; code?: number };
        result?: { structuredContent?: Record<string, unknown>; content?: Array<{ text?: string }> };
      };
      if (json.error) {
        return {
          ok: false,
          durationMs,
          data: null,
          errorMessage: json.error.message ?? `RPC ${json.error.code ?? -32603}`,
        };
      }
      let data: Record<string, unknown> | null = json.result?.structuredContent ?? null;
      if (!data && json.result?.content?.[0]?.text) {
        try {
          data = JSON.parse(json.result.content[0].text) as Record<string, unknown>;
        } catch {
          data = { rawText: json.result.content[0].text };
        }
      }
      return { ok: true, durationMs, data, errorMessage: null };
    },

    async verifyCertificate(certificate: Record<string, unknown>): Promise<FormalVucVerifyResult> {
      const resp = await fetchFn(`${cleanBase}/api/vuc/formal-verify`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ certificate }),
        signal: AbortSignal.timeout(timeoutMs),
      });
      if (!resp.ok) {
        return { valid: false, reason: `HTTP ${resp.status}` };
      }
      const json = (await resp.json()) as { valid?: boolean; reason?: string };
      return {
        valid: Boolean(json.valid),
        reason: String(json.reason ?? 'Sem detalhes'),
      };
    },
  };
}
