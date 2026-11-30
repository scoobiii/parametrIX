import { createHash } from 'node:crypto';

export type PhotonicPlatform = 'tfln' | 'sin' | 'soi';

export interface OpticalSwitchParams {
  platform: PhotonicPlatform;
  wavelengthNm: number;
  waveguideWidthUm: number;
  waveguideGapUm: number;
  bendRadiusUm: number;
  interactionLengthMm: number;
  vPiVolts: number;
  driveVoltageVolts: number;
  insertionLossDb: number;
  extinctionRatioDb: number;
}

export interface OpticalPhysicsReport {
  status: 'PASS' | 'FAIL';
  checks: Array<{ id: string; passed: boolean; measured: number; limit: string }>;
  barPower: number;
  crossPower: number;
  transmittedPower: number;
  absorbedOrLostPower: number;
  evidenceSha256: string;
  disclaimer: string;
}

export interface CaePoint {
  voltageVolts: number;
  barPower: number;
  crossPower: number;
}

export interface CamStep {
  order: number;
  operation: string;
  control: string;
  status: 'planning' | 'requires_pdk';
}

const finitePositive = (value: number): boolean => Number.isFinite(value) && value > 0;

export function validateOpticalParams(params: OpticalSwitchParams): string[] {
  const errors: string[] = [];
  const numericFields: Array<[string, number]> = [
    ['wavelengthNm', params.wavelengthNm],
    ['waveguideWidthUm', params.waveguideWidthUm],
    ['waveguideGapUm', params.waveguideGapUm],
    ['bendRadiusUm', params.bendRadiusUm],
    ['interactionLengthMm', params.interactionLengthMm],
    ['vPiVolts', params.vPiVolts],
    ['insertionLossDb', params.insertionLossDb],
    ['extinctionRatioDb', params.extinctionRatioDb],
  ];
  for (const [name, value] of numericFields) {
    if (!finitePositive(value)) errors.push(name);
  }
  if (!Number.isFinite(params.driveVoltageVolts)) errors.push('driveVoltageVolts');
  if (!['tfln', 'sin', 'soi'].includes(params.platform)) errors.push('platform');
  return errors;
}

export function evaluateMzi(params: OpticalSwitchParams): { barPower: number; crossPower: number; transmittedPower: number; lostPower: number } {
  const phase = Math.PI * params.driveVoltageVolts / params.vPiVolts;
  const transmission = 10 ** (-params.insertionLossDb / 10);
  const barPower = Math.cos(phase / 2) ** 2;
  const crossPower = Math.sin(phase / 2) ** 2;
  const transmittedPower = (barPower + crossPower) * transmission;
  return {
    barPower: Number((barPower * transmission).toFixed(12)),
    crossPower: Number((crossPower * transmission).toFixed(12)),
    transmittedPower: Number(transmittedPower.toFixed(12)),
    lostPower: Number(Math.max(0, 1 - transmittedPower).toFixed(12)),
  };
}

export function validateOpticalPhysics(params: OpticalSwitchParams): OpticalPhysicsReport {
  const errors = validateOpticalParams(params);
  const values = errors.length === 0
    ? evaluateMzi(params)
    : { barPower: 0, crossPower: 0, transmittedPower: 0, lostPower: 1 };
  const checks = [
    { id: 'input-parameters', passed: errors.length === 0, measured: errors.length, limit: '0 invalid parameters' },
    { id: 'power-nonnegative', passed: values.barPower >= 0 && values.crossPower >= 0, measured: Math.min(values.barPower, values.crossPower), limit: '>= 0' },
    { id: 'power-balance', passed: values.transmittedPower <= 1 + 1e-9 && values.transmittedPower >= 0, measured: values.transmittedPower, limit: '0 <= Pout <= 1' },
    { id: 'loss-balance', passed: Math.abs(values.transmittedPower + values.lostPower - 1) <= 1e-9, measured: values.transmittedPower + values.lostPower, limit: '1 ± 1e-9' },
  ];
  const payload = { params, errors, values, checks };
  const evidenceSha256 = createHash('sha256').update(JSON.stringify(payload)).digest('hex');
  return {
    status: checks.every((check) => check.passed) ? 'PASS' : 'FAIL',
    checks,
    ...values,
    evidenceSha256,
    disclaimer: 'Analytical MZI screening model only; not an electromagnetic/thermal CAE solve, foundry sign-off, or measured device result.',
  };
}

