// R-04: os três cases, parados (issue #15). Rótulo, título e três projetos conceituais, cada um com a etiqueta
// "Conceito" e a frase que diz que não é de um cliente, como em R-04-cases-padrao. O primeiro traz a tela do app,
// desenhada em HTML e CSS. A chegada com a rolagem é ligada depois, sobre a base da issue #11.
import AxeBuilder from '@axe-core/playwright';
import { expect, type Locator, type Page, test } from '@playwright/test';
import { contrasteDoDesenho, piorContrasteDoTexto } from './pixels';
import { exigirInteiroNaTela } from './visivel';

const FRASE = 'Projeto conceitual, criado pela Floway. Não é de um cliente.';
const TELA_DO_APP = 'Tela do app: etapa 3 de 5, ajuste do alinhador, quinta às 14:00';

/** Leva o elemento ao meio da tela, sem rolagem suave. */
async function centralizar(alvo: Locator) {
  await alvo.evaluate((el) => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
}

/**
 * Exige que o texto seja visto por quem olha: inteiro na tela, com opacidade 1, sem nada por cima de nenhuma linha
 * e com letras que se distinguem do fundo ao lado. Um texto coberto, cortado por um ancestral ou da cor do fundo
 * passaria por toBeVisible.
 */
async function exigirLetrasNaTela(page: Page, seletor: string) {
  const alvo = page.locator(seletor);
  await centralizar(alvo);
  await exigirInteiroNaTela(alvo);
  const { cobertos, caixa } = await alvo.evaluate((el) => {
    const letras = document.createRange();
    letras.selectNodeContents(el);
    const r = letras.getBoundingClientRect();
    const pontos = [...letras.getClientRects()].flatMap((linha) => [
      [linha.left + 1, linha.top + linha.height / 2],
      [linha.left + linha.width / 2, linha.top + linha.height * 0.25],
      [linha.left + linha.width / 2, linha.top + linha.height * 0.75],
      [linha.right - 1, linha.top + linha.height / 2],
    ]);
    return {
      cobertos: pontos.filter(([x, y]) => !el.contains(document.elementFromPoint(x, y))).length,
      caixa: { x: r.x, y: r.y, width: r.width, height: r.height },
    };
  });
  expect(cobertos, 'pontos do texto com outra coisa por cima').toBe(0);
  const fundo = { x: caixa.x - 3, y: caixa.y + caixa.height / 2 };
  expect(await contrasteDoDesenho(page, caixa, fundo)).toBeGreaterThanOrEqual(4.5);
}

/**
 * A maior distância, em px, entre a caixa do elemento e a da tela aprovada: esquerda, topo contado do começo da
 * seção, largura e altura.
 */
async function distanciaDaTela(page: Page, seletor: string, aprovada: [number, number, number, number]) {
  return page.locator(seletor).evaluate((el, aprovada) => {
    const secao = document.querySelector('#cases')?.getBoundingClientRect();
    const r = el.getBoundingClientRect();
    const construida = [r.left, r.top - (secao?.top ?? 0), r.width, r.height];
    return Math.max(...construida.map((medida, i) => Math.abs(medida - aprovada[i])));
  }, aprovada);
}

async function abrir(page: Page) {
  await page.goto('/');
  await page.evaluate(() => document.fonts.ready);
}

// O estado parado é o do movimento reduzido.
test.use({ reducedMotion: 'reduce' });

test('R-04: o leitor de tela ouve os três cases, cada um com a etiqueta, o nome, o texto e a frase', async ({
  page,
}) => {
  await page.goto('/');

  await expect(page.locator('#cases')).toMatchAriaSnapshot(`
    - region "Três ideias para ver de perto.":
      - /children: deep-equal
      - paragraph: Cases
      - heading "Três ideias para ver de perto." [level=2]
      - list:
        - listitem:
          - paragraph: Conceito
          - heading "Sorriso em dia" [level=3]
          - paragraph: Odontologia. Um app em que a paciente acompanha o tratamento, da avaliação ao retorno.
          - paragraph: ${FRASE}
          - 'img "${TELA_DO_APP}"'
        - listitem:
          - paragraph: Conceito
          - heading "Espelho" [level=3]
          - paragraph: Estética. Um site que explica sem prometer.
          - paragraph: ${FRASE}
        - listitem:
          - paragraph: Conceito
          - heading "Véspera" [level=3]
          - paragraph: Automação. As consultas de amanhã, confirmadas.
          - paragraph: ${FRASE}
  `);
});

// O que o Chromium entrega de verdade ao leitor de tela: a figura é um nó só, sem nada dentro.
test('R-04: a tela do app é uma figura só, e o que está desenhado nela não é lido', async ({ page }) => {
  await page.goto('/');
  const sessao = await page.context().newCDPSession(page);
  const { nodes } = await sessao.send('Accessibility.getFullAXTree');
  const lidos = nodes.filter((no) => !no.ignored);
  const figura = lidos.find((no) => no.name?.value === TELA_DO_APP);
  const nomes = lidos.map((no) => no.name?.value);

  expect(figura?.role?.value).toBe('image');
  expect(nomes).toContain('Sorriso em dia');
  expect(nomes).not.toContain('Seu tratamento');
  expect(nomes).not.toContain('Molde');
});

test('R-04: a tela do app é desenhada em HTML e CSS, sem arquivo de imagem', async ({ page }) => {
  await page.goto('/');

  await expect(page.locator('#cases .case-app')).toHaveCount(1);
  await expect(page.locator('#cases').locator('img, svg, canvas, picture')).toHaveCount(0);
});

test('R-04: a tela do app mostra a etapa atual e os cinco passos do tratamento', async ({ page }) => {
  await page.goto('/');

  await expect(page.locator('#cases .case-app-etapa > *')).toHaveText([
    'Etapa 3 de 5',
    'Ajuste do alinhador',
    'Quinta, 14:00',
  ]);
  await expect(page.locator('#cases .case-app li')).toHaveText([
    '1 Avaliação',
    '2 Molde',
    '3 Ajuste',
    '4 Revisão',
    '5 Retorno',
  ]);
});

// Não há página de case nesta versão: nada recebe foco, clique nem a mãozinha do cursor.
test('R-04: nenhum case é link, e nada neles recebe foco', async ({ page }) => {
  await page.goto('/');

  await expect(page.locator('#cases li.case')).toHaveCount(3);
  await expect(page.locator('#cases').locator('a, button, summary, [tabindex], [onclick]')).toHaveCount(0);
});

test('R-04: com o mouse em cima, o case em destaque não muda nem ganha a mãozinha', async ({ page }) => {
  await abrir(page);
  const destaque = page.locator('#cases .case-principal');
  await centralizar(destaque);
  await page.mouse.move(0, 0);
  const antes = await destaque.screenshot();

  await destaque.hover({ position: { x: 12, y: 60 } });

  await expect(destaque).toHaveCSS('cursor', 'auto');
  expect((await destaque.screenshot()).equals(antes)).toBe(true);
});

// O caminho de cada case na lista.
const UM = '#cases .case:nth-child(1)';
const DOIS = '#cases .case:nth-child(2)';
const TRES = '#cases .case:nth-child(3)';
// [nome, seletor, contraste mínimo], para o contraste e para a leitura. O axe não vê texto coberto nem cortado.
const TEXTOS: [string, string, number][] = [
  ['o rótulo', '#cases .rotulo', 4.5],
  ['o título', '#t-cases', 3],
  ['a etiqueta do Sorriso em dia', `${UM} .case-etiqueta`, 4.5],
  ['o nome Sorriso em dia', `${UM} h3`, 3],
  ['o texto do Sorriso em dia', `${UM} h3 + p`, 4.5],
  ['a frase do Sorriso em dia', `${UM} .nota`, 4.5],
  ['a etiqueta do Espelho', `${DOIS} .case-etiqueta`, 4.5],
  ['o nome Espelho', `${DOIS} h3`, 3],
  ['o texto do Espelho', `${DOIS} h3 + p`, 4.5],
  ['a frase do Espelho', `${DOIS} .nota`, 4.5],
  ['a etiqueta do Véspera', `${TRES} .case-etiqueta`, 4.5],
  ['o nome Véspera', `${TRES} h3`, 3],
  ['o texto do Véspera', `${TRES} h3 + p`, 4.5],
  ['a frase do Véspera', `${TRES} .nota`, 4.5],
  ['no app, o título', '#cases .case-app-titulo', 4.5],
  ['no app, "Etapa 3 de 5"', '#cases .case-app-etapa > :nth-child(1)', 4.5],
  ['no app, "Ajuste do alinhador"', '#cases .case-app-etapa > :nth-child(2)', 4.5],
  ['no app, "Quinta, 14:00"', '#cases .case-app-etapa > :nth-child(3)', 4.5],
  ['no app, o número do passo feito', '#cases .case-app li:nth-child(1) > :nth-child(1)', 4.5],
  ['no app, o passo feito', '#cases .case-app li:nth-child(1) > :nth-child(2)', 4.5],
  ['no app, o número do passo atual', '#cases .case-app li:nth-child(3) > :nth-child(1)', 4.5],
  ['no app, o passo atual', '#cases .case-app li:nth-child(3) > :nth-child(2)', 4.5],
  ['no app, o número do passo que falta', '#cases .case-app li:nth-child(4) > :nth-child(1)', 4.5],
  ['no app, o passo que falta', '#cases .case-app li:nth-child(4) > :nth-child(2)', 4.5],
];

for (const [nome, seletor, minimo] of TEXTOS) {
  test(`R-10: ${nome} passa de ${minimo}:1 sobre o fundo real, pixel a pixel`, async ({ page }) => {
    await abrir(page);
    await centralizar(page.locator(seletor));

    expect(await piorContrasteDoTexto(page, seletor)).toBeGreaterThanOrEqual(minimo);
  });

  test(`R-04: ${nome} aparece inteiro, sem nada por cima`, async ({ page }) => {
    await abrir(page);

    await exigirLetrasNaTela(page, seletor);
  });
}

// No celular, a tela aprovada corta o aparelho no pé do cartão, depois do quarto passo.
test('R-04: no computador, o quinto passo do app aparece inteiro', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await abrir(page);

  await exigirLetrasNaTela(page, '#cases .case-app li:nth-child(5) > :nth-child(2)');
});

