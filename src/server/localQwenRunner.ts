import { execFile } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import type { CamAgentContextSummary } from '../kernel/camAgentSystemInstruction';
import {
  QWEN_3_06B_GGUF_REL_PATH,
  QWEN_3_06B_MODEL_ID,
  QWEN_CODER_GGUF_REL_PATH,
  QWEN_CORE_GGUF_REL_PATH,
  QWEN_CORE_MODEL_ID,
  QWEN_CORE_SYSTEM_PROMPT,
  type Qwen05bVariantId,
  type QwenSpecialistFunctionId,
  buildQwenChatMlFinetuneDataset,
  retrieveQwenRagContext,
  serializeQwenFinetuneJsonl,
} from '../kernel/qwenProjectRagFinetune';
import { createFormalVucCertificate } from './vucFormalProof';
import type { FormalVucCertificate, RagSourceDocument } from '../types/cad';

const execFileAsync = promisify(execFile);

export interface LocalQwenRuntimeStatus {
  installed: boolean;
  qwen06bInstalled: boolean;
  coderInstalled: boolean;
  instructInstalled: boolean;
  modelId: string;
  binaryPath: string | null;
  modelPath: string | null;
  modelSizeBytes: number;
  ragDatasetPath: string;
  ragExamplesCount: number;
  ragDatasetSha256: string;
  ready: boolean;
  httpEndpoint?: LocalQwenHttpEndpointStatus;
}

export interface LocalQwenHttpEndpointStatus {
  available: boolean;
  url: string | null;
  models: string[];
  checkedAt: string;
  error?: string;
}

let cachedLocalQwenEndpoint: { expiresAt: number; status: LocalQwenHttpEndpointStatus } | null = null;

export async function probeLocalQwenHttpEndpoint(options: {
  fetcher?: typeof fetch;
  endpointCandidates?: string[];
} = {}): Promise<LocalQwenHttpEndpointStatus> {
  const useCache = !options.fetcher && !options.endpointCandidates;
  if (useCache && cachedLocalQwenEndpoint && cachedLocalQwenEndpoint.expiresAt > Date.now()) {
    return cachedLocalQwenEndpoint.status;
  }
  const fetcher = options.fetcher ?? fetch;
  const configured = process.env.QWEN_BASE_URL?.trim();
  const candidates = (options.endpointCandidates ?? [
    ...(configured ? [configured] : []),
    'http://127.0.0.1:11435/v1',
    'http://127.0.0.1:8080/v1',
    'http://127.0.0.1:11434/v1',
  ]).filter((candidate) => {
    try {
      const parsed = new URL(candidate);
      return parsed.protocol === 'http:' && (parsed.hostname === '127.0.0.1' || parsed.hostname === 'localhost');
    } catch {
      return false;
    }
  });
  const headers = process.env.QWEN_API_KEY
    ? { Authorization: `Bearer ${process.env.QWEN_API_KEY}` }
    : undefined;
  let lastError = 'Nenhum endpoint local publicou um modelo Qwen.';

  for (const candidate of [...new Set(candidates)]) {
    const baseUrl = candidate.replace(/\/+$/, '').endsWith('/v1')
      ? candidate.replace(/\/+$/, '')
      : `${candidate.replace(/\/+$/, '')}/v1`;
    try {
      const response = await fetcher(`${baseUrl}/models`, {
        method: 'GET',
        headers,
        signal: AbortSignal.timeout(1500),
      });
      if (response.ok) {
        const payload = (await response.json()) as {
          data?: { id?: string }[];
          models?: { name?: string }[];
        };
        const models = [
          ...(payload.data || []).map((model) => model.id || ''),
          ...(payload.models || []).map((model) => model.name || ''),
        ].map((model) => model.trim()).filter(Boolean);
        const qwenModels = models.filter((model) => /qwen/i.test(model));
        if (qwenModels.length) {
          const status = { available: true, url: baseUrl, models: qwenModels, checkedAt: new Date().toISOString() };
          if (useCache) cachedLocalQwenEndpoint = { expiresAt: Date.now() + 15_000, status };
          return status;
        }
      }

      if (new URL(baseUrl).port === '11434') {
        const tagsResponse = await fetcher(`${new URL(baseUrl).origin}/api/tags`, {
          method: 'GET',
          headers,
          signal: AbortSignal.timeout(1500),
        });
        if (tagsResponse.ok) {
          const tags = (await tagsResponse.json()) as { models?: { name?: string }[] };
          const models = (tags.models || []).map((model) => model.name || '').filter(Boolean);
          const qwenModels = models.filter((model) => /qwen/i.test(model));
          if (qwenModels.length) {
            const status = { available: true, url: baseUrl, models: qwenModels, checkedAt: new Date().toISOString() };
            if (useCache) cachedLocalQwenEndpoint = { expiresAt: Date.now() + 15_000, status };
            return status;
          }
        }
      }
      lastError = `Endpoint ${baseUrl} não listou modelos.`;
    } catch (error) {
      lastError = error instanceof Error ? error.message : String(error);
    }
  }

  const status = { available: false, url: null, models: [], checkedAt: new Date().toISOString(), error: lastError };
  if (useCache) cachedLocalQwenEndpoint = { expiresAt: Date.now() + 5_000, status };
  return status;
}

