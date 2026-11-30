import { test, expect, type Page } from '@playwright/test';

const sessionKey = 'entrelinhas_current_user_id_v1';
async function login(page: Page, teacher = false, remember = true) {
  await page.goto('/login');
  await page.getByLabel('E-mail', { exact: true }).fill(teacher ? 'professor@entrelinhas.com' : 'aluno@entrelinhas.com');
  await page.getByLabel('Senha', { exact: true }).fill('123456');
  await page.getByLabel('Lembrar de mim').setChecked(remember);
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
  await expect(page).toHaveURL(teacher ? /professor\/dashboard/ : /aluno\/dashboard/);
}
async function logout(page: Page) {
  await page.getByRole('button', { name: 'Sair da conta', exact: true }).click();
  await expect(page).toHaveURL(/login/);
}

test('sessão temporária sobrevive ao reload, mas não a uma nova aba', async ({ page, context }) => {
  await login(page, false, false);
  await expect.poll(() => page.evaluate(key => [localStorage.getItem(key), sessionStorage.getItem(key)], sessionKey)).toEqual([null, 'student-1']);
  await page.reload();
  await expect(page).toHaveURL(/aluno\/dashboard/);
  const otherTab = await context.newPage();
  await otherTab.goto('/aluno/dashboard');
  await expect(otherTab).toHaveURL(/login/);
  await otherTab.close();
  await logout(page);
  expect(await page.evaluate(key => [localStorage.getItem(key), sessionStorage.getItem(key)], sessionKey)).toEqual([null, null]);
});

test('sessão persistente reabre em nova aba e pode ser trocada para temporária', async ({ page, context }) => {
  await login(page);
  await page.close();
  const reopened = await context.newPage();
  await reopened.goto('/aluno/dashboard');
  await expect(reopened).toHaveURL(/aluno\/dashboard/);
  await login(reopened, false, false);
  expect(await reopened.evaluate(key => [localStorage.getItem(key), sessionStorage.getItem(key)], sessionKey)).toEqual([null, 'student-1']);
  await logout(reopened);
});

test('cadastro, conclusão de leitura e resenha persistem', async ({ page }) => {
  await page.goto('/cadastro');
  await page.locator('#name').fill('Aluno de Teste');
  await page.locator('#reg-email').fill('teste@example.com');
  await page.locator('#classGroup').fill('EJA Teste');
  await page.locator('#reg-password').fill('teste123');
  await page.locator('#confirm-password').fill('teste123');
  await page.getByRole('button', { name: 'Concluir Cadastro', exact: true }).click();
  await expect(page).toHaveURL(/aluno\/dashboard/);
  await page.getByRole('link', { name: 'Acervo de Livros', exact: true }).click();
  await page.getByRole('button', { name: 'Ver detalhes', exact: true }).first().click();
  await page.getByRole('button', { name: 'Começar leitura', exact: true }).click();
  await expect(page).toHaveURL(/aluno\/biblioteca/);
  await page.getByRole('button', { name: 'Detalhes e progresso' }).click();
  await page.getByRole('button', { name: 'Marcar como concluído' }).click();
  await page.getByRole('button', { name: 'Avaliar agora', exact: true }).click();
  await page.getByRole('button', { name: 'Avaliar', exact: true }).click();
  await page.getByRole('button', { name: '5 estrelas', exact: true }).click();
  await page.locator('#review-opinion').fill('Uma leitura muito interessante para a turma.');
  await page.locator('#review-favorite').fill('Gostei da conclusão da história.');
  await page.getByRole('button', { name: 'Publicar resenha' }).click();
  await page.reload();
  await expect(page.getByText('Uma leitura muito interessante para a turma.', { exact: true })).toBeVisible();
});

