export type ConnectorClientTarget = 'claude' | 'manus' | 'gpt' | 'app';

export type EcosystemConnectorCategory = 'monetize' | 'logistics' | 'legal' | 'engineering';

export type EcosystemConnectorId =
  | 'mollie'
  | 'gocardless'
  | 'razorpay'
  | 'chargebee'
  | 'payhawk'
  | 'datarails'
  | 'shipbob'
  | 'shippo'
  | 'shiphero'
  | 'aftership'
  | 'signnow'
  | 'juro'
  | 'docsend'
  | 'rockhopper'
  | 'swagger'
  | 'blazesql'
  | 'datahub'
  | 'celigo'
  | 'sent'
  | 'retool';

export interface EcosystemConnectorSpec {
  id: EcosystemConnectorId;
  emoji: string;
  iconKey: string;
  name: string;
  category: EcosystemConnectorCategory;
  transport: string;
  monetizes: boolean;
  endpointPath: string;
  mcpTool: string;
}

export interface EcosystemConnectorLiveContext {
  baseUrl?: string;
  partName?: string;
  modelCode?: string;
  segment?: string;
  machineType?: string;
  batchQty?: number;
  unitPriceBrl?: number;
  batchTotalBrl?: number;
  freightBrl?: number;
  cargoMassKg?: number;
  safetyFactor?: number;
  vucHash?: string;
  commercialDisclosureBlocked?: boolean;
}

