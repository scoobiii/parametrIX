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
} {
  const ccxProbe = probeBinary('ccx');
  if (!ccxProbe.installed || !ccxProbe.path) {
    return {
      executed: false,
      status: 'EXTERNAL_BINARY_MISSING',
      binaryPath: null,
      stdout: '',
      stderr: 'Binário ccx (CalculiX) não instalado neste ambiente; deck .inp gerado pronto para Docker/worker.',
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
    return {
      executed: run.status === 0,
      status: run.status === 0 ? 'EXECUTED' : 'EXECUTION_FAILED',
      binaryPath: ccxProbe.path,
      stdout: String(run.stdout || '').slice(0, 4000),
      stderr: String(run.stderr || '').slice(0, 2000),
    };
  } finally {
    fs.rmSync(sandboxDir, { recursive: true, force: true });
  }
}
