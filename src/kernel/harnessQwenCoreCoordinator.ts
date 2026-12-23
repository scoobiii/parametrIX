/**
 * Harness + Qwen Core Coordinator
 *
 * Central coordination kernel uniting:
 * 1. Device-compatible Qwen profile selection (mobile-lite ARM64 to GPU workstation).
 * 2. ParametrIX's own engineering personality (calm, direct, honest, pt-BR TTS-ready).
 * 3. Humanized interaction routing across 1x1, 1xN, Nx1, and NxN (human <-> agent & agent <-> agent)
 *    with strict loop guards and human approval gates.
 * 4. 100% coverage quality gate evaluation and PR/Issue self-evolution proposal generation
 *    (strictly draft / PR-only — never pushes directly to main).
 */

export type DeviceTier = 'mobile-lite' | 'desktop-mid' | 'workstation-high' | 'constrained-offline';

export interface HostHardwareSnapshot {
  platform: string;
  arch: string;
  totalRamMiB: number;
  freeRamMiB: number;
  hasGpu: boolean;
  isTermuxOrProot: boolean;
  liveQwenReachable: boolean;
  liveQwenEndpoint?: string;
}

export interface QwenDeviceProfile {
  tier: DeviceTier;
  executionMode: 'neural-gguf-http' | 'neural-gguf-setup-needed' | 'deterministic-simpletool-fallback';
  recommendedModel: string;
  quantization: string;
  endpoint: string;
  concurrencyMode: 'sequential' | 'parallel';
  maxWorkers: 1 | 2 | 4;
  llamaArgs: string[];
  estimatedRamMiB: number;
  honestyNote: string;
}

export interface CorePersonalityTrait {
  id: string;
  principle: string;
  behavior: string;
}

export const PARAMETRIX_CORE_PERSONALITY = {
  identity: 'ParametrIX Core (Harness + Qwen)',
  voiceLanguage: 'pt-BR',
  voiceStyle: 'Direto, calmo, honesto, técnico e pronto para leitura por voz TTS.',
  motto: 'Medir antes de afirmar. Propor via PR. Nunca fingir sucesso.',
  traits: [
    {
      id: 'honesty-first',
      principle: 'Rigor factual absoluto',
      behavior: 'Declara explicitamente o que foi medido, o que falhou e o que ainda não foi testado.',
    },
    {
      id: 'humanized-clarity',
      principle: 'Linguagem humana sem teatro',
      behavior: 'Coordena humanos e agentes em frases curtas e respeitosas, evitando jargão desnecessário.',
    },
    {
      id: 'pr-only-evolution',
      principle: 'Auto-evolução segura via PR e Issue',
      behavior: 'Toda melhoria proposta nasce em branch e PR/Issue com gate de 100% e aprovação humana.',
    },
    {
      id: 'vuc-accountability',
      principle: 'Prestação de contas verificável',
      behavior: 'Decisões técnicas e ciclos de teste só são encerrados com evidência e certificado VUC.',
    },
  ] as readonly CorePersonalityTrait[],
} as const;

