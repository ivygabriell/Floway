// R-03 e R-10: a cena presa dos seis serviços (issue #14), com o movimento ligado, como em
// R-03-servicos-rolando e R-03-servicos-escolhido. Os seis nomes acendem um por vez conforme a rolagem, e o
// painel troca. A grade, que vale sem a cena, está em servicos.spec.ts e cena-grade.spec.ts.
import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test } from '@playwright/test';
import { oQueAparece, pararEm, pararNoServico, SERVICOS, textosCobertos, trechoPreso } from './cena';
import { contrasteDoDesenho, corNoPonto, piorContrasteDoTexto } from './pixels';
import { exigirInteiroNaTela } from './visivel';

async function abrir(page: Page) {
  await page.goto('/');
  await page.evaluate(() => document.fonts.ready);
  await expect(page.locator('.servicos')).toHaveAttribute('data-cena', '');
}

for (const [i, servico] of SERVICOS.entries()) {
  test(`R-03: descendo, "${servico}" acende sozinho, com o painel inteiro e nada por cima`, async ({
    page,
  }) => {
    await abrir(page);
    await pararEm(page, 0);

    await pararNoServico(page, i);

    expect(await oQueAparece(page)).toEqual({ acesos: [i], paineis: [i], pelaMetade: 0 });
    await exigirInteiroNaTela(page.locator('.servicos h3').nth(i));
    await exigirInteiroNaTela(page.locator('.painel').nth(i));
    expect(await textosCobertos(page, i)).toEqual([]);
  });

  test(`R-10: subindo, "${servico}" volta a acender sozinho, com o painel inteiro`, async ({ page }) => {
    await abrir(page);
    await pararEm(page, (await trechoPreso(page)).solta + 300);

    await pararNoServico(page, i);

    expect(await oQueAparece(page)).toEqual({ acesos: [i], paineis: [i], pelaMetade: 0 });
    await exigirInteiroNaTela(page.locator('.painel').nth(i));
    expect(await textosCobertos(page, i)).toEqual([]);
  });

  test(`R-10: na cena, os textos de "${servico}" contrastam com o fundo real, pixel a pixel`, async ({
    page,
  }) => {
    await abrir(page);
    await pararNoServico(page, i);
    const item = `.servicos-lista > li:nth-child(${i + 1})`;

    expect(await piorContrasteDoTexto(page, `${item} > h3`)).toBeGreaterThanOrEqual(4.5);
    expect(await piorContrasteDoTexto(page, `${item} figcaption`)).toBeGreaterThanOrEqual(4.5);
    expect(await piorContrasteDoTexto(page, `${item} .painel > p`)).toBeGreaterThanOrEqual(4.5);
  });
}

test('R-10: o nome que não está escolhido passa de 3:1 sobre o fundo real', async ({ page }) => {
  await abrir(page);
  await pararNoServico(page, 5);

  expect(await piorContrasteDoTexto(page, '.servicos-lista > li:nth-child(1) > h3')).toBeGreaterThanOrEqual(
    3,
  );
  expect(await piorContrasteDoTexto(page, '.servicos-lista > li:nth-child(5) > h3')).toBeGreaterThanOrEqual(
    3,
  );
});

test('R-03: de 100 em 100 px, descendo e subindo, há sempre um serviço só, inteiro, e os seis na ordem', async ({
  page,
}) => {
  test.setTimeout(60_000);
  await abrir(page);
  const { prende, solta } = await trechoPreso(page);
  const descendo: number[] = [];
  for (let y = Math.ceil(prende); y <= solta; y += 100) descendo.push(y);
  const vistos: number[] = [];
  const errados: string[] = [];

  for (const y of [...descendo, ...descendo.toReversed()]) {
    await pararEm(page, y);
    const { acesos, paineis, pelaMetade } = await oQueAparece(page);
    const cobertos = await textosCobertos(page, acesos[0] ?? 0);
    if (acesos.length !== 1 || paineis.join() !== acesos.join() || pelaMetade > 0 || cobertos.length > 0)
      errados.push(`${y}: nomes ${acesos}, painéis ${paineis}, ${pelaMetade} pela metade, ${cobertos}`);
    if (vistos.at(-1) !== acesos[0]) vistos.push(acesos[0]);
  }

  expect(errados).toEqual([]);
  expect(vistos).toEqual([0, 1, 2, 3, 4, 5, 4, 3, 2, 1, 0]);
});

