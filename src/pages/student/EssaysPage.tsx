import React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  PenTool,
  Plus,
  Clock,
  CheckCircle2,
  Sparkles,
  FileText,
  Award,
  ArrowRight,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useData } from '../../contexts/DataContext';
import type { EssayStatus } from '../../types';

const SEEN_EVALS_KEY = 'entrelinhas_seen_evaluations_v1';

export function getSeenEvaluations(): string[] {
  try {
    const raw = localStorage.getItem(SEEN_EVALS_KEY);
    return raw ? (JSON.parse(raw) as string[]) : [];
  } catch {
    return [];
  }
}

export function markEvaluationAsSeen(essayId: string) {
  const current = getSeenEvaluations();
  if (!current.includes(essayId)) {
    localStorage.setItem(SEEN_EVALS_KEY, JSON.stringify([...current, essayId]));
  }
}

const STATUS_META: Record<
  EssayStatus,
  { label: string; className: string; teacherStatus: string }
> = {
  draft: {
    label: 'Rascunho',
    className: 'bg-slate-100 text-ink-secondary',
    teacherStatus: 'Não enviada',
  },
  ai_analyzed: {
    label: 'Análise IA realizada',
    className: 'bg-brand-light text-brand-primary',
    teacherStatus: 'Pronta para envio',
  },
  pending_review: {
    label: 'Aguardando avaliação',
    className: 'bg-amber-50 text-status-warning border border-amber-200',
    teacherStatus: 'Em análise pelo professor',
  },
  evaluated: {
    label: 'Avaliada pelo professor',
    className: 'bg-emerald-50 text-status-success border border-emerald-200',
    teacherStatus: 'Feedback concluído',
  },
};

export const EssaysPage: React.FC = () => {
  const { currentUser } = useAuth();
  const { essays } = useData();
  const navigate = useNavigate();

  if (!currentUser) return null;

  const seenIds = getSeenEvaluations();
  const myEssays = essays
    .filter((e) => e.studentId === currentUser.id)
    .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-brand-primary">Minhas Redações</h1>
          <p className="text-ink-secondary mt-1">
            Escreva seus textos, utilize a análise demonstrativa por IA e acompanhe o retorno dos professores.
          </p>
        </div>

        <button
          type="button"
          onClick={() => navigate('/aluno/redacoes/nova')}
          className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-brand-primary hover:bg-brand-secondary text-white font-semibold text-base shadow-sm transition-colors min-h-[48px]"
        >
          <Plus className="w-5 h-5" />
          <span>Nova redação</span>
        </button>
      </div>

      {myEssays.length === 0 ? (
        <div className="bg-surface-card border border-slate-200 rounded-2xl p-10 text-center">
          <PenTool className="w-12 h-12 text-brand-secondary mx-auto mb-3" />
          <h2 className="text-xl font-bold text-ink-primary">
            Você ainda não escreveu nenhuma redação
          </h2>
          <p className="text-sm text-ink-secondary max-w-md mx-auto mt-1">
            Comece seu primeiro texto agora mesmo. Você poderá salvar rascunhos, testar a análise assistida por IA e enviar ao professor.
          </p>
          <button
            type="button"
            onClick={() => navigate('/aluno/redacoes/nova')}
            className="mt-5 inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-brand-primary hover:bg-brand-secondary text-white font-semibold text-sm"
          >
            <Plus className="w-4 h-4" />
            <span>Criar primeira redação</span>
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {myEssays.map((essay) => {
            const meta = STATUS_META[essay.status];
            const hasNewEvaluation =
              essay.status === 'evaluated' && !seenIds.includes(essay.id);

            return (
              <article
                key={essay.id}
                onClick={() => navigate(`/aluno/redacoes/${essay.id}`)}
                className={`bg-surface-card rounded-xl p-5 shadow-sm border transition-all cursor-pointer hover:border-brand-secondary ${
                  hasNewEvaluation
                    ? 'border-status-success ring-2 ring-emerald-500/15'
                    : 'border-slate-200'
                }`}
              >
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="space-y-2 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={`text-xs font-semibold px-3 py-1 rounded-full ${meta.className}`}>
                        {meta.label}
                      </span>

                      {hasNewEvaluation && (
                        <span className="inline-flex items-center gap-1 text-xs font-bold px-3 py-1 rounded-full bg-status-success text-white">
                          <Award className="w-3.5 h-3.5" />
                          <span>Nova avaliação disponível</span>
                        </span>
                      )}

                      {essay.aiAnalysis && (
                        <span className="inline-flex items-center gap-1 text-xs font-medium px-2.5 py-1 rounded-full bg-slate-100 text-ink-primary">
                          <Sparkles className="w-3.5 h-3.5 text-brand-secondary" />
                          <span>IA: {essay.aiAnalysis.score}/100</span>
                        </span>
                      )}

                      {essay.teacherEvaluation?.grade !== undefined && (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-full bg-emerald-50 text-status-success">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Nota Professor: {essay.teacherEvaluation.grade}/100</span>
                        </span>
                      )}
                    </div>

                    <h2 className="text-lg font-bold text-ink-primary truncate">
                      {essay.title || 'Redação sem título'}
                    </h2>

                    <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-ink-secondary">
                      <span className="flex items-center gap-1">
                        <FileText className="w-3.5 h-3.5" />
                        Criada em {new Date(essay.createdAt).toLocaleDateString('pt-BR')}
                      </span>

                      <span className="flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5" />
                        {essay.submittedAt
                          ? `Enviada em ${new Date(essay.submittedAt).toLocaleDateString('pt-BR')}`
                          : 'Ainda não enviada'}
                      </span>

                      <span>
                        <strong>Avaliação do professor:</strong> {meta.teacherStatus}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 text-sm font-semibold text-brand-primary shrink-0">
                    <span>
                      {essay.status === 'draft' || essay.status === 'ai_analyzed'
                        ? 'Continuar editando'
                        : 'Abrir detalhes'}
                    </span>
                    <ArrowRight className="w-4 h-4" />
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
