import { describe, expect, it } from 'vitest';
import {
  PERSONAPLEX_REPO_URL,
  createPersonaPlexSessionState,
  recordPersonaPlexDuplexTurn,
  resolvePersonaPlexComputePlan,
} from '../src/kernel/personaplexEngine';

describe('PersonaPlex Full-Duplex 3-Tier Compute Engine', () => {
  it('routes to gcloud-gpu when Google is logged in and HTTPS endpoint is configured', () => {
    const plan = resolvePersonaPlexComputePlan({
      isGoogleLoggedIn: true,
      gcloudGpuEndpoint: ' https://gpu.parametrix.example/duplex ',
      hasWebGpuAdapter: false,
      localGpuName: null,
      cpuCores: 2,
      freeRamGb: 4,
    });
    expect(plan.tier).toBe('gcloud-gpu');
    expect(plan.parallelWorkers).toBe(4);
    expect(plan.repoUrl).toBe(PERSONAPLEX_REPO_URL);
    expect(plan.supportsFullDuplexAv).toBe(true);
    expect(plan.vucHash).toMatch(/^VUC-/);
  });

  it('routes to local-gpu when WebGPU adapter or real hardware GPU is detected', () => {
    const webGpuOnly = resolvePersonaPlexComputePlan({
      isGoogleLoggedIn: false,
      hasWebGpuAdapter: true,
      localGpuName: '   ',
      cpuCores: 6,
      freeRamGb: 8,
    });
    expect(webGpuOnly.tier).toBe('local-gpu');
    expect(webGpuOnly.tierLabel).toBe('GPU Local WebGPU');
    expect(webGpuOnly.rationale).toContain('WebGPU Hardware Adapter');

    const namedGpu = resolvePersonaPlexComputePlan({
      isGoogleLoggedIn: true,
      gcloudGpuEndpoint: 'http://insecure-not-https',
      hasWebGpuAdapter: false,
      localGpuName: 'NVIDIA RTX 4090 Desktop',
      cpuCores: 16,
      freeRamGb: 32,
    });
    expect(namedGpu.tier).toBe('local-gpu');
    expect(namedGpu.parallelWorkers).toBe(8);
    expect(namedGpu.tierLabel).toContain('NVIDIA RTX 4090');
  });

  it('falls back to browser-wasm-webgpu for software renderers (SwiftShader) and scales workers by RAM', () => {
    const lowRamWasm = resolvePersonaPlexComputePlan({
      isGoogleLoggedIn: false,
      hasWebGpuAdapter: false,
      localGpuName: 'Google SwiftShader Subzero',
      cpuCores: 0,
      freeRamGb: 1.5,
    });
    expect(lowRamWasm.tier).toBe('browser-wasm-webgpu');
    expect(lowRamWasm.parallelWorkers).toBe(2);

    const highRamWasm = resolvePersonaPlexComputePlan({
      isGoogleLoggedIn: false,
      hasWebGpuAdapter: false,
      cpuCores: 8,
      freeRamGb: 6.0,
    });
    expect(highRamWasm.tier).toBe('browser-wasm-webgpu');
    expect(highRamWasm.parallelWorkers).toBe(6);
  });

  it('creates duplex sessions and records bounded VUC telemetry turns', () => {
    const plan = resolvePersonaPlexComputePlan({
      isGoogleLoggedIn: false,
      hasWebGpuAdapter: true,
      cpuCores: 4,
      freeRamGb: 4,
    });
    const sessionDefault = createPersonaPlexSessionState({
      sessionId: 'plex-1',
      activeModule: 'cad',
      computePlan: plan,
    });
    expect(sessionDefault.voiceActive).toBe(false);
    expect(sessionDefault.videoActive).toBe(false);
    expect(sessionDefault.textStreamActive).toBe(true);

    let session = createPersonaPlexSessionState({
      sessionId: 'plex-2',
      activeModule: 'cam',
      computePlan: plan,
      voiceActive: true,
      videoActive: true,
    });
    expect(session.voiceActive).toBe(true);
    expect(session.videoActive).toBe(true);

    for (let i = 0; i < 34; i += 1) {
      session = recordPersonaPlexDuplexTurn(session, {
        moduleDomain: i % 2 === 0 ? 'cam' : 'studio',
        activeObjectTitle: 'IAE UGEE1000BR',
        processMachine: 'cnc-5axis',
        prompt: `turno ${i}`,
        responseSummary: `ok ${i}`,
        latencyMs: 3,
      });
    }
    expect(session.turns).toHaveLength(32);
    expect(session.turns[0]?.fullDuplexLatencyMs).toBe(8);
    expect(session.activeModule).toBe('studio');
    expect(session.lastVucHash).toMatch(/^VUC-/);
  });
});
