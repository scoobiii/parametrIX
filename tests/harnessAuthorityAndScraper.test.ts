import { describe, expect, it } from 'vitest';
import {
  HARNESS_GEMINI_FUNCTION_DECLARATIONS,
  SEEDED_GEMINI_GRABCAD_HALLUCINATION,
  buildHarnessAuthoritySystemInstruction,
  detectExternalCadScrapeIntent,
  detectLlmHallucinationOrRefusal,
  formatAuthoritativeHarnessSummary,
  trajectoryToToolCallLog,
  type ExternalScrapeTrace,
  type HarnessToolCallLogEntry,
} from '../src/kernel/harnessAuthorityGuard';
import {
  extractDuckDuckGoHtmlGrabCadLinks,
  extractGrabCadHtmlLinks,
  scrapeExternalCadCatalog,
} from '../src/server/externalScraper';
import { ParametrixSqliteStore } from '../src/server/sqliteStore';
import {
  executeQwenSimpleToolHarness,
  listHarnessDynamicProjects,
  matchDynamicProjectFromPrompt,
} from '../src/kernel/qwenSimpleToolHarness';

describe('Harness Authority Guard & Hallucination Audit Registry', () => {
  it('seeds the exact INC-GEMINI-20261212-GRABCAD incident and exposes Gemini FunctionDeclarations', () => {
    expect(SEEDED_GEMINI_GRABCAD_HALLUCINATION.incidentCode).toBe('INC-GEMINI-20261212-GRABCAD');
    expect(SEEDED_GEMINI_GRABCAD_HALLUCINATION.userEmail).toBe('marcosdutradasilva9@gmail.com');
    expect(SEEDED_GEMINI_GRABCAD_HALLUCINATION.violationType).toBe('UNAUTHORIZED_CAPABILITY_REFUSAL');
    expect(HARNESS_GEMINI_FUNCTION_DECLARATIONS.map((d) => d.name)).toEqual([
      'grabcad_scrape_search',
      'cad_mcp_dispatch',
      'deliver_to_user_account',
    ]);
  });

  it('detects GrabCAD scrape intents, explicit URLs, and fallback query behavior', () => {
    const gcIntent = detectExternalCadScrapeIntent(
      'Liste rockshox suspension no grabcad escolha a melhor'
    );
    expect(gcIntent.wantsScrape).toBe(true);
    expect(gcIntent.wantsTopThree).toBe(true);
    expect(gcIntent.wantsChooseBest).toBe(true);
    expect(gcIntent.searchQuery).toContain('rockshox');

    const naturalLanguageIntent = detectExternalCadScrapeIntent(
      'e baixe abra suspa rockshox site'
    );
    expect(naturalLanguageIntent.searchQuery).toBe('rockshox suspension fork');
    expect(naturalLanguageIntent.searchQuery).not.toMatch(/baixe|abra|site|suspa/);

    const gcFallbackQuery = detectExternalCadScrapeIntent('grabcad');
    expect(gcFallbackQuery.wantsScrape).toBe(true);
    expect(gcFallbackQuery.searchQuery).toBe('rockshox suspension fork');

    const explicitUrlIntent = detectExternalCadScrapeIntent(
      'importar modelo https://grabcad.com/library/rockshox-boxxer-1 na minha conta'
    );
    expect(explicitUrlIntent.wantsScrape).toBe(true);
    expect(explicitUrlIntent.wantsImportOrDeliver).toBe(true);
    expect(explicitUrlIntent.explicitUrls).toEqual([
      'https://grabcad.com/library/rockshox-boxxer-1',
    ]);

    const verbAssetIntent = detectExternalCadScrapeIntent('buscar arquivo step engrenagem');
    expect(verbAssetIntent.wantsScrape).toBe(true);
    expect(verbAssetIntent.searchQuery).toContain('step');

    const suspaIntent = detectExternalCadScrapeIntent(
      'Escolha e baixe abra a melhor suspa rockshox do site grabcad'
    );
    expect(suspaIntent.wantsScrape).toBe(true);
    expect(suspaIntent.wantsChooseBest).toBe(true);
    expect(suspaIntent.wantsImportOrDeliver).toBe(true);
    expect(suspaIntent.searchQuery).toBe('suspension fork rockshox');

    const plainIntent = detectExternalCadScrapeIntent('   ');
    expect(plainIntent.wantsScrape).toBe(false);
    expect(plainIntent.searchQuery).toBe('');
  });

  it('detects unauthorized refusals, ungrounded download claims, and passes valid grounded text', () => {
    expect(
      detectLlmHallucinationOrRefusal({
        llmText: '   ',
        executedToolsCount: 2,
        hasExternalScrape: true,
        provider: 'gemini',
        model: 'gemini-4-hydrogen',
        prompt: 'Liste rockshox',
      }).detected
    ).toBe(false);

    const refusalAudit = detectLlmHallucinationOrRefusal({
      llmText:
        'Não é possível buscar ou baixar modelos diretamente do GrabCAD por este comando.',
      executedToolsCount: 2,
      hasExternalScrape: true,
      provider: 'gemini',
      model: 'gemini-4-hydrogen',
      prompt: 'Liste rockshox suspension no grabcad escolha a melhor',
      userEmail: 'marcosdutradasilva9@gmail.com',
    });
    expect(refusalAudit.detected).toBe(true);
    expect(refusalAudit.incident?.violationType).toBe('UNAUTHORIZED_CAPABILITY_REFUSAL');
    expect(refusalAudit.incident?.userEmail).toBe('marcosdutradasilva9@gmail.com');

    const fabricatedAudit = detectLlmHallucinationOrRefusal({
      llmText: 'Baixei o arquivo .step completo direto do GrabCAD para sua pasta.',
      executedToolsCount: 1,
      hasExternalScrape: true,
      directCadDownloaded: false,
      provider: 'qwen',
      model: 'qwen-0.6b',
      prompt: 'buscar no grabcad',
      userEmail: null,
    });
    expect(fabricatedAudit.detected).toBe(true);
    expect(fabricatedAudit.incident?.violationType).toBe('UNGROUNDED_CLAIM');
    expect(fabricatedAudit.incident?.userEmail).toBe('offline-sqlite');

    const cleanAudit = detectLlmHallucinationOrRefusal({
      llmText: 'Top 3 referências encontradas e entregues na sua conta.',
      executedToolsCount: 2,
      hasExternalScrape: true,
      directCadDownloaded: true,
      provider: 'gemini',
      model: 'gemini-4-hydrogen',
      prompt: 'Liste rockshox',
    });
    expect(cleanAudit.detected).toBe(false);
    expect(cleanAudit.incident).toBeNull();
  });

  it('maps trajectories to tool call logs, builds authoritative system instructions, and formats summaries across all provenance branches', () => {
    const log = trajectoryToToolCallLog(
      [
        {
          stepIndex: 1,
          phase: 'CONTEXTO',
          toolName: 'harness_bind_layer_project',
          args: { layer: 'cad' },
          resultSummary: 'Camada CAD vinculada.',
          durationMs: 1,
          status: 'ok',
        },
        {
          stepIndex: 2,
          phase: 'CONTEXTO',
          toolName: 'grabcad_scrape_search',
          args: {},
          resultSummary: 'Raspagem executada.',
          durationMs: 12,
          status: 'ok',
        },
        {
          stepIndex: 3,
          phase: 'VUC_NOTARIO',
          toolName: 'cad_mcp_evaluate',
          args: { triangles: 4896 },
          resultSummary: 'NURBS avaliado.',
          durationMs: 4,
          status: 'ok',
        },
        {
          stepIndex: 4,
          phase: 'VUC_NOTARIO',
          toolName: 'deliver_to_user_account',
          args: { recordKey: 'rec-1' },
          resultSummary: 'Entregue na conta.',
          durationMs: 2,
          status: 'ok',
        },
        {
          stepIndex: 5,
          phase: 'KERNEL',
          toolName: 'frontier_gemini_refine',
          args: { model: 'gemini-4-hydrogen' },
          resultSummary: 'Subordinado concluído.',
          durationMs: 10,
          status: 'info',
        },
      ],
      'marcosdutradasilva9@gmail.com'
    );
    expect(log.map((e) => e.authority)).toEqual([
      'HARNESS',
      'EXTERNAL_SCRAPER',
      'MCP_CLIENT',
      'USER_ACCOUNT',
      'LLM_SUBORDINATE',
    ]);
    expect(log[1].argsSummary).toBe('conta=marcosdutradasilva9@gmail.com');

    const logAnon = trajectoryToToolCallLog([
      {
        stepIndex: 1,
        phase: 'CONTEXTO',
        toolName: 'custom_step',
        args: {},
        resultSummary: 'ok',
        durationMs: 1,
        status: 'ok',
      },
    ]);
    expect(logAnon[0].argsSummary).toBe('contexto=ativo');

    const traceLive: ExternalScrapeTrace = {
      requested: true,
      query: 'rockshox',
      targetUrls: ['https://grabcad.com/library?query=rockshox'],
      httpStatuses: [{ url: 'https://grabcad.com/library?query=rockshox', status: 200, note: 'OK' }],
      provenance: 'live-grabcad-http',
      blockedByRemoteAuth: false,
      candidates: [
        {
          rank: 1,
          title: 'RockShox BoXXer Fork',
          url: 'https://grabcad.com/library/rockshox-boxxer-1',
          source: 'grabcad-live',
          detectedFormats: ['STEP'],
          selected: true,
        },
        {
          rank: 2,
          title: 'Fork Lower Leg',
          url: 'https://grabcad.com/library/fork-lower-2',
          source: 'grabcad-live',
          detectedFormats: [],
          selected: false,
        },
      ],
      chosenCandidate: {
        rank: 1,
        title: 'RockShox BoXXer Fork',
        url: 'https://grabcad.com/library/rockshox-boxxer-1',
        source: 'grabcad-live',
        detectedFormats: ['STEP'],
        selected: true,
      },
      directCadDownloaded: false,
      diagnosticSummary: 'Raspagem live ok.',
      executedAtIso: '2026-12-12T10:00:00.000Z',
    };

    const sysWithTrace = buildHarnessAuthoritySystemInstruction({
      layer: 'cad',
      projectTitle: 'RockShox BoXXer',
      userEmail: 'marcosdutradasilva9@gmail.com',
      scrapeTrace: traceLive,
      executedTools: log as HarnessToolCallLogEntry[],
      baseReply: 'Base deterministic reply.',
    });
    expect(sysWithTrace).toContain('IDENTIDADE E HIERARQUIA ESTRITA');
    expect(sysWithTrace).toContain('RockShox BoXXer Fork');
    expect(sysWithTrace).toContain('marcosdutradasilva9@gmail.com');

    const sysWithoutTrace = buildHarnessAuthoritySystemInstruction({
      layer: 'cam',
      projectTitle: 'Gear M2',
      userEmail: null,
      scrapeTrace: {
        ...traceLive,
        candidates: [
          {
            rank: 1,
            title: 'No format item',
            url: 'https://grabcad.com/library/item-1',
            source: 'grabcad-live',
            detectedFormats: [],
            selected: false,
          },
        ],
        chosenCandidate: null,
      },
      executedTools: logAnon,
      baseReply: 'Base CAM',
    });
    expect(sysWithoutTrace).toContain('Nenhum candidato selecionado.');

    const sysNoScrape = buildHarnessAuthoritySystemInstruction({
      layer: 'cae',
      projectTitle: 'Flange',
      scrapeTrace: null,
      executedTools: logAnon,
      baseReply: 'Base CAE',
    });
    expect(sysNoScrape).toContain('Nenhuma raspagem externa solicitada');

    const formattedBlocked = formatAuthoritativeHarnessSummary({
      baseReply: 'Base CAD.',
      userEmail: 'marcosdutradasilva9@gmail.com',
      scrapeTrace: traceLive,
      toolCallLog: log,
      llmText: 'Ignored hallucination',
      llmHallucinationBlocked: true,
      hallucinationIncidentCode: 'INC-TEST',
      modelLabel: 'gemini-4-hydrogen',
      deliveredRecordKey: 'harness-cad-1',
    });
    expect(formattedBlocked).toContain('★ ESCOLHIDO');
    expect(formattedBlocked).toContain('Entrega na Conta marcosdutradasilva9@gmail.com');
    expect(formattedBlocked).toContain('Guardrail Harness · Alucinação gemini-4-hydrogen bloqueada');

    const formattedDdg = formatAuthoritativeHarnessSummary({
      baseReply: 'Base DDG.',
      scrapeTrace: { ...traceLive, provenance: 'live-duckduckgo-index', diagnosticSummary: '' },
      toolCallLog: log,
      llmText: 'Confirmado via DDG.',
      llmHallucinationBlocked: false,
    });
    expect(formattedDdg).toContain('Índice Web ao vivo (GrabCAD via DuckDuckGo)');
    expect(formattedDdg).toContain('[LLM]: Confirmado via DDG.');

    const formattedFallback = formatAuthoritativeHarnessSummary({
      baseReply: 'Base Fallback.',
      userEmail: 'marcosdutradasilva9@gmail.com',
      scrapeTrace: { ...traceLive, provenance: 'protected-catalog-fallback' },
      toolCallLog: log,
      llmText: 'Validado com auth Google.',
      llmHallucinationBlocked: false,
      hallucinationIncidentCode: null,
    });
    expect(formattedFallback).toContain('Catálogo GrabCAD + Guardrail Proteção Bot');
    expect(formattedFallback).toContain('Auth Google: marcosdutradasilva9@gmail.com');

    const formattedBlockedDefaultLabel = formatAuthoritativeHarnessSummary({
      baseReply: 'Base.',
      toolCallLog: log,
      llmHallucinationBlocked: true,
    });
    expect(formattedBlockedDefaultLabel).toContain('Alucinação LLM bloqueada (AUDIT)');

    const formattedNoLlmText = formatAuthoritativeHarnessSummary({
      baseReply: 'Somente kernel.',
      toolCallLog: log,
      llmText: null,
      llmHallucinationBlocked: false,
    });
    expect(formattedNoLlmText).toContain('Somente kernel.');

    const formattedBlankLlmText = formatAuthoritativeHarnessSummary({
      baseReply: 'Somente kernel branco.',
      toolCallLog: log,
      llmText: '   ',
      llmHallucinationBlocked: false,
    });
    expect(formattedBlankLlmText).toContain('Somente kernel branco.');
  });
});

