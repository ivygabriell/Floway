// R-10: a chegada das clínicas, dos cases, de como trabalhamos e das perguntas (issue #62). As regras que valem para
// toda marcação (movimento reduzido, impressão, zoom de pinça, sem JavaScript, falhas) estão em rolagem.spec.ts, que
// confere tudo o que tem data-chega.
import { expect, type Locator, type Page, test } from '@playwright/test';

/** Rola até a posição e espera o desenho parar: ele segue a rolagem com um pequeno atraso. */
async function rolarAte(page: Page, y: number) {
  await page.evaluate(async (y) => {
    const quadro = () => new Promise((pronto) => requestAnimationFrame(pronto));
    const desenho = () =>
      [...document.querySelectorAll<HTMLElement>('[data-chega], [data-chega] *')]
        .map((el) => el.style.cssText)
        .join();
    scrollTo({ top: y, behavior: 'instant' });
    await quadro();
    await quadro();
    for (let iguais = 0, antes = desenho(); iguais < 4; ) {
      await quadro();
      const agora = desenho();
      iguais = agora === antes ? iguais + 1 : 0;
      antes = agora;
    }
  }, y);
}

/** Rola até o topo do elemento, sem as transformações, ficar na fração dada da altura da tela. */
async function rolarComTopoEm(page: Page, alvo: Locator, fracao: number) {
  const y = await alvo.evaluate((el, fracao) => {
    let topo = 0;
    for (let e: Element | null = el; e instanceof HTMLElement; e = e.offsetParent) topo += e.offsetTop;
    return topo - innerHeight * fracao;
  }, fracao);
  await rolarAte(page, y);
}

async function abrir(page: Page, tela: { width: number; height: number }) {
  await page.setViewportSize(tela);
  await page.goto('/');
  await page.evaluate(() => document.fonts.ready);
}

const CELULAR = { width: 390, height: 844 };
const COMPUTADOR = { width: 1440, height: 900 };

const opacidades = (alvos: Locator) =>
  alvos.evaluateAll((els) => els.map((el) => Number(getComputedStyle(el).opacity)));
const transformacoes = (alvos: Locator) =>
  alvos.evaluateAll((els) => els.map((el) => (el as HTMLElement).style.transform));
/** Os graus do giro escrito em cada elemento, no eixo dado. */
const giros = async (alvos: Locator, eixo: 'rotateX' | 'rotateY') =>
  (await transformacoes(alvos)).map((t) => Number(t.match(new RegExp(`${eixo}\\((-?[\\d.]+)deg`))?.[1] ?? 0));

for (const [secao, titulo] of [
  ['as clínicas', '#t-clinicas'],
  ['os cases', '#t-cases'],
  ['como trabalhamos', '#t-como'],
  ['as perguntas', '#t-perguntas'],
])
  test(`R-10: n${secao.startsWith('os') ? 'os cases' : `a seção "${secao}"`}, o título chega em palavras e volta ao subir, com o rótulo parado`, async ({
    page,
  }) => {
    await page.goto('/');
    await page.evaluate(() => document.fonts.ready);
    const palavras = page.locator(`${titulo} .palavra`);
    const rotulo = page.locator(`section:has(${titulo}) .rotulo`).first();

    await rolarComTopoEm(page, page.locator(titulo), 0.93);
    expect(new Set(await opacidades(palavras))).toEqual(new Set([0]));
    await expect(rotulo).toHaveCSS('opacity', '1');
    await expect(rotulo).toHaveCSS('transform', 'none');
    await expect(rotulo).toBeInViewport({ ratio: 1 });

    await rolarComTopoEm(page, page.locator(titulo), 0.49);
    expect(new Set(await opacidades(palavras))).toEqual(new Set([1]));

    await rolarComTopoEm(page, page.locator(titulo), 0.93);
    expect(new Set(await opacidades(palavras))).toEqual(new Set([0]));
  });

