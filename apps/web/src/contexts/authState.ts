import { createContext, useContext } from 'react';
import type { User, UserRole } from '../types';

export interface RegisterPayload {
  name: string;
  email: string;
  password: string;
  role: UserRole;
  classCode?: string;
  subjectArea?: string;
}

export interface AuthResult {
  ok: boolean;
  error?: string;
  role?: UserRole;
}

interface AuthContextType {
  currentUser: User | null;
  isLoading: boolean;
  sessionError: string | null;
  refreshSession: () => Promise<void>;
  login: (email: string, password: string, rememberMe?: boolean) => Promise<AuthResult>;
  register: (payload: RegisterPayload) => Promise<AuthResult>;
  logout: () => Promise<AuthResult>;
  isLoggingOut: boolean;
  logoutError: string | null;
  updateCurrentUser: (updated: Pick<User, 'name' | 'email' | 'subjectArea'>) => Promise<AuthResult>;
}

export const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth deve ser utilizado dentro de um AuthProvider');
  return context;
}
