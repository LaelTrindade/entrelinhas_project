import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  FileCheck,
  Clock,
  CheckCircle2,
  Search,
  Sparkles,
  ArrowRight,
} from 'lucide-react';
import { useData } from '../../contexts/DataContext';

export const EssaysReviewList: React.FC = () => {
  const { essays } = useData();
  const navigate = useNavigate();

  const [statusFilter, setStatusFilter] = useState<'all' | 'pending_review' | 'evaluated'>('all');
  const [studentFilter, setStudentFilter] = useState('');
  const [dateOrder, setDateOrder] = useState<'newest' | 'oldest'>('newest');

  const submittedEssays = useMemo(
    () => essays.filter((e) => e.status === 'pending_review' || e.status === 'evaluated'),
    [essays]
  );

  const filteredEssays = useMemo(() => {
    const q = studentFilter.trim().toLowerCase();
    return submittedEssays
      .filter((e) => {
        const matchesStatus = statusFilter === 'all' || e.status === statusFilter;
        const matchesStudent =
          !q ||
          e.studentName.toLowerCase().includes(q) ||
          e.title.toLowerCase().includes(q);
        return matchesStatus && matchesStudent;
      })
      .sort((a, b) => {
        const timeA = new Date(a.submittedAt || a.updatedAt).getTime();
        const timeB = new Date(b.submittedAt || b.updatedAt).getTime();
        return dateOrder === 'newest' ? timeB - timeA : timeA - timeB;
      });
  }, [submittedEssays, statusFilter, studentFilter, dateOrder]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-brand-primary">
          Avaliação de Redações
        </h1>
        <p className="text-ink-secondary mt-1">
          Analise os textos enviados pelos alunos, consulte o diagnóstico preliminar da IA e registre seu feedback pedagógico.
        </p>
      </div>

      {/* Filtros */}
      <div className="bg-surface-card border border-slate-200 rounded-xl p-4 sm:p-5 shadow-sm grid grid-cols-1 md:grid-cols-12 gap-3">
        <div className="md:col-span-5 relative">
          <label htmlFor="filter-essay-student" className="sr-only">
            Filtrar por aluno ou título
          </label>
          <Search className="w-5 h-5 text-ink-secondary absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            id="filter-essay-student"
            type="text"
            value={studentFilter}
            onChange={(e) => setStudentFilter(e.target.value)}
            placeholder="Filtrar por aluno ou título..."
            className="w-full pl-11 pr-4 py-2.5 rounded-lg border border-slate-300"
          />
        </div>

        <div className="md:col-span-4">
          <label htmlFor="filter-essay-status" className="sr-only">
            Filtrar por status
          </label>
          <select
            id="filter-essay-status"
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value as 'all' | 'pending_review' | 'evaluated')
            }
            className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 bg-white"
          >
            <option value="all">Todos os status ({submittedEssays.length})</option>
            <option value="pending_review">
              Aguardando avaliação (
              {submittedEssays.filter((e) => e.status === 'pending_review').length})
            </option>
            <option value="evaluated">
              Avaliadas ({submittedEssays.filter((e) => e.status === 'evaluated').length})
            </option>
          </select>
        </div>

        <div className="md:col-span-3">
          <label htmlFor="filter-essay-date" className="sr-only">
            Ordenar por data
          </label>
          <select
            id="filter-essay-date"
            value={dateOrder}
            onChange={(e) => setDateOrder(e.target.value as 'newest' | 'oldest')}
            className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 bg-white"
          >
            <option value="newest">Data: Mais recentes</option>
            <option value="oldest">Data: Mais antigas</option>
          </select>
        </div>
      </div>

      {/* Lista de Redações */}
      {filteredEssays.length === 0 ? (
        <div className="bg-surface-card border border-slate-200 rounded-2xl p-10 text-center">
          <FileCheck className="w-10 h-10 text-ink-secondary mx-auto mb-2" />
          <h2 className="text-lg font-semibold text-ink-primary">Nenhuma redação encontrada</h2>
          <p className="text-sm text-ink-secondary mt-1">
            Ajuste os filtros acima para visualizar outras produções textuais.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredEssays.map((essay) => {
            const isPending = essay.status === 'pending_review';
            return (
              <article
                key={essay.id}
                onClick={() => navigate(`/professor/redacoes/${essay.id}`)}
                className="bg-surface-card border border-slate-200 hover:border-brand-secondary rounded-xl p-5 shadow-sm cursor-pointer transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="space-y-1.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    {isPending ? (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold px-3 py-1 rounded-full bg-amber-50 text-status-warning border border-amber-200">
                        <Clock className="w-3.5 h-3.5" />
                        <span>Aguardando avaliação</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold px-3 py-1 rounded-full bg-emerald-50 text-status-success border border-emerald-200">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>
                          Avaliada
                          {essay.teacherEvaluation?.grade !== undefined
                            ? ` • Nota: ${essay.teacherEvaluation.grade}/100`
                            : ''}
                        </span>
                      </span>
                    )}

                    {essay.aiAnalysis && (
                      <span className="inline-flex items-center gap-1 text-xs font-medium px-2.5 py-1 rounded-full bg-brand-light text-brand-primary">
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>IA: {essay.aiAnalysis.score}/100</span>
                      </span>
                    )}
                  </div>

                  <h2 className="text-lg font-bold text-ink-primary truncate">{essay.title}</h2>
                  <p className="text-xs text-ink-secondary">
                    Aluno(a): <strong className="text-ink-primary">{essay.studentName}</strong> (
                    {essay.studentClass}) • Enviada em{' '}
                    {essay.submittedAt
                      ? new Date(essay.submittedAt).toLocaleDateString('pt-BR')
                      : '-'}
                  </p>
                </div>

                <div className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-brand-primary text-white text-sm font-semibold shrink-0">
                  <span>{isPending ? 'Avaliar agora' : 'Ver avaliação'}</span>
                  <ArrowRight className="w-4 h-4" />
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
