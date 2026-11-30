import React, { useMemo, useState } from 'react';
import {
  Search,
  Users,
  BookOpen,
  PenTool,
  Eye,
  X,
  Star,
  GraduationCap,
} from 'lucide-react';
import { useData } from '../../contexts/dataState';
import type { User } from '../../types';

export const StudentsList: React.FC = () => {
  const { users, usersLoading, usersError, reloadUsers, books, userBooks, essays, reviews } = useData();

  const [searchTerm, setSearchTerm] = useState('');
  const [selectedClass, setSelectedClass] = useState('all');
  const [selectedStudent, setSelectedStudent] = useState<User | null>(null);

  const students = useMemo(
    () => users.filter((u) => u.role === 'student'),
    [users]
  );

  const classGroups = useMemo(
    () =>
      Array.from(
        new Set(students.map((s) => s.classGroup).filter((c): c is string => Boolean(c)))
      ),
    [students]
  );

  const filteredStudents = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return students.filter((s) => {
      const matchesQuery =
        !q || s.name.toLowerCase().includes(q) || s.email.toLowerCase().includes(q);
      const matchesClass = selectedClass === 'all' || s.classGroup === selectedClass;
      return matchesQuery && matchesClass;
    });
  }, [students, searchTerm, selectedClass]);

  const getStudentStats = (studentId: string) => {
    const sentEssays = essays.filter(
      (e) =>
        e.studentId === studentId &&
        (e.status === 'pending_review' || e.status === 'evaluated')
    );
    const studentBooks = userBooks.filter((ub) => ub.userId === studentId);
    const completedBooks = studentBooks.filter((ub) => ub.status === 'completed');
    const avgProgress =
      studentBooks.length > 0
        ? Math.round(
            studentBooks.reduce((acc, item) => acc + item.progress, 0) / studentBooks.length
          )
        : 0;
    return { sentEssays, studentBooks, completedBooks, avgProgress };
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-brand-primary">
          Gerenciamento de Alunos
        </h1>
        <p className="text-ink-secondary mt-1">
          Consulte os estudantes cadastrados e acompanhe o progresso pedagógico de leitura e escrita.
        </p>
      </div>

      {usersLoading && <p role="status">Carregando os alunos das suas turmas...</p>}
      {usersError && <div role="alert" className="p-4 rounded-xl bg-red-50 text-status-danger">
        <p>{usersError}</p>
        <button type="button" onClick={reloadUsers} className="mt-2 underline min-h-[44px]">Tentar novamente</button>
      </div>}
      {/* Filtros */}
      <div className="bg-surface-card border border-slate-200 rounded-xl p-4 sm:p-5 shadow-sm grid grid-cols-1 md:grid-cols-12 gap-3">
        <div className="md:col-span-7 relative">
          <label htmlFor="search-students" className="sr-only">
            Pesquisar aluno por nome ou e-mail
          </label>
          <Search className="w-5 h-5 text-ink-secondary absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            id="search-students"
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Buscar aluno por nome ou e-mail..."
            className="w-full pl-11 pr-4 py-2.5 rounded-lg border border-slate-300 text-ink-primary focus:border-brand-secondary"
          />
        </div>

        <div className="md:col-span-5">
          <label htmlFor="filter-class" className="sr-only">
            Filtrar por turma
          </label>
          <select
            id="filter-class"
            value={selectedClass}
            onChange={(e) => setSelectedClass(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 bg-white text-ink-primary focus:border-brand-secondary"
          >
            <option value="all">Todas as turmas</option>
            {classGroups.map((cg) => (
              <option key={cg} value={cg}>
                {cg}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Tabela / Cards de Alunos */}
      {filteredStudents.length === 0 ? (
        <div className="bg-surface-card border border-slate-200 rounded-xl p-10 text-center">
          <Users className="w-10 h-10 text-ink-secondary mx-auto mb-2" />
          <h2 className="text-lg font-semibold text-ink-primary">Nenhum aluno encontrado</h2>
        </div>
      ) : (
        <div className="bg-surface-card border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs uppercase tracking-wider text-ink-secondary">
                  <th className="py-3.5 px-5 font-semibold">Aluno</th>
                  <th className="py-3.5 px-5 font-semibold">Turma</th>
                  <th className="py-3.5 px-5 font-semibold text-center">Redações enviadas</th>
                  <th className="py-3.5 px-5 font-semibold text-center">Livros concluídos</th>
                  <th className="py-3.5 px-5 font-semibold text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {filteredStudents.map((student) => {
                  const stats = getStudentStats(student.id);
                  return (
                    <tr key={student.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-4 px-5">
                        <p className="font-semibold text-ink-primary">{student.name}</p>
                        <p className="text-xs text-ink-secondary">{student.email}</p>
                      </td>
                      <td className="py-4 px-5 text-ink-secondary">
                        {student.classGroup || 'Não informada'}
                      </td>
                      <td className="py-4 px-5 text-center">
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-brand-light text-brand-primary font-semibold text-xs">
                          <PenTool className="w-3.5 h-3.5" />
                          {stats.sentEssays.length}
                        </span>
                      </td>
                      <td className="py-4 px-5 text-center">
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 text-status-success font-semibold text-xs">
                          <BookOpen className="w-3.5 h-3.5" />
                          {stats.completedBooks.length}
                        </span>
                      </td>
                      <td className="py-4 px-5 text-right">
                        <button
                          type="button"
                          onClick={() => setSelectedStudent(student)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-brand-primary text-brand-primary hover:bg-brand-light text-xs font-semibold transition-colors"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>Ver perfil</span>
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Modal de Perfil Pedagógico do Aluno */}
      {selectedStudent && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60"
          role="dialog"
          aria-modal="true"
          aria-labelledby="student-profile-title"
        >
          <div className="bg-surface-card rounded-2xl max-w-3xl w-full max-h-[90vh] overflow-y-auto shadow-xl border border-slate-200">
            <div className="p-5 sm:p-6 border-b border-slate-200 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-brand-primary text-white font-bold flex items-center justify-center">
                  <GraduationCap className="w-5 h-5" />
                </div>
                <div>
                  <h2 id="student-profile-title" className="font-bold text-lg text-ink-primary">
                    {selectedStudent.name}
                  </h2>
                  <p className="text-xs text-ink-secondary">
                    {selectedStudent.email} • {selectedStudent.classGroup || 'EJA'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedStudent(null)}
                aria-label="Fechar perfil do aluno"
                className="p-2 rounded-lg text-ink-secondary hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {(() => {
              const stats = getStudentStats(selectedStudent.id);
              const studentReviews = reviews.filter((r) => r.userId === selectedStudent.id);

              return (
                <div className="p-6 space-y-6">
                  {/* Resumo Pedagógico */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                      <span className="text-xs text-ink-secondary block">Progresso geral de leitura</span>
                      <span className="text-2xl font-bold text-brand-primary">{stats.avgProgress}%</span>
                    </div>
                    <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                      <span className="text-xs text-ink-secondary block">Livros concluídos</span>
                      <span className="text-2xl font-bold text-status-success">
                        {stats.completedBooks.length}
                      </span>
                    </div>
                    <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                      <span className="text-xs text-ink-secondary block">Redações enviadas</span>
                      <span className="text-2xl font-bold text-brand-secondary">
                        {stats.sentEssays.length}
                      </span>
                    </div>
                  </div>

                  {/* Histórico de Redações */}
                  <div>
                    <h3 className="text-sm font-bold uppercase tracking-wider text-ink-secondary mb-2.5">
                      Histórico de redações enviadas
                    </h3>
                    {stats.sentEssays.length === 0 ? (
                      <p className="text-sm text-ink-secondary">Nenhuma redação enviada ainda.</p>
                    ) : (
                      <div className="space-y-2">
                        {stats.sentEssays.map((e) => (
                          <div
                            key={e.id}
                            className="p-3 rounded-lg border border-slate-200 flex items-center justify-between text-sm"
                          >
                            <div>
                              <p className="font-semibold text-ink-primary">{e.title}</p>
                              <p className="text-xs text-ink-secondary">
                                Enviada em{' '}
                                {e.submittedAt
                                  ? new Date(e.submittedAt).toLocaleDateString('pt-BR')
                                  : '-'}
                              </p>
                            </div>
                            <span
                              className={`text-xs font-semibold px-2.5 py-1 rounded-full ${
                                e.status === 'evaluated'
                                  ? 'bg-emerald-50 text-status-success'
                                  : 'bg-amber-50 text-status-warning'
                              }`}
                            >
                              {e.status === 'evaluated'
                                ? `Avaliada (${e.teacherEvaluation?.grade ?? '-'} pts)`
                                : 'Aguardando avaliação'}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Histórico de Leituras */}
                  <div>
                    <h3 className="text-sm font-bold uppercase tracking-wider text-ink-secondary mb-2.5">
                      Histórico de leituras
                    </h3>
                    {stats.studentBooks.length === 0 ? (
                      <p className="text-sm text-ink-secondary">Nenhum livro adicionado ainda.</p>
                    ) : (
                      <div className="space-y-2">
                        {stats.studentBooks.map((ub) => {
                          const book = books.find((b) => b.id === ub.bookId);
                          if (!book) return null;
                          return (
                            <div
                              key={ub.id}
                              className="p-3 rounded-lg border border-slate-200 flex items-center justify-between text-sm"
                            >
                              <div>
                                <p className="font-semibold text-ink-primary">{book.title}</p>
                                <p className="text-xs text-ink-secondary">{book.author}</p>
                              </div>
                              <span className="text-xs font-bold text-brand-primary">
                                {ub.progress}% concluído
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* Resenhas Registradas */}
                  <div>
                    <h3 className="text-sm font-bold uppercase tracking-wider text-ink-secondary mb-2.5">
                      Resenhas registradas ({studentReviews.length})
                    </h3>
                    {studentReviews.length === 0 ? (
                      <p className="text-sm text-ink-secondary">Nenhuma resenha registrada.</p>
                    ) : (
                      <div className="space-y-2">
                        {studentReviews.map((rev) => {
                          const book = books.find((b) => b.id === rev.bookId);
                          return (
                            <div
                              key={rev.id}
                              className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-sm"
                            >
                              <div className="flex items-center justify-between">
                                <span className="font-semibold text-ink-primary">
                                  {book?.title || 'Obra'}
                                </span>
                                <span className="inline-flex items-center gap-1 text-xs font-bold text-status-warning">
                                  <Star className="w-3.5 h-3.5 fill-status-warning" />
                                  {rev.rating}/5
                                </span>
                              </div>
                              <p className="text-xs text-ink-secondary mt-1">{rev.opinion}</p>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              );
            })()}
          </div>
        </div>
      )}
    </div>
  );
};