export interface OpenAiCompatibleQwenInferenceResult {
  reply: string;
  modelUsed: string;
  endpoint: string;
  durationMs: number;
}

export async function runOpenAiCompatibleQwenInference(params: {
  endpoint: string;
  systemPrompt: string;
  userPrompt: string;
  modelCandidates?: string[];
  apiKey?: string;
  fetcher?: typeof fetch;
  timeoutMs?: number;
}): Promise<OpenAiCompatibleQwenInferenceResult> {
  const startedAt = Date.now();
  const fetcher = params.fetcher ?? fetch;
  const baseUrl = params.endpoint.replace(/\/+$/, '').endsWith('/v1')
    ? params.endpoint.replace(/\/+$/, '')
    : `${params.endpoint.replace(/\/+$/, '')}/v1`;
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (params.apiKey) headers.Authorization = `Bearer ${params.apiKey}`;

  let discoveredModels: string[] = [];
  try {
    const modelsResponse = await fetcher(`${baseUrl}/models`, {
      method: 'GET',
      headers,
      signal: AbortSignal.timeout(1500),
    });
    if (modelsResponse.ok) {
      const payload = (await modelsResponse.json()) as { data?: { id?: string }[]; models?: { name?: string }[] };
      discoveredModels = [
        ...(payload.data || []).map((model) => model.id || ''),
        ...(payload.models || []).map((model) => model.name || ''),
      ].map((model) => model.trim()).filter(Boolean);
    }
  } catch {
    // Some compatible servers omit /models; use configured model candidates.
  }

  const requestedModels = params.modelCandidates || [];
  const relevantDiscoveredModels = discoveredModels.filter((model) => /qwen/i.test(model));
  const candidates = [...new Set([
    ...relevantDiscoveredModels.filter((model) => requestedModels.includes(model)),
    ...relevantDiscoveredModels,
    ...requestedModels,
    'qwen2.5-coder:0.5b',
    'qwen3:0.6b',
  ])].slice(0, 4);
  let lastError = 'Nenhum modelo Qwen respondeu ao endpoint compatível com OpenAI.';

  for (const model of candidates) {
    try {
      const response = await fetcher(`${baseUrl}/chat/completions`, {
        method: 'POST',
        headers,
        signal: AbortSignal.timeout(params.timeoutMs ?? 8000),
        body: JSON.stringify({
          model,
          messages: [
            { role: 'system', content: params.systemPrompt },
            { role: 'user', content: params.userPrompt },
          ],
          temperature: 0.2,
          max_tokens: 384,
        }),
      });
      if (!response.ok) {
        lastError = `Qwen HTTP ${response.status} para o modelo ${model}.`;
        continue;
      }
      const payload = (await response.json()) as {
        model?: string;
        choices?: { message?: { content?: string } }[];
      };
      const reply = payload.choices?.[0]?.message?.content?.trim();
      if (!reply) {
        lastError = `Modelo ${model} retornou conteúdo vazio.`;
        continue;
      }
      const actualModel = payload.model?.trim() || model;
      if (!/qwen/i.test(actualModel)) {
        lastError = `Endpoint respondeu com modelo não-Qwen: ${actualModel}.`;
        continue;
      }
      return {
        reply,
        modelUsed: actualModel,
        endpoint: baseUrl,
        durationMs: Math.max(1, Date.now() - startedAt),
      };
    } catch (error) {
      lastError = error instanceof Error ? error.message : String(error);
    }
  }

  throw new Error(lastError);
}

