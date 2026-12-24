// R-16: "Como trabalhamos", parada (issue #16). Rótulo, título e os três passos numerados, em cartões de vidro que
// descem em escada no computador, como em R-16-como-padrao. A chegada dos cartões com a rolagem é ligada depois,
// sobre a base da issue #11.
import { expect, type Locator, test } from '@playwright/test';
import { piorContrasteDoTexto } from './pixels';
import { exigirInteiroNaTela } from './visivel';

/** Leva o elemento ao meio da tela, sem rolagem suave. */
async function centralizar(alvo: Locator) {
  await alvo.evaluate((el) => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
}

// O estado parado é o do movimento reduzido.
test.use({ reducedMotion: 'reduce' });

test('R-16: o leitor de tela ouve os três passos numerados e na ordem', async ({ page }) => {
  await page.goto('/');

  await expect(page.locator('#como')).toMatchAriaSnapshot(`
    - region "Você vê antes de existir.":
      - /children: deep-equal
      - paragraph: Como trabalhamos
      - heading "Você vê antes de existir." [level=2]
      - list:
        - listitem:
          - paragraph: "1"
          - heading "Conversa" [level=3]
          - paragraph: Você conta o que pesa na rotina. A gente escuta e escreve de volta.
        - listitem:
          - paragraph: "2"
          - heading "Desenho" [level=3]
          - paragraph: Você vê as telas prontas e aprova, antes de existir uma linha de código.
        - listitem:
          - paragraph: "3"
          - heading "Construção" [level=3]
          - paragraph: O sistema nasce igual ao desenho, testado antes de chegar à clínica.
  `);
});

test('R-16: os passos são uma lista ordenada', async ({ page }) => {
  await page.goto('/');

  await expect(page.locator('#como ol > li')).toHaveCount(3);
});

test('R-16: não há prazo nem preço', async ({ page }) => {
  await page.goto('/');

  await expect(page.locator('#como')).not.toContainText(/R\$|\b(dias?|semanas?|m[eê]s(es)?|prazo|preço)\b/i);
});

test('R-16: no computador, os passos descem em escada, da esquerda para a direita', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await page.evaluate(() => document.fonts.ready);

  const passos = await page.locator('#como ol > li').evaluateAll((itens) => {
    const primeiro = itens[0].getBoundingClientRect();
    return itens.map((i) => {
      const caixa = i.getBoundingClientRect();
      return {
        desce: Math.round(caixa.top - primeiro.top),
        base: Math.round(caixa.bottom - primeiro.bottom),
        esquerda: Math.round(caixa.left),
      };
    });
  });

  expect(passos).toEqual([
    { desce: 0, base: 0, esquerda: 200 },
    { desce: 32, base: 0, esquerda: 553 },
    { desce: 64, base: 0, esquerda: 907 },
  ]);
});

test('R-16: no celular, os passos ficam um embaixo do outro', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');

  const passos = await page.locator('#como ol > li').evaluateAll((itens) =>
    itens.map((i) => ({
      esquerda: i.getBoundingClientRect().left,
      vao: Math.round(
        i.getBoundingClientRect().top - (i.previousElementSibling?.getBoundingClientRect().bottom ?? 0),
      ),
    })),
  );

  expect(passos.map((p) => p.esquerda)).toEqual([20, 20, 20]);
  expect([passos[1].vao, passos[2].vao]).toEqual([20, 20]);
});

test.describe('com o JavaScript bloqueado', () => {
  test.use({ javaScriptEnabled: false });

  test('R-16: o título e os três passos aparecem inteiros', async ({ page }) => {
    await page.goto('/');
    const passos = page.locator('#como ol > li');

    await centralizar(page.locator('#t-como'));
    await exigirInteiroNaTela(page.locator('#t-como'));
    await centralizar(passos.nth(0));
    await exigirInteiroNaTela(passos.nth(0));
    await centralizar(passos.nth(1));
    await exigirInteiroNaTela(passos.nth(1));
    await centralizar(passos.nth(2));
    await exigirInteiroNaTela(passos.nth(2));
  });
});

// O axe não decide o contraste sobre o vidro. A conta é pixel a pixel, com o fundo real.
const TEXTOS: [string, string, number][] = [
  ['o rótulo', '#como .rotulo', 4.5],
  ['o título', '#t-como', 3],
  ['o número do primeiro passo', '#como li:nth-child(1) .numero', 4.5],
  ['o primeiro passo', '#como li:nth-child(1) h3', 3],
  ['o texto do primeiro passo', '#como li:nth-child(1) .numero ~ p', 4.5],
  ['o número do segundo passo', '#como li:nth-child(2) .numero', 4.5],
  ['o segundo passo', '#como li:nth-child(2) h3', 3],
  ['o texto do segundo passo', '#como li:nth-child(2) .numero ~ p', 4.5],
  ['o número do terceiro passo', '#como li:nth-child(3) .numero', 4.5],
  ['o terceiro passo', '#como li:nth-child(3) h3', 3],
  ['o texto do terceiro passo', '#como li:nth-child(3) .numero ~ p', 4.5],
];

for (const [nome, seletor, minimo] of TEXTOS) {
  test(`R-10: ${nome} passa de ${minimo}:1 sobre o fundo real, pixel a pixel`, async ({ page }) => {
    await page.goto('/');
    await page.evaluate(() => document.fonts.ready);
    await centralizar(page.locator(seletor));

    expect(await piorContrasteDoTexto(page, seletor)).toBeGreaterThanOrEqual(minimo);
  });
}
