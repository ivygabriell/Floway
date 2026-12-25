// R-01: a abertura, parada (issue #7). Título, apoio, os dois chamados e o degradê, nas medidas da página
// inicial (processo/telas/design-system.md, "A página inicial"), como em R-01-abertura-inicio. A rede de luz,
// o anel e os cartões soltos chegam nas issues #12 e #13: o espaço do anel já fica reservado aqui.
import { expect, type Page, test } from '@playwright/test';
import { piorContrasteDoTexto } from './pixels';
import { exigirInteiroNaTela } from './visivel';

/** A caixa de um elemento e a altura do cabeçalho, para conferir que ele está inteiro na primeira tela. */
async function posicaoNaPrimeiraTela(page: Page, seletor: string) {
  return page.locator(seletor).evaluate((el) => {
    const caixa = el.getBoundingClientRect();
    const cabecalho = document.querySelector('header')?.getBoundingClientRect().bottom ?? 0;
    return {
      abaixoDoCabecalho: caixa.top >= cabecalho,
      acimaDoFimDaTela: caixa.bottom <= innerHeight,
      dentroNaLargura: caixa.left >= 0 && caixa.right <= innerWidth,
    };
  });
}

const INTEIRO = { abaixoDoCabecalho: true, acimaDoFimDaTela: true, dentroNaLargura: true };

test('R-01: o título é "Sua clínica, em fluxo."', async ({ page }) => {
  await page.goto('/');

  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Sua clínica, em fluxo.');
});

test('R-01: a frase de apoio diz o que a Floway faz', async ({ page }) => {
  await page.goto('/');

  await expect(page.locator('.abertura p')).toHaveText(
    'Sistemas, automações, apps e sites para estética e odontologia.',
  );
});

test('R-01: "Fale com a Floway" leva à conversa, e "Ver os cases", aos cases', async ({ page }) => {
  await page.goto('/');
  const abertura = page.locator('.abertura');

  await expect(abertura.getByRole('link', { name: 'Fale com a Floway' })).toHaveAttribute(
    'href',
    '#conversa',
  );
  await expect(abertura.getByRole('link', { name: 'Ver os cases' })).toHaveAttribute('href', '#cases');
});

test('R-01: "Fale com a Floway" é o principal, e "Ver os cases" fica sem o mesmo destaque', async ({
  page,
}) => {
  await page.goto('/');
  const abertura = page.locator('.abertura');

  await expect(abertura.getByRole('link', { name: 'Fale com a Floway' })).toHaveClass('botao');
  await expect(abertura.getByRole('link', { name: 'Ver os cases' })).toHaveClass('botao secundario');
});

test('R-01: o título fica em duas linhas, com "em fluxo." em azul', async ({ page }) => {
  await page.goto('/');
  const destaque = page.locator('h1 .destaque');

  await expect(destaque).toHaveText('em fluxo.');
  await expect(destaque).toHaveCSS('color', 'rgb(0, 47, 167)');
  await expect(destaque).toHaveCSS('display', 'block');
});

// O estilo de outra seção já vazou para cá uma vez, com uma classe de mesmo nome (PR #50): "em fluxo." virou um cartão.
test('R-01: "em fluxo." é só texto: sem fundo nem respiro, e com a altura de uma linha', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => document.fonts.ready);
  const destaque = page.locator('h1 .destaque');

  await expect(destaque).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  await expect(destaque).toHaveCSS('padding', '0px');
  await expect(destaque).toHaveCSS('margin', '0px');
  const { altura, linha } = await destaque.evaluate((el) => ({
    altura: el.getBoundingClientRect().height,
    linha: Number.parseFloat(getComputedStyle(el).lineHeight),
  }));
  expect(Math.abs(altura - linha)).toBeLessThan(1);
});

test('R-01: os chamados ficam logo abaixo do apoio, e o apoio, do título', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => document.fonts.ready);
  const caixa = (seletor: string) =>
    page.locator(seletor).evaluate((el) => {
      const r = el.getBoundingClientRect();
      return {
        alto: r.top,
        baixo: r.bottom,
        altura: r.height,
        linha: Number.parseFloat(getComputedStyle(el).lineHeight),
      };
    });
  const titulo = await caixa('h1');
  const apoio = await caixa('.abertura p');
  const chamados = await caixa('.abertura-acoes');

  expect(Math.abs(titulo.altura - 2 * titulo.linha)).toBeLessThan(1);
  expect(apoio.alto - titulo.baixo).toBeCloseTo(16, 0);
  expect(chamados.alto - apoio.baixo).toBeCloseTo(20, 0);
});

test('R-01: o título, o apoio e os dois chamados estão inteiros na primeira tela, em 390 × 844', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');

  await exigirInteiroNaTela(page.locator('h1'));
  await exigirInteiroNaTela(page.locator('.abertura p'));
  await exigirInteiroNaTela(page.locator('.abertura .botao:not(.secundario)'));
  await exigirInteiroNaTela(page.locator('.abertura .botao.secundario'));
  expect(await posicaoNaPrimeiraTela(page, 'h1')).toEqual(INTEIRO);
  expect(await posicaoNaPrimeiraTela(page, '.abertura p')).toEqual(INTEIRO);
  expect(await posicaoNaPrimeiraTela(page, '.abertura .botao:not(.secundario)')).toEqual(INTEIRO);
  expect(await posicaoNaPrimeiraTela(page, '.abertura .botao.secundario')).toEqual(INTEIRO);
});

