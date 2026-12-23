// R-15: "Para a sua clínica", parada (issue #16). Rótulo, título e dois cartões de vidro do mesmo tamanho, cada
// um com a frase e as três etapas do atendimento, como em R-15-clinicas-padrao. A chegada dos cartões com a
// rolagem é ligada depois, sobre a base da issue #11.
import { expect, type Locator, test } from '@playwright/test';
import { piorContrasteDoTexto } from './pixels';
import { exigirInteiroNaTela } from './visivel';

/** Leva o elemento ao meio da tela, sem rolagem suave. */
async function centralizar(alvo: Locator) {
  await alvo.evaluate((el) => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
}

// O estado parado é o do movimento reduzido.
test.use({ reducedMotion: 'reduce' });

test('R-15: o leitor de tela ouve Odontologia e depois Estética, cada uma com a frase e as três etapas', async ({
  page,
}) => {
  await page.goto('/');

  await expect(page.locator('#clinicas')).toMatchAriaSnapshot(`
    - region "Odontologia e estética, cada uma do seu jeito.":
      - /children: deep-equal
      - paragraph: Para a sua clínica
      - heading "Odontologia e estética, cada uma do seu jeito." [level=2]
      - list:
        - listitem:
          - heading "Odontologia" [level=3]
          - paragraph: Do orçamento ao retorno, sem perder ninguém no caminho.
          - list:
            - listitem: 1 Avaliação
            - listitem: 2 Tratamento em etapas
            - listitem: 3 Retorno de rotina
        - listitem:
          - heading "Estética" [level=3]
          - paragraph: Da avaliação ao cuidado em casa, sessão por sessão.
          - list:
            - listitem: 1 Avaliação
            - listitem: 2 Sessões
            - listitem: 3 Cuidados depois
  `);
});

test('R-15: as etapas são listas ordenadas', async ({ page }) => {
  await page.goto('/');

  await expect(page.locator('#clinicas ol > li')).toHaveCount(6);
});

test('R-15: no computador, os dois cartões ficam lado a lado, do mesmo tamanho', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await page.evaluate(() => document.fonts.ready);

  const odontologia = await page.locator('#clinicas .vidro').nth(0).boundingBox();
  const estetica = await page.locator('#clinicas .vidro').nth(1).boundingBox();

  expect(estetica?.y).toBe(odontologia?.y);
  expect(estetica?.x).toBeGreaterThan(odontologia?.x ?? 0);
  expect([estetica?.width, estetica?.height]).toEqual([420, odontologia?.height]);
  expect(odontologia?.width).toBe(420);
});

test('R-15: no celular, Odontologia fica em cima e Estética embaixo, do mesmo tamanho', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await page.evaluate(() => document.fonts.ready);

  const odontologia = await page.locator('#clinicas .vidro').nth(0).boundingBox();
  const estetica = await page.locator('#clinicas .vidro').nth(1).boundingBox();

  expect(estetica?.x).toBe(odontologia?.x);
  expect(estetica?.y).toBeGreaterThan((odontologia?.y ?? 0) + (odontologia?.height ?? 0));
  expect([estetica?.width, estetica?.height]).toEqual([350, odontologia?.height]);
  expect(odontologia?.width).toBe(350);
});

// Em 390 e 1440 px as duas frases ocupam as mesmas linhas, e as alturas coincidem sozinhas. Em 500 px, não: a de
// Odontologia ocupa uma linha a mais.
test('R-15: em 500 px, com frases de alturas diferentes, os dois cartões têm a mesma altura', async ({
  page,
}) => {
  await page.setViewportSize({ width: 500, height: 844 });
  await page.goto('/');
  await page.evaluate(() => document.fonts.ready);
  const alturas = (seletor: string) =>
    page
      .locator(seletor)
      .evaluateAll((els) => els.map((el) => Math.round(el.getBoundingClientRect().height)));

  expect(await alturas('#clinicas .vidro > p')).toEqual([48, 24]);
  expect(await alturas('#clinicas .vidro')).toEqual([303, 303]);
});

test.describe('com o JavaScript bloqueado', () => {
  test.use({ javaScriptEnabled: false });

  test('R-15: o título e os dois cartões aparecem inteiros', async ({ page }) => {
    await page.goto('/');
    const cartoes = page.locator('#clinicas .vidro');

    await centralizar(page.locator('#t-clinicas'));
    await exigirInteiroNaTela(page.locator('#t-clinicas'));
    await centralizar(cartoes.nth(0));
    await exigirInteiroNaTela(cartoes.nth(0));
    await centralizar(cartoes.nth(1));
    await exigirInteiroNaTela(cartoes.nth(1));
  });
});

// O axe não decide o contraste sobre o vidro. A conta é pixel a pixel, com o fundo real.
const TEXTOS: [string, string, number][] = [
  ['o rótulo', '#clinicas .rotulo', 4.5],
  ['o título', '#t-clinicas', 3],
  ['o nome da odontologia', '#clinicas .cartoes > li:nth-child(1) h3', 3],
  ['a frase da odontologia', '#clinicas .cartoes > li:nth-child(1) p', 4.5],
  ['a segunda etapa da odontologia', '#clinicas .cartoes > li:nth-child(1) ol > li:nth-child(2)', 4.5],
  ['o número da odontologia', '#clinicas .cartoes > li:nth-child(1) ol > li:nth-child(2) .numero', 4.5],
  ['o nome da estética', '#clinicas .cartoes > li:nth-child(2) h3', 3],
  ['a frase da estética', '#clinicas .cartoes > li:nth-child(2) p', 4.5],
  ['a segunda etapa da estética', '#clinicas .cartoes > li:nth-child(2) ol > li:nth-child(2)', 4.5],
  ['o número da estética', '#clinicas .cartoes > li:nth-child(2) ol > li:nth-child(2) .numero', 4.5],
];

for (const [nome, seletor, minimo] of TEXTOS) {
  test(`R-10: ${nome} passa de ${minimo}:1 sobre o fundo real, pixel a pixel`, async ({ page }) => {
    await page.goto('/');
    await page.evaluate(() => document.fonts.ready);
    await centralizar(page.locator(seletor));

    expect(await piorContrasteDoTexto(page, seletor)).toBeGreaterThanOrEqual(minimo);
  });
}
