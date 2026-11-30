import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { Accessibility, Minus, Plus, Volume2, Square, X, RotateCcw } from 'lucide-react';

const PREFERENCES_KEY = 'entrelinhas_accessibility_v1';
const DEFAULT_PREFERENCES = { fontScale: 100, highContrast: false };

function loadPreferences() {
  try {
    const stored = JSON.parse(localStorage.getItem(PREFERENCES_KEY) || 'null');
    return {
      fontScale: [100, 110, 120, 130, 140, 150].includes(stored?.fontScale) ? stored.fontScale : 100,
      highContrast: stored?.highContrast === true,
    };
  } catch {
    return DEFAULT_PREFERENCES;
  }
}

// Read only visible page content. Form inputs (including passwords) are never read.
function getReadingText() {
  const root = document.querySelector('main') || document.getElementById('page-content');
  if (!root) return '';
  const parts: string[] = [];
  const visit = (node: Node) => {
    if (node.nodeType === Node.TEXT_NODE) {
      if (node.textContent?.trim()) parts.push(node.textContent.trim());
      return;
    }
    if (!(node instanceof HTMLElement)) return;
    if (node.matches('script, style, input, select, button, nav, [hidden], [aria-hidden="true"], [data-no-read]')) return;
    const style = getComputedStyle(node);
    if (style.display === 'none' || style.visibility === 'hidden') return;
    if (node instanceof HTMLTextAreaElement) {
      if (node.value.trim()) parts.push(node.value.trim());
      return;
    }
    node.childNodes.forEach(visit);
  };
  visit(root);
  return parts.join('\n');
}

