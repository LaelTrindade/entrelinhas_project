import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { BookOpen, Clock, CheckCircle2, Sliders, Star, X, Calendar, Play } from 'lucide-react';
import { useAuth } from '../../contexts/authState';
import { useData } from '../../contexts/dataState';
import { apiErrorMessage } from '../../services/apiClient';
import type { ReadingStatus } from '../../types';

const STATUS_LABELS: Record<ReadingStatus, { label: string; badge: string }> = {
  want_to_read: { label: 'Quero ler', badge: 'bg-slate-100 text-ink-secondary' },
  reading: { label: 'Em andamento', badge: 'bg-brand-light text-brand-primary' },
  completed: { label: 'Concluído', badge: 'bg-emerald-50 text-status-success' },
};

export const MyBooks: React.FC = () => {
  const { currentUser } = useAuth();
  const { books, userBooks, updateReadingProgress } = useData();
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState<ReadingStatus>('reading');
  const [selectedUserBookId, setSelectedUserBookId] = useState<string | null>(null);
  const [congratsMessage, setCongratsMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [progressDraft, setProgressDraft] = useState<number | null>(null);

  if (!currentUser) return null;

  const myEntries = userBooks.filter((ub) => ub.userId === currentUser.id);
  const filteredEntries = myEntries.filter((ub) => ub.status === activeTab);

  const counts = {
    want_to_read: myEntries.filter((ub) => ub.status === 'want_to_read').length,
    reading: myEntries.filter((ub) => ub.status === 'reading').length,
    completed: myEntries.filter((ub) => ub.status === 'completed').length,
  };

  const selectedEntry = myEntries.find((ub) => ub.id === selectedUserBookId) || null;
  const selectedBook = selectedEntry
    ? books.find((b) => b.id === selectedEntry.bookId) || null
    : null;

  const handleProgressChange = async (
    userBookId: string,
    newProgress: number,
    bookTitle: string,
  ) => {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      await updateReadingProgress(userBookId, newProgress);
      setProgressDraft(newProgress);
      if (newProgress >= 100) {
        setCongratsMessage(
          `Parabéns! Você concluiu "${bookTitle}". O livro já está disponível para avaliação em Minhas Resenhas.`,
        );
        setActiveTab('completed');
        setSelectedUserBookId(null);
      }
    } catch (failure) {
      setError(apiErrorMessage(failure));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-brand-primary">Minha Biblioteca</h1>
          <p className="text-ink-secondary mt-1">
            Acompanhe suas leituras, atualize seu progresso e marque livros concluídos.
          </p>
        </div>

        <Link
          to="/aluno/acervo"
          className="inline-flex items-center justify-center px-4 py-2.5 rounded-lg bg-brand-primary hover:bg-brand-secondary text-white text-sm font-semibold transition-colors"
        >
          + Adicionar livros do acervo
        </Link>
      </div>

      {error && (
        <div role="alert" className="p-4 rounded-xl bg-red-50 text-status-danger">
          {error}
        </div>
      )}
      {congratsMessage && (
        <div
          role="status"
          className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-status-success flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <span className="text-sm font-medium">{congratsMessage}</span>
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => navigate('/aluno/resenhas')}
              className="px-3 py-1.5 rounded-lg bg-status-success text-white text-xs font-semibold"
            >
              Avaliar agora
            </button>
            <button
              type="button"
              onClick={() => setCongratsMessage('')}
              aria-label="Fechar mensagem"
              className="p-1 hover:bg-emerald-100 rounded"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3" role="tablist">
        {(
          [
            { key: 'want_to_read', label: 'Quero ler', icon: Clock },
            { key: 'reading', label: 'Em andamento', icon: BookOpen },
            { key: 'completed', label: 'Concluídos', icon: CheckCircle2 },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setActiveTab(tab.key)}
              className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-lg font-semibold text-sm transition-colors min-h-[44px] ${
                isActive
                  ? 'bg-brand-primary text-white shadow-sm'
                  : 'bg-surface-card border border-slate-200 text-ink-secondary hover:text-ink-primary'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{tab.label}</span>
              <span
                className={`px-2 py-0.5 rounded-full text-xs ${
                  isActive ? 'bg-white/20 text-white' : 'bg-slate-100 text-ink-primary'
                }`}
              >
                {counts[tab.key]}
              </span>
            </button>
          );
        })}
      </div>

      {filteredEntries.length === 0 ? (
        <div className="bg-surface-card border border-slate-200 rounded-xl p-10 text-center">
          <BookOpen className="w-10 h-10 text-ink-secondary mx-auto mb-2" />
          <h2 className="text-lg font-semibold text-ink-primary">
            Nenhum livro na categoria "{STATUS_LABELS[activeTab].label}"
          </h2>
          <p className="text-sm text-ink-secondary mt-1">
            Explore o acervo para adicionar novas obras ou atualize o progresso de suas leituras.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {filteredEntries.map((entry) => {
            const book = books.find((b) => b.id === entry.bookId);
            if (!book) return null;
            const statusStyle = STATUS_LABELS[entry.status];

            return (
              <div
                key={entry.id}
                className="bg-surface-card border border-slate-200 rounded-xl p-5 shadow-sm flex gap-4"
              >
                <img
                  src={book.coverUrl}
                  alt={`Capa de ${book.title}`}
                  className="w-24 h-36 object-cover rounded-lg border border-slate-200 shrink-0"
                />

                <div className="flex-1 min-w-0 flex flex-col justify-between">
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <span
                        className={`text-xs font-semibold px-2.5 py-0.5 rounded-full ${statusStyle.badge}`}
                      >
                        {statusStyle.label}
                      </span>
                      <span className="text-sm font-bold text-brand-primary">
                        {entry.progress}%
                      </span>
                    </div>

                    <h2 className="font-bold text-base text-ink-primary mt-2 line-clamp-1">
                      {book.title}
                    </h2>
                    <p className="text-sm text-ink-secondary">{book.author}</p>

                    <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden mt-3">
                      <div
                        className={`h-full rounded-full transition-all ${
                          entry.status === 'completed' ? 'bg-status-success' : 'bg-brand-secondary'
                        }`}
                        style={{ width: `${entry.progress}%` }}
                      />
                    </div>
                  </div>

                  <div className="mt-4 flex flex-wrap gap-2">
                    {entry.status === 'want_to_read' && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleProgressChange(entry.id, 5, book.title)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-brand-primary hover:bg-brand-secondary text-white text-xs font-semibold"
                      >
                        <Play className="w-3.5 h-3.5" />
                        <span>Iniciar leitura</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        setSelectedUserBookId(entry.id);
                        setProgressDraft(entry.progress);
                        setError('');
                      }}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 hover:bg-slate-50 text-ink-primary text-xs font-semibold"
                    >
                      <Sliders className="w-3.5 h-3.5" />
                      <span>Detalhes e progresso</span>
                    </button>

                    {entry.status === 'completed' && (
                      <button
                        type="button"
                        onClick={() => navigate('/aluno/resenhas')}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-50 text-status-success hover:bg-emerald-100 text-xs font-semibold"
                      >
                        <Star className="w-3.5 h-3.5" />
                        <span>Avaliar livro</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {selectedEntry && selectedBook && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60"
          role="dialog"
          aria-modal="true"
          aria-labelledby="reading-detail-title"
        >
          <div className="bg-surface-card rounded-2xl max-w-lg w-full shadow-xl border border-slate-200 overflow-hidden">
            <div className="p-5 border-b border-slate-200 flex items-center justify-between">
              <h2 id="reading-detail-title" className="font-bold text-lg text-ink-primary">
                Detalhes da Leitura
              </h2>
              <button
                type="button"
                onClick={() => setSelectedUserBookId(null)}
                aria-label="Fechar modal"
                className="p-2 rounded-lg text-ink-secondary hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-5">
              <div className="flex gap-4 items-center">
                <img
                  src={selectedBook.coverUrl}
                  alt={`Capa de ${selectedBook.title}`}
                  className="w-20 h-28 object-cover rounded-lg border border-slate-200"
                />
                <div>
                  <span
                    className={`text-xs font-semibold px-2.5 py-0.5 rounded-full ${
                      STATUS_LABELS[selectedEntry.status].badge
                    }`}
                  >
                    {STATUS_LABELS[selectedEntry.status].label}
                  </span>
                  <h3 className="font-bold text-lg text-ink-primary mt-1">{selectedBook.title}</h3>
                  <p className="text-sm text-ink-secondary">{selectedBook.author}</p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs">
                <div className="flex items-center gap-2 text-ink-secondary">
                  <Calendar className="w-4 h-4 text-brand-secondary" />
                  <div>
                    <span className="block font-medium text-ink-primary">Data de início</span>
                    <span>
                      {selectedEntry.startedAt
                        ? new Date(selectedEntry.startedAt + 'T12:00:00').toLocaleDateString(
                            'pt-BR',
                          )
                        : 'Não iniciada'}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2 text-ink-secondary">
                  <CheckCircle2 className="w-4 h-4 text-status-success" />
                  <div>
                    <span className="block font-medium text-ink-primary">Data de conclusão</span>
                    <span>
                      {selectedEntry.completedAt
                        ? new Date(selectedEntry.completedAt + 'T12:00:00').toLocaleDateString(
                            'pt-BR',
                          )
                        : 'Em aberto'}
                    </span>
                  </div>
                </div>
              </div>

              <div>
                <div className="flex justify-between items-center mb-2">
                  <label
                    htmlFor="progress-slider"
                    className="text-sm font-semibold text-ink-primary"
                  >
                    Atualizar porcentagem de leitura
                  </label>
                  <span className="text-base font-bold text-brand-primary">
                    {progressDraft ?? selectedEntry.progress}%
                  </span>
                </div>

                <input
                  id="progress-slider"
                  type="range"
                  disabled={busy}
                  min={0}
                  max={100}
                  step={5}
                  value={progressDraft ?? selectedEntry.progress}
                  onChange={(event) => setProgressDraft(Number(event.target.value))}
                  className="w-full accent-brand-primary cursor-pointer"
                />

                <button
                  type="button"
                  disabled={busy || progressDraft === selectedEntry.progress}
                  onClick={() =>
                    void handleProgressChange(
                      selectedEntry.id,
                      progressDraft ?? selectedEntry.progress,
                      selectedBook.title,
                    )
                  }
                  className="mt-3 min-h-[44px] px-4 py-2 rounded-lg bg-brand-primary text-white font-semibold text-sm disabled:opacity-50"
                >
                  Salvar progresso
                </button>
                <div className="flex flex-wrap gap-2 mt-3">
                  {[25, 50, 75, 100].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        handleProgressChange(selectedEntry.id, preset, selectedBook.title)
                      }
                      className="px-3 py-1.5 rounded-lg border border-slate-200 hover:border-brand-secondary text-xs font-semibold text-ink-primary"
                    >
                      {preset}%
                    </button>
                  ))}
                </div>
              </div>

              {error && (
                <p role="alert" className="text-status-danger">
                  {error}
                </p>
              )}
              <div className="pt-4 border-t border-slate-200 flex flex-col sm:flex-row justify-end gap-3">
                {selectedEntry.status !== 'completed' ? (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => {
                      void handleProgressChange(selectedEntry.id, 100, selectedBook.title);
                    }}
                    className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg bg-status-success hover:bg-emerald-700 text-white font-semibold text-sm"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Marcar como concluído</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedUserBookId(null);
                      navigate('/aluno/resenhas');
                    }}
                    className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg bg-brand-primary hover:bg-brand-secondary text-white font-semibold text-sm"
                  >
                    <Star className="w-4 h-4" />
                    <span>Escrever resenha do livro</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
