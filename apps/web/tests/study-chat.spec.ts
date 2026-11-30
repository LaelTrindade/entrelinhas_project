import { test, expect } from '@playwright/test';
import { demoLogin, mutateApi } from './helpers/auth';

test('professor não vê o assistente e não acessa suas rotas ou API', async ({ page }) => {
  await demoLogin(page, true);
  await expect(page.getByRole('link', { name: 'Assistente de estudos', exact: true })).toHaveCount(0);

  for (const path of ['/professor/assistente', '/aluno/assistente']) {
    await page.goto(path);
    await expect(page).toHaveURL(/\/professor\/dashboard$/);
    await expect(page.getByRole('heading', { name: 'Assistente de estudos', exact: true })).toHaveCount(0);
  }

  expect((await page.request.get('/api/chat')).status()).toBe(403);
  const response = await mutateApi(page.request, '/api/chat', 'POST', { question: 'Como organizar um texto?' });
  expect(response.status()).toBe(403);
  expect(await response.json()).toEqual({ error: 'O assistente de estudos é exclusivo para alunos.' });

  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole('button', { name: 'Abrir menu de navegação', exact: true }).click();
  await expect(page.getByRole('navigation', { name: 'Menu principal' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Assistente de estudos', exact: true })).toHaveCount(0);
});

test('aluno mantém acesso ao assistente e ao próprio histórico', async ({ page }) => {
  await demoLogin(page);
  await page.getByRole('link', { name: 'Assistente de estudos', exact: true }).click();
  await expect(page).toHaveURL(/\/aluno\/assistente$/);
  await expect(page.getByRole('heading', { name: 'Assistente de estudos', exact: true })).toBeVisible();
  await expect(page.getByLabel('Sua pergunta', { exact: true })).toBeEnabled();
  expect((await page.request.get('/api/chat')).status()).toBe(200);
});
