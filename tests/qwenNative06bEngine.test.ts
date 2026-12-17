import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  QWEN_06B_NATIVE_MODEL,
  executeNativeQwen06bAssist,
  probeMobileNeuralCapability,
} from '../src/kernel/qwenNative06bEngine';
import {
  listHarnessDynamicProjects,
  type HarnessLiveWorkspaceContext,
} from '../src/kernel/qwenSimpleToolHarness';

const baseContext: HarnessLiveWorkspaceContext = {
  activeProjectId: 'preset-gear-m2-z24',
  activeProjectTitle: 'Engrenagem M2 Z24',
  segment: 'industrial-cnc',
  partName: 'Engrenagem Cilíndrica M2 Z24',
  triangleCount: 1536,
  volumeCm3: 44.2,
  safetyFactor: 2.6,
  maxStressMpa: 52,
  co2TotalKg: 1.4,
  machineType: 'cnc-5axis',
  batchQty: 10,
  marginPct: 28,
  taxRegime: 'presumido',
  parametrixPriceUnitBrl: 380,
  vucHash: 'VUC-TEST-QWEN06B',
};

describe('qwenNative06bEngine kernel', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('exposes optional Qwen3 0.6B GGUF metadata and mobile context limits', () => {
    expect(QWEN_06B_NATIVE_MODEL.id).toBe('qwen3-0.6b-q4');
    expect(QWEN_06B_NATIVE_MODEL.hfRepo).toBe('Qwen/Qwen3-0.6B-GGUF');
    expect(QWEN_06B_NATIVE_MODEL.relPath).toBe('models/qwen/qwen3-0.6b-q4_k_m.gguf');
    expect(QWEN_06B_NATIVE_MODEL.mobileContextCap).toBe(4096);
  });

  it('probes WebGPU, server llama.cpp, and embedded fallback capabilities across mobile/desktop', () => {
    const serverMode = probeMobileNeuralCapability({
      serverGgufInstalled: true,
      hasWebGpu: false,
      cpuCores: 8,
      deviceMemoryGb: 8,
      viewportWidthPx: 390,
    });
    expect(serverMode.recommendedRuntime).toBe('server-llama-cpp');
    expect(serverMode.isMobileViewport).toBe(true);
    expect(serverMode.weightsLoadedInBrowser).toBe(false);

    const httpMode = probeMobileNeuralCapability({
      serverGgufInstalled: false,
      serverHttpEndpointAvailable: true,
      serverHttpModel: 'qwen2.5-coder-0.5b',
      hasWebGpu: false,
    });
    expect(httpMode.recommendedRuntime).toBe('server-http-qwen');
    expect(httpMode.capabilitySummary).toContain('qwen2.5-coder-0.5b');
    expect(httpMode.capabilitySummary).toContain('Inferência só é confirmada');
    const httpWithoutModel = probeMobileNeuralCapability({
      serverGgufInstalled: false,
      serverHttpEndpointAvailable: true,
      serverHttpModel: null,
      hasWebGpu: false,
    });
    expect(httpWithoutModel.capabilitySummary).toContain('modelo anunciado: não informado');

    const webGpuMode = probeMobileNeuralCapability({
      serverGgufInstalled: false,
      hasWebGpu: true,
      cpuCores: 8,
      deviceMemoryGb: 6,
      viewportWidthPx: 412,
    });
    expect(webGpuMode.recommendedRuntime).toBe('embedded-simpletool-rag');
    expect(webGpuMode.capabilitySummary).toContain('WebGPU');

    const embeddedMode = probeMobileNeuralCapability({
      serverGgufInstalled: false,
      hasWebGpu: false,
      cpuCores: 2,
      deviceMemoryGb: 2,
      viewportWidthPx: 1280,
    });
    expect(embeddedMode.recommendedRuntime).toBe('embedded-simpletool-rag');
    expect(embeddedMode.isMobileViewport).toBe(false);
    expect(embeddedMode.capabilitySummary).toContain('sem pesos/backend Qwen ativos');
    expect(embeddedMode.capabilitySummary).toContain('WebGPU detectado: não');

    vi.stubGlobal('navigator', {
      gpu: {},
      hardwareConcurrency: 6,
      deviceMemory: 6,
    });
    vi.stubGlobal('window', { innerWidth: 390 });
    const browserDefault = probeMobileNeuralCapability();
    expect(browserDefault.hasWebGpu).toBe(true);
    expect(browserDefault.cpuCores).toBe(6);
    expect(browserDefault.deviceMemoryGb).toBe(6);
    expect(browserDefault.isMobileViewport).toBe(true);

    vi.stubGlobal('navigator', undefined);
    vi.stubGlobal('window', undefined);
    const headlessDefault = probeMobileNeuralCapability();
    expect(headlessDefault.hasWebGpu).toBe(false);
    expect(headlessDefault.cpuCores).toBe(4);
    expect(headlessDefault.deviceMemoryGb).toBe(4);
    expect(headlessDefault.isMobileViewport).toBe(false);
  });

  it('executes deterministic SimpleTool + Super-RAG grounding with VUC proof', () => {
    const projects = listHarnessDynamicProjects();
    const res = executeNativeQwen06bAssist({
      layer: 'cad',
      prompt: 'desenha uma peça cad no scoobiii/parametrIX',
      projects,
      context: baseContext,
      probeInput: { hasWebGpu: true, deviceMemoryGb: 4, viewportWidthPx: 390 },
    });

    expect(res.modelSpec.id).toBe('qwen3-0.6b-q4');
    expect(res.ragSourcesUsed.length).toBe(3);
    expect(res.approxPromptTokens).toBeGreaterThan(20);
    expect(res.harnessResult.activeProject.id).toBe('preset-gear-m2-z24');
    expect(res.groundingSummary).toContain('não executou inferência neural Qwen');
    expect(res.executionMode).toBe('deterministic-harness');
    expect(res.llmInferenceExecuted).toBe(false);
    expect(res.vucHash).toMatch(/^VUC-[0-9A-F]{64}$/);
  });
});
