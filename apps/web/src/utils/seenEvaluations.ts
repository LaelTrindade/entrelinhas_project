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
