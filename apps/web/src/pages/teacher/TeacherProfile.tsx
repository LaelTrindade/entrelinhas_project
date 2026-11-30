import React, { useState } from 'react';
import {
  Mail,
  BookOpen,
  Edit3,
  Save,
  LogOut,
  CheckCircle2,
} from 'lucide-react';
import { useAuth } from '../../contexts/authState';

export const TeacherProfile: React.FC = () => {
  const { currentUser, updateCurrentUser, logout, isLoggingOut } = useAuth();

  const [isEditing, setIsEditing] = useState(false);
  const [name, setName] = useState(currentUser?.name || '');
  const [email, setEmail] = useState(currentUser?.email || '');
  const [subjectArea, setSubjectArea] = useState(currentUser?.subjectArea || '');
  const [savedNotice, setSavedNotice] = useState(false);

  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState('');

  if (!currentUser) return null;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSaving) return;
    if (!name.trim() || !email.trim()) {
      setError('Preencha seu nome e e-mail.');
      return;
    }
    setError('');
    setIsSaving(true);

    const result = await updateCurrentUser({
      name: name.trim(),
      email: email.trim(),
      subjectArea: subjectArea.trim(),
    });
    setIsSaving(false);
    if (!result.ok) {
      setError(result.error || 'Não foi possível salvar as informações.');
      return;
    }
    setIsEditing(false);
    setSavedNotice(true);
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-brand-primary">Perfil do Professor</h1>
        <p className="text-ink-secondary mt-1">
          Visualize ou atualize suas informações profissionais na plataforma.
        </p>
      </div>

      {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-status-danger">{error}</p>}

      {savedNotice && (
        <div
          role="status"
          className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-status-success text-sm font-medium flex items-center gap-2"
        >
          <CheckCircle2 className="w-5 h-5" />
          <span>Informações atualizadas com sucesso!</span>
        </div>
      )}

      <div className="bg-surface-card border border-slate-200 rounded-2xl p-6 sm:p-8 shadow-sm">
        <div className="flex flex-col sm:flex-row items-center gap-5 pb-6 border-b border-slate-200">
          <div className="w-20 h-20 rounded-full bg-brand-primary text-white text-3xl font-bold flex items-center justify-center shrink-0">
            {currentUser.name.charAt(0).toUpperCase()}
          </div>
          <div className="text-center sm:text-left">
            <h2 className="text-xl font-bold text-ink-primary">{currentUser.name}</h2>
            <p className="text-sm text-brand-secondary font-medium">
              {currentUser.subjectArea || 'Docente EJA'}
            </p>
          </div>
        </div>

        {isEditing ? (
          <form onSubmit={handleSave} className="mt-6 space-y-4">
            <div>
              <label htmlFor="prof-name" className="block text-sm font-semibold mb-1">
                Nome completo
              </label>
              <input
                id="prof-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-4 py-2.5 rounded-lg border border-slate-300"
              />
            </div>

            <div>
              <label htmlFor="prof-email" className="block text-sm font-semibold mb-1">
                E-mail
              </label>
              <input
                id="prof-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-4 py-2.5 rounded-lg border border-slate-300"
              />
            </div>

            <div>
              <label htmlFor="prof-area" className="block text-sm font-semibold mb-1">
                Área de atuação
              </label>
              <input
                id="prof-area"
                type="text"
                value={subjectArea}
                onChange={(e) => setSubjectArea(e.target.value)}
                className="w-full px-4 py-2.5 rounded-lg border border-slate-300"
              />
            </div>

            <div className="pt-2 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setIsEditing(false)}
                className="px-5 py-2.5 rounded-lg border border-slate-300 text-sm font-semibold"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={isSaving}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-brand-primary text-white text-sm font-semibold"
              >
                <Save className="w-4 h-4" />
                <span>{isSaving ? 'Salvando…' : 'Salvar alterações'}</span>
              </button>
            </div>
          </form>
        ) : (
          <div className="mt-6 space-y-4">
            <div className="flex items-center gap-3 text-sm">
              <Mail className="w-5 h-5 text-brand-secondary shrink-0" />
              <div>
                <span className="block text-xs text-ink-secondary">E-mail institucional</span>
                <span className="font-medium text-ink-primary">{currentUser.email}</span>
              </div>
            </div>

            <div className="flex items-center gap-3 text-sm">
              <BookOpen className="w-5 h-5 text-brand-secondary shrink-0" />
              <div>
                <span className="block text-xs text-ink-secondary">Área de atuação</span>
                <span className="font-medium text-ink-primary">
                  {currentUser.subjectArea || 'Não informada'}
                </span>
              </div>
            </div>

            <div className="pt-6 border-t border-slate-200 flex flex-wrap justify-between gap-3">
              <button
                type="button"
                onClick={() => {
                  setSavedNotice(false);
                  setError('');
                  setName(currentUser.name);
                  setEmail(currentUser.email);
                  setSubjectArea(currentUser.subjectArea || '');
                  setIsEditing(true);
                }}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl border border-brand-primary text-brand-primary hover:bg-brand-light font-semibold text-sm"
              >
                <Edit3 className="w-4 h-4" />
                <span>Editar informações</span>
              </button>

              <button
                type="button"
                onClick={() => void logout()}
                disabled={isLoggingOut}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-red-50 hover:bg-red-100 text-status-danger font-semibold text-sm"
              >
                <LogOut className="w-4 h-4" />
                <span>{isLoggingOut ? 'Saindo…' : 'Sair da plataforma'}</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
