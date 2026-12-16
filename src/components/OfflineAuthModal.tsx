import React, { useState } from 'react';
import {
  CheckCircle2,
  Database,
  ExternalLink,
  Loader2,
  LogOut,
  ShieldCheck,
  Sparkles,
  WifiOff,
  X,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { ECOSYSTEM_ROLE_DEFINITIONS } from '../kernel/ecosystemErpLogistics';
import { GOOGLE_FREE_QUOTA_SUMMARY } from '../kernel/googleAuthDiagnostics';
import type { AuthProviderKind, EcosystemRole } from '../types/cad';

interface OfflineAuthModalProps {
  open: boolean;
  onClose: () => void;
  onLogin: (payload: {
    email: string;
    displayName: string;
    provider: AuthProviderKind;
    role: EcosystemRole;
    handleAt?: string;
    phone?: string;
    address?: string;
    offlineMode: boolean;
  }) => Promise<void>;
}

const GoogleLogoSvg: React.FC = () => (
  <svg viewBox="0 0 24 24" className="w-5 h-5 shrink-0" aria-hidden="true">
    <path
      fill="#4285F4"
      d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
    />
    <path
      fill="#34A853"
      d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
    />
    <path
      fill="#FBBC05"
      d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
    />
    <path
      fill="#EA4335"
      d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
    />
  </svg>
);

export const OfflineAuthModal: React.FC<OfflineAuthModalProps> = ({
  open,
  onClose,
  onLogin,
}) => {
  const {
    user,
    backendProfile,
    authDiagnostic,
    signInWithGoogle,
    signInWithEmail,
    registerWithEmail,
    resetEmailPassword,
    switchGoogleAccount,
    reuseOrSignInGoogle,
    refreshBackendSession,
    logout,
    clearAuthError,
  } = useAuth();

  const [role, setRole] = useState<EcosystemRole>('client');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [emailMode, setEmailMode] = useState<'login' | 'register'>('login');

  if (!open) return null;

  const activeGoogleEmail =
    user?.email || (backendProfile?.provider === 'google' ? backendProfile.email : null);
  const activeGoogleName =
    user?.displayName ||
    (backendProfile?.provider === 'google' ? backendProfile.displayName : null);

  const syncRoleProfileToSqlite = async (params: {
    email: string;
    displayName: string;
    isOffline: boolean;
  }) => {
    const roleDef = ECOSYSTEM_ROLE_DEFINITIONS[role];
    await onLogin({
      email: params.email,
      displayName: params.displayName,
      provider: 'google',
      role,
      handleAt: roleDef.defaultHandle,
      phone: roleDef.defaultPhone,
      address: roleDef.defaultAddress,
      offlineMode: params.isOffline,
    });
  };

  const handleReuseActiveGoogle = async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await reuseOrSignInGoogle(role);
      const email = res.user?.email || res.profile?.email;
      const displayName =
        res.user?.displayName || res.profile?.displayName || email?.split('@')[0] || 'Usuário Google';
      if (email) {
        await syncRoleProfileToSqlite({ email, displayName, isOffline: false });
      }
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Não foi possível reaproveitar a sessão Google ativa.'
      );
    } finally {
      setBusy(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setBusy(true);
    setError(null);
    try {
      const fbUser = activeGoogleEmail
        ? await switchGoogleAccount(role)
        : await signInWithGoogle(role);
      if (fbUser?.email) {
        await syncRoleProfileToSqlite({
          email: fbUser.email,
          displayName: fbUser.displayName || fbUser.email.split('@')[0],
          isOffline: false,
        });
      } else {
        const oauthProf = await refreshBackendSession();
        if (oauthProf?.email) {
          await syncRoleProfileToSqlite({
            email: oauthProf.email,
            displayName: oauthProf.displayName,
            isOffline: false,
          });
        }
      }
      onClose();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Não foi possível autenticar via pop-up Google.'
      );
    } finally {
      setBusy(false);
    }
  };

  const handleEmailAuth = async () => {
    setBusy(true);
    setError(null);
    try {
      const fbUser = emailMode === 'register'
        ? await registerWithEmail(email, password, displayName, role)
        : await signInWithEmail(email, password, role);
      if (fbUser?.email) {
        await syncRoleProfileToSqlite({
          email: fbUser.email,
          displayName: fbUser.displayName || displayName || fbUser.email.split('@')[0],
          isOffline: false,
        });
      }
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível autenticar por email e senha.');
    } finally {
      setBusy(false);
    }
  };

  const handlePasswordReset = async () => {
    setBusy(true);
    setError(null);
    try {
      await resetEmailPassword(email);
      setError('Se o email existir no Firebase, o link de recuperação foi enviado.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível enviar o link de recuperação.');
    } finally {
      setBusy(false);
    }
  };

  const handleSignOutActiveAccount = async () => {
    setBusy(true);
    setError(null);
    clearAuthError();
    try {
      await logout();
    } finally {
      setBusy(false);
    }
  };

  const handleOfflineGoogleSession = async () => {
    setBusy(true);
    setError(null);
    try {
      await syncRoleProfileToSqlite({
        email: activeGoogleEmail || 'operador.google@parametrix.local',
        displayName: activeGoogleName || 'Operador Google Local',
        isOffline: true,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao ativar sessão offline SQLite.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-heading"
    >
      <div className="w-full max-w-[430px] bg-white text-slate-900 border border-slate-200 rounded-2xl shadow-2xl overflow-hidden max-h-[92vh] overflow-y-auto">
        <div className="px-6 pt-6 pb-4 flex items-start justify-between gap-4 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <svg viewBox="0 0 32 32" className="w-7 h-7 shrink-0" aria-hidden="true">
              <rect width="32" height="32" rx="7" fill="#0f172a" />
              <path
                d="M10 8h8.5c3.2 0 5.5 2.1 5.5 5.1s-2.3 5.1-5.5 5.1H14v5.8h-4V8Zm4 3.4v3.4h4.1c1.2 0 2-.7 2-1.7s-.8-1.7-2-1.7H14Z"
                fill="#0091ff"
              />
            </svg>
            <div>
              <span className="font-display text-sm font-bold tracking-tight text-slate-900">
                ParametrIX
              </span>
              <span className="block text-[11px] text-slate-500">
                Autenticação Exclusiva Google &amp; SQL Associado
              </span>
            </div>
          </div>

          <button
            type="button"
            aria-label="Fechar janela de login"
            onClick={onClose}
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 cursor-pointer transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-6 py-5 space-y-4">
          <div>
            <h3
              id="auth-modal-heading"
              className="font-display text-[21px] font-bold text-slate-950 tracking-tight leading-snug"
            >
              Entrar com Conta Google
            </h3>
            <p className="text-xs text-slate-600 mt-1">
              Autenticação unificada exclusivamente via Google para liberar Google Drive, SQL associado à conta, GColab e Google Cloud.
            </p>
          </div>

          {activeGoogleEmail && (
            <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-xl space-y-2.5">
              <div className="flex items-start gap-2 text-xs text-emerald-900">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <div className="min-w-0 flex-1">
                  <div className="font-semibold">Sessão Google ativa detectada</div>
                  <div className="text-[11px] text-emerald-800 truncate">
                    {activeGoogleName ? `${activeGoogleName} · ` : ''}
                    {activeGoogleEmail}
                  </div>
                </div>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleSignOutActiveAccount()}
                  className="px-2.5 py-1 text-[11px] font-semibold bg-white hover:bg-emerald-100 text-emerald-900 border border-emerald-300 rounded-md inline-flex items-center gap-1 shrink-0 cursor-pointer disabled:opacity-60 transition-colors"
                >
                  <LogOut className="w-3 h-3" />
                  <span>Sair</span>
                </button>
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleReuseActiveGoogle()}
                className="w-full min-h-[40px] px-3.5 py-2 text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 transition-colors"
              >
                {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <ShieldCheck className="w-4 h-4" />}
                <span>Continuar como {activeGoogleName || activeGoogleEmail}</span>
              </button>
            </div>
          )}

          <div className="space-y-1.5">
            <label
              htmlFor="google-role-select"
              className="block text-xs font-medium text-slate-700"
            >
              Perfil de atuação na conta Google
            </label>
            <select
              id="google-role-select"
              aria-label="Perfil de atuação"
              value={role}
              onChange={(e) => setRole(e.target.value as EcosystemRole)}
              className="w-full h-11 px-3 text-xs bg-slate-50 border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:border-[#0091ff]"
            >
              {Object.values(ECOSYSTEM_ROLE_DEFINITIONS).map((r) => (
                <option key={r.role} value={r.role}>
                  {r.label}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            disabled={busy}
            onClick={() => void handleGoogleSignIn()}
            className="w-full min-h-[46px] px-4 py-2.5 text-sm font-semibold bg-white hover:bg-slate-50 text-slate-900 border border-slate-300 hover:border-[#0091ff] rounded-xl transition-all flex items-center justify-center gap-3 disabled:opacity-60 cursor-pointer shadow-sm"
          >
            {busy ? <Loader2 className="w-4 h-4 animate-spin text-[#0091ff]" /> : <GoogleLogoSvg />}
            <span>
              {activeGoogleEmail
                ? 'Entrar com outra Conta Google (trocar conta)'
                : 'Entrar com Google'}
            </span>
          </button>

          <div className="border-t border-slate-200 pt-4 space-y-2.5">
            <div className="flex items-center justify-between gap-3">
              <span className="text-xs font-semibold text-slate-800">Ou use email e senha</span>
              <button
                type="button"
                className="text-[11px] font-semibold text-[#0077cc] hover:underline"
                onClick={() => setEmailMode(emailMode === 'login' ? 'register' : 'login')}
              >
                {emailMode === 'login' ? 'Criar conta' : 'Já tenho conta'}
              </button>
            </div>
            {emailMode === 'register' && (
              <input
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Nome completo"
                autoComplete="name"
                className="w-full h-11 px-3 text-xs bg-slate-50 border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:border-[#0091ff]"
              />
            )}
            <input
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              type="email"
              placeholder="seu@email.com"
              autoComplete="email"
              className="w-full h-11 px-3 text-xs bg-slate-50 border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:border-[#0091ff]"
            />
            <input
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              type="password"
              placeholder="Senha (mínimo 6 caracteres)"
              autoComplete={emailMode === 'register' ? 'new-password' : 'current-password'}
              className="w-full h-11 px-3 text-xs bg-slate-50 border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:border-[#0091ff]"
            />
            <button
              type="button"
              disabled={busy || !email.trim() || password.length < 6 || (emailMode === 'register' && !displayName.trim())}
              onClick={() => void handleEmailAuth()}
              className="w-full min-h-[44px] px-4 py-2.5 text-sm font-semibold bg-slate-900 hover:bg-slate-800 text-white rounded-xl transition-all disabled:opacity-50 cursor-pointer"
            >
              {busy ? 'Autenticando...' : emailMode === 'register' ? 'Criar conta com email' : 'Entrar com email e senha'}
            </button>
            {emailMode === 'login' && (
              <button
                type="button"
                disabled={busy || !email.trim()}
                onClick={() => void handlePasswordReset()}
                className="w-full text-[11px] text-slate-600 hover:text-[#0077cc] disabled:opacity-50"
              >
                Esqueci minha senha
              </button>
            )}
          </div>

          {error && (
            <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-900 space-y-2.5 overflow-hidden">
              <p className="font-semibold leading-snug break-words [overflow-wrap:anywhere]">
                {error}
              </p>
              {authDiagnostic && (
                <div className="p-2.5 bg-white/85 border border-rose-200 rounded-lg text-[11px] text-slate-800 space-y-1.5 leading-relaxed">
                  <div>
                    <span className="font-semibold text-rose-800">Causa: </span>
                    {authDiagnostic.causeExplanation}
                  </div>
                  <div className="font-semibold text-slate-900">Como corrigir:</div>
                  <ul className="list-disc pl-4 space-y-0.5 text-slate-700">
                    {authDiagnostic.fixSteps.map((step, idx) => (
                      <li key={idx}>{step}</li>
                    ))}
                  </ul>
                </div>
              )}
              {authDiagnostic?.suggestOpenTopTab && typeof window !== 'undefined' && (
                <a
                  href={window.location.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full min-h-[38px] px-3 py-1.5 bg-[#0091ff] hover:bg-[#0284c7] text-white font-semibold rounded-md text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Abrir app em nova aba fora do preview</span>
                </a>
              )}
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleOfflineGoogleSession()}
                className="w-full min-h-[38px] px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-white font-semibold rounded-md text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
              >
                <WifiOff className="w-3.5 h-3.5" />
                <span>Continuar em modo offline SQLite</span>
              </button>
            </div>
          )}

          <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-[11px] text-emerald-900 flex items-start gap-2 leading-relaxed">
            <Sparkles className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
            <span>{GOOGLE_FREE_QUOTA_SUMMARY}</span>
          </div>

          <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl text-[11px] text-slate-600 flex items-start gap-2 leading-relaxed">
            <Database className="w-4 h-4 text-[#0091ff] shrink-0 mt-0.5" />
            <span>
              Persistência dupla ativa: Firestore nomeado online + SQL relacional offline (SQLite) vinculado ao seu UID Google, com sincronia para Ring Buffer Colab/GCloud.
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
