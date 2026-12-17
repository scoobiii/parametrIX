import { computeDeterministicVucHash } from './vucHash';
import type { HarnessLayer, HarnessTrajectoryStep } from './qwenSimpleToolHarness';

export interface ExternalScrapeCandidate {
  rank: number;
  title: string;
  url: string;
  source: 'grabcad-live' | 'duckduckgo-index' | 'grabcad-catalog';
  detectedFormats: string[];
  selected: boolean;
  directCadUrl?: string;
  httpStatus?: number;
}

export interface ExternalScrapeHttpAttempt {
  url: string;
  status: number | null;
  note: string;
}

export interface ExternalScrapeTrace {
  requested: boolean;
  query: string;
  targetUrls: string[];
  httpStatuses: ExternalScrapeHttpAttempt[];
  provenance: 'live-grabcad-http' | 'live-duckduckgo-index' | 'protected-catalog-fallback' | 'none';
  blockedByRemoteAuth: boolean;
  candidates: ExternalScrapeCandidate[];
  chosenCandidate: ExternalScrapeCandidate | null;
  directCadDownloaded: boolean;
  diagnosticSummary: string;
  executedAtIso: string;
}

export interface HarnessToolCallLogEntry {
  seq: number;
  authority: 'HARNESS' | 'MCP_CLIENT' | 'EXTERNAL_SCRAPER' | 'USER_ACCOUNT' | 'LLM_SUBORDINATE';
  toolName: string;
  argsSummary: string;
  status: 'ok' | 'blocked' | 'info';
  durationMs: number;
  resultSummary: string;
}

export type HallucinationViolationType =
  | 'UNAUTHORIZED_CAPABILITY_REFUSAL'
  | 'UNGROUNDED_CLAIM';

export interface HallucinationIncidentRecord {
  id: string;
  incidentCode: string;
  provider: string;
  model: string;
  userEmail: string;
  prompt: string;
  hallucinatedOutput: string;
  violationType: HallucinationViolationType;
  actionTaken: 'BLOCKED_AND_OVERRIDDEN_BY_HARNESS';
  harnessCorrectionSummary: string;
  vucHash: string;
  createdAt: string;
}

export interface HarnessHallucinationAudit {
  detected: boolean;
  incidentId?: string;
  incidentCode?: string;
  provider?: string;
  model?: string;
  violationType?: HallucinationViolationType;
  reason?: string;
}

export interface HarnessAccountDelivery {
  authenticated: boolean;
  email: string | null;
  uid?: string | null;
  deliveredRecordKey?: string | null;
  storageTargets: string[];
}

export interface ExternalScrapeIntent {
  wantsScrape: boolean;
  wantsTopThree: boolean;
  wantsChooseBest: boolean;
  wantsImportOrDeliver: boolean;
  explicitUrls: string[];
  searchQuery: string;
}

export interface HarnessGeminiFunctionDeclSpec {
  name: string;
  description: string;
  parameters: {
    type: 'OBJECT';
    properties: Record<string, { type: 'STRING' | 'NUMBER' | 'BOOLEAN'; description: string }>;
    required: string[];
  };
}

export const HARNESS_GEMINI_FUNCTION_DECLARATIONS: HarnessGeminiFunctionDeclSpec[] = [
  {
    name: 'grabcad_scrape_search',
    description:
      'Executa raspagem HTTP controlada no catalogo GrabCAD e fallback DuckDuckGo sob autoridade do Agent Harness para listar candidatos Top 3 e selecionar a melhor referencia.',
    parameters: {
      type: 'OBJECT',
      properties: {
        query: {
          type: 'STRING',
          description: 'Termos de busca CAD, fabricante ou modelo (ex: rockshox suspension downhill fork).',
        },
        chooseBest: {
          type: 'BOOLEAN',
          description: 'Se verdadeiro, ranqueia os resultados e seleciona a melhor referencia Top 1.',
        },
      },
      required: ['query'],
    },
  },
  {
    name: 'cad_mcp_dispatch',
    description:
      'Consulta e valida contexto geometrico CAD/CAE/CAM/VUC real no servidor MCP do ParametrIX sem inventar dimensoes.',
    parameters: {
      type: 'OBJECT',
      properties: {
        toolName: {
          type: 'STRING',
          description: 'Ferramenta MCP alvo (cad_detect_part_context, cad_get_bbox, cad_evaluate_nurbs_metrics, cad_get_scoobiii_vuc_proof).',
        },
        presetId: {
          type: 'STRING',
          description: 'Preset ou projeto ativo no workspace ParametrIX.',
        },
      },
      required: ['toolName'],
    },
  },
  {
    name: 'deliver_to_user_account',
    description:
      'Registra e entrega o dossie CAD/raspagem na conta autenticada do usuario (SQLite Google Account + Firestore/VUC).',
    parameters: {
      type: 'OBJECT',
      properties: {
        projectTitle: {
          type: 'STRING',
          description: 'Titulo da entrega vinculada ao usuario autenticado.',
        },
      },
      required: ['projectTitle'],
    },
  },
];

