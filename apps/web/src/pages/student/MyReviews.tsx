import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Star,
  Edit3,
  PlusCircle,
  ThumbsUp,
  ThumbsDown,
  BookOpen,
  Lock,
  CheckCircle2,
} from 'lucide-react';
import { useAuth } from '../../contexts/authState';
import { useData } from '../../contexts/dataState';
import { apiErrorMessage } from '../../services/apiClient';
import type { BookReview } from '../../types';

export const MyReviews: React.FC = () => {
  const { currentUser } = useAuth();
  const { books, userBooks, reviews, saveReview } = useData();

  const [editingBookId, setEditingBookId] = useState<string | null>(null);
  const [rating, setRating] = useState<number>(5);
  const [opinion, setOpinion] = useState('');
  const [favoritePart, setFavoritePart] = useState('');
  const [wouldRecommend, setWouldRecommend] = useState<boolean>(true);
  const [formError, setFormError] = useState('');
  const [savedNotice, setSavedNotice] = useState('');
  const [busy, setBusy] = useState(false);

  if (!currentUser) return null;

  const completedUserBooks = userBooks.filter(
    (ub) => ub.userId === currentUser.id && ub.status === 'completed',
  );
  const myReviews = reviews.filter((r) => r.userId === currentUser.id);

  const booksWithoutReview = completedUserBooks
    .filter((ub) => !myReviews.some((r) => r.bookId === ub.bookId))
    .map((ub) => books.find((b) => b.id === ub.bookId))
    .filter((b): b is NonNullable<typeof b> => Boolean(b));

  const openFormForBook = (bookId: string, existingReview?: BookReview) => {
    setFormError('');
    setSavedNotice('');
    setEditingBookId(bookId);
    if (existingReview) {
      setRating(existingReview.rating);
      setOpinion(existingReview.opinion);
      setFavoritePart(existingReview.favoritePart);
      setWouldRecommend(existingReview.wouldRecommend);
    } else {
      setRating(5);
      setOpinion('');
      setFavoritePart('');
      setWouldRecommend(true);
    }
  };

  const handlePublishReview = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (busy) return;

    if (!editingBookId) return;

    if (!opinion.trim()) {
      setFormError('Por favor, escreva o que você achou da leitura.');
      return;
    }

    if (!favoritePart.trim()) {
      setFormError('Por favor, conte qual foi sua parte favorita do livro.');
      return;
    }

    setBusy(true);
    try {
      await saveReview({
        bookId: editingBookId,
        rating,
        opinion: opinion.trim(),
        favoritePart: favoritePart.trim(),
        wouldRecommend,
      });

      setEditingBookId(null);
      setSavedNotice('Sua resenha foi publicada com sucesso!');
    } catch (failure) {
      setFormError(apiErrorMessage(failure));
    } finally {
      setBusy(false);
    }
  };

  const editingBook = editingBookId ? books.find((b) => b.id === editingBookId) : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-brand-primary">Minhas Resenhas</h1>
          <p className="text-ink-secondary mt-1">
            Registre suas impressões sobre os livros concluídos.
          </p>
        </div>

        <span className="inline-flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-full bg-slate-100 text-ink-secondary self-start">
          <Lock className="w-3.5 h-3.5" />
          <span>Visíveis a você e aos professores da sua turma</span>
        </span>
      </div>

      {savedNotice && (
        <div
          role="status"
          className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-status-success text-sm font-medium flex items-center gap-2"
        >
          <CheckCircle2 className="w-5 h-5 shrink-0" />
          <span>{savedNotice}</span>
        </div>
      )}

      {editingBook && (
        <section className="bg-surface-card border-2 border-brand-secondary rounded-2xl p-6 shadow-sm">
          <h2 className="text-xl font-bold text-brand-primary mb-1">
            Avaliar obra: {editingBook.title}
          </h2>
          <p className="text-sm text-ink-secondary mb-5">Autor(a): {editingBook.author}</p>

          {formError && (
            <div role="alert" className="mb-4 p-3 rounded-lg bg-red-50 text-status-danger text-sm">
              {formError}
            </div>
          )}

          <form onSubmit={handlePublishReview} className="space-y-5">
            <fieldset disabled={busy} className="contents">
              <div>
                <span className="block text-sm font-semibold text-ink-primary mb-2">
                  Nota de 1 a 5 estrelas
                </span>
                <div className="flex items-center gap-2">
                  {[1, 2, 3, 4, 5].map((starValue) => (
                    <button
                      key={starValue}
                      type="button"
                      onClick={() => setRating(starValue)}
                      aria-label={`${starValue} ${starValue === 1 ? 'estrela' : 'estrelas'}`}
                      className="p-2 rounded-lg hover:bg-amber-50 transition-colors"
                    >
                      <Star
                        className={`w-7 h-7 ${
                          starValue <= rating
                            ? 'fill-status-warning text-status-warning'
                            : 'text-slate-300'
                        }`}
                      />
                    </button>
                  ))}
                  <span className="ml-2 text-sm font-semibold text-ink-primary">{rating} de 5</span>
                </div>
              </div>

              <div>
                <label
                  htmlFor="review-opinion"
                  className="block text-sm font-semibold text-ink-primary mb-1.5"
                >
                  O que você achou da leitura?
                </label>
                <textarea
                  id="review-opinion"
                  rows={3}
                  value={opinion}
                  onChange={(e) => setOpinion(e.target.value)}
                  placeholder="Conte com suas palavras o que achou da história e da leitura..."
                  className="w-full px-4 py-3 rounded-lg border border-slate-300 text-ink-primary focus:border-brand-secondary"
                />
              </div>

              <div>
                <label
                  htmlFor="review-favorite"
                  className="block text-sm font-semibold text-ink-primary mb-1.5"
                >
                  Qual foi sua parte favorita?
                </label>
                <textarea
                  id="review-favorite"
                  rows={2}
                  value={favoritePart}
                  onChange={(e) => setFavoritePart(e.target.value)}
                  placeholder="Descreva um momento, personagem ou ensinamento que mais chamou sua atenção..."
                  className="w-full px-4 py-3 rounded-lg border border-slate-300 text-ink-primary focus:border-brand-secondary"
                />
              </div>

              <div>
                <span className="block text-sm font-semibold text-ink-primary mb-2">
                  Você recomendaria este livro?
                </span>
                <div className="flex gap-3">
                  <button
                    type="button"
                    onClick={() => setWouldRecommend(true)}
                    className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border text-sm font-semibold ${
                      wouldRecommend
                        ? 'border-status-success bg-emerald-50 text-status-success'
                        : 'border-slate-300 text-ink-secondary'
                    }`}
                  >
                    <ThumbsUp className="w-4 h-4" />
                    <span>Sim, recomendo</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setWouldRecommend(false)}
                    className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border text-sm font-semibold ${
                      !wouldRecommend
                        ? 'border-status-danger bg-red-50 text-status-danger'
                        : 'border-slate-300 text-ink-secondary'
                    }`}
                  >
                    <ThumbsDown className="w-4 h-4" />
                    <span>Não recomendaria</span>
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingBookId(null)}
                  className="px-5 py-2.5 rounded-lg border border-slate-300 text-ink-primary font-semibold text-sm hover:bg-slate-50"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="px-6 py-2.5 rounded-lg bg-brand-primary hover:bg-brand-secondary text-white font-semibold text-sm"
                >
                  Publicar resenha
                </button>
              </div>
            </fieldset>
          </form>
        </section>
      )}

      {booksWithoutReview.length > 0 && !editingBook && (
        <section className="bg-brand-light/60 border border-brand-secondary/20 rounded-xl p-5">
          <h2 className="text-base font-bold text-brand-primary mb-3">
            Livros concluídos aguardando sua resenha
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {booksWithoutReview.map((book) => (
              <div
                key={book.id}
                className="bg-white border border-slate-200 rounded-lg p-3.5 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="font-semibold text-sm text-ink-primary truncate">{book.title}</p>
                  <p className="text-xs text-ink-secondary truncate">{book.author}</p>
                </div>
                <button
                  type="button"
                  onClick={() => openFormForBook(book.id)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-brand-primary text-white text-xs font-semibold shrink-0 hover:bg-brand-secondary"
                >
                  <PlusCircle className="w-3.5 h-3.5" />
                  <span>Avaliar</span>
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {myReviews.length === 0 && booksWithoutReview.length === 0 ? (
        <div className="bg-surface-card border border-slate-200 rounded-xl p-10 text-center">
          <BookOpen className="w-10 h-10 text-ink-secondary mx-auto mb-2" />
          <h2 className="text-lg font-semibold text-ink-primary">Nenhuma resenha registrada</h2>
          <p className="text-sm text-ink-secondary mt-1">
            Conclua a leitura de um livro em Minha Biblioteca para liberar a criação de resenhas.
          </p>
          <Link
            to="/aluno/biblioteca"
            className="inline-flex items-center justify-center mt-4 px-5 py-2.5 rounded-lg bg-brand-primary text-white text-sm font-semibold"
          >
            Ir para Minha Biblioteca
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {myReviews.map((review) => {
            const book = books.find((b) => b.id === review.bookId);
            if (!book) return null;

            return (
              <article
                key={review.id}
                className="bg-surface-card border border-slate-200 rounded-xl p-5 shadow-sm flex flex-col justify-between"
              >
                <div>
                  <div className="flex gap-4">
                    <img
                      src={book.coverUrl}
                      alt={`Capa de ${book.title}`}
                      className="w-16 h-24 object-cover rounded-lg border border-slate-200 shrink-0"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="font-bold text-base text-ink-primary">{book.title}</h3>
                        <button
                          type="button"
                          onClick={() => openFormForBook(book.id, review)}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-brand-secondary hover:underline shrink-0"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          <span>Editar</span>
                        </button>
                      </div>
                      <p className="text-xs text-ink-secondary">{book.author}</p>

                      <div
                        className="flex items-center gap-1 mt-2"
                        aria-label={`Nota: ${review.rating} de 5`}
                      >
                        {[1, 2, 3, 4, 5].map((n) => (
                          <Star
                            key={n}
                            className={`w-4 h-4 ${
                              n <= review.rating
                                ? 'fill-status-warning text-status-warning'
                                : 'text-slate-300'
                            }`}
                          />
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="mt-4 space-y-2.5 text-sm">
                    <div>
                      <span className="font-semibold text-ink-primary block text-xs uppercase tracking-wide">
                        O que achei da leitura:
                      </span>
                      <p className="text-ink-secondary mt-0.5">{review.opinion}</p>
                    </div>
                    <div>
                      <span className="font-semibold text-ink-primary block text-xs uppercase tracking-wide">
                        Parte favorita:
                      </span>
                      <p className="text-ink-secondary mt-0.5">{review.favoritePart}</p>
                    </div>
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-ink-secondary">
                  <span>Publicada em {new Date(review.createdAt).toLocaleDateString('pt-BR')}</span>
                  <span
                    className={`font-semibold ${
                      review.wouldRecommend ? 'text-status-success' : 'text-status-danger'
                    }`}
                  >
                    {review.wouldRecommend ? '✓ Recomenda a leitura' : '✕ Não recomenda'}
                  </span>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