export interface LocalQwenInferResult {
  reply: string;
  modelUsed: string;
  specialistId: QwenSpecialistFunctionId;
  specialistTitle: string;
  modelVariant: Qwen05bVariantId | typeof QWEN_3_06B_MODEL_ID;
  durationMs: number;
  ragSourcesUsed: string[];
  ragExamplesCount: number;
  tokensApprox: number;
  vucCertificate: FormalVucCertificate;
}

const REGISTRY_CACHE: { docs: RagSourceDocument[] } = { docs: [] };

export function setRegisteredRagDocs(docs: RagSourceDocument[]): void {
  REGISTRY_CACHE.docs = docs;
}

export function getRegisteredRagDocs(): RagSourceDocument[] {
  return REGISTRY_CACHE.docs;
}

export function resolveLocalQwenPaths(
  rootDir = process.cwd(),
  preferredVariant?: Qwen05bVariantId
): {
  binDir: string;
  binaryPath: string | null;
  modelPath: string | null;
  modelVariant: Qwen05bVariantId | typeof QWEN_3_06B_MODEL_ID | null;
  qwen06bModelPath: string | null;
  coderModelPath: string | null;
  instructModelPath: string | null;
  ragDatasetPath: string;
  systemPromptPath: string;
} {
  const binDir = path.resolve(rootDir, 'models', 'llama-bin');
  const completionBin = path.join(binDir, 'llama-completion');
  const cliBin = path.join(binDir, 'llama-cli');
  const binaryPath = fs.existsSync(completionBin)
    ? completionBin
    : fs.existsSync(cliBin)
      ? cliBin
      : null;

  const qwen06bCandidate = path.resolve(rootDir, QWEN_3_06B_GGUF_REL_PATH);
  const coderCandidate = path.resolve(rootDir, QWEN_CODER_GGUF_REL_PATH);
  const instructCandidate = path.resolve(rootDir, QWEN_CORE_GGUF_REL_PATH);
  const qwen06bReady = fs.existsSync(qwen06bCandidate) && fs.statSync(qwen06bCandidate).size > 100_000_000;
  const coderReady = fs.existsSync(coderCandidate) && fs.statSync(coderCandidate).size > 100_000_000;
  const instructReady =
    fs.existsSync(instructCandidate) && fs.statSync(instructCandidate).size > 100_000_000;

  const orderedCandidates =
    preferredVariant === 'qwen2.5-coder-0.5b-instruct-q4'
      ? [coderReady ? coderCandidate : null, qwen06bReady ? qwen06bCandidate : null, instructReady ? instructCandidate : null]
      : preferredVariant === 'qwen2.5-0.5b-instruct-q4'
        ? [instructReady ? instructCandidate : null, qwen06bReady ? qwen06bCandidate : null, coderReady ? coderCandidate : null]
        : [qwen06bReady ? qwen06bCandidate : null, coderReady ? coderCandidate : null, instructReady ? instructCandidate : null];
  const modelPath = orderedCandidates.find(Boolean) ?? null;
  const modelVariant =
    modelPath === qwen06bCandidate
      ? QWEN_3_06B_MODEL_ID
      : modelPath === coderCandidate
        ? 'qwen2.5-coder-0.5b-instruct-q4'
        : modelPath === instructCandidate
          ? QWEN_CORE_MODEL_ID
          : null;

  const ragDatasetPath = path.resolve(rootDir, 'models', 'qwen', 'parametrix-finetune-rag.jsonl');
  const systemPromptPath = path.resolve(rootDir, 'models', 'qwen', 'parametrix-system.txt');

  return {
    binDir,
    binaryPath,
    modelPath,
    modelVariant,
    qwen06bModelPath: qwen06bReady ? qwen06bCandidate : null,
    coderModelPath: coderReady ? coderCandidate : null,
    instructModelPath: instructReady ? instructCandidate : null,
    ragDatasetPath,
    systemPromptPath,
  };
}

