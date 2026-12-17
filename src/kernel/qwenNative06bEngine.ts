import {
  executeQwenSimpleToolHarness,
  type HarnessLayer,
  type HarnessLiveWorkspaceContext,
  type HarnessProjectDescriptor,
  type HarnessRunResult,
} from './qwenSimpleToolHarness';
import { retrieveQwenRagContext } from './qwenProjectRagFinetune';
import { computeDeterministicVucHash } from './vucHash';
import type { CamAgentContextSummary } from './camAgentSystemInstruction';
import type { RagSourceDocument } from '../types/cad';

export interface Qwen06bNativeModelSpec {
  id: 'qwen3-0.6b-q4';
  displayName: string;
  hfRepo: string;
  ggufFile: string;
  relPath: string;
  approxSizeMb: number;
  contextLength: number;
  mobileContextCap: number;
  quantization: 'Q4_K_M';
}

export const QWEN_06B_NATIVE_MODEL: Qwen06bNativeModelSpec = {
  id: 'qwen3-0.6b-q4',
  displayName: 'Qwen3 0.6B GGUF (inferência local opcional)',
  hfRepo: 'Qwen/Qwen3-0.6B-GGUF',
  ggufFile: 'qwen3-0.6b-q4_k_m.gguf',
  relPath: 'models/qwen/qwen3-0.6b-q4_k_m.gguf',
  approxSizeMb: 397,
  contextLength: 32768,
  mobileContextCap: 4096,
  quantization: 'Q4_K_M',
};

export interface MobileNeuralProbeInput {
  hasWebGpu?: boolean;
  cpuCores?: number;
  deviceMemoryGb?: number;
  viewportWidthPx?: number;
  serverGgufInstalled?: boolean;
  serverHttpEndpointAvailable?: boolean;
  serverHttpModel?: string | null;
}

export interface MobileNeuralCapabilityReport {
  modelId: 'qwen3-0.6b-q4';
  hasWebGpu: boolean;
  cpuCores: number;
  deviceMemoryGb: number;
  isMobileViewport: boolean;
  serverGgufInstalled: boolean;
  serverHttpEndpointAvailable: boolean;
  recommendedRuntime: 'server-llama-cpp' | 'server-http-qwen' | 'embedded-simpletool-rag';
  weightsLoadedInBrowser: boolean;
  capabilitySummary: string;
}

export function probeMobileNeuralCapability(
  input: MobileNeuralProbeInput = {}
): MobileNeuralCapabilityReport {
  const nav =
    typeof navigator !== 'undefined'
      ? (navigator as {
          gpu?: unknown;
          hardwareConcurrency?: number;
          deviceMemory?: number;
        })
      : undefined;
  const winWidth = typeof window !== 'undefined' ? window.innerWidth : 1024;

  const hasWebGpu = input.hasWebGpu ?? Boolean(nav?.gpu);
  const cpuCores = Math.max(1, input.cpuCores ?? nav?.hardwareConcurrency ?? 4);
  const deviceMemoryGb = Math.max(1, input.deviceMemoryGb ?? nav?.deviceMemory ?? 4);
  const isMobileViewport = (input.viewportWidthPx ?? winWidth) < 1024;
  const serverGgufInstalled = Boolean(input.serverGgufInstalled);
  const serverHttpEndpointAvailable = Boolean(input.serverHttpEndpointAvailable);

  const recommendedRuntime: MobileNeuralCapabilityReport['recommendedRuntime'] = serverGgufInstalled
    ? 'server-llama-cpp'
    : serverHttpEndpointAvailable
      ? 'server-http-qwen'
      : 'embedded-simpletool-rag';

  const capabilitySummary =
    recommendedRuntime === 'server-llama-cpp'
      ? `Qwen GGUF e llama.cpp CLI detectados no host (${cpuCores}c · RAM ${deviceMemoryGb}GB).`
      : recommendedRuntime === 'server-http-qwen'
        ? `Endpoint Qwen HTTP ativo; modelo anunciado: ${input.serverHttpModel || 'não informado'}. Inferência só é confirmada após resposta válida do modelo.`
        : `Harness determinístico SimpleTool + Super-RAG (${cpuCores}c · ${deviceMemoryGb}GB); sem pesos/backend Qwen ativos. WebGPU detectado: ${hasWebGpu ? 'sim, mas sem backend de inferência WebGPU' : 'não'}.`;

  return {
    modelId: QWEN_06B_NATIVE_MODEL.id,
    hasWebGpu,
    cpuCores,
    deviceMemoryGb,
    isMobileViewport,
    serverGgufInstalled,
    serverHttpEndpointAvailable,
    recommendedRuntime,
    weightsLoadedInBrowser: false,
    capabilitySummary,
  };
}

export interface NativeQwen06bAssistResult {
  modelSpec: Qwen06bNativeModelSpec;
  capability: MobileNeuralCapabilityReport;
  specialistId: string;
  specialistTitle: string;
  ragSourcesUsed: string[];
  approxPromptTokens: number;
  harnessResult: HarnessRunResult;
  groundingSummary: string;
  executionMode: 'deterministic-harness';
  llmInferenceExecuted: false;
  vucHash: string;
}

export function executeNativeQwen06bAssist(params: {
  layer: HarnessLayer;
  prompt: string;
  projects: HarnessProjectDescriptor[];
  context: HarnessLiveWorkspaceContext;
  dynamicDocs?: RagSourceDocument[];
  cadSummary?: CamAgentContextSummary;
  probeInput?: MobileNeuralProbeInput;
}): NativeQwen06bAssistResult {
  const capability = probeMobileNeuralCapability(params.probeInput);
  const ragCtx = retrieveQwenRagContext({
    query: params.prompt,
    dynamicDocs: params.dynamicDocs,
    cadSummary: params.cadSummary,
    topK: 3,
  });

  const harnessResult = executeQwenSimpleToolHarness({
    layer: params.layer,
    prompt: params.prompt,
    engineId: 'local-llm',
    projects: params.projects,
    context: params.context,
  });

  const ragSourcesUsed = ragCtx.matchedEntries.map((entry) => entry.title);
  const groundingSummary = `[Harness ParametrIX · ${ragCtx.specialistProfile.title}] RAG local: ${ragSourcesUsed.join(' · ')} (${ragCtx.approxPromptTokens} tok · ${capability.recommendedRuntime}); esta chamada não executou inferência neural Qwen.`;
  const vucHash = computeDeterministicVucHash('QWEN_06B_NATIVE_ASSIST', {
    modelId: QWEN_06B_NATIVE_MODEL.id,
    layer: params.layer,
    prompt: params.prompt,
    specialistId: ragCtx.specialistProfile.id,
    harnessVuc: harnessResult.vucHash,
  });

  return {
    modelSpec: QWEN_06B_NATIVE_MODEL,
    capability,
    specialistId: ragCtx.specialistProfile.id,
    specialistTitle: ragCtx.specialistProfile.title,
    ragSourcesUsed,
    approxPromptTokens: ragCtx.approxPromptTokens,
    harnessResult,
    groundingSummary,
    executionMode: 'deterministic-harness',
    llmInferenceExecuted: false,
    vucHash,
  };
}
