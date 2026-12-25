// R-10: títulos e cartões chegam com a rolagem e voltam ao subir (issue #11). O estado de espera só existe
// enquanto o código de movimento o escreve: sem JavaScript, com movimento reduzido ou com uma falha, a página
// fica parada e pronta. As contas têm teste próprio em src/movimento/contas.test.ts.
import { expect, type Locator, type Page, test } from '@playwright/test';
import { exigirInteiroNaTela } from './visivel';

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

test('R-10: na rotina, a que nenhum link leva, o segundo cartão do celular chega na sua própria hora', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await page.evaluate(() => document.fonts.ready);

  // Com a seção logo abaixo do cabeçalho, onde um link pararia.
  await rolarComTopoEm(page, page.locator('#rotina'), 72 / 844);

  const cartoes = page.locator('#rotina li');
  await expect(cartoes.first()).toHaveCSS('transform', 'none');
  expect(await cartoes.nth(1).evaluate((el) => el.style.transform)).toContain('rotateX(-');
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

/**
 * Quantos títulos e textos se leem agora: inteiros na tela, abaixo do cabeçalho, sem nada transparente nem
 * escondido. O rótulo conta: o design system o mantém parado e legível "para nenhuma posição da rolagem ficar
 * vazia" (identidade-06-movimento).
 */
const legiveis = (page: Page) =>
  page.locator('main :is(h1, h2, h3, p)').evaluateAll(
    (textos) =>
      textos.filter((el) => {
        const caixa = el.getBoundingClientRect();
        const cabe =
          caixa.top >= 60 && caixa.bottom <= innerHeight && caixa.left >= 0 && caixa.right <= innerWidth;
        const dentro = [el, ...el.querySelectorAll('*')];
        const emVolta: Element[] = [];
        for (let e = el.parentElement; e; e = e.parentElement) emVolta.push(e);
        return (
          cabe &&
          !el.closest('[aria-hidden]') &&
          [...dentro, ...emVolta].every((e) => getComputedStyle(e).opacity === '1') &&
          dentro.every((e) => {
            const { visibility, color } = getComputedStyle(e);
            // Uma cor com transparência traz o quarto número: rgba(0, 0, 0, 0).
            return visibility === 'visible' && !/^rgba|\//.test(color);
          })
        );
      }).length,
  );

for (const invisivel of ['visibility: hidden', 'color: transparent'])
  test(`R-10: um rótulo com ${invisivel} não conta como texto legível`, async ({ page }) => {
    await page.goto('/');
    await page.evaluate(() => document.fonts.ready);
    // O título da rotina pela metade e a abertura já para trás: só o rótulo se lê.
    await rolarComTopoEm(page, page.locator('#t-rotina'), 0.71);
    const antes = await legiveis(page);

    await page.locator('.rotulo').evaluateAll((rotulos: HTMLElement[], invisivel) => {
      for (const rotulo of rotulos) rotulo.style.cssText = invisivel;
    }, invisivel);

    expect(await legiveis(page)).toBe(antes - 1);
  });

test.describe('onde a página para sozinha, o que está à vista está inteiro', () => {
  /** Por marcação à vista, se cada pedaço dela está pronto (1), à espera (0) ou no meio. */
  const meioCaminho = (page: Page) =>
    page.locator('[data-chega]').evaluateAll((marcados) =>
      marcados
        .map((el) => {
          const partes = el.matches('ul') ? [...el.children] : [el, ...el.querySelectorAll('.palavra')];
          return { nome: el.id || el.className, opacas: partes.map((e) => getComputedStyle(e).opacity) };
        })
        .filter(
          ({ opacas }) => opacas.some((o) => o !== '0' && o !== '1') || new Set(opacas.slice(1)).size > 1,
        ),
    );

  for (const tela of [
    { width: 2560, height: 1300 },
    { width: 820, height: 1180 },
    { width: 1440, height: 1040 },
  ])
    test(`R-10: ao abrir em ${tela.width} x ${tela.height}, nada fica pela metade`, async ({ page }) => {
      await page.setViewportSize(tela);
      await page.goto('/');
      await page.evaluate(() => document.fonts.ready);
      await rolarAte(page, 0);

      expect(await meioCaminho(page)).toEqual([]);
      // O título já cabe na tela: está escrito, e não um vazio.
      expect(await foraDoLugar(page, '#t-rotina')).toEqual([]);
    });

  for (const tela of [
    { width: 320, height: 256 },
    { width: 640, height: 256 },
    { width: 640, height: 224 },
    { width: 844, height: 390 },
  ])
    for (const [chamado, titulo] of [
      ['Fale com a Floway', '#t-conversa'],
      ['Ver os cases', '#t-cases'],
    ])
      test(`R-13: em ${tela.width} x ${tela.height}, "${chamado}" chega a um título inteiro`, async ({
        page,
      }) => {
        await page.setViewportSize(tela);
        await page.emulateMedia({ reducedMotion: 'no-preference' });
        await page.goto('/');
        await page.evaluate(() => document.fonts.ready);
        // O foco vem sem rolar: com a rolagem suave dele ainda andando, o Chromium às vezes perde a do link.
        await page
          .locator('.abertura-acoes')
          .getByRole('link', { name: chamado })
          .evaluate((el: HTMLElement) => el.focus({ preventScroll: true }));
        await page.keyboard.press('Enter');
        // Onde a página parar, o título está inteiro e à vista.
        await expect(page.locator(titulo)).toBeInViewport({ ratio: 1, timeout: 10_000 });
        let antes = -1;
        await expect
          .poll(
            async () => {
              const y = await page.evaluate(() => scrollY);
              const parou = y === antes;
              antes = y;
              return parou;
            },
            { intervals: [250], timeout: 10_000 },
          )
          .toBe(true);
        await rolarAte(page, antes);

        await exigirInteiroNaTela(page.locator(titulo));
        expect(await foraDoLugar(page, titulo)).toEqual([]);
      });

  for (const tela of [
    { width: 320, height: 256 },
    { width: 640, height: 256 },
    { width: 390, height: 844 },
    { width: 1440, height: 900 },
    { width: 1200, height: 1920 },
  ])
    test(`R-13: em ${tela.width} x ${tela.height}, o foco do teclado entra na conversa inteira`, async ({
      page,
    }) => {
      await page.setViewportSize(tela);
      await page.goto('/');
      // A última pergunta vem logo antes da conversa: numa tela alta, o botão já está à vista, e o Tab não rola.
      await page.locator('#perguntas summary').last().focus();
      await rolarAte(page, await page.evaluate(() => scrollY));

      for (const controle of ['Confirmar consultas', 'Responder mensagens', 'Organizar a agenda']) {
        await page.keyboard.press('Tab');
        await expect(page.getByRole('button', { name: controle, exact: true })).toBeFocused();
        await expect.poll(() => foraDoLugar(page, '#conversa .chat')).toEqual([]);
      }
    });

  test('R-13: com o botão já à vista, o Tab não rola a página, e o cartão assenta na hora', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');
    await page.evaluate(() => document.fonts.ready);
    const cartao = page.locator('#conversa .chat');
    await rolarComTopoEm(page, cartao, 0.72);
    expect(await foraDoLugar(page, '#conversa .chat')).not.toEqual([]);
    const antes = await page.evaluate(() => scrollY);
    await page
      .locator('#perguntas summary')
      .last()
      .evaluate((el: HTMLElement) => el.focus({ preventScroll: true }));

    await page.keyboard.press('Tab');

    await expect(page.getByRole('button', { name: 'Confirmar consultas', exact: true })).toBeFocused();
    await expect.poll(() => foraDoLugar(page, '#conversa .chat')).toEqual([]);
    expect(await page.evaluate(() => scrollY)).toBe(antes);
  });

  test('R-10: abrir perguntas empurra o título da conversa, e o que assentou não volta atrás', async ({
    page,
  }) => {
    await page.goto('/');
    await page.evaluate(() => document.fonts.ready);
    const titulo = page.locator('#t-conversa');
    await rolarComTopoEm(page, titulo, 0.49);
    expect(await foraDoLugar(page, '#t-conversa')).toEqual([]);
    const antes = await page.evaluate(() => scrollY);
    const alto = () => titulo.evaluate((el) => el.getBoundingClientRect().top);
    const altoAntes = await alto();

    // As duas de baixo, que estão fechadas. O clique vem do código, para a página não rolar até elas.
    await page.locator('#perguntas details:not([open]) summary').evaluateAll((perguntas: HTMLElement[]) => {
      for (const pergunta of perguntas) pergunta.click();
    });
    await rolarAte(page, antes);

    expect(await alto()).toBeGreaterThan(altoAntes + 50);
    expect(await foraDoLugar(page, '#t-conversa')).toEqual([]);
  });

  test('R-10: no fim da página, a conversa que cresce não volta a inclinar', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');
    await rolarAte(page, 1_000_000);
    const cartao = page.locator('#conversa .chat');
    const altura = () => cartao.evaluate((el: HTMLElement) => el.offsetHeight);
    const antes = await altura();

    for (const resposta of ['Confirmar consultas', 'Odontologia']) {
      await cartao.getByRole('button', { name: resposta, exact: true }).click();
      await rolarAte(page, await page.evaluate(() => scrollY));
      await expect(cartao).toHaveCSS('transform', 'none');
      await expect(cartao).toHaveCSS('opacity', '1');
    }

    expect(await altura()).toBeGreaterThan(antes);
  });
});

