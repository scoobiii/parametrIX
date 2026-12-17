import { afterEach, describe, expect, it, vi } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  inspectLocalQwenDiagnostics,
  probeLocalQwenHttpEndpoint,
  runOpenAiCompatibleQwenInference,
  resolveLocalQwenPaths,
} from '../src/server/localQwenRunner';

const makeModel = (root: string, relativePath: string) => {
  const target = path.join(root, relativePath);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.closeSync(fs.openSync(target, 'w'));
  fs.truncateSync(target, 100_000_001);
  return target;
};

describe('OpenAI-compatible Qwen HTTP inference', () => {
  it('discovers and executes the actual Qwen model returned by llama-server', async () => {
    const fetcher = vi.fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ data: [{ id: 'qwen2.5-coder:0.5b' }] }),
      } as Response)
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          model: 'qwen2.5-coder:0.5b',
          choices: [{ message: { content: 'Resposta Qwen validada.' } }],
        }),
      } as Response);
    const result = await runOpenAiCompatibleQwenInference({
      endpoint: 'http://127.0.0.1:11435/v1',
      systemPrompt: 'Você é o Harness.',
      userPrompt: 'Responda.',
      modelCandidates: ['qwen3-0.6b-q4'],
      fetcher,
    });
    expect(result).toMatchObject({
      reply: 'Resposta Qwen validada.',
      modelUsed: 'qwen2.5-coder:0.5b',
      endpoint: 'http://127.0.0.1:11435/v1',
    });
    expect(fetcher).toHaveBeenNthCalledWith(
      2,
      'http://127.0.0.1:11435/v1/chat/completions',
      expect.objectContaining({ method: 'POST' }),
    );
    expect(String(fetcher.mock.calls[1][1]?.body)).toContain('qwen2.5-coder:0.5b');
  });

  it('rejects a response whose actual model is not Qwen', async () => {
    const fetcher = vi.fn(async (input: RequestInfo | URL) => {
      if (String(input).endsWith('/models')) {
        return { ok: true, json: async () => ({ data: [{ id: 'llama3.1:8b' }] }) } as Response;
      }
      return {
        ok: true,
        json: async () => ({ model: 'llama3.1:8b', choices: [{ message: { content: 'wrong model' } }] }),
      } as Response;
    });
    await expect(runOpenAiCompatibleQwenInference({
      endpoint: 'http://127.0.0.1:11435/v1',
      systemPrompt: 'Harness',
      userPrompt: 'Test',
      modelCandidates: ['qwen2.5-coder:0.5b'],
      fetcher,
    })).rejects.toThrow('modelo não-Qwen');
  });
});

describe('localQwenRunner HTTP endpoint discovery', () => {
  it('discovers the model served by llama-server on the default 11435 port', async () => {
    const fetcher = vi.fn(async () => ({
      ok: true,
      json: async () => ({ data: [{ id: 'qwen2.5-coder-0.5b' }] }),
    }) as Response);
    const status = await probeLocalQwenHttpEndpoint({
      fetcher,
      endpointCandidates: ['http://127.0.0.1:11435/v1'],
    });
    expect(status).toMatchObject({
      available: true,
      url: 'http://127.0.0.1:11435/v1',
      models: ['qwen2.5-coder-0.5b'],
    });
    expect(fetcher).toHaveBeenCalledWith(
      'http://127.0.0.1:11435/v1/models',
      expect.objectContaining({ method: 'GET' }),
    );
  });

  it('discovers Ollama models through api/tags when OpenAI models is unavailable', async () => {
    const fetcher = vi.fn(async (input: RequestInfo | URL) => {
      if (String(input).endsWith('/models')) return { ok: false, json: async () => ({}) } as Response;
      return { ok: true, json: async () => ({ models: [{ name: 'qwen2.5-coder:0.5b' }] }) } as Response;
    });
    const status = await probeLocalQwenHttpEndpoint({
      fetcher,
      endpointCandidates: ['http://127.0.0.1:11434/v1'],
    });
    expect(status.available).toBe(true);
    expect(status.models).toEqual(['qwen2.5-coder:0.5b']);
  });

  it('does not label a reachable non-Qwen model as a Qwen endpoint', async () => {
    const status = await probeLocalQwenHttpEndpoint({
      fetcher: vi.fn(async () => ({
        ok: true,
        json: async () => ({ data: [{ id: 'llama3.1:8b' }] }),
      }) as Response),
      endpointCandidates: ['http://127.0.0.1:11435/v1'],
    });
    expect(status.available).toBe(false);
    expect(status.models).toEqual([]);
  });

  it('does not probe non-local endpoints from server-side diagnostics', async () => {
    const fetcher = vi.fn(async () => ({ ok: true, json: async () => ({ data: [{ id: 'remote-model' }] }) }) as Response);
    const status = await probeLocalQwenHttpEndpoint({
      fetcher,
      endpointCandidates: ['https://example.com/v1'],
    });
    expect(status.available).toBe(false);
    expect(fetcher).not.toHaveBeenCalled();
  });

  it('keeps an unreachable endpoint unavailable instead of inventing a model', async () => {
    const status = await probeLocalQwenHttpEndpoint({
      fetcher: vi.fn(async () => { throw new Error('connection refused'); }),
      endpointCandidates: ['http://127.0.0.1:11435/v1'],
    });
    expect(status.available).toBe(false);
    expect(status.models).toEqual([]);
    expect(status.error).toContain('connection refused');
  });
});

