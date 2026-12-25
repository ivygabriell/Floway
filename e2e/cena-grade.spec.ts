// R-03, R-10 e R-13: onde a cena presa dos serviços (issue #14) não vale, os seis aparecem juntos, na grade. É o
// caso sem JavaScript, com movimento reduzido, na impressão, em janela baixa, com zoom grande e com a fonte do
// navegador grande a ponto de a cena não caber.
import { expect, type Page, test } from '@playwright/test';
import { oQueAparece, pararEm, pararNoServico } from './cena';
import { exigirInteiroNaTela } from './visivel';

const secao = (page: Page) => page.locator('.servicos');

/** Os seis nomes e painéis prontos: opacos, sem transformação, sem nada escrito pela cena, um ao lado do outro. */
async function exigirGrade(page: Page) {
  await expect(secao(page)).not.toHaveAttribute('data-cena');
  expect(
    await page.locator('.servicos h3, .painel').evaluateAll((els) =>
      els.map((el) => {
        const { opacity, transform, position } = getComputedStyle(el);
        return `${opacity} ${transform} ${position} ${el.getAttribute('style') ?? ''}`.trim();
      }),
    ),
  ).toEqual(Array(12).fill('1 none static'));
}

async function exigirCena(page: Page) {
  await expect(secao(page)).toHaveAttribute('data-cena', '');
}

const larguraAMais = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - innerWidth);

test.describe('sem JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('R-10: sem JavaScript, fica a grade', async ({ page }) => {
    await page.goto('/');

    await exigirGrade(page);
  });
});

test('R-10: com movimento reduzido, fica a grade', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await pararEm(page, 1500);

  await exigirGrade(page);
});

test('R-10: com movimento reduzido, a cena não liga nem por um instante ao abrir', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.addInitScript(() => {
    const trocas: string[] = [];
    Object.assign(window, { trocas });
    new MutationObserver((lista) => trocas.push(...lista.map((m) => m.type))).observe(document, {
      attributes: true,
      attributeFilter: ['data-cena'],
      subtree: true,
    });
  });
  await page.goto('/');
  await expect(page.locator('#conversa .chat')).toHaveAttribute('data-ligada', '');
  await pararEm(page, 1500);

  expect(await page.evaluate(() => (window as unknown as { trocas: string[] }).trocas)).toEqual([]);
});

test('R-10: ligar o movimento reduzido no meio da cena traz a grade, e desligar traz a cena', async ({
  page,
}) => {
  await page.goto('/');
  await exigirCena(page);
  await pararNoServico(page, 3);

  await page.emulateMedia({ reducedMotion: 'reduce' });
  await exigirGrade(page);

  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await exigirCena(page);
  await pararNoServico(page, 3);
  expect(await oQueAparece(page)).toEqual({ acesos: [3], paineis: [3], pelaMetade: 0 });
});

test('R-10: no papel, os seis aparecem, e depois a cena volta para o mesmo serviço', async ({ page }) => {
  await page.goto('/');
  await exigirCena(page);
  await pararNoServico(page, 2);

  await page.emulateMedia({ media: 'print' });
  await exigirGrade(page);

  await page.emulateMedia({ media: 'screen' });
  await exigirCena(page);
  await expect.poll(() => oQueAparece(page)).toEqual({ acesos: [2], paineis: [2], pelaMetade: 0 });
});

test('R-10: o aviso de impressão traz a grade na hora, sem esperar um quadro', async ({ page }) => {
  await page.goto('/');
  await exigirCena(page);

  const naHora = await page.evaluate(() => {
    dispatchEvent(new Event('beforeprint'));
    return [...document.querySelectorAll('.servicos h3, .painel')].filter(
      (el) => getComputedStyle(el).opacity !== '1',
    ).length;
  });

  expect(naHora).toBe(0);
});

