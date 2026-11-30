type GatewayOptions = {
  apiKey?: string;
  backendToken?: string;
  model?: string;
  fetcher?: typeof fetch;
};

type Content = { role: 'user' | 'model'; parts: { text: string }[] };
const defaultInstruction = 'Você é o assistente de estudos do Entrelinhas para jovens e adultos da EJA. Responda em português claro e respeitoso sobre leitura e escrita.';
const respond = (status: number, body: object) => Response.json(body, {
  status, headers: { 'Cache-Control': 'no-store' },
});

async function tokenMatches(actual: string, expected: string) {
  const digest = (value: string) => crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  const [left, right] = await Promise.all([digest(actual), digest(expected)]);
  const a = new Uint8Array(left);
  const b = new Uint8Array(right);
  let difference = 0;
  for (let index = 0; index < a.length; index++) difference |= a[index] ^ b[index];
  return difference === 0;
}

function validContents(value: unknown): value is Content[] {
  if (!Array.isArray(value) || value.length < 1 || value.length > 13) return false;
  let characters = 0;
  for (const turn of value) {
    if (!turn || !['user', 'model'].includes(turn.role) || !Array.isArray(turn.parts)
      || turn.parts.length !== 1 || typeof turn.parts[0]?.text !== 'string') return false;
    const text = turn.parts[0].text;
    if (!text.trim() || text.length > 65000) return false;
    characters += text.length;
  }
  return characters <= 100000 && value.at(-1)?.role === 'user';
}

// A sessão, o perfil de aluno e o CSRF são verificados no Django antes desta chamada.
export async function handleRequest(req: Request, options: GatewayOptions): Promise<Response> {
  if (req.method !== 'POST') return respond(405, { error: 'Método inválido.' });
  const expected = options.backendToken;
  if (!expected || expected.length < 32) return respond(503, { error: 'Gateway não configurado.' });
  const bearer = req.headers.get('Authorization') || '';
  if (!bearer.startsWith('Bearer ') || bearer.length > 256
    || !await tokenMatches(bearer.slice(7), expected)) return respond(403, { error: 'Acesso negado.' });
  if (!options.apiKey) return respond(503, { error: 'Gemini não configurado.' });

  let payload;
  try {
    const raw = await req.text();
    if (new TextEncoder().encode(raw).length > 220000) return respond(413, { error: 'Texto muito grande.' });
    payload = JSON.parse(raw);
  } catch {
    return respond(400, { error: 'JSON inválido.' });
  }
  if (!payload || !validContents(payload.contents)) return respond(400, { error: 'Conversa inválida.' });
  const instruction = payload.systemInstruction?.parts?.[0]?.text ?? defaultInstruction;
  if (typeof instruction !== 'string' || instruction.length > 8000) return respond(400, { error: 'Instrução inválida.' });
  const config = payload.generationConfig ?? {};
  const maxTokens = config.maxOutputTokens ?? 2048;
  if (!Number.isInteger(maxTokens) || maxTokens < 128 || maxTokens > 4096) return respond(400, { error: 'Limite inválido.' });
  const generationConfig: Record<string, unknown> = { maxOutputTokens: maxTokens };
  if (config.responseMimeType === 'application/json') {
    if (!config.responseJsonSchema || config.responseJsonSchema.type !== 'object'
      || JSON.stringify(config.responseJsonSchema).length > 20000) return respond(400, { error: 'Esquema inválido.' });
    generationConfig.responseMimeType = 'application/json';
    generationConfig.responseJsonSchema = config.responseJsonSchema;
  }
  const model = options.model || 'gemini-3.5-flash-lite';
  try {
    const upstream = await (options.fetcher ?? fetch)(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
      {
        method: 'POST', signal: AbortSignal.timeout(30000),
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': options.apiKey },
        body: JSON.stringify({
          contents: payload.contents,
          systemInstruction: { parts: [{ text: instruction }] },
          generationConfig,
        }),
      },
    );
    if (!upstream.ok) {
      // Nunca devolve mensagens do provedor, credenciais ou respostas fictícias.
      console.warn('Gemini HTTP', upstream.status);
      return respond(upstream.status === 429 ? 429 : 503, { error: 'Gemini indisponível.' });
    }
    const raw = await upstream.text();
    if (raw.length > 1000000) return respond(502, { error: 'Resposta inválida.' });
    const data = JSON.parse(raw);
    if (!data || typeof data !== 'object' || Array.isArray(data)) return respond(502, { error: 'Resposta inválida.' });
    // Mantém compatibilidade com o contrato antigo do chat durante a atualização dos clientes.
    const answer = data.candidates?.[0]?.content?.parts
      ?.filter((part: { thought?: boolean; text?: string }) => !part.thought && typeof part.text === 'string')
      .map((part: { text: string }) => part.text).join('').trim();
    return respond(200, { ...data, model, ...(answer ? { answer } : {}) });
  } catch (error) {
    const timeout = error instanceof Error && ['TimeoutError', 'AbortError'].includes(error.name);
    return respond(timeout ? 504 : 502, { error: 'Não foi possível obter a resposta.' });
  }
}

if (typeof Deno !== 'undefined') {
  Deno.serve((req: Request) => handleRequest(req, {
    apiKey: Deno.env.get('GEMINI_API_KEY'),
    backendToken: Deno.env.get('CHAT_BACKEND_TOKEN'),
    model: Deno.env.get('GEMINI_MODEL'),
  }));
}