function AccessibilityPanel() {
  const [preferences, setPreferences] = useState(loadPreferences);
  const [open, setOpen] = useState(false);
  const [reading, setReading] = useState(false);
  const [notice, setNotice] = useState('');
  const buttonRef = useRef<HTMLButtonElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const speechId = useRef(0);
  const utteranceRef = useRef<SpeechSynthesisUtterance | null>(null);
  const speechSupported = typeof window.speechSynthesis !== 'undefined' && typeof window.SpeechSynthesisUtterance !== 'undefined';

  useEffect(() => {
    document.documentElement.style.fontSize = `${preferences.fontScale}%`;
    document.documentElement.dataset.highContrast = String(preferences.highContrast);
    try {
      localStorage.setItem(PREFERENCES_KEY, JSON.stringify(preferences));
    } catch {
      // Preferences still work for this visit when browser storage is unavailable.
    }
  }, [preferences]);

  useEffect(() => () => {
    speechId.current += 1;
    if (speechSupported) window.speechSynthesis.cancel();
    utteranceRef.current = null;
  }, [speechSupported]);

  useEffect(() => {
    if (open) closeButtonRef.current?.focus();
  }, [open]);

  const stopReading = () => {
    speechId.current += 1;
    if (speechSupported) window.speechSynthesis.cancel();
    utteranceRef.current = null;
    setReading(false);
  };

  const closePanel = () => {
    stopReading();
    setOpen(false);
    setNotice('');
    buttonRef.current?.focus();
  };

  const startReading = () => {
    stopReading();
    if (!speechSupported) return;
    const text = getReadingText();
    if (!text) {
      setNotice('Não há texto disponível para leitura nesta página.');
      return;
    }
    // Short utterances prevent browsers from cutting off long essays.
    const chunks = text.match(/.{1,220}(?:\s|$)|\S{1,220}/g) || [text];
    const currentSpeechId = speechId.current;
    let index = 0;
    setNotice('Lendo o conteúdo da página.');
    setReading(true);
    const speakNext = () => {
      if (currentSpeechId !== speechId.current) return;
      if (index >= chunks.length) {
        setReading(false);
        setNotice('Leitura concluída.');
        utteranceRef.current = null;
        return;
      }
      const utterance = new SpeechSynthesisUtterance(chunks[index++]);
      utterance.lang = 'pt-BR';
      utterance.rate = 0.9;
      const voice = window.speechSynthesis.getVoices().find((item) => item.lang.toLowerCase() === 'pt-br');
      if (voice) utterance.voice = voice;
      utterance.onend = speakNext;
      utterance.onerror = () => {
        if (currentSpeechId !== speechId.current) return;
        setReading(false);
        setNotice('Não foi possível reproduzir a leitura. Tente novamente ou use outro navegador.');
        utteranceRef.current = null;
      };
      utteranceRef.current = utterance;
      try {
        window.speechSynthesis.speak(utterance);
      } catch {
        setReading(false);
        setNotice('A leitura em voz alta está indisponível neste navegador.');
        utteranceRef.current = null;
      }
    };
    speakNext();
  };

  return (
    <div className="accessibility-tools" data-no-read onKeyDown={(event) => {
      if (event.key === 'Escape' && open) {
        event.preventDefault();
        closePanel();
      }
    }}>
      {open && (
        <section id="accessibility-panel" aria-labelledby="accessibility-title" className="accessibility-panel">
          <div className="flex items-center justify-between gap-3">
            <h2 id="accessibility-title" className="font-semibold text-lg">Acessibilidade</h2>
            <button ref={closeButtonRef} type="button" aria-label="Fechar acessibilidade" onClick={closePanel} className="accessibility-icon-button"><X aria-hidden="true" size={20} /></button>
          </div>
          <p className="text-sm mt-2">Ajuste a página para ler com mais conforto.</p>
          <div className="mt-4">
            <p id="font-size-label" className="font-medium mb-2">Tamanho do texto</p>
            <div className="flex items-center gap-2" role="group" aria-labelledby="font-size-label">
              <button type="button" className="accessibility-icon-button" aria-label="Diminuir tamanho do texto" disabled={preferences.fontScale === 100} onClick={() => setPreferences((prev) => ({ ...prev, fontScale: Math.max(100, prev.fontScale - 10) }))}><Minus aria-hidden="true" size={20} /></button>
              <output className="flex-1 text-center" aria-live="polite">{preferences.fontScale}%</output>
              <button type="button" className="accessibility-icon-button" aria-label="Aumentar tamanho do texto" disabled={preferences.fontScale === 150} onClick={() => setPreferences((prev) => ({ ...prev, fontScale: Math.min(150, prev.fontScale + 10) }))}><Plus aria-hidden="true" size={20} /></button>
            </div>
          </div>
          <button type="button" className="accessibility-action mt-3" aria-pressed={preferences.highContrast} onClick={() => setPreferences((prev) => ({ ...prev, highContrast: !prev.highContrast }))}>
            Alto contraste: {preferences.highContrast ? 'ativado' : 'desativado'}
          </button>
          <button type="button" className="accessibility-action mt-3" disabled={!speechSupported} onClick={reading ? () => { stopReading(); setNotice('Leitura interrompida.'); } : startReading}>
            {reading ? <Square aria-hidden="true" size={18} /> : <Volume2 aria-hidden="true" size={18} />}
            {reading ? 'Parar leitura' : 'Ler página em voz alta'}
          </button>
          {!speechSupported && <p className="text-sm mt-2">Este navegador não oferece leitura em voz alta.</p>}
          <p role="status" className="text-sm mt-2">{notice}</p>
          <button type="button" className="accessibility-action mt-3" onClick={() => { stopReading(); setPreferences(DEFAULT_PREFERENCES); setNotice('Preferências restauradas.'); }}>
            <RotateCcw aria-hidden="true" size={18} /> Restaurar padrão
          </button>
        </section>
      )}
      <button ref={buttonRef} type="button" className="accessibility-toggle" aria-expanded={open} aria-controls="accessibility-panel" onClick={() => open ? closePanel() : setOpen(true)}>
        <Accessibility aria-hidden="true" size={22} /> Acessibilidade
      </button>
    </div>
  );
}

export function AccessibilityTools() {
  const location = useLocation();
  // Remount on navigation so speech is canceled and the panel starts closed.
  return <AccessibilityPanel key={location.key} />;
}
