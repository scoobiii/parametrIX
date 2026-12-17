import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { ExternalToolchainProbeResult } from '../types/cad';

function probeBinary(binName: string): { installed: boolean; path: string | null } {
  const result = spawnSync('which', [binName], {
    encoding: 'utf8',
    timeout: 2000,
  });
  const resolved = result.status === 0 ? result.stdout.trim().split('\n')[0] : '';
  if (resolved) {
    return { installed: true, path: resolved };
  }
  return { installed: false, path: null };
}

export function probeExternalEngineeringToolchain(): ExternalToolchainProbeResult {
  const freecadcmd = probeBinary('freecadcmd');
  const calculixCcx = probeBinary('ccx');
  const gmsh = probeBinary('gmsh');
  const camotics = probeBinary('camotics');
  const openfoam = probeBinary('simpleFoam');

  return {
    binaries: {
      freecadcmd,
      calculixCcx,
      gmsh,
      camotics,
      openfoam,
    },
    readyForLocal3dFem: freecadcmd.installed || calculixCcx.installed,
    readyForLocalCamotics: camotics.installed,
    checkedAt: new Date().toISOString(),
  };
}

export function executeExternalCalculixDeck(calculixInp: string): {
  executed: boolean;
  status: 'EXECUTED' | 'EXTERNAL_BINARY_MISSING' | 'EXECUTION_FAILED';
  binaryPath: string | null;
  stdout: string;
  stderr: string;
  maxDisplacementMm: number | null;
} {
  const ccxProbe = probeBinary('ccx');
  if (!ccxProbe.installed || !ccxProbe.path) {
    return {
      executed: false,
      status: 'EXTERNAL_BINARY_MISSING',
      binaryPath: null,
      stdout: '',
      stderr: 'Binário ccx (CalculiX) não instalado neste ambiente; deck .inp gerado pronto para Docker/worker.',
      maxDisplacementMm: null,
    };
  }

  const sandboxDir = fs.mkdtempSync(path.join(os.tmpdir(), 'parametrix-ccx-'));
  try {
    const inpPath = path.join(sandboxDir, 'job.inp');
    fs.writeFileSync(inpPath, calculixInp, 'utf8');
    const run = spawnSync(ccxProbe.path, ['-i', 'job'], {
      cwd: sandboxDir,
      encoding: 'utf8',
      timeout: 15000,
    });
    const maxDisplacementMm = readFrdMaxDisplacement(path.join(sandboxDir, 'job.frd'));
    const deckTruncated = calculixInp.includes('PARAMETRIX_DECK_INTEGRITY=TRUNCATED');
    const hasResponse = maxDisplacementMm !== null && maxDisplacementMm > 0;
    const converged = run.status === 0 && hasResponse && !deckTruncated;
    const zeroResponseNote = run.status === 0 && !converged
      ? deckTruncated
        ? 'Deck truncado: a malha exportada é um subconjunto do modelo, deixa nós sem rigidez e não é evidência válida.'
        : 'CalculiX terminou sem deslocamento não nulo no FRD; resultado degenerado (nó de carga desconectado ou modelo sem rigidez) não é evidência válida.'
      : '';
    return {
      executed: converged,
      status: converged ? 'EXECUTED' : 'EXECUTION_FAILED',
      binaryPath: ccxProbe.path,
      stdout: String(run.stdout || '').slice(0, 4000),
      stderr: [String(run.stderr || ''), zeroResponseNote].filter(Boolean).join(' ').slice(0, 2000),
      maxDisplacementMm,
    };
  } finally {
    fs.rmSync(sandboxDir, { recursive: true, force: true });
  }
}

/**
 * Reads the maximum nodal displacement magnitude from a CalculiX .frd result.
 * The FRD "DISP" block is fixed-width: node id in columns 4-13 and three
 * 12-character components per line, which is why it cannot be split on spaces.
 * Returns null when the file or the block is absent.
 */
export function readFrdMaxDisplacement(frdPath: string): number | null {
  if (!fs.existsSync(frdPath)) {
    return null;
  }
  const lines = fs.readFileSync(frdPath, 'utf8').split('\n');
  const blockStart = lines.findIndex((line) => line.startsWith(' -4') && line.includes('DISP'));
  if (blockStart < 0) {
    return null;
  }
  let maxMagnitude = 0;
  for (let i = blockStart + 1; i < lines.length; i++) {
    const line = lines[i];
    if (line.startsWith(' -3')) {
      break;
    }
    if (!line.startsWith(' -1')) {
      continue;
    }
    const components = [0, 1, 2].map((k) =>
      Number.parseFloat(line.slice(13 + 12 * k, 25 + 12 * k).replace('D', 'E'))
    );
    if (components.some((value) => Number.isNaN(value))) {
      continue;
    }
    maxMagnitude = Math.max(maxMagnitude, Math.hypot(components[0], components[1], components[2]));
  }
  return maxMagnitude;
}