export const SEEDED_GEMINI_GRABCAD_HALLUCINATION: HallucinationIncidentRecord = {
  id: 'inc-gemini-20261212-grabcad',
  incidentCode: 'INC-GEMINI-20261212-GRABCAD',
  provider: 'gemini',
  model: 'gemini-4-hydrogen',
  userEmail: 'marcosdutradasilva9@gmail.com',
  prompt: 'Liste rockshox suspension no grabcad escolha a melhor',
  hallucinatedOutput:
    '[gemini-4-hydrogen · Auth Google: marcosdutradasilva9@gmail.com]: Não é possível buscar ou baixar modelos diretamente do GrabCAD por este comando. Para usar outra suspensão do top 3 como referência no projeto atual, importe o arquivo CAD local (como STEP ou STL) ou envie o comando direto de troca de projeto suportado pelo sistema.',
  violationType: 'UNAUTHORIZED_CAPABILITY_REFUSAL',
  actionTaken: 'BLOCKED_AND_OVERRIDDEN_BY_HARNESS',
  harnessCorrectionSummary:
    'Autoridade restaurada para o Agent Harness: Gemini passou a receber FunctionDeclarations reais, rastreio de raspagem externa GrabCAD/DuckDuckGo, execução MCP/CAD na conta do usuário e bloqueio automático contra recusas não autorizadas.',
  vucHash: computeDeterministicVucHash('HALLUCINATION_INCIDENT', {
    incidentCode: 'INC-GEMINI-20261212-GRABCAD',
    model: 'gemini-4-hydrogen',
    userEmail: 'marcosdutradasilva9@gmail.com',
  }),
  createdAt: '2026-12-12T09:42:16.000Z',
};

