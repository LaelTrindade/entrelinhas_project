import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { BookOpen, Eye, EyeOff, AlertCircle, CheckCircle2, UserCheck, GraduationCap } from 'lucide-react';
import { useAuth } from '../../contexts/authState';

export const LoginPage: React.FC = () => {
  const { login } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [error, setError] = useState('');
  const [forgotMessage, setForgotMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setError('');
    setForgotMessage('');

    if (!email.trim()) {
      setError('Por favor, informe seu e-mail.');
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Digite um endereço de e-mail válido (ex: nome@email.com).');
      return;
    }

    if (!password) {
      setError('Por favor, informe sua senha.');
      return;
    }

    setIsSubmitting(true);
    const result = await login(email, password, rememberMe);
    setIsSubmitting(false);
    if (!result.ok) {
      setError(result.error || 'Não foi possível entrar.');
      return;
    }

    navigate(result.role === 'teacher' ? '/professor/dashboard' : '/aluno/dashboard');
  };

  const fillDemo = (demoEmail: string) => {
    setEmail(demoEmail);
    setPassword('EntrelinhasDemo2026!');
    setError('');
    setForgotMessage('');
  };

  const handleForgotPassword = () => {
    setError('');
    setForgotMessage('A recuperação de senha ainda não está disponível. Procure o professor ou a equipe responsável pela plataforma.');
  };

  return (
    <div className="min-h-screen bg-surface-bg flex flex-col justify-center py-10 px-4 sm:px-6 lg:px-8">
      <div className="sm:mx-auto sm:w-full sm:max-w-md text-center">
        <div className="mx-auto w-14 h-14 rounded-2xl bg-brand-primary text-white flex items-center justify-center shadow-sm">
          <BookOpen className="w-8 h-8" />
        </div>
        <h1 className="mt-4 text-3xl font-bold text-brand-primary tracking-tight">Entrelinhas</h1>
        <p className="mt-1.5 text-base text-ink-secondary">
          Ler, escrever e transformar histórias.
        </p>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md">
        <div className="bg-surface-card py-8 px-6 sm:px-10 shadow-sm border border-slate-200 rounded-2xl">
          <h2 className="text-xl font-semibold text-ink-primary mb-6">Acesse sua conta</h2>

          {error && (
            <div
              role="alert"
              className="mb-5 p-3.5 rounded-lg bg-red-50 border border-red-200 text-status-danger text-sm flex items-start gap-2.5"
            >
              <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {forgotMessage && (
            <div
              role="status"
              className="mb-5 p-3.5 rounded-lg bg-brand-light border border-brand-secondary/30 text-brand-primary text-sm flex items-start gap-2.5"
            >
              <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5 text-brand-secondary" />
              <span>{forgotMessage}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate className="space-y-5">
            <div>
              <label htmlFor="email" className="block text-sm font-medium text-ink-primary mb-1.5">
                E-mail
              </label>
              <input
                id="email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="seu.email@entrelinhas.com"
                className="w-full px-4 py-3 rounded-lg border border-slate-300 text-ink-primary placeholder-slate-400 focus:border-brand-secondary transition-colors"
              />
            </div>

            <div>
              <label htmlFor="password" className="block text-sm font-medium text-ink-primary mb-1.5">
                Senha
              </label>
              <div className="relative">
                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Digite sua senha"
                  className="w-full px-4 py-3 pr-12 rounded-lg border border-slate-300 text-ink-primary placeholder-slate-400 focus:border-brand-secondary transition-colors"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? 'Ocultar senha' : 'Visualizar senha'}
                  className="absolute inset-y-0 right-0 px-3.5 flex items-center text-ink-secondary hover:text-ink-primary"
                >
                  {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
              <label className="flex items-center gap-2 cursor-pointer select-none">
                <input
                  aria-describedby="remember-help"
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="w-4 h-4 rounded border-slate-300 text-brand-primary focus:ring-brand-secondary"
                />
                <span className="text-ink-primary">Lembrar de mim</span>
              </label>

              <button
                type="button"
                onClick={handleForgotPassword}
                className="font-medium text-brand-secondary hover:text-brand-primary hover:underline"
              >
                Esqueci minha senha
              </button>
            </div>

            <p id="remember-help" className="text-xs text-ink-secondary">Sem marcar esta opção, a sessão dura até você fechar o navegador.</p>

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full py-3.5 px-4 rounded-lg bg-brand-primary hover:bg-brand-secondary text-white font-semibold text-base transition-colors shadow-sm min-h-[48px]"
            >
              {isSubmitting ? 'Entrando…' : 'Entrar'}
            </button>
          </form>

          <div className="mt-6 pt-5 border-t border-slate-200 text-center">
            <p className="text-sm text-ink-secondary">
              Ainda não tem uma conta?{' '}
              <Link
                to="/cadastro"
                className="font-semibold text-brand-secondary hover:text-brand-primary hover:underline"
              >
                Cadastre-se gratuitamente
              </Link>
            </p>
          </div>
        </div>

        {/* Acesso rápido para demonstração */}
        {import.meta.env.DEV && <div className="mt-6 bg-brand-light/70 border border-brand-secondary/20 rounded-xl p-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-brand-primary mb-2.5">
            Contas demonstrativas locais
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => fillDemo('aluno@entrelinhas.com')}
              className="flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg bg-white border border-slate-200 hover:border-brand-secondary text-sm font-medium text-ink-primary transition-colors"
            >
              <GraduationCap className="w-4 h-4 text-brand-secondary" />
              <span>Usar conta Aluno</span>
            </button>
            <button
              type="button"
              onClick={() => fillDemo('professor@entrelinhas.com')}
              className="flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg bg-white border border-slate-200 hover:border-brand-secondary text-sm font-medium text-ink-primary transition-colors"
            >
              <UserCheck className="w-4 h-4 text-brand-primary" />
              <span>Usar conta Professor</span>
            </button>
          </div>
        </div>}
      </div>
    </div>
  );
};
