// R-01 e R-10: o anel da abertura (issue #13), como em R-01-abertura-inicio: dez cartões curvos que giram em volta
// do centro e, no computador, dois cartões soltos. É enfeite: o que ele diz está nos serviços. As contas têm teste
// próprio em src/movimento/contas-do-anel.test.ts.
import { expect, type Page, test } from '@playwright/test';
import { voltaInteira } from './anel-medidas';
import { contrasteDoDesenho, corNoPonto } from './pixels';
import { exigirInteiroNaTela } from './visivel';

const COMPUTADOR = { width: 1440, height: 900 };
const camadas = (page: Page) => page.locator('.anel-camada');
const pose = (page: Page) => page.locator('.anel-frente .anel-giro').evaluate((el) => el.style.transform);
/** O giro acumulado, em graus: diminui com o tempo e com a rolagem. */
const giro = async (page: Page) => Number((await pose(page)).match(/rotateY\((-?[\d.]+)deg\)/)?.[1]);

async function rolarPara(page: Page, y: number) {
  await page.evaluate((y) => scrollTo({ top: y, behavior: 'instant' }), y);
}

test('R-01: o anel tem os dez cartões da tela aprovada', async ({ page }) => {
  await page.goto('/');

  const cartoes = await page
    .locator('.anel-frente .anel-cartao')
    .evaluateAll((els) => [
      ...new Set(els.map((el) => `${el.dataset.angulo} ${el.querySelector('b')?.textContent ?? 'mês'}`)),
    ]);

  expect(cartoes).toEqual([
    '-26 IA',
    '46 Sua pele,no seu tempo.',
    '112 Apps mobile',
    '184 Limpeza',
    '256 SaaS',
    '10 Automações',
    '80 Sistemas Web',
    '150 mês',
    '218 Sites',
    '290 Limpeza',
  ]);
});

test('R-01: nenhum texto do anel sai do próprio cartão', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => document.fonts.ready);

  const cortados = await page
    .locator('.anel-frente .anel-cartao')
    .evaluateAll((els) =>
      els
        .filter((el) => el.scrollWidth > el.clientWidth || el.scrollHeight > el.clientHeight)
        .map((el) => el.textContent?.trim()),
    );

  expect(cortados).toEqual([]);
});

test('R-10: com a página parada, o anel gira devagar', async ({ page }) => {
  await page.goto('/');
  await expect(camadas(page).first()).toBeVisible();

  const antes = await giro(page);
  await expect.poll(() => giro(page)).toBeLessThan(antes - 1);
});

test('R-10: a cada quadro, só mudam o transform e a opacity de poucos elementos', async ({ page }) => {
  await page.goto('/');
  await expect(camadas(page).first()).toBeVisible();

  const mudou = await page.evaluate(async () => {
    const vistos = new Set<string>();
    const observador = new MutationObserver((mudancas) => {
      for (const { target } of mudancas)
        if (target instanceof HTMLElement)
          for (const nome of target.style) vistos.add(`${target.className}: ${nome}`);
    });
    observador.observe(document.documentElement, { subtree: true, attributes: true, childList: true });
    // Aqui o anel e os cartões soltos já estão sumindo.
    scrollTo({ top: 650, behavior: 'instant' });
    await new Promise((pronto) => setTimeout(pronto, 500));
    observador.disconnect();
    return [...vistos].filter((nome) => nome.startsWith('anel')).sort();
  });

  expect(mudou).toEqual([
    'anel-giro: transform',
    'anel-lugar: opacity',
    'anel-lugar: transform',
    'anel-solto anel-solto-direito: transform',
    'anel-solto anel-solto-esquerdo: transform',
    'anel-soltos: opacity',
  ]);
});

test('R-10: com a rolagem, o anel acelera pouco e se despede antes de sair da tela', async ({ page }) => {
  await page.goto('/');
  await expect(camadas(page).first()).toBeVisible();
  const antes = await giro(page);

  await rolarPara(page, 700);

  // Só com o tempo, 60 graus levariam 25 segundos.
  await expect.poll(() => giro(page)).toBeLessThan(antes - 60);
  await expect
    .poll(() =>
      page.locator('.anel-frente .anel-lugar').evaluate((el) => Number(getComputedStyle(el).opacity)),
    )
    .toBeLessThan(0.5);
});

