import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  GOOGLE_FREE_QUOTA_SUMMARY,
  detectEmbeddedIframe,
  mapGoogleAuthDiagnostic,
} from '../src/kernel/googleAuthDiagnostics';

describe('googleAuthDiagnostics kernel (iframe, scopes & free-tier quota explanations)', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('detects iframe execution safely in node, matching window, cross-origin window, and throwing Proxy', () => {
    expect(detectEmbeddedIframe()).toBe(false);

    const sameWin = {} as { self?: unknown; top?: unknown; location?: { origin: string } };
    sameWin.self = sameWin;
    sameWin.top = sameWin;
    vi.stubGlobal('window', sameWin);
    expect(detectEmbeddedIframe()).toBe(false);

    vi.stubGlobal('window', {
      self: { id: 'child' },
      top: { id: 'parent' },
      location: { origin: 'https://aistudio.google.com' },
    });
    expect(detectEmbeddedIframe()).toBe(true);

    vi.stubGlobal('window', {
      get self() {
        return {};
      },
      get top() {
        throw new Error('Blocked cross-origin frame access');
      },
    });
    expect(detectEmbeddedIframe()).toBe(true);
  });

  it('maps every Firebase/OAuth failure mode into exact cause, fix steps, and free-tier quota summary', () => {
    expect(GOOGLE_FREE_QUOTA_SUMMARY).toContain('cota gratuita');

    const iframeCancel = mapGoogleAuthDiagnostic(
      'Google',
      { code: 'auth/popup-closed-by-user' },
      { inIframe: true }
    );
    expect(iframeCancel.userMessage).toBe('Login Google cancelado antes da conclusão.');
    expect(iframeCancel.suggestOpenTopTab).toBe(true);
    expect(iframeCancel.causeExplanation).toContain('iframe');
    expect(iframeCancel.fixSteps[0]).toContain('Abrir app em nova aba');

    const topCancel = mapGoogleAuthDiagnostic(
      'Google',
      { code: 'auth/cancelled-popup-request' },
      { inIframe: false }
    );
    expect(topCancel.suggestOpenTopTab).toBe(false);
    expect(topCancel.causeExplanation).toContain('janela de login Google foi fechada');

    const blockedInIframe = mapGoogleAuthDiagnostic(
      'Google',
      { code: 'auth/popup-blocked' },
      { inIframe: true }
    );
    expect(blockedInIframe.userMessage).toContain('Pop-up bloqueado');
    expect(blockedInIframe.fixSteps[0]).toContain('nova aba');

    const blockedTop = mapGoogleAuthDiagnostic(
      'Google',
      { code: 'auth/popup-blocked' },
      { inIframe: false }
    );
    expect(blockedTop.fixSteps[0]).toContain('Habilite pop-ups');

    const unauthWithOrigin = mapGoogleAuthDiagnostic(
      'Google',
      { code: 'auth/unauthorized-domain' },
      { inIframe: false, currentOrigin: 'https://ais-dev.run.app' }
    );
    expect(unauthWithOrigin.causeExplanation).toContain('https://ais-dev.run.app');

    const unauthNoOrigin = mapGoogleAuthDiagnostic(
      'Google',
      { code: 'auth/unauthorized-domain' },
      { inIframe: false, currentOrigin: '' }
    );
    expect(unauthNoOrigin.causeExplanation).toContain('A origem atual');

    const opNotAllowed = mapGoogleAuthDiagnostic('Google', { code: 'auth/operation-not-allowed' }, { inIframe: false });
    expect(opNotAllowed.userMessage).toContain('Sign-in method');

    const quotaByCode = mapGoogleAuthDiagnostic('Google', { code: 'resource-exhausted' }, { inIframe: false });
    expect(quotaByCode.userMessage).toContain('cota gratuita');

    const quotaByMsg = mapGoogleAuthDiagnostic('Google', new Error('Quota exceeded 429'), { inIframe: false });
    expect(quotaByMsg.code).toBe('resource-exhausted');

    const unknownIframe = mapGoogleAuthDiagnostic('Google', new Error('Network down'), { inIframe: true });
    expect(unknownIframe.code).toBe('auth/unknown');
    expect(unknownIframe.fixSteps[0]).toContain('nova aba');

    const unknownStr = mapGoogleAuthDiagnostic('Google', 'Erro bruto string', { inIframe: false });
    expect(unknownStr.userMessage).toContain('Erro bruto string');

    const unknownObj = mapGoogleAuthDiagnostic('Google', { code: '' }, { inIframe: false });
    expect(unknownObj.userMessage).toContain('Erro desconhecido');

    // Omitted options in Node (window undefined) + null error object
    const nodeNullErr = mapGoogleAuthDiagnostic('Google', null);
    expect(nodeNullErr.inIframe).toBe(false);
    expect(nodeNullErr.code).toBe('auth/unknown');

    // Omitted options with window having location.origin + { code: undefined }
    vi.stubGlobal('window', {
      self: { id: 'child' },
      top: { id: 'parent' },
      location: { origin: 'https://custom-preview.run.app' },
    });
    const winWithOrigin = mapGoogleAuthDiagnostic('Google', { code: 'auth/unauthorized-domain' });
    expect(winWithOrigin.inIframe).toBe(true);
    expect(winWithOrigin.causeExplanation).toContain('https://custom-preview.run.app');

    const undefinedCodeObj = mapGoogleAuthDiagnostic('Google', { code: undefined });
    expect(undefinedCodeObj.code).toBe('auth/unknown');

    // Window defined without location object (exercises optional chaining fallback on window.location?.origin)
    vi.stubGlobal('window', {
      self: { id: 'child' },
      top: { id: 'parent' },
    });
    const winWithoutLocation = mapGoogleAuthDiagnostic('Google', { code: 'auth/unauthorized-domain' });
    expect(winWithoutLocation.causeExplanation).toContain('A origem atual');

    // Cover resource_exhausted and 429 message branches independently
    const quotaResourceExhausted = mapGoogleAuthDiagnostic('Google', 'RESOURCE_EXHAUSTED', { inIframe: false });
    expect(quotaResourceExhausted.code).toBe('resource-exhausted');

    const quota429 = mapGoogleAuthDiagnostic('Google', 'HTTP 429 Too Many Requests', { inIframe: false });
    expect(quota429.code).toBe('resource-exhausted');

    // Cover Firestore permission-denied & structured FirestoreErrorInfo JSON parsing branches
    const permJsonFull = mapGoogleAuthDiagnostic(
      'Google',
      new Error(
        JSON.stringify({
          error: 'Missing or insufficient permissions.',
          path: 'users/G14JaC35zkWxnguK7HkYj6aRk8l2',
          authInfo: { email: 'sobrinhosj@gmail.com' },
        })
      ),
      { inIframe: true }
    );
    expect(permJsonFull.code).toBe('firestore/permission-denied');
    expect(permJsonFull.userMessage).toContain('sobrinhosj@gmail.com');
    expect(permJsonFull.userMessage).toContain('users/G14JaC35zkWxnguK7HkYj6aRk8l2');
    expect(permJsonFull.suggestOpenTopTab).toBe(false);

    const permJsonEmailOnly = mapGoogleAuthDiagnostic(
      'Google',
      JSON.stringify({
        error: 'permission-denied',
        authInfo: { email: 'marcosdutradasilva9@gmail.com' },
      }),
      { inIframe: false }
    );
    expect(permJsonEmailOnly.userMessage).toBe(
      'Permissão negada no Firestore para a conta marcosdutradasilva9@gmail.com.'
    );

    const permJsonPathOnly = mapGoogleAuthDiagnostic(
      'Google',
      Object.assign(new Error(JSON.stringify({ path: 'users/abc' })), {
        code: 'permission-denied',
      }),
      { inIframe: false }
    );
    expect(permJsonPathOnly.userMessage).toBe('Permissão negada no Firestore (users/abc).');

    const permPlainCode = mapGoogleAuthDiagnostic(
      'Google',
      { code: 'firestore/permission-denied' },
      { inIframe: false }
    );
    expect(permPlainCode.code).toBe('firestore/permission-denied');
    expect(permPlainCode.userMessage).toBe('Permissão negada no Firestore.');

    const permEmptyJson = mapGoogleAuthDiagnostic(
      'Google',
      Object.assign(new Error('null'), { code: 'permission-denied' }),
      { inIframe: false }
    );
    expect(permEmptyJson.userMessage).toBe('Permissão negada no Firestore.');
  });
});

