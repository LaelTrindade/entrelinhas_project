import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, BookOpen, Plus, Play, Check, X, ShieldCheck, FileText } from 'lucide-react';
import { useAuth } from '../../contexts/authState';
import { useData } from '../../contexts/dataState';
import { apiErrorMessage } from '../../services/apiClient';
import type { Book } from '../../types';

export const LibraryCatalog: React.FC = () => {
  const { currentUser } = useAuth();
  const { books, userBooks, addOrStartBook } = useData();
  const navigate = useNavigate();

  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [selectedGenre, setSelectedGenre] = useState('all');
  const [sortBy, setSortBy] = useState<'title' | 'author'>('title');
  const [selectedBook, setSelectedBook] = useState<Book | null>(null);
  const [feedbackBanner, setFeedbackBanner] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const categories = useMemo(() => Array.from(new Set(books.map((b) => b.category))), [books]);

  const genres = useMemo(() => Array.from(new Set(books.map((b) => b.genre))), [books]);

  const filteredBooks = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();
    return books
      .filter((book) => {
        const matchesQuery =
          !query ||
          book.title.toLowerCase().includes(query) ||
          book.author.toLowerCase().includes(query);
        const matchesCategory = selectedCategory === 'all' || book.category === selectedCategory;
        const matchesGenre = selectedGenre === 'all' || book.genre === selectedGenre;
        return matchesQuery && matchesCategory && matchesGenre;
      })
      .sort((a, b) => a[sortBy].localeCompare(b[sortBy], 'pt-BR'));
  }, [books, searchTerm, selectedCategory, selectedGenre, sortBy]);

  if (!currentUser) return null;

  const getUserBookEntry = (bookId: string) =>
    userBooks.find((ub) => ub.userId === currentUser.id && ub.bookId === bookId);

  const addReading = async (book: Book, startImmediately: boolean) => {
    if (busy) return;
    setBusy(true);
    setError('');
    setFeedbackBanner('');
    try {
      await addOrStartBook(book.id, startImmediately);
      if (startImmediately) {
        setSelectedBook(null);
        navigate('/aluno/biblioteca');
      } else setFeedbackBanner(`"${book.title}" foi adicionado à sua biblioteca em "Quero ler".`);
    } catch (failure) {
      setError(apiErrorMessage(failure));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-brand-primary">Acervo de Livros</h1>
        <p className="text-ink-secondary mt-1">
          Explore obras de domínio público e materiais selecionados para sua leitura.
        </p>
      </div>

      {error && (
        <div role="alert" className="p-4 rounded-xl bg-red-50 text-status-danger">
          {error}
        </div>
      )}
      {feedbackBanner && (
        <div
          role="status"
          className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-status-success flex items-center justify-between gap-3"
        >
          <span className="text-sm font-medium">{feedbackBanner}</span>
          <button
            type="button"
            onClick={() => setFeedbackBanner('')}
            aria-label="Fechar aviso"
            className="p-1 hover:bg-emerald-100 rounded"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      <div className="bg-surface-card border border-slate-200 rounded-xl p-4 sm:p-5 shadow-sm space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-5 relative">
            <label htmlFor="search-books" className="sr-only">
              Pesquisar por título ou autor
            </label>
            <Search className="w-5 h-5 text-ink-secondary absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              id="search-books"
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Buscar por título ou autor..."
              className="w-full pl-11 pr-4 py-2.5 rounded-lg border border-slate-300 text-ink-primary focus:border-brand-secondary"
            />
          </div>

          <div className="md:col-span-3">
            <label htmlFor="filter-category" className="sr-only">
              Filtrar por categoria
            </label>
            <select
              id="filter-category"
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 bg-white text-ink-primary focus:border-brand-secondary"
            >
              <option value="all">Todas as categorias</option>
              {categories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <label htmlFor="filter-genre" className="sr-only">
              Filtrar por gênero
            </label>
            <select
              id="filter-genre"
              value={selectedGenre}
              onChange={(e) => setSelectedGenre(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 bg-white text-ink-primary focus:border-brand-secondary"
            >
              <option value="all">Todos os gêneros</option>
              {genres.map((gen) => (
                <option key={gen} value={gen}>
                  {gen}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <label htmlFor="sort-books" className="sr-only">
              Ordenar por
            </label>
            <select
              id="sort-books"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as 'title' | 'author')}
              className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 bg-white text-ink-primary focus:border-brand-secondary"
            >
              <option value="title">Ordenar: Título (A-Z)</option>
              <option value="author">Ordenar: Autor (A-Z)</option>
            </select>
          </div>
        </div>
      </div>

      {filteredBooks.length === 0 ? (
        <div className="bg-surface-card border border-slate-200 rounded-xl p-10 text-center">
          <BookOpen className="w-10 h-10 text-ink-secondary mx-auto mb-2" />
          <h2 className="text-lg font-semibold text-ink-primary">Nenhum livro encontrado</h2>
          <p className="text-sm text-ink-secondary mt-1">
            Tente ajustar os termos de busca ou limpar os filtros selecionados.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
          {filteredBooks.map((book) => {
            const existingEntry = getUserBookEntry(book.id);

            return (
              <article
                key={book.id}
                className="bg-surface-card border border-slate-200 rounded-xl overflow-hidden shadow-sm flex flex-col justify-between hover:border-brand-secondary/60 transition-colors"
              >
                <div>
                  <div className="bg-slate-100 p-4 flex justify-center border-b border-slate-100">
                    <img
                      src={book.coverUrl}
                      alt={`Capa de ${book.title}`}
                      className="w-32 h-44 object-cover rounded-lg shadow-sm"
                    />
                  </div>

                  <div className="p-4">
                    <div className="flex flex-wrap items-center gap-1.5 mb-2">
                      <span className="text-xs font-medium px-2.5 py-0.5 rounded-full bg-brand-light text-brand-primary">
                        {book.category}
                      </span>
                      {existingEntry && (
                        <span className="text-xs font-medium px-2.5 py-0.5 rounded-full bg-emerald-50 text-status-success">
                          Na biblioteca
                        </span>
                      )}
                    </div>

                    <h2 className="font-bold text-base text-ink-primary line-clamp-2">
                      {book.title}
                    </h2>
                    <p className="text-sm text-ink-secondary mt-0.5">{book.author}</p>

                    <p className="text-xs text-ink-secondary mt-2.5 line-clamp-3">
                      {book.synopsis}
                    </p>
                  </div>
                </div>

                <div className="px-4 pb-4 pt-2 border-t border-slate-100 flex items-center justify-between gap-2">
                  <span className="text-xs text-ink-secondary">
                    {book.pages ? `${book.pages} páginas` : book.genre}
                  </span>
                  <button
                    type="button"
                    onClick={() => setSelectedBook(book)}
                    className="px-3.5 py-2 rounded-lg bg-brand-primary hover:bg-brand-secondary text-white text-sm font-medium transition-colors"
                  >
                    Ver detalhes
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {selectedBook && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60"
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-book-title"
        >
          <div className="bg-surface-card rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto shadow-xl border border-slate-200">
            <div className="p-5 sm:p-6 border-b border-slate-200 flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-brand-secondary">
                Detalhes da Obra
              </span>
              <button
                type="button"
                onClick={() => setSelectedBook(null)}
                aria-label="Fechar detalhes"
                className="p-2 rounded-lg text-ink-secondary hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 sm:p-6">
              <div className="flex flex-col sm:flex-row gap-6">
                <img
                  src={selectedBook.coverUrl}
                  alt={`Capa de ${selectedBook.title}`}
                  className="w-40 h-56 object-cover rounded-xl border border-slate-200 shadow-sm mx-auto sm:mx-0 shrink-0"
                />

                <div className="space-y-3 flex-1">
                  <h2 id="modal-book-title" className="text-2xl font-bold text-ink-primary">
                    {selectedBook.title}
                  </h2>
                  <p className="text-base font-medium text-brand-secondary">
                    Autor(a): {selectedBook.author}
                  </p>

                  <div className="flex flex-wrap gap-2 pt-1">
                    <span className="text-xs font-medium px-3 py-1 rounded-full bg-brand-light text-brand-primary">
                      {selectedBook.category}
                    </span>
                    <span className="text-xs font-medium px-3 py-1 rounded-full bg-slate-100 text-ink-primary">
                      {selectedBook.genre}
                    </span>
                    {selectedBook.pages && (
                      <span className="text-xs font-medium px-3 py-1 rounded-full bg-slate-100 text-ink-secondary flex items-center gap-1">
                        <FileText className="w-3.5 h-3.5" />
                        {selectedBook.pages} páginas
                      </span>
                    )}
                  </div>

                  <div className="p-3 rounded-lg bg-emerald-50/70 border border-emerald-200/80 text-xs text-status-success flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 shrink-0" />
                    <span>Licença / Acesso: {selectedBook.license} (Material demonstrativo)</span>
                  </div>

                  <div>
                    <h3 className="text-sm font-semibold text-ink-primary mb-1">Sinopse</h3>
                    <p className="text-sm text-ink-secondary leading-relaxed">
                      {selectedBook.synopsis}
                    </p>
                  </div>
                </div>
              </div>

              {error && (
                <p role="alert" className="mt-4 text-status-danger">
                  {error}
                </p>
              )}
              <div className="mt-6 pt-5 border-t border-slate-200 flex flex-col sm:flex-row justify-end gap-3">
                {(() => {
                  const entry = getUserBookEntry(selectedBook.id);
                  return (
                    <>
                      {!entry ? (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void addReading(selectedBook, false)}
                          className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg border border-brand-primary text-brand-primary hover:bg-brand-light font-semibold text-sm transition-colors"
                        >
                          <Plus className="w-4 h-4" />
                          <span>Adicionar à minha biblioteca</span>
                        </button>
                      ) : (
                        <span className="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-lg bg-slate-100 text-ink-secondary text-sm font-medium">
                          <Check className="w-4 h-4 text-status-success" />
                          <span>Já está na sua biblioteca</span>
                        </span>
                      )}

                      {(!entry || entry.status === 'want_to_read') && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void addReading(selectedBook, true)}
                          className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg bg-brand-primary hover:bg-brand-secondary text-white font-semibold text-sm transition-colors"
                        >
                          <Play className="w-4 h-4" />
                          <span>Começar leitura</span>
                        </button>
                      )}
                    </>
                  );
                })()}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
