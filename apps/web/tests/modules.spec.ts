import { randomUUID } from 'node:crypto';
import { test, expect } from '@playwright/test';
import { accountPassword, demoLogin, mutateApi, registerStudent, uniqueEmail } from './helpers/auth';

test('dúvida e resposta atravessam navegadores sem expor conversa a outro aluno', async ({ page, browser }) => {
  const subject = `Dúvida sobre leitura ${randomUUID()}`;
  await registerStudent(page, uniqueEmail('mural'));
  await page.goto('/aluno/talk-back');
  await page.getByRole('button', { name: 'Enviar dúvida ao professor', exact: true }).click();
  await page.locator('#tb-subject').fill(subject);
  await page.locator('#tb-content').fill('Como organizar a conclusão do meu texto?');
  await page.locator('form').getByRole('button', { name: /Enviar dúvida/ }).click();
  await expect(page.getByRole('heading', { name: subject, exact: true })).toBeVisible();
  const post = (await (await page.request.get('/api/talk-back')).json()).posts.find((item: { subject: string }) => item.subject === subject);
  expect(post).toBeTruthy();

  const teacherBrowser = await browser.newContext({ baseURL: 'http://127.0.0.1:5174' });
  const otherStudent = await browser.newContext({ baseURL: 'http://127.0.0.1:5174' });
  try {
    const teacher = await teacherBrowser.newPage();
    await demoLogin(teacher, true);
    await teacher.goto('/professor/talk-back');
    await teacher.getByRole('heading', { name: subject, exact: true }).click();
    await teacher.getByLabel('Escrever resposta', { exact: true }).fill('Retome a ideia principal e proponha uma conclusão clara.');
    await teacher.getByRole('button', { name: 'Responder', exact: true }).click();
    await expect(teacher.getByText('Retome a ideia principal e proponha uma conclusão clara.', { exact: true })).toBeVisible();
    await page.reload();
    await page.getByRole('heading', { name: subject, exact: true }).click();
    await expect(page.getByText('Retome a ideia principal e proponha uma conclusão clara.', { exact: true })).toBeVisible();

    const registration = await mutateApi(otherStudent.request, '/api/auth/register', 'POST', {
      name: 'Colega da turma', email: uniqueEmail('colega'), password: accountPassword, role: 'student', classCode: 'EJA-DEMO',
    });
    expect(registration.status()).toBe(201);
    const otherPosts = (await (await otherStudent.request.get('/api/talk-back')).json()).posts;
    expect(otherPosts.some((item: { id: string }) => item.id === post.id)).toBe(false);
    const denied = await mutateApi(otherStudent.request, `/api/talk-back/${post.id}/replies`, 'POST', { content: 'Tentativa indevida.' });
    expect(denied.status()).toBe(404);
  } finally {
    await teacherBrowser.close();
    await otherStudent.close();
  }
});

test('falha ao salvar preserva texto e permite repetir sem anunciar sucesso', async ({ page }) => {
  await registerStudent(page, uniqueEmail('rascunho'));
  await page.goto('/aluno/redacoes/nova');
  await page.getByLabel('Título da redação', { exact: true }).fill('Rascunho preservado');
  await page.getByLabel('Texto da redação', { exact: true }).fill('Meu texto deve continuar no formulário quando a conexão falhar.');
  await page.route('**/api/essays', route => route.request().method() === 'POST' ? route.abort('failed') : route.continue());
  await page.getByRole('button', { name: 'Salvar rascunho', exact: true }).click();
  await expect(page.getByRole('alert')).toBeVisible();
  await expect(page).toHaveURL(/redacoes\/nova$/);
  await expect(page.getByLabel('Texto da redação', { exact: true })).toHaveValue('Meu texto deve continuar no formulário quando a conexão falhar.');
  expect((await (await page.request.get('/api/essays')).json()).essays).toEqual([]);
  await page.unroute('**/api/essays');
  await page.getByRole('button', { name: 'Salvar rascunho', exact: true }).click();
  await expect(page).toHaveURL(/redacoes\/[a-f0-9-]{36}$/);
  await page.reload();
  await expect(page.getByLabel('Título da redação', { exact: true })).toHaveValue('Rascunho preservado');
});

test('dados antigos do navegador não substituem registros da API', async ({ page }) => {
  await registerStudent(page, uniqueEmail('armazenamento'));
  await page.evaluate(() => {
    localStorage.setItem('entrelinhas_essays_v1', JSON.stringify([{
      id: 'essay-falso', title: 'Redação forjada no navegador', content: 'Dados sem origem no servidor', status: 'evaluated',
    }]));
    localStorage.setItem('entrelinhas_notifications_v1', JSON.stringify([{
      id: 'notif-falsa', title: 'Aviso forjado no navegador', read: false,
    }]));
  });
  await page.goto('/aluno/redacoes');
  await expect(page.getByRole('button', { name: 'Nova redação', exact: true })).toBeVisible();
  await expect(page.getByText('Redação forjada no navegador')).toHaveCount(0);
  expect((await (await page.request.get('/api/essays')).json()).essays).toEqual([]);
  expect(await page.evaluate(() => localStorage.getItem('entrelinhas_essays_v1'))).toContain('essay-falso');
});

test('falha da IA mantém um único rascunho e permite analisar depois', async ({ page }) => {
  await registerStudent(page, uniqueEmail('ia'));
  await page.goto('/aluno/redacoes/nova');
  const content = 'A leitura transforma nossa vida porque nos permite conhecer ideias e histórias. Além disso, a escola ajuda os alunos a conversar sobre problemas da comunidade e encontrar soluções juntos.';
  await page.getByLabel('Título da redação', { exact: true }).fill('A leitura na comunidade');
  await page.getByLabel('Texto da redação', { exact: true }).fill(content);
  await page.route('**/api/essays/*/analyze', route => route.fulfill({
    status: 503, json: { error: 'A IA está temporariamente indisponível. Tente novamente.' },
  }));
  await page.getByRole('button', { name: 'Analisar com IA', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('temporariamente indisponível');
  await expect(page.getByLabel('Texto da redação', { exact: true })).toHaveValue(content);
  let essays = (await (await page.request.get('/api/essays')).json()).essays;
  expect(essays).toHaveLength(1);
  expect(essays[0].status).toBe('draft');
  await page.unroute('**/api/essays/*/analyze');
  await page.getByRole('button', { name: 'Analisar com IA', exact: true }).click();
  await expect(page.getByText('Análise assistida por IA:', { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByText('Análise assistida por IA:', { exact: true })).toBeVisible();
  essays = (await (await page.request.get('/api/essays')).json()).essays;
  expect(essays).toHaveLength(1);
  expect(essays[0].aiAnalysis.provider).toBe('gemini');
});
