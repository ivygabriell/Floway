// R-10: a rede de luz e os degradês (issue #12). A rede é enfeite, desenhada em WebGL2 atrás do conteúdo. Aqui se
// prova o que a pessoa vê: a mesma tela é fotografada com a rede e sem ela, e a diferença é a rede. As contas têm
// teste próprio em src/movimento/contas-da-rede.test.ts.
import { expect, type Page, test } from '@playwright/test';
import {
  esconderRede,
  esperarParar,
  fingirEmDia,
  maiorDegrau,
  marcaDaRede,
  relogio,
  rolarParado,
  textosSemContraste,
  topoDe,
} from './rede';

const COMPUTADOR = { width: 1440, height: 900 };

test('R-10: a rede aparece na abertura, no centro, onde o anel vai girar', async ({ page }) => {
  await fingirEmDia(page);
  await page.goto('/');
  await esperarParar(page);
  const { width, height } = page.viewportSize() ?? COMPUTADOR;

  const { cobertura } = await marcaDaRede(page, {
    x: width / 2 - 60,
    y: height * 0.7,
    width: 120,
    height: 80,
  });

  expect(cobertura).toBeGreaterThan(0.5);
});

test('R-10: a rede atravessa a página: toda seção tem um pedaço dela', async ({ page }) => {
  test.setTimeout(90_000);
  // Com movimento reduzido ela está inteira, sem esperar a rolagem alcançar cada seção.
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await fingirEmDia(page);
  await page.goto('/');
  const { width, height } = page.viewportSize() ?? COMPUTADOR;
  const vazias: string[] = [];

  for (const secao of [
    'abertura',
    'rotina',
    'servicos',
    'clinicas',
    'cases',
    'como',
    'perguntas',
    'conversa',
  ]) {
    await rolarParado(page, (await topoDe(page, `.${secao}`)) - 60);
    const { cobertura } = await marcaDaRede(page, { x: 0, y: 60, width, height: height - 60 });
    if (cobertura < 0.02) vazias.push(`${secao}: ${cobertura}`);
  }

  expect(vazias).toEqual([]);
});

test('R-10: a rede é enfeite: fora da leitura, sem clique e sem foco', async ({ page }) => {
  await fingirEmDia(page, { fios: 60 });
  await page.goto('/');
  const rede = page.locator('.rede-de-luz');

  await expect(rede).toHaveAttribute('aria-hidden', 'true');
  await expect(rede).toHaveCSS('pointer-events', 'none');
  const { width, height } = page.viewportSize() ?? COMPUTADOR;
  const embaixo = await page.evaluate(
    ([x, y]) => document.elementsFromPoint(x, y).map((el) => el.className),
    [width / 2, height * 0.8],
  );
  expect(embaixo).not.toContain('rede-de-luz');
});

test('R-10: a rede fica atrás do conteúdo: não pinta em cima de um botão', async ({ page }) => {
  await fingirEmDia(page);
  await page.goto('/');
  await esperarParar(page);
  const botao = await page.locator('.abertura-acoes .botao').first().boundingBox();
  if (!botao) throw new Error('o botão da abertura não está na tela');

  const dentro = { x: botao.x + 12, y: botao.y + 6, width: botao.width - 24, height: botao.height - 12 };

  expect((await marcaDaRede(page, dentro)).cobertura).toBeLessThan(0.001);
});

