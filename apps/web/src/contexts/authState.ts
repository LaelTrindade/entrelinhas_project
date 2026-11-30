import { createContext, useContext } from 'react';
import type { User, UserRole } from '../types';

export interface RegisterPayload {
  name: string;
  email: string;
  password: string;
  role: UserRole;
  classGroup?: string;
  subjectArea?: string;
}

interface AuthContextType {
  currentUser: User | null;
  login: (email: string, password: string, rememberMe?: boolean) => { ok: boolean; error?: string; role?: UserRole };
  register: (payload: RegisterPayload) => { ok: boolean; error?: string; role?: UserRole };
  logout: () => void;
  updateCurrentUser: (updated: User) => void;
}

export const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth deve ser utilizado dentro de um AuthProvider');
  }
  return context;
}
