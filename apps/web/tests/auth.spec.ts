import { test, expect } from '@playwright/test';
import { accountPassword, demoLogin, demoPassword, loginWithCredentials, logout, mutateApi, registerStudent, uniqueEmail } from './helpers/auth';

const legacySessionKey = 'entrelinhas_current_user_id_v1';

test('sessão temporária usa cookie HttpOnly compartilhado entre abas e sem expiração persistente', async ({ page, context, browser }) => {
  await demoLogin(page, false, false);
  const session = (await context.cookies()).find(cookie => cookie.name === 'sessionid');
  expect(session).toMatchObject({ httpOnly: true, sameSite: 'Lax', expires: -1 });
  expect(await page.evaluate(key => [localStorage.getItem(key), sessionStorage.getItem(key)], legacySessionKey)).toEqual([null, null]);
  expect(await page.evaluate(() => document.cookie)).not.toContain('sessionid=');
  await page.reload();
  await expect(page.getByRole('button', { name: 'Sair da conta', exact: true })).toBeVisible();
  const otherTab = await context.newPage();
  await otherTab.goto('/aluno/dashboard');
  await expect(otherTab.getByRole('button', { name: 'Sair da conta', exact: true })).toBeVisible();
  await otherTab.close();
  const newBrowserSession = await browser.newContext();
  const freshPage = await newBrowserSession.newPage();
  await freshPage.goto('http://127.0.0.1:5174/aluno/dashboard');
  await expect(freshPage).toHaveURL(/login/);
  await newBrowserSession.close();
});

test('lembrar de mim cria cookie persistente e trocar opção altera a duração', async ({ page, context }) => {
  await demoLogin(page);
  const persistentCookie = (await context.cookies()).find(cookie => cookie.name === 'sessionid');
  expect(persistentCookie?.httpOnly).toBe(true);
  expect(persistentCookie!.expires).toBeGreaterThan(Date.now() / 1000 + 60 * 60 * 24);
  await page.close();
  const reopened = await context.newPage();
  await reopened.goto('/aluno/dashboard');
  await expect(reopened.getByRole('button', { name: 'Sair da conta', exact: true })).toBeVisible();
  await logout(reopened);
  await demoLogin(reopened, false, false);
  expect((await context.cookies()).find(cookie => cookie.name === 'sessionid')?.expires).toBe(-1);
});

test('cadastro fica no banco e permite login em outro navegador sem copiar armazenamento', async ({ page, browser }) => {
  const email = uniqueEmail('multidispositivo');
  await registerStudent(page, email);
  const firstUser = await (await page.request.get('/api/auth/me')).json();
  expect(firstUser.user.email).toBe(email);
  expect(firstUser.user.role).toBe('student');
  expect(firstUser.user.classes.length).toBeGreaterThan(0);
  expect(JSON.stringify(firstUser)).not.toContain(accountPassword);
  const anotherBrowser = await browser.newContext({ baseURL: 'http://127.0.0.1:5174' });
  const anotherPage = await anotherBrowser.newPage();
  await loginWithCredentials(anotherPage, email, accountPassword);
  await expect(anotherPage).toHaveURL(/aluno\/dashboard/);
  const secondUser = await (await anotherPage.request.get('/api/auth/me')).json();
  expect(secondUser.user.id).toBe(firstUser.user.id);
  expect(await anotherPage.evaluate(() => localStorage.getItem('entrelinhas_users_v1'))).toBeNull();
  await anotherBrowser.close();
});

test('logout revoga a sessão no servidor inclusive ao reapresentar o cookie antigo', async ({ page, context, browser }) => {
  await demoLogin(page);
  const oldCookies = await context.cookies();
  await logout(page);
  expect((await context.cookies()).find(cookie => cookie.name === 'sessionid')).toBeUndefined();
  expect((await page.request.get('/api/auth/me')).status()).toBe(401);
  const replay = await browser.newContext({ baseURL: 'http://127.0.0.1:5174' });
  await replay.addCookies(oldCookies);
  expect((await replay.request.get('/api/auth/me')).status()).toBe(401);
  await replay.close();
});

test('alterar armazenamento local não concede perfil de professor nem acesso a outro aluno', async ({ page, browser }) => {
  const otherStudentContext = await browser.newContext({ baseURL: 'http://127.0.0.1:5174' });
  const registered = await mutateApi(otherStudentContext.request, '/api/auth/register', 'POST', {
    name: 'Outro aluno', email: uniqueEmail('outro-aluno'), password: accountPassword,
    role: 'student', classCode: 'EJA-DEMO',
  });
  expect(registered.status()).toBe(201);
  const otherStudent = (await registered.json()).user;
  await otherStudentContext.close();
  await demoLogin(page);
  await page.evaluate(key => {
    localStorage.setItem(key, 'teacher-1');
    localStorage.setItem('entrelinhas_users_v1', JSON.stringify([{ id: 'teacher-1', role: 'teacher' }]));
  }, legacySessionKey);
  await page.goto('/professor/alunos');
  await expect(page).toHaveURL(/aluno\/dashboard/);
  const me = await (await page.request.get('/api/auth/me')).json();
  expect(me.user.role).toBe('student');
  expect((await page.request.get(`/api/users/${otherStudent.id}`)).status()).toBe(404);
  const users = await (await page.request.get('/api/users')).json();
  expect(users.users.filter((user: { role: string; id: string }) => user.role === 'student').map((user: { id: string }) => user.id)).toEqual(['student-1']);
});

