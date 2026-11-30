import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const args = process.argv.slice(2);
const postgres = args.length === 1 && args[0] === '--postgres';
if (args.length > 0 && !postgres) {
  process.stderr.write('Uso: node scripts/test-api.mjs [--postgres]\n');
  process.exit(1);
}

let databaseUrl = '';
if (postgres) {
  try {
    const url = new URL(process.env.DATABASE_URL);
    if (!['postgres:', 'postgresql:'].includes(url.protocol)
      || url.hostname !== '127.0.0.1'
      || url.pathname !== '/entrelinhas_test'
      || !url.username || !url.password || url.hash
      || url.search !== '?sslmode=disable') {
      throw new Error();
    }
    databaseUrl = url.href;
  } catch {
    process.stderr.write('Os testes PostgreSQL exigem DATABASE_URL com host 127.0.0.1, banco entrelinhas_test, usuário, senha e somente ?sslmode=disable. Use um PostgreSQL local descartável.\n');
    process.exit(1);
  }
}

const directory = mkdtempSync(join(tmpdir(), 'entrelinhas-api-tests-'));
const env = {
  ...process.env,
  DATABASE_URL: databaseUrl,
  DJANGO_SETTINGS_MODULE: 'config.settings',
  DJANGO_DEBUG: 'true',
  DJANGO_SECRET_KEY: 'django-insecure-entrelinhas-chave-exclusiva-dos-testes',
  DJANGO_ALLOWED_HOSTS: 'localhost,127.0.0.1,[::1]',
  DJANGO_DB_PATH: join(directory, 'database.sqlite3'),
  DJANGO_DB_SCHEMA: 'public',
};

try {
  const result = spawnSync('uv', [
    'run', '--frozen', '--package', 'entrelinhas-api', 'python',
    'apps/api/manage.py', 'test', 'core', 'accounts', '--noinput',
  ], { cwd: root, env, stdio: 'inherit' });
  if (result.error) process.stderr.write(`${result.error.message}\n`);
  process.exitCode = result.status ?? 1;
} finally {
  rmSync(directory, { recursive: true, force: true });
}
