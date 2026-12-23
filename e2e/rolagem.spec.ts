// R-10: títulos e cartões chegam com a rolagem e voltam ao subir (issue #11). O estado de espera só existe
// enquanto o código de movimento o escreve: sem JavaScript, com movimento reduzido ou com uma falha, a página
// fica parada e pronta. As contas têm teste próprio em src/movimento/contas.test.ts.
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

const opacidades = (alvos: Locator) =>
  alvos.evaluateAll((els) => els.map((el) => Number(getComputedStyle(el).opacity)));

/** O que, dentro das marcações, não está pronto e parado: transparente ou transformado. */
const foraDoLugar = (page: Page, seletor = '[data-chega]') =>
  page.locator(seletor).evaluateAll((marcados) =>
    marcados
      .flatMap((el) => [el, ...el.querySelectorAll('.palavra, :scope > *')])
      .filter((el) => getComputedStyle(el).opacity !== '1' || getComputedStyle(el).transform !== 'none')
      .map((el) => `${el.tagName} ${el.textContent?.trim().slice(0, 30)}`),
  );

test('R-10: as palavras do título chegam com a rolagem, uma depois da outra', async ({ page }) => {
  await page.goto('/');
  const titulo = page.locator('#t-rotina');
  const palavras = titulo.locator('.palavra');

  await rolarComTopoEm(page, titulo, 0.95);
  expect(await opacidades(palavras)).toEqual([0, 0, 0, 0, 0, 0, 0, 0]);

  await rolarComTopoEm(page, titulo, 0.71);
  const noMeio = await opacidades(palavras);
  expect(noMeio[0]).toBe(1);
  expect(noMeio[7]).toBe(0);

  await rolarComTopoEm(page, titulo, 0.49);
  expect(await opacidades(palavras)).toEqual([1, 1, 1, 1, 1, 1, 1, 1]);
});

test('R-10: ao subir, o título volta ao estado anterior', async ({ page }) => {
  await page.goto('/');
  const titulo = page.locator('#t-rotina');
  await rolarComTopoEm(page, titulo, 0.71);
  const naDescida = await opacidades(titulo.locator('.palavra'));

  await rolarComTopoEm(page, titulo, 0.3);
  await rolarComTopoEm(page, titulo, 0.71);

  expect(await opacidades(titulo.locator('.palavra'))).toEqual(naDescida);
});

test('R-10: cada cartão da rotina chega com a rolagem e volta ao subir', async ({ page }) => {
  await page.goto('/');
  const ultimo = page.locator('#rotina li').nth(2);

  await rolarComTopoEm(page, ultimo, 0.97);
  await expect(ultimo).toHaveCSS('opacity', '0');

  await rolarComTopoEm(page, ultimo, 0.4);
  await expect(ultimo).toHaveCSS('opacity', '1');

  await rolarComTopoEm(page, ultimo, 0.97);
  await expect(ultimo).toHaveCSS('opacity', '0');
});

test('R-10: no computador, os cartões das pontas assentam em 3 graus, e o do meio, reto', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  const cartoes = page.locator('#rotina li');

  await rolarComTopoEm(page, cartoes.first(), 0.4);

  expect(await cartoes.evaluateAll((els) => els.map((el) => el.style.transform))).toEqual([
    'perspective(1100px) rotateY(3deg)',
    'none',
    'perspective(1100px) rotateY(-3deg)',
  ]);
});

test('R-10: no celular, os cartões assentam retos', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  const cartoes = page.locator('#rotina li');

  await rolarComTopoEm(page, cartoes.last(), 0.4);

  expect(await cartoes.evaluateAll((els) => els.map((el) => el.style.transform))).toEqual([
    'none',
    'none',
    'none',
  ]);
});

test('R-10: cartões empilhados numa tela larga também assentam retos', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await page.locator('.rotina-cartoes').evaluate((lista: HTMLElement) => {
    lista.style.display = 'block';
  });
  const cartoes = page.locator('#rotina li');

  await rolarComTopoEm(page, cartoes.last(), 0.4);

  expect(await cartoes.evaluateAll((els) => els.map((el) => el.style.transform))).toEqual([
    'none',
    'none',
    'none',
  ]);
});

test('R-10: um espaço que não separa continua sem separar as palavras do título', async ({ page }) => {
  await page.route('/', async (rota) => {
    const resposta = await rota.fetch();
    const corpo = (await resposta.text()).replace('coisa que ninguém', 'coisa que&nbsp;ninguém');
    await rota.fulfill({ response: resposta, body: corpo });
  });
  await page.goto('/');

  await expect(page.locator('#t-rotina .palavra')).toHaveText([
    'A',
    'recepção',
    'faz',
    'muita',
    'coisa',
    'que ninguém',
    'vê.',
  ]);
});