describe('localQwenRunner model selection and diagnostics', () => {
  let root = '';
  afterEach(() => {
    if (root) fs.rmSync(root, { recursive: true, force: true });
    root = '';
  });

  const setup = () => {
    root = fs.mkdtempSync(path.join(os.tmpdir(), 'parametrix-qwen-contract-'));
    const binDir = path.join(root, 'models', 'llama-bin');
    fs.mkdirSync(binDir, { recursive: true });
    fs.writeFileSync(path.join(binDir, 'llama-cli'), '');
    const qwen3 = makeModel(root, 'models/qwen/qwen3-0.6b-q4_k_m.gguf');
    const coder = makeModel(root, 'models/qwen/qwen2.5-coder-0.5b-instruct-q4_k_m.gguf');
    const instruct = makeModel(root, 'models/qwen/qwen2.5-0.5b-instruct-q4_k_m.gguf');
    return { qwen3, coder, instruct };
  };

  it('uses the requested specialist model when its GGUF is installed', () => {
    const files = setup();
    expect(resolveLocalQwenPaths(root, 'qwen2.5-coder-0.5b-instruct-q4')).toMatchObject({
      modelPath: files.coder,
      modelVariant: 'qwen2.5-coder-0.5b-instruct-q4',
    });
    expect(resolveLocalQwenPaths(root, 'qwen2.5-0.5b-instruct-q4')).toMatchObject({
      modelPath: files.instruct,
      modelVariant: 'qwen2.5-0.5b-instruct-q4',
    });
  });

  it('uses Qwen3 0.6B as the default GGUF and reports the actual selected model', () => {
    const files = setup();
    expect(resolveLocalQwenPaths(root)).toMatchObject({
      modelPath: files.qwen3,
      modelVariant: 'qwen3-0.6b-q4',
    });
  });

  it('recognizes llama-server as an available local runtime and prints its serve command', () => {
    setup();
    fs.rmSync(path.join(root, 'models', 'llama-bin', 'llama-cli'));
    fs.writeFileSync(path.join(root, 'models', 'llama-bin', 'llama-server'), '');
    const report = inspectLocalQwenDiagnostics(root, {
      platform: 'linux',
      arch: 'arm64',
      nodeVersion: 'v24.22.3',
      env: {},
      cpuCount: 4,
      totalMemBytes: 4 * 1024 ** 3,
      freeMemBytes: 2 * 1024 ** 3,
      isProotDebian: true,
      ollamaPath: null,
    });
    expect(report.readiness).toBe('ready');
    expect(report.binaries.llamaServer).toBe('models/llama-bin/llama-server');
    expect(report.optimizationPlaybook.commandPreview).toContain('--host 127.0.0.1 --port 11435');
  });

  it('diagnostics recognize Qwen3 0.6B weights and enforce the package Node engine', () => {
    setup();
    const report = inspectLocalQwenDiagnostics(root, {
      platform: 'linux',
      arch: 'arm64',
      nodeVersion: 'v24.22.3',
      env: {},
      cpuCount: 4,
      totalMemBytes: 4 * 1024 ** 3,
      freeMemBytes: 2 * 1024 ** 3,
      isProotDebian: true,
      ollamaPath: null,
    });
    expect(report.readiness).toBe('ready');
    expect(report.nodeValid).toBe(true);
    expect(report.weights.qwen06bPath).toBe('models/qwen/qwen3-0.6b-q4_k_m.gguf');
    expect(report.statusSummary).toContain('Qwen GGUF');

    const oldNode = inspectLocalQwenDiagnostics(root, {
      platform: 'linux',
      arch: 'arm64',
      nodeVersion: 'v24.12.0',
      env: {},
      cpuCount: 4,
      totalMemBytes: 4 * 1024 ** 3,
      freeMemBytes: 2 * 1024 ** 3,
      isProotDebian: true,
      ollamaPath: null,
    });
    expect(oldNode.readiness).toBe('unsupported-node');
  });
});
