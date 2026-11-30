interface SessionStatusProps {
  error?: string | null;
  onRetry: () => Promise<void>;
}

export function SessionStatus({ error, onRetry }: SessionStatusProps) {
  return (
    <main className="min-h-screen bg-surface-bg flex items-center justify-center p-6">
      <div className="max-w-md w-full bg-surface-card rounded-2xl border border-slate-200 p-6 text-center space-y-4">
        <h1 className="text-xl font-semibold text-brand-primary">{error ? 'Não foi possível verificar sua sessão' : 'Verificando sua sessão…'}</h1>
        {error ? (
          <>
            <p role="alert" className="text-ink-secondary">{error}</p>
            <button type="button" onClick={() => void onRetry()} className="min-h-[48px] px-5 py-3 rounded-lg bg-brand-primary text-white font-semibold">Tentar novamente</button>
          </>
        ) : <p role="status" className="text-ink-secondary">Aguarde um instante.</p>}
      </div>
    </main>
  );
}
