// R-03: os seis serviços, parados (issue #8). É o estado de movimento reduzido do design system
// (R-13-servicos-movimento-reduzido): rótulo e os seis em grade, cada um com o nome e o painel azul, que traz
// o exemplo, com a etiqueta "Exemplo", e a frase do que resolve. A cena presa em que os seis acendem um por
// vez, sobre este mesmo HTML, está em cena.spec.ts.
// O leitor de tela ouve o exemplo: ele é parte do R-03 (um exemplo de clínica em cada serviço), e só os
// textos dele dizem de que clínica é. Cada exemplo é uma figura com a legenda "Exemplo"; o que imita um botão
// ("Ver", "Conhecer") fica escondido dele, porque não é um controle.
import { expect, type Locator, type Page, test } from '@playwright/test';
import { corNoPonto, piorContrasteDoTexto } from './pixels';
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

/** O topo e a esquerda de cada serviço, arredondados. */
async function posicoes(page: Page) {
  return page
    .locator('#servicos li:has(> h3)')
    .evaluateAll((itens) =>
      itens.map((i) => [
        Math.round(i.getBoundingClientRect().top),
        Math.round(i.getBoundingClientRect().left),
      ]),
    );
}

test('R-03: o leitor de tela ouve o rótulo e, em cada serviço, o nome, o exemplo e a frase', async ({
  page,
}) => {
  await page.goto('/');

  await expect(page.locator('#servicos')).toMatchAriaSnapshot(`
    - region "O que a Floway faz":
      - /children: deep-equal
      - heading "O que a Floway faz" [level=2]
      - list:
        - listitem:
          - heading "IA" [level=3]
          - figure "Exemplo":
            - text: Exemplo
            - paragraph: Vocês fazem clareamento?
            - paragraph: Fazemos, sim. Quer marcar?
          - paragraph: Responde as dúvidas de sempre.
        - listitem:
          - heading "Automações" [level=3]
          - figure "Exemplo":
            - text: Exemplo
            - paragraph: Consulta marcada Segunda
            - paragraph: Lembrete enviado Quarta
            - paragraph: Presença confirmada Quinta
          - paragraph: Lembrete, confirmação e retorno saem sozinhos, na hora certa.
        - listitem:
          - heading "Sistemas Web" [level=3]
          - figure "Exemplo":
            - text: Exemplo
            - paragraph: 09:00 Limpeza
            - paragraph: 10:30 Avaliação
            - paragraph: 14:00 Retorno
          - paragraph: Agenda, fichas e retornos no mesmo lugar.
        - listitem:
          - heading "Apps mobile" [level=3]
          - figure "Exemplo":
            - text: Exemplo
            - paragraph: Limpeza de pele
            - paragraph: Próxima sessão Quinta, 14:00
            - paragraph: Cuidados em casa
          - paragraph: A consulta no celular de quem vem.
        - listitem:
          - heading "SaaS" [level=3]
          - figure "Exemplo":
            - text: Exemplo
            - paragraph: Recepção Entrou
            - paragraph: Dentista Entrou
            - paragraph: Mesma agenda Em dia
          - paragraph: Um sistema por assinatura, sem instalar nada.
        - listitem:
          - heading "Sites" [level=3]
          - figure "Exemplo":
            - text: Exemplo
            - paragraph: Estética
            - paragraph: Sua pele, no seu tempo.
          - paragraph: Quem procura a clínica entende e marca.
  `);
});

test('R-03: "SaaS" vem explicado em palavras simples', async ({ page }) => {
  await page.goto('/');
  const saas = page.locator('#servicos li').filter({ has: page.getByRole('heading', { name: 'SaaS' }) });

  await expect(saas.locator('.painel > p')).toHaveText('Um sistema por assinatura, sem instalar nada.');
});

test('R-03: há pelo menos dois exemplos de odontologia e dois de estética', async ({ page }) => {
  await page.goto('/');
  const exemplos = page.locator('#servicos figure');

  await expect(exemplos.filter({ hasText: 'clareamento' })).toHaveCount(1);
  await expect(exemplos.filter({ hasText: 'Dentista' })).toHaveCount(1);
  await expect(exemplos.filter({ hasText: 'Limpeza de pele' })).toHaveCount(1);
  await expect(exemplos.filter({ hasText: 'Estética' })).toHaveCount(1);
});