test('R-10: o cartão da conversa chega inclinado e assenta reto', async ({ page }) => {
  await page.goto('/');
  const cartao = page.locator('#conversa .chat');

  await rolarComTopoEm(page, cartao, 0.8);
  expect(await cartao.evaluate((el) => el.style.transform)).toContain('rotateX(-');

  await rolarComTopoEm(page, cartao, 0.44);
  await expect(cartao).toHaveCSS('transform', 'none');
  await expect(cartao).toHaveCSS('opacity', '1');
});

test('R-10: no fim da página, tudo chegou', async ({ page }) => {
  await page.goto('/');

  await rolarAte(page, 1_000_000);

  expect(await foraDoLugar(page, '#conversa [data-chega]')).toEqual([]);
});

test('R-10: de 100 em 100 px, toda posição tem um título ou texto legível na tela', async ({ page }) => {
  test.setTimeout(60_000);
  await page.goto('/');
  await page.evaluate(() => document.fonts.ready);
  const ultima = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
  const vazias: number[] = [];

  // De um lado e do outro da página: num salto de mais de duas telas, o desenho não precisa alcançar a rolagem.
  const posicoes = Array.from({ length: Math.ceil(ultima / 100) + 1 }, (_, i) => i * 100);
  const metade = Math.ceil(posicoes.length / 2);
  const ordem = posicoes
    .slice(0, metade)
    .flatMap((y, i) => [y, ...posicoes.slice(metade + i, metade + i + 1)]);
  for (const y of ordem) {
    await rolarAte(page, y);
    // Legível: inteiro na tela, abaixo do cabeçalho, com opacidade 1 em tudo. O rótulo conta: o design system
    // o mantém parado e legível "para nenhuma posição da rolagem ficar vazia" (identidade-06-movimento).
    const legiveis = await page.locator('main :is(h1, h2, h3, p)').evaluateAll(
      (textos) =>
        textos.filter((el) => {
          const caixa = el.getBoundingClientRect();
          const cabe =
            caixa.top >= 60 && caixa.bottom <= innerHeight && caixa.left >= 0 && caixa.right <= innerWidth;
          const partes = [el, ...el.querySelectorAll('*')];
          for (let e = el.parentElement; e; e = e.parentElement) partes.push(e);
          return (
            cabe && partes.every((e) => getComputedStyle(e).opacity === '1') && !el.closest('[aria-hidden]')
          );
        }).length,
    );
    if (legiveis === 0) vazias.push(y);
  }

  expect([...ordem].sort((a, b) => a - b)).toEqual(posicoes);
  expect(vazias).toEqual([]);
});

test('R-10: a rolagem é da pessoa: depois da roda do mouse, a página para onde ela mandou', async ({
  page,
}) => {
  await page.goto('/');
  await page.mouse.move(200, 400);

  await page.mouse.wheel(0, 700);
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(700);
  await rolarAte(page, 700);

  expect(await page.evaluate(() => scrollY)).toBe(700);
});

test('R-10: com a rolagem parada, nenhum quadro é pedido', async ({ page }) => {
  await page.goto('/');
  await rolarAte(page, 600);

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

test('R-10: o movimento só escreve transform e opacity, e nada na raiz da página', async ({ page }) => {
  await page.goto('/');
  await rolarComTopoEm(page, page.locator('#t-rotina'), 0.6);

  const escritas = await page.evaluate(() =>
    [
      ...document.querySelectorAll<HTMLElement>('html, body, main, section, [data-chega], [data-chega] *'),
    ].flatMap((el) => [...el.style]),
  );

  expect(new Set(escritas)).toEqual(new Set(['opacity', 'transform', 'transform-origin']));
  expect(
    await page.locator('html, body, main, section').evaluateAll((els) => els.map((el) => el.style.length)),
  ).toEqual([0, 0, 0, 0, 0, 0, 0, 0]);
});

test('R-13: separar as palavras não muda o que o leitor de tela ouve no título', async ({ page }) => {
  await page.goto('/');

  await expect(page.locator('#t-rotina .palavra')).toHaveCount(8);
  await expect(
    page.getByRole('heading', { name: 'A recepção faz muita coisa que ninguém vê.', exact: true }),
  ).toHaveCount(1);
});

test.describe('o tamanho da página', () => {
  const medidas = (page: Page) =>
    page.evaluate(async () => {
      await document.fonts.ready;
      return [...document.querySelectorAll<HTMLElement>('main > section, h2, [data-chega] > li')].map(
        (el) => [el.offsetTop, el.offsetHeight],
      );
    });

  test('R-10: o movimento não muda o lugar nem a altura de nada', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    await page.evaluate(() => {
      for (const titulo of document.querySelectorAll('h2')) titulo.replaceChildren(titulo.textContent ?? '');
    });
    const semMovimento = await medidas(page);

    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.goto('/');
    await rolarAte(page, 500);

    expect(await medidas(page)).toEqual(semMovimento);
  });
});

test.describe('parado e pronto', () => {
  test('R-10: com movimento reduzido, nada fica escondido nem fora do lugar', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');

    await rolarAte(page, 300);

    expect(await foraDoLugar(page)).toEqual([]);
  });

  test('R-10: ligar o movimento reduzido no meio da visita deixa tudo pronto', async ({ page }) => {
    await page.goto('/');
    await rolarAte(page, 300);
    expect(await foraDoLugar(page)).not.toEqual([]);

    await page.emulateMedia({ reducedMotion: 'reduce' });

    await expect.poll(() => foraDoLugar(page)).toEqual([]);
  });

  test('R-10: desligar o movimento reduzido no meio da visita liga a chegada', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');

    await page.emulateMedia({ reducedMotion: 'no-preference' });

    await expect.poll(() => foraDoLugar(page, '#t-conversa')).not.toEqual([]);
  });

  test('R-10: no papel, tudo aparece', async ({ page }) => {
    await page.goto('/');
    await rolarAte(page, 0);

    await page.emulateMedia({ media: 'print' });

    expect(await foraDoLugar(page)).toEqual([]);
  });
});