test('R-10: fora da tela, o anel sai com hidden e não pede mais quadros', async ({ page }) => {
  await page.addInitScript(() => {
    // Sem WebGL2 não há rede de luz (issue #12), que pede os próprios quadros na página inteira.
    HTMLCanvasElement.prototype.getContext = () => null;
    const pedir = window.requestAnimationFrame.bind(window);
    Object.assign(window, { quadrosPedidos: 0 });
    window.requestAnimationFrame = (acao) => {
      (window as unknown as { quadrosPedidos: number }).quadrosPedidos++;
      return pedir(acao);
    };
  });
  const quadrosEm = (ms: number) =>
    page.evaluate(async (ms) => {
      const janela = window as unknown as { quadrosPedidos: number };
      const antes = janela.quadrosPedidos;
      await new Promise((pronto) => setTimeout(pronto, ms));
      return janela.quadrosPedidos - antes;
    }, ms);
  await page.goto('/');
  await expect(camadas(page).first()).toBeVisible();
  expect(await quadrosEm(300)).toBeGreaterThan(2);

  await rolarPara(page, 1200);

  await expect(camadas(page).first()).toHaveAttribute('hidden');
  await expect(camadas(page).last()).toHaveAttribute('hidden');
  await expect.poll(() => quadrosEm(300)).toBe(0);
});

test('R-10: ao voltar ao topo, o anel aparece de novo e continua a girar', async ({ page }) => {
  await page.goto('/');
  await rolarPara(page, 1200);
  await expect(camadas(page).first()).toBeHidden();

  await rolarPara(page, 0);

  await expect(camadas(page).first()).toBeVisible();
  await expect(page.locator('.anel-frente .anel-lugar')).toHaveCSS('opacity', '1');
  // O desenho ainda alcança a rolagem, e a volta devolve os graus dela: a conta só começa com o anel no lugar.
  await expect.poll(() => pose(page)).toContain('translateY(0px)');
  const antes = await giro(page);
  await expect.poll(() => giro(page)).toBeLessThan(antes - 1);
});

test('R-13: o anel é escondido do leitor de tela, sem foco e sem clique', async ({ page }) => {
  await page.goto('/');
  await expect(camadas(page).first()).toBeVisible();

  await expect(page.locator('.anel-camada[aria-hidden="true"][inert]')).toHaveCount(2);
  await expect(camadas(page).locator('a, button, input, [tabindex]')).toHaveCount(0);
  const atingido = await page.evaluate(() =>
    [0.2, 0.35, 0.5, 0.65, 0.8].map((x) =>
      Boolean(document.elementFromPoint(innerWidth * x, 640)?.closest('.anel-camada')),
    ),
  );
  expect(atingido).toEqual([false, false, false, false, false]);
});

