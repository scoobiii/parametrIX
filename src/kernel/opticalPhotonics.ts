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
  // Evaluate even invalid inputs so NaN/out-of-range physics is visible to the gate.
  // Invalid values are reported as FAIL rather than silently replaced by a plausible zero state.
  const values = evaluateMzi(params);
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
    absorbedOrLostPower: values.lostPower,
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


export function buildCaeTransferSvg(params: OpticalSwitchParams, samples = 32): string {
  const points = buildCaeTransferCurve(params, samples);
  const chartWidth = 720;
  const chartHeight = 360;
  const left = 64;
  const top = 24;
  const plotWidth = 620;
  const plotHeight = 270;
  const maxVoltage = Math.max(params.vPiVolts, 1e-9);
  const barPath = points.map((point, index) => {
    const x = left + (point.voltageVolts / maxVoltage) * plotWidth;
    const y = top + (1 - point.barPower) * plotHeight;
    return (index === 0 ? 'M' : 'L') + x.toFixed(2) + ' ' + y.toFixed(2);
  }).join(' ');
  const crossPath = points.map((point, index) => {
    const x = left + (point.voltageVolts / maxVoltage) * plotWidth;
    const y = top + (1 - point.crossPower) * plotHeight;
    return (index === 0 ? 'M' : 'L') + x.toFixed(2) + ' ' + y.toFixed(2);
  }).join(' ');
  return [
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + chartWidth + ' ' + chartHeight + '" role="img" aria-label="MZI CAE transfer curve">',
    '<title>MZI analytical transfer curve</title>',
    '<g fill="none" stroke="#64748b" stroke-width="1"><path d="M ' + left + ' ' + top + ' V ' + (top + plotHeight) + ' H ' + (left + plotWidth) + '"/></g>',
    '<path d="' + barPath + '" fill="none" stroke="#2563eb" stroke-width="3"/>',
    '<path d="' + crossPath + '" fill="none" stroke="#ea580c" stroke-width="3"/>',
    '<g fill="currentColor" font-size="12"><text x="12" y="18">Normalized optical power</text><text x="' + left + '" y="330">0 V</text><text x="' + (left + plotWidth - 30) + '" y="330">Vπ</text><text x="300" y="350">Drive voltage</text><text x="500" y="18">Blue: bar · Orange: cross</text></g>',
    '</svg>',
  ].join('');
}

export function buildCamFlowSvg(platform: PhotonicPlatform): string {
  const steps = buildCamProcessPlan(platform);
  const width = 760;
  const boxHeight = 54;
  const gap = 16;
  const height = steps.length * (boxHeight + gap) + 30;
  const boxes = steps.map((step, index) => {
    const y = 15 + index * (boxHeight + gap);
    return '<g><rect x="30" y="' + y + '" width="700" height="' + boxHeight + '" rx="8" fill="#eef2ff" stroke="#475569"/><text x="48" y="' + (y + 22) + '" font-size="13">' + step.order + '. ' + step.operation + '</text><text x="48" y="' + (y + 41) + '" font-size="11">' + step.control + ' · ' + step.status + '</text></g>';
  }).join('');
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + width + ' ' + height + '" role="img" aria-label="CAM process plan"><title>' + platform.toUpperCase() + ' photonics CAM planning flow</title>' + boxes + '</svg>';
}