test('R-03: com a rolagem parada bem na divisa de dois serviços, só um aparece', async ({ page }) => {
  await abrir(page);
  const { prende, solta } = await trechoPreso(page);
  const divisa = prende + (solta - prende) / 2;

  await pararEm(page, divisa - 2);
  expect(await oQueAparece(page)).toEqual({ acesos: [2], paineis: [2], pelaMetade: 0 });
  await pararEm(page, divisa + 2);
  expect(await oQueAparece(page)).toEqual({ acesos: [3], paineis: [3], pelaMetade: 0 });
});

test('R-03: durante a troca, nunca há dois painéis legíveis ao mesmo tempo', async ({ page }) => {
  await abrir(page);
  await pararNoServico(page, 1);
  const { prende, solta } = await trechoPreso(page);

  const quadros = await page.evaluate(
    async (y) => {
      const paineis = [...document.querySelectorAll('.painel')];
      const lidos: number[][] = [];
      scrollTo({ top: y, behavior: 'instant' });
      for (const inicio = performance.now(); performance.now() - inicio < 600; ) {
        await new Promise((pronto) => requestAnimationFrame(pronto));
        lidos.push(paineis.map((p) => Number(getComputedStyle(p).opacity)));
      }
      return lidos;
    },
    prende + ((solta - prende) * 2.5) / 6,
  );

  // A troca passa pelo meio: sem isso, o teste não teria visto troca nenhuma.
  expect(quadros.some((q) => q[1] > 0 && q[1] < 1)).toBe(true);
  expect(quadros.filter((q) => q.filter((o) => o > 0.5).length > 1)).toEqual([]);
  expect(quadros.at(-1)).toEqual([0, 0, 1, 0, 0, 0]);
});

test('R-10: a cena fica presa sem segurar a rolagem: a roda do mouse anda o que a pessoa mandou', async ({
  page,
}) => {
  await abrir(page);
  await pararNoServico(page, 1);
  const antes = await page.evaluate(() => scrollY);
  const topoDoPalco = () =>
    page.locator('.servicos .miolo').evaluate((el) => Math.round(el.getBoundingClientRect().top));
  expect(await topoDoPalco()).toBe(0);

  await page.mouse.move(150, 400);
  await page.mouse.wheel(0, 300);

  await expect.poll(() => page.evaluate(() => scrollY)).toBeCloseTo(antes + 300, 0);
  await pararEm(page, antes + 300);
  expect(await topoDoPalco()).toBe(0);
  expect(await page.evaluate(() => scrollY)).toBeCloseTo(antes + 300, 0);
});

for (const height of [844, 700])
  test(`R-10: em 390 x ${height}, a sombra do painel passa inteira para a seção seguinte`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height });
    await abrir(page);
    const divisa = await page.locator('#clinicas').evaluate((el) => el.getBoundingClientRect().top + scrollY);
    await pararEm(page, divisa - height / 2);
    const topo = await page.locator('#clinicas').evaluate((el) => Math.round(el.getBoundingClientRect().top));

    // No meio da largura do painel, onde a sombra é mais forte: 2 px acima e 1 px abaixo da divisa.
    const canais = (cor: string) => (cor.match(/\d+/g) ?? []).map(Number);
    const acima = canais(await corNoPonto(page, 195, topo - 2));
    const abaixo = canais(await corNoPonto(page, 195, topo + 1));

    expect(acima[0], 'a sombra chega à divisa').toBeLessThan(230);
    expect(Math.max(...acima.map((c, i) => Math.abs(c - abaixo[i])))).toBeLessThanOrEqual(12);
  });

