import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { BookOpen, AlertCircle, GraduationCap, UserCheck } from 'lucide-react';
import { useAuth } from '../../contexts/authState';
import type { UserRole } from '../../types';

export const RegisterPage: React.FC = () => {
  const { register } = useAuth();
  const navigate = useNavigate();

  const [role, setRole] = useState<UserRole>('student');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [classCode, setClassCode] = useState('');
  const [subjectArea, setSubjectArea] = useState('');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setError('');

    if (!name.trim()) {
      setError('Por favor, informe seu nome completo.');
      return;
    }

    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Por favor, informe um e-mail válido.');
      return;
    }

    if (password.length < 8) {
      setError('A senha deve ter pelo menos 8 caracteres.');
      return;
    }

    if (password !== confirmPassword) {
      setError('As senhas digitadas não coincidem.');
      return;
    }

    if (role === 'teacher' && !subjectArea.trim()) {
      setError('Por favor, informe sua área de atuação ou disciplina.');
      return;
    }

    setIsSubmitting(true);
    const result = await register({
      name,
      email,
      password,
      role,
      classCode: role === 'student' ? classCode.trim() || undefined : undefined,
      subjectArea: role === 'teacher' ? subjectArea : undefined,
    });

    setIsSubmitting(false);
    if (!result.ok) {
      setError(result.error || 'Erro ao concluir cadastro.');
      return;
    }

    navigate(result.role === 'teacher' ? '/professor/dashboard' : '/aluno/dashboard');
  };

  return (
    <div className="min-h-screen bg-surface-bg flex flex-col justify-center py-10 px-4 sm:px-6 lg:px-8">
      <div className="sm:mx-auto sm:w-full sm:max-w-lg text-center">
        <div className="mx-auto w-14 h-14 rounded-2xl bg-brand-primary text-white flex items-center justify-center shadow-sm">
          <BookOpen className="w-8 h-8" />
        </div>
        <h1 className="mt-4 text-3xl font-bold text-brand-primary tracking-tight">Criar Conta</h1>
        <p className="mt-1.5 text-base text-ink-secondary">
          Faça parte da comunidade de leitura e escrita Entrelinhas.
        </p>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-lg">
        <div className="bg-surface-card py-8 px-6 sm:px-10 shadow-sm border border-slate-200 rounded-2xl">
          {/* Seletor de Perfil */}
          <div className="mb-6">
            <span className="block text-sm font-medium text-ink-primary mb-2">
              Selecione seu perfil de acesso
            </span>
            <div className="grid grid-cols-2 gap-3" role="radiogroup" aria-label="Tipo de usuário">
              <button
                type="button"
                role="radio"
                aria-checked={role === 'student'}
                onClick={() => {
                  setRole('student');
                  setError('');
                }}
                className={`flex items-center justify-center gap-2.5 p-3.5 rounded-xl border-2 font-semibold text-base transition-all min-h-[52px] ${
                  role === 'student'
                    ? 'border-brand-primary bg-brand-light text-brand-primary'
                    : 'border-slate-200 bg-white text-ink-secondary hover:border-slate-300'
                }`}
              >
                <GraduationCap className="w-5 h-5" />
                <span>Sou Aluno</span>
              </button>

              <button
                type="button"
                role="radio"
                aria-checked={role === 'teacher'}
                onClick={() => {
                  setRole('teacher');
                  setError('');
                }}
                className={`flex items-center justify-center gap-2.5 p-3.5 rounded-xl border-2 font-semibold text-base transition-all min-h-[52px] ${
                  role === 'teacher'
                    ? 'border-brand-primary bg-brand-light text-brand-primary'
                    : 'border-slate-200 bg-white text-ink-secondary hover:border-slate-300'
                }`}
              >
                <UserCheck className="w-5 h-5" />
                <span>Sou Professor</span>
              </button>
            </div>
          </div>

          {error && (
            <div
              role="alert"
              className="mb-5 p-3.5 rounded-lg bg-red-50 border border-red-200 text-status-danger text-sm flex items-start gap-2.5"
            >
              <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            <div>
              <label htmlFor="name" className="block text-sm font-medium text-ink-primary mb-1">
                Nome completo
              </label>
              <input
                id="name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Digite seu nome completo"
                className="w-full px-4 py-3 rounded-lg border border-slate-300 text-ink-primary focus:border-brand-secondary"
              />
            </div>

            <div>
              <label htmlFor="reg-email" className="block text-sm font-medium text-ink-primary mb-1">
                E-mail
              </label>
              <input
                id="reg-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="exemplo@email.com"
                className="w-full px-4 py-3 rounded-lg border border-slate-300 text-ink-primary focus:border-brand-secondary"
              />
            </div>

            {role === 'teacher' && <p className="text-sm text-ink-secondary">A equipe responsável vinculará sua conta às turmas após o cadastro.</p>}

            {/* Campo dinâmico por perfil */}
            {role === 'student' ? (
              <div>
                <label htmlFor="classGroup" className="block text-sm font-medium text-ink-primary mb-1">
                  Código da turma (opcional)
                </label>
                <input
                  id="classGroup"
                  type="text"
                  value={classCode}
                  onChange={(e) => setClassCode(e.target.value)}
                  placeholder="Código fornecido pelo professor"
                  className="w-full px-4 py-3 rounded-lg border border-slate-300 text-ink-primary focus:border-brand-secondary"
                />
              </div>
            ) : (
              <div>
                <label htmlFor="subjectArea" className="block text-sm font-medium text-ink-primary mb-1">
                  Área de atuação ou disciplina
                </label>
                <input
                  id="subjectArea"
                  type="text"
                  value={subjectArea}
                  onChange={(e) => setSubjectArea(e.target.value)}
                  placeholder="Ex: Língua Portuguesa e Redação"
                  className="w-full px-4 py-3 rounded-lg border border-slate-300 text-ink-primary focus:border-brand-secondary"
                />
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="reg-password" className="block text-sm font-medium text-ink-primary mb-1">
                  Senha
                </label>
                <input
                  id="reg-password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Mínimo 8 caracteres"
                  className="w-full px-4 py-3 rounded-lg border border-slate-300 text-ink-primary focus:border-brand-secondary"
                />
              </div>

              <div>
                <label
                  htmlFor="confirm-password"
                  className="block text-sm font-medium text-ink-primary mb-1"
                >
                  Confirmar senha
                </label>
                <input
                  id="confirm-password"
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Repita a senha"
                  className="w-full px-4 py-3 rounded-lg border border-slate-300 text-ink-primary focus:border-brand-secondary"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full mt-2 py-3.5 px-4 rounded-lg bg-brand-primary hover:bg-brand-secondary text-white font-semibold text-base transition-colors shadow-sm min-h-[48px]"
            >
              {isSubmitting ? 'Criando conta…' : 'Concluir Cadastro'}
            </button>
          </form>

          <div className="mt-6 pt-5 border-t border-slate-200 text-center">
            <p className="text-sm text-ink-secondary">
              Já possui uma conta?{' '}
              <Link
                to="/login"
                className="font-semibold text-brand-secondary hover:text-brand-primary hover:underline"
              >
                Voltar para o Login
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};