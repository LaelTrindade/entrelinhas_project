import React, { createContext, useContext, useState } from 'react';
import type { User, UserRole } from '../types';
import { useData } from './DataContext';

const SESSION_KEY = 'entrelinhas_current_user_id_v1';

interface RegisterPayload {
  name: string;
  email: string;
  password: string;
  role: UserRole;
  classGroup?: string;
  subjectArea?: string;
}

interface AuthContextType {
  currentUser: User | null;
  login: (email: string, password: string) => { ok: boolean; error?: string; role?: UserRole };
  register: (payload: RegisterPayload) => { ok: boolean; error?: string; role?: UserRole };
  logout: () => void;
  updateCurrentUser: (updated: User) => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { users, addUser, updateUser } = useData();
  const [currentUserId, setCurrentUserId] = useState<string | null>(() =>
    localStorage.getItem(SESSION_KEY)
  );

  const currentUser = users.find((u) => u.id === currentUserId) || null;

  const login = (email: string, password: string) => {
    const normalizedEmail = email.trim().toLowerCase();
    const found = users.find((u) => u.email.toLowerCase() === normalizedEmail);

    if (!found) {
      return { ok: false, error: 'E-mail não encontrado. Verifique os dados ou crie uma conta.' };
    }

    if (found.password !== password) {
      return { ok: false, error: 'Senha incorreta. Tente novamente.' };
    }

    localStorage.setItem(SESSION_KEY, found.id);
    setCurrentUserId(found.id);
    return { ok: true, role: found.role };
  };

  const register = (payload: RegisterPayload) => {
    const normalizedEmail = payload.email.trim().toLowerCase();
    const alreadyExists = users.some((u) => u.email.toLowerCase() === normalizedEmail);

    if (alreadyExists) {
      return {
        ok: false,
        error: 'Este e-mail já está cadastrado na plataforma. Utilize outro e-mail ou faça login.',
      };
    }

    const newUser: User = {
      id: `${payload.role}-${Date.now()}`,
      name: payload.name.trim(),
      email: normalizedEmail,
      password: payload.password,
      role: payload.role,
      classGroup: payload.role === 'student' ? payload.classGroup?.trim() : undefined,
      subjectArea: payload.role === 'teacher' ? payload.subjectArea?.trim() : undefined,
    };

    addUser(newUser);
    localStorage.setItem(SESSION_KEY, newUser.id);
    setCurrentUserId(newUser.id);
    return { ok: true, role: newUser.role };
  };

  const logout = () => {
    localStorage.removeItem(SESSION_KEY);
    setCurrentUserId(null);
  };

  const updateCurrentUser = (updated: User) => {
    updateUser(updated);
  };

  return (
    <AuthContext.Provider value={{ currentUser, login, register, logout, updateCurrentUser }}>
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth deve ser utilizado dentro de um AuthProvider');
  }
  return context;
}