test('R-01: o título, o apoio e os dois chamados estão inteiros na primeira tela, em 1440 × 900', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');

  await exigirInteiroNaTela(page.locator('h1'));
  await exigirInteiroNaTela(page.locator('.abertura p'));
  await exigirInteiroNaTela(page.locator('.abertura .botao:not(.secundario)'));
  await exigirInteiroNaTela(page.locator('.abertura .botao.secundario'));
  expect(await posicaoNaPrimeiraTela(page, 'h1')).toEqual(INTEIRO);
  expect(await posicaoNaPrimeiraTela(page, '.abertura p')).toEqual(INTEIRO);
  expect(await posicaoNaPrimeiraTela(page, '.abertura .botao:not(.secundario)')).toEqual(INTEIRO);
  expect(await posicaoNaPrimeiraTela(page, '.abertura .botao.secundario')).toEqual(INTEIRO);
});

test('R-01: o título tem 42 px no celular', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');

  await expect(page.locator('h1')).toHaveCSS('font-size', '42px');
});

test('R-01: o título tem 84 px no computador', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');

  await expect(page.locator('h1')).toHaveCSS('font-size', '84px');
});

test('R-01: o fundo da abertura é o degradê do céu ao papel e de volta ao céu', async ({ page }) => {
  await page.goto('/');

  await expect(page.locator('.abertura')).toHaveCSS(
    'background-image',
    'linear-gradient(rgb(217, 223, 236), rgb(247, 247, 245) 34%, rgb(247, 247, 245) 70%, rgb(217, 223, 236))',
  );
});

// O anel da #13 chega depois, por cima da abertura: a altura dela já é a final, para o texto não mudar de
// lugar quando ele chegar. É a do MVP: a tela, entre 600 e 820 px.
test('R-01: a abertura já reserva o espaço do anel, com 820 px em 390 × 844', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');

  expect(await page.locator('.abertura').evaluate((el) => el.getBoundingClientRect().height)).toBe(820);
});

test('R-01: numa tela baixa, a abertura não fica com menos de 600 px', async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 500 });
  await page.goto('/');

  expect(await page.locator('.abertura').evaluate((el) => el.getBoundingClientRect().height)).toBe(600);
});

test.describe('com o JavaScript bloqueado', () => {
  test.use({ javaScriptEnabled: false });

  test('R-01: o título, o apoio e os dois chamados continuam visíveis na primeira tela', async ({ page }) => {
    await page.goto('/');

    await exigirInteiroNaTela(page.locator('h1'));
    await exigirInteiroNaTela(page.locator('.abertura p'));
    await exigirInteiroNaTela(page.locator('.abertura').getByRole('link', { name: 'Fale com a Floway' }));
    await exigirInteiroNaTela(page.locator('.abertura').getByRole('link', { name: 'Ver os cases' }));
  });
});

// R-10: o axe não decide o contraste sobre o degradê. A conta é feita pixel a pixel, com o fundo real.
test('R-10: o título passa de 3:1 sobre o fundo real, pixel a pixel', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => document.fonts.ready);

  expect(await piorContrasteDoTexto(page, 'h1')).toBeGreaterThanOrEqual(3);
});

test('R-10: o "em fluxo." azul passa de 3:1 sobre o fundo real, pixel a pixel', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => document.fonts.ready);

  expect(await piorContrasteDoTexto(page, 'h1 .destaque')).toBeGreaterThanOrEqual(3);
});

test('R-10: a frase de apoio passa de 4,5:1 sobre o fundo real, pixel a pixel', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => document.fonts.ready);

  expect(await piorContrasteDoTexto(page, '.abertura p')).toBeGreaterThanOrEqual(4.5);
});

test('R-10: o texto de "Ver os cases" passa de 4,5:1 sobre o fundo real, pixel a pixel', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => document.fonts.ready);

  expect(await piorContrasteDoTexto(page, '.abertura .botao.secundario')).toBeGreaterThanOrEqual(4.5);
});

// R-13: sem rolagem lateral. A largura que a página pede (scrollWidth) não passa da tela: pega também texto
// sem quebra e pseudo-elemento. O overflow-x: clip do html corta a rolagem, mas não muda essa medida. Um
// enfeite recortado pelo próprio contêiner, como a rede (#12) e o anel (#13), não alarga a página e não conta.
async function larguraAMais(page: Page) {
  return page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
}

test('R-13: nada passa da largura da tela em 320 px', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto('/');
  await page.evaluate(() => document.fonts.ready);

  expect(await larguraAMais(page)).toBeLessThanOrEqual(0);
});

test('R-13: nada passa da largura da tela em 768 px', async ({ page }) => {
  await page.setViewportSize({ width: 768, height: 1024 });
  await page.goto('/');
  await page.evaluate(() => document.fonts.ready);

  expect(await larguraAMais(page)).toBeLessThanOrEqual(0);
});

test('R-13: nada passa da largura da tela em 1024 px', async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 768 });
  await page.goto('/');
  await page.evaluate(() => document.fonts.ready);

  expect(await larguraAMais(page)).toBeLessThanOrEqual(0);
});

// Zoom de 200% numa tela de 1440 × 900: a página passa a ter metade da largura e da altura em CSS.
test('R-13: nada passa da largura da tela com zoom de 200%, em 1440 × 900', async ({ page }) => {
  await page.setViewportSize({ width: 720, height: 450 });
  await page.goto('/');
  await page.evaluate(() => document.fonts.ready);

  expect(await larguraAMais(page)).toBeLessThanOrEqual(0);
});

test('R-13: com zoom de 200%, o título não fica atrás do cabeçalho', async ({ page }) => {
  await page.setViewportSize({ width: 720, height: 450 });
  await page.goto('/');

  expect((await posicaoNaPrimeiraTela(page, 'h1')).abaixoDoCabecalho).toBe(true);
});
