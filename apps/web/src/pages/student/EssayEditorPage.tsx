import React, { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Save,
  Sparkles,
  Send,
  Lock,
  CheckCircle2,
  AlertCircle,
  Award,
  Info,
  Loader2,
} from 'lucide-react';
import { useAuth } from '../../contexts/authState';
import { useData } from '../../contexts/dataState';
import { apiErrorMessage } from '../../services/apiClient';
import type { AIAnalysis } from '../../types';

const CRITERIA_LABELS: { key: keyof AIAnalysis['criteria']; label: string }[] = [
  { key: 'orthography', label: '1. Ortografia' },
  { key: 'grammar', label: '2. Gramática' },
  { key: 'cohesion', label: '3. Coesão textual' },
  { key: 'coherence', label: '4. Coerência' },
  { key: 'structure', label: '5. Estrutura do texto' },
  { key: 'argumentation', label: '6. Argumentação' },
  { key: 'clarity', label: '7. Clareza das ideias' },
];

export const EssayEditorPage: React.FC = () => {
  const { essayId } = useParams<{ essayId: string }>();
  return <EssayEditorForm key={essayId ?? 'nova'} />;
};

const EssayEditorForm: React.FC = () => {
  const { essayId } = useParams<{ essayId: string }>();
  const { currentUser } = useAuth();
  const { users, usersLoading, usersError, essays, saveEssay, analyzeEssay, submitEssayForReview } =
    useData();
  const navigate = useNavigate();

  const isNew = !essayId || essayId === 'nova';
  const existingEssay = !isNew ? essays.find((e) => e.id === essayId) : undefined;

  const teachers = users.filter((u) => u.role === 'teacher');

  const [savedId, setSavedId] = useState<string | undefined>(existingEssay?.id);
  const [title, setTitle] = useState(existingEssay?.title || '');
  const [content, setContent] = useState(existingEssay?.content || '');
  const [selectedTeacherId, setAssignedTeacherId] = useState(
    existingEssay?.assignedTeacherId || '',
  );
  const assignedTeacherId = teachers.some((teacher) => teacher.id === selectedTeacherId)
    ? selectedTeacherId
    : teachers[0]?.id || '';
  const [action, setAction] = useState<'save' | 'analyze' | 'submit' | null>(null);
  const busy = action !== null;
  const isAnalyzing = action === 'analyze';
  const [feedbackMsg, setFeedbackMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  if (!currentUser) return null;

  const currentStatus = existingEssay?.status || 'draft';
  const isLocked = currentStatus === 'pending_review' || currentStatus === 'evaluated';
  const aiAnalysis = existingEssay?.aiAnalysis;
  const teacherEvaluation = existingEssay?.teacherEvaluation;

  const wordsCount = content.trim() ? content.trim().split(/\s+/).filter(Boolean).length : 0;
  const charsCount = content.length;

  const persistDraft = async () => {
    const saved = await saveEssay(
      {
        title: title.trim() || 'Redação sem título',
        content,
        ...(assignedTeacherId ? { assignedTeacherId } : {}),
      },
      savedId,
    );
    setSavedId(saved.id);
    return saved;
  };

  const perform = async (operation: 'save' | 'analyze' | 'submit') => {
    if (busy || isLocked) return;
    setErrorMsg('');
    setFeedbackMsg('');
    if (!title.trim() && !content.trim()) {
      setErrorMsg('Escreva um título ou um trecho do texto antes de salvar o rascunho.');
      return;
    }
    if (operation !== 'save' && (!title.trim() || wordsCount < 20)) {
      setErrorMsg('Informe um título e escreva pelo menos 20 palavras para analisar ou enviar.');
      return;
    }
    if (operation === 'submit' && (usersLoading || usersError || !assignedTeacherId)) {
      setErrorMsg('Solicite o vínculo com uma turma e professor antes de enviar.');
      return;
    }
    setAction(operation);
    try {
      let saved = await persistDraft();
      if (operation === 'analyze') saved = await analyzeEssay(saved.id);
      if (operation === 'submit') saved = await submitEssayForReview(saved.id);
      setFeedbackMsg(
        operation === 'save'
          ? 'Rascunho salvo com sucesso!'
          : operation === 'analyze'
            ? 'Análise com IA concluída! Confira os indicadores abaixo.'
            : 'Redação enviada com sucesso! O texto foi bloqueado e já está no painel do professor.',
      );
      if (isNew) navigate(`/aluno/redacoes/${saved.id}`, { replace: true });
    } catch (failure) {
      setErrorMsg(apiErrorMessage(failure));
    } finally {
      setAction(null);
    }
  };

  if (!isNew && !existingEssay)
    return (
      <div className="space-y-4 p-8 text-center">
        <p>Redação não encontrada ou indisponível para sua conta.</p>
        <button
          type="button"
          onClick={() => navigate('/aluno/redacoes')}
          className="min-h-[44px] font-semibold text-brand-primary"
        >
          Voltar para minhas redações
        </button>
      </div>
    );

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      {/* Topo */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => navigate('/aluno/redacoes')}
          className="inline-flex items-center gap-2 text-sm font-semibold text-brand-secondary hover:text-brand-primary"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Voltar para minhas redações</span>
        </button>

        <div className="flex items-center gap-2">
          {isLocked && (
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-full bg-slate-100 text-ink-secondary">
              <Lock className="w-3.5 h-3.5" />
              <span>Edição bloqueada após envio</span>
            </span>
          )}
        </div>
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="p-4 rounded-xl bg-red-50 border border-red-200 text-status-danger text-sm flex items-start gap-2.5"
        >
          <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
          <span>{errorMsg}</span>
        </div>
      )}

      {feedbackMsg && (
        <div
          role="status"
          className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-status-success text-sm flex items-start gap-2.5"
        >
          <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" />
          <span>{feedbackMsg}</span>
        </div>
      )}

      {/* Feedback do Professor (quando avaliada) */}
      {teacherEvaluation && (
        <section
          aria-label="Avaliação do Professor"
          className="bg-emerald-50/70 border-2 border-status-success rounded-2xl p-6 shadow-sm space-y-4"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-emerald-200 pb-4">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-xl bg-status-success text-white flex items-center justify-center shrink-0">
                <Award className="w-6 h-6" />
              </div>
              <div>
                <h2 className="text-lg font-bold text-ink-primary">
                  Avaliação e Feedback do Professor
                </h2>
                <p className="text-xs text-ink-secondary">
                  Avaliado por <strong>{teacherEvaluation.teacherName}</strong> em{' '}
                  {new Date(teacherEvaluation.evaluatedAt).toLocaleDateString('pt-BR')}
                </p>
              </div>
            </div>

            {teacherEvaluation.grade !== undefined && (
              <div className="px-4 py-2 rounded-xl bg-white border border-emerald-200 text-center">
                <span className="text-xs text-ink-secondary block">Nota atribuída</span>
                <span className="text-2xl font-bold text-status-success">
                  {teacherEvaluation.grade}/100
                </span>
              </div>
            )}
          </div>

          <div className="space-y-3 text-sm">
            <div className="bg-white p-4 rounded-xl border border-emerald-100">
              <h3 className="font-bold text-ink-primary mb-1">Comentários gerais</h3>
              <p className="text-ink-secondary leading-relaxed">
                {teacherEvaluation.generalComments}
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="bg-white p-4 rounded-xl border border-emerald-100">
                <h3 className="font-bold text-status-success mb-2">Pontos positivos</h3>
                <ul className="list-disc list-inside space-y-1 text-ink-secondary">
                  {teacherEvaluation.strengths.map((item, idx) => (
                    <li key={idx}>{item}</li>
                  ))}
                </ul>
              </div>

              <div className="bg-white p-4 rounded-xl border border-emerald-100">
                <h3 className="font-bold text-status-warning mb-2">Pontos que precisam melhorar</h3>
                <ul className="list-disc list-inside space-y-1 text-ink-secondary">
                  {teacherEvaluation.improvements.map((item, idx) => (
                    <li key={idx}>{item}</li>
                  ))}
                </ul>
              </div>
            </div>

            {teacherEvaluation.recommendations && (
              <div className="bg-white p-4 rounded-xl border border-emerald-100">
                <h3 className="font-bold text-brand-primary mb-1">
                  Sugestões para as próximas redações
                </h3>
                <p className="text-ink-secondary">{teacherEvaluation.recommendations}</p>
              </div>
            )}
          </div>
        </section>
      )}

      {/* Área do Editor de Texto */}
      <section className="bg-surface-card border border-slate-200 rounded-2xl p-6 sm:p-8 shadow-sm space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h1 className="text-xl sm:text-2xl font-bold text-brand-primary">
            {isLocked ? 'Redação Enviada' : 'Editor de Redação'}
          </h1>

          {!isLocked && (usersLoading || usersError || teachers.length === 0) && (
            <p role="status" className="text-sm text-ink-secondary">
              {usersLoading
                ? 'Carregando professores da sua turma...'
                : usersError ||
                  'Você pode salvar e revisar o rascunho. Para enviar, solicite à administração seu vínculo com uma turma e professor.'}
            </p>
          )}
          {!isLocked && teachers.length > 0 && (
            <div className="flex items-center gap-2">
              <label htmlFor="teacher-select" className="text-xs font-medium text-ink-secondary">
                Professor(a):
              </label>
              <select
                id="teacher-select"
                disabled={busy}
                value={assignedTeacherId}
                onChange={(e) => setAssignedTeacherId(e.target.value)}
                className="text-xs px-3 py-2 rounded-lg border border-slate-300 bg-white text-ink-primary"
              >
                {teachers.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        <div>
          <label
            htmlFor="essay-title"
            className="block text-sm font-semibold text-ink-primary mb-1.5"
          >
            Título da redação
          </label>
          <input
            id="essay-title"
            type="text"
            disabled={isLocked || busy}
            value={isLocked ? (existingEssay?.title ?? title) : title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Digite um título claro para o seu texto..."
            className="w-full px-4 py-3 rounded-xl border border-slate-300 text-base font-medium text-ink-primary disabled:bg-slate-50 disabled:text-ink-secondary focus:border-brand-secondary"
          />
        </div>

        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label htmlFor="essay-body" className="block text-sm font-semibold text-ink-primary">
              Texto da redação
            </label>
            <div className="flex items-center gap-4 text-xs font-medium text-ink-secondary">
              <span>
                <strong className="text-ink-primary">{wordsCount}</strong> palavras
              </span>
              <span>
                <strong className="text-ink-primary">{charsCount}</strong> caracteres
              </span>
            </div>
          </div>

          <textarea
            id="essay-body"
            rows={14}
            disabled={isLocked || busy}
            value={isLocked ? (existingEssay?.content ?? content) : content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="Escreva sua redação aqui. Organize suas ideias em parágrafos (introdução, desenvolvimento e conclusão)..."
            className="w-full p-4 sm:p-5 rounded-xl border border-slate-300 text-base leading-relaxed text-ink-primary disabled:bg-slate-50 disabled:text-ink-secondary focus:border-brand-secondary resize-y min-h-[320px]"
          />
        </div>

        {/* Barra de Ações do Editor */}
        {!isLocked && (
          <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => void perform('save')}
              disabled={busy}
              className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl border border-slate-300 hover:bg-slate-50 text-ink-primary font-semibold text-sm min-h-[48px]"
            >
              <Save className="w-4 h-4" />
              <span>Salvar rascunho</span>
            </button>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                disabled={busy}
                onClick={() => void perform('analyze')}
                className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-brand-secondary hover:bg-brand-primary text-white font-semibold text-sm min-h-[48px] disabled:opacity-60"
              >
                {isAnalyzing ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Analisando texto...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" />
                    <span>Analisar com IA</span>
                  </>
                )}
              </button>

              {aiAnalysis && (
                <button
                  type="button"
                  onClick={() => void perform('submit')}
                  disabled={busy || usersLoading || Boolean(usersError) || !assignedTeacherId}
                  className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-status-success hover:bg-emerald-700 text-white font-semibold text-sm shadow-sm min-h-[48px]"
                >
                  <Send className="w-4 h-4" />
                  <span>Enviar para avaliação do professor</span>
                </button>
              )}
            </div>
          </div>
        )}
      </section>

      {!isLocked && <p className="text-sm text-ink-secondary">
        Ao analisar, o título e o texto são enviados ao Gemini. A análise é orientativa e não substitui a avaliação do professor.
      </p>}

      {/* Resultado do diagnóstico textual */}
      {aiAnalysis && (
        <section
          aria-label="Resultado da Análise por Inteligência Artificial"
          className="bg-surface-card border border-brand-secondary/40 rounded-2xl p-6 sm:p-8 shadow-sm space-y-6"
        >
          <div className="p-3.5 rounded-xl bg-brand-light border border-brand-secondary/20 flex items-start gap-3 text-xs sm:text-sm text-brand-primary">
            <Info className="w-5 h-5 shrink-0 mt-0.5 text-brand-secondary" />
            <div>
              <strong>{aiAnalysis.provider === 'gemini' ? 'Análise assistida por IA:' : 'Diagnóstico demonstrativo anterior:'}</strong>{' '}
              {aiAnalysis.generalNotes}
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-5">
            <div>
              <h2 className="text-xl font-bold text-ink-primary flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-brand-secondary" />
                <span>Diagnóstico Textual Preliminar</span>
              </h2>
              <p className="text-xs text-ink-secondary mt-1">
                Gerado em {new Date(aiAnalysis.analyzedAt).toLocaleString('pt-BR')}
              </p>
            </div>

            <div className="px-5 py-3 rounded-2xl bg-brand-primary text-white text-center shrink-0">
              <span className="text-xs uppercase tracking-wider opacity-85 block">
                Indicador orientativo
              </span>
              <span className="text-3xl font-bold">{aiAnalysis.score}</span>
              <span className="text-sm opacity-85">/100</span>
            </div>
          </div>

          {/* 7 Critérios Avaliados */}
          <div>
            <h3 className="text-sm font-bold uppercase tracking-wider text-ink-secondary mb-3">
              Indicadores por critério
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {CRITERIA_LABELS.map(({ key, label }) => {
                const value = aiAnalysis.criteria[key];
                return (
                  <div key={key} className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                    <div className="flex justify-between text-sm font-semibold mb-1.5">
                      <span className="text-ink-primary">{label}</span>
                      <span className="text-brand-primary">{value}/100</span>
                    </div>
                    <div className="w-full h-2 bg-slate-200 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-brand-secondary rounded-full transition-all"
                        style={{ width: `${value}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Pontos Positivos e Melhorias */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-4 rounded-xl bg-emerald-50/60 border border-emerald-200">
              <h3 className="font-bold text-sm text-status-success mb-2">Pontos positivos</h3>
              <ul className="list-disc list-inside space-y-1.5 text-sm text-ink-primary">
                {aiAnalysis.strengths.map((s, i) => (
                  <li key={i}>{s}</li>
                ))}
              </ul>
            </div>

            <div className="p-4 rounded-xl bg-amber-50/60 border border-amber-200">
              <h3 className="font-bold text-sm text-status-warning mb-2">
                Pontos que precisam melhorar
              </h3>
              <ul className="list-disc list-inside space-y-1.5 text-sm text-ink-primary">
                {aiAnalysis.improvements.map((imp, i) => (
                  <li key={i}>{imp}</li>
                ))}
              </ul>
            </div>
          </div>

          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
            <h3 className="font-bold text-sm text-ink-primary mb-2">Sugestões de melhoria</h3>
            <ul className="list-disc list-inside space-y-1 text-sm text-ink-secondary">
              {aiAnalysis.suggestions.map((sug, i) => (
                <li key={i}>{sug}</li>
              ))}
            </ul>
          </div>

          {!isLocked && (
            <div className="pt-3 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <p className="text-xs text-ink-secondary">
                Satisfeito com a revisão? Envie seu texto para a correção oficial do professor.
              </p>
              <button
                type="button"
                onClick={() => void perform('submit')}
                disabled={busy || usersLoading || Boolean(usersError) || !assignedTeacherId}
                className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-status-success hover:bg-emerald-700 text-white font-semibold text-sm shadow-sm"
              >
                <Send className="w-4 h-4" />
                <span>Enviar para avaliação do professor</span>
              </button>
            </div>
          )}
        </section>
      )}
    </div>
  );
};
