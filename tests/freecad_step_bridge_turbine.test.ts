import { EventEmitter } from 'node:events';
import type { ChildProcess } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { PassThrough } from 'node:stream';
import { describe, expect, it } from 'vitest';
import { FreeCADEngine } from '../src/backends/freecad-engine';
import {
  convertStepBufferToThreeJS,
  convertStepToThreeJS,
} from '../src/bridge/step-to-three';
import type { GeometryEngine, GeometryRequest } from '../src/core/geometry-engine';
import {
  UGEE1000BR_TURBINE_MODULES,
  buildTurbinePrevaylerStatus,
  buildTurbineUGEE1000BR,
  commitState,
  getDefaultTurbineJournalPath,
  getState,
} from '../src/orchestrator/turbine';

function makeMockProcess(behavior: {
  exitCode?: number | null;
  stderrText?: string;
  emitError?: Error;
  onSpawn?: () => Promise<void>;
}): ChildProcess {
  const proc = new EventEmitter() as ChildProcess;
  const stderrStream = new PassThrough();
  proc.stderr = stderrStream;
  queueMicrotask(async () => {
    if (behavior.emitError) {
      proc.emit('error', behavior.emitError);
      return;
    }
    if (behavior.onSpawn) {
      await behavior.onSpawn();
    }
    if (behavior.stderrText) {
      stderrStream.emit('data', Buffer.from(behavior.stderrText));
    }
    proc.emit('close', behavior.exitCode ?? 0);
  });
  return proc;
}

describe('FreeCADEngine + GeometryEngine contract', () => {
  it('generates and validates STEP + metadata SHA-256 and handles all failure modes cleanly', async () => {
    const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'px-fc-test-'));
    const stepFile = path.join(tmpDir, 'part.step');
    const metaFile = path.join(tmpDir, 'part.meta.json');
    const stepContent = Buffer.from('ISO-10303-21;\nHEADER;\nENDSEC;\n');
    const stepSha = crypto.createHash('sha256').update(stepContent).digest('hex');

    const engine = new FreeCADEngine({
      cwd: tmpDir,
      outDir: tmpDir,
      spawnFn: () =>
        makeMockProcess({
          exitCode: 0,
          onSpawn: async () => {
            await fs.writeFile(stepFile, stepContent);
            await fs.writeFile(
              metaFile,
              JSON.stringify({
                volume: 12450.5,
                bbox: { x: 52, y: 52, z: 12 },
                sha256: stepSha,
              })
            );
          },
        }),
    });

    const gen = await engine.generatePart({
      type: 'gear',
      params: { module_mm: 2, teeth: 24, bore_mm: 12, thickness_mm: 12 },
    });
    expect(gen.success).toBe(true);
    expect(gen.stepPath).toBe(stepFile);
    expect(gen.meta.volume).toBe(12450.5);

    expect(await engine.validateStep(stepFile, { thickness: 12, minVolume: 1000 })).toBe(true);
    expect(await engine.validateStep(stepFile, { thickness_mm: 15 })).toBe(false);
    expect(await engine.validateStep(stepFile, { minVolume: 99999 })).toBe(false);
    expect(await engine.validateStep(stepFile, {})).toBe(true);

    // SHA mismatch
    await fs.writeFile(
      metaFile,
      JSON.stringify({ volume: 12450.5, bbox: { x: 52, y: 52, z: 12 }, sha256: '0000' })
    );
    expect(await engine.validateStep(stepFile, { thickness: 12 })).toBe(false);

    // Zero volume failure
    await fs.writeFile(
      metaFile,
      JSON.stringify({ volume: 0, bbox: { x: 52, y: 52, z: 12 }, sha256: stepSha })
    );
    expect(await engine.validateStep(stepFile, { thickness: 12 })).toBe(false);

    // Spawn ENOENT error (freecadcmd not installed)
    const missingBinEngine = new FreeCADEngine({
      pythonCmd: 'freecadcmd-nonexistent-bin',
      outDir: tmpDir,
    });
    await expect(missingBinEngine.generatePart({ type: 'gear', params: {} })).rejects.toThrow(
      /Instale o FreeCAD/
    );

    // Non-zero exit code with and without stderr
    const failWithStderr = new FreeCADEngine({
      outDir: tmpDir,
      spawnFn: () => makeMockProcess({ exitCode: 2, stderrText: 'syntax error in generate.py' }),
    });
    await expect(failWithStderr.generatePart({ type: 'gear', params: {} })).rejects.toThrow(
      /syntax error in generate\.py/
    );

    const failWithoutStderr = new FreeCADEngine({
      outDir: tmpDir,
      spawnFn: () => makeMockProcess({ exitCode: 1 }),
    });
    await expect(failWithoutStderr.generatePart({ type: 'gear', params: {} })).rejects.toThrow(
      /sem detalhe/
    );

    // Missing meta.json read error
    const noMetaDir = await fs.mkdtemp(path.join(os.tmpdir(), 'px-fc-nometa-'));
    const missingMetaEngine = new FreeCADEngine({
      outDir: noMetaDir,
      spawnFn: () => makeMockProcess({ exitCode: 0 }),
    });
    await expect(missingMetaEngine.generatePart({ type: 'gear', params: {} })).rejects.toThrow(
      /Falha ao ler os metadados/
    );

    // Default constructor + QT_QPA_PLATFORM defined vs undefined
    const origQt = process.env.QT_QPA_PLATFORM;
    delete process.env.QT_QPA_PLATFORM;
    const defaultEngine = new FreeCADEngine();
    expect(defaultEngine).toBeInstanceOf(FreeCADEngine);
    process.env.QT_QPA_PLATFORM = 'eglfs';
    await expect(
      new FreeCADEngine({
        outDir: tmpDir,
        spawnFn: () => makeMockProcess({ exitCode: 1, stderrText: 'err' }),
      }).generatePart({ type: 'gear', params: {} })
    ).rejects.toThrow(/err/);
    if (origQt === undefined) {
      delete process.env.QT_QPA_PLATFORM;
    } else {
      process.env.QT_QPA_PLATFORM = origQt;
    }

    await fs.rm(tmpDir, { recursive: true, force: true });
    await fs.rm(noMetaDir, { recursive: true, force: true });
  });
});

