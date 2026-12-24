// R-01 e R-10: o anel da abertura (issue #13), como em R-01-abertura-inicio: dez cartões curvos em volta do centro
// e, no computador, dois cartões soltos. Ele entra girando, para em menos de 5 segundos (WCAG 2.2.2) e depois só
// anda com a rolagem. É enfeite: o que ele diz está nos serviços. As contas têm teste
// próprio em src/movimento/contas-do-anel.test.ts.
import { expect, type Page, test } from '@playwright/test';
import { voltaInteira } from './anel-medidas';
import { contrasteDoDesenho, corNoPonto } from './pixels';
import { exigirInteiroNaTela } from './visivel';

const COMPUTADOR = { width: 1440, height: 900 };
const camadas = (page: Page) => page.locator('.anel-camada');
const POSE_APROVADA = 'translateY(0px) rotateX(12deg) rotateZ(-3deg) scale(1) rotateY(-35deg)';
const pose = (page: Page) => page.locator('.anel-frente .anel-giro').evaluate((el) => el.style.transform);
/** O giro, em graus: diminui na entrada e ao descer a página, e aumenta ao subir. */
const giro = async (page: Page) => Number((await pose(page)).match(/rotateY\((-?[\d.]+)deg\)/)?.[1]);

/** Espera o giro de entrada acabar, na pose da tela aprovada. */
const esperarParar = (page: Page) => expect.poll(() => pose(page), { timeout: 10_000 }).toBe(POSE_APROVADA);

/** Conta os quadros pedidos. Sem WebGL2 não há rede de luz (issue #12), que pede os próprios quadros. */
const contarQuadros = (page: Page) =>
  page.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = () => null;
    const pedir = window.requestAnimationFrame.bind(window);
    Object.assign(window, { quadrosPedidos: 0 });
    window.requestAnimationFrame = (acao) => {
      (window as unknown as { quadrosPedidos: number }).quadrosPedidos++;
      return pedir(acao);
    };
  });
const quadrosEm = (page: Page, ms: number) =>
  page.evaluate(async (ms) => {
    const janela = window as unknown as { quadrosPedidos: number };
    const antes = janela.quadrosPedidos;
    await new Promise((pronto) => setTimeout(pronto, ms));
    return janela.quadrosPedidos - antes;
  }, ms);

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

