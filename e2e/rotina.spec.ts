// R-02: a rotina da clínica, parada (issue #8). Rótulo, título e os três cartões de vidro, como em
// R-02-rotina-padrao. Cada cartão tem uma cena pequena, desenhada em HTML e CSS, que é enfeite: o leitor de
// tela ouve só a tarefa e o que muda no dia. A subida dos cartões com a rolagem está em rolagem.spec.ts.
import { expect, type Locator, type Page, test } from '@playwright/test';
import { corNoPonto, piorContrasteDoTexto } from './pixels';
import { esconderRede } from './rede';
import { exigirInteiroNaTela } from './visivel';

/** Leva o elemento ao meio da tela, sem rolagem suave: rolar o mínimo pode deixá-lo cortado por um subpixel. */
async function centralizar(alvo: Locator) {
  await alvo.evaluate((el) => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
}

/**
 * A maior diferença de cor, no canal que mais muda, entre pixels vizinhos de 2 px acima a 1 px abaixo do começo
 * de uma seção: pega o degrau de cor e também uma linha de 1 px bem na divisa.
 */
async function saltoDeCorNoComeco(page: Page, seletor: string) {
  await esconderRede(page);
  await page.evaluate(async (seletor) => {
    const secao = document.querySelector(seletor);
    if (!secao) return;
    const y = secao.getBoundingClientRect().top + scrollY;
    scrollTo({ top: y - innerHeight / 2, behavior: 'instant' });
    await new Promise((pronto) => requestAnimationFrame(() => requestAnimationFrame(pronto)));
  }, seletor);
  const topo = await page.locator(seletor).evaluate((el) => Math.round(el.getBoundingClientRect().top));
  // A 4 px da borda esquerda, fora do conteúdo: a margem lateral nunca tem menos de 20 px.
  const canais = (cor: string) => (cor.match(/\d+/g) ?? []).map(Number);
  const cores = [
    canais(await corNoPonto(page, 4, topo - 2)),
    canais(await corNoPonto(page, 4, topo - 1)),
    canais(await corNoPonto(page, 4, topo)),
    canais(await corNoPonto(page, 4, topo + 1)),
  ];
  const diferenca = (a: number[], b: number[]) => Math.max(...a.map((c, i) => Math.abs(c - b[i])));
  return Math.max(
    diferenca(cores[0], cores[1]),
    diferenca(cores[1], cores[2]),
    diferenca(cores[2], cores[3]),
    diferenca(cores[0], cores[3]),
  );
}

test('R-02: o leitor de tela ouve o rótulo, o título e, em cada cartão, só a tarefa e o que muda no dia', async ({
  page,
}) => {
  await page.goto('/');

  await expect(page.locator('#rotina')).toMatchAriaSnapshot(`
    - region "A recepção faz muita coisa que ninguém vê.":
      - /children: deep-equal
      - paragraph: A rotina da clínica
      - heading "A recepção faz muita coisa que ninguém vê." [level=2]
      - list:
        - listitem:
          - heading "Confirmar consultas" [level=3]
          - paragraph: O lembrete sai na véspera, e a agenda mostra quem confirmou.
        - listitem:
          - heading "Responder mensagens" [level=3]
          - paragraph: O que se repete já tem resposta. O que é delicado chega a você.
        - listitem:
          - heading "Organizar a agenda" [level=3]
          - paragraph: Uma agenda só, igual para a recepção e para quem atende.
  `);
});

test('R-02: as três cenas são enfeite, escondidas do leitor de tela e desenhadas sem imagem', async ({
  page,
}) => {
  await page.goto('/');
  const cenas = page.locator('#rotina li .cena');

  await expect(cenas).toHaveCount(3);
  await expect(cenas.nth(0)).toHaveAttribute('aria-hidden', 'true');
  await expect(cenas.nth(1)).toHaveAttribute('aria-hidden', 'true');
  await expect(cenas.nth(2)).toHaveAttribute('aria-hidden', 'true');
  await expect(page.locator('#rotina').locator('img, svg, canvas, picture')).toHaveCount(0);
});

test('R-02: as cenas mostram a consulta confirmada, a pergunta e a agenda, como na tela aprovada', async ({
  page,
}) => {
  await page.goto('/');
  const cenas = page.locator('#rotina li .cena');

  await expect(cenas.nth(0)).toHaveText(['14:00 Confirmada'], { useInnerText: true });
  await expect(cenas.nth(1)).toHaveText('Vocês fazem clareamento?');
  await expect(cenas.nth(2)).toHaveText(['09:00 Limpeza\n10:30 Retorno'], { useInnerText: true });
});

test('R-02: nenhum texto da rotina usa palavra da lista "Evitamos" do design system', async ({ page }) => {
  await page.goto('/');

  const texto = (await page.locator('#rotina').textContent()) ?? '';

  expect(texto).not.toMatch(
    /\b(lead|cliente final|solução|disruptiv\w*|revolucionári\w*|hack|potencializ\w*)\b/i,
  );
});

test('R-02: os cartões são de vidro: papel a 62%, com desfoque de 16 px', async ({ page }) => {
  await page.goto('/');
  const cartao = page.locator('#rotina li').first();

  await expect(cartao).toHaveCSS('background-color', 'rgba(247, 247, 245, 0.62)');
  await expect(cartao).toHaveCSS('backdrop-filter', 'blur(16px)');
});

// O estado parado é o do movimento reduzido: a subida dos cartões da #11 não entra nestas medidas.
test.describe('a disposição, parada, com movimento reduzido', () => {
  test.use({ reducedMotion: 'reduce' });

  test('R-02: no computador, os três cartões ficam lado a lado', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');

    const topos = await page
      .locator('#rotina li')
      .evaluateAll((cartoes) => cartoes.map((c) => Math.round(c.getBoundingClientRect().top)));

    expect(new Set(topos).size).toBe(1);
  });

  test('R-02: no celular, os três cartões ficam um embaixo do outro', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');

    const esquerdas = await page
      .locator('#rotina li')
      .evaluateAll((cartoes) => cartoes.map((c) => Math.round(c.getBoundingClientRect().left)));

    expect(esquerdas).toEqual([20, 20, 20]);
  });
});