test.describe('quem chega à conversa por um link', () => {
  // Issue #52: o cartão parava inclinado, e ficava assim enquanto a pessoa respondia. Com a página do tamanho de
  // hoje, o fim dela está perto e esconde o defeito em algumas telas: por isso os testes a deixam mais longa, como
  // ela fica com o rodapé.

  /** Espera a página e o desenho pararem sozinhos, sem rolar por eles: a rolagem do link é suave. */
  const esperarParar = (page: Page) =>
    page.evaluate(async () => {
      const agora = () =>
        [
          scrollY,
          ...[...document.querySelectorAll<HTMLElement>('[data-chega], [data-chega] *')].map(
            (el) => el.style.cssText,
          ),
        ].join();
      for (let iguais = 0, antes = agora(); iguais < 15; ) {
        await new Promise((pronto) => requestAnimationFrame(pronto));
        iguais = agora() === antes ? iguais + 1 : 0;
        antes = agora();
      }
    });

  const alongarAPagina = (page: Page) =>
    page.locator('main').evaluate((el: HTMLElement) => {
      el.style.paddingBottom = '600px';
    });

  const porMaisUmaLinhaNoApoio = (page: Page) =>
    page.locator('#conversa .apoio').evaluate((el) => {
      const antes = el.clientHeight;
      while (el.clientHeight === antes) el.append(' mais texto');
    });

  /** Para o que só depende de onde a página para: sem o caminho suave, uma máquina lenta não muda o resultado. */
  const irDireto = (page: Page) =>
    page.evaluate(() => {
      document.documentElement.style.scrollBehavior = 'auto';
    });

  async function chegarPelaAbertura(page: Page) {
    await page.locator('.abertura').getByRole('link', { name: 'Fale com a Floway' }).click();
    await expect(page.locator('#t-conversa')).toBeInViewport({ ratio: 1, timeout: 10_000 });
  }

  async function chegarPeloCabecalho(page: Page) {
    await rolarAte(page, await page.locator('#servicos').evaluate((el: HTMLElement) => el.offsetTop));
    await page.locator('.cabecalho').getByRole('link', { name: 'Fale com a Floway' }).click();
    await expect(page.locator('#t-conversa')).toBeInViewport({ ratio: 1, timeout: 10_000 });
  }

  async function exigirCartaoReto(page: Page, quando: string) {
    await esperarParar(page);
    const cartao = page.locator('#conversa .chat');
    expect(await cartao.evaluate((el) => getComputedStyle(el).transform), quando).toBe('none');
    expect(await cartao.evaluate((el) => getComputedStyle(el).opacity), quando).toBe('1');
  }

  /** As cinco respostas, o resumo e "Mudar", com o cartão conferido em cada parada. */
  async function responderComOCartaoReto(page: Page) {
    const cartao = page.locator('#conversa .chat');
    const pergunta = cartao.getByRole('heading');
    const tocar = async (nome: string) => {
      // Mais depressa que isto, a proteção do toque duplo barra o segundo toque.
      await page.waitForTimeout(400);
      await cartao.getByRole('button', { name: nome, exact: true }).click();
    };
    const escrever = async (texto: string) => {
      await cartao.getByRole('textbox', { name: 'Escreva a sua resposta' }).fill(texto);
      await tocar('Enviar resposta');
    };

    await exigirCartaoReto(page, 'ao chegar');
    await tocar('Confirmar consultas');
    await expect(pergunta).toHaveText('A sua clínica é de quê?');
    await exigirCartaoReto(page, 'na segunda pergunta');
    await tocar('Odontologia');
    await expect(pergunta).toHaveText('Qual é o nome da clínica?');
    await exigirCartaoReto(page, 'na terceira pergunta');
    await escrever('Clínica São João');
    await expect(pergunta).toHaveText('Como você se chama?');
    await exigirCartaoReto(page, 'na quarta pergunta');
    await escrever('Conceição');
    await expect(pergunta).toHaveText('Que dia fica melhor para a gente conversar?');
    await exigirCartaoReto(page, 'no calendário');
    await tocar('Seguir sem escolher');
    await expect(pergunta).toHaveText('Confira a sua mensagem');
    await exigirCartaoReto(page, 'no resumo');
    await tocar('Mudar o que mais toma tempo');
    await expect(pergunta).toHaveText('O que mais toma tempo da recepção hoje?');
    await exigirCartaoReto(page, 'em "Mudar"');
    await tocar('Organizar a agenda');
    await expect(pergunta).toHaveText('Confira a sua mensagem');
    await exigirCartaoReto(page, 'de volta ao resumo');
  }

  for (const tela of [
    { width: 320, height: 640 },
    { width: 390, height: 844 },
    { width: 1280, height: 560 },
    { width: 1440, height: 900 },
    { width: 2560, height: 1300 },
  ])
    test(`R-10: em ${tela.width} x ${tela.height}, com a página mais longa, o cartão fica reto da chegada ao resumo`, async ({
      page,
    }) => {
      await page.setViewportSize(tela);
      await page.goto('/');
      await page.evaluate(() => document.fonts.ready);
      await alongarAPagina(page);
      await porMaisUmaLinhaNoApoio(page);

      await chegarPelaAbertura(page);

      await responderComOCartaoReto(page);
    });

  for (const [de, chegar] of [
    ['da abertura', chegarPelaAbertura],
    ['do cabeçalho', chegarPeloCabecalho],
  ] as const)
    test(`R-10: no celular, pelo chamado ${de}, o cartão fica reto da chegada ao resumo`, async ({
      page,
    }) => {
      await page.setViewportSize({ width: 390, height: 844 });
      await page.goto('/');
      await page.evaluate(() => document.fonts.ready);

      await chegar(page);

      await responderComOCartaoReto(page);
    });

  /** Dos títulos com chegada e do cartão da conversa, o que já aparece e ainda não está inteiro e reto. */
  const pelaMetade = (page: Page) =>
    page.locator('h2[data-chega] .palavra, #conversa .chat').evaluateAll((els) =>
      els.flatMap((el) => {
        const { opacity, transform } = getComputedStyle(el);
        const inteiro = opacity === '1' && transform === 'none';
        return opacity === '0' || inteiro
          ? []
          : [`${el.textContent?.trim().slice(0, 20)}: ${opacity} ${transform}`];
      }),
    );

  // Numa janela alta, "Ver os cases" para com a conversa já à vista: a parada de um link vale para a página inteira.
  for (const tela of [
    { width: 1080, height: 1920 },
    { width: 1440, height: 2000 },
    { width: 3840, height: 2160 },
  ])
    test(`R-10: em ${tela.width} x ${tela.height}, "Ver os cases" não deixa a conversa pela metade`, async ({
      page,
    }) => {
      await page.setViewportSize(tela);
      await page.goto('/');
      await page.evaluate(() => document.fonts.ready);
      await alongarAPagina(page);
      await irDireto(page);

      await page.locator('.abertura').getByRole('link', { name: 'Ver os cases' }).click();
      await expect(page).toHaveURL('/#cases');
      await esperarParar(page);

      expect(await page.evaluate(() => scrollY)).toBeGreaterThan(0);
      expect(await pelaMetade(page)).toEqual([]);
    });

  for (const [nome, ativar] of [
    ['o logo', (page: Page) => page.locator('.cabecalho-logo').click()],
    ['"Pular para o conteúdo"', (page: Page) => page.locator('.pular').press('Enter')],
  ] as const)
    test(`R-10: ${nome} leva ao topo, com tudo como ao abrir`, async ({ page }) => {
      await page.setViewportSize({ width: 1440, height: 2000 });
      await page.goto('/');
      await page.evaluate(() => document.fonts.ready);
      await alongarAPagina(page);
      await irDireto(page);
      await rolarAte(page, 0);
      const desenho = () =>
        page
          .locator('[data-chega], [data-chega] *')
          .evaluateAll((els) => els.map((el) => (el as HTMLElement).style.cssText));
      const aoAbrir = await desenho();
      await rolarAte(page, 1_000_000);

      await ativar(page);
      await expect.poll(() => page.evaluate(() => scrollY), { timeout: 10_000 }).toBe(0);
      await esperarParar(page);

      expect(await desenho()).toEqual(aoAbrir);
      expect(await pelaMetade(page)).toEqual([]);
    });

  test('R-10: depois do link, subir desfaz a chegada do cartão, e descer a refaz', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 560 });
    await page.goto('/');
    await page.evaluate(() => document.fonts.ready);
    await chegarPelaAbertura(page);
    await exigirCartaoReto(page, 'ao chegar');
    const cartao = page.locator('#conversa .chat');
    const parada = await page.evaluate(() => scrollY);

    await rolarAte(page, parada - 100);
    expect(await cartao.evaluate((el) => el.style.transform)).toContain('rotateX(-');

    await rolarAte(page, parada);
    await expect(cartao).toHaveCSS('transform', 'none');
  });
});

