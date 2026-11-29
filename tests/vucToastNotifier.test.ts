import { describe, it, expect, vi } from 'vitest';
import {
  VUC_TOAST_EVENT_NAME,
  buildVucCertificateToastPayload,
  dismissVucToast,
  enqueueVucToast,
  notifyVucCertificateVerified,
  verifyFormalVucAndNotify,
} from '../src/kernel/vucToastNotifier';
import type { FormalVucCertificate } from '../src/types/cad';

function makeValidCert(overrides: Partial<FormalVucCertificate> = {}): FormalVucCertificate {
  return {
    vuc_id: 'VUC-ED25519-AABBCCDD11223344',
    domain: 'SCOOBIII_100PCT_MATRIX',
    status: 'PASS',
    hash_input: 'A'.repeat(64),
    hash_output: 'B'.repeat(64),
    hash_processo: 'C'.repeat(64),
    commit: 'abc1234',
    runner: 'local-sandbox',
    node_version: 'v22.23.4',
    duracao_ms: 4,
    timestamp: '2026-11-29T08:30:00.000Z',
    assinatura_ed25519: 'sigBase64UrlLongEnoughToTruncatePreview12345',
    public_key_pem: '-----BEGIN PUBLIC KEY-----\nMCowBQYDK2VwAyEAtest\n-----END PUBLIC KEY-----\n',
    ...overrides,
  };
}

