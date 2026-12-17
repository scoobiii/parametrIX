import {
  type ExternalScrapeCandidate,
  type ExternalScrapeHttpAttempt,
  type ExternalScrapeTrace,
} from '../kernel/harnessAuthorityGuard';
import {
  GRABCAD_INDUSTRY_REFERENCES,
  LIBRARY_CATALOG_ITEMS,
} from '../kernel/libraryCatalog';
import {
  type FetchLike,
  inspectPublicCadUrl,
  isDisallowedExternalHost,
} from './hermesBridge';

const KNOWN_CAD_FORMAT_REGEX = /\b(STEP|STP|IGES|STL|OBJ|DXF|3DM|IPT|SOLIDWORKS|FUSION)\b/gi;

function decodeCleanText(raw: string): string {
  return raw
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/\s+/g, ' ')
    .trim();
}

function detectFormatsFromText(text: string): string[] {
  const hits = new Set<string>();
  const matches = text.match(KNOWN_CAD_FORMAT_REGEX) ?? [];
  for (const m of matches) {
    hits.add(m.toUpperCase());
  }
  return Array.from(hits);
}

function candidateSearchText(title: string, url: string): string {
  return (title + ' ' + url).toLowerCase();
}

function scoreCandidateRelevance(candidateText: string, query: string): number {
  const cleanText = candidateText.toLowerCase();
  const tokens = query.toLowerCase().split(/[^a-z0-9]+/).filter((t) => t.length >= 2);
  let score = 0;
  for (const tok of tokens) if (cleanText.includes(tok)) score += 3;
  if (/rockshox|boxxer|fox|ohlins|marzocchi|suspension|fork|garfo/i.test(cleanText)) score += 2;
  if (/step|stp|stl|iges|ipt/i.test(cleanText)) score += 1;
  return score;
}

function hasRequiredProductIdentity(candidateText: string, query: string): boolean {
  const identityTokens = query.toLowerCase().split(/[^a-z0-9]+/)
    .filter((token) => /^(rockshox|boxxer|fox|ohlins|marzocchi|domain|lyrik|pike|zeb|sid)$/.test(token));
  return identityTokens.length === 0 || identityTokens.every((token) => candidateText.includes(token));
}

