// R-10 e R-13: o que vale para as três seções de leitura juntas (issue #16): axe, larguras, zoom de 200% e a
// passagem de cor entre vizinhas. O que é de cada uma fica em clinicas, como e perguntas.spec.ts.
import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test } from '@playwright/test';
import { corNoPonto } from './pixels';
import { esconderRede } from './rede';

// O estado parado é o do movimento reduzido.
test.use({ reducedMotion: 'reduce' });

async function abrirPerguntas(page: Page) {
  await page.locator('#perguntas details:nth-child(2) summary').click();
  await page.locator('#perguntas details:nth-child(3) summary').click();
  await expect(page.locator('#perguntas details[open]')).toHaveCount(3);
}

async function fecharPerguntas(page: Page) {
  await page.locator('#perguntas details:nth-child(1) summary').click();
  await expect(page.locator('#perguntas details[open]')).toHaveCount(0);
}

async function violacoesGraves(page: Page) {
  const resultado = await new AxeBuilder({ page })
    .include('#clinicas')
    .include('#como')
    .include('#perguntas')
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'])
    .analyze();
  return resultado.violations
    .filter((v) => v.impact === 'critical' || v.impact === 'serious')
    .map((v) => `${v.id} (${v.impact}): ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`);
}

/** Quanto a página pede além da largura da tela, com as três perguntas abertas. */
async function larguraQueSobra(page: Page, largura: number, altura: number) {
  await page.setViewportSize({ width: largura, height: altura });
  await page.goto('/');
  await page.evaluate(() => document.fonts.ready);
  await abrirPerguntas(page);
  return page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
}

/** Os textos com letras para fora do próprio cartão. Mede as letras: a caixa cabe mesmo quando a palavra vaza. */
async function foraDoCartao(page: Page) {
  return page.locator(':is(#clinicas, #como, #perguntas) .vidro').evaluateAll((cartoes) =>
    cartoes.flatMap((cartao) => {
      const caixa = cartao.getBoundingClientRect();
      return [...cartao.querySelectorAll('h3, p, summary, ol > li')]
        .filter((e) => {
          const letras = document.createRange();
          letras.selectNodeContents(e);
          const r = letras.getBoundingClientRect();
          return r.left < caixa.left || r.right > caixa.right || r.bottom > caixa.bottom;
        })
        .map((e) => e.textContent?.trim());
    }),
  );
}

/** Os cartões que passam da tela. O scrollWidth não os vê se a seção esconder o que transborda. */
async function cartoesForaDaTela(page: Page) {
  const cartoes = page.locator(':is(#clinicas, #como, #perguntas) .vidro');
  await expect(cartoes).toHaveCount(6);
  return cartoes.evaluateAll((els) =>
    els
      .filter((el) => el.getBoundingClientRect().left < 0 || el.getBoundingClientRect().right > innerWidth)
      .map((el) => el.textContent?.trim().replace(/\s+/g, ' ')),
  );
}

test('R-13: com as perguntas fechadas, as três seções não têm violação crítica nem séria', async ({
  page,
}) => {
  await page.goto('/');
  await fecharPerguntas(page);

  expect(await violacoesGraves(page)).toEqual([]);
});

test('R-13: com as perguntas abertas, as três seções não têm violação crítica nem séria', async ({
  page,
}) => {
  await page.goto('/');
  await abrirPerguntas(page);

  expect(await violacoesGraves(page)).toEqual([]);
});

test('R-13: em 320 px, a página não rola de lado e nada passa dos cartões', async ({ page }) => {
  expect(await larguraQueSobra(page, 320, 640)).toBe(0);
  expect(await cartoesForaDaTela(page)).toEqual([]);
  expect(await foraDoCartao(page)).toEqual([]);
});

test('R-13: em 768 px, a página não rola de lado e nada passa dos cartões', async ({ page }) => {
  expect(await larguraQueSobra(page, 768, 1024)).toBe(0);
  expect(await cartoesForaDaTela(page)).toEqual([]);
  expect(await foraDoCartao(page)).toEqual([]);
});

test('R-13: em 1024 px, a página não rola de lado e nada passa dos cartões', async ({ page }) => {
  expect(await larguraQueSobra(page, 1024, 768)).toBe(0);
  expect(await cartoesForaDaTela(page)).toEqual([]);
  expect(await foraDoCartao(page)).toEqual([]);
});

// Zoom de 200% numa tela de 1440 × 900: a página passa a ter metade da largura e da altura em CSS.
test('R-13: com zoom de 200%, a página não rola de lado e nada passa dos cartões', async ({ page }) => {
  expect(await larguraQueSobra(page, 720, 450)).toBe(0);
  expect(await cartoesForaDaTela(page)).toEqual([]);
  expect(await foraDoCartao(page)).toEqual([]);
});

test('R-13: com a letra do navegador em 24 px, em 768 px, nada passa dos cartões', async ({ page }) => {
  const sessao = await page.context().newCDPSession(page);
  await sessao.send('Page.enable');
  await sessao.send('Page.setFontSizes', { fontSizes: { standard: 24 } });

  await larguraQueSobra(page, 768, 1024);

  expect(await cartoesForaDaTela(page)).toEqual([]);
  expect(await foraDoCartao(page)).toEqual([]);
});

/** A cor logo acima e logo abaixo do começo da seção, a 4 px da borda, fora do conteúdo. */
async function coresNaDivisa(page: Page, seletor: string) {
  await page.goto('/');
  await esconderRede(page);
  await page.locator(seletor).evaluate((el) => {
    const topo = el.getBoundingClientRect().top + scrollY;
    scrollTo({ top: topo - innerHeight / 2, behavior: 'instant' });
  });
  const topo = await page.locator(seletor).evaluate((el) => Math.round(el.getBoundingClientRect().top));
  return [await corNoPonto(page, 4, topo - 2), await corNoPonto(page, 4, topo + 2)];
}

const PAPEL = ['rgb(247, 247, 245)', 'rgb(247, 247, 245)'];

test('R-10: das clínicas para os cases, o fundo é papel dos dois lados', async ({ page }) => {
  expect(await coresNaDivisa(page, '#cases')).toEqual(PAPEL);
});

test('R-10: dos cases para como trabalhamos, o fundo é papel dos dois lados', async ({ page }) => {
  expect(await coresNaDivisa(page, '#como')).toEqual(PAPEL);
});

test('R-10: de como trabalhamos para as perguntas, o fundo é papel dos dois lados', async ({ page }) => {
  expect(await coresNaDivisa(page, '#perguntas')).toEqual(PAPEL);
});

// A conversa começa no papel e logo desce para o céu: a 2 px do começo, a cor já pode ter mudado um nível.
test('R-10: das perguntas para a conversa, a cor do fundo passa sem corte', async ({ page }) => {
  const [acima, abaixo] = (await coresNaDivisa(page, '#conversa')).map((cor) =>
    (cor.match(/\d+/g) ?? []).map(Number),
  );

  expect(Math.max(...acima.map((canal, i) => Math.abs(canal - abaixo[i])))).toBeLessThanOrEqual(2);
});
