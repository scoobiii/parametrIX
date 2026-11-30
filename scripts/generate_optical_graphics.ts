import fs from 'node:fs';
import path from 'node:path';
import {
  buildCadLayoutSvg,
  buildCamFlowSvg,
  buildCaeTransferSvg,
  validateOpticalPhysics,
  type OpticalSwitchParams,
} from '../src/kernel/opticalPhotonics';

const params: OpticalSwitchParams = {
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

const outputDir = path.resolve('artifacts/optical');
fs.mkdirSync(outputDir, { recursive: true });
const physics = validateOpticalPhysics(params);
if (physics.status !== 'PASS') {
  throw new Error('Optical VUC physics gate failed; refusing to publish charts.');
}
fs.writeFileSync(path.join(outputDir, 'cad-mzi-layout.svg'), buildCadLayoutSvg(params));
fs.writeFileSync(path.join(outputDir, 'cae-mzi-transfer.svg'), buildCaeTransferSvg(params));
fs.writeFileSync(path.join(outputDir, 'cam-tfln-process.svg'), buildCamFlowSvg('tfln'));
fs.writeFileSync(path.join(outputDir, 'vuc-optical-physics.json'), JSON.stringify(physics, null, 2) + '\n');
console.log('OPTICAL_VUC_STATUS=PASS');
console.log('OPTICAL_VUC_SHA256=' + physics.evidenceSha256);
console.log('OPTICAL_GRAPHICS_DIR=' + outputDir);
