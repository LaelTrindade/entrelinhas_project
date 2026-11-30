import { useEffect, useState, type FormEvent } from 'react';
import { apiRequest, apiErrorMessage } from '../services/apiClient';

interface Turn { id: number; question: string; answer: string }

export function StudyChat() {
  const [turns, setTurns] = useState<Turn[]>([]);
  const [question, setQuestion] = useState('');
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    apiRequest<{ turns: Turn[] }>('/api/chat')
      .then(data => { if (active) { setTurns(data.turns); setLoaded(true); } })
      .catch(err => { if (active) setError(apiErrorMessage(err)); });
    return () => { active = false; };
  }, [attempt]);

  function retryLoad() {
    setError('');
    setAttempt(previous => previous + 1);
  }

  async function send(event: FormEvent) {
    event.preventDefault();
    if (pending || !question.trim()) return;
    setPending(true);
    setError('');
    try {
      const turn = await apiRequest<Turn>('/api/chat', {
        method: 'POST', body: { question }, timeoutMs: 50000,
      });
      setTurns(previous => [...previous, turn]);
      setQuestion('');
    } catch (err) {
      setError(apiErrorMessage(err));
    } finally {
      setPending(false);
    }
  }
  return <section className="mx-auto max-w-3xl space-y-5">
    <h1 className="text-3xl font-bold">Assistente de estudos</h1>
    <p>Converse sobre leitura e escrita. Suas mensagens são enviadas ao Gemini e o histórico fica salvo na sua conta.</p>
    <div aria-live="polite" className="space-y-4">{turns.map(turn =>
      <article key={turn.id} className="rounded-xl border p-4 space-y-2">
        <h2 className="font-semibold">Você</h2><p className="whitespace-pre-wrap break-words">{turn.question}</p>
        <h3 className="font-semibold">Assistente</h3><p className="whitespace-pre-wrap break-words">{turn.answer}</p>
      </article>)}</div>
    {error && <p role="alert">{error}</p>}
    {!loaded && (error ? <button onClick={retryLoad}>Tentar carregar novamente</button> : <p>Carregando conversa…</p>)}
    {loaded && <form onSubmit={send} className="space-y-3">
      <label className="block font-semibold" htmlFor="chat-question">Sua pergunta</label>
      <textarea id="chat-question" className="w-full rounded-lg border p-3" maxLength={2000}
        rows={3} value={question} disabled={pending} required onChange={e => setQuestion(e.target.value)} />
      <button className="rounded-lg bg-stone-800 px-5 py-2 text-white disabled:opacity-60" disabled={pending || !question.trim()}>
        {pending ? 'Aguardando resposta…' : 'Enviar pergunta'}
      </button>
    </form>}
  </section>;
}