export function syncQwenProjectRagDataset(
  dynamicDocs: RagSourceDocument[] = REGISTRY_CACHE.docs,
  cadSummary?: CamAgentContextSummary,
  rootDir = process.cwd()
): {
  ragDatasetPath: string;
  systemPromptPath: string;
  examplesCount: number;
  datasetSha256: string;
  vucCertificate: FormalVucCertificate;
} {
  const startedAt = Date.now();
  const { ragDatasetPath, systemPromptPath } = resolveLocalQwenPaths(rootDir);
  fs.mkdirSync(path.dirname(ragDatasetPath), { recursive: true });

  const examples = buildQwenChatMlFinetuneDataset(dynamicDocs, cadSummary);
  const jsonl = serializeQwenFinetuneJsonl(examples);
  fs.writeFileSync(ragDatasetPath, jsonl, 'utf8');
  fs.writeFileSync(systemPromptPath, QWEN_CORE_SYSTEM_PROMPT, 'utf8');

  const datasetSha256 = crypto.createHash('sha256').update(jsonl).digest('hex').toUpperCase();
  const vucCertificate = createFormalVucCertificate({
    domain: 'QWEN_GGUF_RAG_DATASET',
    status: 'PASS',
    inputPayload: {
      modelFamily: 'Qwen GGUF compatible',
      dynamicDocsCount: dynamicDocs.length,
      partName: cadSummary?.partName ?? 'Parametrix',
    },
    outputPayload: {
      ragDatasetPath: path.relative(rootDir, ragDatasetPath),
      examplesCount: examples.length,
      datasetSha256,
    },
    durationMs: Math.max(1, Date.now() - startedAt),
  });

  return {
    ragDatasetPath,
    systemPromptPath,
    examplesCount: examples.length,
    datasetSha256,
    vucCertificate,
  };
}

export function getLocalQwenStatus(rootDir = process.cwd()): LocalQwenRuntimeStatus {
  const { binaryPath, modelPath, modelVariant, qwen06bModelPath, coderModelPath, instructModelPath, ragDatasetPath } =
    resolveLocalQwenPaths(rootDir);
  if (!fs.existsSync(ragDatasetPath)) {
    syncQwenProjectRagDataset(REGISTRY_CACHE.docs, undefined, rootDir);
  }
  const datasetRaw = fs.existsSync(ragDatasetPath) ? fs.readFileSync(ragDatasetPath, 'utf8') : '';
  const ragExamplesCount = datasetRaw ? datasetRaw.trim().split('\n').filter(Boolean).length : 0;
  const ragDatasetSha256 = crypto.createHash('sha256').update(datasetRaw).digest('hex').toUpperCase();
  const modelSizeBytes = modelPath ? fs.statSync(modelPath).size : 0;

  return {
    installed: Boolean(binaryPath && modelPath),
    qwen06bInstalled: Boolean(qwen06bModelPath),
    coderInstalled: Boolean(coderModelPath),
    instructInstalled: Boolean(instructModelPath),
    modelId: modelVariant ?? 'not-installed',
    binaryPath: binaryPath ? path.relative(rootDir, binaryPath) : null,
    modelPath: modelPath ? path.relative(rootDir, modelPath) : null,
    modelSizeBytes,
    ragDatasetPath: path.relative(rootDir, ragDatasetPath),
    ragExamplesCount,
    ragDatasetSha256,
    ready: Boolean(binaryPath && modelPath && ragExamplesCount > 0),
  };
}

export interface LocalQwenDiagnosticsReport {
  hostPlatform: string;
  arch: string;
  nodeVersion: string;
  nodeMajor: number;
  nodeValid: boolean;
  isTermuxEnv: boolean;
  isProotDebian: boolean;
  cpuCores: number;
  totalRamGb: number;
  freeRamGb: number;
  binaries: {
    llamaCompletion: string | null;
    llamaCli: string | null;
    llamaServer: string | null;
    ollamaPath: string | null;
  };
  weights: {
    qwen06bPath: string | null;
    qwen06bBytes: number;
    coderPath: string | null;
    coderBytes: number;
    instructPath: string | null;
    instructBytes: number;
  };
  ragDataset: {
    path: string;
    examplesCount: number;
    sha256: string;
  };
  optimizationPlaybook: {
    threads: number;
    contextWindow: number;
    kvCacheQuant: 'q8_0';
    flashAttn: boolean;
    mlock: boolean;
    recommendedFlags: string[];
    commandPreview: string;
  };
  readiness: 'ready' | 'missing-binary' | 'missing-weights' | 'unsupported-node';
  statusSummary: string;
  setupInstructions: {
    termuxProotDebian: string;
    linuxDocker: string;
    windowsMacOs: string;
  };
  vucCertificate: FormalVucCertificate;
}