test.describe('a rede se desenha à frente de quem rola', () => {
  /** Quanto da rede há numa faixa da página, de 60 px de altura, com a página parada em `y`. */
  async function redeNaFaixa(page: Page, faixa: number, y: number) {
    await rolarParado(page, y);
    const { width } = page.viewportSize() ?? COMPUTADOR;
    return (await marcaDaRede(page, { x: 0, y: faixa - y, width, height: 60 })).cobertura;
  }

  test('R-10: o que está no pé da tela só se desenha ao rolar mais, e recolhe ao subir', async ({ page }) => {
    await fingirEmDia(page, { fios: 60 });
    await page.goto('/');
    await page.evaluate(() => document.fonts.ready);
    const { height } = page.viewportSize() ?? COMPUTADOR;
    const y = Math.round((await topoDe(page, '#t-clinicas')) - height * 0.6);
    const pe = y + height - 60;

    const antes = await redeNaFaixa(page, pe, y);
    const depois = await redeNaFaixa(page, pe, y + 400);
    const deVolta = await redeNaFaixa(page, pe, y);

    expect(depois).toBeGreaterThan(antes + 0.05);
    expect(deVolta).toBeCloseTo(antes, 2);
  });

  test('R-10: com movimento reduzido, ela aparece inteira, e parada', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await fingirEmDia(page);
    await page.goto('/');
    await page.evaluate(() => document.fonts.ready);
    const { height } = page.viewportSize() ?? COMPUTADOR;
    const y = Math.round((await topoDe(page, '#t-clinicas')) - height * 0.6);
    const pe = y + height - 60;

    const noPe = await redeNaFaixa(page, pe, y);
    const maisAlto = await redeNaFaixa(page, pe, y + 400);

    expect(noPe).toBeGreaterThan(0.05);
    // O mesmo pedaço da página mostra o mesmo desenho, role a pessoa quanto rolar.
    expect(maisAlto).toBeCloseTo(noPe, 1);

    // E, sem ninguém rolar, o tempo e o cursor não mudam nada nele.
    const foto = () => page.screenshot({ clip: { x: 0, y: 100, width: 300, height: 260 }, scale: 'css' });
    const antes = await foto();
    await page.mouse.move(150, 230);
    await page.evaluate(async () => {
      for (let i = 0; i < 30; i++) await new Promise(requestAnimationFrame);
    });
    expect(antes.equals(await foto())).toBe(true);
  });
});