test.describe('sem mouse e com o JavaScript bloqueado', () => {
  test.use({ javaScriptEnabled: false, hasTouch: true, reducedMotion: 'no-preference' });

  test('R-04: os três cases aparecem, com a etiqueta e a frase', async ({ page }) => {
    await page.goto('/');

    await exigirLetrasNaTela(page, `${UM} .case-etiqueta`);
    await exigirLetrasNaTela(page, `${UM} .nota`);
    await exigirLetrasNaTela(page, `${DOIS} .case-etiqueta`);
    await exigirLetrasNaTela(page, `${DOIS} .nota`);
    await exigirLetrasNaTela(page, `${TRES} .case-etiqueta`);
    await exigirLetrasNaTela(page, `${TRES} .nota`);
  });
});

test('R-04: sem a figura do app, o cartão continua inteiro, com todos os textos', async ({ page }) => {
  await abrir(page);
  await page.locator('#cases .case-app').evaluate((el) => el.remove());
  const destaque = page.locator('#cases .case-principal');
  await centralizar(destaque);

  await exigirInteiroNaTela(destaque);
  await exigirLetrasNaTela(page, `${UM} .case-etiqueta`);
  await exigirLetrasNaTela(page, `${UM} h3`);
  await exigirLetrasNaTela(page, `${UM} h3 + p`);
  await exigirLetrasNaTela(page, `${UM} .nota`);
});