test.describe('os cartões das clínicas', () => {
  test('R-10: no computador, abrem como um livro, presos pelo meio, e assentam em 3 graus', async ({
    page,
  }) => {
    await abrir(page, COMPUTADOR);
    const cartoes = page.locator('#clinicas .cartoes > li');

    await rolarComTopoEm(page, cartoes.first(), 0.96);
    expect(await opacidades(cartoes)).toEqual([0, 0]);

    await rolarComTopoEm(page, cartoes.first(), 0.675);
    const [esquerdo, direito] = await giros(cartoes, 'rotateY');
    expect(esquerdo).toBeCloseTo(15, 0);
    expect(direito).toBeCloseTo(-15, 0);
    expect(await opacidades(cartoes)).toEqual([1, 1]);

    await rolarComTopoEm(page, cartoes.first(), 0.39);
    expect(await transformacoes(cartoes)).toEqual([
      'perspective(1400px) rotateY(3deg)',
      'perspective(1400px) rotateY(-3deg)',
    ]);
  });

  test('R-10: no celular, cada um inclina na sua hora e assenta reto', async ({ page }) => {
    await abrir(page, CELULAR);
    const cartoes = page.locator('#clinicas .cartoes > li');

    await rolarComTopoEm(page, cartoes.first(), 0.39);
    expect(await transformacoes(cartoes.first())).toEqual(['none']);
    expect((await giros(cartoes.last(), 'rotateX'))[0]).toBeLessThan(0);

    await rolarComTopoEm(page, cartoes.last(), 0.39);
    expect(await transformacoes(cartoes)).toEqual(['none', 'none']);
  });
});

test.describe('o celular do case em destaque', () => {
  for (const [nome, tela] of [
    ['no computador', COMPUTADOR],
    ['no celular', CELULAR],
  ] as const)
    test(`R-10: ${nome}, sobe 70 px com 24 graus de giro, assenta reto e volta ao subir`, async ({
      page,
    }) => {
      await abrir(page, tela);
      const aparelho = page.locator('#cases .case-app');
      const esperando = 'perspective(1300px) translateY(70px) rotateY(-24deg)';

      await rolarComTopoEm(page, aparelho, 0.96);
      expect(await transformacoes(aparelho)).toEqual([esperando]);
      await expect(aparelho).toHaveCSS('opacity', '1');

      await rolarComTopoEm(page, aparelho, 0.39);
      expect(await transformacoes(aparelho)).toEqual(['none']);

      await rolarComTopoEm(page, aparelho, 0.96);
      expect(await transformacoes(aparelho)).toEqual([esperando]);
    });

  test('R-10: os textos dos três cases ficam parados', async ({ page }) => {
    await page.goto('/');
    await rolarComTopoEm(page, page.locator('#cases .case-app'), 0.7);
    expect((await transformacoes(page.locator('#cases .case-app')))[0]).toContain('rotateY(-');

    const escritos = await page
      .locator('#cases :is(.case, .case-texto, .case-texto *, .case > p, .case > h3)')
      .evaluateAll((els) => els.map((el) => (el as HTMLElement).style.cssText).filter(Boolean));

    expect(escritos).toEqual([]);
  });

  // No computador, o aparelho passa do pé do cartão, e o texto do Véspera vem logo embaixo.
  for (const tela of [{ width: 768, height: 1024 }, { width: 1024, height: 1366 }, COMPUTADOR])
    test(`R-10: em ${tela.width} x ${tela.height}, o celular não passa por cima do texto dos outros cases`, async ({
      page,
    }) => {
      await abrir(page, tela);
      const topo = await page.locator('#cases').evaluate((el: HTMLElement) => el.offsetTop);
      const cobertos = new Set<string>();

      for (let y = topo - tela.height; y <= topo; y += 30) {
        await rolarAte(page, y);
        for (const texto of await page.locator('#cases .case:not(.case-principal) > *').evaluateAll((els) => {
          const aparelho = document.querySelector('.case-app')?.getBoundingClientRect() ?? new DOMRect();
          return els
            .filter((el) => {
              const letras = document.createRange();
              letras.selectNodeContents(el);
              const r = letras.getBoundingClientRect();
              return (
                r.left < aparelho.right &&
                r.right > aparelho.left &&
                r.top < Math.min(innerHeight, aparelho.bottom) &&
                r.bottom > aparelho.top
              );
            })
            .map((el) => el.textContent ?? '');
        }))
          cobertos.add(texto);
      }

      expect([...cobertos]).toEqual([]);
    });
});