for (const [nome, soltar] of [
  ['a impressão', (page: Page) => page.emulateMedia({ media: 'print' })],
  ['o aviso de impressão', (page: Page) => page.evaluate(() => dispatchEvent(new Event('beforeprint')))],
  ['o movimento reduzido', (page: Page) => page.emulateMedia({ reducedMotion: 'reduce' })],
] as const)
  test(`R-10: com o zoom de pinça na cena, ${nome} mostra os seis`, async ({ page }) => {
    await page.goto('/');
    await exigirCena(page);
    await pararNoServico(page, 3);
    const sessao = await page.context().newCDPSession(page);
    await sessao.send('Emulation.setPageScaleFactor', { pageScaleFactor: 2 });
    await expect.poll(() => page.evaluate(() => visualViewport?.scale)).toBe(2);
    await exigirCena(page);

    await soltar(page);

    await exigirGrade(page);
  });

for (const [nome, width, height] of [
  ['numa janela baixa', 1440, 500],
  ['no celular deitado', 844, 390],
  ['no celular pequeno, em que um embaixo do outro não cabem', 320, 640],
  ['com zoom de 200% no computador', 720, 450],
  ['com zoom de 400% no computador', 360, 225],
] as const)
  test(`R-13: ${nome} (${width} × ${height}), fica a grade, sem rolagem lateral`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto('/');
    await page.evaluate(() => document.fonts.ready);
    await pararEm(page, 1500);

    await exigirGrade(page);
    expect(await larguraAMais(page)).toBe(0);
  });

for (const [width, height] of [
  [360, 800],
  [768, 1024],
  [1024, 768],
  [1366, 640],
] as const)
  test(`R-13: em ${width} × ${height}, a cena cabe: cada ponta inteira, sem rolagem lateral`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await page.goto('/');
    await page.evaluate(() => document.fonts.ready);
    await exigirCena(page);

    await pararNoServico(page, 1);
    await exigirInteiroNaTela(page.locator('.servicos h3').nth(1));
    await exigirInteiroNaTela(page.locator('.painel').nth(1));
    await pararNoServico(page, 5);
    await exigirInteiroNaTela(page.locator('.servicos h3').nth(5));
    await exigirInteiroNaTela(page.locator('.painel').nth(5));
    expect(await larguraAMais(page)).toBe(0);
  });

test('R-10: girar o aparelho troca a cena pela grade, e de volta', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await exigirCena(page);

  await page.setViewportSize({ width: 844, height: 390 });
  await exigirGrade(page);

  await page.setViewportSize({ width: 390, height: 844 });
  await exigirCena(page);
});

// O ajuste de texto do Safari do iPhone aumenta as letras sem mudar as medidas em em das consultas de tela. Aqui
// a fonte da raiz faz o mesmo: quem percebe é a medida do que está na tela.
test('R-13: com o texto maior só na página, a cena que não cabe vira grade, não fica trocando, e volta com o texto normal', async ({
  page,
}) => {
  await page.goto('/');
  await exigirCena(page);

  await page.evaluate(() => document.documentElement.style.setProperty('font-size', '34px'));

  await exigirGrade(page);
  const trocas = await page.evaluate(async () => {
    const el = document.querySelector('.servicos');
    let quantas = 0;
    const olho = new MutationObserver((lista) => {
      quantas += lista.length;
    });
    if (el) olho.observe(el, { attributes: true });
    await new Promise((pronto) => setTimeout(pronto, 500));
    return quantas;
  });
  expect(trocas).toBe(0);
  await exigirGrade(page);

  await page.evaluate(() => document.documentElement.style.removeProperty('font-size'));
  await exigirCena(page);
});

test('R-10: se o desenho da cena falhar, ficam os seis juntos, e o resto da página segue', async ({
  page,
}) => {
  // Só a cena escreve zIndex com valor: o quarto painel escrito quebra.
  await page.addInitScript(() => {
    const original = Object.assign;
    let quantos = 0;
    Object.assign = (alvo: object, ...fontes: { zIndex?: string }[]) => {
      if (fontes[0]?.zIndex) {
        quantos += 1;
        if (quantos > 3) throw new Error('falha de propósito');
      }
      return original(alvo, ...fontes);
    };
  });
  const erros: string[] = [];
  page.on('pageerror', (erro) => erros.push(erro.message));
  await page.goto('/');

  await expect.poll(() => erros).toEqual(['falha de propósito']);
  await exigirGrade(page);
  await expect(page.locator('#conversa .chat')).toHaveAttribute('data-ligada', '');
});