// O gesto de rolar do protocolo do Chromium não move a página no Linux do CI. O que trava o dedo é alguém cancelar o
// toque ou o estilo proibir a rolagem: isto se confere igual em qualquer sistema.
test('R-10: a cena fica presa sem segurar o dedo: ninguém cancela o toque nem proíbe a rolagem', async ({
  page,
}) => {
  await page.goto('/');
  await expect(page.locator('.servicos')).toHaveAttribute('data-cena', '');
  await pararNoServico(page, 1);

  const presos = await page.locator('.servicos').evaluate((secao) => {
    const nome = (el: Element) => `${el.tagName} ${el.className}`.trim();
    const acima: Element[] = [];
    for (let el = secao.parentElement; el; el = el.parentElement) acima.push(el);
    const dentro = [secao, ...secao.querySelectorAll('*')];
    const cancelados = dentro.filter((el) =>
      ['touchstart', 'touchmove'].some(
        (tipo) => !el.dispatchEvent(new TouchEvent(tipo, { bubbles: true, cancelable: true })),
      ),
    );
    const proibidos = [...acima, ...dentro].filter((el) => getComputedStyle(el).touchAction !== 'auto');
    return { cancelados: cancelados.map(nome), proibidos: proibidos.map(nome) };
  });

  expect(presos).toEqual({ cancelados: [], proibidos: [] });
});

test('R-10: depois da troca, a cena parada não pede quadro nenhum', async ({ page }) => {
  await abrir(page);
  await pararNoServico(page, 3);

  const pedidos = await page.evaluate(async () => {
    const original = window.requestAnimationFrame;
    let quantos = 0;
    window.requestAnimationFrame = (f) => {
      quantos += 1;
      return original.call(window, f);
    };
    await new Promise((pronto) => setTimeout(pronto, 400));
    window.requestAnimationFrame = original;
    return quantos;
  });

  expect(pedidos).toBe(0);
});

test('R-10: na troca, só transform e opacity mudam, com a ordem de empilhar, e nada na seção', async ({
  page,
}) => {
  await abrir(page);
  await pararNoServico(page, 2);

  const escritas = await page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>('.servicos, .servicos *')].flatMap((el) => [...el.style]),
  );

  expect(new Set(escritas)).toEqual(new Set(['opacity', 'transform', 'z-index']));
  expect(await page.locator('.servicos').evaluate((el) => el.style.length)).toBe(0);
});

test('R-13: pelo teclado, a seta para baixo passa pelos seis, na ordem', async ({ page }) => {
  await abrir(page);
  const { prende, solta } = await trechoPreso(page);
  await pararEm(page, prende);
  const vistos: number[] = [];

  while ((await page.evaluate(() => scrollY)) < solta) {
    const antes = await page.evaluate(() => scrollY);
    await page.keyboard.press('ArrowDown');
    await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(antes);
    await page.evaluate(() => new Promise((pronto) => setTimeout(pronto, 120)));
    await pararEm(page, await page.evaluate(() => scrollY));
    const [aceso] = (await oQueAparece(page)).acesos;
    if (vistos.at(-1) !== aceso) vistos.push(aceso);
  }

  expect(vistos).toEqual([0, 1, 2, 3, 4, 5]);
});

test('R-13: o Tab não para em nada invisível: a cena não tem controle nenhum', async ({ page }) => {
  await abrir(page);

  await expect(page.locator('.servicos').locator('a, button, input, summary, [tabindex]')).toHaveCount(0);
});

test('R-13: em qualquer parada, o leitor de tela encontra os seis nomes e as seis frases', async ({
  page,
}) => {
  await abrir(page);
  await pararNoServico(page, 4);
  const secao = page.getByRole('region', { name: 'O que a Floway faz' });

  await expect(secao.getByRole('heading', { level: 3 })).toHaveText([...SERVICOS].map(comHifen));
  await expect(secao.getByRole('figure', { name: 'Exemplo' })).toHaveCount(6);
  await expect(secao.getByRole('listitem').getByRole('paragraph').filter({ hasText: /\.$/ })).toContainText([
    'Responde as dúvidas de sempre.',
    'Lembrete, confirmação e retorno saem sozinhos, na hora certa.',
    'Agenda, fichas e retornos no mesmo lugar.',
    'A consulta no celular de quem vem.',
    'Um sistema por assinatura, sem instalar nada.',
    'Quem procura a clínica entende e marca.',
  ]);
});

/** No HTML, "Automações" traz um hífen que só aparece se a palavra quebrar. */
const comHifen = (nome: string) => nome.replace('Automações', 'Automa\u00adções');