test('R-03: os seis exemplos levam a etiqueta "Exemplo", na tela', async ({ page }) => {
  await page.goto('/');
  const etiquetas = page.locator('#servicos figcaption');

  await expect(etiquetas).toHaveText(['Exemplo', 'Exemplo', 'Exemplo', 'Exemplo', 'Exemplo', 'Exemplo']);
  await expect(etiquetas.first()).toHaveCSS('font-family', '"Geist Mono", ui-monospace, monospace');
  await expect(etiquetas.first()).toHaveCSS('text-transform', 'uppercase');
});

// "Ver" e "Conhecer" imitam botões: ficam na tela, com estes textos, e escondidos do leitor de tela.
test('R-03: o app de exemplo mostra "Ver", escondido do leitor de tela', async ({ page }) => {
  await page.goto('/');
  const ver = page.locator('#servicos li:nth-child(4) .linha:last-child [aria-hidden="true"]');

  await expect(ver).toHaveText('Ver');
});

test('R-03: o site de exemplo mostra "Conhecer", escondido do leitor de tela', async ({ page }) => {
  await page.goto('/');
  const conhecer = page.locator('#servicos .site .mini');

  await expect(conhecer).toHaveText('Conhecer');
  await expect(conhecer).toHaveAttribute('aria-hidden', 'true');
});

test('R-03: os exemplos são desenhados em HTML e CSS, sem imagem', async ({ page }) => {
  await page.goto('/');

  await expect(page.locator('#servicos').locator('img, svg, canvas, picture')).toHaveCount(0);
});

test('R-03: o painel é azul a 90%, com desfoque de 14 px e raio de 22 px', async ({ page }) => {
  await page.goto('/');
  const painel = page.locator('#servicos .painel').first();

  await expect(painel).toHaveCSS('background-color', 'rgba(0, 47, 167, 0.9)');
  await expect(painel).toHaveCSS('backdrop-filter', 'blur(14px)');
  await expect(painel).toHaveCSS('border-radius', '22px');
});

test('R-03: com menos transparência, o painel vira azul sólido', async ({ page }) => {
  // O Playwright ainda não emula prefers-reduced-transparency: o Chromium emula pelo protocolo dele.
  const sessao = await page.context().newCDPSession(page);
  await sessao.send('Emulation.setEmulatedMedia', {
    features: [{ name: 'prefers-reduced-transparency', value: 'reduce' }],
  });
  await page.goto('/');
  const painel = page.locator('#servicos .painel').first();

  await expect(painel).toHaveCSS('background-color', 'rgb(0, 47, 167)');
  await expect(painel).toHaveCSS('backdrop-filter', 'none');
});

test('R-03: na grade, o nome do serviço é azul, em 32 px', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  const nome = page.locator('#servicos h3').first();

  await expect(nome).toHaveCSS('color', 'rgb(0, 47, 167)');
  await expect(nome).toHaveCSS('font-size', '32px');
});

// A grade é o estado do movimento reduzido: a cena presa da #14 só vale com movimento, e não entra aqui.
test.describe('a disposição em grade, com movimento reduzido', () => {
  test.use({ reducedMotion: 'reduce' });

  test('R-03: no computador, os seis ficam numa grade de três colunas', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');

    const [a, b, c, d, e, f] = await posicoes(page);

    expect([a[0], b[0], c[0]]).toEqual([a[0], a[0], a[0]]);
    expect([d[0], e[0], f[0]]).toEqual([d[0], d[0], d[0]]);
    expect([d[1], e[1], f[1]]).toEqual([a[1], b[1], c[1]]);
    expect(d[0]).toBeGreaterThan(a[0]);
  });

  test('R-03: em 768 px, os seis ficam numa grade de duas colunas', async ({ page }) => {
    await page.setViewportSize({ width: 768, height: 1024 });
    await page.goto('/');

    const [a, b, c, d] = await posicoes(page);

    expect(b[0]).toBe(a[0]);
    expect(c[1]).toBe(a[1]);
    expect(d[0]).toBe(c[0]);
    expect(c[0]).toBeGreaterThan(a[0]);
  });

  test('R-03: no celular, os seis ficam numa coluna só', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');

    const esquerdas = (await posicoes(page)).map(([, esquerda]) => esquerda);

    expect(esquerdas).toEqual([20, 20, 20, 20, 20, 20]);
  });
});

