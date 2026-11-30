import React, { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Send,
  CheckCircle2,
  AlertCircle,
  Sparkles,
  User,
  Calendar,
  Award,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { useAuth } from '../../contexts/authState';
import { useData } from '../../contexts/dataState';
import { apiErrorMessage } from '../../services/apiClient';
import type { AIAnalysis } from '../../types';

const CRITERIA_LABELS: { key: keyof AIAnalysis['criteria']; label: string }[] = [
  { key: 'orthography', label: 'Ortografia' },
  { key: 'grammar', label: 'Gramática' },
  { key: 'cohesion', label: 'Coesão textual' },
  { key: 'coherence', label: 'Coerência' },
  { key: 'structure', label: 'Estrutura do texto' },
  { key: 'argumentation', label: 'Argumentação' },
  { key: 'clarity', label: 'Clareza das ideias' },
];

export const EssayGradingPage: React.FC = () => {
  const { essayId } = useParams<{ essayId: string }>();
  return <EssayGradingForm key={essayId} />;
};

const EssayGradingForm: React.FC = () => {
  const { essayId } = useParams<{ essayId: string }>();
  const { currentUser } = useAuth();
  const { essays, evaluateEssay } = useData();
  const navigate = useNavigate();

  const essay = essays.find((e) => e.id === essayId);
  const existingEval = essay?.teacherEvaluation;

  const [grade, setGrade] = useState<string>(
    existingEval?.grade !== undefined ? String(existingEval.grade) : '',
  );
  const [generalComments, setGeneralComments] = useState(existingEval?.generalComments || '');
  const [strengthsText, setStrengthsText] = useState(existingEval?.strengths.join('\n') || '');
  const [improvementsText, setImprovementsText] = useState(
    existingEval?.improvements.join('\n') || '',
  );
  const [recommendations, setRecommendations] = useState(existingEval?.recommendations || '');
  const [showAIDetails, setShowAIDetails] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [savedSuccess, setSavedSuccess] = useState(false);
  const [busy, setBusy] = useState(false);

  if (!currentUser || !essay) {
    return (
      <div className="bg-surface-card border border-slate-200 rounded-xl p-8 text-center">
        <p className="text-ink-secondary">Redação não encontrada.</p>
        <button
          type="button"
          onClick={() => navigate('/professor/redacoes')}
          className="mt-4 px-4 py-2 rounded-lg bg-brand-primary text-white text-sm font-semibold"
        >
          Voltar para lista de redações
        </button>
      </div>
    );
  }

  const handleSubmitEvaluation = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSavedSuccess(false);
    if (busy) return;

    if (!generalComments.trim()) {
      setErrorMsg('Por favor, escreva os comentários gerais para orientar o aluno.');
      return;
    }

    const parsedGrade = grade.trim() !== '' ? Math.max(0, Math.min(100, Number(grade))) : undefined;

    const strengthsList = strengthsText
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean);

    const improvementsList = improvementsText
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean);

    setBusy(true);
    try {
      await evaluateEssay(essay.id, {
        grade: parsedGrade,
        generalComments: generalComments.trim(),
        strengths:
          strengthsList.length > 0
            ? strengthsList
            : ['Boa participação e empenho na produção textual.'],
        improvements:
          improvementsList.length > 0
            ? improvementsList
            : ['Continuar praticando a revisão ortográfica e a estruturação dos parágrafos.'],
        recommendations:
          recommendations.trim() ||
          'Continue lendo as obras do acervo para ampliar ainda mais seu repertório.',
      });

      setSavedSuccess(true);
    } catch (failure) {
      setErrorMsg(apiErrorMessage(failure));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <button
        type="button"
        onClick={() => navigate('/professor/redacoes')}
        className="inline-flex items-center gap-2 text-sm font-semibold text-brand-secondary hover:text-brand-primary"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Voltar para redações</span>
      </button>

      {savedSuccess && (
        <div
          role="status"
          className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-status-success text-sm font-medium flex items-center gap-2.5"
        >
          <CheckCircle2 className="w-5 h-5 shrink-0" />
          <span>
            Feedback enviado com sucesso! O aluno já pode visualizar sua avaliação no painel dele.
          </span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Coluna Esquerda: Texto do Aluno + Análise IA */}
        <div className="lg:col-span-7 space-y-6">
          {/* Dados do Aluno e Texto */}
          <section className="bg-surface-card border border-slate-200 rounded-2xl p-6 shadow-sm space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-slate-200 text-xs text-ink-secondary">
              <span className="inline-flex items-center gap-1.5 font-medium text-ink-primary">
                <User className="w-4 h-4 text-brand-secondary" />
                {essay.studentName} ({essay.studentClass})
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="w-4 h-4" />
                Enviada em{' '}
                {essay.submittedAt ? new Date(essay.submittedAt).toLocaleString('pt-BR') : '-'}
              </span>
            </div>

            <div>
              <h1 className="text-xl sm:text-2xl font-bold text-brand-primary">{essay.title}</h1>
            </div>

            <div className="p-5 rounded-xl bg-slate-50 border border-slate-200 text-base leading-relaxed text-ink-primary whitespace-pre-line">
              {essay.content}
            </div>
          </section>

          {/* Análise Realizada pela IA (Apoio) */}
          {essay.aiAnalysis && (
            <section className="bg-surface-card border border-brand-secondary/30 rounded-2xl p-6 shadow-sm space-y-4">
              <button
                type="button"
                onClick={() => setShowAIDetails(!showAIDetails)}
                className="w-full flex items-center justify-between text-left"
              >
                <div className="flex items-center gap-2">
                  <Sparkles className="w-5 h-5 text-brand-secondary" />
                  <div>
                    <h2 className="font-bold text-base text-ink-primary">
                      Análise Preliminar da IA (Referência)
                    </h2>
                    <p className="text-xs text-ink-secondary">
                      Indicador orientativo: <strong>{essay.aiAnalysis.score}/100</strong>
                    </p>
                  </div>
                </div>
                {showAIDetails ? (
                  <ChevronUp className="w-5 h-5 text-ink-secondary" />
                ) : (
                  <ChevronDown className="w-5 h-5 text-ink-secondary" />
                )}
              </button>

              {showAIDetails && (
                <div className="pt-3 border-t border-slate-100 space-y-4 text-sm">
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                    {CRITERIA_LABELS.map(({ key, label }) => (
                      <div
                        key={key}
                        className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 flex justify-between text-xs"
                      >
                        <span className="text-ink-secondary">{label}</span>
                        <span className="font-bold text-brand-primary">
                          {essay.aiAnalysis!.criteria[key]}
                        </span>
                      </div>
                    ))}
                  </div>

                  <div>
                    <h3 className="font-semibold text-status-success text-xs uppercase mb-1">
                      Pontos positivos apontados pela IA:
                    </h3>
                    <ul className="list-disc list-inside text-xs text-ink-secondary space-y-1">
                      {essay.aiAnalysis.strengths.map((s, i) => (
                        <li key={i}>{s}</li>
                      ))}
                    </ul>
                  </div>

                  <div>
                    <h3 className="font-semibold text-status-warning text-xs uppercase mb-1">
                      Sugestões apontadas pela IA:
                    </h3>
                    <ul className="list-disc list-inside text-xs text-ink-secondary space-y-1">
                      {essay.aiAnalysis.improvements.map((imp, i) => (
                        <li key={i}>{imp}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              )}
            </section>
          )}
        </div>

        {/* Coluna Direita: Formulário de Avaliação do Professor */}
        <section className="lg:col-span-5 bg-surface-card border-2 border-brand-primary/20 rounded-2xl p-6 shadow-sm">
          <div className="flex items-center gap-2.5 mb-5">
            <Award className="w-6 h-6 text-brand-primary" />
            <h2 className="text-xl font-bold text-brand-primary">Avaliação do Professor</h2>
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-status-danger text-sm flex items-start gap-2"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          <form onSubmit={handleSubmitEvaluation} className="space-y-4">
            <fieldset disabled={busy} className="contents">
              <div>
                <label htmlFor="prof-grade" className="block text-sm font-semibold mb-1">
                  Nota atribuída (0 a 100 — opcional)
                </label>
                <input
                  id="prof-grade"
                  type="number"
                  min={0}
                  max={100}
                  value={grade}
                  onChange={(e) => setGrade(e.target.value)}
                  placeholder="Ex: 85"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300"
                />
              </div>

              <div>
                <label htmlFor="prof-comments" className="block text-sm font-semibold mb-1">
                  Comentários gerais *
                </label>
                <textarea
                  id="prof-comments"
                  rows={3}
                  value={generalComments}
                  onChange={(e) => setGeneralComments(e.target.value)}
                  placeholder="Escreva uma mensagem acolhedora e objetiva sobre o texto do aluno..."
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm"
                />
              </div>

              <div>
                <label htmlFor="prof-strengths" className="block text-sm font-semibold mb-1">
                  Pontos positivos (um por linha)
                </label>
                <textarea
                  id="prof-strengths"
                  rows={3}
                  value={strengthsText}
                  onChange={(e) => setStrengthsText(e.target.value)}
                  placeholder="Ex: Boa clareza na defesa do tema&#10;Uso adequado dos parágrafos"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm"
                />
              </div>

              <div>
                <label htmlFor="prof-improvements" className="block text-sm font-semibold mb-1">
                  Pontos que precisam melhorar (um por linha)
                </label>
                <textarea
                  id="prof-improvements"
                  rows={3}
                  value={improvementsText}
                  onChange={(e) => setImprovementsText(e.target.value)}
                  placeholder="Ex: Revisar acentuação gráfica&#10;Aprofundar a conclusão"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm"
                />
              </div>

              <div>
                <label htmlFor="prof-recommendations" className="block text-sm font-semibold mb-1">
                  Recomendações para o aluno
                </label>
                <textarea
                  id="prof-recommendations"
                  rows={2}
                  value={recommendations}
                  onChange={(e) => setRecommendations(e.target.value)}
                  placeholder="Orientações práticas para as próximas produções..."
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm"
                />
              </div>

              <button
                type="submit"
                disabled={busy}
                className="w-full mt-2 inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-status-success hover:bg-emerald-700 text-white font-semibold text-base shadow-sm transition-colors min-h-[48px]"
              >
                <Send className="w-4 h-4" />
                <span>Enviar feedback</span>
              </button>
            </fieldset>
          </form>
        </section>
      </div>
    </div>
  );
};