test.describe('sem a rede, a página funciona igual', () => {
  const telaCheia = (page: Page) => {
    const { width, height } = page.viewportSize() ?? COMPUTADOR;
    return { x: 0, y: 0, width, height };
  };

  for (const { falta, abre } of [
    { falta: 'sem WebGL2', abre: false },
    { falta: 'sem placa de vídeo', abre: true },
  ])
    test(`R-10: ${falta}, ela não aparece, nada falha, e os títulos chegam`, async ({ page }) => {
      const erros: string[] = [];
      page.on('pageerror', (erro) => erros.push(String(erro)));
      await page.addInitScript((abre) => {
        const original = HTMLCanvasElement.prototype.getContext as (tipo: string, jeito?: object) => unknown;
        HTMLCanvasElement.prototype.getContext = function (
          this: HTMLCanvasElement,
          tipo: string,
          jeito = {},
        ) {
          // Sem placa, o navegador só entrega o desenho por programa a quem aceita um contexto lento.
          const aceitaLento = !(
            'failIfMajorPerformanceCaveat' in jeito && jeito.failIfMajorPerformanceCaveat
          );
          return abre && aceitaLento ? original.call(this, tipo, jeito) : null;
        } as typeof HTMLCanvasElement.prototype.getContext;
      }, abre);
      await page.goto('/');
      await esperarParar(page, { semRede: true });

      expect((await marcaDaRede(page, telaCheia(page))).cobertura).toBeLessThan(0.001);
      const y = (await topoDe(page, '#t-rotina')) - 100;
      await page.evaluate((y) => scrollTo({ top: y, behavior: 'instant' }), y);
      await expect(page.locator('#t-rotina .palavra').last()).toHaveCSS('opacity', '1');
      expect(erros).toEqual([]);
    });

  test('R-10: com o contexto perdido ela some, e volta quando ele é recuperado', async ({ page }) => {
    await fingirEmDia(page);
    await page.goto('/');
    await esperarParar(page);
    const meio = { x: 0, y: 400, width: page.viewportSize()?.width ?? 1440, height: 200 };
    const antes = (await marcaDaRede(page, meio)).cobertura;
    const extensao = await page.locator('.rede-de-luz').evaluateHandle((el: HTMLCanvasElement) => {
      const perda = el.getContext('webgl2')?.getExtension('WEBGL_lose_context');
      if (!perda) throw new Error('o navegador não simula a perda do contexto');
      return perda;
    });

    await extensao.evaluate((perda) => perda.loseContext());
    await expect(page.locator('.rede-de-luz')).toBeHidden();

    await extensao.evaluate((perda) => perda.restoreContext());
    await expect(page.locator('.rede-de-luz')).toBeVisible();
    await esperarParar(page);
    expect(antes).toBeGreaterThan(0.05);
    expect((await marcaDaRede(page, meio)).cobertura).toBeCloseTo(antes, 2);
  });

  // A queda pode vir antes de a rede existir, com os programas ainda compilando: na hora, ou já com a volta em seguida.
  for (const [caso, volta] of [
    ['cai enquanto ela é montada', 'depois'],
    ['cai e volta enquanto ela é montada', 'logo'],
  ])
    test(`R-10: com o contexto que ${caso}, a tela não cobre a página, e a rede aparece quando ele volta`, async ({
      page,
    }) => {
      const erros: string[] = [];
      page.on('pageerror', (erro) => erros.push(String(erro)));
      await fingirEmDia(page);
      await page.addInitScript((volta) => {
        // A compilação dura até a queda, como numa placa ocupada. O navegador dos testes compila na hora e nem sempre
        // sabe responder se terminou.
        const COMPLETION_STATUS_KHR = 0x91b1;
        const { getExtension, getProgramParameter } = WebGL2RenderingContext.prototype;
        Object.assign(WebGL2RenderingContext.prototype, {
          getExtension(this: WebGL2RenderingContext, nome: 'WEBGL_lose_context') {
            if (String(nome) === 'KHR_parallel_shader_compile') return { COMPLETION_STATUS_KHR };
            return Reflect.apply(getExtension, this, [nome]);
          },
          getProgramParameter(this: WebGL2RenderingContext, programa: WebGLProgram, nome: number) {
            if (nome !== COMPLETION_STATUS_KHR) return getProgramParameter.call(this, programa, nome);
            return 'caiu' in window;
          },
        });
        const abrir = HTMLCanvasElement.prototype.getContext as (tipo: string, jeito?: object) => unknown;
        HTMLCanvasElement.prototype.getContext = function (
          this: HTMLCanvasElement,
          tipo: string,
          jeito?: object,
        ) {
          const jaTinha = 'perda' in window;
          const gl = abrir.call(this, tipo, jeito) as WebGL2RenderingContext;
          if (jaTinha) return gl;
          const perda = gl.getExtension('WEBGL_lose_context');
          Object.assign(window, { perda });
          this.addEventListener('webglcontextlost', () => {
            Object.assign(window, { caiu: true });
            if (volta === 'logo') setTimeout(() => perda?.restoreContext());
          });
          setTimeout(() => perda?.loseContext());
          return gl;
        } as typeof HTMLCanvasElement.prototype.getContext;
      }, volta);
      await page.goto('/');
      await page.waitForFunction(() => 'caiu' in window);
      const rede = page.locator('.rede-de-luz');

      if (volta === 'depois') {
        await expect(rede).toBeHidden();
        await page.evaluate(() =>
          (window as unknown as { perda: WEBGL_lose_context }).perda.restoreContext(),
        );
      }

      await expect(rede).toBeVisible();
      await esperarParar(page);
      // Uma tela branca por cima da página também marcaria a foto: a rede só existe com o contexto de volta.
      expect(await rede.evaluate((el: HTMLCanvasElement) => el.getContext('webgl2')?.isContextLost())).toBe(
        false,
      );
      const meio = { x: 0, y: 400, width: page.viewportSize()?.width ?? 1440, height: 200 };
      expect((await marcaDaRede(page, meio)).cobertura).toBeGreaterThan(0.05);
      expect(erros).toEqual([]);
    });

  test('R-10: na impressão e com cores forçadas, ela não aparece', async ({ page }) => {
    await page.goto('/');
    const rede = page.locator('.rede-de-luz');
    await expect(rede).toBeVisible();

    await page.emulateMedia({ media: 'print' });
    await expect(rede).toBeHidden();

    await page.emulateMedia({ media: 'screen', forcedColors: 'active' });
    await expect(rede).toBeHidden();
  });
});

