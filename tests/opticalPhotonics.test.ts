import { describe, expect, it } from 'vitest';
import {
  buildCadLayoutSvg,
  buildCamProcessPlan,
  buildCamFlowSvg,
  buildCaeTransferSvg,
  buildCaeTransferCurve,
  evaluateMzi,
  validateOpticalParams,
  validateOpticalPhysics,
  type OpticalSwitchParams,
} from '../src/kernel/opticalPhotonics';

const valid: OpticalSwitchParams = {
  platform: 'tfln',
  wavelengthNm: 1550,
  waveguideWidthUm: 0.8,
  waveguideGapUm: 0.6,
  bendRadiusUm: 100,
  interactionLengthMm: 10,
  vPiVolts: 4,
  driveVoltageVolts: 0,
  insertionLossDb: 1,
  extinctionRatioDb: 20,
};

describe('optical photonics parametric CAD/CAE/CAM kernel', () => {
  it('accepts valid parameter sets and rejects invalid numeric and platform fields', () => {
    expect(validateOpticalParams(valid)).toEqual([]);
    const invalid = validateOpticalParams({
      ...valid,
      wavelengthNm: Number.NaN,
      waveguideWidthUm: 0,
      waveguideGapUm: -1,
      bendRadiusUm: Infinity,
      interactionLengthMm: 0,
      vPiVolts: -1,
      driveVoltageVolts: Number.NaN,
      insertionLossDb: -1,
      extinctionRatioDb: 0,
      platform: 'unknown' as OpticalSwitchParams['platform'],
    });
    expect(invalid).toEqual([
      'wavelengthNm', 'waveguideWidthUm', 'waveguideGapUm', 'bendRadiusUm',
      'interactionLengthMm', 'vPiVolts', 'insertionLossDb', 'extinctionRatioDb',
      'driveVoltageVolts', 'platform',
    ]);
  });

  it('computes MZI bar and cross ports and insertion loss', () => {
    const zero = evaluateMzi(valid);
    const halfWave = evaluateMzi({ ...valid, driveVoltageVolts: 4 });
    expect(zero.barPower).toBeGreaterThan(zero.crossPower);
    expect(halfWave.crossPower).toBeGreaterThan(halfWave.barPower);
    expect(zero.transmittedPower).toBeLessThan(1);
    expect(zero.lostPower + zero.transmittedPower).toBe(1);
  });

  it('returns a VUC physics report with deterministic SHA-256 and fails invalid inputs', () => {
    const pass = validateOpticalPhysics(valid);
    expect(pass.status).toBe('PASS');
    expect(pass.checks.every((check) => check.passed)).toBe(true);
    expect(pass.evidenceSha256).toMatch(/^[a-f0-9]{64}$/);
    expect(pass.absorbedOrLostPower).toBeGreaterThanOrEqual(0);
    expect(pass.transmittedPower + pass.absorbedOrLostPower).toBeCloseTo(1, 12);
    const failed = validateOpticalPhysics({ ...valid, vPiVolts: 0 });
    expect(failed.status).toBe('FAIL');
    expect(failed.absorbedOrLostPower).toBeGreaterThanOrEqual(0);
    expect(pass.disclaimer).toContain('not an electromagnetic');
  });

  it('creates CAE transfer samples including both endpoints and clamps sample count', () => {
    const curve = buildCaeTransferCurve(valid, 4);
    expect(curve).toHaveLength(5);
    expect(curve[0].voltageVolts).toBe(0);
    expect(curve[4].voltageVolts).toBe(4);
    expect(buildCaeTransferCurve(valid, 1)).toHaveLength(3);
    expect(buildCaeTransferCurve(valid, 0)).toHaveLength(3);
  });

  it('creates a dimensioned MZI SVG layout and clamps invalid dimensions', () => {
    const svg = buildCadLayoutSvg(valid);
    expect(svg).toContain('<svg');
    expect(svg).toContain('TFLN');
    expect(svg).toContain('L=10 mm');
    expect(svg).toContain('</svg>');
    const clamped = buildCadLayoutSvg({ ...valid, interactionLengthMm: 0, waveguideGapUm: 0, waveguideWidthUm: 0 });
    expect(clamped).toContain('viewBox="0 0 81 ');
    expect(clamped).toContain('stroke-width="1"');
  });

  it('renders a CAE SVG transfer chart with both optical ports', () => {
    const svg = buildCaeTransferSvg(valid, 8);
    expect(svg).toContain('MZI analytical transfer curve');
    expect(svg).toContain('stroke=\"#2563eb\"');
    expect(svg).toContain('stroke=\"#ea580c\"');
  });

  it('renders a CAM process flow SVG for the selected photonics platform', () => {
    const svg = buildCamFlowSvg('tfln');
    expect(svg).toContain('TFLN photonics CAM planning flow');
    expect(svg).toContain('lithium-niobate');
    expect(svg).toContain('requires_pdk');
  });

  it('selects platform-specific CAM process routes', () => {
    expect(buildCamProcessPlan('tfln')[0].operation).toContain('lithium-niobate');
    expect(buildCamProcessPlan('sin')[0].operation).toContain('silicon-nitride');
    expect(buildCamProcessPlan('soi')[0].operation).toContain('silicon-photonic');
    expect(buildCamProcessPlan('tfln')).toHaveLength(7);
    expect(buildCamProcessPlan('tfln').every((step) => step.status === 'requires_pdk')).toBe(true);
  });
});
