import { startGeminiStub } from './gemini-stub.mjs';
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { setTimeout as delay } from 'node:timers/promises';

const root = fileURLToPath(new URL('../', import.meta.url));
const directory = mkdtempSync(join(tmpdir(), 'entrelinhas-restart-'));
const base = 'http://127.0.0.1:8002';
const gemini = await startGeminiStub();
const env = {
  GEMINI_TEST_BASE_URL: gemini.baseUrl,
  ...process.env,
  DATABASE_URL: '',
  DJANGO_SETTINGS_MODULE: 'config.testing',
  DJANGO_DEBUG: 'true',
  DJANGO_SECRET_KEY: 'django-insecure-entrelinhas-chave-exclusiva-dos-testes',
  DJANGO_DB_PATH: join(directory, 'database.sqlite3'),
  DJANGO_ALLOWED_HOSTS: '127.0.0.1',
};
const args = ['run', '--frozen', '--package', 'entrelinhas-api', 'python', 'apps/api/manage.py'];
let server;
let logs = '';

async function start() {
  server = spawn('uv', [...args, 'runserver', '127.0.0.1:8002', '--noreload'], { cwd: root, env, stdio: ['ignore', 'pipe', 'pipe'] });
  server.stdout.on('data', chunk => { logs += chunk; });
  server.stderr.on('data', chunk => { logs += chunk; });
  server.on('error', error => { logs += error.message; });
  for (let attempt = 0; attempt < 100; attempt++) {
    if (server.exitCode !== null) throw new Error(logs);
    try { if ((await fetch(`${base}/api/health`)).ok) return; } catch { /* Waiting for server. */ }
    await delay(100);
  }
  throw new Error(`A API não iniciou. ${logs}`);
}
async function stop() {
  if (!server || server.exitCode !== null) return;
  const closed = new Promise(resolve => server.once('exit', resolve));
  server.kill('SIGTERM');
  await closed;
}
const cookies = new Map();
async function request(path, options = {}) {
  const response = await fetch(`${base}${path}`, { ...options, headers: {
    Cookie: [...cookies].map(([name, value]) => `${name}=${value}`).join('; '), ...options.headers,
  } });
  for (const header of response.headers.getSetCookie()) {
    const pair = header.split(';')[0];
    const index = pair.indexOf('=');
    cookies.set(pair.slice(0, index), pair.slice(index + 1));
  }
  return response;
}
async function mutation(path, body, method = 'POST') {
  const csrf = await (await request('/api/auth/csrf')).json();
  return request(path, { method, headers: { 'Content-Type': 'application/json', 'X-CSRFToken': csrf.csrfToken, Origin: base }, body: JSON.stringify(body) });
}
async function saved(response, key) {
  assert.ok(response.ok, await response.clone().text());
  return (await response.json())[key];
}
try {
  const migrated = spawnSync('uv', [...args, 'migrate', '--noinput'], { cwd: root, env, encoding: 'utf8' });
  assert.equal(migrated.status, 0, migrated.stderr);
  const seeded = spawnSync('uv', [...args, 'seed_demo'], { cwd: root, env, encoding: 'utf8' });
  assert.equal(seeded.status, 0, seeded.stderr);
  await start();
  const registration = await mutation('/api/auth/register', { name: 'Pessoa Persistente', email: 'persistencia@example.com', password: 'LeituraSegura#2026', role: 'student', classCode: 'EJA-DEMO' });
  assert.equal(registration.status, 201, await registration.clone().text());
  const registered = await registration.json();
  const sessionId = cookies.get('sessionid');
  assert.ok(sessionId);
  const reading = await saved(await mutation('/api/library', { bookId: 'book-1', startImmediately: true }), 'userBook');
  await saved(await mutation(`/api/library/${reading.id}`, { progress: 100 }, 'PATCH'), 'userBook');
  const review = await saved(await mutation('/api/reviews/book-1', {
    rating: 5, opinion: 'Leitura registrada no banco.', favoritePart: 'A conclusão da narrativa.', wouldRecommend: true,
  }, 'PUT'), 'review');
  const essay = await saved(await mutation('/api/essays', {
    title: 'Escrita persistente', assignedTeacherId: 'teacher-1',
    content: 'A leitura transforma nossa vida porque oferece novos conhecimentos e permite que cada pessoa participe da sociedade. Além disso, a escrita ajuda a organizar ideias e compartilhar histórias. Portanto, nossa turma aprende e cresce ao ler e conversar todos os dias.',
  }), 'essay');
  await saved(await mutation(`/api/essays/${essay.id}/analyze`, {}), 'essay');
  await saved(await mutation(`/api/essays/${essay.id}/submit`, {}), 'essay');
  const post = await saved(await mutation('/api/talk-back', {
    classId: registered.user.classes[0].id, subject: 'Dúvida persistente', content: 'Como posso melhorar minha conclusão?',
  }), 'post');
  const studentCookies = new Map(cookies);
  cookies.clear();
  assert.equal((await mutation('/api/auth/login', {
    email: 'professor@entrelinhas.com', password: 'EntrelinhasDemo2026!', rememberMe: true,
  })).status, 200);
  await saved(await mutation(`/api/essays/${essay.id}/evaluation`, {
    grade: 89, generalComments: 'Boa organização das ideias.', strengths: ['Clareza'], improvements: [], recommendations: 'Continue escrevendo.',
  }), 'essay');
  await saved(await mutation(`/api/talk-back/${post.id}/replies`, { content: 'Retome sua ideia principal na conclusão.' }), 'post');
  cookies.clear();
  for (const [name, value] of studentCookies) cookies.set(name, value);
  await stop();
  await start();
  const restored = await request('/api/auth/me');
  assert.equal(restored.status, 200);
  assert.equal((await restored.json()).user.id, registered.user.id);
  const persistedEssays = (await (await request('/api/essays')).json()).essays;
  assert.equal(persistedEssays[0].id, essay.id);
  assert.equal(persistedEssays[0].teacherEvaluation.grade, 89);
  assert.ok(persistedEssays[0].aiAnalysis);
  assert.equal((await (await request('/api/library')).json()).userBooks[0].progress, 100);
  assert.equal((await (await request('/api/reviews')).json()).reviews[0].id, review.id);
  const persistedPost = (await (await request('/api/talk-back')).json()).posts.find(item => item.id === post.id);
  assert.equal(persistedPost.replies[0].content, 'Retome sua ideia principal na conclusão.');
  const notices = (await (await request('/api/notifications')).json()).notifications;
  assert.ok(notices.some(item => item.linkTo === `/aluno/redacoes/${essay.id}`));
  cookies.clear();
  const login = await mutation('/api/auth/login', { email: 'persistencia@example.com', password: 'LeituraSegura#2026', rememberMe: true });
  assert.equal(login.status, 200);
  assert.equal((await login.json()).user.id, registered.user.id);
  process.stdout.write('Contas, sessões, leituras, resenhas, redações, análises, avaliações, mensagens e notificações preservadas após reiniciar a API.\n');
} finally {
  await stop();
  await gemini.close();
  rmSync(directory, { recursive: true, force: true });
}