test.describe('buscar na página', () => {
  const FRASE = 'recepção faz muita coisa que ninguém';
  const achar = (page: Page) =>
    page.evaluate((frase) => {
      getSelection()?.removeAllRanges();
      return (window as unknown as { find(texto: string): boolean }).find(frase);
    }, FRASE);

  test('R-13: a frase de um título que já chegou é achada', async ({ page }) => {
    await page.goto('/');
    await rolarComTopoEm(page, page.locator('#t-rotina'), 0.4);

    expect(await achar(page)).toBe(true);
  });

  test('R-13: com movimento reduzido, a frase é achada', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');

    expect(await achar(page)).toBe(true);
  });

  test('R-10: chegar não muda as linhas do título, em nenhuma largura', async ({ page }) => {
    await page.goto('/');
    await page.evaluate(() => document.fonts.ready);
    const linhas = () =>
      page
        .locator('h2[data-chega]')
        .evaluateAll((titulos) =>
          titulos.map((titulo) =>
            [...titulo.querySelectorAll<HTMLElement>('.palavra')]
              .map(
                (el, i, todas) =>
                  (i > 0 && el.offsetTop > todas[i - 1].offsetTop + 5 ? '/ ' : '') + el.textContent,
              )
              .join(' '),
          ),
        );
    for (const width of [320, 345, 360, 390, 412, 480, 600, 768, 900, 1024, 1440]) {
      await page.setViewportSize({ width, height: 800 });
      await rolarAte(page, 0);
      const antes = await linhas();
      await rolarAte(page, 1_000_000);

      expect(await linhas(), `em ${width} px`).toEqual(antes);
    }
  });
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
    if ((await legiveis(page)) === 0) vazias.push(y);
  }

  expect([...ordem].sort((a, b) => a - b)).toEqual(posicoes);
  expect(vazias).toEqual([]);
});

