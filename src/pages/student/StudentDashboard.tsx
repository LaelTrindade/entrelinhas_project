import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  BookOpen,
  CheckCircle2,
  PenTool,
  Clock,
  ArrowRight,
  Megaphone,
  Sparkles,
  Award,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useData } from '../../contexts/DataContext';
import type { EssayStatus } from '../../types';

const ESSAY_STATUS_CONFIG: Record<
  EssayStatus,
  { label: string; badgeClass: string; feedbackText: string }
> = {
  draft: {
    label: 'Rascunho',
    badgeClass: 'bg-slate-100 text-ink-secondary',
    feedbackText: 'Ainda não enviada ao professor',
  },
  ai_analyzed: {
    label: 'Análise IA concluída',
    badgeClass: 'bg-brand-light text-brand-secondary',
    feedbackText: 'Pronta para revisão e envio',
  },
  pending_review: {
    label: 'Aguardando avaliação',
    badgeClass: 'bg-amber-50 text-status-warning border border-amber-200',
    feedbackText: 'Aguardando correção do professor',
  },
  evaluated: {
    label: 'Avaliada pelo professor',
    badgeClass: 'bg-emerald-50 text-status-success border border-emerald-200',
    feedbackText: 'Novo feedback disponível!',
  },
};

export const StudentDashboard: React.FC = () => {
  const { currentUser } = useAuth();
  const { books, userBooks, essays, talkBackPosts } = useData();
  const navigate = useNavigate();

  if (!currentUser) return null;

  const firstName = currentUser.name.split(' ')[0];
  const myUserBooks = userBooks.filter((ub) => ub.userId === currentUser.id);
  const inProgressBooks = myUserBooks.filter((ub) => ub.status === 'reading');
  const completedBooks = myUserBooks.filter((ub) => ub.status === 'completed');

  const myEssays = essays.filter((e) => e.studentId === currentUser.id);
  const submittedEssaysCount = myEssays.filter(
    (e) => e.status === 'pending_review' || e.status === 'evaluated'
  ).length;
  const pendingEssaysCount = myEssays.filter((e) => e.status === 'pending_review').length;

  const announcements = talkBackPosts
    .filter((post) => post.type === 'announcement')
    .slice(0, 3);

  const addedBookIds = new Set(myUserBooks.map((ub) => ub.bookId));
  const recommendedBooks = books.filter((b) => !addedBookIds.has(b.id)).slice(0, 3);

  return (
    <div className="space-y-8">
      <section className="bg-surface-card border border-slate-200 rounded-2xl p-6 sm:p-8 shadow-sm">
        <h1 className="text-2xl sm:text-3xl font-bold text-brand-primary">
          Olá, {firstName}!
        </h1>
        <p className="text-base text-ink-secondary mt-1">
          Continue sua jornada de leitura e conhecimento.
        </p>
      </section>

      <section aria-label="Resumo de atividades" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-surface-card border border-slate-200 rounded-xl p-5 shadow-sm flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-brand-light text-brand-primary flex items-center justify-center shrink-0">
            <BookOpen className="w-6 h-6" />
          </div>
          <div>
            <p className="text-sm text-ink-secondary font-medium">Livros em andamento</p>
            <p className="text-2xl font-bold text-ink-primary">{inProgressBooks.length}</p>
          </div>
        </div>

        <div className="bg-surface-card border border-slate-200 rounded-xl p-5 shadow-sm flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-emerald-50 text-status-success flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-6 h-6" />
          </div>
          <div>
            <p className="text-sm text-ink-secondary font-medium">Livros concluídos</p>
            <p className="text-2xl font-bold text-ink-primary">{completedBooks.length}</p>
          </div>
        </div>

        <div className="bg-surface-card border border-slate-200 rounded-xl p-5 shadow-sm flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-brand-light text-brand-secondary flex items-center justify-center shrink-0">
            <PenTool className="w-6 h-6" />
          </div>
          <div>
            <p className="text-sm text-ink-secondary font-medium">Redações enviadas</p>
            <p className="text-2xl font-bold text-ink-primary">{submittedEssaysCount}</p>
          </div>
        </div>

        <div className="bg-surface-card border border-slate-200 rounded-xl p-5 shadow-sm flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-amber-50 text-status-warning flex items-center justify-center shrink-0">
            <Clock className="w-6 h-6" />
          </div>
          <div>
            <p className="text-sm text-ink-secondary font-medium">Aguardando avaliação</p>
            <p className="text-2xl font-bold text-ink-primary">{pendingEssaysCount}</p>
          </div>
        </div>
      </section>

      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold text-ink-primary">Continue lendo</h2>
          <Link
            to="/aluno/biblioteca"
            className="text-sm font-semibold text-brand-secondary hover:text-brand-primary flex items-center gap-1"
          >
            <span>Ver minha biblioteca</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        {inProgressBooks.length === 0 ? (
          <div className="bg-surface-card border border-slate-200 rounded-xl p-6 text-center">
            <p className="text-ink-secondary">
              Você ainda não iniciou nenhuma leitura no momento.
            </p>
            <Link
              to="/aluno/acervo"
              className="inline-flex items-center gap-2 mt-3 px-4 py-2.5 rounded-lg bg-brand-primary text-white text-sm font-semibold hover:bg-brand-secondary"
            >
              Explorar acervo de livros
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {inProgressBooks.map((ub) => {
              const book = books.find((b) => b.id === ub.bookId);
              if (!book) return null;

              return (
                <div
                  key={ub.id}
                  className="bg-surface-card border border-slate-200 rounded-xl p-4 shadow-sm flex gap-4 items-center"
                >
                  <img
                    src={book.coverUrl}
                    alt={`Capa do livro ${book.title}`}
                    className="w-20 h-28 object-cover rounded-lg border border-slate-200 shrink-0"
                  />
                  <div className="flex-1 min-w-0">
                    <h3 className="font-bold text-base text-ink-primary truncate">{book.title}</h3>
                    <p className="text-sm text-ink-secondary truncate">{book.author}</p>

                    <div className="mt-3">
                      <div className="flex justify-between text-xs font-medium mb-1">
                        <span className="text-ink-secondary">Progresso</span>
                        <span className="text-brand-primary font-semibold">{ub.progress}%</span>
                      </div>
                      <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-brand-secondary rounded-full transition-all"
                          style={{ width: `${ub.progress}%` }}
                        />
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => navigate('/aluno/biblioteca')}
                      className="mt-3 inline-flex items-center justify-center px-4 py-2 rounded-lg bg-brand-primary hover:bg-brand-secondary text-white text-sm font-medium transition-colors"
                    >
                      Continuar leitura
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="bg-surface-card border border-slate-200 rounded-xl p-6 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold text-ink-primary">Minhas redações</h2>
              <Link
                to="/aluno/redacoes"
                className="text-sm font-semibold text-brand-secondary hover:underline"
              >
                Ver todas
              </Link>
            </div>

            {myEssays.length === 0 ? (
              <p className="text-sm text-ink-secondary py-4">
                Você ainda não possui redações registradas.
              </p>
            ) : (
              <div className="space-y-3">
                {myEssays.slice(0, 3).map((essay) => {
                  const statusInfo = ESSAY_STATUS_CONFIG[essay.status];
                  return (
                    <div
                      key={essay.id}
                      className="p-3.5 rounded-lg border border-slate-200 hover:border-brand-secondary/50 transition-colors"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="font-semibold text-sm text-ink-primary">{essay.title}</h3>
                        <span
                          className={`text-xs font-semibold px-2.5 py-0.5 rounded-full shrink-0 ${statusInfo.badgeClass}`}
                        >
                          {statusInfo.label}
                        </span>
                      </div>
                      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-ink-secondary">
                        <span>
                          {essay.submittedAt
                            ? `Enviada em ${new Date(essay.submittedAt).toLocaleDateString('pt-BR')}`
                            : `Criada em ${new Date(essay.createdAt).toLocaleDateString('pt-BR')}`}
                        </span>
                        <span
                          className={`font-medium flex items-center gap-1 ${
                            essay.status === 'evaluated' ? 'text-status-success' : ''
                          }`}
                        >
                          {essay.status === 'evaluated' && <Award className="w-3.5 h-3.5" />}
                          {statusInfo.feedbackText}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => navigate('/aluno/redacoes')}
            className="mt-5 w-full py-2.5 px-4 rounded-lg border border-brand-primary text-brand-primary hover:bg-brand-light font-semibold text-sm transition-colors"
          >
            Escrever nova redação
          </button>
        </section>

        <section className="bg-surface-card border border-slate-200 rounded-xl p-6 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold text-ink-primary flex items-center gap-2">
                <Megaphone className="w-5 h-5 text-brand-secondary" />
                <span>Avisos e novidades</span>
              </h2>
              <Link
                to="/aluno/talk-back"
                className="text-sm font-semibold text-brand-secondary hover:underline"
              >
                Abrir mural
              </Link>
            </div>

            {announcements.length === 0 ? (
              <p className="text-sm text-ink-secondary py-4">
                Nenhum comunicado publicado recentemente.
              </p>
            ) : (
              <div className="space-y-3">
                {announcements.map((post) => (
                  <div
                    key={post.id}
                    className="p-3.5 rounded-lg bg-brand-light/50 border border-brand-secondary/15"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs text-brand-secondary font-medium">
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
            to="/aluno/talk-back"
            className="mt-5 block text-center w-full py-2.5 px-4 rounded-lg bg-slate-100 hover:bg-slate-200 text-ink-primary font-semibold text-sm transition-colors"
          >
            Enviar dúvida ao professor
          </Link>
        </section>
      </div>

      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold text-ink-primary flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-brand-secondary" />
            <span>Recomendações do acervo</span>
          </h2>
          <Link
            to="/aluno/acervo"
            className="text-sm font-semibold text-brand-secondary hover:underline"
          >
            Ver acervo completo
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {recommendedBooks.map((book) => (
            <div
              key={book.id}
              className="bg-surface-card border border-slate-200 rounded-xl p-4 shadow-sm flex gap-4"
            >
              <img
                src={book.coverUrl}
                alt={`Capa de ${book.title}`}
                className="w-16 h-24 object-cover rounded-lg border border-slate-200 shrink-0"
              />
              <div className="flex flex-col justify-between min-w-0">
                <div>
                  <span className="text-[11px] font-semibold uppercase tracking-wide text-brand-secondary">
                    {book.genre}
                  </span>
                  <h3 className="font-bold text-sm text-ink-primary line-clamp-1 mt-0.5">
                    {book.title}
                  </h3>
                  <p className="text-xs text-ink-secondary">{book.author}</p>
                </div>
                <button
                  type="button"
                  onClick={() => navigate('/aluno/acervo')}
                  className="mt-2 text-left text-xs font-semibold text-brand-primary hover:underline"
                >
                  Conhecer obra →
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