export const ECOSYSTEM_20_CONNECTORS: readonly EcosystemConnectorSpec[] = [
  // Monetização CAD/CAM (6)
  { id: 'mollie', emoji: '💳', iconKey: 'credit-card', name: 'Mollie', category: 'monetize', transport: 'Webhook / OAuth', monetizes: true, endpointPath: '/api/connectors/execute', mcpTool: 'cad_export_deliverable' },
  { id: 'gocardless', emoji: '🏦', iconKey: 'landmark', name: 'GoCardless', category: 'monetize', transport: 'REST / Direct Debit', monetizes: true, endpointPath: '/api/connectors/execute', mcpTool: 'cad_detect_part_context' },
  { id: 'razorpay', emoji: '💸', iconKey: 'banknote', name: 'Razorpay', category: 'monetize', transport: 'MCP HTTP + Checkout', monetizes: true, endpointPath: '/api/connectors/execute', mcpTool: 'cad_generate_cam_toolpath' },
  { id: 'chargebee', emoji: '🔁', iconKey: 'repeat', name: 'Chargebee', category: 'monetize', transport: 'Billing API + MCP', monetizes: true, endpointPath: '/api/connectors/execute', mcpTool: 'cad_run_structural_fea' },
  { id: 'payhawk', emoji: '🧾', iconKey: 'receipt', name: 'Payhawk', category: 'monetize', transport: 'Expense Sync REST', monetizes: true, endpointPath: '/api/connectors/execute', mcpTool: 'cad_set_material_finish' },
  { id: 'datarails', emoji: '📊', iconKey: 'bar-chart-3', name: 'Datarails FinanceOS', category: 'monetize', transport: 'FP&A Telemetry', monetizes: true, endpointPath: '/api/connectors/execute', mcpTool: 'cad_generate_optimized_geometry' },
  // Logística & Entrega Física CAM (4)
  { id: 'shipbob', emoji: '📦', iconKey: 'package', name: 'ShipBob', category: 'logistics', transport: 'Fulfillment MCP', monetizes: true, endpointPath: '/api/connectors/execute', mcpTool: 'cad_export_deliverable' },
  { id: 'shippo', emoji: '🚚', iconKey: 'truck', name: 'Shippo', category: 'logistics', transport: 'Multi-Carrier REST', monetizes: true, endpointPath: '/api/connectors/execute', mcpTool: 'cad_get_bbox' },
  { id: 'shiphero', emoji: '🏭', iconKey: 'factory', name: 'ShipHero MCP', category: 'logistics', transport: 'Streamable MCP', monetizes: true, endpointPath: '/api/connectors/execute', mcpTool: 'cad_generate_cam_toolpath' },
  { id: 'aftership', emoji: '🛰️', iconKey: 'radar', name: 'AfterShip', category: 'logistics', transport: 'Tracking Webhook', monetizes: false, endpointPath: '/api/connectors/execute', mcpTool: 'cad_get_scoobiii_vuc_proof' },
  // Contratos, Assinatura & Governança PLM/VUC (4)
  { id: 'signnow', emoji: '✍️', iconKey: 'pen-tool', name: 'SignNow', category: 'legal', transport: 'eSignature MCP', monetizes: true, endpointPath: '/api/connectors/execute', mcpTool: 'cad_get_scoobiii_vuc_proof' },
  { id: 'juro', emoji: '📜', iconKey: 'file-text', name: 'Juro Contracts', category: 'legal', transport: 'CLM REST + MCP', monetizes: true, endpointPath: '/api/connectors/execute', mcpTool: 'cad_set_segment_profile' },
  { id: 'docsend', emoji: '🔐', iconKey: 'lock', name: 'DocSend', category: 'legal', transport: 'Data Room + Access', monetizes: true, endpointPath: '/api/connectors/execute', mcpTool: 'cad_inspect_ipt_step_briefing' },
  { id: 'rockhopper', emoji: '🛡️', iconKey: 'shield-check', name: 'Rockhopper', category: 'legal', transport: 'Audit Trail VUC', monetizes: false, endpointPath: '/api/vuc/formal-proof', mcpTool: 'cad_get_scoobiii_vuc_proof' },
  // Automação Engenharia, OpenAPI, SQL & Mensageria B2B (6)
  { id: 'swagger', emoji: '🔌', iconKey: 'plug', name: 'Swagger OpenAPI', category: 'engineering', transport: 'OpenAPI 3.0.3', monetizes: false, endpointPath: '/api/openapi.json', mcpTool: 'cad_get_agent_onboarding' },
  { id: 'blazesql', emoji: '🗄️', iconKey: 'database', name: 'Blaze SQL', category: 'engineering', transport: 'SQLite / ERP Query', monetizes: false, endpointPath: '/api/connectors/execute', mcpTool: 'cad_detect_part_context' },
  { id: 'datahub', emoji: '🕸️', iconKey: 'network', name: 'DataHub', category: 'engineering', transport: 'Metadata Lineage', monetizes: false, endpointPath: '/api/connectors/execute', mcpTool: 'cad_evaluate_nurbs_metrics' },
  { id: 'celigo', emoji: '⚡', iconKey: 'zap', name: 'Celigo', category: 'engineering', transport: 'iPaaS Webhook', monetizes: true, endpointPath: '/api/connectors/execute', mcpTool: 'cad_generate_cam_toolpath' },
  { id: 'sent', emoji: '💬', iconKey: 'message-circle', name: 'Sent (WhatsApp/SMS)', category: 'engineering', transport: 'Messaging Checkout', monetizes: true, endpointPath: '/api/connectors/execute', mcpTool: 'cad_export_deliverable' },
  { id: 'retool', emoji: '🛠️', iconKey: 'wrench', name: 'Retool', category: 'engineering', transport: 'App Portal JSON-RPC', monetizes: true, endpointPath: '/api/mcp', mcpTool: 'cad_get_scoobiii_vuc_proof' },
] as const;

