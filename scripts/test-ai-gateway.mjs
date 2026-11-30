import assert from 'node:assert/strict';
import { test } from 'node:test';
import { handleRequest } from '../supabase/functions/entrelinhas-chat/index.ts';

const token = 'credencial-ficticia-do-gateway-de-testes';
const contents = [{ role: 'user', parts: [{ text: 'Para que serve um parágrafo?' }] }];
const request = (body = { contents }, bearer = token) => new Request('http://localhost/entrelinhas-chat', {
  method: 'POST', headers: { Authorization: `Bearer ${bearer}` }, body: JSON.stringify(body),
});
const options = {
  apiKey: 'chave-ficticia-do-google', backendToken: token,
  fetcher: async () => Response.json({ candidates: [{ finishReason: 'STOP', content: { parts: [{ text: 'Resposta válida.' }] } }] }),
};

test('recusa visitantes e token incorreto antes de chamar Gemini', async () => {
  let calls = 0;
  for (const bearer of ['', 'incorreto', 'x'.repeat(300)]) {
    const result = await handleRequest(request({ contents }, bearer), { ...options, fetcher: async () => { calls++; } });
    assert.equal(result.status, 403);
  }
  assert.equal(calls, 0);
});

test('configuração ausente falha sem inventar resposta', async () => {
  for (const field of ['apiKey', 'backendToken']) {
    const result = await handleRequest(request(), { ...options, [field]: undefined });
    assert.equal(result.status, 503);
  }
});

test('encaminha esquema e instruções, usa chave só no header do Google', async () => {
  const schema = { type: 'object', properties: { score: { type: 'integer' } } };
  const result = await handleRequest(request({ contents,
    systemInstruction: { parts: [{ text: 'Analise o texto.' }] },
    generationConfig: { maxOutputTokens: 4096, responseMimeType: 'application/json', responseJsonSchema: schema },
  }), { ...options, fetcher: async (url, config) => {
    assert.ok(String(url).includes('gemini-3.5-flash-lite'));
    assert.ok(!String(url).includes(options.apiKey));
    assert.equal(config.headers['x-goog-api-key'], options.apiKey);
    const body = JSON.parse(config.body);
    assert.deepEqual(body.generationConfig.responseJsonSchema, schema);
    assert.equal(body.systemInstruction.parts[0].text, 'Analise o texto.');
    assert.ok(!config.body.includes(token));
    return options.fetcher();
  } });
  assert.equal(result.status, 200);
  assert.equal((await result.json()).answer, 'Resposta válida.');
  assert.equal(result.headers.get('Cache-Control'), 'no-store');
});

test('limita conversa, tamanho e orçamento da geração', async () => {
  for (const body of [null, {}, { contents: [] }, { contents: Array(14).fill(contents[0]) },
    { contents: [{ role: 'user', parts: [{ text: 'x'.repeat(65001) }] }] },
    { contents, generationConfig: { maxOutputTokens: 100000 } },
    { contents, generationConfig: { responseMimeType: 'application/json' } }]) {
    assert.equal((await handleRequest(request(body), options)).status, 400);
  }
  assert.equal((await handleRequest(request({ padding: 'x'.repeat(220001) }), options)).status, 413);
});

test('quota e falha do Google não vazam detalhes nem disparam repetição', async () => {
  for (const upstream of [401, 403, 429, 500]) {
    let calls = 0;
    const result = await handleRequest(request(), { ...options, fetcher: async () => {
      calls++;
      return Response.json({ private: options.apiKey }, { status: upstream });
    } });
    assert.equal(result.status, upstream === 429 ? 429 : 503);
    assert.equal(calls, 1);
    assert.ok(!(await result.text()).includes(options.apiKey));
  }
});

test('timeout e JSON inválido retornam erros controlados', async () => {
  const timeout = await handleRequest(request(), { ...options, fetcher: async () => { throw new DOMException('privado', 'TimeoutError'); } });
  assert.equal(timeout.status, 504);
  const invalid = await handleRequest(request(), { ...options, fetcher: async () => new Response('<html>erro</html>') });
  assert.equal(invalid.status, 502);
});