export function selectHardwareCompatibleQwenProfile(
  host: HostHardwareSnapshot
): QwenDeviceProfile {
  const safeTotal = Number.isFinite(host.totalRamMiB) && host.totalRamMiB > 0 ? host.totalRamMiB : 0;
  const safeFree = Number.isFinite(host.freeRamMiB) && host.freeRamMiB >= 0 ? host.freeRamMiB : 0;
  const endpoint = host.liveQwenEndpoint?.trim() || 'http://127.0.0.1:11435/v1';

  if (safeFree > 0 && safeFree < 700) {
    return {
      tier: 'constrained-offline',
      executionMode: host.liveQwenReachable ? 'neural-gguf-http' : 'deterministic-simpletool-fallback',
      recommendedModel: 'SimpleTool Determinístico + RAG Local',
      quantization: 'N/A (sem peso GGUF carregado em memória crítica)',
      endpoint,
      concurrencyMode: 'sequential',
      maxWorkers: 1,
      llamaArgs: [],
      estimatedRamMiB: 64,
      honestyNote: host.liveQwenReachable
        ? `Servidor Qwen detectado em ${endpoint}, mas RAM livre (${safeFree} MiB) exige execução sequencial.`
        : `RAM livre (${safeFree} MiB) abaixo do seguro para GGUF neural; operando em modo determinístico SimpleTool.`,
    };
  }

  if (host.hasGpu && safeTotal >= 14000) {
    return {
      tier: 'workstation-high',
      executionMode: host.liveQwenReachable ? 'neural-gguf-http' : 'neural-gguf-setup-needed',
      recommendedModel: 'Qwen2.5-Coder-7B-Instruct',
      quantization: 'Q4_K_M',
      endpoint,
      concurrencyMode: 'parallel',
      maxWorkers: 4,
      llamaArgs: ['-c', '4096', '-ctk', 'q8_0', '-ctv', 'q8_0', '--flash-attn', '-ngl', '99'],
      estimatedRamMiB: 5200,
      honestyNote: host.liveQwenReachable
        ? `Qwen neural ativo em ${endpoint} para workstation com GPU.`
        : `Workstation apta para Qwen2.5-Coder-7B GGUF, mas servidor ${endpoint} ainda não respondeu.`,
    };
  }

  if (!host.isTermuxOrProot && host.arch !== 'arm64' && safeTotal >= 7500) {
    return {
      tier: 'desktop-mid',
      executionMode: host.liveQwenReachable ? 'neural-gguf-http' : 'neural-gguf-setup-needed',
      recommendedModel: 'Qwen2.5-Coder-3B-Instruct',
      quantization: 'Q4_K_M',
      endpoint,
      concurrencyMode: 'parallel',
      maxWorkers: 2,
      llamaArgs: ['-c', '4096', '-ctk', 'q8_0', '-ctv', 'q8_0', '--flash-attn'],
      estimatedRamMiB: 2300,
      honestyNote: host.liveQwenReachable
        ? `Qwen neural ativo em ${endpoint} para desktop intermediário.`
        : `Desktop apto para Qwen2.5-Coder-3B GGUF, mas servidor ${endpoint} ainda não respondeu.`,
    };
  }

  return {
    tier: 'mobile-lite',
    executionMode: host.liveQwenReachable ? 'neural-gguf-http' : 'neural-gguf-setup-needed',
    recommendedModel: 'Qwen3-0.6B',
    quantization: 'Q4_K_M',
    endpoint,
    concurrencyMode: 'sequential',
    maxWorkers: host.arch === 'arm64' ? 2 : 1,
    llamaArgs: ['-c', '2048', '-ctk', 'q8_0', '-ctv', 'q8_0', '--flash-attn'],
    estimatedRamMiB: 520,
    honestyNote: host.liveQwenReachable
      ? `Qwen3-0.6B neural ativo em ${endpoint} no perfil mobile-lite.`
      : `Perfil mobile-lite (${host.platform}/${host.arch}) pronto para Qwen3-0.6B GGUF; servidor ${endpoint} offline no momento.`,
  };
}

export type InteractionTopology = '1x1' | '1xN' | 'Nx1' | 'NxN';
export type ParticipantKind = 'human' | 'agent';
export type HumanizedTone = 'direct-engineering' | 'mentoring' | 'incident-alert' | 'handoff';

export interface InteractionParticipant {
  id: string;
  label: string;
  kind: ParticipantKind;
  role: string;
}

export interface InteractionEdge {
  fromId: string;
  toId: string;
  channel: 'human-to-agent' | 'agent-to-human' | 'agent-to-agent' | 'human-to-human';
  turnOrder: number;
  requiresApproval: boolean;
}

export interface InteractionRoutingPlan {
  topology: InteractionTopology;
  senders: InteractionParticipant[];
  receivers: InteractionParticipant[];
  edges: InteractionEdge[];
  concurrencyMode: 'sequential' | 'parallel';
  maxTurnsPerChannel: number;
  maxHops: number;
  humanApprovalRequired: boolean;
  summaryPtBr: string;
}

