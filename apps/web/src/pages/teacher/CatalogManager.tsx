import React, { useState } from 'react';
import { Plus, Edit3, Trash2, BookOpen, X, CheckCircle2, ShieldCheck } from 'lucide-react';
import { useData } from '../../contexts/dataState';
import { apiErrorMessage } from '../../services/apiClient';
import type { Book } from '../../types';

export const CatalogManager: React.FC = () => {
  const { books, addBook, updateBook, deleteBook } = useData();

  const [formOpen, setFormOpen] = useState(false);
  const [editingBook, setEditingBook] = useState<Book | null>(null);

  const [title, setTitle] = useState('');
  const [author, setAuthor] = useState('');
  const [category, setCategory] = useState('Literatura Brasileira');
  const [genre, setGenre] = useState('Romance');
  const [synopsis, setSynopsis] = useState('');
  const [coverUrl, setCoverUrl] = useState('');
  const [pages, setPages] = useState('');
  const [license, setLicense] = useState('Domínio Público');
  const [errorMsg, setErrorMsg] = useState('');
  const [statusBanner, setStatusBanner] = useState('');
  const [busy, setBusy] = useState(false);

  const openCreateForm = () => {
    setEditingBook(null);
    setTitle('');
    setAuthor('');
    setCategory('Literatura Brasileira');
    setGenre('Romance');
    setSynopsis('');
    setCoverUrl('');
    setPages('');
    setLicense('Domínio Público');
    setErrorMsg('');
    setFormOpen(true);
  };

  const openEditForm = (book: Book) => {
    setEditingBook(book);
    setTitle(book.title);
    setAuthor(book.author);
    setCategory(book.category);
    setGenre(book.genre);
    setSynopsis(book.synopsis);
    setCoverUrl(book.coverUrl.startsWith('data:image/') ? '' : book.coverUrl);
    setPages(book.pages ? String(book.pages) : '');
    setLicense(book.license);
    setErrorMsg('');
    setFormOpen(true);
  };

  const handleSaveBook = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (busy) return;

    if (!title.trim() || !author.trim() || !synopsis.trim()) {
      setErrorMsg('Preencha pelo menos título, autor e sinopse do material.');
      return;
    }

    const parsedPages = pages ? Number(pages) : undefined;

    setBusy(true);
    try {
      if (editingBook) {
        await updateBook({
          ...editingBook,
          title: title.trim(),
          author: author.trim(),
          category: category.trim(),
          genre: genre.trim(),
          synopsis: synopsis.trim(),
          coverUrl: coverUrl.trim(),
          pages: parsedPages,
          license: license.trim(),
        });
        setStatusBanner(`O livro "${title.trim()}" foi atualizado no acervo.`);
      } else {
        await addBook({
          title: title.trim(),
          author: author.trim(),
          category: category.trim(),
          genre: genre.trim(),
          synopsis: synopsis.trim(),
          coverUrl: coverUrl.trim(),
          pages: parsedPages,
          license: license.trim(),
        });
        setStatusBanner(`"${title.trim()}" foi publicado e já está disponível para os alunos!`);
      }

      setFormOpen(false);
      setEditingBook(null);
    } catch (failure) {
      setErrorMsg(apiErrorMessage(failure));
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (book: Book) => {
    if (busy) return;
    if (window.confirm(`Deseja realmente remover "${book.title}" do acervo?`)) {
      setBusy(true);
      setErrorMsg('');
      try {
        await deleteBook(book.id);
        setStatusBanner(`"${book.title}" foi removido do acervo.`);
      } catch (failure) {
        setErrorMsg(apiErrorMessage(failure));
      } finally {
        setBusy(false);
      }
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-brand-primary">
            Gerenciamento do Acervo
          </h1>
          <p className="text-ink-secondary mt-1">
            Cadastre, edite ou remova obras e materiais de domínio público disponíveis aos alunos.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateForm}
          className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-brand-primary hover:bg-brand-secondary text-white font-semibold text-sm shadow-sm min-h-[48px]"
        >
          <Plus className="w-5 h-5" />
          <span>Cadastrar novo livro</span>
        </button>
      </div>

      {errorMsg && !formOpen && (
        <div role="alert" className="p-4 rounded-xl bg-red-50 text-status-danger">
          {errorMsg}
        </div>
      )}
      {statusBanner && (
        <div
          role="status"
          className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-status-success text-sm font-medium flex items-center justify-between"
        >
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-5 h-5 shrink-0" />
            <span>{statusBanner}</span>
          </div>
          <button type="button" onClick={() => setStatusBanner('')} aria-label="Fechar aviso">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Formulário Modal de Cadastro / Edição */}
      {formOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60"
          role="dialog"
          aria-modal="true"
          aria-labelledby="book-form-title"
        >
          <div className="bg-surface-card rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto shadow-xl border border-slate-200">
            <div className="p-5 sm:p-6 border-b border-slate-200 flex items-center justify-between">
              <h2 id="book-form-title" className="text-xl font-bold text-brand-primary">
                {editingBook ? 'Editar Material do Acervo' : 'Cadastrar Novo Material'}
              </h2>
              <button
                type="button"
                disabled={busy}
                onClick={() => setFormOpen(false)}
                aria-label="Fechar formulário"
                className="p-2 rounded-lg text-ink-secondary hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveBook} className="p-6 space-y-4">
              <fieldset disabled={busy} className="contents">
                {errorMsg && (
                  <div role="alert" className="p-3 rounded-lg bg-red-50 text-status-danger text-sm">
                    {errorMsg}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="book-title" className="block text-sm font-semibold mb-1">
                      Título *
                    </label>
                    <input
                      id="book-title"
                      type="text"
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder="Ex: O Guarani"
                      className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300"
                    />
                  </div>

                  <div>
                    <label htmlFor="book-author" className="block text-sm font-semibold mb-1">
                      Autor *
                    </label>
                    <input
                      id="book-author"
                      type="text"
                      value={author}
                      onChange={(e) => setAuthor(e.target.value)}
                      placeholder="Ex: José de Alencar"
                      className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label htmlFor="book-category" className="block text-sm font-semibold mb-1">
                      Categoria
                    </label>
                    <input
                      id="book-category"
                      type="text"
                      value={category}
                      onChange={(e) => setCategory(e.target.value)}
                      placeholder="Literatura Brasileira"
                      className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300"
                    />
                  </div>

                  <div>
                    <label htmlFor="book-genre" className="block text-sm font-semibold mb-1">
                      Gênero literário
                    </label>
                    <input
                      id="book-genre"
                      type="text"
                      value={genre}
                      onChange={(e) => setGenre(e.target.value)}
                      placeholder="Romance / Conto"
                      className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300"
                    />
                  </div>

                  <div>
                    <label htmlFor="book-pages" className="block text-sm font-semibold mb-1">
                      Páginas (opcional)
                    </label>
                    <input
                      id="book-pages"
                      type="number"
                      min={1}
                      value={pages}
                      onChange={(e) => setPages(e.target.value)}
                      placeholder="Ex: 180"
                      className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="book-synopsis" className="block text-sm font-semibold mb-1">
                    Sinopse *
                  </label>
                  <textarea
                    id="book-synopsis"
                    rows={3}
                    value={synopsis}
                    onChange={(e) => setSynopsis(e.target.value)}
                    placeholder="Resumo da obra para orientação dos alunos..."
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="book-cover" className="block text-sm font-semibold mb-1">
                      URL da capa (opcional)
                    </label>
                    <input
                      id="book-cover"
                      type="text"
                      value={coverUrl}
                      onChange={(e) => setCoverUrl(e.target.value)}
                      placeholder="Deixe vazio para gerar capa automática"
                      className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300"
                    />
                  </div>

                  <div>
                    <label htmlFor="book-license" className="block text-sm font-semibold mb-1">
                      Licença de acesso
                    </label>
                    <input
                      id="book-license"
                      type="text"
                      value={license}
                      onChange={(e) => setLicense(e.target.value)}
                      placeholder="Domínio Público"
                      className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300"
                    />
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-200 flex justify-end gap-3">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => setFormOpen(false)}
                    className="px-5 py-2.5 rounded-lg border border-slate-300 text-sm font-semibold"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={busy}
                    className="px-6 py-2.5 rounded-lg bg-brand-primary hover:bg-brand-secondary text-white text-sm font-semibold"
                  >
                    {editingBook ? 'Salvar alterações' : 'Publicar no acervo'}
                  </button>
                </div>
              </fieldset>
            </form>
          </div>
        </div>
      )}

      {/* Listagem de Materiais Publicados */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {books.map((book) => (
          <article
            key={book.id}
            className="bg-surface-card border border-slate-200 rounded-xl p-4 shadow-sm flex gap-4 justify-between"
          >
            <div className="flex gap-4 min-w-0">
              <img
                src={book.coverUrl}
                alt={`Capa de ${book.title}`}
                className="w-20 h-28 object-cover rounded-lg border border-slate-200 shrink-0"
              />
              <div className="min-w-0 space-y-1">
                <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-brand-light text-brand-primary">
                  {book.category}
                </span>
                <h2 className="font-bold text-base text-ink-primary truncate">{book.title}</h2>
                <p className="text-sm text-ink-secondary">{book.author}</p>
                <p className="text-xs text-status-success flex items-center gap-1 pt-1">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>{book.license}</span>
                </p>
              </div>
            </div>

            <div className="flex flex-col gap-2 shrink-0">
              <button
                type="button"
                disabled={busy || !book.canManage}
                onClick={() => openEditForm(book)}
                aria-label={`Editar ${book.title}`}
                className="p-2.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-ink-primary"
              >
                <Edit3 className="w-4 h-4" />
              </button>
              <button
                type="button"
                disabled={busy || !book.canManage}
                onClick={() => void handleDelete(book)}
                aria-label={`Excluir ${book.title}`}
                className="p-2.5 rounded-lg border border-red-200 hover:bg-red-50 text-status-danger"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </article>
        ))}
      </div>

      {books.length === 0 && (
        <div className="bg-surface-card border border-slate-200 rounded-xl p-10 text-center">
          <BookOpen className="w-10 h-10 text-ink-secondary mx-auto mb-2" />
          <p className="text-ink-secondary">Nenhum livro cadastrado no acervo.</p>
        </div>
      )}
    </div>
  );
};
