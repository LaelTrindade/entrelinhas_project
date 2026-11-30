import { useState, useRef, useEffect, type FormEvent } from 'react';
import { MessageCircle, X, Send, Sparkles, Loader2, RotateCcw } from 'lucide-react';
import { sendMessageToGemini, type ChatMessage } from '../services/geminiChatService';

const INITIAL_MESSAGE: ChatMessage = {
  role: 'model',
  text: 'Olá! Sou o Tutor IA do Entrelinhas. Posso tirar dúvidas sobre livros, interpretação de texto ou ajudar a estruturar sua redação. Como posso ajudar hoje?',
};

const QUICK_SUGGESTIONS = [
  'Como começar uma redação?',
  'Dicas para interpretar um livro',
  'Exemplos de conectivos',
];

export function ChatBotWidget() {
  const [isOpen, setIsOpen] = useState(false);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([INITIAL_MESSAGE]);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isOpen]);

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape' && isOpen) {
        setIsOpen(false);
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen]);

  async function handleSend(textToSend?: string) {
    const trimmed = (textToSend ?? input).trim();
    if (!trimmed || isLoading) return;

    const updatedHistory: ChatMessage[] = [
      ...messages,
      { role: 'user', text: trimmed },
    ];

    setMessages(updatedHistory);
    setInput('');
    setIsLoading(true);

    try {
      const apiHistory = updatedHistory.slice(1, -1);
      const reply = await sendMessageToGemini(apiHistory, trimmed);
      setMessages((prev) => [...prev, { role: 'model', text: reply }]);
    } catch (error) {
      const errorMessage =
        error instanceof Error
          ? error.message
          : 'Erro ao processar sua pergunta.';
      setMessages((prev) => [
        ...prev,
        { role: 'model', text: `⚠️ ${errorMessage}` },
      ]);
    } finally {
      setIsLoading(false);
    }
  }

  function handleReset() {
    setMessages([INITIAL_MESSAGE]);
    setInput('');
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    void handleSend();
  }

  return (
    <div className="fixed bottom-20 right-4 sm:right-6 z-40 flex flex-col items-end">
      {isOpen && (
        <div
          role="dialog"
          aria-label="Tutor Virtual IA"
          className="mb-3 w-[calc(100vw-2rem)] sm:w-96 rounded-2xl border border-slate-200 bg-white shadow-2xl overflow-hidden flex flex-col"
        >
          <div className="bg-[#174A68] text-white px-4 py-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-sky-200 shrink-0" />
              <div>
                <h2 className="text-sm font-semibold leading-tight">
                  Tutor IA • Entrelinhas
                </h2>
                <p className="text-xs text-sky-100">
                  Apoio em leitura e redação
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1">
              {messages.length > 1 && (
                <button
                  type="button"
                  onClick={handleReset}
                  title="Limpar conversa"
                  aria-label="Limpar conversa"
                  className="p-1.5 rounded-lg hover:bg-[#286C8B] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
              )}
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                aria-label="Fechar chat"
                className="p-1.5 rounded-lg hover:bg-[#286C8B] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          <div className="h-80 overflow-y-auto p-4 space-y-3 bg-[#F7F9FC]">
            {messages.map((msg, index) => (
              <div
                key={index}
                className={`flex ${
                  msg.role === 'user' ? 'justify-end' : 'justify-start'
                }`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed whitespace-pre-line ${
                    msg.role === 'user'
                      ? 'bg-[#174A68] text-white rounded-br-sm'
                      : 'bg-white text-[#263746] border border-slate-200 rounded-bl-sm shadow-sm'
                  }`}
                >
                  {msg.text}
                </div>
              </div>
            ))}

            {isLoading && (
              <div className="flex justify-start">
                <div className="bg-white text-[#263746] border border-slate-200 rounded-2xl rounded-bl-sm px-3.5 py-2.5 text-sm flex items-center gap-2 shadow-sm">
                  <Loader2 className="w-4 h-4 animate-spin text-[#174A68]" />
                  <span>Analisando sua dúvida...</span>
                </div>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {messages.length === 1 && !isLoading && (
            <div className="px-3 py-2 bg-[#F7F9FC] border-t border-slate-100 flex flex-wrap gap-1.5">
              {QUICK_SUGGESTIONS.map((suggestion) => (
                <button
                  key={suggestion}
                  type="button"
                  onClick={() => void handleSend(suggestion)}
                  className="text-xs bg-white hover:bg-sky-50 text-[#174A68] border border-sky-200 rounded-full px-2.5 py-1 transition-colors"
                >
                  {suggestion}
                </button>
              ))}
            </div>
          )}

          <form
            onSubmit={onSubmit}
            className="p-2.5 bg-white border-t border-slate-200 flex items-center gap-2"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Pergunte sobre livros ou redação..."
              disabled={isLoading}
              className="flex-1 min-h-[40px] rounded-xl border border-slate-300 px-3 text-sm text-[#263746] placeholder:text-slate-400 focus:outline-none focus:border-[#174A68]"
            />
            <button
              type="submit"
              disabled={isLoading || !input.trim()}
              aria-label="Enviar pergunta"
              className="min-h-[40px] min-w-[40px] rounded-xl bg-[#174A68] hover:bg-[#286C8B] disabled:opacity-50 text-white flex items-center justify-center transition-colors"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      )}

      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-label={isOpen ? 'Fechar Tutor IA' : 'Abrir Tutor IA'}
        className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#286C8B] hover:bg-[#174A68] text-white font-medium text-sm shadow-lg flex items-center gap-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#174A68]"
      >
        <MessageCircle className="w-5 h-5" />
        <span>Tutor IA</span>
      </button>
    </div>
  );
}