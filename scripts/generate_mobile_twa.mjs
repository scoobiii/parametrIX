#!/usr/bin/env node
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { freemem } from 'node:os';
import { buildUnifiedConnectorsBundle } from '../src/kernel/mobileConnectors.ts';

const root = process.cwd();
const proofDir = join(root, 'proof');
mkdirSync(proofDir, { recursive: true });

const baseUrl =
  process.env.PARAMETRIX_PUBLIC_URL ||
  process.env.APP_URL ||
  'https://parametrix-cad-studio.run.app';
const packageId = process.env.ANDROID_TWA_PACKAGE_ID || 'br.com.parametrix.studio';
const sha256 = process.env.ANDROID_TWA_SHA256 || '';

const requiredPwaAssets = [
  'public/pwa-192x192.png',
  'public/pwa-512x512.png',
  'public/pwa-maskable-512x512.png',
  'public/apple-touch-icon.png',
  'public/icon.svg',
];
const missingAssets = requiredPwaAssets.filter((rel) => !existsSync(join(root, rel)));
if (missingAssets.length > 0) {
  console.error('PWA_ASSETS_MISSING:', missingAssets.join(', '));
  process.exit(1);
}

const bundle = buildUnifiedConnectorsBundle({
  baseUrl,
  packageId,
  sha256Fingerprint: sha256,
  runtimeArch: process.arch,
  runtimePlatform: process.platform,
  freeRamGb: Number((freemem() / 1024 ** 3).toFixed(2)),
});

writeFileSync(join(proofDir, 'mobile-app-bundle.json'), JSON.stringify(bundle.mobileApp, null, 2) + '\n');
writeFileSync(join(proofDir, 'twa-manifest.json'), JSON.stringify(bundle.mobileApp.twaManifest, null, 2) + '\n');
writeFileSync(join(proofDir, 'capacitor.config.json'), JSON.stringify(bundle.mobileApp.capacitorConfig, null, 2) + '\n');
writeFileSync(join(proofDir, 'connectors-bundle.json'), JSON.stringify(bundle.connectors, null, 2) + '\n');
writeFileSync(
  join(proofDir, 'ecosystem-20-connectors.json'),
  JSON.stringify(
    {
      schema: 'parametrix.ecosystem-connectors.v1',
      total: bundle.ecosystemConnectorsCount,
      connectors: bundle.ecosystemConnectors,
    },
    null,
    2
  ) + '\n'
);

if (existsSync(join(root, 'dist'))) {
  writeFileSync(join(root, 'dist', 'twa-manifest.json'), JSON.stringify(bundle.mobileApp.twaManifest, null, 2) + '\n');
}

console.log(
  JSON.stringify({
    status: 'READY_FOR_PWA_AND_TWA_BUILD',
    profile: bundle.recursiveMobile.profile,
    packageId: bundle.mobileApp.packageId,
    keystoreStatus: bundle.mobileApp.keystoreStatus,
    connectorsGenerated: Object.keys(bundle.connectors),
    ecosystemConnectorsCount: bundle.ecosystemConnectorsCount,
    artifacts: [
      'proof/mobile-app-bundle.json',
      'proof/twa-manifest.json',
      'proof/capacitor.config.json',
      'proof/connectors-bundle.json',
      'proof/ecosystem-20-connectors.json',
    ],
  })
);
