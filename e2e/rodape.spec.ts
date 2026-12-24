// O rodapé (R-12), como em processo/telas/R-12-rodape-completo: logo, privacidade, contato, cidades e "em fluxo.".
import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test } from '@playwright/test';
import { contrasteDoDesenho, corNoPonto, piorContrasteDoTexto } from './pixels';
import { exigirInteiroNaTela } from './visivel';

const rodape = (page: Page) => page.getByRole('contentinfo');
const irAoFim = (page: Page) =>
  page.evaluate(() => scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' }));

/** Abre a página já no fim dela, com as fontes no lugar. */
async function abrirNoFim(page: Page) {
  await page.goto('/');
  await page.evaluate(() => document.fonts.ready);
  await irAoFim(page);
}

test('R-12: a frase de privacidade é a aprovada, palavra por palavra', async ({ page }) => {
  await abrirNoFim(page);
  const frase = rodape(page).getByText(
    'O que você escreve não fica guardado neste site. Só vai para o WhatsApp quando você toca em "Abrir no WhatsApp".',
    { exact: true },
  );

  await exigirInteiroNaTela(frase);
});

test('R-12: o logo da Floway aparece, carregado do próprio site', async ({ page }) => {
  await abrirNoFim(page);
  const logo = rodape(page).getByRole('img', { name: 'Floway', exact: true });

  await exigirInteiroNaTela(logo);
  expect(await logo.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
  expect((await logo.boundingBox())?.height).toBe(28);
});

test('R-12: as cidades são Anápolis e Goiânia', async ({ page }) => {
  await abrirNoFim(page);

  await expect(rodape(page).getByRole('listitem')).toHaveText(['Anápolis', 'Goiânia']);
  await exigirInteiroNaTela(rodape(page).getByRole('list'));
});

test('R-12: "Fale com a Floway" leva à conversa, com o foco no título dela, à vista', async ({ page }) => {
  await abrirNoFim(page);

  await rodape(page).getByRole('link', { name: 'Fale com a Floway' }).click();

  const titulo = page.getByRole('heading', { name: 'Conte o que a sua clínica precisa.' });
  await expect(titulo).toBeFocused();
  await exigirInteiroNaTela(titulo);
  // Abaixo do cabeçalho rolado, que tem 60 px.
  await expect.poll(async () => (await titulo.boundingBox())?.y).toBeGreaterThanOrEqual(60);
});

// Instagram e CNPJ ainda não foram informados, e a construção dos testes não tem VITE_EMAIL.
test('R-12: o que não foi informado não aparece, nem como espaço vazio', async ({ page }) => {
  await abrirNoFim(page);

  await expect(rodape(page).getByRole('link')).toHaveText(['Fale com a Floway']);
  await expect(rodape(page)).not.toContainText(/@|instagram|cnpj|%|undefined/i);
  const vazios = rodape(page).locator(':is(p, a, li, ul, div):empty');
  await expect(vazios).toHaveCount(0);
});

test('R-12: "em fluxo." é enfeite, e o leitor de tela não o ouve', async ({ page }) => {
  await abrirNoFim(page);

  await expect(rodape(page)).toMatchAriaSnapshot(`
    - contentinfo:
      - /children: equal
      - img "Floway"
      - paragraph: O que você escreve não fica guardado neste site. Só vai para o WhatsApp quando você toca em "Abrir no WhatsApp".
      - paragraph: Contato
      - link "Fale com a Floway":
        - /url: "#conversa"
      - paragraph: Onde
      - list:
        - listitem: Anápolis
        - listitem: Goiânia
  `);
});

test('R-12: no fim da página, "em fluxo." está na tela, com a parte cheia em cima e as letras embaixo', async ({
  page,
}) => {
  await abrirNoFim(page);
  const palavra = page.locator('.rodape-fluxo');
  await expect(palavra).toBeInViewport({ ratio: 1 });
  const caixa = await palavra.locator('span').boundingBox();
  const area = await palavra.boundingBox();
  if (!caixa || !area) throw new Error('"em fluxo." não está na página');

  expect(caixa.x).toBeGreaterThanOrEqual(0);
  expect(caixa.x + caixa.width).toBeLessThanOrEqual(page.viewportSize()?.width ?? 0);
  // A faixa cheia fica acima da metade da palavra, e a das letras, no quinto de baixo.
  const fundo = { x: caixa.x - 4, y: area.y + 4 };
  const cheia = { x: caixa.x, y: area.y + area.height * 0.36, width: caixa.width, height: 6 };
  const letras = {
    x: caixa.x,
    y: area.y + area.height * 0.72,
    width: caixa.width,
    height: area.height * 0.1,
  };
  expect(await contrasteDoDesenho(page, cheia, fundo)).toBeGreaterThan(8);
  expect(await contrasteDoDesenho(page, letras, fundo)).toBeGreaterThan(3);
});

test('R-10: da conversa para o rodapé, a cor do fundo passa sem corte', async ({ page }) => {
  await page.goto('/');
  await rodape(page).evaluate((r) =>
    scrollBy({ top: r.getBoundingClientRect().top - 400, behavior: 'instant' }),
  );
  const y = Math.round((await rodape(page).boundingBox())?.y ?? 0);

  const antes = (await corNoPonto(page, 4, y - 2)).match(/\d+/g)?.map(Number) ?? [];
  const depois = (await corNoPonto(page, 4, y + 1)).match(/\d+/g)?.map(Number) ?? [];

  expect(Math.max(...antes.map((c, i) => Math.abs(c - depois[i])))).toBeLessThanOrEqual(2);
});

for (const [nome, seletor] of [
  ['a frase de privacidade', '.rodape-dados > :first-child p'],
  ['o rótulo do contato', '.rodape-dados > :nth-child(2) .rotulo'],
  ['o link da conversa', '.rodape-dados a'],
  ['as cidades', '.rodape-dados ul'],
]) {
  test(`R-10: ${nome} passa de 4,5:1 sobre o fundo real, pixel a pixel`, async ({ page }) => {
    await abrirNoFim(page);

    expect(await piorContrasteDoTexto(page, seletor)).toBeGreaterThanOrEqual(4.5);
  });
}

test('R-13: o rodapé não tem violação crítica nem séria', async ({ page }) => {
  await abrirNoFim(page);
  const { violations } = await new AxeBuilder({ page }).include('.rodape').analyze();

  expect(violations.filter((v) => v.impact === 'critical' || v.impact === 'serious')).toEqual([]);
});

test('R-13: depois da conversa, o Tab chega ao link do rodapé, à vista e com o anel de foco', async ({
  page,
}) => {
  await page.goto('/');
  await page.locator('#conversa').getByRole('button', { name: 'Enviar resposta' }).focus();

  await page.keyboard.press('Tab');

  const link = rodape(page).getByRole('link', { name: 'Fale com a Floway' });
  await expect(link).toBeFocused();
  await exigirInteiroNaTela(link);
  await expect(link).toHaveCSS('outline-style', 'solid');
});

test('R-13: o link do rodapé tem pelo menos 24 px de altura para o toque', async ({ page }) => {
  await abrirNoFim(page);

  expect((await rodape(page).getByRole('link').boundingBox())?.height).toBeGreaterThanOrEqual(24);
});

// 360 x 225 é a tela de 1440 x 900 com zoom de 400%, e 720 x 450, com zoom de 200%.
for (const [width, height] of [
  [320, 640],
  [360, 225],
  [720, 450],
  [768, 1024],
  [1024, 768],
]) {
  test(`R-13: em ${width} x ${height}, o rodapé não rola de lado, e nada passa da tela`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await abrirNoFim(page);

    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0);
    const fora = await rodape(page)
      .locator('*')
      .evaluateAll((els) =>
        els
          .map((el) => ({ el, caixa: el.getBoundingClientRect() }))
          .filter(({ caixa }) => caixa.left < 0 || caixa.right > innerWidth)
          .map(({ el }) => el.className || el.tagName),
      );
    expect(fora).toEqual([]);
  });
}

test.describe('sem JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('R-12: a frase, o contato e as cidades aparecem', async ({ page }) => {
    await page.goto('/');
    await rodape(page).getByRole('link', { name: 'Fale com a Floway' }).focus();

    await exigirInteiroNaTela(rodape(page).getByText('O que você escreve não fica guardado neste site.'));
    await exigirInteiroNaTela(rodape(page).getByRole('link', { name: 'Fale com a Floway' }));
    await exigirInteiroNaTela(rodape(page).getByRole('list'));
  });
});