test.describe('parado, com movimento reduzido', () => {
  test.use({ reducedMotion: 'reduce' });

  test('R-13: o anel fica montado, parado na pose da tela aprovada', async ({ page }) => {
    await page.goto('/');
    await expect(camadas(page).first()).toBeVisible();
    const inicial = 'translateY(0px) rotateX(12deg) rotateZ(-3deg) scale(1) rotateY(-35deg)';

    expect(await pose(page)).toBe(inicial);
    await page.waitForTimeout(500);
    expect(await pose(page)).toBe(inicial);
  });

  // A rede de luz da issue #12 entra com z-index 1. Uma folha vermelha no lugar dela mostra o que fica de cada lado.
  test('R-01: o que passa pelo meio cobre a metade de trás do anel, e não a da frente nem o título', async ({
    page,
  }) => {
    await page.setViewportSize(COMPUTADOR);
    await page.goto('/');
    await page.evaluate(() => document.fonts.ready);
    await expect(camadas(page).first()).toBeVisible();
    const daFrente = () => corNoPonto(page, 660, 640);
    const deTras = () => corNoPonto(page, 720, 740);
    const [frente, tras] = [await daFrente(), await deTras()];
    await page.locator('.anel-tras').evaluate((el) => {
      el.style.visibility = 'hidden';
    });
    expect(await deTras()).not.toBe(tras);
    await page.locator('.anel-tras').evaluate((el) => {
      el.style.visibility = '';
    });

    await page.evaluate(() => {
      const rede = document.createElement('div');
      rede.style.cssText = 'position: fixed; inset: 0; z-index: 1; background: rgb(255, 0, 0)';
      document.body.prepend(rede);
    });

    expect(await daFrente()).toBe(frente);
    expect(await deTras()).toBe('rgb(255, 0, 0)');
    // Coberto pela folha, o título daria 1. O grafite sobre o vermelho passa de 4.
    const titulo = await page.locator('h1').boundingBox();
    if (!titulo) throw new Error('o título não está na página');
    expect(await contrasteDoDesenho(page, titulo, { x: 20, y: 400 })).toBeGreaterThan(3);
  });

  for (const tela of [
    { width: 320, height: 568 },
    { width: 390, height: 844 },
    { width: 768, height: 1024 },
    { width: 1366, height: 650 },
    COMPUTADOR,
  ])
    test(`R-01: em nenhum ponto da volta o anel toca o texto ou sai da abertura, em ${tela.width} × ${tela.height}`, async ({
      page,
    }) => {
      await page.setViewportSize(tela);
      await page.goto('/');
      await page.evaluate(() => document.fonts.ready);
      await expect(camadas(page).first()).toBeVisible();

      const { topo, fundo, fimDoTexto, fimDaAbertura } = await voltaInteira(page);

      expect(topo).toBeGreaterThan(fimDoTexto);
      expect(fundo).toBeLessThanOrEqual(fimDaAbertura);
    });

  test('R-01: os dois cartões soltos ficam inteiros na tela, em 1440 × 900', async ({ page }) => {
    await page.setViewportSize(COMPUTADOR);
    await page.goto('/');

    await exigirInteiroNaTela(page.locator('.anel-solto-esquerdo'));
    await exigirInteiroNaTela(page.locator('.anel-solto-direito'));
  });

  test('R-01: na menor largura em que aparecem, os cartões soltos ficam inteiros e longe do texto', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1240, height: 800 });
    await page.goto('/');
    await exigirInteiroNaTela(page.locator('.anel-solto-esquerdo'));
    await exigirInteiroNaTela(page.locator('.anel-solto-direito'));

    const lados = await page.evaluate(() => {
      const caixa = (seletor: string) =>
        document.querySelector(seletor)?.getBoundingClientRect() ?? new DOMRect();
      const texto = document.createRange();
      texto.selectNodeContents(document.querySelector('.abertura-texto p') ?? document.body);
      return {
        esquerda: texto.getBoundingClientRect().left - caixa('.anel-solto-esquerdo').right,
        direita: caixa('.anel-solto-direito').left - texto.getBoundingClientRect().right,
      };
    });

    expect(lados.esquerda).toBeGreaterThan(24);
    expect(lados.direita).toBeGreaterThan(24);
  });

  test('R-01: no celular, os cartões soltos não aparecem, como na tela aprovada', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');
    await expect(camadas(page).first()).toBeVisible();

    await expect(page.locator('.anel-soltos')).toBeHidden();
  });

  test('R-13: na impressão, o anel não aparece', async ({ page }) => {
    await page.goto('/');
    await expect(camadas(page).first()).toBeVisible();

    await page.emulateMedia({ media: 'print' });

    await expect(camadas(page).first()).toBeHidden();
    await expect(camadas(page).last()).toBeHidden();
  });

  test('R-13: com cores forçadas, o anel não aparece', async ({ page }) => {
    await page.emulateMedia({ forcedColors: 'active' });
    await page.goto('/');

    await expect(camadas(page)).toHaveCount(2);
    await expect(camadas(page).first()).toBeHidden();
    await expect(camadas(page).last()).toBeHidden();
  });
});

test.describe('com o JavaScript bloqueado', () => {
  test.use({ javaScriptEnabled: false });

  test('R-01: a abertura fica como é, sem o anel', async ({ page }) => {
    await page.goto('/');

    await expect(camadas(page)).toHaveCount(0);
    await exigirInteiroNaTela(page.locator('h1'));
  });
});