test.describe('os passos de como trabalhamos', () => {
  test('R-10: no computador, sobem em escada, um depois do outro, e assentam em 3 graus', async ({
    page,
  }) => {
    await abrir(page, COMPUTADOR);
    const passos = page.locator('#como .cartoes > li');

    await rolarComTopoEm(page, passos.first(), 0.96);
    expect(await opacidades(passos)).toEqual([0, 0, 0]);

    await rolarComTopoEm(page, passos.first(), 0.6);
    const [um, dois, tres] = await giros(passos, 'rotateY');
    expect(um).toBeGreaterThan(dois);
    expect(dois).toBeGreaterThan(tres);

    await rolarComTopoEm(page, passos.last(), 0.34);
    expect(await transformacoes(passos)).toEqual([
      'perspective(1200px) rotateY(-3deg)',
      'perspective(1200px) rotateY(-3deg)',
      'perspective(1200px) rotateY(-3deg)',
    ]);
  });

  test('R-10: no celular, cada um inclina na sua hora e assenta reto', async ({ page }) => {
    await abrir(page, CELULAR);
    const passos = page.locator('#como .cartoes > li');

    await rolarComTopoEm(page, passos.first(), 0.34);
    expect(await transformacoes(passos.first())).toEqual(['none']);
    expect((await giros(passos.last(), 'rotateX'))[0]).toBeLessThan(0);

    await rolarComTopoEm(page, passos.last(), 0.34);
    expect(await transformacoes(passos)).toEqual(['none', 'none', 'none']);
  });
});

test.describe('o cartão das perguntas', () => {
  test('R-10: chega inclinado, assenta reto e volta ao subir', async ({ page }) => {
    await page.goto('/');
    await page.evaluate(() => document.fonts.ready);
    const cartao = page.locator('#perguntas .vidro');

    await rolarComTopoEm(page, cartao, 0.96);
    await expect(cartao).toHaveCSS('opacity', '0');

    await rolarComTopoEm(page, cartao, 0.44);
    expect(await transformacoes(cartao)).toEqual(['none']);
    await expect(cartao).toHaveCSS('opacity', '1');

    await rolarComTopoEm(page, cartao, 0.75);
    expect((await giros(cartao, 'rotateX'))[0]).toBeLessThan(0);
  });

  test('R-10: abrir e fechar perguntas não mexe no que já assentou', async ({ page }) => {
    await page.goto('/');
    await page.evaluate(() => document.fonts.ready);
    const cartao = page.locator('#perguntas .vidro');
    await rolarComTopoEm(page, cartao, 0.44);
    const y = await page.evaluate(() => scrollY);
    const estado = async () => ({
      cartao: await transformacoes(cartao),
      titulo: await transformacoes(page.locator('#t-perguntas .palavra')),
      primeira: await page
        .locator('#perguntas summary')
        .first()
        .evaluate((el) => el.getBoundingClientRect().top),
    });
    const antes = await estado();
    expect(antes.cartao).toEqual(['none']);

    for (const i of [1, 2, 0, 1]) {
      await page
        .locator('#perguntas summary')
        .nth(i)
        .evaluate((el: HTMLElement) => el.click());
      await rolarAte(page, y);
      expect(await estado()).toEqual(antes);
    }
  });
});