test('R-10: tocar num campo não faz a rede ler os textos da página outra vez, e abrir uma pergunta faz', async ({
  page,
}) => {
  await fingirEmDia(page, { fios: 60 });
  await page.goto('/');
  await rolarParado(page, await topoDe(page, '.perguntas'));
  const leituras = await page.evaluateHandle(() => {
    const leituras = { textos: 0 };
    const criar = document.createRange;
    document.createRange = () => {
      leituras.textos += 1;
      return criar.call(document);
    };
    return leituras;
  });
  const textos = () => leituras.evaluate((l) => l.textos);

  // Num aparelho lento, a fonte chega depois da primeira leitura: ela relê ali, e não no primeiro toque.
  await page.evaluate(() => document.fonts.dispatchEvent(new Event('loadingdone')));
  const comAFonte = await textos();
  await page.locator('#conversa textarea').focus({ timeout: 5000 });
  await esperarParar(page);
  const aoTocar = await textos();
  await page.locator('.perguntas summary').last().click();
  await esperarParar(page);

  expect(comAFonte).toBeGreaterThan(0);
  expect(aoTocar).toBe(comAFonte);
  expect(await textos()).toBeGreaterThan(aoTocar);
});

test('R-10: numa tela que passa a ter o dobro da densidade, a rede acompanha no quadro seguinte', async ({
  page,
}) => {
  await fingirEmDia(page, { fios: 60 });
  await page.goto('/');
  await esperarParar(page);
  const largura = () => page.locator('.rede-de-luz').evaluate((el: HTMLCanvasElement) => el.width);
  const antes = await largura();

  // Uma janela que muda de monitor: o mesmo tamanho em px do CSS, sem aviso de resize.
  await page.evaluate(() => Object.defineProperty(window, 'devicePixelRatio', { value: 2 }));
  await rolarParado(page, 300);

  // A nitidez da rede vai até 1,5.
  expect(await largura()).toBe(antes * 1.5);
});

test('R-10: com a página parada, a rede fica na tela sem pedir nenhum quadro', async ({ page }) => {
  await fingirEmDia(page, { fios: 60 });
  await page.goto('/');
  await rolarParado(page, 600);

  const pedidos = await page.evaluate(async () => {
    const original = window.requestAnimationFrame;
    let pedidos = 0;
    window.requestAnimationFrame = (f) => {
      pedidos += 1;
      return original.call(window, f);
    };
    for (let i = 0; i < 20; i++) await new Promise((pronto) => original.call(window, pronto));
    return pedidos;
  });

  expect(pedidos).toBe(0);
  const { width } = page.viewportSize() ?? COMPUTADOR;
  expect((await marcaDaRede(page, { x: 0, y: 60, width, height: 300 })).cobertura).toBeGreaterThan(0.02);
});

test('R-10: nada se move sozinho por mais de 5 segundos, nem ao abrir nem depois da rolagem e do cursor', async ({
  page,
}) => {
  // O relógio é o dos quadros, e não o da máquina: 50 ms por quadro, sem pular a entrada.
  await fingirEmDia(page, { ms: 50, fios: 60, salto: 50 });
  await page.goto('/');
  await esperarParar(page);
  const aoAbrir = await relogio(page);
  await rolarParado(page, 400);
  const aoRolar = await relogio(page);
  await page.mouse.move(150, 230);
  await esperarParar(page);
  const aoMexer = await relogio(page);

  // Ela liga e leva tempo para entrar: sem isso, o teste não estaria medindo a entrada.
  expect(aoAbrir.agora - aoAbrir.ligou).toBeGreaterThan(1000);
  expect(aoAbrir.agora - aoAbrir.ligou).toBeLessThan(5000);
  expect(aoRolar.agora - aoAbrir.agora).toBeLessThan(5000);
  expect(aoMexer.agora - aoRolar.agora).toBeLessThan(5000);
});