test('R-03: o fundo dos serviços vai do papel ao céu e volta ao papel', async ({ page }) => {
  await page.goto('/');

  await expect(page.locator('#servicos')).toHaveCSS(
    'background-image',
    'linear-gradient(rgb(247, 247, 245), rgb(217, 223, 236) 34%, rgb(217, 223, 236) 70%, rgb(247, 247, 245))',
  );
});

test('R-10: da rotina para os serviços, a cor do fundo passa sem corte', async ({ page }) => {
  await page.goto('/');

  expect(await saltoDeCorNoComeco(page, '#servicos')).toBeLessThanOrEqual(2);
});

test('R-10: dos serviços para as clínicas, a cor do fundo passa sem corte', async ({ page }) => {
  await page.goto('/');

  expect(await saltoDeCorNoComeco(page, '#clinicas')).toBeLessThanOrEqual(2);
});

test.describe('sem mouse e sem animação', () => {
  test.use({ hasTouch: true });

  test('R-13: com movimento reduzido, os seis aparecem inteiros, sem passar o mouse', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    const servicos = page.locator('#servicos li:has(> h3)');

    await centralizar(servicos.nth(0));
    await exigirInteiroNaTela(servicos.nth(0));
    await centralizar(servicos.nth(1));
    await exigirInteiroNaTela(servicos.nth(1));
    await centralizar(servicos.nth(2));
    await exigirInteiroNaTela(servicos.nth(2));
    await centralizar(servicos.nth(3));
    await exigirInteiroNaTela(servicos.nth(3));
    await centralizar(servicos.nth(4));
    await exigirInteiroNaTela(servicos.nth(4));
    await centralizar(servicos.nth(5));
    await exigirInteiroNaTela(servicos.nth(5));
  });
});

test.describe('com o JavaScript bloqueado', () => {
  test.use({ javaScriptEnabled: false });

  test('R-03: os seis aparecem inteiros', async ({ page }) => {
    await page.goto('/');
    const servicos = page.locator('#servicos li:has(> h3)');

    await centralizar(servicos.nth(0));
    await exigirInteiroNaTela(servicos.nth(0));
    await centralizar(servicos.nth(1));
    await exigirInteiroNaTela(servicos.nth(1));
    await centralizar(servicos.nth(2));
    await exigirInteiroNaTela(servicos.nth(2));
    await centralizar(servicos.nth(3));
    await exigirInteiroNaTela(servicos.nth(3));
    await centralizar(servicos.nth(4));
    await exigirInteiroNaTela(servicos.nth(4));
    await centralizar(servicos.nth(5));
    await exigirInteiroNaTela(servicos.nth(5));
  });
});

// O axe não decide o contraste sobre o degradê e dentro do painel translúcido. A conta é pixel a pixel, com o
// fundo real. Cada texto da cena entra, porque o leitor de tela e quem olha leem os mesmos.
const TEXTOS: [string, string, number][] = [
  ['o rótulo', '#t-servicos', 4.5],
  ['o nome do serviço', '#servicos li:nth-child(2) > h3', 3],
  ['a etiqueta "Exemplo" da IA', '#servicos li:nth-child(1) figcaption', 4.5],
  ['a etiqueta "Exemplo" das Automações', '#servicos li:nth-child(2) figcaption', 4.5],
  ['a etiqueta "Exemplo" dos Sistemas Web', '#servicos li:nth-child(3) figcaption', 4.5],
  ['a etiqueta "Exemplo" dos Apps mobile', '#servicos li:nth-child(4) figcaption', 4.5],
  ['a etiqueta "Exemplo" do SaaS', '#servicos li:nth-child(5) figcaption', 4.5],
  ['a etiqueta "Exemplo" dos Sites', '#servicos li:nth-child(6) figcaption', 4.5],
  ['a frase da IA', '#servicos li:nth-child(1) .painel > p', 4.5],
  ['a frase das Automações', '#servicos li:nth-child(2) .painel > p', 4.5],
  ['a frase dos Sistemas Web', '#servicos li:nth-child(3) .painel > p', 4.5],
  ['a frase dos Apps mobile', '#servicos li:nth-child(4) .painel > p', 4.5],
  ['a frase do SaaS', '#servicos li:nth-child(5) .painel > p', 4.5],
  ['a frase dos Sites', '#servicos li:nth-child(6) .painel > p', 4.5],
  ['o balão claro', '#servicos .balao.claro', 4.5],
  ['o balão translúcido', '#servicos .balao.fraco', 4.5],
  ['a linha translúcida', '#servicos li:nth-child(2) .linha:first-child b', 4.5],
  ['a linha cheia', '#servicos li:nth-child(2) .linha.cheia', 4.5],
  ['o título do app', '#servicos li:nth-child(4) .grande', 3],
  ['a clínica do site', '#servicos .site > p:first-child', 4.5],
  ['o título do site', '#servicos .site .grande', 3],
  ['o botão do site', '#servicos .site .mini', 4.5],
];