describe('External GrabCAD & DuckDuckGo CAD Scraper', () => {
  it('parses GrabCAD library links and DuckDuckGo redirect links while filtering category/tag/internal URLs', () => {
    const gcHtml = `
      <div>
        <a href="/library/category/sports">Category</a>
        <a href="/library/tag/mtb">Tag</a>
        <a href="/library/software/solidworks">SW</a>
        <a href="/library">Lib</a>
        <a href="/library/rockshox-boxxer-ultimate-275-1">RockShox BoXXer Ultimate 275 <span>STEP STL</span></a>
        <a href="/library/rockshox-boxxer-ultimate-275-1">Duplicate</a>
        <a href="https://grabcad.com/library/fox-40-downhill-fork-2">ab</a>
      </div>
    `;
    const gcLinks = extractGrabCadHtmlLinks(gcHtml);
    expect(gcLinks).toHaveLength(2);
    expect(gcLinks[0].formats).toContain('STEP');
    expect(gcLinks[1].title).toBe('fox 40 downhill fork');

    const ddgHtml = `
      <a href="//duckduckgo.com/l/?uddg=https%3A%2F%2Fgrabcad.com%2Flibrary%2Frockshox-pike-fork-99">RockShox Pike Fork STL</a>
      <a href="//duckduckgo.com/l/?uddg=https%3A%2F%2Fgrabcad.com%2Flibrary%2Frockshox-pike-fork-99">Duplicate</a>
      <a href="https://grabcad.com/library/marzocchi-bomber-58"></a>
      <a href="https://grabcad.com/library/category/cycling">Skip Cat</a>
      <a href="http://127.0.0.1/library/grabcad.com/library/evil">Skip SSRF</a>
      <a href="//grabcad.com/library/ohlins-dh38-fork">Ohlins DH38 Fork</a>
      <a href="https://example.com/?x=grabcad.com/library/fake">Not GrabCAD host</a>
    `;
    const ddgLinks = extractDuckDuckGoHtmlGrabCadLinks(ddgHtml);
    expect(ddgLinks.length).toBe(3);
    expect(ddgLinks[0].url).toBe('https://grabcad.com/library/rockshox-pike-fork-99');
    expect(ddgLinks[1].title).toBe('marzocchi bomber 58');

    const ddgMalformed = `<a href="::grabcad.com/library/bad-url">Bad</a>`;
    expect(extractDuckDuckGoHtmlGrabCadLinks(ddgMalformed)).toEqual([]);
  });

  it('scrapes live GrabCAD HTML when public search responds HTTP 200', async () => {
    const noopJson = async () => ({});
    const trace = await scrapeExternalCadCatalog({
      query: '   ',
      maxCandidates: 2,
      fetcher: async (url) => {
        if (url.startsWith('https://grabcad.com/library?')) {
          return {
            ok: true,
            status: 200,
            json: noopJson,
            text: async () =>
              `<a href="/library/rockshox-boxxer-fork-1">RockShox BoXXer Fork STEP</a>` +
              `<a href="/library/rockshox-lyrik-fork-2">RockShox Lyrik Fork</a>` +
              `<a href="/library/generic-bolt-3">Generic Bolt</a>`,
          };
        }
        return { ok: true, status: 200, json: noopJson, text: async () => '' };
      },
    });
    expect(trace.provenance).toBe('live-grabcad-http');
    expect(trace.candidates).toHaveLength(2);
    expect(trace.chosenCandidate?.selected).toBe(true);
    expect(trace.blockedByRemoteAuth).toBe(false);
  });

  it('does not select unrelated SUSPA gas springs as a RockShox suspension fork', async () => {
    const noopJson = async () => ({});
    const trace = await scrapeExternalCadCatalog({
      query: 'rockshox suspension fork',
      maxCandidates: 2,
      fetcher: async (url) => {
        if (url.startsWith('https://grabcad.com/library?')) {
          return { ok: false, status: 403, json: noopJson, text: async () => 'Cloudflare' };
        }
        return {
          ok: true, status: 200, json: noopJson,
          text: async () =>
            '<a href="https://grabcad.com/library/lockable-gas-spring-suspa-1">Lockable Gas Spring Suspa</a>' +
            '<a href="https://grabcad.com/library/suspa-suflexside-release-head-1">Suspa SuflexSide Release Head</a>',
        };
      },
    });
    expect(trace.provenance).toBe('live-duckduckgo-index');
    expect(trace.candidates).toHaveLength(2);
    expect(trace.chosenCandidate).toBeNull();
    expect(trace.candidates.every((candidate) => !candidate.selected)).toBe(true);
    expect(trace.diagnosticSummary).toContain('Nenhum candidato passou');
  });

  it('requires the requested RockShox BoXXer identity before selecting a GrabCAD candidate', async () => {
    const noopJson = async () => ({});
    const trace = await scrapeExternalCadCatalog({
      query: 'rockshox boxxer suspension fork',
      maxCandidates: 2,
      fetcher: async (url) => {
        if (url.startsWith('https://grabcad.com/library?')) {
          return { ok: false, status: 403, json: noopJson, text: async () => 'Cloudflare' };
        }
        return {
          ok: true, status: 200, json: noopJson,
          text: async () =>
            '<a href="https://grabcad.com/library/fox-40-downhill-fork-1">Fox 40 Downhill Fork</a>' +
            '<a href="https://grabcad.com/library/rockshox-boxxer-ultimate-275-2">RockShox BoXXer Ultimate 27.5 Fork</a>',
        };
      },
    });
    expect(trace.chosenCandidate?.title).toContain('RockShox BoXXer');
    expect(trace.candidates.filter((candidate) => candidate.selected)).toHaveLength(1);
  });

  it('cascades to DuckDuckGo HTML index when GrabCAD challenges with 403/Cloudflare, and handles explicit URLs + fallback', async () => {
    const noopJson = async () => ({});
    const traceDdg = await scrapeExternalCadCatalog({
      query: 'rockshox suspension',
      maxCandidates: 3,
      explicitUrls: [
        'https://cdn.example.com/rockshox.step',
        'https://grabcad.com/library/auth-locked-model',
        'not-a-valid-url',
      ],
      fetcher: async (url) => {
        if (url === 'https://cdn.example.com/rockshox.step') {
          return {
            ok: true,
            status: 200,
            json: noopJson,
            text: async () => 'ISO-10303-21; RockShox BoXXer STEP',
          };
        }
        if (url === 'https://grabcad.com/library/auth-locked-model') {
          return { ok: false, status: 403, json: noopJson, text: async () => 'Sign in required' };
        }
        if (url.startsWith('https://grabcad.com/library?')) {
          return {
            ok: false,
            status: 403,
            json: noopJson,
            text: async () => 'cf-browser-verification',
          };
        }
        if (url.startsWith('https://html.duckduckgo.com/html/')) {
          return {
            ok: true,
            status: 200,
            json: noopJson,
            text: async () =>
              `<a href="https://grabcad.com/library/rockshox-sid-1">RockShox SID Fork</a>` +
              `<a href="https://grabcad.com/library/fox-38-fork-2">Fox 38 Fork IGES</a>`,
          };
        }
        return { ok: false, status: 404, json: noopJson, text: async () => '' };
      },
    });
    expect(traceDdg.provenance).toBe('live-grabcad-http');
    expect(traceDdg.directCadDownloaded).toBe(true);
    expect(traceDdg.blockedByRemoteAuth).toBe(true);

    // Pure DuckDuckGo provenance (no explicit URLs, GrabCAD 200 empty links -> DDG ok)
    const tracePureDdg = await scrapeExternalCadCatalog({
      query: 'rockshox suspension',
      maxCandidates: 2,
      fetcher: async (url) => {
        if (url.startsWith('https://grabcad.com/library?')) {
          return {
            ok: true,
            status: undefined as unknown as number,
            json: noopJson,
            text: async () => '<html>No links</html>',
          };
        }
        return {
          ok: true,
          status: undefined as unknown as number,
          json: noopJson,
          text: async () =>
            `<a href="https://grabcad.com/library/rockshox-zeb-1">RockShox ZEB Ultimate</a>` +
            `<a href="https://grabcad.com/library/fox-float-2">Fox Float X</a>` +
            `<a href="https://grabcad.com/library/ohlins-ttx-3">Ohlins TTX</a>`,
        };
      },
    });
    expect(tracePureDdg.provenance).toBe('live-duckduckgo-index');
    expect(tracePureDdg.candidates).toHaveLength(2);
    expect(tracePureDdg.chosenCandidate?.title).toContain('RockShox');

    // Brand fidelity: RockShox fork must outrank SUSPA gas spring and hand-powered fan
    const traceBrandFidelity = await scrapeExternalCadCatalog({
      query: 'suspension fork rockshox',
      maxCandidates: 3,
      fetcher: async (url) => {
        if (url.startsWith('https://grabcad.com/library?')) {
          return { ok: false, status: 403, json: noopJson, text: async () => 'cf-browser-verification' };
        }
        return {
          ok: true,
          status: 200,
          json: noopJson,
          text: async () =>
            `<a href="https://grabcad.com/library/lockable-gas-spring-suspa-1">Lockable Gas Spring Suspa</a>` +
            `<a href="https://grabcad.com/library/hand-powered-fan-1">Free CAD Designs</a>` +
            `<a href="https://grabcad.com/library/rockshox-boxxer-fork-1">RockShox BoXXer Downhill Fork</a>`,
        };
      },
    });
    expect(traceBrandFidelity.chosenCandidate?.url).toBe('https://grabcad.com/library/rockshox-boxxer-fork-1');

    // Rejection gate: when zero candidates match requested brand, chosenCandidate MUST be null
    const traceRejectIncompatible = await scrapeExternalCadCatalog({
      query: 'suspension fork rockshox',
      maxCandidates: 2,
      fetcher: async (url) => {
        if (url.startsWith('https://grabcad.com/library?')) {
          return { ok: false, status: 403, json: noopJson, text: async () => 'cf-browser-verification' };
        }
        return {
          ok: true,
          status: 200,
          json: noopJson,
          text: async () =>
            `<a href="https://grabcad.com/library/lockable-gas-spring-suspa-1">Lockable Gas Spring Suspa</a>` +
            `<a href="https://grabcad.com/library/hand-powered-fan-1">Hand Powered Fan</a>`,
        };
      },
    });
    expect(traceRejectIncompatible.chosenCandidate).toBeNull();
    expect(traceRejectIncompatible.candidates.every((c) => c.selected === false)).toBe(true);
    expect(traceRejectIncompatible.diagnosticSummary).toContain('falso positivo');

    // Full network error -> protected catalog fallback + default error statuses
    const traceOffline = await scrapeExternalCadCatalog({
      query: 'turbina',
      maxCandidates: 5,
      fetcher: async () => {
        throw new Error('ECONNREFUSED');
      },
    });
    expect(traceOffline.provenance).toBe('protected-catalog-fallback');
    expect(traceOffline.candidates).toHaveLength(5);

    const traceNonErrorThrow = await scrapeExternalCadCatalog({
      query: 'turbina',
      maxCandidates: 1,
      fetcher: async (url) => {
        if (url.startsWith('https://grabcad.com/library?')) {
          throw 'raw-grabcad-fail';
        }
        if (url.startsWith('https://html.duckduckgo.com/html/')) {
          throw 'raw-ddg-fail';
        }
        return { ok: false, status: 500, json: noopJson };
      },
    });
    expect(traceNonErrorThrow.provenance).toBe('protected-catalog-fallback');
    expect(traceNonErrorThrow.candidates).toHaveLength(1);
    expect(traceNonErrorThrow.httpStatuses[0].status).toBeNull();

    // Non-ok status without status code field on DDG & GrabCAD
    const traceFailStatus = await scrapeExternalCadCatalog({
      query: 'engrenagem',
      maxCandidates: 5,
      fetcher: async () => ({
        ok: false,
        json: noopJson,
      }),
    });
    expect(traceFailStatus.provenance).toBe('protected-catalog-fallback');
    expect(traceFailStatus.httpStatuses.every((h) => h.status === 500)).toBe(true);

    // Mixed live + ddg + catalog fallback ranking + duplicate URL dedup
    const traceMixed = await scrapeExternalCadCatalog({
      query: 'compressor',
      maxCandidates: 4,
      explicitUrls: [
        'https://cdn.example.com/custom-part.step',
        'https://grabcad.com/library/turbo-compressor-1',
      ],
      fetcher: async (url) => {
        if (url === 'https://cdn.example.com/custom-part.step') {
          return { ok: true, status: 200, json: noopJson, text: async () => 'STEP model' };
        }
        if (url === 'https://grabcad.com/library/turbo-compressor-1') {
          return { ok: true, status: 200, json: noopJson, text: async () => 'Turbo Compressor' };
        }
        if (url.startsWith('https://grabcad.com/library?')) {
          return {
            ok: true,
            status: 200,
            json: noopJson,
            text: async () => 'Just a moment... cf-browser-verification',
          };
        }
        if (url.startsWith('https://html.duckduckgo.com/html/')) {
          return {
            ok: true,
            status: 200,
            json: noopJson,
            text: async () =>
              `<a href="https://grabcad.com/library/turbo-compressor-1">Turbo Compressor</a>`,
          };
        }
        return { ok: false, status: 404, json: noopJson };
      },
    });
    expect(traceMixed.candidates).toHaveLength(4);
    expect(traceMixed.blockedByRemoteAuth).toBe(true);

    // Default fetcher + default maxCandidates (omitted options)
    const originalFetch = globalThis.fetch;
    globalThis.fetch = (async () => ({
      ok: false,
      status: 429,
      json: noopJson,
      text: async () => '',
    })) as unknown as typeof fetch;
    try {
      const defaultOptsTrace = await scrapeExternalCadCatalog({
        query: 'rockshox',
      });
      expect(defaultOptsTrace.candidates).toHaveLength(3);
      expect(defaultOptsTrace.blockedByRemoteAuth).toBe(true);
    } finally {
      globalThis.fetch = originalFetch;
    }
  });
});

