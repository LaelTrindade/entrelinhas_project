export interface ChatMessage {
  role: 'user' | 'model';
  text: string;
}

export async function sendMessageToGemini(
  history: ChatMessage[],
  userMessage: string
): Promise<string> {
  const response = await fetch('/api/chat/', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      history,
      message: userMessage,
    }),
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(
      data.error || 'Não foi possível ligar ao Tutor IA neste momento.'
    );
  }

  return data.reply;
}