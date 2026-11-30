import { randomUUID } from 'node:crypto';
import { expect, type APIRequestContext, type Page } from '@playwright/test';

export const demoPassword = 'EntrelinhasDemo2026!';
export const accountPassword = 'LeituraComAutonomia2026!';

export function uniqueEmail(prefix: string) {
  return `${prefix}-${randomUUID()}@example.com`;
}

export async function loginWithCredentials(page: Page, email: string, password: string, remember = true) {
  await page.goto('/login');
  await page.getByLabel('E-mail', { exact: true }).fill(email);
  await page.getByLabel('Senha', { exact: true }).fill(password);
  await page.getByLabel('Lembrar de mim').setChecked(remember);
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
}

export async function demoLogin(page: Page, teacher = false, remember = true) {
  await loginWithCredentials(page, teacher ? 'professor@entrelinhas.com' : 'aluno@entrelinhas.com', demoPassword, remember);
  await expect(page).toHaveURL(teacher ? /professor\/dashboard/ : /aluno\/dashboard/);
  await expect(page.getByRole('button', { name: 'Sair da conta', exact: true })).toBeVisible();
}

export async function logout(page: Page) {
  await page.getByRole('button', { name: 'Sair da conta', exact: true }).click();
  await expect(page).toHaveURL(/login/);
}

export async function registerStudent(page: Page, email: string) {
  await page.goto('/cadastro');
  await page.locator('#name').fill('Aluno de Teste');
  await page.locator('#reg-email').fill(email);
  await page.locator('#classGroup').fill('EJA-DEMO');
  await page.locator('#reg-password').fill(accountPassword);
  await page.locator('#confirm-password').fill(accountPassword);
  await page.getByRole('button', { name: 'Concluir Cadastro', exact: true }).click();
  await expect(page).toHaveURL(/aluno\/dashboard/);
  await expect(page.getByRole('button', { name: 'Sair da conta', exact: true })).toBeVisible();
}

export async function mutateApi(request: APIRequestContext, path: string, method: 'POST' | 'PATCH' | 'PUT' | 'DELETE', data: unknown) {
  const csrfResponse = await request.get('/api/auth/csrf');
  expect(csrfResponse.ok()).toBeTruthy();
  const { csrfToken } = await csrfResponse.json();
  return request.fetch(path, {
    method,
    headers: { 'X-CSRFToken': csrfToken, Origin: 'http://127.0.0.1:5174' },
    data,
  });
}