test('R-02: o título da rotina tem 48 px no computador', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');

  await expect(page.locator('#t-rotina')).toHaveCSS('font-size', '48px');
});

test('R-02: o título da rotina tem 30 px no celular', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');

  await expect(page.locator('#t-rotina')).toHaveCSS('font-size', '30px');
});

// O degradê da abertura continua: ela termina no céu, e a rotina começa nele e desce ao papel.
test('R-02: o fundo da rotina desce do céu ao papel', async ({ page }) => {
  await page.goto('/');

  await expect(page.locator('#rotina')).toHaveCSS(
    'background-image',
    'linear-gradient(rgb(217, 223, 236), rgb(247, 247, 245) 40%)',
  );
});

test('R-10: da abertura para a rotina, a cor do fundo passa sem corte', async ({ page }) => {
  await page.goto('/');

  expect(await saltoDeCorNoComeco(page, '#rotina')).toBeLessThanOrEqual(2);
});

test.describe('com o JavaScript bloqueado', () => {
  test.use({ javaScriptEnabled: false });

  test('R-02: o rótulo e o título aparecem inteiros', async ({ page }) => {
    await page.goto('/');

    await centralizar(page.locator('#t-rotina'));
    await exigirInteiroNaTela(page.locator('#rotina .rotulo'));
    await exigirInteiroNaTela(page.locator('#t-rotina'));
  });

  test('R-02: os três cartões aparecem inteiros, com as tarefas', async ({ page }) => {
    await page.goto('/');
    const cartoes = page.locator('#rotina li');

    await centralizar(cartoes.nth(0));
    await exigirInteiroNaTela(cartoes.nth(0));
    await centralizar(cartoes.nth(1));
    await exigirInteiroNaTela(cartoes.nth(1));
    await centralizar(cartoes.nth(2));
    await exigirInteiroNaTela(cartoes.nth(2));
    await exigirInteiroNaTela(cartoes.nth(0).locator('h3'));
    await exigirInteiroNaTela(cartoes.nth(1).locator('h3'));
    await exigirInteiroNaTela(cartoes.nth(2).locator('h3'));
  });
});

// O axe não decide o contraste sobre o degradê e o vidro. A conta é pixel a pixel, com o fundo real.
const TEXTOS: [string, string, number][] = [
  ['o rótulo', '#rotina .rotulo', 4.5],
  ['o título', '#t-rotina', 3],
  ['a primeira tarefa', '#rotina li:nth-child(1) h3', 4.5],
  ['o que muda no primeiro cartão', '#rotina li:nth-child(1) p', 4.5],
  ['a segunda tarefa', '#rotina li:nth-child(2) h3', 4.5],
  ['o que muda no segundo cartão', '#rotina li:nth-child(2) p', 4.5],
  ['a terceira tarefa', '#rotina li:nth-child(3) h3', 4.5],
  ['o que muda no terceiro cartão', '#rotina li:nth-child(3) p', 4.5],
];

test.describe('o contraste, parada, com movimento reduzido', () => {
  test.use({ reducedMotion: 'reduce' });

  for (const [nome, seletor, minimo] of TEXTOS) {
    test(`R-10: ${nome} da rotina passa de ${minimo}:1 sobre o fundo real, pixel a pixel`, async ({
      page,
    }) => {
      await page.goto('/');
      await page.evaluate(() => document.fonts.ready);
      await page.locator(seletor).scrollIntoViewIfNeeded();

      expect(await piorContrasteDoTexto(page, seletor)).toBeGreaterThanOrEqual(minimo);
    });
  }
});

// Revisão do PR #31: com a fonte padrão do navegador maior, a cena cresce junto e não invade a tarefa.
test('R-13: com a fonte do navegador em 24 px, a agenda da cena não invade "Organizar a agenda"', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  // Parada: no meio da chegada, o giro do cartão muda as caixas que o teste compara (issue #11).
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const sessao = await page.context().newCDPSession(page);
  await sessao.send('Page.enable');
  await sessao.send('Page.setFontSizes', { fontSizes: { standard: 24 } });
  await page.goto('/');
  await page.evaluate(() => document.fonts.ready);
  const cartao = page.locator('#rotina li').nth(2);

  const fimDaAgenda = await cartao.locator('.agenda').evaluate((el) => el.getBoundingClientRect().bottom);
  const topoDaTarefa = await cartao.locator('h3').evaluate((el) => el.getBoundingClientRect().top);

  expect(fimDaAgenda).toBeLessThanOrEqual(topoDaTarefa);
});