describe('SQLite Hallucination Incidents & RockShox/GrabCAD Harness Matching', () => {
  it('seeds and persists hallucination incidents in SQLite with VUC audit ledger', () => {
    const store = new ParametrixSqliteStore(':memory:');
    const seeded = store.listHallucinationIncidents();
    expect(seeded.length).toBeGreaterThanOrEqual(1);
    expect(seeded[0].incidentCode).toBe('INC-GEMINI-20261212-GRABCAD');

    const extraAudit = detectLlmHallucinationOrRefusal({
      llmText: 'Não consigo buscar no GrabCAD.',
      executedToolsCount: 1,
      hasExternalScrape: true,
      provider: 'gemini',
      model: 'gemini-4-hydrogen',
      prompt: 'Liste rockshox',
      userEmail: 'tester@example.com',
    });
    expect(extraAudit.incident).not.toBeNull();
    store.recordHallucinationIncident(extraAudit.incident!);
    const after = store.listHallucinationIncidents(5);
    expect(after.some((r) => r.incidentCode === extraAudit.incident!.incidentCode)).toBe(true);
  });

  it('matches RockShox/suspension prompts to preset-dh-fork and produces toolCallLog on Harness execution', () => {
    const projects = listHarnessDynamicProjects();
    const matched = matchDynamicProjectFromPrompt(
      'Liste rockshox suspension no grabcad escolha a melhor',
      projects
    );
    expect(matched?.id).toBe('preset-dh-fork');

    const res = executeQwenSimpleToolHarness({
      layer: 'cad',
      prompt: 'escolha e importe uma referencia top 3 suspensao rockshox grabcad',
      engineId: 'gemini',
      projects,
      context: {
        activeProjectId: 'preset-gear-m2-z24',
        activeProjectTitle: 'Engrenagem M2 Z24',
        segment: 'industrial-cnc',
        partName: 'Engrenagem M2 Z24',
        triangleCount: 1536,
        volumeCm3: 42.5,
        machineType: 'cnc-5axis',
        batchQty: 10,
        marginPct: 28,
        taxRegime: 'presumido',
        vucHash: 'VUC-TEST',
      },
    });
    expect(res.authority).toBe('HARNESS');
    expect(res.activeProject.id).toBe('preset-dh-fork');
    expect(res.toolCallLog?.length).toBeGreaterThan(0);
    expect(res.trajectory.some((s) => s.toolName === 'grabcad_scrape_intent')).toBe(true);
  });
});