test('R-10: o cursor afasta os fios, e eles voltam quando ele sai', async ({ page }) => {
  await page.setViewportSize(COMPUTADOR);
  await fingirEmDia(page, { fios: 60 });
  await page.goto('/');
  await esperarParar(page);
  const area = { x: 640, y: 560, width: 160, height: 120 };
  const foto = () => page.screenshot({ clip: area, scale: 'css' });
  const antes = await foto();

  await page.mouse.move(700, 620);
  await esperarParar(page);
  expect(antes.equals(await foto())).toBe(false);

  await page.evaluate(() =>
    document.documentElement.dispatchEvent(new PointerEvent('pointerleave', { pointerType: 'mouse' })),
  );
  await esperarParar(page);
  expect(antes.equals(await foto())).toBe(true);
});

test.describe('em aparelho sem folga', () => {
  test.use({ deviceScaleFactor: 2, viewport: { width: 390, height: 400 } });

  /** Rola por 120 quadros com o relógio dado, em ms por quadro, e devolve quantos pixels a rede desenha de lado. */
  async function larguraDepoisDeRolar(page: Page, msPorQuadro: number) {
    await fingirEmDia(page, { ms: msPorQuadro });
    // Aqui importa a decisão, e não o desenho.
    await page.addInitScript(() => {
      WebGL2RenderingContext.prototype.drawElements = () => {};
      WebGL2RenderingContext.prototype.drawArraysInstanced = () => {};
    });
    await page.goto('/');
    await esperarParar(page);
    return page.evaluate(async () => {
      for (let i = 0; i < 120; i++) {
        scrollTo({ top: i * 6, behavior: 'instant' });
        await new Promise(requestAnimationFrame);
      }
      return document.querySelector<HTMLCanvasElement>('.rede-de-luz')?.width;
    });
  }

  test('R-10: com os quadros atrasados, a rede desce ao desenho mais leve', async ({ page }) => {
    expect(await larguraDepoisDeRolar(page, 40)).toBe(273);
  });

  test('R-10: com os quadros em dia, ela continua inteira', async ({ page }) => {
    expect(await larguraDepoisDeRolar(page, 16)).toBe(585);
  });
});

/**
 * Rola a página inteira, com a rede inteira, que é o pior caso para a leitura, e mede todos os
 * textos. `passo`: quanto rolar por vez, em frações da tela.
 */
async function medirPagina(page: Page, passo: number) {
  await fingirEmDia(page);
  await page.goto('/');
  await page.evaluate(() => document.fonts.ready);
  const { ultima, px } = await page.evaluate(
    (passo) => ({ ultima: document.documentElement.scrollHeight - innerHeight, px: innerHeight * passo }),
    passo,
  );
  const posicoes = Array.from({ length: Math.ceil(ultima / px) + 1 }, (_, i) =>
    Math.round(Math.min(i * px, ultima)),
  );
  const metade = Math.ceil(posicoes.length / 2);
  const fracos: string[] = [];
  let medidos = 0;

  // De um lado e do outro da página: num salto de mais de duas telas, o desenho não precisa alcançar a rolagem.
  for (const y of posicoes
    .slice(0, metade)
    .flatMap((y, i) => [y, ...posicoes.slice(metade + i, metade + i + 1)])) {
    await rolarParado(page, y);
    const medida = await textosSemContraste(page);
    medidos += medida.medidos;
    fracos.push(...medida.fracos.map((texto) => `em ${y}: ${texto}`));
  }
  return { medidos, fracos };
}

for (const [movimento, passo] of [
  // Um título só chega inteiro perto do meio da tela: o passo é menor, para todos passarem por ele.
  ['no-preference', 0.45],
  ['reduce', 0.65],
] as const)
  test(`R-10: todo texto tem contraste sobre a rede, o degradê e o vidro (movimento: ${movimento})`, async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await page.emulateMedia({ reducedMotion: movimento });

    const { medidos, fracos } = await medirPagina(page, passo);

    expect(medidos).toBeGreaterThan(100);
    expect(fracos).toEqual([]);
  });