test('R-10: a rolagem é da pessoa: depois da roda do mouse, a página para onde ela mandou', async ({
  page,
}) => {
  await page.goto('/');
  await page.mouse.move(200, 400);
  // O navegador é quem rola: ninguém cancela a roda para rolar no lugar dele.
  const canceladas = await page.evaluateHandle(() => {
    const lista: boolean[] = [];
    addEventListener('wheel', (evento) => setTimeout(() => lista.push(evento.defaultPrevented)), {
      capture: true,
      passive: true,
    });
    return lista;
  });

  await page.mouse.wheel(0, 700);
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(700);
  await rolarAte(page, 700);

  expect(await page.evaluate(() => scrollY)).toBe(700);
  expect(await canceladas.jsonValue()).toEqual([false]);
});

// Com a abertura à vista, o anel ainda pode estar no giro de entrada (issue #13): aqui, ela já saiu da tela. O
// desenho ainda alcança a rolagem por alguns quadros antes de parar.
test('R-10: com a rolagem parada, nenhum quadro é pedido', async ({ page }) => {
  await page.goto('/');
  await rolarAte(page, 1000);

  const pedidos = () =>
    page.evaluate(async () => {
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

  await expect.poll(pedidos).toBe(0);
});

test('R-10: o movimento só anima transform e opacity, e não escreve nada na raiz da página', async ({
  page,
}) => {
  await page.goto('/');
  await rolarComTopoEm(page, page.locator('#t-rotina'), 0.6);

  const escritas = await page.evaluate(() =>
    [
      ...document.querySelectorAll<HTMLElement>('html, body, main, section, [data-chega], [data-chega] *'),
    ].flatMap((el) => [...el.style]),
  );

  // O display não se anima: é inline-block durante a chegada, porque uma caixa em linha não aceita transform.
  expect(new Set(escritas)).toEqual(new Set(['display', 'opacity', 'transform', 'transform-origin']));
  expect(
    await page.locator('html, body, main, section').evaluateAll((els) => els.filter((el) => el.style.length)),
  ).toEqual([]);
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
      return [
        ...document.querySelectorAll<HTMLElement>(
          'main > section, section:not(#servicos) h2, [data-chega] > li',
        ),
      ].map((el) => [el.offsetTop, el.offsetHeight]);
    });

  // A cena dos serviços ocupa mais altura do que a grade, de propósito (R-03). Com a altura dela fixa dos dois
  // lados, o lugar de todo o resto se compara no mesmo ponto.
  const fixarServicos = (page: Page) =>
    page.locator('#servicos').evaluate((secao) => {
      secao.style.height = '1000px';
    });

  test('R-10: o movimento não muda o lugar nem a altura de nada', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    await page.evaluate(() => {
      for (const titulo of document.querySelectorAll('h2')) titulo.replaceChildren(titulo.textContent ?? '');
    });
    await fixarServicos(page);
    const semMovimento = await medidas(page);

    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.goto('/');
    await rolarAte(page, 500);
    await fixarServicos(page);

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
    expect(await foraDoLugar(page)).not.toEqual([]);

    await page.emulateMedia({ media: 'print' });

    await expect.poll(() => foraDoLugar(page)).toEqual([]);
  });

  test('R-10: o aviso de impressão deixa tudo pronto na hora, sem esperar um quadro', async ({ page }) => {
    await page.goto('/');
    await rolarAte(page, 0);

    const transparentes = await page.evaluate(() => {
      const contar = () =>
        [...document.querySelectorAll('.palavra, [data-chega], [data-chega] > li')].filter(
          (el) => getComputedStyle(el).opacity !== '1',
        ).length;
      const antes = contar();
      dispatchEvent(new Event('beforeprint'));
      return { antes: antes > 0, depois: contar() };
    });

    expect(transparentes).toEqual({ antes: true, depois: 0 });
  });

  test('R-13: com o zoom de pinça, tudo fica pronto, e a chegada volta quando ele acaba', async ({
    page,
  }) => {
    await page.goto('/');
    await rolarAte(page, 0);
    expect(await foraDoLugar(page)).not.toEqual([]);
    const sessao = await page.context().newCDPSession(page);

    await sessao.send('Emulation.setPageScaleFactor', { pageScaleFactor: 3 });
    await expect.poll(() => page.evaluate(() => visualViewport?.scale)).toBe(3);
    await expect.poll(() => foraDoLugar(page)).toEqual([]);

    await sessao.send('Emulation.setPageScaleFactor', { pageScaleFactor: 1 });
    await expect.poll(() => foraDoLugar(page)).not.toEqual([]);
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

    await expect.poll(() => foraDoLugar(page)).toEqual([]);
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
    // Os três títulos e o "em fluxo." do rodapé, que também sobe e também fica pronto.
    expect(erros).toEqual(Array(4).fill('falha de propósito'));
    await expect(page.locator('.rodape-cheia')).toHaveCSS('transform', 'none');
    await expect(page.locator('.rodape-letras')).toHaveCSS('opacity', '1');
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