export interface LocalQwenDiagnosticsProbes {
  platform?: NodeJS.Platform;
  arch?: string;
  nodeVersion?: string;
  env?: NodeJS.ProcessEnv;
  cpuCount?: number;
  totalMemBytes?: number;
  freeMemBytes?: number;
  existsSync?: (target: string) => boolean;
  statSizeSync?: (target: string) => number;
  readTextSync?: (target: string) => string;
  isProotDebian?: boolean;
  ollamaPath?: string | null;
}

export function inspectLocalQwenDiagnostics(
  rootDir = process.cwd(),
  probes: LocalQwenDiagnosticsProbes = {}
): LocalQwenDiagnosticsReport {
  const startedAt = Date.now();
  const platform = probes.platform ?? os.platform();
  const arch = probes.arch ?? os.arch();
  const nodeVersion = probes.nodeVersion ?? process.version;
  const nodeMajor = Number.parseInt(nodeVersion.replace(/^v/i, '').split('.')[0] || '0', 10);
  const nodeMinor = Number.parseInt(nodeVersion.replace(/^v/i, '').split('.')[1] || '0', 10);
  const nodeValid = nodeMajor > 24 || (nodeMajor === 24 && nodeMinor >= 15);
  const env = probes.env ?? process.env;
  const exists = probes.existsSync ?? fs.existsSync;
  const statSize =
    probes.statSizeSync ??
    ((target: string) => {
      try {
        return fs.statSync(target).size;
      } catch {
        return 0;
      }
    });
  const readText =
    probes.readTextSync ??
    ((target: string) => (exists(target) ? fs.readFileSync(target, 'utf8') : ''));

  const isTermuxEnv = Boolean(
    env.ANDROID_ROOT ||
      (env.PREFIX && env.PREFIX.includes('com.termux')) ||
      nodeVersion.includes('termux')
  );
  const isProotDebian =
    probes.isProotDebian ??
    (platform === 'linux' && exists('/etc/debian_version') && exists('/data/data/com.termux'));

  const cpuCores = Math.max(1, probes.cpuCount ?? os.cpus().length);
  const totalRamGb = Number(((probes.totalMemBytes ?? os.totalmem()) / 1024 ** 3).toFixed(2));
  const freeRamGb = Number(((probes.freeMemBytes ?? os.freemem()) / 1024 ** 3).toFixed(2));

  const binDir = path.resolve(rootDir, 'models', 'llama-bin');
  const completionCandidate = path.join(binDir, 'llama-completion');
  const cliCandidate = path.join(binDir, 'llama-cli');
  const serverCandidate = path.join(binDir, 'llama-server');

  const llamaCompletion = exists(completionCandidate)
    ? path.relative(rootDir, completionCandidate)
    : null;
  const llamaCli = exists(cliCandidate) ? path.relative(rootDir, cliCandidate) : null;
  const llamaServer = exists(serverCandidate) ? path.relative(rootDir, serverCandidate) : null;

  let ollamaPath: string | null = null;
  if (probes.ollamaPath !== undefined) {
    ollamaPath = probes.ollamaPath;
  } else {
    const pathCandidates = ['/usr/local/bin/ollama', '/usr/bin/ollama'];
    ollamaPath = pathCandidates.find((p) => exists(p)) ?? null;
  }

  const qwen06bFull = path.resolve(rootDir, QWEN_3_06B_GGUF_REL_PATH);
  const qwen06bBytes = exists(qwen06bFull) ? statSize(qwen06bFull) : 0;
  const qwen06bPath = qwen06bBytes > 100_000_000 ? QWEN_3_06B_GGUF_REL_PATH : null;
  const coderFull = path.resolve(rootDir, QWEN_CODER_GGUF_REL_PATH);
  const instructFull = path.resolve(rootDir, QWEN_CORE_GGUF_REL_PATH);
  const coderBytes = exists(coderFull) ? statSize(coderFull) : 0;
  const instructBytes = exists(instructFull) ? statSize(instructFull) : 0;
  const coderPath = coderBytes > 100_000_000 ? QWEN_CODER_GGUF_REL_PATH : null;
  const instructPath = instructBytes > 100_000_000 ? QWEN_CORE_GGUF_REL_PATH : null;

  const ragDatasetPath = path.resolve(rootDir, 'models', 'qwen', 'parametrix-finetune-rag.jsonl');
  const datasetRaw = exists(ragDatasetPath) ? readText(ragDatasetPath) : '';
  const examplesCount = datasetRaw ? datasetRaw.trim().split('\n').filter(Boolean).length : 0;
  const datasetSha256 = crypto
    .createHash('sha256')
    .update(datasetRaw)
    .digest('hex')
    .toUpperCase();

  const threads = Math.max(1, Math.min(4, cpuCores));
  const mlock = freeRamGb > 1.8;
  const recommendedFlags = [
    '-c',
    '2048',
    '-t',
    String(threads),
    '-ctk',
    'q8_0',
    '-ctv',
    'q8_0',
    '--flash-attn',
    ...(mlock ? ['--mlock'] : []),
  ];
  const hasLlamaBinary = Boolean(llamaCompletion || llamaCli || llamaServer);
  const activeBin = llamaCompletion || llamaCli || llamaServer || 'models/llama-bin/llama-cli';
  const activeModel = qwen06bPath || coderPath || instructPath || QWEN_3_06B_GGUF_REL_PATH;
  const commandPreview = llamaServer && activeBin === llamaServer
    ? `${activeBin} -m ${activeModel} --host 127.0.0.1 --port 11435 ${recommendedFlags.join(' ')}`
    : hasLlamaBinary
      ? `${activeBin} -m ${activeModel} ${recommendedFlags.join(' ')}`
      : ollamaPath
        ? `OLLAMA_HOST=127.0.0.1:11434 ${ollamaPath} serve`
        : `${activeBin} -m ${activeModel} ${recommendedFlags.join(' ')}`;

  const hasBin = hasLlamaBinary || Boolean(ollamaPath);
  const hasWeights = Boolean(qwen06bPath || coderPath || instructPath);
  const readiness: LocalQwenDiagnosticsReport['readiness'] = !nodeValid
    ? 'unsupported-node'
    : !hasBin
      ? 'missing-binary'
      : !hasWeights
        ? 'missing-weights'
        : 'ready';

  const statusSummary =
    readiness === 'ready'
      ? `Binário llama.cpp e pesos Qwen GGUF disponíveis (${activeModel}) via ${activeBin}, KV cache Q8_0 e ${threads} threads; pronto para execução, não confirma servidor HTTP ativo.`
      : readiness === 'unsupported-node'
        ? `Node ${nodeVersion} abaixo do requisito do projeto (>=24.15.0). Use o runtime suportado dentro do Debian/proot.`
        : readiness === 'missing-binary'
          ? 'Binário llama.cpp CLI/server e Ollama não encontrados no host; use o script de instalação abaixo ou o Harness determinístico.'
          : ollamaPath && !hasLlamaBinary
            ? 'Ollama CLI detectado; pesos GGUF do ParametrIX ausentes. A disponibilidade de um modelo Ollama é verificada separadamente pelo endpoint HTTP.'
            : 'Binário detectado, porém pesos .gguf (>=100 MB) ainda não baixados no diretório models/qwen.';

  const setupInstructions = {
    termuxProotDebian:
      'Dentro do Debian/proot, use Node >=24.15.0; valide com node --version e npm run onboard antes de instalar o GGUF.',
    linuxDocker: 'npm run llm:install-qwen && npm run dev',
    windowsMacOs:
      'ollama pull qwen2.5-coder:0.5b && OLLAMA_HOST=127.0.0.1:11434 ollama serve',
  };

  const vucCertificate = createFormalVucCertificate({
    domain: 'QWEN_HOST_DIAGNOSTICS',
    status: readiness === 'ready' ? 'PASS' : 'FAIL',
    inputPayload: { platform, arch, nodeVersion, cpuCores, freeRamGb, isTermuxEnv, isProotDebian },
    outputPayload: { readiness, activeBin, activeModel, examplesCount },
    durationMs: Math.max(1, Date.now() - startedAt),
  });

  return {
    hostPlatform: `${platform} (${arch})`,
    arch,
    nodeVersion,
    nodeMajor,
    nodeValid,
    isTermuxEnv,
    isProotDebian,
    cpuCores,
    totalRamGb,
    freeRamGb,
    binaries: {
      llamaCompletion,
      llamaCli,
      llamaServer,
      ollamaPath,
    },
    weights: {
      qwen06bPath,
      qwen06bBytes,
      coderPath,
      coderBytes,
      instructPath,
      instructBytes,
    },
    ragDataset: {
      path: path.relative(rootDir, ragDatasetPath),
      examplesCount,
      sha256: datasetSha256,
    },
    optimizationPlaybook: {
      threads,
      contextWindow: 2048,
      kvCacheQuant: 'q8_0',
      flashAttn: true,
      mlock,
      recommendedFlags,
      commandPreview,
    },
    readiness,
    statusSummary,
    setupInstructions,
    vucCertificate,
  };
}