// As medidas saem das capturas R-04-cases-padrao. A folga é a do arredondamento das linhas de texto no desenho: até
// 3 px na página do celular, que é mais longa, e na altura da seção.
test('R-04: no computador, a seção tem as medidas da tela aprovada', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await abrir(page);

  expect(await distanciaDaTela(page, '#cases', [0, 0, 1440, 726])).toBeLessThanOrEqual(3);
  expect(await distanciaDaTela(page, UM, [200, 168, 1040, 340])).toBeLessThanOrEqual(2);
  expect(await distanciaDaTela(page, '#cases .case-app', [876, 156, 210, 355])).toBeLessThanOrEqual(2);
  expect(await distanciaDaTela(page, DOIS, [200, 540, 508, 122])).toBeLessThanOrEqual(2);
  expect(await distanciaDaTela(page, TRES, [732, 540, 508, 122])).toBeLessThanOrEqual(2);
});

test('R-04: no celular, a seção tem as medidas da tela aprovada, com o aparelho cortado no pé do cartão', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await abrir(page);

  expect(await distanciaDaTela(page, '#cases', [0, 0, 390, 1110])).toBeLessThanOrEqual(3);
  expect(await distanciaDaTela(page, UM, [20, 167, 350, 574])).toBeLessThanOrEqual(3);
  expect(await distanciaDaTela(page, '#cases .case-app', [90, 431, 210, 355])).toBeLessThanOrEqual(2);
  expect(await distanciaDaTela(page, DOIS, [20, 773, 350, 122])).toBeLessThanOrEqual(2);
  expect(await distanciaDaTela(page, TRES, [20, 920, 350, 146])).toBeLessThanOrEqual(3);
  // O quinto passo existe, e o pé do cartão o esconde, como na captura.
  await centralizar(page.locator('#cases .case-app li:nth-child(4)'));
  await expect(page.locator('#cases .case-app li:nth-child(4)')).toBeInViewport({ ratio: 1 });
  await expect(page.locator('#cases .case-app li:nth-child(5)')).not.toBeInViewport();
});

/** Os textos com letras para fora do próprio case ou da tela do app. Mede as letras: a caixa cabe mesmo quando a palavra vaza. */
async function letrasFora(page: Page, largura: number, altura: number) {
  await page.setViewportSize({ width: largura, height: altura });
  await abrir(page);
  await expect(page.locator('#cases .case')).toHaveCount(3);
  return page.locator('#cases :is(.case, .case-app, .case-app-etapa)').evaluateAll((caixas) =>
    caixas.flatMap((el) => {
      const caixa = el.getBoundingClientRect();
      return [...el.querySelectorAll('h3, p, span')]
        .filter((texto) => {
          const letras = document.createRange();
          letras.selectNodeContents(texto);
          const r = letras.getBoundingClientRect();
          return r.left < Math.max(0, caixa.left) || r.right > Math.min(innerWidth, caixa.right);
        })
        .map((texto) => texto.textContent);
    }),
  );
}

