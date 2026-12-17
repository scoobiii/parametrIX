import { afterEach, describe, expect, it } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  inspectLocalQwenDiagnostics,
  resolveLocalQwenPaths,
} from '../src/server/localQwenRunner';

const makeModel = (root: string, relativePath: string) => {
  const target = path.join(root, relativePath);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.closeSync(fs.openSync(target, 'w'));
  fs.truncateSync(target, 100_000_001);
  return target;
};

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