test.describe('com o JavaScript bloqueado', () => {
  test.use({ javaScriptEnabled: false });

  test('R-10: sem JavaScript, nada fica escondido nem fora do lugar', async ({ page }) => {
    await page.goto('/');

    expect(await foraDoLugar(page)).toEqual([]);
    expect(await page.locator('[data-chega]').count()).toBeGreaterThan(0);
  });
});

test.describe('quando o código de movimento falha', () => {
  test('R-10: num navegador sem uma peça que o movimento usa, a conversa liga e a página fica pronta', async ({
    page,
  }) => {
    await page.addInitScript(() => {
      Reflect.deleteProperty(window, 'ResizeObserver');
    });
    await page.goto('/');

    await expect(page.locator('#conversa .chat')).toHaveAttribute('data-ligada', '');
    await rolarAte(page, 0);
    expect(await foraDoLugar(page)).toEqual([]);
  });

  test('R-10: ao ligar o movimento reduzido, um elemento que falha não prende os outros', async ({
    page,
  }) => {
    // O primeiro pedido de soltar quebra; os seguintes funcionam.
    await page.addInitScript(() => {
      const original = Object.assign;
      let quebrou = false;
      Object.assign = (alvo: object, ...fontes: { opacity?: string }[]) => {
        if (fontes[0]?.opacity === '' && !quebrou) {
          quebrou = true;
          throw new Error('falha de propósito');
        }
        return original(alvo, ...fontes);
      };
    });
    await page.goto('/');
    await rolarAte(page, 0);

    await page.emulateMedia({ reducedMotion: 'reduce' });

    await expect.poll(() => foraDoLugar(page, '.rotina-cartoes, #t-conversa')).toEqual([]);
  });

  test('R-10: uma falha no meio do desenho deixa o título pronto, e os cartões seguem chegando', async ({
    page,
  }) => {
    // A segunda palavra que sobe quebra: a primeira já ficou escondida.
    await page.addInitScript(() => {
      const original = Object.assign;
      let quantas = 0;
      Object.assign = (alvo: object, ...fontes: { transform?: string }[]) => {
        if (fontes[0]?.transform?.startsWith('translateY(')) {
          quantas += 1;
          if (quantas > 1) throw new Error('falha de propósito');
        }
        return original(alvo, ...fontes);
      };
    });
    const erros: string[] = [];
    page.on('pageerror', (erro) => erros.push(erro.message));
    await page.goto('/');

    await rolarAte(page, 0);

    expect(await foraDoLugar(page, 'h2[data-chega]')).toEqual([]);
    expect(await foraDoLugar(page, '.rotina-cartoes')).not.toEqual([]);
    expect(erros).toEqual(['falha de propósito', 'falha de propósito', 'falha de propósito']);
  });

  test('R-10: uma marcação que não existe fica parada e pronta, e o resto chega', async ({ page }) => {
    await page.route('/', async (rota) => {
      const resposta = await rota.fetch();
      const corpo = (await resposta.text()).replace('data-chega="cartoes"', 'data-chega="cartas"');
      await rota.fulfill({ response: resposta, body: corpo });
    });
    await page.goto('/');

    await rolarAte(page, 0);

    expect(await foraDoLugar(page, '.rotina-cartoes')).toEqual([]);
    expect(await foraDoLugar(page, '#t-rotina')).not.toEqual([]);
  });
});