export function extractGrabCadHtmlLinks(html: string): { title: string; url: string; formats: string[] }[] {
  const results: { title: string; url: string; formats: string[] }[] = [];
  const seen = new Set<string>();
  const anchorRegex = /<a[^>]+href=["']((?:https?:\/\/grabcad\.com)?\/library\/[a-z0-9][a-z0-9-]+(?:-[0-9]+)?)["'][^>]*>([\s\S]*?)<\/a>/gi;

  let match: RegExpExecArray | null = anchorRegex.exec(html);
  while (match !== null) {
    const rawHref = match[1];
    const fullUrl = rawHref.startsWith('http') ? rawHref : `https://grabcad.com${rawHref}`;
    if (!seen.has(fullUrl)) {
      seen.add(fullUrl);
      const slugTitle = decodeURIComponent(fullUrl.split('/').pop()!)
        .replace(/-\d+$/, '')
        .replace(/-/g, ' ');
      const innerText = decodeCleanText(match[2]);
      const title = innerText.length >= 4 ? innerText : slugTitle;
      const contextSlice = html.slice(match.index, Math.min(html.length, match.index + 500));
      results.push({
        title: title.slice(0, 140),
        url: fullUrl,
        formats: detectFormatsFromText(`${title} ${contextSlice}`),
      });
    }
    match = anchorRegex.exec(html);
  }
  return results;
}

export function extractDuckDuckGoHtmlGrabCadLinks(html: string): { title: string; url: string }[] {
  const results: { title: string; url: string }[] = [];
  const seen = new Set<string>();
  const ddgRegex = /<a[^>]+href=["']([^"']*(?:grabcad\.com(?:%2F|\/)library(?:%2F|\/)[a-z0-9-]+)[^"']*)["'][^>]*>([\s\S]*?)<\/a>/gi;

  let match: RegExpExecArray | null = ddgRegex.exec(html);
  while (match !== null) {
    let resolved = match[1];
    const uddgMatch = /[?&]uddg=([^&]+)/.exec(resolved);
    if (uddgMatch) {
      resolved = decodeURIComponent(uddgMatch[1]);
    } else if (resolved.startsWith('//')) {
      resolved = `https:${resolved}`;
    }
    try {
      const parsed = new URL(resolved);
      if (
        parsed.hostname.endsWith('grabcad.com') &&
        parsed.pathname.startsWith('/library/') &&
        !parsed.pathname.includes('/category/') &&
        !parsed.pathname.includes('/tag/') &&
        !isDisallowedExternalHost(parsed.hostname)
      ) {
        const cleanUrl = `${parsed.origin}${parsed.pathname}`;
        if (!seen.has(cleanUrl)) {
          seen.add(cleanUrl);
          const cleanTitle = decodeCleanText(match[2]);
          const fallbackTitle = cleanUrl.split('/').pop()!.replace(/-/g, ' ');
          results.push({
            title: (cleanTitle.length >= 4 ? cleanTitle : fallbackTitle).slice(0, 140),
            url: cleanUrl,
          });
        }
      }
    } catch {
      // Ignore malformed candidate hrefs
    }
    match = ddgRegex.exec(html);
  }
  return results;
}

export async function scrapeExternalCadCatalog(params: {
  query: string;
  maxCandidates?: number;
  explicitUrls?: string[];
  fetcher?: FetchLike;
}): Promise<ExternalScrapeTrace> {
  const cleanQuery = params.query.trim() || 'rockshox suspension fork';
  const maxCandidates = Math.max(1, Math.min(5, params.maxCandidates ?? 3));
  const fetchImpl: FetchLike = params.fetcher ?? (fetch as unknown as FetchLike);

  const targetUrls: string[] = [];
  const httpStatuses: ExternalScrapeHttpAttempt[] = [];
  const discovered: ExternalScrapeCandidate[] = [];
  const seenUrls = new Set<string>();
  let provenance: ExternalScrapeTrace['provenance'] = 'none';
  let blockedByRemoteAuth = false;
  let directCadDownloaded = false;

  const pushCandidate = (cand: Omit<ExternalScrapeCandidate, 'rank' | 'selected'>) => {
    if (seenUrls.has(cand.url)) return;
    seenUrls.add(cand.url);
    discovered.push({
      ...cand,
      rank: discovered.length + 1,
      selected: false,
    });
  };

  // 1) Inspect explicit URLs provided directly by user first
  for (const rawUrl of params.explicitUrls ?? []) {
    targetUrls.push(rawUrl);
    const inspected = await inspectPublicCadUrl({ url: rawUrl, fetcher: fetchImpl });
    httpStatuses.push({
      url: rawUrl,
      status: inspected.httpStatus ?? null,
      note: inspected.diagnosticNote,
    });
    if (inspected.status === 'direct-cad') {
      directCadDownloaded = true;
    }
    if (inspected.status === 'blocked-or-auth-required') {
      blockedByRemoteAuth = true;
    }
    if (inspected.status !== 'invalid-url') {
      pushCandidate({
        title: inspected.title,
        url: inspected.directCadUrl || inspected.url,
        source: 'grabcad-live',
        detectedFormats: inspected.detectedFormats,
        directCadUrl: inspected.directCadUrl,
        httpStatus: inspected.httpStatus,
      });
      provenance = 'live-grabcad-http';
    }
  }

  // 2) Live HTTP scrape against GrabCAD public search HTML
  const grabcadSearchUrl = `https://grabcad.com/library?utf8=%E2%9C%93&query=${encodeURIComponent(cleanQuery)}`;
  targetUrls.push(grabcadSearchUrl);
  try {
    const gcResp = await fetchImpl(grabcadSearchUrl, {
      signal: AbortSignal.timeout(4500),
      headers: {
        'User-Agent': 'Mozilla/5.0 (Linux; Android 14) ParametrixCadHarness/1.0',
        Accept: 'text/html,application/xhtml+xml,*/*',
      },
    });
    const gcStatus = gcResp.status ?? (gcResp.ok ? 200 : 500);
    const gcHtml = gcResp.text ? await gcResp.text() : '';
    const isBotChallenge =
      !gcResp.ok || /cf-browser-verification|Just a moment|Attention Required|Sign in required/i.test(gcHtml);

    if (isBotChallenge) {
      blockedByRemoteAuth = true;
      httpStatuses.push({
        url: grabcadSearchUrl,
        status: gcStatus,
        note: `GrabCAD retornou proteção/auth HTTP ${gcStatus}; acionando índice DuckDuckGo.`,
      });
    } else {
      const parsedLinks = extractGrabCadHtmlLinks(gcHtml);
      httpStatuses.push({
        url: grabcadSearchUrl,
        status: gcStatus,
        note: `GrabCAD HTTP ${gcStatus}: ${parsedLinks.length} candidato(s) extraído(s).`,
      });
      if (parsedLinks.length > 0) {
        provenance = 'live-grabcad-http';
        for (const link of parsedLinks.slice(0, maxCandidates)) {
          pushCandidate({
            title: link.title,
            url: link.url,
            source: 'grabcad-live',
            detectedFormats: link.formats,
            httpStatus: gcStatus,
          });
        }
      }
    }
  } catch (err) {
    httpStatuses.push({
      url: grabcadSearchUrl,
      status: null,
      note: `Erro de rede ao consultar GrabCAD: ${err instanceof Error ? err.message : String(err)}`,
    });
  }

  // 3) Cascade to DuckDuckGo HTML/API index for site:grabcad.com/library when fewer than maxCandidates
  if (discovered.length < maxCandidates) {
    const ddgHtmlUrl = `https://html.duckduckgo.com/html/?q=${encodeURIComponent(`site:grabcad.com/library ${cleanQuery}`)}`;
    targetUrls.push(ddgHtmlUrl);
    try {
      const ddgResp = await fetchImpl(ddgHtmlUrl, {
        signal: AbortSignal.timeout(4000),
        headers: {
          'User-Agent': 'ParametrixCadHarness/1.0',
          Accept: 'text/html,*/*',
        },
      });
      const ddgStatus = ddgResp.status ?? (ddgResp.ok ? 200 : 500);
      const ddgBody = ddgResp.text ? await ddgResp.text() : '';
      const ddgLinks = ddgResp.ok ? extractDuckDuckGoHtmlGrabCadLinks(ddgBody) : [];
      httpStatuses.push({
        url: ddgHtmlUrl,
        status: ddgStatus,
        note: `DuckDuckGo HTML HTTP ${ddgStatus}: ${ddgLinks.length} resultado(s) GrabCAD.`,
      });
      if (ddgLinks.length > 0 && provenance === 'none') {
        provenance = 'live-duckduckgo-index';
      }
      for (const link of ddgLinks) {
        if (discovered.length >= maxCandidates) break;
        pushCandidate({
          title: link.title,
          url: link.url,
          source: 'duckduckgo-index',
          detectedFormats: detectFormatsFromText(link.title),
          httpStatus: ddgStatus,
        });
      }
    } catch (err) {
      httpStatuses.push({
        url: ddgHtmlUrl,
        status: null,
        note: `DuckDuckGo HTML indisponível: ${err instanceof Error ? err.message : String(err)}`,
      });
    }
  }

  // 4) Supplement transparently with curated ParametrIX / GrabCAD metadata refs if needed
  if (discovered.length < maxCandidates) {
    if (provenance === 'none') {
      provenance = 'protected-catalog-fallback';
    }
    const matchingLib = LIBRARY_CATALOG_ITEMS
      .map((item) => ({
        item,
        score: scoreCandidateRelevance(`${item.title} ${item.catalogSearchTags}`, cleanQuery),
      }))
      .sort((a, b) => b.score - a.score);

    for (const entry of matchingLib.slice(0, Math.max(1, maxCandidates - 1))) {
      if (discovered.length >= maxCandidates) break;
      pushCandidate({
        title: `${entry.item.title} (${entry.item.ganReferenceCode || entry.item.presetId})`,
        url: `https://grabcad.com/library?query=${encodeURIComponent(entry.item.title)}`,
        source: 'grabcad-catalog',
        detectedFormats: ['NURBS', 'STEP', 'OBJ'],
      });
    }

    const sortedRefs = [...GRABCAD_INDUSTRY_REFERENCES].sort(
      (a, b) =>
        scoreCandidateRelevance(candidateSearchText(b.title, b.url), cleanQuery) -
        scoreCandidateRelevance(candidateSearchText(a.title, a.url), cleanQuery)
    );
    for (const ref of sortedRefs) {
      if (discovered.length >= maxCandidates) break;
      pushCandidate({
        title: ref.title,
        url: ref.url,
        source: 'grabcad-catalog',
        detectedFormats: ['GrabCAD-Link'],
      });
    }
  }

  // Rank by relevance, but never nominate a winner that fails the requested product identity.
  const ranked = [...discovered]
    .sort((a, b) => {
      const textA = candidateSearchText(a.title, a.url);
      const textB = candidateSearchText(b.title, b.url);
      const eligibleA = hasRequiredProductIdentity(textA, cleanQuery);
      const eligibleB = hasRequiredProductIdentity(textB, cleanQuery);
      if (eligibleA !== eligibleB) return eligibleB ? 1 : -1;
      const liveWeightA = a.source === 'grabcad-live' ? 5 : a.source === 'duckduckgo-index' ? 3 : 0;
      const liveWeightB = b.source === 'grabcad-live' ? 5 : b.source === 'duckduckgo-index' ? 3 : 0;
      return liveWeightB + scoreCandidateRelevance(textB, cleanQuery) -
        (liveWeightA + scoreCandidateRelevance(textA, cleanQuery));
    })
    .slice(0, maxCandidates)
    .map((item, idx) => {
      const text = candidateSearchText(item.title, item.url);
      const eligible = hasRequiredProductIdentity(text, cleanQuery) &&
        scoreCandidateRelevance(text, cleanQuery) >= 3;
      return { ...item, rank: idx + 1, selected: idx === 0 && eligible };
    });

  const chosenCandidate = ranked.find((item) => item.selected) ?? null;
  const sourceSummary = provenance === 'live-grabcad-http'
    ? directCadDownloaded
      ? 'Consulta HTTP GrabCAD concluída; arquivo CAD direto identificado, mas a abertura no kernel ainda precisa ser comprovada.'
      : 'Consulta HTTP GrabCAD concluída; os resultados são referências de catálogo, não arquivos CAD baixados.'
    : provenance === 'live-duckduckgo-index'
      ? 'GrabCAD bloqueou scraping direto (bot/Cloudflare); DuckDuckGo encontrou links da biblioteca GrabCAD, sem baixar arquivos CAD.'
      : 'Consulta anônima bloqueada ou indisponível; referências de catálogo são metadados, sem download CAD.';
  const diagnosticSummary = chosenCandidate
    ? sourceSummary
    : 'Nenhum candidato passou pelo gate de identidade/relevância para "' + cleanQuery + '". ' + sourceSummary;

  return {
    requested: true,
    query: cleanQuery,
    targetUrls,
    httpStatuses,
    provenance,
    blockedByRemoteAuth,
    candidates: ranked,
    chosenCandidate,
    directCadDownloaded,
    diagnosticSummary,
    executedAtIso: new Date().toISOString(),
  };
}