export function buildCaeTransferCurve(params: OpticalSwitchParams, samples = 16): CaePoint[] {
  const safeSamples = Math.max(2, Math.floor(samples));
  return Array.from({ length: safeSamples + 1 }, (_, index) => {
    const voltageVolts = params.vPiVolts * index / safeSamples;
    const result = evaluateMzi({ ...params, driveVoltageVolts: voltageVolts });
    return { voltageVolts, barPower: result.barPower, crossPower: result.crossPower };
  });
}

export function buildCadLayoutSvg(params: OpticalSwitchParams): string {
  const width = Math.max(1, params.interactionLengthMm * 1000);
  const gap = Math.max(1, params.waveguideGapUm);
  const wg = Math.max(1, params.waveguideWidthUm);
  const height = Math.ceil(gap * 5 + wg * 4 + 40);
  const y1 = height / 2 - gap / 2 - wg;
  const y2 = height / 2 + gap / 2;
  const label = params.platform.toUpperCase();
  return [
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + Math.ceil(width + 80) + ' ' + height + '" role="img" aria-label="Parametric MZI layout">',
    '<title>Parametric MZI — ' + label + '</title>',
    '<g fill="none" stroke="#1769aa" stroke-width="' + wg + '" stroke-linecap="round">',
    '<path d="M 10 ' + (height / 2) + ' L 40 ' + (height / 2) + ' L 70 ' + y1 + ' L ' + (width / 2) + ' ' + y1 + ' L ' + (width - 30) + ' ' + y1 + ' L ' + (width + 10) + ' ' + (height / 2) + ' L ' + (width + 70) + ' ' + (height / 2) + '"/>',
    '<path d="M 10 ' + (height / 2) + ' L 40 ' + (height / 2) + ' L 70 ' + y2 + ' L ' + (width / 2) + ' ' + y2 + ' L ' + (width - 30) + ' ' + y2 + ' L ' + (width + 10) + ' ' + (height / 2) + '"/>',
    '</g><text x="12" y="18" font-size="12">' + label + ' · MZI · L=' + params.interactionLengthMm + ' mm</text></svg>',
  ].join('');
}

export function buildCamProcessPlan(platform: PhotonicPlatform): CamStep[] {
  const common = [
    { order: 1, operation: 'substrate-and-film-inspection', control: 'film thickness / defect map' },
    { order: 2, operation: 'lithography-and-pattern-transfer', control: 'critical dimension / overlay' },
    { order: 3, operation: 'waveguide-etch-or-pattern', control: 'etch depth / sidewall angle' },
    { order: 4, operation: 'cladding-and-electrode-integration', control: 'stress / alignment / metal thickness' },
    { order: 5, operation: 'cleave-polish-and-facet-inspection', control: 'facet quality / coupling geometry' },
    { order: 6, operation: 'optical-and-electrical-wafer-test', control: 'loss / Vpi / extinction / bandwidth' },
  ];
  const platformOperation = platform === 'tfln'
    ? 'lithium-niobate-crystal-cut-and-poling-verification'
    : platform === 'sin'
      ? 'silicon-nitride-deposition-and-stress-control'
      : 'silicon-photonic-layer-stack-and-junction-verification';
  return [
    { order: 0, operation: platformOperation, control: 'platform-specific PDK and material certificate', status: 'requires_pdk' },
    ...common.map((step) => ({ ...step, status: 'requires_pdk' as const })),
  ];
}
