import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { handleRequest } from '../supabase/functions/entrelinhas-chat/index.ts';

const analysis = JSON.parse(readFileSync(new URL('./fixtures/gemini-analysis.json', import.meta.url), 'utf8'));

// Exercita a função real, simulando somente a resposta HTTP do Google nos testes.
export async function startGeminiStub() {
  const server = createServer(async (request, response) => {
    if (request.url !== '/entrelinhas-chat') {
      response.writeHead(501).end();
      return;
    }
    let body = '';
    for await (const chunk of request) body += chunk;
    const result = await handleRequest(new Request('http://localhost/entrelinhas-chat', {
      method: request.method, headers: request.headers,
      ...(body ? { body } : {}),
    }), {
      apiKey: 'chave-ficticia-do-google',
      backendToken: 'credencial-ficticia-do-gateway-de-testes',
      fetcher: async (url, options) => {
        if (!String(url).endsWith('/models/gemini-3.5-flash-lite:generateContent')
          || options.headers['x-goog-api-key'] !== 'chave-ficticia-do-google') {
          return Response.json({ error: 'Contrato Gemini inválido.' }, { status: 400 });
        }
        const payload = JSON.parse(options.body);
        const text = payload.generationConfig?.responseMimeType === 'application/json'
          ? JSON.stringify(analysis)
          : 'Um parágrafo organiza frases que desenvolvem uma mesma ideia. Esta é uma resposta de teste.';
        return Response.json({ candidates: [{ finishReason: 'STOP', content: { parts: [{ text }] } }] });
      },
    });
    response.writeHead(result.status, Object.fromEntries(result.headers));
    response.end(await result.text());
  });
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  return {
    baseUrl: `http://127.0.0.1:${server.address().port}`,
    close: () => new Promise(resolve => server.close(resolve)),
  };
}
