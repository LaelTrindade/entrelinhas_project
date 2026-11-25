import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Users,
  FileText,
  Clock,
  CheckCircle2,
  ArrowRight,
  Megaphone,
  Activity,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useData } from '../../contexts/DataContext';

export const TeacherDashboard: React.FC = () => {
  const { currentUser } = useAuth();
  const { users, essays, talkBackPosts } = useData();
  const navigate = useNavigate();

  if (!currentUser) return null;

  const nameParts = currentUser.name.trim().split(/\s+/);
  const hasTitle = /^(prof\.?|profa\.?|professor|professora)$/i.test(nameParts[0] || '');
  const greetingName = hasTitle
    ? `${nameParts[0]} ${nameParts[1] || ''}`.trim()
    : `Prof. ${nameParts[0]}`;

  const students = users.filter((u) => u.role === 'student');
  const receivedEssays = essays.filter(
    (e) => e.status === 'pending_review' || e.status === 'evaluated'
  );
  const pendingEssays = essays.filter((e) => e.status === 'pending_review');
  const evaluatedEssays = essays.filter((e) => e.status === 'evaluated');

  const announcements = talkBackPosts
    .filter((post) => post.type === 'announcement')
    .slice(0, 3);

  const recentActivities = [
    ...pendingEssays.map((e) => ({
      id: `act-pend-${e.id}`,
      text: `${e.studentName} enviou a redação "${e.title}".`,
      date: e.submittedAt || e.updatedAt,
      badge: 'Nova redação',
      badgeClass: 'bg-amber-50 text-status-warning',
    })),
    ...evaluatedEssays.map((e) => ({
      id: `act-eval-${e.id}`,
      text: `Avaliação concluída para "${e.title}" (${e.studentName}).`,
      date: e.teacherEvaluation?.evaluatedAt || e.updatedAt,
      badge: 'Avaliada',
      badgeClass: 'bg-emerald-50 text-status-success',
    })),
    ...students.slice(-2).map((s) => ({
      id: `act-stu-${s.id}`,
      text: `Aluno(a) cadastrado(a): ${s.name} (${s.classGroup || 'EJA'}).`,
      date: new Date().toISOString(),
      badge: 'Aluno',
      badgeClass: 'bg-brand-light text-brand-primary',
    })),
  ].slice(0, 5);

  return (
    <div className="space-y-8">
      <section className="bg-surface-card border border-slate-200 rounded-2xl p-6 sm:p-8 shadow-sm">
        <h1 className="text-2xl sm:text-3xl font-bold text-brand-primary">
          Boas-vindas, {greetingName}!
        </h1>
        <p className="text-base text-ink-secondary mt-1">
          Acompanhe o desempenho dos alunos, avalie redações e gerencie os materiais de leitura.
        </p>
      </section>

      <section aria-label="Indicadores docentes" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-surface-card border border-slate-200 rounded-xl p-5 shadow-sm flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-brand-light text-brand-primary flex items-center justify-center shrink-0">
            <Users className="w-6 h-6" />
          </div>
          <div>
            <p className="text-sm text-ink-secondary font-medium">Alunos cadastrados</p>
            <p className="text-2xl font-bold text-ink-primary">{students.length}</p>
          </div>
        </div>

        <div className="bg-surface-card border border-slate-200 rounded-xl p-5 shadow-sm flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-brand-light text-brand-secondary flex items-center justify-center shrink-0">
            <FileText className="w-6 h-6" />
          </div>
          <div>
            <p className="text-sm text-ink-secondary font-medium">Redações recebidas</p>
            <p className="text-2xl font-bold text-ink-primary">{receivedEssays.length}</p>
          </div>
        </div>

        <div className="bg-surface-card border border-amber-200 rounded-xl p-5 shadow-sm flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-amber-50 text-status-warning flex items-center justify-center shrink-0">
            <Clock className="w-6 h-6" />
          </div>
          <div>
            <p className="text-sm text-ink-secondary font-medium">Aguardando avaliação</p>
            <p className="text-2xl font-bold text-status-warning">{pendingEssays.length}</p>
          </div>
        </div>

        <div className="bg-surface-card border border-slate-200 rounded-xl p-5 shadow-sm flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-emerald-50 text-status-success flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-6 h-6" />
          </div>
          <div>
            <p className="text-sm text-ink-secondary font-medium">Redações já avaliadas</p>
            <p className="text-2xl font-bold text-ink-primary">{evaluatedEssays.length}</p>
          </div>
        </div>
      </section>

      <section className="bg-surface-card border border-slate-200 rounded-2xl p-6 shadow-sm space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold text-ink-primary">Redações pendentes de avaliação</h2>
          <Link
            to="/professor/redacoes"
            className="text-sm font-semibold text-brand-secondary hover:text-brand-primary flex items-center gap-1"
          >
            <span>Ver todas</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        {pendingEssays.length === 0 ? (
          <p className="text-sm text-ink-secondary py-6 text-center bg-slate-50 rounded-xl">
            Nenhuma redação aguardando avaliação no momento.
          </p>
        ) : (
          <div className="divide-y divide-slate-200">
            {pendingEssays.map((essay) => (
              <div
                key={essay.id}
                className="py-4 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-sm text-brand-primary">
                      {essay.studentName}
                    </span>
                    <span className="text-xs px-2.5 py-0.5 rounded-full bg-amber-50 text-status-warning font-semibold">
                      Aguardando avaliação
                    </span>
                  </div>
                  <h3 className="font-bold text-base text-ink-primary truncate">{essay.title}</h3>
                  <p className="text-xs text-ink-secondary">
                    Turma: {essay.studentClass} • Enviada em{' '}
                    {essay.submittedAt
                      ? new Date(essay.submittedAt).toLocaleDateString('pt-BR')
                      : '-'}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => navigate(`/professor/redacoes/${essay.id}`)}
                  className="inline-flex items-center justify-center px-5 py-2.5 rounded-xl bg-brand-primary hover:bg-brand-secondary text-white font-semibold text-sm shrink-0 transition-colors"
                >
                  Avaliar
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="bg-surface-card border border-slate-200 rounded-2xl p-6 shadow-sm space-y-4">
          <h2 className="text-lg font-bold text-ink-primary flex items-center gap-2">
            <Activity className="w-5 h-5 text-brand-secondary" />
            <span>Atividades recentes</span>
          </h2>

          <div className="space-y-3">
            {recentActivities.map((act) => (
              <div
                key={act.id}
                className="p-3.5 rounded-xl border border-slate-100 bg-slate-50/70 flex items-start justify-between gap-3"
              >
                <p className="text-sm text-ink-primary">{act.text}</p>
                <span
                  className={`text-xs font-semibold px-2.5 py-0.5 rounded-full shrink-0 ${act.badgeClass}`}
                >
                  {act.badge}
                </span>
              </div>
            ))}
          </div>
        </section>

        <section className="bg-surface-card border border-slate-200 rounded-2xl p-6 shadow-sm flex flex-col justify-between space-y-4">
          <div>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold text-ink-primary flex items-center gap-2">
                <Megaphone className="w-5 h-5 text-brand-secondary" />
                <span>Últimos comunicados</span>
              </h2>
              <Link
                to="/professor/talk-back"
                className="text-sm font-semibold text-brand-secondary hover:underline"
              >
                Gerenciar mural
              </Link>
            </div>

            {announcements.length === 0 ? (
              <p className="text-sm text-ink-secondary">Nenhum comunicado publicado.</p>
            ) : (
              <div className="space-y-3">
                {announcements.map((post) => (
                  <div
                    key={post.id}
                    className="p-3.5 rounded-xl bg-brand-light/50 border border-brand-secondary/15"
                  >
                    <div className="flex justify-between text-xs text-brand-secondary font-medium">
                      <span>{post.authorName}</span>
                      <span>{new Date(post.createdAt).toLocaleDateString('pt-BR')}</span>
                    </div>
                    <h3 className="font-semibold text-sm text-ink-primary mt-1">{post.subject}</h3>
                    <p className="text-xs text-ink-secondary mt-1 line-clamp-2">{post.content}</p>
                  </div>
                ))}
              </div>
            )}
          </div>

          <Link
            to="/professor/talk-back"
            className="block text-center w-full py-2.5 px-4 rounded-xl bg-brand-primary hover:bg-brand-secondary text-white font-semibold text-sm transition-colors"
          >
            Publicar novo comunicado
          </Link>
        </section>
      </div>
    </div>
  );
};