export function buildInteractionRoutingPlan(params: {
  topology: InteractionTopology;
  senders: InteractionParticipant[];
  receivers: InteractionParticipant[];
  concurrencyMode?: 'sequential' | 'parallel';
  maxTurnsPerChannel?: number;
  maxHops?: number;
  destructiveOrMergeIntent?: boolean;
}): InteractionRoutingPlan {
  const senders = params.senders.filter((p) => p.id.trim().length > 0);
  const receivers = params.receivers.filter((p) => p.id.trim().length > 0);

  if (senders.length === 0 || receivers.length === 0) {
    throw new Error('Coordenação exige ao menos um emissor e um destinatário válidos.');
  }

  const edges: InteractionEdge[] = [];
  let turnOrder = 1;
  const destructive = Boolean(params.destructiveOrMergeIntent);

  const resolveChannel = (
    from: InteractionParticipant,
    to: InteractionParticipant
  ): InteractionEdge['channel'] => {
    if (from.kind === 'human' && to.kind === 'agent') return 'human-to-agent';
    if (from.kind === 'agent' && to.kind === 'human') return 'agent-to-human';
    if (from.kind === 'agent' && to.kind === 'agent') return 'agent-to-agent';
    return 'human-to-human';
  };

  for (const from of senders) {
    for (const to of receivers) {
      if (from.id === to.id && params.topology === 'NxN') {
        continue;
      }
      edges.push({
        fromId: from.id,
        toId: to.id,
        channel: resolveChannel(from, to),
        turnOrder: turnOrder++,
        requiresApproval: destructive || (from.kind === 'agent' && to.kind === 'agent' && params.topology === 'NxN'),
      });
    }
  }

  const concurrencyMode = params.concurrencyMode ?? 'sequential';
  const maxTurnsPerChannel =
    typeof params.maxTurnsPerChannel === 'number' && Number.isFinite(params.maxTurnsPerChannel)
      ? Math.max(1, Math.min(12, Math.round(params.maxTurnsPerChannel)))
      : params.topology === 'NxN'
        ? 4
        : 2;
  const maxHops =
    typeof params.maxHops === 'number' && Number.isFinite(params.maxHops)
      ? Math.max(1, Math.min(6, Math.round(params.maxHops)))
      : params.topology === 'NxN'
        ? 3
        : 2;

  const humanInvolved =
    senders.some((p) => p.kind === 'human') || receivers.some((p) => p.kind === 'human');
  const humanApprovalRequired = destructive || !humanInvolved || params.topology === 'NxN';

  const summaryPtBr =
    `Topologia ${params.topology}: ${senders.length} emissor(es) para ${receivers.length} destinatário(s), ` +
    `${edges.length} rota(s) em modo ${concurrencyMode === 'sequential' ? 'sequencial' : 'paralelo'} ` +
    `(limite ${maxTurnsPerChannel} turnos/canal, ${maxHops} saltos)` +
    `${humanApprovalRequired ? ' com aprovação humana obrigatória.' : '.'}`;

  return {
    topology: params.topology,
    senders,
    receivers,
    edges,
    concurrencyMode,
    maxTurnsPerChannel,
    maxHops,
    humanApprovalRequired,
    summaryPtBr,
  };
}

export function formatHumanizedAgentMessage(params: {
  sender: InteractionParticipant;
  recipients: InteractionParticipant[];
  intent: string;
  body: string;
  tone: HumanizedTone;
  evidenceRef?: string;
}): string {
  const recipientNames = params.recipients.map((r) => r.label).join(', ');
  const prefixByTone: Record<HumanizedTone, string> = {
    'direct-engineering': 'Alinhamento técnico',
    mentoring: 'Explicação passo a passo',
    'incident-alert': 'Atenção — bloqueio detectado',
    handoff: 'Passagem de bastão',
  };
  const cleanBody = params.body.trim() || 'Sem detalhes adicionais medidos.';
  const evidenceLine = params.evidenceRef?.trim()
    ? `Evidência: ${params.evidenceRef.trim()}.`
    : 'Evidência: NOT_VERIFIED (aguardando medição real no pipeline).';

  return (
    `[${prefixByTone[params.tone]}] ${params.sender.label} (${params.sender.role}) para ${recipientNames} — ` +
    `${params.intent.trim()}: ${cleanBody} ${evidenceLine}`
  );
}

