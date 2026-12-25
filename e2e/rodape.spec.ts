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
  // Uma coluna só com uma quebra de linha não é :empty, e abre um vão na grade: cada uma tem texto ou imagem.
  const colunas = await page
    .locator('.rodape-dados > *')
    .evaluateAll((els) => els.map((el) => Boolean(el.textContent?.trim() || el.querySelector('img'))));
  expect(colunas).toEqual([true, true, true]);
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
  const caixa = await page.locator('.rodape-cheia').boundingBox();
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

/** A opacidade das letras miúdas e quanto a parte cheia está recolhida, em px. */
const andamento = (page: Page) =>
  page.evaluate(() => {
    const [cheia, letras] = ['.rodape-cheia', '.rodape-letras'].map((s) => {
      const el = document.querySelector(s);
      if (!el) throw new Error(`${s} não está na página`);
      return getComputedStyle(el);
    });
    return { recolhida: 0 - new DOMMatrix(cheia.transform).f, letras: Number(letras.opacity) };
  });
/** Rola até faltar esta distância para o fim da página, em px, e espera o desenho alcançar a rolagem. */
async function pararAntesDoFim(page: Page, distancia: number) {
  await page.evaluate(
    (d) => scrollTo({ top: document.documentElement.scrollHeight - innerHeight - d, behavior: 'instant' }),
    distancia,
  );
  let antes = '';
  await expect
    .poll(
      async () => {
        const agora = JSON.stringify(await andamento(page));
        const assentou = agora === antes;
        antes = agora;
        return assentou;
      },
      { intervals: [250] },
    )
    .toBe(true);
}

test('R-12: "em fluxo." se completa com a rolagem, no fim da página, e volta ao subir', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => document.fonts.ready);
  const altura = (await page.locator('.rodape-fluxo').boundingBox())?.height ?? 0;

  await pararAntesDoFim(page, altura / 2);
  const noMeio = await andamento(page);
  await pararAntesDoFim(page, 0);
  const noFim = await andamento(page);
  await pararAntesDoFim(page, altura / 2);
  const deVolta = await andamento(page);

  expect(noMeio.letras).toBeGreaterThan(0.1);
  expect(noMeio.letras).toBeLessThan(0.9);
  expect(noMeio.recolhida).toBeGreaterThan(altura * 0.1);
  expect(noFim).toEqual({ recolhida: 0, letras: 1 });
  expect(deVolta).toEqual(noMeio);
});

test('R-12: completa pela rolagem, a palavra é igual à da página parada, pixel a pixel', async ({ page }) => {
  const foto = async (movimento: 'reduce' | 'no-preference') => {
    await page.emulateMedia({ reducedMotion: movimento });
    await abrirNoFim(page);
    // A cena dos serviços e a grade têm alturas diferentes, de propósito (R-03): sem isto, a palavra cairia em outra
    // fração de pixel. E os painéis girados da cena fazem o navegador suavizar as letras de outro jeito.
    await page.locator('#servicos').evaluate((secao) => {
      Object.assign(secao.style, { height: '1000px', overflow: 'clip' });
    });
    await pararAntesDoFim(page, 0);
    return page.locator('.rodape-fluxo').screenshot();
  };

  expect((await foto('no-preference')).equals(await foto('reduce'))).toBe(true);
});

test('R-10: a palavra que se completa não muda a altura da página nem rola de lado', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => document.fonts.ready);
  const medidas = () =>
    page.evaluate(() => [document.documentElement.scrollHeight, document.documentElement.scrollWidth]);

  await expect.poll(async () => (await andamento(page)).letras).toBe(0);
  const antes = await medidas();
  await pararAntesDoFim(page, 0);

  expect(await medidas()).toEqual(antes);
});

test('R-10: longe do rodapé, a rolagem não escreve nada na palavra', async ({ page }) => {
  await page.goto('/');
  await expect.poll(async () => (await andamento(page)).letras).toBe(0);
  await page.evaluate(() => {
    const alvo = document.querySelector('.rodape-fluxo') as Element;
    const vigia = new MutationObserver((m) => alvo.setAttribute('data-escritas', String(m.length)));
    vigia.observe(alvo, { attributes: true, attributeFilter: ['style'], subtree: true });
  });

  await page.evaluate(() => scrollTo({ top: 1500, behavior: 'instant' }));
  await page.waitForTimeout(500);

  expect(await page.locator('.rodape-fluxo').getAttribute('data-escritas')).toBeNull();
});

test('R-12: a busca na página e a cópia do texto não acham as letras miúdas', async ({ page }) => {
  await abrirNoFim(page);
  const achados = await page.evaluate(() => {
    getSelection()?.selectAllChildren(document.body);
    const copiado = String(getSelection());
    getSelection()?.removeAllRanges();
    const buscar = (texto: string) => (window as unknown as { find(t: string): boolean }).find(texto);
    // "rmada14" está nas letras miúdas dos dois tamanhos, e em nenhum texto da página.
    return { fimDaCopia: copiado.trim().slice(-7), cidade: buscar('Goiânia'), letras: buscar('rmada14') };
  });

  expect(achados).toEqual({ fimDaCopia: 'Goiânia', cidade: true, letras: false });
});