export function buildEcosystemConnectorPayload(
  connectorId: EcosystemConnectorId,
  ctx: EcosystemConnectorLiveContext = {}
): Record<string, unknown> {
  const spec = ECOSYSTEM_20_CONNECTORS.find((item) => item.id === connectorId) ?? ECOSYSTEM_20_CONNECTORS[0];
  const baseUrl = normalizeConnectorBaseUrl(ctx.baseUrl);
  const partName = (ctx.partName ?? '').trim() || 'Engrenagem Helicoidal ParametrIX';
  const modelCode = (ctx.modelCode ?? '').trim() || 'PMX-ASSY-01';
  const segment = (ctx.segment ?? '').trim() || 'industrial-cnc';
  const machineType = (ctx.machineType ?? '').trim() || 'cnc-5axis';
  const batchQty = typeof ctx.batchQty === 'number' && ctx.batchQty > 0 ? Math.round(ctx.batchQty) : 1;
  const commercialBlocked = Boolean(ctx.commercialDisclosureBlocked);
  const unitPriceBrl = commercialBlocked
    ? null
    : typeof ctx.unitPriceBrl === 'number' && Number.isFinite(ctx.unitPriceBrl)
      ? Number(ctx.unitPriceBrl.toFixed(2))
      : 0;
  const batchTotalBrl = commercialBlocked
    ? null
    : typeof ctx.batchTotalBrl === 'number' && Number.isFinite(ctx.batchTotalBrl)
      ? Number(ctx.batchTotalBrl.toFixed(2))
      : 0;
  const freightBrl = commercialBlocked
    ? null
    : typeof ctx.freightBrl === 'number' && Number.isFinite(ctx.freightBrl)
      ? Number(ctx.freightBrl.toFixed(2))
      : 0;
  const cargoMassKg =
    typeof ctx.cargoMassKg === 'number' && Number.isFinite(ctx.cargoMassKg)
      ? Number(ctx.cargoMassKg.toFixed(3))
      : 0;
  const safetyFactor =
    typeof ctx.safetyFactor === 'number' && Number.isFinite(ctx.safetyFactor)
      ? Number(ctx.safetyFactor.toFixed(2))
      : 0;
  const vucHash = (ctx.vucHash ?? '').trim() || 'AWAITING_FORMAL_VUC';

  return {
    schema: 'parametrix.ecosystem-connector-dispatch.v1',
    connectorId: spec.id,
    connectorName: spec.name,
    category: spec.category,
    transport: spec.transport,
    monetizes: spec.monetizes,
    mcpEndpoint: `${baseUrl}/api/mcp`,
    recommendedMcpTool: spec.mcpTool,
    cadCaeCamContext: {
      partName,
      modelCode,
      segment,
      machineType,
      safetyFactor,
      cargoMassKg,
      vucHash,
    },
    commercialQuote: {
      commercialDisclosureBlocked: commercialBlocked,
      currency: 'BRL',
      batchQty,
      unitPriceBrl,
      batchTotalBrl,
      freightBrl,
    },
  };
}

export interface MobileConnectorBundleOptions {
  baseUrl?: string;
  packageId?: string;
  appName?: string;
  sha256Fingerprint?: string;
  mcpBearerTokenPlaceholder?: string;
  runtimeArch?: string;
  runtimePlatform?: string;
  freeRamGb?: number;
}

export interface RecursiveMobileEnvironmentPlan {
  profile: 'mobile-pwa-twa' | 'termux-proot-aarch64' | 'cloud-run-remote';
  nodeRequirement: string;
  termuxNodeGuard: string;
  recursiveStages: readonly string[];
  bootstrapCommand: string;
  ringBufferStrategy: string;
}

export interface MobileAppBundleArtifact {
  packageId: string;
  appName: string;
  shortName: string;
  baseUrl: string;
  manifestUrl: string;
  healthUrl: string;
  privacyUrl: string;
  keystoreStatus: 'CONFIGURED' | 'AWAITING_RELEASE_KEYSTORE_SHA256';
  keytoolCommand: string;
  bubblewrapCommand: string;
  twaManifest: Record<string, unknown>;
  capacitorConfig: Record<string, unknown>;
  assetLinks: Array<Record<string, unknown>>;
}

export interface ExternalConnectorOption {
  id: ConnectorClientTarget;
  title: string;
  subtitle: string;
  transport: string;
  endpointUrl: string;
  secondaryUrl?: string;
  configFilename: string;
  configJson: string;
  stepsPtBr: string[];
  curlVerify: string;
}