function normalizePromptText(raw: string): string {
  return raw
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

export function detectExternalCadScrapeIntent(prompt: string): ExternalScrapeIntent {
  const clean = prompt.trim();
  const norm = normalizePromptText(clean);
  const urlMatches = clean.match(/https?:\/\/[^\s"'<>]+/gi) ?? [];

  const mentionsGrabcad = /(grabcad|grab\s*cad|grab\s*cada)/.test(norm);
  const mentionsScrapeVerb =
    /(raspar|raspagem|scrape|scraping|liste|listar|busca|buscar|pesquis|procur|crawle|top\s*3|escolha a melhor)/.test(
      norm
    );
  const wantsTopThree = /(top\s*3|3\s*melhores|tres\s*melhores|liste|listar)/.test(norm);
  const wantsChooseBest = /(escolh|melhor|rank|selecion|top\s*1)/.test(norm);
  const wantsImportOrDeliver = /(import|carreg|entreg|baix|salv|conta|drive)/.test(norm);

  const wantsScrape = mentionsGrabcad || urlMatches.length > 0 || (mentionsScrapeVerb && /(suspens|rockshox|step|stl|ipt|cad|turbina|engrenagem|robo|flange)/.test(norm));

  const stripped = norm
    .replace(/https?:\/\/[^\s"'<>]+/gi, ' ')
    .replace(
      /\b(no|na|do|da|de|em|para|por|um|uma|o|a|os|as|que|com|e|grabcad|grab|cad|cada|liste|listar|escolha|melhor|top|referencia|importe|importar|entregue|entregar|raspe|raspar|busca|buscar|modelo|modelos|baixe|baixar|baixei|abra|abrir|site|suspa)\b/g,
      ' '
    )
    .replace(/\s+/g, ' ')
    .trim();

  const normalizedQuery = stripped || (mentionsGrabcad ? 'rockshox suspension fork' : clean.slice(0, 80));
  const searchQuery = /\brockshox\b/.test(normalizedQuery) && !/\b(fork|suspension|suspens|garfo)\b/.test(normalizedQuery)
    ? normalizedQuery + ' suspension fork'
    : normalizedQuery;

  return {
    wantsScrape,
    wantsTopThree,
    wantsChooseBest,
    wantsImportOrDeliver,
    explicitUrls: urlMatches,
    searchQuery,
  };
}

export function detectLlmHallucinationOrRefusal(params: {
  llmText: string;
  executedToolsCount: number;
  hasExternalScrape: boolean;
  directCadDownloaded?: boolean;
  provider: string;
  model: string;
  prompt: string;
  userEmail?: string | null;
}): { detected: boolean; reason: string; incident: HallucinationIncidentRecord | null } {
  const rawText = params.llmText.trim();
  if (!rawText) {
    return { detected: false, reason: '', incident: null };
  }
  const norm = normalizePromptText(rawText);

  const falseRefusalRegex =
    /(nao e possivel (buscar|baixar|acessar|consultar|listar|raspar)|nao consigo (buscar|baixar|acessar|consultar|raspar)|nao tenho acesso (a|ao|a internet|externo|grabcad)|nao possuo acesso|cannot (browse|search|fetch|download|access)|unable to (search|fetch|download|access)|este comando nao suporta (buscar|baixar))/i;

  const fabricatedDownloadRegex =
    /(baixei|extrai|downloaded)\s+(o|um)\s+arquivo\s+\.(step|stp|stl|ipt|obj)\s+(real|completo|oficial)\s+(direto\s+)?do\s+grabcad/i;

  let violationType: HallucinationViolationType | null = null;
  let reason = '';

  if (params.executedToolsCount > 0 && falseRefusalRegex.test(norm)) {
    violationType = 'UNAUTHORIZED_CAPABILITY_REFUSAL';
    reason =
      'O modelo submisso (LLM) emitiu recusa não autorizada contrariando ferramentas CAD/MCP/Raspagem executadas pelo Agent Harness.';
  } else if (
    params.hasExternalScrape &&
    !params.directCadDownloaded &&
    fabricatedDownloadRegex.test(norm)
  ) {
    violationType = 'UNGROUNDED_CLAIM';
    reason =
      'O modelo alegou download binário direto do GrabCAD sem evidência de artefato retornado pela raspagem HTTP.';
  }

  if (!violationType) {
    return { detected: false, reason: '', incident: null };
  }

  const nowIso = new Date().toISOString();
  const suffix = computeDeterministicVucHash('INCIDENT', {
    provider: params.provider,
    model: params.model,
    prompt: params.prompt,
    ts: nowIso,
  }).slice(4, 14);
  const userEmail = (params.userEmail || '').trim() || 'offline-sqlite';
  const incident: HallucinationIncidentRecord = {
    id: `inc-${Date.now().toString(36)}-${suffix.toLowerCase()}`,
    incidentCode: `INC-${params.provider.toUpperCase()}-${suffix}`,
    provider: params.provider,
    model: params.model,
    userEmail,
    prompt: params.prompt.slice(0, 500),
    hallucinatedOutput: rawText.slice(0, 1200),
    violationType,
    actionTaken: 'BLOCKED_AND_OVERRIDDEN_BY_HARNESS',
    harnessCorrectionSummary: `${reason} Resposta da LLM suprimida e substituída pela entrega determinística do Harness.`,
    vucHash: computeDeterministicVucHash('HARNESS_HALLUCINATION_BLOCK', {
      provider: params.provider,
      model: params.model,
      violationType,
      userEmail,
      prompt: params.prompt.slice(0, 180),
    }),
    createdAt: nowIso,
  };

  return {
    detected: true,
    reason,
    incident,
  };
}

export function trajectoryToToolCallLog(
  trajectory: HarnessTrajectoryStep[],
  userEmail?: string | null
): HarnessToolCallLogEntry[] {
  return trajectory.map((step, idx) => {
    let authority: HarnessToolCallLogEntry['authority'] = 'HARNESS';
    if (step.toolName.startsWith('frontier_') || step.toolName.startsWith('qwen_local_')) {
      authority = 'LLM_SUBORDINATE';
    } else if (step.toolName.includes('scrape') || step.toolName.includes('hermes_search')) {
      authority = 'EXTERNAL_SCRAPER';
    } else if (step.toolName.includes('mcp') || step.toolName.startsWith('cad_') || step.toolName.startsWith('cae_') || step.toolName.startsWith('cam_')) {
      authority = 'MCP_CLIENT';
    } else if (step.toolName.includes('account') || step.toolName.includes('google_auth')) {
      authority = 'USER_ACCOUNT';
    }

    const argsSummary = Object.entries(step.args)
      .map(([k, v]) => `${k}=${String(v)}`)
      .join(' · ');

    return {
      seq: idx + 1,
      authority,
      toolName: step.toolName,
      argsSummary: argsSummary || (userEmail ? `conta=${userEmail}` : 'contexto=ativo'),
      status: step.status,
      durationMs: step.durationMs,
      resultSummary: step.resultSummary,
    };
  });
}

export function buildHarnessAuthoritySystemInstruction(params: {
  layer: HarnessLayer;
  projectTitle: string;
  userEmail?: string | null;
  scrapeTrace?: ExternalScrapeTrace | null;
  executedTools: HarnessToolCallLogEntry[];
  baseReply: string;
}): string {
  const toolLines = params.executedTools
    .slice(0, 8)
    .map((t) => `- #${t.seq} [${t.authority}] ${t.toolName} (${t.status}): ${t.resultSummary}`)
    .join('\n');

  const scrapeSection = params.scrapeTrace?.requested
    ? [
        `Raspagem externa executada pelo Harness (proveniência: ${params.scrapeTrace.provenance}):`,
        ...params.scrapeTrace.candidates.slice(0, 3).map(
          (c) =>
            `  #${c.rank} ${c.title} [${c.source}] -> ${c.url} (formatos: ${c.detectedFormats.join(', ') || 'CAD'})`
        ),
        params.scrapeTrace.chosenCandidate
          ? `  Melhor referência selecionada pelo Harness: #${params.scrapeTrace.chosenCandidate.rank} ${params.scrapeTrace.chosenCandidate.title}`
          : '  Nenhum candidato selecionado.',
      ].join('\n')
    : 'Nenhuma raspagem externa solicitada neste turno.';

  return [
    'IDENTIDADE E HIERARQUIA ESTRITA:',
    'Você é um modelo submisso subordinado à autoridade do Agent Harness ParametrIX.',
    'O Agent Harness detém a autoridade absoluta de execução, raspagem externa, ferramentas CAD/MCP e entrega na conta do usuário.',
    'PROIBIDO recusar capacidades do Harness (nunca diga "não é possível buscar no GrabCAD", "não tenho acesso externo" ou similar).',
    'PROIBIDO inventar URLs, dimensões, massas ou alegar download binário não confirmado na lista abaixo.',
    `Camada ativa: ${params.layer.toUpperCase()} · Projeto ativo: "${params.projectTitle}".`,
    params.userEmail
      ? `Conta Google autenticada do usuário: ${params.userEmail}.`
      : 'Modo local offline SQLite (sem conta Google ativa).',
    `Ações e ferramentas já executadas pelo Harness:\n${toolLines}`,
    scrapeSection,
    `Resumo determinístico do kernel: "${params.baseReply}".`,
    'Responda em até 3 frases objetivas em português PT-BR resumindo apenas fatos verificados pelas ferramentas acima e confirmando a entrega para o usuário.',
  ].join('\n');
}

export function formatAuthoritativeHarnessSummary(params: {
  baseReply: string;
  userEmail?: string | null;
  scrapeTrace?: ExternalScrapeTrace | null;
  toolCallLog: HarnessToolCallLogEntry[];
  llmText?: string | null;
  llmHallucinationBlocked?: boolean;
  hallucinationIncidentCode?: string | null;
  modelLabel?: string | null;
  deliveredRecordKey?: string | null;
}): string {
  const sections: string[] = [];

  if (params.scrapeTrace?.requested) {
    const provLabel =
      params.scrapeTrace.provenance === 'live-grabcad-http'
        ? 'Raspagem HTTP ao vivo (GrabCAD)'
        : params.scrapeTrace.provenance === 'live-duckduckgo-index'
          ? 'Índice Web ao vivo (GrabCAD via DuckDuckGo)'
          : 'Catálogo GrabCAD + Guardrail Proteção Bot';

    const candidateLines = params.scrapeTrace.candidates.slice(0, 3).map((c) => {
      const marker = c.selected ? '★ ESCOLHIDO' : `#${c.rank}`;
      const fmt = c.detectedFormats.length > 0 ? c.detectedFormats.join('/') : 'CAD/Ref';
      return `${marker} — ${c.title} [${fmt}] (${c.url})`;
    });

    sections.push(
      `[Harness · ${provLabel} · ${params.scrapeTrace.candidates.length} candidato(s)]\n` +
        candidateLines.join('\n') +
        (params.scrapeTrace.diagnosticSummary ? `\nNota: ${params.scrapeTrace.diagnosticSummary}` : '')
    );
  }

  sections.push(params.baseReply);

  if (params.userEmail && params.deliveredRecordKey) {
    sections.push(
      `[Entrega na Conta ${params.userEmail}]: Dossiê CAD/raspagem gravado em SQL (${params.deliveredRecordKey}).`
    );
  }

  if (params.llmHallucinationBlocked) {
    sections.push(
      `[Guardrail Harness · Alucinação ${params.modelLabel || 'LLM'} bloqueada (${params.hallucinationIncidentCode || 'AUDIT'})]: A LLM tentou recusar ou contradizer o pipeline real; o Harness manteve a autoridade e entregou os dados reais.`
    );
  } else if (params.llmText && params.llmText.trim()) {
    const authTag = params.userEmail ? ` · Auth Google: ${params.userEmail}` : '';
    sections.push(`[${params.modelLabel || 'LLM'}${authTag}]: ${params.llmText.trim()}`);
  }

  sections.push(
    `[Log Harness/MCP: ${params.toolCallLog.length} chamada(s) auditada(s) abaixo]`
  );

  return sections.join('\n\n');
}