test('professor novo não acessa alunos até ser vinculado a uma turma', async ({ page }) => {
  const response = await mutateApi(page.request, '/api/auth/register', 'POST', {
    name: 'Docente sem turma', email: uniqueEmail('docente'), password: accountPassword,
    role: 'teacher', subjectArea: 'Literatura',
  });
  expect(response.status()).toBe(201);
  const { user } = await response.json();
  await page.goto('/professor/dashboard');
  await expect(page.getByRole('button', { name: 'Sair da conta', exact: true })).toBeVisible();
  const directory = await (await page.request.get('/api/users')).json();
  expect(directory.users.map((entry: { id: string }) => entry.id)).toEqual([user.id]);
  expect((await page.request.get('/api/users/student-1')).status()).toBe(404);
  expect((await (await page.request.get('/api/classes')).json()).classes).toEqual([]);
});

test('perfil do professor é atualizado no servidor e preservado após novo login', async ({ page }) => {
  const email = uniqueEmail('perfil');
  const response = await mutateApi(page.request, '/api/auth/register', 'POST', {
    name: 'Docente de Teste', email, password: accountPassword,
    role: 'teacher', subjectArea: 'Português',
  });
  expect(response.status()).toBe(201);
  await page.goto('/professor/perfil');
  await page.getByRole('button', { name: 'Editar informações' }).click();
  await page.locator('#prof-name').fill('Docente Atualizado');
  await page.locator('#prof-area').fill('Leitura e Literatura');
  await page.getByRole('button', { name: 'Salvar alterações' }).click();
  await expect(page.getByText('Informações atualizadas com sucesso!', { exact: true })).toBeVisible();
  await logout(page);
  await loginWithCredentials(page, email, accountPassword);
  await expect(page).toHaveURL(/professor\/dashboard/);
  await page.goto('/professor/perfil');
  await expect(page.getByRole('heading', { name: 'Docente Atualizado', exact: true })).toBeVisible();
  expect((await (await page.request.get('/api/auth/me')).json()).user.subjectArea).toBe('Leitura e Literatura');
});

test('API rejeita login sem CSRF e credenciais inválidas não criam sessão', async ({ page, context }) => {
  const noCsrf = await page.request.post('/api/auth/login', {
    data: { email: 'aluno@entrelinhas.com', password: demoPassword, rememberMe: true },
  });
  expect(noCsrf.status()).toBe(403);
  const response = await mutateApi(page.request, '/api/auth/login', 'POST', {
    email: 'aluno@entrelinhas.com', password: 'SenhaIncorreta2026!', rememberMe: true,
  });
  expect(response.status()).toBe(401);
  expect((await context.cookies()).find(cookie => cookie.name === 'sessionid')).toBeUndefined();
});

test('falha de rede no login aparece na tela e permite tentar novamente', async ({ page }) => {
  await page.route('**/api/auth/login', route => route.abort('failed'));
  await loginWithCredentials(page, 'aluno@entrelinhas.com', demoPassword);
  await expect(page.getByRole('alert')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Entrar', exact: true })).toBeEnabled();
  await page.unroute('**/api/auth/login');
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
  await expect(page).toHaveURL(/aluno\/dashboard/);
});

test('falha ao restaurar sessão oferece nova tentativa sem redirecionar para login', async ({ page }) => {
  await demoLogin(page);
  await page.route('**/api/auth/me', route => route.abort('failed'));
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Não foi possível verificar sua sessão' })).toBeVisible();
  await expect(page.getByRole('alert')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Entrar', exact: true })).toHaveCount(0);
  await page.unroute('**/api/auth/me');
  await page.getByRole('button', { name: 'Tentar novamente', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Sair da conta', exact: true })).toBeVisible();
});

test('falha no logout mantém a sessão visível até o servidor confirmar a saída', async ({ page }) => {
  await demoLogin(page);
  await page.route('**/api/auth/logout', route => route.abort('failed'));
  await page.getByRole('button', { name: 'Sair da conta', exact: true }).click();
  await expect(page.getByRole('alert')).toBeVisible();
  await expect(page).toHaveURL(/aluno\/dashboard/);
  expect((await page.request.get('/api/auth/me')).status()).toBe(200);
  await page.unroute('**/api/auth/logout');
  await logout(page);
});

for (const status of [502, 503]) {
  test(`indisponibilidade HTTP ${status} preserva a sessão e permite recuperar o acesso`, async ({ page }) => {
    await demoLogin(page);
    await page.route('**/api/auth/me', route => route.fulfill({
      status, contentType: 'text/plain', body: 'Serviço indisponível',
    }));
    await page.reload();
    await expect(page.getByRole('alert')).toHaveText('O serviço está temporariamente indisponível. Tente novamente em instantes.');
    await expect(page.getByRole('button', { name: 'Entrar', exact: true })).toHaveCount(0);
    await page.unroute('**/api/auth/me');
    await page.getByRole('button', { name: 'Tentar novamente', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Sair da conta', exact: true })).toBeVisible();
    expect((await page.request.get('/api/auth/me')).status()).toBe(200);
  });
}