for (const { caso, tela, fonte } of [
  { caso: 'com a fonte do navegador em 32 px', tela: null, fonte: 32 },
  { caso: 'com o zoom em 400%', tela: { width: 320, height: 256 }, fonte: 16 },
  { caso: 'numa tela muito alta', tela: { width: 1200, height: 1920 }, fonte: 16 },
])
  test(`R-10: ${caso}, todo texto continua com contraste sobre a rede`, async ({ page }) => {
    test.setTimeout(120_000);
    if (tela) await page.setViewportSize(tela);
    const sessao = await page.context().newCDPSession(page);
    await sessao.send('Page.setFontSizes', { fontSizes: { standard: fonte } });
    await page.emulateMedia({ reducedMotion: 'reduce' });

    const { medidos, fracos } = await medirPagina(page, 0.65);

    expect(medidos).toBeGreaterThan(100);
    expect(fracos).toEqual([]);
  });

test('R-10: numa cena presa, o nome apagado e o que acende e cresce continuam legíveis sobre a rede', async ({
  page,
}) => {
  await fingirEmDia(page);
  await page.goto('/');
  await esperarParar(page);
  const folha = await page.evaluateHandle(() => {
    const folha = new CSSStyleSheet();
    folha.replaceSync(`
      .servicos { height: 5000px !important; padding: 0 !important }
      .servicos .miolo { position: sticky !important; top: 0 !important; height: auto !important; padding-top: 100px !important }
      .servicos .painel { display: none !important }
      .servicos h3 { opacity: 0.62; width: fit-content }`);
    document.adoptedStyleSheets.push(folha);
    return folha;
  });
  await rolarParado(page, (await topoDe(page, '.servicos')) + 1200);
  // Com a altura da seção fixa, nada avisa que os nomes mudaram de lugar: pede a medida.
  await page.evaluate(() => dispatchEvent(new Event('resize')));
  await esperarParar(page);
  const apagados = await textosSemContraste(page);

  // O nome acende depois da medida, e a transformação não pede outra: a proteção já tem de cobrir o lugar dele.
  await folha.evaluate((folha) => {
    folha.insertRule(
      '.servicos h3 { transform: translateX(14px) scale(1.06) !important; transform-origin: 0 50% }',
    );
  });
  const acesos = await textosSemContraste(page);

  expect(apagados.medidos).toBeGreaterThan(5);
  expect([...apagados.fracos, ...acesos.fracos]).toEqual([]);
});

test('R-10: nenhum corte entre as seções, nem no fundo nem na rede', async ({ page }) => {
  test.setTimeout(90_000);
  // Com movimento reduzido, a rede está inteira: o que faltar de um lado é corte, e não a ponta que ainda não chegou.
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await fingirEmDia(page);
  await page.goto('/');
  await page.evaluate(() => document.fonts.ready);
  const { width, height } = page.viewportSize() ?? COMPUTADOR;
  const divisas = await page
    .locator('main > section + section')
    .evaluateAll((secoes) =>
      secoes.map((el) => ({ nome: el.id, topo: Math.round(el.getBoundingClientRect().top + scrollY) })),
    );
  const cortes: string[] = [];

  for (const { nome, topo } of divisas) {
    await rolarParado(page, topo - Math.round(height / 2));
    const y = await page.evaluate((topo) => Math.round(topo - scrollY), topo);
    const emCima = await marcaDaRede(page, { x: 0, y: y - 16, width, height: 16 });
    const embaixo = await marcaDaRede(page, { x: 0, y, width, height: 16 });
    if (Math.abs(emCima.cobertura - embaixo.cobertura) > 0.12)
      cortes.push(`rede em ${nome}: ${emCima.cobertura.toFixed(2)} e ${embaixo.cobertura.toFixed(2)}`);

    await esconderRede(page);
    const degrau = await maiorDegrau(page, { x: 0, y: y - 3, width, height: 6 });
    if (degrau > 3) cortes.push(`fundo em ${nome}: ${degrau}`);
    await page.locator('.rede-de-luz').evaluate((el: HTMLElement) => el.style.removeProperty('visibility'));
  }

  expect(divisas.length).toBeGreaterThan(5);
  expect(cortes).toEqual([]);
});
