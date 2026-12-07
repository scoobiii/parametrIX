import { describe, expect, it } from 'vitest';
import {
  ECOSYSTEM_20_CONNECTORS,
  buildEcosystemConnectorPayload,
  buildMobileAppBundle,
  buildRecursiveMobileEnvironment,
  buildUnifiedConnectorsBundle,
  normalizeConnectorBaseUrl,
  normalizeSha256Fingerprint,
  sanitizeAndroidPackageId,
} from '../src/kernel/mobileConnectors';

describe('mobileConnectors kernel', () => {
  it('normalizes base URLs safely with fallback and scheme completion', () => {
    expect(normalizeConnectorBaseUrl()).toBe('https://parametrix-cad-studio.run.app');
    expect(normalizeConnectorBaseUrl('  ')).toBe('https://parametrix-cad-studio.run.app');
    expect(normalizeConnectorBaseUrl('studio.parametrix.com///')).toBe('https://studio.parametrix.com');
    expect(normalizeConnectorBaseUrl('http://127.0.0.1:3000/')).toBe('http://127.0.0.1:3000');
  });

  it('sanitizes Android package IDs and rejects invalid segments', () => {
    expect(sanitizeAndroidPackageId()).toBe('br.com.parametrix.studio');
    expect(sanitizeAndroidPackageId('singleword')).toBe('br.com.parametrix.studio');
    expect(sanitizeAndroidPackageId('Com.Scoobiii.ParametrIX_App!')).toBe('com.scoobiii.parametrix_app');
  });

  it('validates SHA-256 keystore fingerprints without inventing fake keys', () => {
    expect(normalizeSha256Fingerprint()).toBeNull();
    expect(normalizeSha256Fingerprint('invalid-short')).toBeNull();
    const rawHex = 'aa'.repeat(32);
    const formatted = normalizeSha256Fingerprint(rawHex);
    expect(formatted).toBe(Array(32).fill('AA').join(':'));
  });

  it('builds recursive mobile environments across profiles', () => {
    const termuxPlan = buildRecursiveMobileEnvironment({
      runtimeArch: 'aarch64',
      runtimePlatform: 'linux',
      freeRamGb: 3,
    });
    expect(termuxPlan.profile).toBe('termux-proot-aarch64');
    expect(termuxPlan.ringBufferStrategy).toContain('Mobile-Lite');

    const androidPlan = buildRecursiveMobileEnvironment({
      runtimeArch: 'x64',
      runtimePlatform: 'android',
      freeRamGb: 8,
    });
    expect(androidPlan.profile).toBe('termux-proot-aarch64');

    const armUpper = buildRecursiveMobileEnvironment({
      runtimeArch: 'arm64',
      runtimePlatform: 'darwin',
      freeRamGb: 8,
    });
    expect(armUpper.profile).toBe('termux-proot-aarch64');

    const pwaPlan = buildRecursiveMobileEnvironment({
      runtimeArch: 'x64',
      runtimePlatform: 'linux',
      freeRamGb: 6,
    });
    expect(pwaPlan.profile).toBe('mobile-pwa-twa');

    const cloudPlan = buildRecursiveMobileEnvironment({
      runtimeArch: 'x64',
      runtimePlatform: 'linux',
      freeRamGb: 16,
    });
    expect(cloudPlan.profile).toBe('cloud-run-remote');

    const defaultPlan = buildRecursiveMobileEnvironment();
    expect(defaultPlan.profile).toBe('termux-proot-aarch64');
    expect(defaultPlan.recursiveStages.length).toBeGreaterThanOrEqual(7);
  });

  it('builds mobile app TWA/Capacitor bundles honestly with and without keystore SHA-256', () => {
    const unsigned = buildMobileAppBundle({
      baseUrl: 'http://127.0.0.1:3000',
      packageId: 'br.com.parametrix.app',
      appName: 'ParametrIX Mobile Studio',
    });
    expect(unsigned.keystoreStatus).toBe('AWAITING_RELEASE_KEYSTORE_SHA256');
    expect(unsigned.assetLinks).toEqual([]);
    expect((unsigned.capacitorConfig.server as { cleartext: boolean }).cleartext).toBe(true);
    expect(unsigned.shortName).toBe('ParametrIX M');

    const signed = buildMobileAppBundle({
      baseUrl: 'https://parametrix.run.app',
      sha256Fingerprint: 'bb'.repeat(32),
    });
    expect(signed.keystoreStatus).toBe('CONFIGURED');
    expect(signed.assetLinks).toHaveLength(1);
    expect((signed.capacitorConfig.server as { cleartext: boolean }).cleartext).toBe(false);
  });

  it('exposes 20 real CAD/CAE/CAM ecosystem connectors and builds monetization payloads', () => {
    expect(ECOSYSTEM_20_CONNECTORS).toHaveLength(20);
    const defaultPayload = buildEcosystemConnectorPayload('mollie');
    expect(defaultPayload.connectorId).toBe('mollie');
    expect((defaultPayload.commercialQuote as { unitPriceBrl: number }).unitPriceBrl).toBe(0);

    const livePayload = buildEcosystemConnectorPayload('shippo', {
      baseUrl: 'https://parametrix.run.app',
      partName: 'Turbina UGEE1000BR',
      modelCode: 'UGEE-01',
      segment: 'aeroespacial',
      machineType: 'cnc-5axis',
      batchQty: 12,
      unitPriceBrl: 450.5,
      batchTotalBrl: 5406,
      freightBrl: 185.25,
      cargoMassKg: 4.321,
      safetyFactor: 2.85,
      vucHash: 'sha256-deadbeef',
      commercialDisclosureBlocked: false,
    });
    expect(livePayload.connectorId).toBe('shippo');
    expect((livePayload.commercialQuote as { batchTotalBrl: number }).batchTotalBrl).toBe(5406);

    const blockedPayload = buildEcosystemConnectorPayload('unknown-id' as 'mollie', {
      commercialDisclosureBlocked: true,
      batchQty: 0,
      unitPriceBrl: 999,
      batchTotalBrl: 9999,
      freightBrl: 100,
    });
    expect(blockedPayload.connectorId).toBe('mollie');
    expect((blockedPayload.commercialQuote as { unitPriceBrl: null }).unitPriceBrl).toBeNull();
    expect((blockedPayload.commercialQuote as { batchTotalBrl: null }).batchTotalBrl).toBeNull();
    expect((blockedPayload.commercialQuote as { freightBrl: null }).freightBrl).toBeNull();
    expect((blockedPayload.commercialQuote as { batchQty: number }).batchQty).toBe(1);
  });

  it('builds unified connectors for Claude, Manus, ChatGPT/GPT, and App Mobile', () => {
    const defaultApp = buildMobileAppBundle();
    expect(defaultApp.packageId).toBe('br.com.parametrix.studio');
    const defaultBundle = buildUnifiedConnectorsBundle();
    expect(defaultBundle.connectors.claude.configJson).toContain('<PARAMETRIX_MCP_TOKEN>');
    expect(defaultBundle.ecosystemConnectorsCount).toBe(20);

    const bundle = buildUnifiedConnectorsBundle({
      baseUrl: 'https://parametrix.run.app/',
      mcpBearerTokenPlaceholder: 'tok-abc',
      freeRamGb: Number.NaN,
    });
    expect(bundle.schema).toBe('parametrix.mobile-connectors.v1');
    expect(Object.keys(bundle.connectors)).toEqual(['claude', 'manus', 'gpt', 'app']);
    expect(bundle.connectors.claude.configJson).toContain('tok-abc');
    expect(bundle.connectors.manus.configJson).toContain('streamable-http');
    expect(bundle.connectors.gpt.configJson).toContain('/api/openapi.json');
    expect(bundle.connectors.app.configJson).toContain('/manifest.webmanifest');
    expect(bundle.recursiveMobile.ringBufferStrategy).toContain('Mobile-Lite');
  });
});