export interface UnifiedConnectorsBundle {
  schema: 'parametrix.mobile-connectors.v1';
  baseUrl: string;
  recursiveMobile: RecursiveMobileEnvironmentPlan;
  mobileApp: MobileAppBundleArtifact;
  connectors: Record<ConnectorClientTarget, ExternalConnectorOption>;
  ecosystemConnectorsCount: number;
  ecosystemConnectors: readonly EcosystemConnectorSpec[];
}

export function normalizeConnectorBaseUrl(rawUrl?: string): string {
  const fallback = 'https://parametrix-cad-studio.run.app';
  const trimmed = (rawUrl ?? '').trim();
  if (!trimmed) return fallback;
  const withScheme = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  return withScheme.replace(/\/+$/, '');
}

export function sanitizeAndroidPackageId(rawPkg?: string): string {
  const cleaned = (rawPkg ?? '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_.]/g, '');
  const segments = cleaned.split('.').filter((s) => /^[a-z][a-z0-9_]*$/.test(s));
  if (segments.length >= 2) {
    return segments.join('.');
  }
  return 'br.com.parametrix.studio';
}

export function normalizeSha256Fingerprint(rawFingerprint?: string): string | null {
  const clean = (rawFingerprint ?? '').trim().toUpperCase().replace(/[^A-F0-9:]/g, '');
  const hexOnly = clean.replace(/:/g, '');
  if (hexOnly.length !== 64) {
    return null;
  }
  const pairs: string[] = [];
  for (let i = 0; i < 64; i += 2) {
    pairs.push(hexOnly.slice(i, i + 2));
  }
  return pairs.join(':');
}

export function buildRecursiveMobileEnvironment(
  opts: Pick<MobileConnectorBundleOptions, 'runtimeArch' | 'runtimePlatform' | 'freeRamGb'> = {}
): RecursiveMobileEnvironmentPlan {
  const arch = (opts.runtimeArch ?? 'arm64').toLowerCase();
  const platform = (opts.runtimePlatform ?? 'android').toLowerCase();
  const freeRamGb = typeof opts.freeRamGb === 'number' && Number.isFinite(opts.freeRamGb) ? opts.freeRamGb : 4;
  const profile: RecursiveMobileEnvironmentPlan['profile'] =
    platform.includes('android') || arch.includes('arm64') || arch.includes('aarch64')
      ? 'termux-proot-aarch64'
      : freeRamGb <= 6
        ? 'mobile-pwa-twa'
        : 'cloud-run-remote';

  return {
    profile,
    nodeRequirement: '>=22.0.0 (/usr/local/node22/bin/node em proot Debian aarch64; CI em 24.15.0)',
    termuxNodeGuard: 'export PATH=/usr/local/node22/bin:/usr/bin:/usr/local/bin:$PATH',
    recursiveStages: [
      '1. onboard (validar Node >=22 + RAM + disco)',
      '2. lint (tsc --noEmit estrito)',
      '3. vitest --coverage (100% lines/functions/branches/statements)',
      '4. audit:cad (59/59 invariantes CAD/CAE/CAM/PLM)',
      '5. vite build (PWA + Service Worker offline)',
      '6. app:mobile (manifesto TWA/Capacitor + conectores Claude/Manus/GPT/App + 20 ecossistema)',
      '7. vuc:proof (SHA-256 + Ed25519 + healthcheck /health)',
    ],
    bootstrapCommand:
      'export PATH=/usr/local/node22/bin:/usr/bin:/usr/local/bin:$PATH && npm run onboard && npm run app:mobile && npm run ci',
    ringBufferStrategy:
      freeRamGb <= 4
        ? 'Mobile-Lite (128 slots Float64, off-thread bridge e Firestore + SQLite local)'
        : 'Adaptive-Mobile (512 slots Float64, relay /ws + Sync Firestore/Drive)',
  };
}

export function buildMobileAppBundle(opts: MobileConnectorBundleOptions = {}): MobileAppBundleArtifact {
  const baseUrl = normalizeConnectorBaseUrl(opts.baseUrl);
  const packageId = sanitizeAndroidPackageId(opts.packageId);
  const appName = (opts.appName ?? '').trim() || 'ParametrIX CAD Studio';
  const shortName = appName.slice(0, 12);
  const parsedOrigin = new URL(baseUrl);
  const validSha256 = normalizeSha256Fingerprint(opts.sha256Fingerprint);

  const assetLinks: Array<Record<string, unknown>> = validSha256
    ? [
        {
          relation: ['delegate_permission/common.handle_all_urls'],
          target: {
            namespace: 'android_app',
            package_name: packageId,
            sha256_cert_fingerprints: [validSha256],
          },
        },
      ]
    : [];

  const twaManifest = {
    packageId,
    host: parsedOrigin.host,
    name: appName,
    launcherName: shortName,
    display: 'standalone',
    themeColor: '#05070B',
    themeColorDark: '#05070B',
    navigationColor: '#05070B',
    navigationColorDark: '#05070B',
    backgroundColor: '#05070B',
    enableNotifications: true,
    startUrl: '/',
    iconUrl: `${baseUrl}/pwa-512x512.png`,
    maskableIconUrl: `${baseUrl}/pwa-maskable-512x512.png`,
    monochromeIconUrl: `${baseUrl}/pwa-192x192.png`,
    webManifestUrl: `${baseUrl}/manifest.webmanifest`,
    shortcuts: [
      {
        name: 'Editor 3D CAD',
        shortName: 'Editor 3D',
        url: `${baseUrl}/?tab=viewport`,
        chosenIconUrl: `${baseUrl}/pwa-192x192.png`,
      },
      {
        name: 'Conectores MCP',
        shortName: 'MCP & App',
        url: `${baseUrl}/?tab=mcp`,
        chosenIconUrl: `${baseUrl}/pwa-192x192.png`,
      },
    ],
    fallbackType: 'customtabs',
    orientation: 'any',
    appVersionName: '1.0.0',
    appVersionCode: 1,
    signingKey: {
      path: './android-release.keystore',
      alias: 'parametrix-release',
    },
  };

  const capacitorConfig = {
    appId: packageId,
    appName,
    webDir: 'dist',
    server: {
      url: baseUrl,
      cleartext: parsedOrigin.protocol === 'http:',
      androidScheme: parsedOrigin.protocol === 'http:' ? 'http' : 'https',
    },
    android: {
      allowMixedContent: false,
      captureInput: true,
    },
  };

  return {
    packageId,
    appName,
    shortName,
    baseUrl,
    manifestUrl: `${baseUrl}/manifest.webmanifest`,
    healthUrl: `${baseUrl}/health`,
    privacyUrl: `${baseUrl}/privacy`,
    keystoreStatus: validSha256 ? 'CONFIGURED' : 'AWAITING_RELEASE_KEYSTORE_SHA256',
    keytoolCommand:
      'keytool -genkey -v -keystore android-release.keystore -alias parametrix-release -keyalg RSA -keysize 2048 -validity 10000 && keytool -list -v -keystore android-release.keystore -alias parametrix-release',
    bubblewrapCommand: `npx @bubblewrap/cli init --manifest=${baseUrl}/manifest.webmanifest && npx @bubblewrap/cli build`,
    twaManifest,
    capacitorConfig,
    assetLinks,
  };
}

export function buildUnifiedConnectorsBundle(opts: MobileConnectorBundleOptions = {}): UnifiedConnectorsBundle {
  const baseUrl = normalizeConnectorBaseUrl(opts.baseUrl);
  const authPlaceholder = (opts.mcpBearerTokenPlaceholder ?? '').trim() || '<PARAMETRIX_MCP_TOKEN>';
  const recursiveMobile = buildRecursiveMobileEnvironment(opts);
  const mobileApp = buildMobileAppBundle({ ...opts, baseUrl });

  const claudeConfig = {
    remoteConnector: {
      name: 'ParametrIX CAD/CAM/VUC',
      url: `${baseUrl}/api/mcp`,
      transport: 'http-jsonrpc-2.0',
      headers: {
        Authorization: `Bearer ${authPlaceholder}`,
      },
    },
    mcpServers: {
      parametrix: {
        command: 'npx',
        args: ['-y', 'mcp-remote', `${baseUrl}/api/mcp`],
        env: {
          PARAMETRIX_URL: baseUrl,
        },
      },
      'parametrix-stdio-local': {
        command: 'python3',
        args: ['scripts/hermes/parametrix_mcp_stdio.py'],
        env: {
          PARAMETRIX_URL: baseUrl,
        },
      },
    },
  };

  const manusConfig = {
    mcpServers: {
      parametrix: {
        transport: 'streamable-http',
        url: `${baseUrl}/api/mcp`,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authPlaceholder}`,
        },
        toolsDiscovery: `${baseUrl}/api/agent/onboarding`,
        llmBriefingEndpoint: `${baseUrl}/api/cad/llm-briefing`,
        vucVerifyEndpoint: `${baseUrl}/api/vuc/formal-verify`,
      },
    },
  };

  const gptConfig = {
    customGptAction: {
      schemaFormat: 'OpenAPI 3.0.3',
      schemaUrl: `${baseUrl}/api/openapi.json`,
      aiPluginManifestUrl: `${baseUrl}/.well-known/ai-plugin.json`,
      privacyPolicyUrl: `${baseUrl}/privacy`,
      recommendedOperations: [
        'cadInspectLlmBriefing',
        'executeMcpJsonRpc',
        'submitCamService',
        'runMultiphysicsCae',
        'certifyCamOperation',
        'generateFormalVucProof',
      ],
    },
    developerModeMcp: {
      serverLabel: 'parametrix_cad_studio',
      serverUrl: `${baseUrl}/api/mcp`,
      allowedTools: [
        'cad_inspect_ipt_step_briefing',
        'cad_get_bbox',
        'cad_run_structural_fea',
        'cad_evaluate_nurbs_metrics',
        'cad_get_scoobiii_vuc_proof',
      ],
    },
  };

  const appConfig = {
    pwaManifestUrl: mobileApp.manifestUrl,
    healthcheckUrl: mobileApp.healthUrl,
    assetLinksUrl: `${baseUrl}/.well-known/assetlinks.json`,
    keystoreStatus: mobileApp.keystoreStatus,
    twaManifest: mobileApp.twaManifest,
    capacitorConfig: mobileApp.capacitorConfig,
    inAppBridge: {
      windowGlobal: 'window.__PARAMETRIX_MCP__',
      websocketRelay: `${baseUrl.replace(/^http/i, 'ws')}/ws`,
      mobileProfile: recursiveMobile.profile,
    },
  };

  const connectors: Record<ConnectorClientTarget, ExternalConnectorOption> = {
    claude: {
      id: 'claude',
      title: 'Claude (App · Web · Desktop MCP)',
      subtitle: 'Custom Connector remoto MCP HTTP ou ponte STDIO para Claude Desktop',
      transport: 'MCP HTTP JSON-RPC 2.0 + mcp-remote / STDIO',
      endpointUrl: `${baseUrl}/api/mcp`,
      secondaryUrl: `${baseUrl}/api/agent/onboarding`,
      configFilename: 'claude_desktop_config.json',
      configJson: JSON.stringify(claudeConfig, null, 2),
      stepsPtBr: [
        'No app/web do Claude (Customize → Connectors), adicione Custom Connector com a URL MCP abaixo.',
        'No Claude Desktop, cole o bloco mcpServers em claude_desktop_config.json.',
        'Ao enviar .IPT ou .STEP, oriente o Claude a chamar cad_inspect_ipt_step_briefing primeiro.',
      ],
      curlVerify: `curl -fsS -X POST ${baseUrl}/api/mcp -H "Content-Type: application/json" -d '{"jsonrpc":"2.0","id":1,"method":"tools/list"}'`,
    },
    manus: {
      id: 'manus',
      title: 'Manus (Custom MCP Connector)',
      subtitle: 'Conector Streamable HTTP JSON-RPC 2.0 com descoberta de ferramentas CAD/CAM/VUC',
      transport: 'MCP Streamable HTTP / JSON-RPC 2.0',
      endpointUrl: `${baseUrl}/api/mcp`,
      secondaryUrl: `${baseUrl}/llms.txt`,
      configFilename: 'manus-mcp-connector.json',
      configJson: JSON.stringify(manusConfig, null, 2),
      stepsPtBr: [
        'No Manus (Settings → Connectors → Custom MCP), importe o JSON abaixo ou informe a URL MCP.',
        'Se ativar PARAMETRIX_MCP_TOKEN no servidor, substitua o Bearer token antes de salvar.',
        'Valide chamando tools/list e tools/call (cad_get_scoobiii_vuc_proof).',
      ],
      curlVerify: `curl -fsS -X POST ${baseUrl}/api/mcp -H "Content-Type: application/json" -d '{"jsonrpc":"2.0","id":2,"method":"tools/call","params":{"name":"cad_get_scoobiii_vuc_proof","arguments":{}}}'`,
    },
    gpt: {
      id: 'gpt',
      title: 'ChatGPT / GPT (Actions OpenAPI + MCP)',
      subtitle: 'Schema OpenAPI 3.0.3 com operationId para Custom GPTs + URL MCP Developer Mode',
      transport: 'OpenAPI 3.0.3 Actions + Remote MCP',
      endpointUrl: `${baseUrl}/api/openapi.json`,
      secondaryUrl: `${baseUrl}/.well-known/ai-plugin.json`,
      configFilename: 'chatgpt-gpt-connector.json',
      configJson: JSON.stringify(gptConfig, null, 2),
      stepsPtBr: [
        'Em Custom GPT → Create new action → Import from URL, cole o link /api/openapi.json.',
        'No ChatGPT Developer Mode (MCP), use a URL /api/mcp diretamente.',
        'Use /api/cad/llm-briefing para resumir binários .IPT/.STEP sem estourar o contexto do GPT.',
      ],
      curlVerify: `curl -fsS ${baseUrl}/api/openapi.json | head -c 400`,
    },
    app: {
      id: 'app',
      title: 'App Mobile (PWA · TWA Android · Recursivo)',
      subtitle: 'Manifesto instalável no celular, TWA Bubblewrap (.aab) e Capacitor',
      transport: 'PWA Workbox + TWA Digital Asset Links + WS /ws',
      endpointUrl: mobileApp.manifestUrl,
      secondaryUrl: mobileApp.healthUrl,
      configFilename: 'twa-manifest.json',
      configJson: JSON.stringify(appConfig, null, 2),
      stepsPtBr: [
        'No Android Chrome, toque em Instalar App no menu mobile (ou Adicionar à tela inicial).',
        'Para gerar .aab da Play Store, rode keytool (keystore real), gere SHA-256 e rode Bubblewrap.',
        'No Termux mobile, rode npm run app:mobile && npm run onboard && npm run ci para loop recursivo.',
      ],
      curlVerify: `curl -fsS ${baseUrl}/health`,
    },
  };

  return {
    schema: 'parametrix.mobile-connectors.v1',
    baseUrl,
    recursiveMobile,
    mobileApp,
    connectors,
    ecosystemConnectorsCount: ECOSYSTEM_20_CONNECTORS.length,
    ecosystemConnectors: ECOSYSTEM_20_CONNECTORS,
  };
}