export async function runLocalQwenInference(params: {
  query: string;
  cadSummary?: CamAgentContextSummary;
  dynamicDocs?: RagSourceDocument[];
  maxTokens?: number;
  rootDir?: string;
}): Promise<LocalQwenInferResult> {
  const rootDir = params.rootDir ?? process.cwd();
  const startedAt = Date.now();
  const docs = params.dynamicDocs ?? REGISTRY_CACHE.docs;
  const { specialistProfile, matchedEntries, chatMlPrompt } = retrieveQwenRagContext({
    query: params.query,
    dynamicDocs: docs,
    cadSummary: params.cadSummary,
    topK: 3,
  });

  const { binDir, binaryPath, modelPath, modelVariant } = resolveLocalQwenPaths(
    rootDir,
    specialistProfile.modelVariant
  );

  if (!binaryPath || !modelPath) {
    throw new Error(
      'Binário llama.cpp ou pesos Qwen GGUF não encontrados. Execute npm run llm:install-qwen dentro do Debian/proot.'
    );
  }

  const syncInfo = syncQwenProjectRagDataset(docs, params.cadSummary, rootDir);
  const threads = String(Math.max(1, Math.min(4, os.cpus().length)));
  const maxTokens = String(Math.max(48, Math.min(320, params.maxTokens ?? 180)));
  const freeRamGb = os.freemem() / 1024 ** 3;

  const args = [
    '-m',
    modelPath,
    '-p',
    chatMlPrompt,
    '-n',
    maxTokens,
    '-c',
    '2048',
    '-t',
    threads,
    '-ctk',
    'q8_0',
    '-ctv',
    'q8_0',
    '--flash-attn',
    ...(freeRamGb > 1.8 ? ['--mlock'] : []),
    '--temp',
    '0.2',
    '--top-p',
    '0.9',
    '--no-display-prompt',
    '-no-cnv',
    '-r',
    '<|im_end|>',
  ];

  const { stdout } = await execFileAsync(binaryPath, args, {
    cwd: rootDir,
    timeout: 45_000,
    maxBuffer: 2 * 1024 * 1024,
    env: {
      ...process.env,
      LD_LIBRARY_PATH: `${binDir}${process.env.LD_LIBRARY_PATH ? `:${process.env.LD_LIBRARY_PATH}` : ''}`,
    },
  });

  const cleaned = stdout
    .replace(/<\|im_end\|>/g, '')
    .replace(/<\|endoftext\|>/g, '')
    .replace(/\u001b\[[0-9;]*m/g, '')
    .trim();

  if (!cleaned) {
    throw new Error('Qwen GGUF retornou saída vazia; inferência não pode ser certificada como PASS.');
  }
  const reply = cleaned;

  const durationMs = Math.max(1, Date.now() - startedAt);
  const tokensApprox = Math.max(1, Math.round(reply.split(/\s+/).length * 1.35));
  const vucCertificate = createFormalVucCertificate({
    domain: 'LOCAL_QWEN_GGUF_INFERENCE',
    status: 'PASS',
    inputPayload: {
      query: params.query,
      specialistId: specialistProfile.id,
      modelVariant: modelVariant ?? specialistProfile.modelVariant,
      ragSources: matchedEntries.map((e) => e.id),
      datasetSha256: syncInfo.datasetSha256,
    },
    outputPayload: {
      modelId: modelVariant ?? specialistProfile.modelVariant,
      reply,
      tokensApprox,
    },
    durationMs,
  });

  return {
    reply,
    modelUsed: `${modelVariant ?? specialistProfile.modelVariant} (${specialistProfile.id} · llama.cpp Q8_0)`,
    specialistId: specialistProfile.id,
    specialistTitle: specialistProfile.title,
    modelVariant: modelVariant ?? specialistProfile.modelVariant,
    durationMs,
    ragSourcesUsed: matchedEntries.map((e) => e.title),
    ragExamplesCount: syncInfo.examplesCount,
    tokensApprox,
    vucCertificate,
  };
}
