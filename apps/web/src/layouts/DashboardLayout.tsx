import React, { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  BookOpen,
  LayoutDashboard,
  Library,
  Star,
  PenTool,
  MessageSquare,
  Users,
  FileCheck,
  UserCircle,
  Bell,
  Menu,
  X,
  LogOut,
  ChevronDown,
} from 'lucide-react';
import type { AuthResult } from '../contexts/authState';
import { apiErrorMessage } from '../services/apiClient';
import type { User, AppNotification } from '../types';

interface DashboardLayoutProps {
  user: User;
  notifications?: AppNotification[];
  onMarkAllRead?: () => Promise<void>;
  dataLoading: boolean;
  dataError: string;
  onReload: () => void;
  onLogout: () => Promise<AuthResult>;
  isLoggingOut: boolean;
  logoutError: string | null;
}

export const DashboardLayout: React.FC<DashboardLayoutProps> = ({
  user,
  notifications = [],
  onMarkAllRead,
  onLogout,
  isLoggingOut,
  logoutError,
  dataLoading,
  dataError,
  onReload,
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const navigate = useNavigate();
  const [markingRead, setMarkingRead] = useState(false);
  const [notificationError, setNotificationError] = useState('');
  const markRead = async () => {
    if (!onMarkAllRead || markingRead) return;
    setMarkingRead(true);
    setNotificationError('');
    try {
      await onMarkAllRead();
    } catch (error) {
      setNotificationError(apiErrorMessage(error));
    } finally {
      setMarkingRead(false);
    }
  };

  const unreadCount = notifications.filter((n) => !n.read).length;

  const studentNav = [
    { to: '/aluno/dashboard', label: 'Início', icon: LayoutDashboard },
    { to: '/aluno/acervo', label: 'Acervo de Livros', icon: Library },
    { to: '/aluno/biblioteca', label: 'Minha Biblioteca', icon: BookOpen },
    { to: '/aluno/resenhas', label: 'Minhas Resenhas', icon: Star },
    { to: '/aluno/redacoes', label: 'Redações', icon: PenTool },
    { to: '/aluno/assistente', label: 'Assistente de estudos', icon: MessageSquare },
    { to: '/aluno/talk-back', label: 'Talk Back', icon: MessageSquare },
  ];

  const teacherNav = [
    { to: '/professor/dashboard', label: 'Painel Inicial', icon: LayoutDashboard },
    { to: '/professor/redacoes', label: 'Avaliar Redações', icon: FileCheck },
    { to: '/professor/alunos', label: 'Alunos', icon: Users },
    { to: '/professor/acervo', label: 'Gerenciar Acervo', icon: Library },
    { to: '/professor/assistente', label: 'Assistente de estudos', icon: MessageSquare },
    { to: '/professor/talk-back', label: 'Talk Back', icon: MessageSquare },
    { to: '/professor/perfil', label: 'Meu Perfil', icon: UserCircle },
  ];

  const navItems = user.role === 'student' ? studentNav : teacherNav;

  const renderNavLinks = (onItemClick?: () => void) => (
    <nav className="flex-1 px-3 py-4 space-y-1.5" aria-label="Menu principal">
      {navItems.map((item) => {
        const Icon = item.icon;
        return (
          <NavLink
            key={item.to}
            to={item.to}
            onClick={onItemClick}
            className={({ isActive }) =>
              `flex items-center gap-3 px-4 py-3 rounded-lg text-base font-medium transition-colors min-h-[48px] ${
                isActive
                  ? 'bg-brand-light text-brand-primary font-semibold'
                  : 'text-ink-secondary hover:bg-slate-100 hover:text-ink-primary'
              }`
            }
          >
            <Icon className="w-5 h-5 shrink-0" />
            <span>{item.label}</span>
          </NavLink>
        );
      })}
    </nav>
  );

  return (
    <div className="min-h-screen flex bg-surface-bg text-ink-primary">
      {/* Sidebar Desktop */}
      <aside className="hidden md:flex md:w-64 md:flex-col md:fixed md:inset-y-0 bg-surface-card border-r border-slate-200">
        <div className="flex items-center gap-3 h-16 px-6 border-b border-slate-200">
          <div className="w-9 h-9 rounded-lg bg-brand-primary flex items-center justify-center text-white font-bold text-lg">
            E
          </div>
          <div>
            <span className="font-bold text-lg text-brand-primary tracking-tight block leading-none">
              Entrelinhas
            </span>
            <span className="text-xs text-ink-secondary">Plataforma EJA</span>
          </div>
        </div>

        {renderNavLinks()}

        <div className="p-4 border-t border-slate-200">
          <button
            onClick={() => void onLogout()}
            disabled={isLoggingOut}
            className="flex items-center gap-3 w-full px-4 py-3 text-base font-medium text-status-danger hover:bg-red-50 rounded-lg transition-colors min-h-[48px]"
          >
            <LogOut className="w-5 h-5" />
            <span>{isLoggingOut ? 'Saindo…' : 'Sair da conta'}</span>
          </button>
        </div>
      </aside>

      {/* Drawer Mobile */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex">
          <div className="fixed inset-0 bg-slate-900/50" onClick={() => setMobileMenuOpen(false)} />
          <div className="relative flex flex-col w-72 max-w-xs bg-surface-card h-full shadow-xl z-10">
            <div className="flex items-center justify-between h-16 px-5 border-b border-slate-200">
              <span className="font-bold text-lg text-brand-primary">Entrelinhas</span>
              <button
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Fechar menu"
                className="p-2 rounded-lg text-ink-secondary hover:bg-slate-100"
              >
                <X className="w-6 h-6" />
              </button>
            </div>
            {renderNavLinks(() => setMobileMenuOpen(false))}
            <div className="p-4 border-t border-slate-200">
              <button
                onClick={() => void onLogout()}
                disabled={isLoggingOut}
                className="flex items-center gap-3 w-full px-4 py-3 text-base font-medium text-status-danger hover:bg-red-50 rounded-lg"
              >
                <LogOut className="w-5 h-5" />
                <span>{isLoggingOut ? 'Saindo…' : 'Sair da conta'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Área Principal */}
      <div className="flex-1 flex flex-col md:pl-64 min-w-0">
        {/* Cabeçalho Superior */}
        <header className="sticky top-0 z-30 h-16 bg-surface-card border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Abrir menu de navegação"
              className="md:hidden p-2.5 rounded-lg text-ink-primary hover:bg-slate-100"
            >
              <Menu className="w-6 h-6" />
            </button>
            <span className="hidden sm:inline-block text-sm font-medium px-3 py-1 rounded-full bg-brand-light text-brand-primary">
              {user.role === 'student' ? 'Área do Aluno' : 'Área do Professor'}
            </span>
          </div>

          <div className="flex items-center gap-3 sm:gap-4">
            {/* Notificações */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setNotificationsOpen(!notificationsOpen);
                  setProfileMenuOpen(false);
                }}
                aria-label="Notificações"
                className="relative p-2.5 rounded-lg text-ink-secondary hover:bg-slate-100 hover:text-ink-primary transition-colors"
              >
                <Bell className="w-5 h-5" />
                {unreadCount > 0 && (
                  <span className="absolute top-1.5 right-1.5 w-4 h-4 rounded-full bg-status-danger text-white text-[11px] font-bold flex items-center justify-center">
                    {unreadCount}
                  </span>
                )}
              </button>

              {notificationsOpen && (
                <div className="absolute right-0 mt-2 w-80 bg-surface-card rounded-xl shadow-lg border border-slate-200 py-2 z-50">
                  <div className="px-4 py-2 border-b border-slate-100 flex items-center justify-between">
                    <span className="font-semibold text-sm">Notificações</span>
                    {unreadCount > 0 && onMarkAllRead && (
                      <button
                        onClick={() => void markRead()}
                        disabled={markingRead}
                        className="text-xs text-brand-secondary hover:underline"
                      >
                        Marcar como lidas
                      </button>
                    )}
                  </div>
                  {notificationError && (
                    <p role="alert" className="p-3 text-sm text-status-danger">
                      {notificationError}
                    </p>
                  )}
                  <div className="max-h-72 overflow-y-auto divide-y divide-slate-100">
                    {notifications.length === 0 ? (
                      <p className="px-4 py-6 text-sm text-ink-secondary text-center">
                        Nenhuma notificação no momento.
                      </p>
                    ) : (
                      notifications.map((notif) => (
                        <button
                          key={notif.id}
                          onClick={() => {
                            setNotificationsOpen(false);
                            navigate(notif.linkTo);
                          }}
                          className={`w-full text-left px-4 py-3 hover:bg-slate-50 transition-colors ${
                            !notif.read ? 'bg-brand-light/40' : ''
                          }`}
                        >
                          <p className="text-sm font-medium text-ink-primary">{notif.title}</p>
                          <p className="text-xs text-ink-secondary mt-0.5">{notif.message}</p>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Menu de Perfil */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setProfileMenuOpen(!profileMenuOpen);
                  setNotificationsOpen(false);
                }}
                className="flex items-center gap-2.5 py-1.5 px-2.5 rounded-lg hover:bg-slate-100 transition-colors"
              >
                <div className="w-9 h-9 rounded-full bg-brand-secondary text-white font-semibold flex items-center justify-center text-sm">
                  {user.name.charAt(0).toUpperCase()}
                </div>
                <div className="hidden sm:block text-left">
                  <p className="text-sm font-semibold text-ink-primary leading-tight">
                    {user.name}
                  </p>
                  <p className="text-xs text-ink-secondary">
                    {user.role === 'student'
                      ? user.classGroup || 'Aluno EJA'
                      : user.subjectArea || 'Professor(a)'}
                  </p>
                </div>
                <ChevronDown className="w-4 h-4 text-ink-secondary" />
              </button>

              {profileMenuOpen && (
                <div className="absolute right-0 mt-2 w-56 bg-surface-card rounded-xl shadow-lg border border-slate-200 py-1.5 z-50">
                  <div className="px-4 py-2 border-b border-slate-100">
                    <p className="text-sm font-medium truncate">{user.name}</p>
                    <p className="text-xs text-ink-secondary truncate">{user.email}</p>
                  </div>
                  {user.role === 'teacher' && (
                    <button
                      onClick={() => {
                        setProfileMenuOpen(false);
                        navigate('/professor/perfil');
                      }}
                      className="w-full text-left px-4 py-2.5 text-sm hover:bg-slate-50 flex items-center gap-2"
                    >
                      <UserCircle className="w-4 h-4" />
                      <span>Meu Perfil</span>
                    </button>
                  )}
                  <button
                    onClick={() => void onLogout()}
                    disabled={isLoggingOut}
                    className="w-full text-left px-4 py-2.5 text-sm text-status-danger hover:bg-red-50 flex items-center gap-2"
                  >
                    <LogOut className="w-4 h-4" />
                    <span>{isLoggingOut ? 'Saindo…' : 'Sair'}</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Área Central de Conteúdo */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {logoutError && (
            <div
              role="alert"
              className="mb-5 rounded-xl border border-red-200 bg-red-50 p-4 text-status-danger"
            >
              {logoutError}
            </div>
          )}
          {dataError && (
            <div
              role="alert"
              className="mb-5 rounded-xl border border-red-200 bg-red-50 p-4 text-status-danger"
            >
              <p>{dataError}</p>
              <button
                type="button"
                onClick={onReload}
                className="mt-2 min-h-[44px] font-semibold underline"
              >
                Tentar carregar novamente
              </button>
            </div>
          )}
          {dataLoading ? (
            <p role="status" className="p-8 text-center text-ink-secondary">
              {dataError ? 'Os dados ainda não estão disponíveis.' : 'Carregando seus dados…'}
            </p>
          ) : (
            <Outlet key={user.id} />
          )}
        </main>
      </div>
    </div>
  );
};