test.describe('os textos em grade, com movimento reduzido', () => {
  test.use({ reducedMotion: 'reduce' });

  for (const [nome, seletor, minimo] of TEXTOS) {
    test(`R-10: ${nome} passa de ${minimo}:1 sobre o fundo real, pixel a pixel`, async ({ page }) => {
      await page.goto('/');
      await page.evaluate(() => document.fonts.ready);
      await page.locator(seletor).scrollIntoViewIfNeeded();

      expect(await piorContrasteDoTexto(page, seletor)).toBeGreaterThanOrEqual(minimo);
    });
  }

  // A etiqueta de cada um dos seis está na tela, inteira, sem recorte nem transparência.
  test('R-03: as seis etiquetas "Exemplo" aparecem inteiras', async ({ page }) => {
    await page.goto('/');
    const etiquetas = page.locator('#servicos figcaption');

    await centralizar(etiquetas.nth(0));
    await exigirInteiroNaTela(etiquetas.nth(0));
    await centralizar(etiquetas.nth(1));
    await exigirInteiroNaTela(etiquetas.nth(1));
    await centralizar(etiquetas.nth(2));
    await exigirInteiroNaTela(etiquetas.nth(2));
    await centralizar(etiquetas.nth(3));
    await exigirInteiroNaTela(etiquetas.nth(3));
    await centralizar(etiquetas.nth(4));
    await exigirInteiroNaTela(etiquetas.nth(4));
    await centralizar(etiquetas.nth(5));
    await exigirInteiroNaTela(etiquetas.nth(5));
  });

  // Na tela mais estreita, nada do painel fica cortado por ele mesmo.
  test('R-13: em 320 px, os seis painéis aparecem inteiros, sem texto cortado', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await page.goto('/');
    await page.evaluate(() => document.fonts.ready);
    const paineis = page.locator('#servicos .painel');

    await centralizar(paineis.nth(0));
    await exigirInteiroNaTela(paineis.nth(0));
    await centralizar(paineis.nth(1));
    await exigirInteiroNaTela(paineis.nth(1));
    await centralizar(paineis.nth(2));
    await exigirInteiroNaTela(paineis.nth(2));
    await centralizar(paineis.nth(3));
    await exigirInteiroNaTela(paineis.nth(3));
    await centralizar(paineis.nth(4));
    await exigirInteiroNaTela(paineis.nth(4));
    await centralizar(paineis.nth(5));
    await exigirInteiroNaTela(paineis.nth(5));
  });

  // Na tela mais estreita, o título do site não pode cair sobre a lâmina azul da cena.
  test('R-10: em 320 px, o título do site passa de 3:1 sobre o fundo real, pixel a pixel', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await page.goto('/');
    await page.evaluate(() => document.fonts.ready);
    await page.locator('#servicos .site .grande').scrollIntoViewIfNeeded();

    expect(await piorContrasteDoTexto(page, '#servicos .site .grande')).toBeGreaterThanOrEqual(3);
  });

  // Revisão do PR #31: no computador, o título do site de exemplo fica em duas linhas, como na tela aprovada
  // R-13-servicos-movimento-reduzido. De 1280 a 1920 px a grade tem a mesma largura: 1440 vale por todas.
  test('R-03: em 1440 px, o título do site de exemplo fica em duas linhas, como na tela aprovada', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');
    await page.evaluate(() => document.fonts.ready);

    const linhas = await page
      .locator('#servicos .site .grande')
      .evaluate((el) =>
        Math.round(el.getBoundingClientRect().height / Number.parseFloat(getComputedStyle(el).lineHeight)),
      );

    expect(linhas).toBe(2);
  });
});