describe('vucToastNotifier kernel', () => {
  it('constrói payload somente para certificados Ed25519 válidos e não reprovados', () => {
    expect(buildVucCertificateToastPayload(null)).toBeNull();
    expect(buildVucCertificateToastPayload({ vuc_id: '' })).toBeNull();
    expect(buildVucCertificateToastPayload(makeValidCert({ status: 'FAIL' }))).toBeNull();

    const shortSigCert = makeValidCert({
      assinatura_ed25519: 'short-sig',
      timestamp: '',
      domain: '',
    });
    const shortPayload = buildVucCertificateToastPayload(shortSigCert, '   ', undefined, 1700000000000);
    expect(shortPayload).not.toBeNull();
    expect(shortPayload?.signaturePreview).toBe('short-sig');
    expect(shortPayload?.domain).toBe('VUC_ED25519');
    expect(shortPayload?.reason).toBe('Assinatura Ed25519 e hashes SHA-256 verificados.');
    expect(shortPayload?.timestamp).toBe('2023-11-14T22:13:20.000Z');

    const fullPayload = buildVucCertificateToastPayload(
      makeValidCert(),
      'Assinatura ok',
      'CUSTOM_DOMAIN',
      1700000001000
    );
    expect(fullPayload?.vucId).toBe('VUC-ED25519-AABBCCDD11223344');
    expect(fullPayload?.domain).toBe('CUSTOM_DOMAIN');
    expect(fullPayload?.signaturePreview).toContain('...');
  });

  it('enfileira com deduplicação por vucId, respeita limite máximo e descarta por id', () => {
    const t1 = buildVucCertificateToastPayload(makeValidCert({ vuc_id: 'VUC-1' }), 'ok', undefined, 1)!;
    const t1Dup = buildVucCertificateToastPayload(makeValidCert({ vuc_id: 'VUC-1' }), 'ok', undefined, 2)!;
    const t2 = buildVucCertificateToastPayload(makeValidCert({ vuc_id: 'VUC-2' }), 'ok', undefined, 3)!;
    const t3 = buildVucCertificateToastPayload(makeValidCert({ vuc_id: 'VUC-3' }), 'ok', undefined, 4)!;

    let queue = enqueueVucToast([], t1, 2);
    expect(queue).toHaveLength(1);
    queue = enqueueVucToast(queue, t1Dup, 2);
    expect(queue).toHaveLength(1);
    queue = enqueueVucToast(queue, t2, 2);
    queue = enqueueVucToast(queue, t3, 2);
    expect(queue.map((i) => i.vucId)).toEqual(['VUC-3', 'VUC-2']);

    const remaining = dismissVucToast(queue, t3.id);
    expect(remaining.map((i) => i.vucId)).toEqual(['VUC-2']);
  });

  it('emite CustomEvent em window quando disponível e retorna null para cert inválido', () => {
    expect(notifyVucCertificateVerified(null)).toBeNull();

    const dispatched: CustomEvent[] = [];
    const originalWindow = globalThis.window;
    Object.defineProperty(globalThis, 'window', {
      value: {
        dispatchEvent: (evt: CustomEvent) => {
          dispatched.push(evt);
          return true;
        },
      },
      configurable: true,
    });

    try {
      const emitted = notifyVucCertificateVerified(makeValidCert(), 'OK', 'VOICE_CAM', 100);
      expect(emitted?.vucId).toBe('VUC-ED25519-AABBCCDD11223344');
      expect(dispatched).toHaveLength(1);
      expect(dispatched[0].type).toBe(VUC_TOAST_EVENT_NAME);
      expect(dispatched[0].detail.domain).toBe('VOICE_CAM');
    } finally {
      Object.defineProperty(globalThis, 'window', {
        value: originalWindow,
        configurable: true,
      });
    }
  });

  it('valida certificado no endpoint /api/vuc/formal-verify antes de emitir toast e trata erros honestamente', async () => {
    const missingRes = await verifyFormalVucAndNotify(makeValidCert({ public_key_pem: '' }));
    expect(missingRes.valid).toBe(false);
    expect(missingRes.notification).toBeNull();

    const httpErrFetch = vi.fn(async () => new Response('err', { status: 500 })) as unknown as typeof fetch;
    const httpErrRes = await verifyFormalVucAndNotify(makeValidCert(), { fetchImpl: httpErrFetch });
    expect(httpErrRes.valid).toBe(false);
    expect(httpErrRes.reason).toContain('HTTP 500');

    const invalidSigFetch = vi.fn(async () =>
      new Response(JSON.stringify({ valid: false, reason: 'Assinatura adulterada' }), { status: 200 })
    ) as unknown as typeof fetch;
    const invalidSigRes = await verifyFormalVucAndNotify(makeValidCert(), {
      fetchImpl: invalidSigFetch,
    });
    expect(invalidSigRes.valid).toBe(false);
    expect(invalidSigRes.reason).toBe('Assinatura adulterada');

    const invalidEmptyReasonFetch = vi.fn(async () =>
      new Response(JSON.stringify({ valid: false }), { status: 200 })
    ) as unknown as typeof fetch;
    const invalidEmptyRes = await verifyFormalVucAndNotify(makeValidCert(), {
      fetchImpl: invalidEmptyReasonFetch,
    });
    expect(invalidEmptyRes.valid).toBe(false);
    expect(invalidEmptyRes.reason).toContain('Assinatura Ed25519 inválida');

    const networkErrFetch = vi.fn(async () => {
      throw new Error('offline socket');
    }) as unknown as typeof fetch;
    const netErrRes = await verifyFormalVucAndNotify(makeValidCert(), { fetchImpl: networkErrFetch });
    expect(netErrRes.valid).toBe(false);
    expect(netErrRes.reason).toBe('offline socket');

    const nonErrorThrowFetch = vi.fn(async () => {
      throw 'raw-string-error';
    }) as unknown as typeof fetch;
    const nonErrRes = await verifyFormalVucAndNotify(makeValidCert(), {
      fetchImpl: nonErrorThrowFetch,
    });
    expect(nonErrRes.valid).toBe(false);
    expect(nonErrRes.reason).toContain('Erro de rede');

    const validFetch = vi.fn(async () =>
      new Response(JSON.stringify({ valid: true, reason: 'Ed25519 verificado no teste' }), { status: 200 })
    ) as unknown as typeof fetch;
    const validRes = await verifyFormalVucAndNotify(makeValidCert(), {
      fetchImpl: validFetch,
      rawInput: { a: 1 },
      rawOutput: { b: 2 },
    });
    expect(validRes.valid).toBe(true);
    expect(validRes.notification?.reason).toBe('Ed25519 verificado no teste');

    const validDefaultReasonFetch = vi.fn(async () =>
      new Response(JSON.stringify({ valid: true }), { status: 200 })
    ) as unknown as typeof fetch;
    const defaultReasonRes = await verifyFormalVucAndNotify(makeValidCert(), {
      fetchImpl: validDefaultReasonFetch,
    });
    expect(defaultReasonRes.valid).toBe(true);
    expect(defaultReasonRes.notification?.reason).toBe('Assinatura Ed25519 e hashes SHA-256 verificados.');

    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response(JSON.stringify({ valid: true }), { status: 200 }))
    );
    try {
      const globalFetchRes = await verifyFormalVucAndNotify(makeValidCert());
      expect(globalFetchRes.valid).toBe(true);
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