test('R-13: o anel entra girando e para em menos de 5 segundos, sem pedir mais quadros', async ({ page }) => {
  await contarQuadros(page);
  // Anota quando a pose muda pela primeira e pela última vez, contado dentro da página.
  await page.addInitScript(() => {
    const marcas = { primeira: 0, ultima: 0 };
    Object.assign(window, { marcas });
    new MutationObserver((mudancas) => {
      if (!mudancas.some(({ target }) => (target as Element).className === 'anel-giro')) return;
      marcas.primeira ||= performance.now();
      marcas.ultima = performance.now();
    }).observe(document, { subtree: true, attributes: true, attributeFilter: ['style'] });
  });
  const duracao = () =>
    page.evaluate(() => {
      const { marcas } = window as unknown as { marcas: { primeira: number; ultima: number } };
      return marcas.ultima - marcas.primeira;
    });
  await page.goto('/');
  await expect.poll(duracao).toBeGreaterThan(1000);

  await page.waitForTimeout(5000);

  expect(await duracao()).toBeLessThan(5000);
  expect(await pose(page)).toBe(POSE_APROVADA);
  expect(await quadrosEm(page, 500)).toBe(0);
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

test('R-10: com a rolagem, o anel anda ao descer, volta ao subir e para junto com ela', async ({ page }) => {
  await contarQuadros(page);
  await page.goto('/');
  await esperarParar(page);

  await rolarPara(page, 400);
  await expect.poll(() => giro(page)).toBeLessThan(-80);
  await expect.poll(() => quadrosEm(page, 300)).toBe(0);
  const embaixo = await giro(page);

  await rolarPara(page, 200);
  await expect.poll(() => giro(page)).toBeGreaterThan(embaixo + 20);
  await expect.poll(() => quadrosEm(page, 300)).toBe(0);

  await rolarPara(page, 0);
  await expect.poll(() => pose(page)).toBe(POSE_APROVADA);
  await expect.poll(() => quadrosEm(page, 300)).toBe(0);
});

test('R-10: o anel se despede antes de a abertura sair da tela', async ({ page }) => {
  await page.goto('/');
  await expect(camadas(page).first()).toBeVisible();

  await rolarPara(page, 700);

  await expect
    .poll(() =>
      page.locator('.anel-frente .anel-lugar').evaluate((el) => Number(getComputedStyle(el).opacity)),
    )
    .toBeLessThan(0.5);
});

test('R-10: fora da tela, o anel sai com hidden e não pede mais quadros', async ({ page }) => {
  await contarQuadros(page);
  await page.goto('/');
  await expect(camadas(page).first()).toBeVisible();
  expect(await quadrosEm(page, 300)).toBeGreaterThan(2);

  await rolarPara(page, 1200);

  await expect(camadas(page).first()).toHaveAttribute('hidden');
  await expect(camadas(page).last()).toHaveAttribute('hidden');
  // Menos que o giro de entrada: quem parou os quadros foi a saída da tela.
  await expect.poll(() => quadrosEm(page, 300), { timeout: 2000 }).toBe(0);
});

test('R-13: voltar à abertura não recomeça o giro de entrada', async ({ page }) => {
  await contarQuadros(page);
  await page.goto('/');
  await esperarParar(page);
  await rolarPara(page, 1200);
  await expect(camadas(page).first()).toBeHidden();

  await rolarPara(page, 0);

  await expect(camadas(page).first()).toBeVisible();
  await expect.poll(() => pose(page), { timeout: 2000 }).toBe(POSE_APROVADA);
  await expect.poll(() => quadrosEm(page, 300), { timeout: 2000 }).toBe(0);
});

test('R-13: voltar à aba não recomeça o giro de entrada', async ({ page }) => {
  await contarQuadros(page);
  await page.goto('/');
  await esperarParar(page);

  // O navegador sem janela não esconde a aba: o teste dá os avisos da saída e da volta no lugar dele.
  await page.evaluate(() => {
    for (const estado of ['hidden', 'visible']) {
      Object.defineProperty(document, 'visibilityState', { configurable: true, value: estado });
      Object.defineProperty(document, 'hidden', { configurable: true, value: estado === 'hidden' });
      document.dispatchEvent(new Event('visibilitychange', { bubbles: true }));
      dispatchEvent(new Event(estado === 'hidden' ? 'blur' : 'focus'));
    }
  });

  expect(await quadrosEm(page, 500)).toBe(0);
  expect(await pose(page)).toBe(POSE_APROVADA);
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

    expect(await pose(page)).toBe(POSE_APROVADA);
    await page.waitForTimeout(500);
    expect(await pose(page)).toBe(POSE_APROVADA);
  });

  for (const tela of [{ width: 390, height: 844 }, COMPUTADOR])
    test(`R-01: na pose em que o anel para, "Automações" e "Sistemas Web" ficam de frente e na tela, em ${tela.width} px`, async ({
      page,
    }) => {
      await page.setViewportSize(tela);
      await page.goto('/');
      await expect(camadas(page).first()).toBeVisible();
      const parado = await giro(page);

      const cartoes = await page.locator('.anel-frente .anel-cartao').evaluateAll(
        (els, parado) =>
          ['Automações', 'Sistemas Web'].map((nome) => {
            const tiras = els.filter((el) => el.querySelector('b')?.textContent === nome);
            const caixas = tiras.map((el) => el.parentElement?.getBoundingClientRect() ?? new DOMRect());
            return {
              nome,
              inteiro:
                Math.min(...caixas.map((c) => c.left)) >= 0 &&
                Math.max(...caixas.map((c) => c.right)) <= innerWidth &&
                Math.max(...caixas.map((c) => c.bottom)) <= innerHeight,
              // O ângulo entre o meio do cartão e quem olha: de lado, a 90 graus, não se lê.
              deFrente: Math.abs(Number(tiras[0]?.dataset.angulo) + parado) <= 45,
            };
          }),
        parado,
      );

      expect(cartoes).toEqual([
        { nome: 'Automações', inteiro: true, deFrente: true },
        { nome: 'Sistemas Web', inteiro: true, deFrente: true },
      ]);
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