test('redação percorre rascunho, análise, envio, notificação e correção', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await login(page);
  await page.getByRole('link', { name: 'Redações', exact: true }).click();
  await page.getByRole('button', { name: 'Nova redação', exact: true }).click();
  await page.getByLabel('Título da redação', { exact: true }).fill('Leitura e transformação');
  await page.getByLabel('Texto da redação', { exact: true }).fill('A leitura transforma nossas vidas porque permite conhecer novas ideias e histórias. Além disso, podemos aprender com outras pessoas e compartilhar experiências. Portanto, ler e escrever todos os dias ajuda no aprendizado e na participação em nossa comunidade.');
  await page.getByRole('button', { name: 'Salvar rascunho', exact: true }).click();
  const essayId = page.url().split('/').pop();
  await page.reload();
  await expect(page.getByLabel('Título da redação', { exact: true })).toHaveValue('Leitura e transformação');
  await page.getByRole('button', { name: 'Analisar com IA', exact: true }).click();
  await expect(page.getByText('Diagnóstico Textual Preliminar', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Enviar para avaliação do professor', exact: true }).first().click();
  await expect(page.getByLabel('Texto da redação', { exact: true })).toBeDisabled();
  await logout(page);
  await login(page, true);
  await page.getByRole('button', { name: 'Notificações', exact: true }).click();
  await expect(page.getByText('Nova redação enviada', { exact: true })).toBeVisible();
  await page.goto(`/professor/redacoes/${essayId}`);
  await page.locator('#prof-grade').fill('90');
  await page.locator('#prof-comments').fill('Boa organização das ideias. Continue praticando!');
  await page.getByRole('button', { name: 'Enviar feedback', exact: true }).click();
  await expect(page.getByText(/Feedback enviado com sucesso!/)).toBeVisible();
  await logout(page);
  await login(page);
  await page.getByRole('button', { name: 'Notificações', exact: true }).click();
  await expect(page.getByText('Sua redação foi avaliada!', { exact: true })).toBeVisible();
  await page.goto(`/aluno/redacoes/${essayId}`);
  await expect(page.getByText('90/100', { exact: true })).toBeVisible();
  await expect(page.getByText('Boa organização das ideias. Continue praticando!', { exact: true })).toBeVisible();
  expect(errors).toEqual([]);
});

test('acessibilidade mantém preferências e funciona por teclado no celular', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/login');
  await page.getByRole('button', { name: 'Acessibilidade', exact: true }).focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('button', { name: 'Fechar acessibilidade' })).toBeFocused();
  for (let i = 0; i < 5; i++) await page.getByRole('button', { name: 'Aumentar tamanho do texto' }).click();
  await expect(page.getByRole('button', { name: 'Aumentar tamanho do texto' })).toBeDisabled();
  await page.getByRole('button', { name: 'Alto contraste: desativado' }).click();
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-high-contrast', 'true');
  expect(await page.locator('html').evaluate(el => getComputedStyle(el).fontSize)).toBe('24px');
  await page.getByRole('button', { name: 'Acessibilidade', exact: true }).click();
  const box = await page.locator('#accessibility-panel').boundingBox();
  expect(box!.x).toBeGreaterThanOrEqual(0);
  expect(box!.x + box!.width).toBeLessThanOrEqual(390);
  await page.screenshot({ path: 'test-results/acessibilidade-mobile.png', fullPage: true });
  await page.getByRole('button', { name: 'Restaurar padrão' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-high-contrast', 'false');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: 'Acessibilidade', exact: true })).toBeFocused();
  await expect(page.locator('#accessibility-panel')).toHaveCount(0);
});

test('leitura em voz alta percorre texto e para ao navegar', async ({ page }) => {
  await page.addInitScript(() => {
    const state = { spoken: [] as string[], cancellations: 0 };
    Object.assign(window, { speechTest: state });
    Object.defineProperty(window, 'speechSynthesis', { value: {
      getVoices: () => [],
      cancel: () => { state.cancellations++; },
      speak: (utterance: SpeechSynthesisUtterance) => { state.spoken.push(utterance.text); setTimeout(() => utterance.onend?.(new Event('end') as SpeechSynthesisEvent), 5); },
    } });
  });
  await login(page);
  await page.getByRole('link', { name: 'Redações', exact: true }).click();
  await page.getByRole('button', { name: 'Nova redação', exact: true }).click();
  await page.getByLabel('Texto da redação', { exact: true }).fill('Texto escrito pelo aluno para ouvir em voz alta.');
  await page.getByRole('button', { name: 'Acessibilidade', exact: true }).click();
  await page.getByRole('button', { name: 'Ler página em voz alta' }).click();
  await expect(page.getByText('Leitura concluída.', { exact: true })).toBeVisible();
  const spoken = await page.evaluate(() => (window as unknown as { speechTest: { spoken: string[] } }).speechTest.spoken.join(' '));
  expect(spoken).toContain('Texto escrito pelo aluno para ouvir em voz alta.');
  await page.getByRole('button', { name: 'Ler página em voz alta' }).click();
  const before = await page.evaluate(() => (window as unknown as { speechTest: { cancellations: number } }).speechTest.cancellations);
  await page.getByRole('link', { name: 'Minha Biblioteca', exact: true }).click();
  await expect(page.locator('#accessibility-panel')).toHaveCount(0);
  expect(await page.evaluate(() => (window as unknown as { speechTest: { cancellations: number } }).speechTest.cancellations)).toBeGreaterThan(before);
});


test('frontend alcança a API Django pelo proxy local', async ({ request }) => {
  const response = await request.get('/api/health');
  expect(response.status()).toBe(200);
  expect(await response.json()).toEqual({ status: 'ok', service: 'entrelinhas-api' });
});