test('R-13: a busca na página acha os seis nomes, à vista', async ({ page }) => {
  await abrir(page);
  await pararNoServico(page, 0);

  const achados = await page.evaluate(
    (nomes) => {
      const janela = window as unknown as { find(texto: string, maiusculas: boolean): boolean };
      return nomes.map((nome) => {
        getSelection()?.collapse(document.querySelector('#t-servicos'), 0);
        if (!janela.find(nome, true)) return 'não achou';
        const h3 = getSelection()?.anchorNode?.parentElement?.closest('h3');
        return h3 && Number(getComputedStyle(h3).opacity) >= 0.62 ? 'à vista' : 'escondido';
      });
    },
    [...SERVICOS],
  );

  expect(achados).toEqual(Array(6).fill('à vista'));
});

test('R-13: a cena parada não tem violação crítica nem séria', async ({ page }) => {
  await abrir(page);
  await pararNoServico(page, 3);

  const resultado = await new AxeBuilder({ page })
    .include('.servicos')
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'])
    .analyze();

  expect(
    resultado.violations.filter((v) => v.impact === 'critical' || v.impact === 'serious').map((v) => v.id),
  ).toEqual([]);
});

test('R-13: com cores forçadas, o serviço escolhido fica inteiro e nada passa por cima', async ({ page }) => {
  await page.emulateMedia({ forcedColors: 'active' });
  await abrir(page);
  await pararNoServico(page, 2);

  expect(await oQueAparece(page)).toEqual({ acesos: [2], paineis: [2], pelaMetade: 0 });
  await exigirInteiroNaTela(page.locator('.painel').nth(2));
  expect(await textosCobertos(page, 2)).toEqual([]);
  // As cores forçadas valem também para o texto que o piorContrasteDoTexto esconde: aqui a medida é a das letras
  // contra o fundo do painel, logo à esquerda delas.
  const letras = await page.locator('.painel').nth(2).locator('> p').boundingBox();
  if (!letras) throw new Error('a frase do painel não está na página');
  expect(await contrasteDoDesenho(page, letras, { x: letras.x - 8, y: letras.y })).toBeGreaterThanOrEqual(
    4.5,
  );
});

test('R-13: com o zoom de pinça, a cena não sai do lugar, e o painel do serviço fica pronto', async ({
  page,
}) => {
  await abrir(page);
  await pararNoServico(page, 2);
  const altura = () => page.locator('.servicos').evaluate((el) => el.getBoundingClientRect().height);
  const antes = await altura();
  const sessao = await page.context().newCDPSession(page);

  await sessao.send('Emulation.setPageScaleFactor', { pageScaleFactor: 3 });
  await expect.poll(() => page.evaluate(() => visualViewport?.scale)).toBe(3);
  await pararNoServico(page, 4);

  expect(await altura()).toBe(antes);
  expect(await oQueAparece(page)).toEqual({ acesos: [4], paineis: [4], pelaMetade: 0 });
});

/** Espera a rolagem do navegador acabar: no caminho, ela também passa por lugares onde não vai ficar. */
const rolagemParada = (page: Page) =>
  page.evaluate(async () => {
    let antes = -1;
    while (antes !== scrollY || scrollY === 0) {
      antes = scrollY;
      await new Promise((passou) => setTimeout(passou, 250));
    }
  });

test('R-09: um endereço que já leva à conversa para no título dela, com a cena ligada', async ({ page }) => {
  await page.goto('/#conversa');
  await expect(page.locator('.servicos')).toHaveAttribute('data-cena', '');

  await rolagemParada(page);
  await expect(page.locator('#t-conversa')).toBeInViewport({ ratio: 1, timeout: 1 });
});

// O navegador escolhe onde parar enquanto a página carrega. Se a cena ligasse depois, a página cresceria por cima da
// conversa, e a rolagem pararia nos cases. Aqui o primeiro quadro só vem depois da carga, como num aparelho lento.
test('R-09: com o primeiro quadro atrasado, o endereço que leva à conversa ainda para no título dela', async ({
  page,
}) => {
  await page.addInitScript(() => {
    const pedir = window.requestAnimationFrame.bind(window);
    const carregou = new Promise((pronto) => addEventListener('load', () => setTimeout(pronto, 300)));
    window.requestAnimationFrame = (passar) => {
      carregou.then(() => pedir(passar));
      return 0;
    };
  });
  await page.goto('/#conversa');
  await expect(page.locator('.servicos')).toHaveAttribute('data-cena', '');

  await rolagemParada(page);
  await expect(page.locator('#t-conversa')).toBeInViewport({ ratio: 1, timeout: 1 });
});
