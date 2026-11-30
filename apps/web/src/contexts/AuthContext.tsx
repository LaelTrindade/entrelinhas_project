import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import type { User } from '../types';
import { AuthContext, type AuthResult, type RegisterPayload } from './authState';
import { ApiError, apiErrorMessage, apiRequest, SESSION_EXPIRED_EVENT } from '../services/apiClient';

function clearLegacyCredentials() {
  try {
    localStorage.removeItem('entrelinhas_current_user_id_v1');
    localStorage.removeItem('entrelinhas_users_v1');
    sessionStorage.removeItem('entrelinhas_current_user_id_v1');
  } catch {
    // Authentication uses server cookies even when browser storage is disabled.
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [sessionError, setSessionError] = useState<string | null>(null);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState<string | null>(null);
  const revision = useRef(0);

  const restoreSession = useCallback(async (requestRevision: number, signal?: AbortSignal) => {
    try {
      const { user } = await apiRequest<{ user: User }>('/api/auth/me', { requireAuth: false, signal });
      if (revision.current === requestRevision && !signal?.aborted) setCurrentUser(user);
    } catch (error) {
      if (revision.current !== requestRevision || signal?.aborted) return;
      if (error instanceof ApiError && error.status === 401) setCurrentUser(null);
      else setSessionError(apiErrorMessage(error));
    } finally {
      if (revision.current === requestRevision && !signal?.aborted) setIsLoading(false);
    }
  }, []);

  const refreshSession = useCallback(async () => {
    setIsLoading(true);
    setSessionError(null);
    await restoreSession(++revision.current);
  }, [restoreSession]);

  useEffect(() => {
    clearLegacyCredentials();
    const controller = new AbortController();
    void restoreSession(++revision.current, controller.signal);
    const expireSession = () => {
      revision.current++;
      setCurrentUser(null);
      setSessionError(null);
      setIsLoading(false);
    };
    window.addEventListener(SESSION_EXPIRED_EVENT, expireSession);
    return () => {
      controller.abort();
      window.removeEventListener(SESSION_EXPIRED_EVENT, expireSession);
    };
  }, [restoreSession]);

  const authenticate = async (path: string, body: unknown): Promise<AuthResult> => {
    const requestRevision = ++revision.current;
    try {
      const { user } = await apiRequest<{ user: User }>(path, { method: 'POST', body, requireAuth: false });
      if (revision.current !== requestRevision) return { ok: false, error: 'A sessão mudou. Tente entrar novamente.' };
      setCurrentUser(user);
      setSessionError(null);
      setLogoutError(null);
      return { ok: true, role: user.role };
    } catch (error) {
      return { ok: false, error: apiErrorMessage(error) };
    } finally {
      if (revision.current === requestRevision) setIsLoading(false);
    }
  };

  const login = (email: string, password: string, rememberMe = true) =>
    authenticate('/api/auth/login', { email: email.trim().toLowerCase(), password, rememberMe });

  const register = (payload: RegisterPayload) => authenticate('/api/auth/register', {
    ...payload,
    email: payload.email.trim().toLowerCase(),
    name: payload.name.trim(),
  });

  const logout = async (): Promise<AuthResult> => {
    if (isLoggingOut) return { ok: false };
    setIsLoggingOut(true);
    setLogoutError(null);
    try {
      await apiRequest<void>('/api/auth/logout', { method: 'POST' });
      revision.current++;
      setCurrentUser(null);
      setSessionError(null);
      clearLegacyCredentials();
      return { ok: true };
    } catch (error) {
      const message = apiErrorMessage(error);
      setLogoutError(message);
      return { ok: false, error: message };
    } finally {
      setIsLoggingOut(false);
    }
  };

  const updateCurrentUser = async (updated: Pick<User, 'name' | 'email' | 'subjectArea'>): Promise<AuthResult> => {
    const requestRevision = revision.current;
    try {
      const { user } = await apiRequest<{ user: User }>('/api/auth/me', {
        method: 'PATCH',
        body: { name: updated.name, email: updated.email, subjectArea: updated.subjectArea },
      });
      if (revision.current !== requestRevision) return { ok: false, error: 'A sessão mudou. Entre novamente.' };
      setCurrentUser(user);
      return { ok: true, role: user.role };
    } catch (error) {
      return { ok: false, error: apiErrorMessage(error) };
    }
  };

  return (
    <AuthContext.Provider value={{ currentUser, isLoading, sessionError, refreshSession, login, register, logout, isLoggingOut, logoutError, updateCurrentUser }}>
      {children}
    </AuthContext.Provider>
  );
}