for (const [nome, opcoes] of [
  ['com movimento reduzido', { reducedMotion: 'reduce' }],
  ['na impressão', { media: 'print' }],
] as const) {
  test(`R-10: ${nome}, "em fluxo." aparece pronto sem rolar até ele`, async ({ page }) => {
    await page.goto('/');
    await expect.poll(async () => (await andamento(page)).letras).toBe(0);

    await page.emulateMedia(opcoes);

    await expect.poll(() => andamento(page)).toEqual({ recolhida: 0, letras: 1 });
  });
}

test('R-13: com cores forçadas, "em fluxo." e os textos do rodapé aparecem', async ({ page }) => {
  await page.emulateMedia({ forcedColors: 'active' });
  await abrirNoFim(page);
  await pararAntesDoFim(page, 0);
  const area = await page.locator('.rodape-cheia').boundingBox();
  if (!area) throw new Error('"em fluxo." não está na página');
  const faixa = { x: area.x, y: area.y + area.height * 0.36, width: area.width, height: 6 };

  expect(await contrasteDoDesenho(page, faixa, { x: area.x - 4, y: area.y + 4 })).toBeGreaterThan(4.5);
  // As cores são do sistema, e o texto não se deixa esconder para medir o fundo: vale a letra contra o fundo ao lado.
  const link = await page.locator('.rodape-dados a').boundingBox();
  if (!link) throw new Error('o link do rodapé não está na página');
  expect(await contrasteDoDesenho(page, link, { x: link.x - 4, y: link.y })).toBeGreaterThanOrEqual(4.5);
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
  ['o rótulo das cidades', '.rodape-dados > :nth-child(3) .rotulo'],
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

/** O que passa da tela para os lados: quanto a página rola e os elementos do rodapé que ficam cortados. */
const foraDaTela = (page: Page) =>
  page.evaluate(() => ({
    rola: document.documentElement.scrollWidth - innerWidth,
    fora: [...document.querySelectorAll('.rodape *')]
      .map((el) => ({ el, caixa: el.getBoundingClientRect() }))
      .filter(({ caixa }) => caixa.left < 0 || caixa.right > innerWidth)
      .map(({ el }) => el.className || el.tagName),
  }));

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

    expect(await foraDaTela(page)).toEqual({ rola: 0, fora: [] });
  });
}

// O espaçamento que a pessoa pode impor aos textos: https://www.w3.org/TR/WCAG22/#text-spacing. Entra por uma folha
// construída, que a política de conteúdo do site não bloqueia.
for (const width of [320, 340, 390, 1440]) {
  test(`R-13: em ${width} px, com o espaçamento de texto da WCAG 1.4.12, nada do rodapé passa da tela`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 844 });
    await abrirNoFim(page);
    const palavra = page.locator('.rodape-cheia');
    const antes = (await palavra.boundingBox())?.width;

    await page.evaluate(() => {
      const folha = new CSSStyleSheet();
      folha.replaceSync(
        '* { line-height: 1.5 !important; letter-spacing: 0.12em !important; word-spacing: 0.16em !important; } p { margin-bottom: 2em !important; }',
      );
      document.adoptedStyleSheets = [folha];
    });

    await expect(page.locator('.rodape-dados li').first()).toHaveCSS('letter-spacing', '1.8px');
    expect(await foraDaTela(page)).toEqual({ rola: 0, fora: [] });
    // O desenho não é texto para ler: fica do mesmo tamanho.
    expect((await palavra.boundingBox())?.width).toBe(antes);
  });
}

test('R-13: letras miúdas maiores, como com a fonte mínima do navegador, não tiram "em fluxo." do lugar', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await abrirNoFim(page);
  const palavra = page.locator('.rodape-cheia');
  const antes = await palavra.evaluate((el) => el.getBoundingClientRect().x);

  await page.evaluate(() => {
    const folha = new CSSStyleSheet();
    folha.replaceSync('.rodape-letras::before { font-size: 12px !important; }');
    document.adoptedStyleSheets = [folha];
  });

  expect(await palavra.evaluate((el) => el.getBoundingClientRect().x)).toBe(antes);
  expect(await foraDaTela(page)).toEqual({ rola: 0, fora: [] });
});

test.describe('sem JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('R-12: a frase, o contato e as cidades aparecem', async ({ page }) => {
    await page.goto('/');
    await rodape(page).getByRole('link', { name: 'Fale com a Floway' }).focus();

    await exigirInteiroNaTela(rodape(page).getByText('O que você escreve não fica guardado neste site.'));
    await exigirInteiroNaTela(rodape(page).getByRole('link', { name: 'Fale com a Floway' }));
    await exigirInteiroNaTela(rodape(page).getByRole('list'));
  });

  test('R-12: "em fluxo." aparece pronto', async ({ page }) => {
    await page.goto('/');

    await expect(page.locator('.rodape-cheia')).toHaveCSS('transform', 'none');
    await expect(page.locator('.rodape-letras')).toHaveCSS('opacity', '1');
  });
});
