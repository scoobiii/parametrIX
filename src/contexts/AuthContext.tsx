import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  getRedirectResult,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithPopup,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import { auth, googleDriveProvider, googleProvider } from '../firebase';
import {
  mapGoogleAuthDiagnostic,
  type GoogleAuthDiagnostic,
} from '../kernel/googleAuthDiagnostics';
import { ensureUserProfile } from '../services/userWorkspaceStore';
import type { AuthUserProfile, EcosystemRole } from '../types/cad';

export type ServerOAuthProviderId = 'google';

export interface OAuthProviderReadinessEntry {
  mode: string;
  configured: boolean;
  oauthServerConfigured: boolean;
}

export type OAuthProvidersMap = {
  google: OAuthProviderReadinessEntry;
};

interface AuthContextValue {
  user: User | null;
  backendProfile: AuthUserProfile | null;
  sessionToken: string | null;
  firebaseIdToken: string | null;
  googleAccessToken: string | null;
  oauthProviders: OAuthProvidersMap | null;
  callbackUrl: string | null;
  authReady: boolean;
  authBusy: boolean;
  authError: string | null;
  authDiagnostic: GoogleAuthDiagnostic | null;
  signInWithGoogle: (role?: EcosystemRole) => Promise<User | null>;
  signInWithEmail: (email: string, password: string, role?: EcosystemRole) => Promise<User | null>;
  registerWithEmail: (email: string, password: string, displayName: string, role?: EcosystemRole) => Promise<User | null>;
  resetEmailPassword: (email: string) => Promise<void>;
  switchGoogleAccount: (role?: EcosystemRole) => Promise<User | null>;
  reuseOrSignInGoogle: (role?: EcosystemRole) => Promise<{
    user: User | null;
    profile: AuthUserProfile | null;
    reused: boolean;
  }>;
  connectGoogleDrive: () => Promise<string | null>;
  refreshBackendSession: (bearerToken?: string) => Promise<AuthUserProfile | null>;
  logout: () => Promise<void>;
  clearAuthError: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [backendProfile, setBackendProfile] = useState<AuthUserProfile | null>(null);
  const [sessionToken, setSessionToken] = useState<string | null>(null);
  const [firebaseIdToken, setFirebaseIdToken] = useState<string | null>(null);
  const [googleAccessToken, setGoogleAccessToken] = useState<string | null>(null);
  const [oauthProviders, setOauthProviders] = useState<OAuthProvidersMap | null>(null);
  const [callbackUrl, setCallbackUrl] = useState<string | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authDiagnostic, setAuthDiagnostic] = useState<GoogleAuthDiagnostic | null>(null);

  const authenticateFirebaseWithBackend = async (
    fbUser: User,
    role: EcosystemRole = 'client'
  ): Promise<AuthUserProfile | null> => {
    try {
      const idToken = await fbUser.getIdToken();
      setFirebaseIdToken(idToken);
      const resp = await fetch('/api/auth/firebase-session', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken, role }),
      });
      if (!resp.ok) return null;
      const data = (await resp.json()) as {
        profile?: AuthUserProfile;
        sessionToken?: string;
      };
      if (data.profile) {
        setBackendProfile(data.profile);
        setSessionToken(data.sessionToken ?? data.profile.sessionToken ?? null);
        return data.profile;
      }
      return null;
    } catch {
      return null;
    }
  };

  const refreshBackendSession = async (bearerToken?: string): Promise<AuthUserProfile | null> => {
    try {
      const headers: Record<string, string> = {};
      const tokenToSend = bearerToken ?? sessionToken;
      if (tokenToSend) {
        headers.Authorization = `Bearer ${tokenToSend}`;
      }
      const resp = await fetch('/api/auth/session', {
        method: 'GET',
        credentials: 'include',
        headers,
      });
      if (!resp.ok) return null;
      const data = (await resp.json()) as {
        authenticated?: boolean;
        profile?: AuthUserProfile | null;
      };
      if (data.authenticated && data.profile) {
        setBackendProfile(data.profile);
        setSessionToken(data.profile.sessionToken ?? tokenToSend ?? null);
        return data.profile;
      }
      return null;
    } catch {
      return null;
    }
  };

  useEffect(() => {
    let active = true;
    let onlineRetryHandler: (() => void) | null = null;

    const cleanupRetry = () => {
      if (onlineRetryHandler) {
        window.removeEventListener('online', onlineRetryHandler);
        onlineRetryHandler = null;
      }
    };

    const hydrateProvidersAndSession = async () => {
      try {
        const [provResp, sessResp] = await Promise.all([
          fetch('/api/auth/oauth/providers', { credentials: 'include' }),
          fetch('/api/auth/session', { credentials: 'include' }),
        ]);
        if (!active) return;
        if (provResp.ok) {
          const provData = (await provResp.json()) as {
            callbackUrl?: string;
            providers?: { google?: OAuthProviderReadinessEntry };
          };
          if (provData.callbackUrl) setCallbackUrl(provData.callbackUrl);
          if (provData.providers?.google) {
            setOauthProviders({ google: provData.providers.google });
          }
        }
        if (sessResp.ok) {
          const sessData = (await sessResp.json()) as {
            authenticated?: boolean;
            profile?: AuthUserProfile | null;
          };
          if (sessData.authenticated && sessData.profile) {
            setBackendProfile(sessData.profile);
            setSessionToken(sessData.profile.sessionToken ?? null);
          }
        }
      } catch {
        // Offline resilience
      }
    };

    void hydrateProvidersAndSession();

    void getRedirectResult(auth)
      .then(async (redirectCred) => {
        if (!active || !redirectCred) return;
        const oauthCred = GoogleAuthProvider.credentialFromResult(redirectCred);
        if (oauthCred?.accessToken) {
          setGoogleAccessToken(oauthCred.accessToken);
        }
        if (redirectCred.user) {
          await ensureUserProfile(redirectCred.user).catch(() => {});
          await authenticateFirebaseWithBackend(redirectCred.user);
        }
      })
      .catch((redirectErr) => {
        if (!active) return;
        const diag = mapGoogleAuthDiagnostic('Google', redirectErr);
        setAuthDiagnostic(diag);
        setAuthError(diag.userMessage);
      });

    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      cleanupRetry();
      setUser(nextUser);
      setAuthReady(true);

      if (nextUser) {
        setAuthError(null);
        setAuthDiagnostic(null);
        void authenticateFirebaseWithBackend(nextUser);
        try {
          await ensureUserProfile(nextUser);
        } catch (err) {
          const msg = err instanceof Error ? err.message : String(err);
          if (msg.includes('client is offline') || msg.includes('unavailable')) {
            onlineRetryHandler = () => {
              void ensureUserProfile(nextUser).catch(() => {});
              cleanupRetry();
            };
            window.addEventListener('online', onlineRetryHandler, { once: true });
          } else {
            console.error('Erro ao inicializar perfil do usuário Google:', err);
          }
        }
      } else {
        setFirebaseIdToken(null);
        setGoogleAccessToken(null);
      }
    });

    return () => {
      active = false;
      cleanupRetry();
      unsub();
    };
  }, []);

  const signInWithGoogleOAuthPopupFallback = async (
    role: EcosystemRole = 'client'
  ): Promise<AuthUserProfile> => {
    setAuthBusy(true);
    setAuthError(null);
    try {
      const origin = window.location.origin;
      const resp = await fetch(
        `/api/auth/oauth/url?provider=google&role=${encodeURIComponent(role)}&origin=${encodeURIComponent(origin)}`,
        { credentials: 'include' }
      );
      const data = (await resp.json()) as {
        configured?: boolean;
        url?: string;
        callbackUrl?: string;
        requiredEnvVars?: string[];
        message?: string;
        error?: string;
      };

      if (data.callbackUrl) {
        setCallbackUrl(data.callbackUrl);
      }

      if (!resp.ok || !data.configured || !data.url) {
        const msg =
          data.message ||
          data.error ||
          `Provedor Google OAuth requer configuração no Firebase Console ou credenciais (${(data.requiredEnvVars ?? []).join(', ')}).`;
        setAuthError(msg);
        throw new Error(msg);
      }

      const popup = window.open(data.url, 'oauth_google', 'width=600,height=700');
      if (!popup) {
        const msg = 'Pop-up Google OAuth bloqueado pelo navegador. Permita pop-ups para concluir o login.';
        setAuthError(msg);
        throw new Error(msg);
      }

      let expectedCallbackOrigin = origin;
      try {
        if (data.callbackUrl) {
          expectedCallbackOrigin = new URL(data.callbackUrl).origin;
        }
      } catch {
        expectedCallbackOrigin = origin;
      }

      const result = await new Promise<{ profile: AuthUserProfile; sessionToken: string | null }>(
        (resolve, reject) => {
          let settled = false;
          const cleanup = () => {
            window.removeEventListener('message', onMsg);
            window.clearInterval(closePoll);
            window.clearTimeout(timeoutId);
          };

          const onMsg = (event: MessageEvent) => {
            if (
              event.origin !== window.location.origin &&
              event.origin !== expectedCallbackOrigin &&
              !event.origin.endsWith('.run.app') &&
              !event.origin.includes('localhost')
            ) {
              return;
            }
            if (event.data?.type === 'OAUTH_AUTH_SUCCESS' && event.data?.profile) {
              settled = true;
              cleanup();
              const profile = event.data.profile as AuthUserProfile;
              const token =
                typeof event.data.sessionToken === 'string'
                  ? event.data.sessionToken
                  : profile.sessionToken ?? null;
              resolve({ profile, sessionToken: token });
            } else if (event.data?.type === 'OAUTH_AUTH_ERROR') {
              settled = true;
              cleanup();
              reject(new Error(String(event.data.error || 'Falha Google OAuth no callback.')));
            }
          };

          const closePoll = window.setInterval(() => {
            if (popup.closed && !settled) {
              settled = true;
              cleanup();
              reject(new Error('Janela de login Google fechada antes da conclusão.'));
            }
          }, 400);

          const timeoutId = window.setTimeout(() => {
            if (!settled) {
              settled = true;
              cleanup();
              reject(new Error('Tempo esgotado aguardando callback Google OAuth.'));
            }
          }, 120_000);

          window.addEventListener('message', onMsg);
        }
      );

      setBackendProfile(result.profile);
      setSessionToken(result.sessionToken);
      const confirmed = await refreshBackendSession(result.sessionToken ?? undefined);
      return confirmed ?? result.profile;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Falha no login Google OAuth.';
      setAuthError(msg);
      throw err instanceof Error ? err : new Error(msg);
    } finally {
      setAuthBusy(false);
    }
  };

  const signInWithGoogle = async (role: EcosystemRole = 'client'): Promise<User | null> => {
    setAuthBusy(true);
    setAuthError(null);
    setAuthDiagnostic(null);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      const oauthCred = GoogleAuthProvider.credentialFromResult(cred);
      if (oauthCred?.accessToken) {
        setGoogleAccessToken(oauthCred.accessToken);
      }
      if (cred.user) {
        await authenticateFirebaseWithBackend(cred.user, role);
        await ensureUserProfile(cred.user);
      }
      return cred.user ?? null;
    } catch (fbErr) {
      const diag = mapGoogleAuthDiagnostic('Google', fbErr);
      if (
        oauthProviders?.google?.oauthServerConfigured &&
        (diag.code === 'auth/operation-not-allowed' || diag.userMessage.includes('Firebase Console'))
      ) {
        await signInWithGoogleOAuthPopupFallback(role);
        return null;
      }
      setAuthDiagnostic(diag);
      setAuthError(diag.userMessage);
      throw new Error(diag.userMessage);
    } finally {
      setAuthBusy(false);
    }
  };

  const finishFirebaseEmailAuth = async (fbUser: User, role: EcosystemRole): Promise<User | null> => {
    await authenticateFirebaseWithBackend(fbUser, role);
    await ensureUserProfile(fbUser);
    return fbUser;
  };

  const signInWithEmail = async (
    email: string,
    password: string,
    role: EcosystemRole = 'client'
  ): Promise<User | null> => {
    setAuthBusy(true);
    setAuthError(null);
    setAuthDiagnostic(null);
    try {
      const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
      return await finishFirebaseEmailAuth(cred.user, role);
    } catch (err) {
      const diag = mapGoogleAuthDiagnostic('Email/senha', err);
      setAuthDiagnostic(diag);
      setAuthError(diag.userMessage);
      throw new Error(diag.userMessage);
    } finally {
      setAuthBusy(false);
    }
  };

  const registerWithEmail = async (
    email: string,
    password: string,
    displayName: string,
    role: EcosystemRole = 'client'
  ): Promise<User | null> => {
    setAuthBusy(true);
    setAuthError(null);
    setAuthDiagnostic(null);
    try {
      const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
      const cleanName = displayName.trim();
      if (cleanName) await updateProfile(cred.user, { displayName: cleanName });
      return await finishFirebaseEmailAuth(cred.user, role);
    } catch (err) {
      const diag = mapGoogleAuthDiagnostic('Email/senha', err);
      setAuthDiagnostic(diag);
      setAuthError(diag.userMessage);
      throw new Error(diag.userMessage);
    } finally {
      setAuthBusy(false);
    }
  };

  const resetEmailPassword = async (email: string): Promise<void> => {
    setAuthBusy(true);
    setAuthError(null);
    try {
      await sendPasswordResetEmail(auth, email.trim());
    } catch (err) {
      const diag = mapGoogleAuthDiagnostic('Email/senha', err);
      setAuthDiagnostic(diag);
      setAuthError(diag.userMessage);
      throw new Error(diag.userMessage);
    } finally {
      setAuthBusy(false);
    }
  };

  const switchGoogleAccount = async (role: EcosystemRole = 'client'): Promise<User | null> => {
    setAuthBusy(true);
    setAuthError(null);
    setAuthDiagnostic(null);
    await Promise.all([
      signOut(auth).catch(() => {}),
      fetch('/api/auth/logout', { method: 'POST', credentials: 'include' }).catch(() => {}),
    ]);
    setUser(null);
    setBackendProfile(null);
    setSessionToken(null);
    setFirebaseIdToken(null);
    setGoogleAccessToken(null);
    return signInWithGoogle(role);
  };

  const reuseOrSignInGoogle = async (
    role: EcosystemRole = 'client'
  ): Promise<{
    user: User | null;
    profile: AuthUserProfile | null;
    reused: boolean;
  }> => {
    setAuthBusy(true);
    setAuthError(null);
    setAuthDiagnostic(null);
    try {
      if (auth.currentUser) {
        const prof = await authenticateFirebaseWithBackend(auth.currentUser, role);
        await ensureUserProfile(auth.currentUser);
        return { user: auth.currentUser, profile: prof ?? backendProfile, reused: true };
      }

      const existingSession = await refreshBackendSession();
      if (existingSession && existingSession.provider === 'google') {
        return { user: null, profile: existingSession, reused: true };
      }

      const signedUser = await signInWithGoogle(role);
      if (signedUser) {
        const refreshed = await refreshBackendSession();
        return { user: signedUser, profile: refreshed, reused: false };
      }
      const fallbackProf = await refreshBackendSession();
      return { user: null, profile: fallbackProf, reused: false };
    } catch (err) {
      const diag = mapGoogleAuthDiagnostic('Google', err);
      setAuthDiagnostic(diag);
      setAuthError(diag.userMessage);
      throw new Error(diag.userMessage);
    } finally {
      setAuthBusy(false);
    }
  };

  const connectGoogleDrive = async (): Promise<string | null> => {
    setAuthBusy(true);
    setAuthError(null);
    setAuthDiagnostic(null);
    try {
      const cred = await signInWithPopup(auth, googleDriveProvider);
      const oauthCred = GoogleAuthProvider.credentialFromResult(cred);
      const token = oauthCred?.accessToken ?? null;
      setGoogleAccessToken(token);
      if (cred.user) {
        await authenticateFirebaseWithBackend(cred.user);
        await ensureUserProfile(cred.user);
      }
      return token;
    } catch (err) {
      const diag = mapGoogleAuthDiagnostic('Google Drive', err);
      setAuthDiagnostic(diag);
      setAuthError(diag.userMessage);
      throw new Error(diag.userMessage);
    } finally {
      setAuthBusy(false);
    }
  };

  const logout = async () => {
    setAuthBusy(true);
    setAuthError(null);
    setAuthDiagnostic(null);
    try {
      await Promise.all([
        signOut(auth).catch(() => {}),
        fetch('/api/auth/logout', { method: 'POST', credentials: 'include' }).catch(() => {}),
      ]);
      setBackendProfile(null);
      setSessionToken(null);
      setFirebaseIdToken(null);
      setGoogleAccessToken(null);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Falha ao encerrar sessão Google.');
    } finally {
      setAuthBusy(false);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        backendProfile,
        sessionToken,
        firebaseIdToken,
        googleAccessToken,
        oauthProviders,
        callbackUrl,
        authReady,
        authBusy,
        authError,
        authDiagnostic,
        signInWithGoogle,
        signInWithEmail,
        registerWithEmail,
        resetEmailPassword,
        switchGoogleAccount,
        reuseOrSignInGoogle,
        connectGoogleDrive,
        refreshBackendSession,
        logout,
        clearAuthError: () => {
          setAuthError(null);
          setAuthDiagnostic(null);
        },
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth deve ser utilizado dentro de AuthProvider.');
  }
  return ctx;
}
