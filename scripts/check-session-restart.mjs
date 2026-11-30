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
const env = {
  ...process.env,
  DATABASE_URL: '',
  DJANGO_SETTINGS_MODULE: 'config.settings',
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
async function mutation(path, body) {
  const csrf = await (await request('/api/auth/csrf')).json();
  return request(path, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-CSRFToken': csrf.csrfToken, Origin: base }, body: JSON.stringify(body) });
}
try {
  const migrated = spawnSync('uv', [...args, 'migrate', '--noinput'], { cwd: root, env, encoding: 'utf8' });
  assert.equal(migrated.status, 0, migrated.stderr);
  await start();
  const registration = await mutation('/api/auth/register', { name: 'Pessoa Persistente', email: 'persistencia@example.com', password: 'LeituraSegura#2026', role: 'student' });
  assert.equal(registration.status, 201, await registration.clone().text());
  const registered = await registration.json();
  const sessionId = cookies.get('sessionid');
  assert.ok(sessionId);
  await stop();
  await start();
  const restored = await request('/api/auth/me');
  assert.equal(restored.status, 200);
  assert.equal((await restored.json()).user.id, registered.user.id);
  cookies.clear();
  const login = await mutation('/api/auth/login', { email: 'persistencia@example.com', password: 'LeituraSegura#2026', rememberMe: true });
  assert.equal(login.status, 200);
  assert.equal((await login.json()).user.id, registered.user.id);
  process.stdout.write('Conta e sessão preservadas após reiniciar a API.\n');
} finally {
  await stop();
  rmSync(directory, { recursive: true, force: true });
}