// Numa janela baixa, a parada mostra só o título. Numa alta, mostra também como trabalhamos e as perguntas.
for (const tela of [
  { width: 320, height: 256 },
  { width: 844, height: 390 },
  { width: 390, height: 600 },
  CELULAR,
  { width: 1280, height: 560 },
  COMPUTADOR,
  { width: 1440, height: 1300 },
  { width: 820, height: 1180 },
  { width: 1440, height: 2000 },
])
  test(`R-10: em ${tela.width} x ${tela.height}, "Ver os cases" para com tudo o que está à vista inteiro`, async ({
    page,
  }) => {
    await abrir(page, tela);
    await page.evaluate(() => {
      document.documentElement.style.scrollBehavior = 'auto';
    });
    const desenho = () =>
      page.locator('.palavra, [data-chega] > li, [data-chega]').evaluateAll((els) =>
        els.map((el) => {
          const { top, bottom } = el.getBoundingClientRect();
          const { opacity, transform } = (el as HTMLElement).style;
          return {
            nome: el.textContent?.trim().slice(0, 20),
            opacity,
            transform,
            aVista: top < innerHeight && bottom > 0,
          };
        }),
      );
    await rolarAte(page, 1_000_000);
    const assentado = await desenho();

    await rolarAte(page, 0);
    await page.locator('.abertura').getByRole('link', { name: 'Ver os cases' }).click();
    await expect(page).toHaveURL('/#cases');
    await rolarAte(page, await page.evaluate(() => scrollY));

    const naParada = await desenho();
    // O que ainda espera invisível, embaixo, não está à vista de ninguém. O celular do case não some: espera girado.
    const pelaMetade = naParada.filter(
      (el, i) => el.aVista && el.opacity !== '0' && el.transform !== assentado[i].transform,
    );
    expect(pelaMetade).toEqual([]);
    expect(naParada.some((el, i) => el.aVista && el.transform === assentado[i].transform)).toBe(true);
  });

test.describe('com a fonte do navegador em 32 px e o movimento ligado', () => {
  async function abrirComFonteDobrada(page: Page, tela: { width: number; height: number }) {
    const sessao = await page.context().newCDPSession(page);
    await sessao.send('Page.enable');
    await sessao.send('Page.setFontSizes', { fontSizes: { standard: 32 } });
    await abrir(page, tela);
    await expect(page.locator('html')).toHaveCSS('font-size', '32px');
  }

  // "Odontologia" tem um hífen invisível: na tela estreita, ela se parte, e o resto do título segue na mesma linha.
  for (const width of [320, 390, 768, 1024])
    test(`R-13: em ${width} px, chegar não muda a altura de nenhum título`, async ({ page }) => {
      await abrirComFonteDobrada(page, { width, height: 844 });
      const alturas = () =>
        page
          .locator('h2[data-chega]')
          .evaluateAll((els) => els.map((el) => (el as HTMLElement).offsetHeight));
      await rolarAte(page, 0);
      const antes = await alturas();

      await rolarAte(page, 1_000_000);

      expect(antes).toHaveLength(6);
      expect(await alturas()).toEqual(antes);
    });

  for (const width of [320, 768, 1024])
    test(`R-13: em ${width} px, nenhum cartão sai da tela enquanto chega`, async ({ page }) => {
      await abrirComFonteDobrada(page, { width, height: 844 });
      const de = await page.locator('#clinicas').evaluate((el: HTMLElement) => el.offsetTop);
      const ate = await page.locator('#conversa').evaluate((el: HTMLElement) => el.offsetTop);
      const fora = new Set<string>();

      for (let y = de - 844; y <= ate; y += 150) {
        await rolarAte(page, y);
        for (const nome of await page
          .locator(':is(#clinicas, #cases, #como, #perguntas) :is(.vidro, .case-app)')
          .evaluateAll((els) =>
            els
              .filter((el) => {
                const { left, right } = el.getBoundingClientRect();
                return left < 0 || right > innerWidth;
              })
              .map((el) => el.textContent?.trim().slice(0, 20) ?? ''),
          ))
          fora.add(nome);
      }

      expect([...fora]).toEqual([]);
    });
});