describe('STEP -> Three.js bridge via occt-import-js', () => {
  it('tessellates real Engrenagem M2 Z24 FreeCAD STEP file into positions/indices/normals', async () => {
    const realStepPath = path.resolve(
      process.cwd(),
      'deliverables',
      'engrenagem_m2_z24',
      'engrenagem_m2_z24.step'
    );
    const meshes = await convertStepToThreeJS(realStepPath);
    expect(meshes.length).toBeGreaterThanOrEqual(1);
    expect(meshes[0].positions.length).toBeGreaterThan(300);
    expect(meshes[0].indices.length).toBeGreaterThan(100);
    expect(meshes[0].normals.length).toBe(meshes[0].positions.length);

    // Fallback defaults when optional mesh fields are omitted by loader
    const sparseMeshes = await convertStepBufferToThreeJS(new Uint8Array([1, 2, 3]), async () => ({
      ReadStepFile: () => ({
        success: true,
        meshes: [{}],
      }),
    }));
    expect(sparseMeshes).toEqual([
      { name: 'step_solid_1', positions: [], indices: [], normals: [] },
    ]);

    // Invalid STEP buffer throws deterministic error
    await expect(
      convertStepBufferToThreeJS(new Uint8Array(Buffer.from('NOT_A_STEP_FILE')))
    ).rejects.toThrow(/Falha ao converter STEP/);
  }, 30000);
});