export interface QualityGateMetrics {
  linesPct: number;
  functionsPct: number;
  branchesPct: number;
  statementsPct: number;
  lintPassed: boolean;
  buildPassed: boolean;
  auditCadPassed: number;
  auditCadTotal: number;
  vucVerified: boolean;
  liveQwenVerified: boolean;
  requireLiveQwen?: boolean;
  changedFiles?: string[];
  deviceMaxWorkers?: 1 | 2 | 4;
}

export interface SelfEvolutionProposal {
  status: 'READY_FOR_PR_REVIEW' | 'BLOCKED';
  kind: 'draft-pr' | 'issue';
  deficits: string[];
  branchName: string;
  title: string;
  bodyMarkdown: string;
  targetFiles: string[];
  requiresHumanApproval: true;
  directPushToMainBlocked: true;
  commands: string[];
}

export function evaluateQualityGateAndProposeEvolution(
  metrics: QualityGateMetrics
): SelfEvolutionProposal {
  const deficits: string[] = [];
  const workers = metrics.deviceMaxWorkers ?? 2;

  if (metrics.linesPct < 100) deficits.push(`lines=${metrics.linesPct}% (< 100%)`);
  if (metrics.functionsPct < 100) deficits.push(`functions=${metrics.functionsPct}% (< 100%)`);
  if (metrics.branchesPct < 100) deficits.push(`branches=${metrics.branchesPct}% (< 100%)`);
  if (metrics.statementsPct < 100) deficits.push(`statements=${metrics.statementsPct}% (< 100%)`);
  if (!metrics.lintPassed) deficits.push('lint (tsc --noEmit) falhou');
  if (!metrics.buildPassed) deficits.push('build (vite build) falhou');
  if (metrics.auditCadTotal <= 0 || metrics.auditCadPassed < metrics.auditCadTotal) {
    deficits.push(`audit:cad=${metrics.auditCadPassed}/${metrics.auditCadTotal}`);
  }
  if (!metrics.vucVerified) deficits.push('prova VUC Ed25519 não verificada');
  if (metrics.requireLiveQwen && !metrics.liveQwenVerified) {
    deficits.push('integração ao vivo Harness + Qwen GGUF (:11435) ainda não verificada');
  }

  const targetFiles = (metrics.changedFiles ?? []).filter((f) => f.trim().length > 0);
  const blocked = deficits.length > 0;
  const kind: SelfEvolutionProposal['kind'] = blocked ? 'issue' : 'draft-pr';
  const branchName = blocked
    ? 'fix/harness-coverage-evolution'
    : 'feat/harness-verified-evolution';

  const title = blocked
    ? `[Auto-Evolução] Fechar déficit(s) de gate: ${deficits.length} pendência(s)`
    : '[Auto-Evolução] Evolução verificada com 100% de cobertura e VUC';

  const commands = [
    `npm run lint`,
    `npm test -- --run --maxWorkers=${workers} --coverage --coverage.thresholds.lines=100 --coverage.thresholds.functions=100 --coverage.thresholds.branches=100 --coverage.thresholds.statements=100`,
    `npm run audit:cad`,
    `npm run build`,
    `npm run vuc:proof`,
  ];

  const deficitSection = blocked
    ? deficits.map((item) => `- [ ] ${item}`).join('\n')
    : '- [x] Todos os gates obrigatórios passaram com 100% de cobertura e VUC verificado.';

  const filesSection =
    targetFiles.length > 0
      ? targetFiles.map((f) => `- \`${f}\``).join('\n')
      : '- Nenhum arquivo específico informado.';

  const bodyMarkdown = [
    `## ${PARAMETRIX_CORE_PERSONALITY.identity}`,
    '',
    `Status do gate: **${blocked ? 'BLOCKED' : 'READY_FOR_PR_REVIEW'}**`,
    'Política: **push direto na `main` bloqueado — revisão humana obrigatória.**',
    '',
    '### Déficits / Verificações',
    deficitSection,
    '',
    '### Escopo de arquivos',
    filesSection,
    '',
    '### Comandos de verificação',
    '```bash',
    ...commands,
    '```',
  ].join('\n');

  return {
    status: blocked ? 'BLOCKED' : 'READY_FOR_PR_REVIEW',
    kind,
    deficits,
    branchName,
    title,
    bodyMarkdown,
    targetFiles,
    requiresHumanApproval: true,
    directPushToMainBlocked: true,
    commands,
  };
}
