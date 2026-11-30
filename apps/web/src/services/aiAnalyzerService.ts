import type { AIAnalysis } from '../types';

export function analyzeEssayLocally(title: string, content: string): AIAnalysis {
  const cleanTitle = title.trim();
  const cleanText = content.trim();

  const words = cleanText.split(/\s+/).filter(Boolean);
  const wordCount = words.length;
  const sentences = cleanText
    .split(/[.!?]+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 3);
  const paragraphs = cleanText
    .split(/\n+/)
    .map((p) => p.trim())
    .filter((p) => p.length > 15);

  const connectivesRegex =
    /\b(portanto|além disso|contudo|entretanto|todavia|desse modo|dessa forma|por outro lado|assim|nesse contexto|primeiramente|em suma|por fim)\b/gi;
  const connectiveMatches = cleanText.match(connectivesRegex) || [];

  const startsWithCapital = /^[A-ZÁÉÍÓÚÂÊÔÃÕÇ]/.test(cleanText);
  const endsWithPunctuation = /[.!?]$/.test(cleanText);
  const hasLowercaseAfterPeriod = /\.\s+[a-záéíóúâêôãõç]/.test(cleanText);

  const uniqueWords = new Set(words.map((w) => w.toLowerCase().replace(/[^a-záéíóúâêôãõç]/gi, '')));
  const lexicalRatio = wordCount > 0 ? uniqueWords.size / wordCount : 0;

  // Cálculo dos 7 critérios (0 a 100)
  const structure =
    paragraphs.length >= 3 ? 90 : paragraphs.length === 2 ? 74 : 58;

  const cohesion =
    connectiveMatches.length >= 3
      ? 92
      : connectiveMatches.length >= 1
      ? 80
      : 62;

  const argumentation =
    wordCount >= 140 ? 88 : wordCount >= 80 ? 78 : wordCount >= 40 ? 66 : 52;

  const grammar =
    startsWithCapital && endsWithPunctuation && !hasLowercaseAfterPeriod
      ? 88
      : startsWithCapital && endsWithPunctuation
      ? 78
      : 66;

  const orthography = wordCount >= 30 ? 86 : 75;

  const coherence =
    cleanTitle.length >= 4 && paragraphs.length >= 2 && wordCount >= 50
      ? 88
      : cleanTitle.length >= 4 && wordCount >= 30
      ? 76
      : 64;

  const clarity =
    sentences.length >= 3 && lexicalRatio >= 0.45 ? 86 : 74;

  const score = Math.round(
    (orthography + grammar + cohesion + coherence + structure + argumentation + clarity) / 7
  );

  const strengths: string[] = [];
  if (paragraphs.length >= 3) {
    strengths.push('Boa organização estrutural com divisão clara entre introdução, desenvolvimento e conclusão.');
  } else {
    strengths.push('Apresentação direta da ideia principal logo no início do texto.');
  }

  if (connectiveMatches.length >= 2) {
    strengths.push('Uso adequado de conectivos e operadores argumentativos para ligar as ideias.');
  } else {
    strengths.push('Linguagem acessível e objetiva, facilitando a compreensão do leitor.');
  }

  if (wordCount >= 90) {
    strengths.push('Bom desenvolvimento textual, explorando o tema com profundidade.');
  }

  const improvements: string[] = [];
  if (paragraphs.length < 3) {
    improvements.push('Estruture o texto em pelo menos 3 parágrafos (introdução, desenvolvimento e conclusão).');
  }
  if (connectiveMatches.length < 2) {
    improvements.push('Utilize mais conectivos entre os parágrafos (ex: "Além disso", "Nesse contexto", "Portanto").');
  }
  if (hasLowercaseAfterPeriod || !endsWithPunctuation) {
    improvements.push('Revise o uso de letras maiúsculas após ponto final e a pontuação no encerramento dos parágrafos.');
  }
  if (wordCount < 80) {
    improvements.push('Amplie seus argumentos com exemplos do cotidiano para fortalecer seu ponto de vista.');
  }
  if (improvements.length === 0) {
    improvements.push('Experimente incluir um dado ou referência cultural/literária para enriquecer ainda mais sua argumentação.');
  }

  const suggestions = [
    'Releia sua redação com calma antes de enviar ao professor para verificar a fluidez entre as frases.',
    'Confira se o parágrafo final retoma e conclui a reflexão proposta no título.',
  ];

  return {
    score,
    criteria: {
      orthography,
      grammar,
      cohesion,
      coherence,
      structure,
      argumentation,
      clarity,
    },
    strengths,
    improvements,
    suggestions,
    generalNotes:
      'Análise demonstrativa gerada localmente para apoiar sua revisão. Esta ferramenta auxilia no aprimoramento da escrita e não substitui a avaliação pedagógica do professor.',
    analyzedAt: new Date().toISOString(),
  };
}
