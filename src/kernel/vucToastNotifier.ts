import type { FormalVucCertificate } from '../types/cad';

export const VUC_TOAST_EVENT_NAME = 'parametrix:vuc-certificate-verified';

export interface VucCertificateToastNotification {
  id: string;
  vucId: string;
  domain: string;
  reason: string;
  hashProcesso: string;
  signaturePreview: string;
  timestamp: string;
  verifiedAtMs: number;
}

export interface VucVerificationToastResult {
  valid: boolean;
  reason: string;
  notification: VucCertificateToastNotification | null;
}

export interface VerifyFormalVucOptions {
  domain?: string;
  rawInput?: unknown;
  rawOutput?: unknown;
  fetchImpl?: typeof fetch;
}

function isFormalVucCandidate(
  cert: Partial<FormalVucCertificate> | null | undefined
): cert is FormalVucCertificate {
  return Boolean(
    cert &&
      typeof cert.vuc_id === 'string' &&
      cert.vuc_id.trim().length > 0 &&
      typeof cert.hash_processo === 'string' &&
      cert.hash_processo.trim().length > 0 &&
      typeof cert.assinatura_ed25519 === 'string' &&
      cert.assinatura_ed25519.trim().length > 0 &&
      cert.status !== 'FAIL'
  );
}

export function buildVucCertificateToastPayload(
  cert: Partial<FormalVucCertificate> | null | undefined,
  reason = 'Assinatura Ed25519 e hashes SHA-256 verificados.',
  domainOverride?: string,
  nowMs = Date.now()
): VucCertificateToastNotification | null {
  if (!isFormalVucCandidate(cert)) return null;

  const vucId = cert.vuc_id.trim();
  const domain = (domainOverride || cert.domain || 'VUC_ED25519').trim();
  const hashProcesso = cert.hash_processo.trim();
  const sig = cert.assinatura_ed25519.trim();
  const signaturePreview = sig.length > 22 ? `${sig.slice(0, 14)}...${sig.slice(-6)}` : sig;
  const timestamp =
    typeof cert.timestamp === 'string' && cert.timestamp.trim().length > 0
      ? cert.timestamp.trim()
      : new Date(nowMs).toISOString();

  return {
    id: `${vucId}-${nowMs}`,
    vucId,
    domain,
    reason: reason.trim() || 'Assinatura Ed25519 e hashes SHA-256 verificados.',
    hashProcesso,
    signaturePreview,
    timestamp,
    verifiedAtMs: nowMs,
  };
}

export function enqueueVucToast(
  current: readonly VucCertificateToastNotification[],
  next: VucCertificateToastNotification,
  maxItems = 4
): VucCertificateToastNotification[] {
  if (current.some((item) => item.vucId === next.vucId)) {
    return [...current];
  }
  const safeMax = Math.max(1, Math.floor(maxItems));
  return [next, ...current].slice(0, safeMax);
}

export function dismissVucToast(
  current: readonly VucCertificateToastNotification[],
  id: string
): VucCertificateToastNotification[] {
  return current.filter((item) => item.id !== id);
}

export function notifyVucCertificateVerified(
  cert: Partial<FormalVucCertificate> | null | undefined,
  reason?: string,
  domainOverride?: string,
  nowMs?: number
): VucCertificateToastNotification | null {
  const payload = buildVucCertificateToastPayload(cert, reason, domainOverride, nowMs);
  if (!payload) return null;

  if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
    window.dispatchEvent(
      new CustomEvent<VucCertificateToastNotification>(VUC_TOAST_EVENT_NAME, {
        detail: payload,
      })
    );
  }

  return payload;
}

export async function verifyFormalVucAndNotify(
  cert: Partial<FormalVucCertificate> | null | undefined,
  opts: VerifyFormalVucOptions = {}
): Promise<VucVerificationToastResult> {
  if (
    !isFormalVucCandidate(cert) ||
    typeof cert.hash_input !== 'string' ||
    cert.hash_input.trim().length === 0 ||
    typeof cert.public_key_pem !== 'string' ||
    cert.public_key_pem.trim().length === 0
  ) {
    return {
      valid: false,
      reason: 'Certificado VUC Ed25519 ausente, reprovado ou incompleto.',
      notification: null,
    };
  }

  const fetcher = opts.fetchImpl ?? fetch;
  try {
    const resp = await fetcher('/api/vuc/formal-verify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        certificate: cert,
        ...(opts.rawInput !== undefined ? { rawInput: opts.rawInput } : {}),
        ...(opts.rawOutput !== undefined ? { rawOutput: opts.rawOutput } : {}),
      }),
    });

    if (!resp.ok) {
      return {
        valid: false,
        reason: `Falha HTTP ${resp.status} ao verificar certificado VUC Ed25519.`,
        notification: null,
      };
    }

    const data = (await resp.json()) as { valid?: boolean; reason?: string } | null;
    if (!data?.valid) {
      return {
        valid: false,
        reason: data?.reason || 'Assinatura Ed25519 inválida para os hashes informados.',
        notification: null,
      };
    }

    const reason = data.reason || 'Assinatura Ed25519 e hashes SHA-256 verificados.';
    const notification = notifyVucCertificateVerified(cert, reason, opts.domain);
    return { valid: true, reason, notification };
  } catch (err) {
    return {
      valid: false,
      reason:
        err instanceof Error
          ? err.message
          : 'Erro de rede ao verificar certificado VUC Ed25519.',
      notification: null,
    };
  }
}
