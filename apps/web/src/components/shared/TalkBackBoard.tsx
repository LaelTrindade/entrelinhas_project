import React, { useState } from 'react';
import {
  MessageSquare,
  Megaphone,
  HelpCircle,
  Plus,
  Send,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  X,
} from 'lucide-react';
import { useAuth } from '../../contexts/authState';
import { useData } from '../../contexts/dataState';
import { apiErrorMessage } from '../../services/apiClient';
import type { TalkBackPost } from '../../types';

export const TalkBackBoard: React.FC = () => {
  const { currentUser } = useAuth();
  const { users, talkBackPosts, addTalkBackPost, addTalkBackReply, markTalkBackAsRead } = useData();

  const [filter, setFilter] = useState<'all' | 'announcement' | 'question' | 'unread'>('all');
  const [expandedPostId, setExpandedPostId] = useState<string | null>(null);
  const [replyTexts, setReplyTexts] = useState<Record<string, string>>({});

  const [formOpen, setFormOpen] = useState(false);
  const [subject, setSubject] = useState('');
  const [content, setContent] = useState('');
  const [formError, setFormError] = useState('');
  const [statusNotice, setStatusNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState('');
  const [chosenClassId, setChosenClassId] = useState('');
  const classes =
    users.find((user) => user.id === currentUser?.id)?.classes ?? currentUser?.classes ?? [];
  const classId = classes.some((item) => item.id === chosenClassId)
    ? chosenClassId
    : (classes[0]?.id ?? '');

  if (!currentUser) return null;

  const isTeacher = currentUser.role === 'teacher';

  const filteredPosts = talkBackPosts
    .filter((post) => {
      if (filter === 'announcement') return post.type === 'announcement';
      if (filter === 'question') return post.type === 'question';
      if (filter === 'unread') return !post.readBy.includes(currentUser.id);
      return true;
    })
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  const unreadCount = talkBackPosts.filter((p) => !p.readBy.includes(currentUser.id)).length;

  const handleTogglePost = async (post: TalkBackPost) => {
    if (expandedPostId === post.id) {
      setExpandedPostId(null);
      return;
    }
    setExpandedPostId(post.id);
    if (!post.readBy.includes(currentUser.id)) {
      try {
        await markTalkBackAsRead(post.id);
      } catch (failure) {
        setActionError(apiErrorMessage(failure));
      }
    }
  };

  const handleCreatePost = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (busy) return;
    if (!classId) {
      setFormError('Solicite o vínculo com uma turma antes de publicar.');
      return;
    }

    if (!subject.trim()) {
      setFormError('Informe o assunto ou título da publicação.');
      return;
    }
    if (!content.trim()) {
      setFormError('Escreva o conteúdo da mensagem antes de publicar.');
      return;
    }

    setBusy(true);
    try {
      await addTalkBackPost({
        classId,
        subject: subject.trim(),
        content: content.trim(),
      });

      setSubject('');
      setContent('');
      setFormOpen(false);
      setStatusNotice(
        isTeacher
          ? 'Comunicado publicado com sucesso! Ele já aparece no painel dos alunos.'
          : 'Sua dúvida foi enviada! Os professores da turma receberam uma notificação.',
      );
    } catch (failure) {
      setFormError(apiErrorMessage(failure));
    } finally {
      setBusy(false);
    }
  };

  const handleSendReply = async (e: React.FormEvent, postId: string) => {
    e.preventDefault();
    const text = (replyTexts[postId] || '').trim();
    if (!text || busy) return;
    setBusy(true);
    setActionError('');
    try {
      await addTalkBackReply(postId, text);
      setReplyTexts((prev) => ({ ...prev, [postId]: '' }));
    } catch (failure) {
      setActionError(apiErrorMessage(failure));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Cabeçalho */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-brand-primary">
            Talk Back — Mural de Comunicação
          </h1>
          <p className="text-ink-secondary mt-1">
            {isTeacher
              ? 'Publique comunicados para as turmas e responda às dúvidas enviadas pelos alunos.'
              : 'Acompanhe os avisos dos professores e envie suas dúvidas sobre leituras e redações.'}
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setFormError('');
            setStatusNotice('');
            setFormOpen(!formOpen);
          }}
          className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-brand-primary hover:bg-brand-secondary text-white font-semibold text-sm shadow-sm min-h-[48px]"
        >
          <Plus className="w-5 h-5" />
          <span>{isTeacher ? 'Publicar comunicado' : 'Enviar dúvida ao professor'}</span>
        </button>
      </div>

      {actionError && (
        <p role="alert" className="p-4 rounded-xl bg-red-50 text-status-danger">
          {actionError}
        </p>
      )}
      {statusNotice && (
        <div
          role="status"
          className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-status-success text-sm font-medium flex items-center justify-between gap-3"
        >
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-5 h-5 shrink-0" />
            <span>{statusNotice}</span>
          </div>
          <button type="button" onClick={() => setStatusNotice('')} aria-label="Fechar aviso">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Formulário de Nova Publicação */}
      {formOpen && (
        <section className="bg-surface-card border-2 border-brand-secondary rounded-2xl p-6 shadow-sm">
          <h2 className="text-lg font-bold text-brand-primary mb-1">
            {isTeacher ? 'Novo Comunicado para os Alunos' : 'Nova Dúvida ao Professor'}
          </h2>
          <p className="text-xs text-ink-secondary mb-4">
            Comunicação assíncrona — sua mensagem ficará registrada no histórico do mural.
          </p>

          {formError && (
            <div role="alert" className="mb-4 p-3 rounded-lg bg-red-50 text-status-danger text-sm">
              {formError}
            </div>
          )}

          <form onSubmit={handleCreatePost} className="space-y-4">
            <fieldset disabled={busy} className="contents">
              <div>
                <label htmlFor="tb-class" className="block text-sm font-semibold mb-1">
                  Turma *
                </label>
                <select
                  id="tb-class"
                  value={classId}
                  onChange={(event) => setChosenClassId(event.target.value)}
                  disabled={busy || !classes.length}
                  className="w-full px-4 py-2.5 rounded-lg border border-slate-300"
                >
                  {!classes.length && <option value="">Nenhuma turma vinculada</option>}
                  {classes.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name}
                    </option>
                  ))}
                </select>
                <p className="mt-2 text-xs text-ink-secondary">
                  {isTeacher
                    ? 'O comunicado ficará visível para os membros desta turma.'
                    : 'Sua dúvida ficará visível para você e os professores desta turma.'}
                </p>
              </div>
              <div>
                <label htmlFor="tb-subject" className="block text-sm font-semibold mb-1">
                  {isTeacher ? 'Título do comunicado *' : 'Assunto da dúvida *'}
                </label>
                <input
                  id="tb-subject"
                  type="text"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder={
                    isTeacher
                      ? 'Ex: Cronograma de entrega da próxima redação'
                      : 'Ex: Dúvida sobre conclusão da redação'
                  }
                  className="w-full px-4 py-2.5 rounded-lg border border-slate-300"
                />
              </div>

              <div>
                <label htmlFor="tb-content" className="block text-sm font-semibold mb-1">
                  Mensagem *
                </label>
                <textarea
                  id="tb-content"
                  rows={4}
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  placeholder="Escreva sua mensagem de forma clara..."
                  className="w-full px-4 py-3 rounded-lg border border-slate-300"
                />
              </div>

              <div className="flex justify-end gap-3">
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
                  className="inline-flex items-center gap-2 px-6 py-2.5 rounded-lg bg-brand-primary hover:bg-brand-secondary text-white text-sm font-semibold"
                >
                  <Send className="w-4 h-4" />
                  <span>{isTeacher ? 'Publicar comunicado' : 'Enviar dúvida'}</span>
                </button>
              </div>
            </fieldset>
          </form>
        </section>
      )}

      {/* Filtros do Mural */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        {(
          [
            { key: 'all', label: `Todos (${talkBackPosts.length})` },
            { key: 'announcement', label: 'Comunicados' },
            { key: 'question', label: 'Dúvidas dos alunos' },
            { key: 'unread', label: `Não lidos (${unreadCount})` },
          ] as const
        ).map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setFilter(tab.key)}
            className={`px-4 py-2 rounded-lg text-sm font-semibold transition-colors min-h-[40px] ${
              filter === tab.key
                ? 'bg-brand-primary text-white'
                : 'bg-surface-card border border-slate-200 text-ink-secondary hover:text-ink-primary'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Lista de Recados do Mural */}
      {filteredPosts.length === 0 ? (
        <div className="bg-surface-card border border-slate-200 rounded-2xl p-10 text-center">
          <MessageSquare className="w-10 h-10 text-ink-secondary mx-auto mb-2" />
          <h2 className="text-lg font-semibold text-ink-primary">Nenhuma mensagem neste filtro</h2>
          <p className="text-sm text-ink-secondary mt-1">
            Selecione "Todos" ou crie uma nova publicação acima.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredPosts.map((post) => {
            const isUnread = !post.readBy.includes(currentUser.id);
            const isExpanded = expandedPostId === post.id;
            const isAnnouncement = post.type === 'announcement';

            return (
              <article
                key={post.id}
                className={`bg-surface-card rounded-2xl border shadow-sm overflow-hidden transition-colors ${
                  isUnread
                    ? 'border-brand-secondary ring-2 ring-brand-secondary/10'
                    : 'border-slate-200'
                }`}
              >
                <button
                  type="button"
                  onClick={() => void handleTogglePost(post)}
                  className="w-full text-left p-5 sm:p-6 hover:bg-slate-50/70 transition-colors flex items-start justify-between gap-4"
                >
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      {isAnnouncement ? (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-0.5 rounded-full bg-brand-light text-brand-primary">
                          <Megaphone className="w-3.5 h-3.5" />
                          <span>Comunicado</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-0.5 rounded-full bg-amber-50 text-status-warning">
                          <HelpCircle className="w-3.5 h-3.5" />
                          <span>Dúvida</span>
                        </span>
                      )}

                      {isUnread && (
                        <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-status-danger text-white">
                          Não lida
                        </span>
                      )}

                      <span className="text-xs text-ink-secondary">
                        Por <strong className="text-ink-primary">{post.authorName}</strong> •{' '}
                        {new Date(post.createdAt).toLocaleDateString('pt-BR')} • {post.className}
                      </span>
                    </div>

                    <h2 className="text-lg font-bold text-ink-primary">{post.subject}</h2>
                    <p className={`text-sm text-ink-secondary ${isExpanded ? '' : 'line-clamp-2'}`}>
                      {post.content}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 text-xs font-semibold text-brand-secondary shrink-0 pt-1">
                    <span>
                      {post.replies.length} {post.replies.length === 1 ? 'resposta' : 'respostas'}
                    </span>
                    {isExpanded ? (
                      <ChevronUp className="w-5 h-5" />
                    ) : (
                      <ChevronDown className="w-5 h-5" />
                    )}
                  </div>
                </button>

                {/* Histórico de Respostas e Campo de Resposta */}
                {isExpanded && (
                  <div className="px-5 sm:px-6 pb-6 pt-4 border-t border-slate-100 bg-slate-50/60 space-y-4">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-ink-secondary">
                      Histórico da conversa ({post.replies.length})
                    </h3>

                    {post.replies.length === 0 ? (
                      <p className="text-sm text-ink-secondary italic">
                        Ainda não há respostas nesta publicação.
                      </p>
                    ) : (
                      <div className="space-y-3">
                        {post.replies.map((rep) => (
                          <div
                            key={rep.id}
                            className={`p-3.5 rounded-xl border text-sm ${
                              rep.authorRole === 'teacher'
                                ? 'bg-brand-light/50 border-brand-secondary/20'
                                : 'bg-white border-slate-200'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2 text-xs mb-1">
                              <span className="font-bold text-ink-primary">
                                {rep.authorName}{' '}
                                {rep.authorRole === 'teacher' && (
                                  <span className="ml-1 text-[11px] font-semibold px-2 py-0.5 rounded bg-brand-primary text-white">
                                    Professor(a)
                                  </span>
                                )}
                              </span>
                              <span className="text-ink-secondary">
                                {new Date(rep.createdAt).toLocaleString('pt-BR')}
                              </span>
                            </div>
                            <p className="text-ink-primary leading-relaxed">{rep.content}</p>
                          </div>
                        ))}
                      </div>
                    )}

                    <form
                      onSubmit={(e) => void handleSendReply(e, post.id)}
                      className="flex flex-col sm:flex-row gap-2.5 pt-2"
                    >
                      <fieldset disabled={busy} className="contents">
                        <label htmlFor={`reply-${post.id}`} className="sr-only">
                          Escrever resposta
                        </label>
                        <input
                          id={`reply-${post.id}`}
                          type="text"
                          value={replyTexts[post.id] || ''}
                          onChange={(e) =>
                            setReplyTexts((prev) => ({ ...prev, [post.id]: e.target.value }))
                          }
                          placeholder="Escreva uma resposta para esta publicação..."
                          className="flex-1 px-4 py-2.5 rounded-xl border border-slate-300 bg-white text-sm"
                        />
                        <button
                          type="submit"
                          disabled={busy}
                          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-brand-primary hover:bg-brand-secondary text-white font-semibold text-sm shrink-0"
                        >
                          <Send className="w-4 h-4" />
                          <span>Responder</span>
                        </button>
                      </fieldset>
                    </form>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
