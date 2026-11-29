import { computeDeterministicVucHash } from './vucHash';

export type PersonaPlexComputeTier = 'gcloud-gpu' | 'local-gpu' | 'browser-wasm-webgpu';
export type PersonaPlexModuleDomain = 'cad' | 'cae' | 'cam' | 'studio';

export interface PersonaPlexComputeProbeInput {
  isGoogleLoggedIn: boolean;
  gcloudGpuEndpoint?: string | null;
  hasWebGpuAdapter: boolean;
  localGpuName?: string | null;
  cpuCores: number;
  freeRamGb: number;
}

export interface PersonaPlexComputePlan {
  tier: PersonaPlexComputeTier;
  tierLabel: string;
  transportProtocol: string;
  parallelWorkers: number;
  repoUrl: string;
  rationale: string;
  supportsFullDuplexAv: boolean;
  vucHash: string;
}

export interface PersonaPlexTurnTelemetry {
  id: string;
  moduleDomain: PersonaPlexModuleDomain;
  activeObjectTitle: string;
  processMachine: string;
  computeTier: PersonaPlexComputeTier;
  voiceActive: boolean;
  videoActive: boolean;
  textStreamActive: boolean;
  prompt: string;
  responseSummary: string;
  fullDuplexLatencyMs: number;
  vucHash: string;
  timestampIso: string;
}

export interface PersonaPlexSessionState {
  sessionId: string;
  activeModule: PersonaPlexModuleDomain;
  computePlan: PersonaPlexComputePlan;
  voiceActive: boolean;
  videoActive: boolean;
  textStreamActive: boolean;
  turns: PersonaPlexTurnTelemetry[];
  lastVucHash: string;
}

export const PERSONAPLEX_REPO_URL = 'https://github.com/scoobiii/personaplex';

/**
 * Deterministic 3-tier hardware router for PersonaPlex Full-Duplex (Voice + Video + Text):
 * 1) GCloud GPU via active logged-in Google account when Cloud GPU endpoint is configured;
 * 2) Local Desktop/Mobile GPU (WebGPU / Vulkan / DRI) when available;
 * 3) Browser WASM + WebGL/WebGPU parallel worker fallback when no hardware GPU is present.
 */
export function resolvePersonaPlexComputePlan(
  input: PersonaPlexComputeProbeInput
): PersonaPlexComputePlan {
  const safeCores = Math.max(1, Math.min(32, Math.floor(input.cpuCores || 2)));
  const cleanGpuName = (input.localGpuName ?? '').trim();
  const cleanEndpoint = (input.gcloudGpuEndpoint ?? '').trim();
  const hasRealGpuName =
    cleanGpuName.length > 0 &&
    !/swiftshader|llvmpipe|software|cpu fallback|unknown/i.test(cleanGpuName);

  let tier: PersonaPlexComputeTier;
  let tierLabel: string;
  let transportProtocol: string;
  let parallelWorkers: number;
  let rationale: string;

  if (input.isGoogleLoggedIn && cleanEndpoint.startsWith('https://')) {
    tier = 'gcloud-gpu';
    tierLabel = 'Google Cloud GPU (Conta Logada)';
    transportProtocol = 'WebRTC + Cloud GPU WSS';
    parallelWorkers = Math.max(4, safeCores);
    rationale = `Conta Google autenticada conectada ao endpoint GPU Cloud (${cleanEndpoint}).`;
  } else if (input.hasWebGpuAdapter || hasRealGpuName) {
    tier = 'local-gpu';
    tierLabel = cleanGpuName ? `GPU Local (${cleanGpuName.slice(0, 32)})` : 'GPU Local WebGPU';
    transportProtocol = 'WebGPU Compute + Local Duplex Audio/Video';
    parallelWorkers = Math.max(2, Math.min(8, safeCores));
    rationale = `Sem GPU GCloud ativa; roteado para GPU local (${cleanGpuName || 'WebGPU Hardware Adapter'}).`;
  } else {
    tier = 'browser-wasm-webgpu';
    tierLabel = 'WASM Paralelo + Navegador';
    transportProtocol = 'SharedArrayBuffer / WebWorker SIMD';
    parallelWorkers = input.freeRamGb <= 2.5 ? 2 : Math.max(2, Math.min(6, safeCores));
    rationale = `Sem GPU dedicada detectada; paralelismo WASM em ${parallelWorkers} workers no navegador.`;
  }

  const vucHash = computeDeterministicVucHash('PERSONAPLEX_COMPUTE_PLAN', {
    tier,
    parallelWorkers,
    isGoogleLoggedIn: input.isGoogleLoggedIn,
    hasWebGpuAdapter: input.hasWebGpuAdapter,
    hasRealGpuName,
  });

  return {
    tier,
    tierLabel,
    transportProtocol,
    parallelWorkers,
    repoUrl: PERSONAPLEX_REPO_URL,
    rationale,
    supportsFullDuplexAv: true,
    vucHash,
  };
}

export function createPersonaPlexSessionState(params: {
  sessionId: string;
  activeModule: PersonaPlexModuleDomain;
  computePlan: PersonaPlexComputePlan;
  voiceActive?: boolean;
  videoActive?: boolean;
}): PersonaPlexSessionState {
  const voiceActive = Boolean(params.voiceActive);
  const videoActive = Boolean(params.videoActive);
  return {
    sessionId: params.sessionId,
    activeModule: params.activeModule,
    computePlan: params.computePlan,
    voiceActive,
    videoActive,
    textStreamActive: true,
    turns: [],
    lastVucHash: params.computePlan.vucHash,
  };
}

export function recordPersonaPlexDuplexTurn(
  session: PersonaPlexSessionState,
  input: {
    moduleDomain: PersonaPlexModuleDomain;
    activeObjectTitle: string;
    processMachine: string;
    prompt: string;
    responseSummary: string;
    latencyMs: number;
  }
): PersonaPlexSessionState {
  const cleanLatency = Math.max(8, Math.round(input.latencyMs));
  const vucHash = computeDeterministicVucHash('PERSONAPLEX_DUPLEX_TURN', {
    sessionId: session.sessionId,
    moduleDomain: input.moduleDomain,
    computeTier: session.computePlan.tier,
    voiceActive: session.voiceActive,
    videoActive: session.videoActive,
    prompt: input.prompt,
    responseSummary: input.responseSummary,
  });

  const turn: PersonaPlexTurnTelemetry = {
    id: `plex-${session.turns.length + 1}-${vucHash.slice(4, 10)}`,
    moduleDomain: input.moduleDomain,
    activeObjectTitle: input.activeObjectTitle,
    processMachine: input.processMachine,
    computeTier: session.computePlan.tier,
    voiceActive: session.voiceActive,
    videoActive: session.videoActive,
    textStreamActive: true,
    prompt: input.prompt,
    responseSummary: input.responseSummary,
    fullDuplexLatencyMs: cleanLatency,
    vucHash,
    timestampIso: new Date().toISOString(),
  };

  return {
    ...session,
    activeModule: input.moduleDomain,
    turns: [turn, ...session.turns].slice(0, 32),
    lastVucHash: vucHash,
  };
}
