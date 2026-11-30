import { defineConfig } from '@playwright/test';
import { fileURLToPath } from 'node:url';

export default defineConfig({
  testDir: './tests',
  fullyParallel: true,
  // O banco SQLite descartável dos testes tem apenas um escritor por vez.
  workers: 2,
  use: {
    baseURL: 'http://127.0.0.1:5174',
    viewport: { width: 1280, height: 900 },
    trace: 'retain-on-failure',
    launchOptions: { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH },
  },
  webServer: [
    {
      command: 'node scripts/start-e2e-api.mjs',
      cwd: fileURLToPath(new URL('../../', import.meta.url)),
      url: 'http://127.0.0.1:8001/api/health',
      reuseExistingServer: false,
    },
    {
      command: 'npm run dev -- --port 5174',
      env: { API_PROXY_TARGET: 'http://127.0.0.1:8001' },
      cwd: fileURLToPath(new URL('.', import.meta.url)),
      url: 'http://127.0.0.1:5174',
      reuseExistingServer: false,
    },
  ],
});