const larguraAMais = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - innerWidth);

test('R-13: em 320 px, a página não rola de lado e nenhum texto dos cases sai da caixa', async ({ page }) => {
  expect(await letrasFora(page, 320, 640)).toEqual([]);
  expect(await larguraAMais(page)).toBe(0);
});

test('R-13: em 768 px, a página não rola de lado e nenhum texto dos cases sai da caixa', async ({ page }) => {
  expect(await letrasFora(page, 768, 1024)).toEqual([]);
  expect(await larguraAMais(page)).toBe(0);
});

test('R-13: em 1024 px, a página não rola de lado e nenhum texto dos cases sai da caixa', async ({
  page,
}) => {
  expect(await letrasFora(page, 1024, 768)).toEqual([]);
  expect(await larguraAMais(page)).toBe(0);
});

// Zoom de 200% numa tela de 1440 × 900: a página passa a ter metade da largura e da altura em CSS.
test('R-13: com zoom de 200%, a página não rola de lado e nenhum texto dos cases sai da caixa', async ({
  page,
}) => {
  expect(await letrasFora(page, 720, 450)).toEqual([]);
  expect(await larguraAMais(page)).toBe(0);
});

test('R-13: os cases não têm violação crítica nem séria no axe', async ({ page }) => {
  await abrir(page);
  const resultado = await new AxeBuilder({ page })
    .include('#cases')
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'])
    .analyze();

  expect(
    resultado.violations.filter((v) => v.impact === 'critical' || v.impact === 'serious').map((v) => v.id),
  ).toEqual([]);
});

/** O contraste do contorno esquerdo do elemento com o que está logo fora dele, na metade da altura. */
async function contornoEsquerdo(page: Page, seletor: string) {
  await centralizar(page.locator(seletor));
  const caixa = await page.locator(seletor).boundingBox();
  if (!caixa) throw new Error(`${seletor} não está na página`);
  const y = Math.round(caixa.y + caixa.height / 2);
  const x = Math.round(caixa.x);
  return contrasteDoDesenho(page, { x: x - 1, y, width: 3, height: 1 }, { x: x - 4, y });
}

// Com cores forçadas, o navegador tira os fundos: o que separa uma parte da outra é o contorno.
test('R-13: com cores forçadas, o cartão, o aparelho, a etapa e a etiqueta têm contorno', async ({
  page,
}) => {
  await page.emulateMedia({ forcedColors: 'active' });
  await abrir(page);

  expect(await contornoEsquerdo(page, '#cases .case-principal')).toBeGreaterThanOrEqual(3);
  expect(await contornoEsquerdo(page, '#cases .case-app')).toBeGreaterThanOrEqual(3);
  expect(await contornoEsquerdo(page, '#cases .case-app-etapa')).toBeGreaterThanOrEqual(3);
  expect(await contornoEsquerdo(page, `${DOIS} .case-etiqueta`)).toBeGreaterThanOrEqual(3);
});

test('R-13: na impressão, nenhum case é partido entre duas páginas, e o app sai com as cores dele', async ({
  page,
}) => {
  await page.emulateMedia({ media: 'print' });
  await abrir(page);

  await expect(page.locator(UM)).toHaveCSS('break-inside', 'avoid');
  await expect(page.locator(DOIS)).toHaveCSS('break-inside', 'avoid');
  await expect(page.locator(TRES)).toHaveCSS('break-inside', 'avoid');
  await expect(page.locator('#cases .case-app-etapa')).toHaveCSS('print-color-adjust', 'exact');
  await exigirLetrasNaTela(page, `${UM} .nota`);
});

// O navegador não parte o cartão, mas parte o que passa dele: a ponta de cima do aparelho ficava na página anterior.
test('R-13: na impressão em duas colunas, o aparelho cabe inteiro dentro do cartão', async ({ page }) => {
  await page.setViewportSize({ width: 794, height: 1123 });
  await page.emulateMedia({ media: 'print' });
  await abrir(page);

  const cartao = await page.locator(UM).boundingBox();
  const aparelho = await page.locator('#cases .case-app').boundingBox();
  if (!cartao || !aparelho) throw new Error('o cartão ou o aparelho não está na página');

  expect(aparelho.y).toBeGreaterThanOrEqual(cartao.y);
  expect(aparelho.y + aparelho.height).toBeLessThanOrEqual(cartao.y + cartao.height);
});
