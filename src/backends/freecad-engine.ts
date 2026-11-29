import { spawn, type ChildProcess } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import type {
  GeometryEngine,
  GeometryExpectedMeta,
  GeometryMeta,
  GeometryRequest,
  GeometryResult,
} from '../core/geometry-engine';

export type FreeCADSpawnFn = (
  command: string,
  args: string[],
  options: { env: NodeJS.ProcessEnv; cwd: string }
) => ChildProcess;

export interface FreeCADEngineOptions {
  pythonCmd?: string;
  scriptPath?: string;
  outDir?: string;
  cwd?: string;
  spawnFn?: FreeCADSpawnFn;
}

export class FreeCADEngine implements GeometryEngine {
  private readonly pythonCmd: string;
  private readonly scriptPath: string;
  private readonly outDir: string;
  private readonly cwd: string;
  private readonly spawnFn: FreeCADSpawnFn;

  constructor(options: FreeCADEngineOptions = {}) {
    this.cwd = options.cwd ?? process.cwd();
    this.pythonCmd = options.pythonCmd ?? 'freecadcmd';
    this.scriptPath = options.scriptPath ?? path.resolve(this.cwd, 'cad', 'generate.py');
    this.outDir = options.outDir ?? path.resolve(this.cwd, 'out');
    this.spawnFn =
      options.spawnFn ??
      ((command, args, opts) => spawn(command, args, { env: opts.env, cwd: opts.cwd }));
  }

  async generatePart(req: GeometryRequest): Promise<GeometryResult> {
    const outDirResolved = path.resolve(this.outDir);
    const stepPath = path.join(outDirResolved, 'part.step');
    const metaPath = path.join(outDirResolved, 'part.meta.json');
    const payload = JSON.stringify({
      type: req.type,
      params: req.params,
      outDir: outDirResolved,
    });

    await new Promise<void>((resolve, reject) => {
      const py = this.spawnFn(this.pythonCmd, [this.scriptPath, payload], {
        cwd: this.cwd,
        env: {
          ...process.env,
          QT_QPA_PLATFORM: process.env.QT_QPA_PLATFORM ?? 'offscreen',
        },
      });

      let stderr = '';
      py.stderr?.on('data', (chunk: Buffer | string) => {
        stderr += String(chunk);
      });
      py.on('error', (err: Error) => {
        reject(
          new Error(
            `Falha ao iniciar ${this.pythonCmd} (${err.message}). Instale o FreeCAD (apt install freecad) para gerar B-Rep STEP real.`
          )
        );
      });
      py.on('close', (code: number | null) => {
        if (code !== 0) {
          reject(new Error(`FreeCAD falhou (exit ${String(code)}): ${stderr.trim() || 'sem detalhe'}`));
          return;
        }
        resolve();
      });
    });

    let meta: GeometryMeta;
    try {
      const metaRaw = await fs.readFile(metaPath, 'utf-8');
      meta = JSON.parse(metaRaw) as GeometryMeta;
    } catch {
      throw new Error('Falha ao ler os metadados gerados pelo FreeCAD.');
    }

    return {
      success: true,
      stepPath,
      metaPath,
      meta,
    };
  }

  async validateStep(stepPath: string, expectedMeta: GeometryExpectedMeta): Promise<boolean> {
    const metaPath = path.join(path.dirname(stepPath), 'part.meta.json');
    const metaRaw = await fs.readFile(metaPath, 'utf-8');
    const meta = JSON.parse(metaRaw) as GeometryMeta;

    if (!Number.isFinite(meta.volume) || meta.volume <= 0) {
      return false;
    }

    const expectedThickness = expectedMeta.thickness ?? expectedMeta.thickness_mm;
    const tolerance = expectedMeta.toleranceMm ?? 0.1;
    if (typeof expectedThickness === 'number' && Math.abs(meta.bbox.z - expectedThickness) > tolerance) {
      return false;
    }

    if (typeof expectedMeta.minVolume === 'number' && meta.volume < expectedMeta.minVolume) {
      return false;
    }

    const stepBuf = await fs.readFile(stepPath);
    const actualSha = crypto.createHash('sha256').update(stepBuf).digest('hex');
    if (meta.sha256.toLowerCase() !== actualSha.toLowerCase()) {
      return false;
    }

    return true;
  }
}
