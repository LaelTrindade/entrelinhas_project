import React, { useState } from 'react';
import type { User } from '../types';
import { AuthContext, type RegisterPayload } from './authState';
import { useData } from './dataState';
import { clearSession, readSession, saveSession } from '../utils/sessionStorage';

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { users, addUser, updateUser } = useData();
  const [currentUserId, setCurrentUserId] = useState<string | null>(readSession);

  const currentUser = users.find((u) => u.id === currentUserId) || null;

  const login = (email: string, password: string, rememberMe = true) => {
    const normalizedEmail = email.trim().toLowerCase();
    const found = users.find((u) => u.email.toLowerCase() === normalizedEmail);

    if (!found) {
      return { ok: false, error: 'E-mail não encontrado. Verifique os dados ou crie uma conta.' };
    }

    if (found.password !== password) {
      return { ok: false, error: 'Senha incorreta. Tente novamente.' };
    }

    saveSession(found.id, rememberMe);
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
    saveSession(newUser.id, true);
    setCurrentUserId(newUser.id);
    return { ok: true, role: newUser.role };
  };

  const logout = () => {
    clearSession();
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
