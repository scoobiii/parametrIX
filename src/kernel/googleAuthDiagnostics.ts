export interface GoogleAuthDiagnostic {
  code: string;
  userMessage: string;
  causeExplanation: string;
  fixSteps: string[];
  freeQuotaNote: string;
  inIframe: boolean;
  suggestOpenTopTab: boolean;
}

export const GOOGLE_FREE_QUOTA_SUMMARY =
  'Todo cliente Google possui cota gratuita ativa (Firebase Auth Spark até 3.000 DAU, Firestore Named DB com 50.000 leituras e 40.000 escritas/dia, e Gemini API Free Tier) — sem necessidade de cartão ou faturamento.';

export function detectEmbeddedIframe(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}

export function mapGoogleAuthDiagnostic(
  providerLabel: string,
  err: unknown,
  options?: { inIframe?: boolean; currentOrigin?: string }
): GoogleAuthDiagnostic {
  const inIframe = options?.inIframe ?? detectEmbeddedIframe();
  const originLabel =
    options?.currentOrigin ??
    (typeof window !== 'undefined' && window.location?.origin ? window.location.origin : '');
  const rawCode =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code ?? '')
      : '';
  const rawMsg =
    err instanceof Error ? err.message : typeof err === 'string' ? err : 'Erro desconhecido de autenticação.';
  const lowerMsg = rawMsg.toLowerCase();

  if (rawCode === 'auth/popup-closed-by-user' || rawCode === 'auth/cancelled-popup-request') {
    return {
      code: rawCode,
      userMessage: `Login ${providerLabel} cancelado antes da conclusão.`,
      causeExplanation: inIframe
        ? 'No navegador mobile dentro de preview incorporado (iframe), o bloqueio de cookies de terceiros ou isolamento de aba encerra o canal do pop-up Google antes do retorno do token.'
        : 'A janela de login Google foi fechada antes da confirmação ou o dispositivo interrompeu o fluxo de seleção de conta.',
      fixSteps: inIframe
        ? [
            'Toque em "Abrir app em nova aba fora do preview" abaixo e faça login com sua conta Google diretamente no navegador.',
            'O login inicial agora solicita apenas e-mail e perfil (cota gratuita sem escopos restritos de Drive).',
            'Ou clique em "Continuar em modo offline SQLite" para trabalhar localmente agora mesmo.',
          ]
        : [
            'Mantenha a janela pop-up aberta até concluir a seleção da conta Google.',
            'O login inicial já está em modo leve (sem escopos restritos de Drive) compatível com toda conta Google gratuita.',
            'Caso prefira, clique em "Continuar em modo offline SQLite".',
          ],
      freeQuotaNote: GOOGLE_FREE_QUOTA_SUMMARY,
      inIframe,
      suggestOpenTopTab: inIframe,
    };
  }

  if (rawCode === 'auth/popup-blocked') {
    return {
      code: rawCode,
      userMessage: `Pop-up bloqueado pelo navegador. Permita pop-ups para entrar com ${providerLabel}.`,
      causeExplanation:
        'O navegador bloqueou a janela automática do Google Identity antes que o seletor de contas pudesse aparecer.',
      fixSteps: [
        inIframe
          ? 'Abra o app em nova aba fora do preview incorporado para liberar o pop-up nativo.'
          : 'Habilite pop-ups para este site nas permissões do navegador e tente novamente.',
        'Como alternativa imediata, utilize o modo offline SQLite.',
      ],
      freeQuotaNote: GOOGLE_FREE_QUOTA_SUMMARY,
      inIframe,
      suggestOpenTopTab: inIframe,
    };
  }

  if (rawCode === 'auth/unauthorized-domain') {
    return {
      code: rawCode,
      userMessage: 'Domínio atual não autorizado para login Firebase Auth.',
      causeExplanation: originLabel
        ? `A origem "${originLabel}" ainda não consta na lista Authorized Domains do Firebase Authentication.`
        : 'A origem atual ainda não consta na lista Authorized Domains do Firebase Authentication.',
      fixSteps: [
        'No Firebase Console (plano Spark gratuito), adicione este domínio em Authentication > Settings > Authorized domains.',
        'Enquanto isso, utilize "Continuar em modo offline SQLite" para manter o banco local ativo.',
      ],
      freeQuotaNote: GOOGLE_FREE_QUOTA_SUMMARY,
      inIframe,
      suggestOpenTopTab: false,
    };
  }

  if (rawCode === 'auth/operation-not-allowed') {
    return {
      code: rawCode,
      userMessage: `Provedor ${providerLabel} precisa ser ativado no Firebase Console (Authentication > Sign-in method) para este projeto.`,
      causeExplanation:
        'O provedor Google Sign-In está desabilitado nas configurações do projeto Firebase Authentication.',
      fixSteps: [
        'Ative o provedor Google em Authentication > Sign-in method (incluído na cota gratuita de qualquer conta Google).',
        'Ou clique em "Continuar em modo offline SQLite" para seguir sem bloqueios.',
      ],
      freeQuotaNote: GOOGLE_FREE_QUOTA_SUMMARY,
      inIframe,
      suggestOpenTopTab: false,
    };
  }

  if (
    rawCode === 'resource-exhausted' ||
    lowerMsg.includes('quota exceeded') ||
    lowerMsg.includes('resource_exhausted') ||
    lowerMsg.includes('429')
  ) {
    return {
      code: rawCode || 'resource-exhausted',
      userMessage: 'Limite momentâneo da cota gratuita Google atingido.',
      causeExplanation:
        'A cota gratuita diária do Firestore Free Tier (50k leituras / 40k escritas) ou por minuto da API Gemini atingiu o pico temporário — reinicia automaticamente sem necessidade de cartão.',
      fixSteps: [
        'Aguarde alguns segundos (ou o reset diário à meia-noite no fuso Pacífico) — não é necessário ativar faturamento pago.',
        'Continue usando o modo offline SQLite normalmente sem perda de dados.',
      ],
      freeQuotaNote: GOOGLE_FREE_QUOTA_SUMMARY,
      inIframe,
      suggestOpenTopTab: false,
    };
  }

  if (
    rawCode === 'permission-denied' ||
    rawCode === 'firestore/permission-denied' ||
    lowerMsg.includes('missing or insufficient permissions') ||
    lowerMsg.includes('permission-denied')
  ) {
    let parsedEmail = '';
    let parsedPath = '';
    try {
      const parsed = JSON.parse(rawMsg) as {
        path?: string | null;
        authInfo?: { email?: string | null };
      };
      if (parsed?.authInfo?.email) parsedEmail = parsed.authInfo.email;
      if (parsed?.path) parsedPath = parsed.path;
    } catch {
      // Plain error string
    }
    const accountHint = parsedEmail
      ? ` para a conta ${parsedEmail}${parsedPath ? ` (${parsedPath})` : ''}`
      : parsedPath
        ? ` (${parsedPath})`
        : '';
    return {
      code: 'firestore/permission-denied',
      userMessage: `Permissão negada no Firestore${accountHint}.`,
      causeExplanation:
        'As regras de segurança do Firestore no banco nomeado recusaram a sincronização do perfil desta conta (regra ainda não publicada, documento legado ou UID/e-mail divergente da sessão ativa).',
      fixSteps: [
        'Se você deseja usar outra conta Google (ex.: sair de MEx e entrar como Marcos), toque em "Sair desta conta" ou "Entrar com outra Conta Google".',
        'Com as regras do Firestore publicadas e o perfil sincronizado, tente entrar novamente.',
        'Como alternativa imediata, toque em "Continuar em modo offline SQLite" para trabalhar localmente.',
      ],
      freeQuotaNote: GOOGLE_FREE_QUOTA_SUMMARY,
      inIframe,
      suggestOpenTopTab: false,
    };
  }

  return {
    code: rawCode || 'auth/unknown',
    userMessage: `Falha na autenticação ${providerLabel}: ${rawMsg}`,
    causeExplanation:
      'Falha de rede, sessão Google expirada ou cancelamento na troca segura de tokens OAuth.',
    fixSteps: [
      inIframe
        ? 'Se estiver no celular dentro do preview incorporado, abra o app em nova aba fora do iframe e tente novamente.'
        : 'Verifique a conexão e clique novamente em "Entrar com Google".',
      'Ou use "Continuar em modo offline SQLite" para trabalhar localmente.',
    ],
    freeQuotaNote: GOOGLE_FREE_QUOTA_SUMMARY,
    inIframe,
    suggestOpenTopTab: inIframe,
  };
}
