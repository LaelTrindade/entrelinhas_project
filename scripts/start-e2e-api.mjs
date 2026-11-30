import { startGeminiStub } from './gemini-stub.mjs';
import { spawn, spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const directory = mkdtempSync(join(tmpdir(), 'entrelinhas-e2e-'));
const gemini = await startGeminiStub();
const env = {
  GEMINI_TEST_BASE_URL: gemini.baseUrl,
  ...process.env,
  DATABASE_URL: '',
  DJANGO_SETTINGS_MODULE: 'config.testing',
  DJANGO_DEBUG: 'true',
  DJANGO_SECRET_KEY: 'django-insecure-entrelinhas-chave-exclusiva-dos-testes',
  DJANGO_ALLOWED_HOSTS: '127.0.0.1,localhost',
  DJANGO_DB_PATH: join(directory, 'database.sqlite3'),
};
const args = ['run', '--frozen', '--package', 'entrelinhas-api', 'python', 'apps/api/manage.py'];
const cleanup = () => { gemini.close(); rmSync(directory, { recursive: true, force: true }); };

for (const command of ['migrate', 'seed_demo']) {
  const result = spawnSync('uv', [...args, command], { cwd: root, env, stdio: 'inherit' });
  if (result.error || result.status !== 0) {
    cleanup();
    if (result.error) process.stderr.write(`${result.error.message}\n`);
    process.exit(result.status || 1);
  }
}

const server = spawn('uv', [...args, 'runserver', '127.0.0.1:8001', '--noreload'], {
  cwd: root, env, stdio: 'inherit',
});
let stopping = false;
for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => { stopping = true; server.kill(signal); });
}
server.on('error', (error) => { process.stderr.write(`${error.message}\n`); cleanup(); process.exitCode = 1; });
server.on('exit', (code) => { cleanup(); process.exitCode = stopping ? 0 : (code ?? 1); });