describe('Prevayler UGEE1000BR turbine orchestrator', () => {
  it('commits each module in JSONL journal and resumes from exact failed stage without skipping work', async () => {
    const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'px-turb-'));
    const journalPath = path.join(tmpDir, 'turbine.jsonl');

    expect(getDefaultTurbineJournalPath()).toContain('.parametrix_turbine.jsonl');
    expect(getState(journalPath)).toEqual({ completed: [], results: {} });

    // Empty & malformed lines handling
    await fs.writeFile(journalPath, '\n   \n');
    expect(getState(journalPath)).toEqual({ completed: [], results: {} });

    commitState(journalPath, { completed: ['pre_stage'], results: {} });
    await fs.writeFile(journalPath, '{"incomplete":true}\n');
    expect(getState(journalPath)).toEqual({ completed: [], results: {} });

    // Simulate crash at module 3 using a clean empty journal
    await fs.rm(journalPath, { force: true });
    let shouldFailThird = true;
    let calls = 0;

    const fakeEngine: GeometryEngine = {
      async generatePart(req: GeometryRequest) {
        calls += 1;
        if (shouldFailThird && req.type === 'turbine_axial') {
          throw new Error('Simulação queda Android OOM');
        }
        return {
          success: true,
          stepPath: `/tmp/${req.type}.step`,
          metaPath: `/tmp/${req.type}.meta.json`,
          meta: {
            volume: 1000 + calls,
            bbox: { x: 100, y: 100, z: Number(req.params.thickness_mm) },
            sha256: `sha-${req.type}`,
          },
        };
      },
      async validateStep() {
        return true;
      },
    };

    const run1 = await buildTurbineUGEE1000BR({
      journalPath,
      engine: fakeEngine,
    });
    expect(run1.ok).toBe(false);
    expect(run1.failedModuleId).toBe('stage_3_axial');
    expect(run1.completed).toEqual(['stage_1_bellmouth', 'stage_2_impeller']);
    expect(run1.error).toContain('Android OOM');

    // Resume from stage_3_axial -> should NOT regenerate stage_1 or stage_2
    shouldFailThird = false;
    calls = 0;
    const run2 = await buildTurbineUGEE1000BR({
      journalPath,
      engine: fakeEngine,
    });
    expect(run2.ok).toBe(true);
    expect(run2.completed).toHaveLength(UGEE1000BR_TURBINE_MODULES.length);
    expect(calls).toBe(UGEE1000BR_TURBINE_MODULES.length - 2);

    // Re-running after 100% completion performs 0 generations
    calls = 0;
    const run3 = await buildTurbineUGEE1000BR({
      journalPath,
      engine: fakeEngine,
    });
    expect(run3.ok).toBe(true);
    expect(calls).toBe(0);

    // VUC validation rejection & non-Error throw branches
    const vucRejectEngine: GeometryEngine = {
      async generatePart() {
        return {
          success: true,
          stepPath: '/tmp/bad.step',
          metaPath: '/tmp/bad.meta.json',
          meta: { volume: 0, bbox: { x: 1, y: 1, z: 1 }, sha256: 'bad' },
        };
      },
      async validateStep() {
        return false;
      },
    };
    const rejectRun = await buildTurbineUGEE1000BR({
      journalPath: path.join(tmpDir, 'reject.jsonl'),
      engine: vucRejectEngine,
      modules: [UGEE1000BR_TURBINE_MODULES[0]],
    });
    expect(rejectRun.ok).toBe(false);
    expect(rejectRun.error).toContain('VUC rejeitou');

    const stringThrowEngine: GeometryEngine = {
      async generatePart() {
        throw 'erro_texto_cru';
      },
      async validateStep() {
        return true;
      },
    };
    const strRun = await buildTurbineUGEE1000BR({
      journalPath: path.join(tmpDir, 'strerr.jsonl'),
      engine: stringThrowEngine,
      modules: [UGEE1000BR_TURBINE_MODULES[0]],
    });
    expect(strRun.ok).toBe(false);
    expect(strRun.error).toBe('erro_texto_cru');

    // Dashboard status snapshot across PENDING, IN_PROGRESS (with sqlite fallback + sparse result), PASS, and empty modules
    const statusPending = buildTurbinePrevaylerStatus({
      journalPath: path.join(tmpDir, 'does-not-exist.jsonl'),
    });
    expect(statusPending.overallVucHealth).toBe('PENDING');
    expect(statusPending.progressPct).toBe(0);

    const statusPartialJournal = path.join(tmpDir, 'partial-status.jsonl');
    commitState(statusPartialJournal, {
      completed: ['stage_1_bellmouth'],
      results: {},
    });
    const statusInProgress = buildTurbinePrevaylerStatus({
      journalPath: statusPartialJournal,
      sqliteBatch: {
        items: [
          { status: 'pending' },
          { status: 'done', stepVucHash: 'VUC-SQLITE-2' },
          { status: 'done' },
        ],
      },
    });
    expect(statusInProgress.overallVucHealth).toBe('IN_PROGRESS');
    expect(statusInProgress.stages[0].source).toBe('freecad-jsonl');
    expect(statusInProgress.stages[0].volumeMm3).toBeNull();
    expect(statusInProgress.stages[1].source).toBe('sqlite-prevayler');
    expect(statusInProgress.stages[1].sha256).toBe('VUC-SQLITE-2');
    expect(statusInProgress.stages[2].sha256).toBeNull();

    const statusPass = buildTurbinePrevaylerStatus({ journalPath });
    expect(statusPass.overallVucHealth).toBe('PASS');
    expect(statusPass.progressPct).toBe(100);
    expect(statusPass.stages[0].volumeMm3).toBeGreaterThan(0);

    const statusEmpty = buildTurbinePrevaylerStatus({ modules: [] });
    expect(statusEmpty.progressPct).toBe(0);
    expect(statusEmpty.overallVucHealth).toBe('PENDING');

    const defaultRun = await buildTurbineUGEE1000BR();
    expect(typeof defaultRun.ok).toBe('boolean');

    await fs.rm(tmpDir, { recursive: true, force: true });
  });
});
