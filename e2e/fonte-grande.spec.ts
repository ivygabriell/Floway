// R-13: quem dobra a fonte padrão do navegador, de 16 para 32 px, lê a página sem rolar de lado e sem texto
// cortado (issue #34). O zoom não serve para este teste: ele encolhe a tela junto, e as medidas em px crescem na
// mesma proporção do texto. A fonte padrão muda só o que é medido em rem, e só o protocolo do Chromium a troca.
// Fonte: https://chromedevtools.github.io/devtools-protocol/tot/Page/#method-setFontSizes
import { expect, type Locator, type Page, test } from '@playwright/test';
import { voltaInteira } from './anel-medidas';
import { pararNoServico } from './cena';
import { corNoPonto, piorContrasteDoTexto } from './pixels';
import { exigirInteiroNaTela } from './visivel';

test.use({ reducedMotion: 'reduce' });

const cartao = (page: Page) => page.locator('#conversa .chat');
const TELAS = [
  { width: 320, height: 640 },
  { width: 390, height: 844 },
  { width: 768, height: 1024 },
  { width: 1024, height: 768 },
];

/** Abre a página com a fonte padrão do navegador no tamanho dado, já com a primeira pergunta da conversa. */
async function abrirComFonte(page: Page, fonte: number, tela: { width: number; height: number }) {
  await page.setViewportSize(tela);
  const sessao = await page.context().newCDPSession(page);
  await sessao.send('Page.enable');
  await sessao.send('Page.setFontSizes', { fontSizes: { standard: fonte } });
  await page.goto('/');
  await page.evaluate(() => document.fonts.ready);
  await expect(page.locator('html')).toHaveCSS('font-size', `${fonte}px`);
  await expect(cartao(page).getByRole('heading')).toHaveText('O que mais toma tempo da recepção hoje?');
}

const abrirComFonteDobrada = (page: Page, tela: { width: number; height: number }) =>
  abrirComFonte(page, 32, tela);

async function chegarAoCalendario(page: Page) {
  const campo = cartao(page).getByRole('textbox');
  const enviar = cartao(page).getByRole('button', { name: 'Enviar resposta' });
  await cartao(page).getByRole('button', { name: 'Confirmar consultas', exact: true }).click();
  await cartao(page).getByRole('button', { name: 'Odontologia', exact: true }).click();
  await campo.fill('Clínica Exemplo');
  await enviar.click();
  await campo.fill('Ana');
  await enviar.click();
  await expect(cartao(page).getByRole('heading')).toHaveText('Que dia fica melhor para a gente conversar?');
  // A pausa de uma pessoa: perto do toque em "Enviar", o próximo contaria como toque duplo.
  await page.waitForTimeout(400);
}

async function chegarAoResumo(page: Page) {
  await chegarAoCalendario(page);
  await cartao(page).getByRole('button', { name: 'Seguir sem escolher' }).click();
  await expect(cartao(page).getByRole('heading')).toHaveText('Confira a sua mensagem');
}

const larguraAMais = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - innerWidth);

/**
 * Leva o elemento ao meio da tela rolando só a página. O scrollIntoView rola também, por dentro, a caixa com
 * overflow: hidden, e o texto que ela corta apareceria no teste, mas não para quem lê.
 */
const rolarSoAPagina = (alvo: Locator) =>
  alvo.evaluate((el) => {
    const { top, height } = el.getBoundingClientRect();
    scrollBy({ top: top + height / 2 - innerHeight / 2, behavior: 'instant' });
  });

/** As caixas que passam de um dos lados da tela. Pega também o que um overflow da seção esconderia. */
const caixasForaDaTela = (page: Page, caixas: string) =>
  page.locator(caixas).evaluateAll((els) =>
    els
      .map((el) => ({ el, caixa: el.getBoundingClientRect() }))
      .filter(({ caixa }) => caixa.left < 0 || caixa.right > innerWidth)
      .map(
        ({ el, caixa }) => `${Math.round(caixa.right)} px: ${el.textContent?.trim().replace(/\s+/g, ' ')}`,
      ),
  );

/** Os textos que passam da borda direita da caixa que deveria contê-los: a coluna, o cartão ou a linha. */
const textosForaDaCaixa = (page: Page, caixas: string) =>
  page.locator(caixas).evaluateAll((els) =>
    els
      .filter((el) => {
        const texto = document.createRange();
        texto.selectNodeContents(el);
        const { paddingRight } = getComputedStyle(el);
        const limite = el.getBoundingClientRect().right - Number.parseFloat(paddingRight);
        return texto.getBoundingClientRect().right > limite + 0.5;
      })
      .map((el) => el.textContent?.trim().replace(/\s+/g, ' ')),
  );

for (const tela of TELAS) {
  test.describe(`com a fonte do navegador em 32 px, em ${tela.width} px`, () => {
    test('R-13: com a primeira pergunta, a página não rola de lado', async ({ page }) => {
      await abrirComFonteDobrada(page, tela);

      expect(await larguraAMais(page)).toBe(0);
    });

    test('R-13: com o calendário da conversa, a página não rola de lado, e nada sai do cartão', async ({
      page,
    }) => {
      await abrirComFonteDobrada(page, tela);
      await chegarAoCalendario(page);

      expect(await larguraAMais(page)).toBe(0);
      expect(
        await textosForaDaCaixa(page, '#conversa .calendario td, #conversa .mes, #conversa .chip'),
      ).toEqual([]);
      expect(await caixasForaDaTela(page, '#conversa .calendario, #conversa .chip')).toEqual([]);
    });

    test('R-13: com o resumo da conversa, a página não rola de lado', async ({ page }) => {
      await abrirComFonteDobrada(page, tela);
      await chegarAoResumo(page);

      expect(await larguraAMais(page)).toBe(0);
    });

    test('R-13: na rotina e nos serviços, nenhum texto sai da própria caixa', async ({ page }) => {
      await abrirComFonteDobrada(page, tela);

      expect(
        await textosForaDaCaixa(page, '.rotina li, .faixa, .agenda div, .servicos h3, .servicos .linha'),
      ).toEqual([]);
    });

    test('R-13: cada cartão da rotina e dos serviços termina dentro da tela', async ({ page }) => {
      await abrirComFonteDobrada(page, tela);
      const cartoes = '.rotina-cartoes > li, .servicos-lista > li, .painel';

      await expect(page.locator(cartoes)).toHaveCount(15);
      expect(await caixasForaDaTela(page, cartoes)).toEqual([]);
    });

    test('R-13: nas clínicas, nos passos e nas perguntas abertas, nenhum texto sai da própria caixa', async ({
      page,
    }) => {
      await abrirComFonteDobrada(page, tela);
      await page.locator('#perguntas summary').nth(1).click();
      await page.locator('#perguntas summary').nth(2).click();
      await expect(page.locator('#perguntas details[open]')).toHaveCount(3);

      expect(
        await textosForaDaCaixa(
          page,
          ':is(.clinicas, .como, .perguntas) :is(h2, h3, .vidro p, .cartoes ol > li, summary)',
        ),
      ).toEqual([]);
    });

    test('R-13: cada cartão das clínicas, dos passos e das perguntas termina dentro da tela', async ({
      page,
    }) => {
      await abrirComFonteDobrada(page, tela);
      const cartoes = ':is(.clinicas, .como, .perguntas) .vidro';

      await expect(page.locator(cartoes)).toHaveCount(6);
      expect(await caixasForaDaTela(page, cartoes)).toEqual([]);
    });

    test('R-01: o anel da abertura encolhe ou sai, e nunca passa por trás do texto', async ({ page }) => {
      await abrirComFonteDobrada(page, tela);
      await expect(page.locator('.anel-camada')).toHaveCount(2);

      // Sem espaço, ele sai com hidden e não tem ponto nenhum na tela: o topo fica no infinito.
      const { topo, fimDoTexto } = await voltaInteira(page);

      expect(topo).toBeGreaterThan(fimDoTexto);
    });

    test('R-13: no anel da abertura, nenhum texto sai do próprio cartão', async ({ page }) => {
      await abrirComFonteDobrada(page, tela);

      const cortados = await page
        .locator('.anel-frente .anel-cartao')
        .evaluateAll((els) =>
          els
            .filter((el) => el.scrollWidth > el.clientWidth || el.scrollHeight > el.clientHeight)
            .map((el) => el.textContent?.trim()),
        );

      expect(cortados).toEqual([]);
    });

    test('R-13: nos cases, nenhum texto sai da própria caixa, nem dentro da tela do app', async ({
      page,
    }) => {
      await abrirComFonteDobrada(page, tela);
      const caixas =
        '.cases :is(h2, .case, h3, p, .case-app, .case-app-tela, .case-app-etapa, .case-app-etapa > *, li li)';

      await expect(page.locator(caixas)).toHaveCount(29);
      expect(await textosForaDaCaixa(page, caixas)).toEqual([]);
    });

    test('R-13: cada case termina dentro da tela', async ({ page }) => {
      await abrirComFonteDobrada(page, tela);

      await expect(page.locator('.cases .case')).toHaveCount(3);
      expect(await caixasForaDaTela(page, '.cases :is(.case, .case-app)')).toEqual([]);
    });

    test('R-04: a etiqueta e a frase dos três cases aparecem inteiras', async ({ page }) => {
      await abrirComFonteDobrada(page, tela);
      const etiquetas = page.locator('.cases .case-etiqueta');
      const frases = page.locator('.cases .nota');
      await expect(etiquetas).toHaveText(Array(3).fill('Conceito'));
      await expect(frases).toHaveText(
        Array(3).fill('Projeto conceitual, criado pela Floway. Não é de um cliente.'),
      );

      for (const texto of [...(await etiquetas.all()), ...(await frases.all())]) {
        await rolarSoAPagina(texto);
        await exigirInteiroNaTela(texto);
      }
    });

    // Numa coluna só, o pé do cartão corta o aparelho: o corte passa entre dois passos, e não no meio das letras.
    test('R-13: na tela do app, o quarto passo aparece inteiro, sem as letras cortadas', async ({ page }) => {
      await abrirComFonteDobrada(page, tela);
      const passo = page.locator('.case-app li').nth(3);
      await rolarSoAPagina(passo);

      await expect(passo).toHaveText('4 Revisão');
      await expect(passo).toBeInViewport({ ratio: 1 });
      // Quem corta é só o pé do cartão: a tela do app tem a altura de tudo o que está nela.
      const { conteudo, caixa } = await page
        .locator('.case-app-tela')
        .evaluate((el) => ({ conteudo: el.scrollHeight, caixa: el.clientHeight }));
      expect(conteudo).toBeLessThanOrEqual(caixa);
    });

    test('R-13: no rodapé, nenhum texto sai da própria coluna, e nada passa da tela', async ({ page }) => {
      await abrirComFonteDobrada(page, tela);
      const textos = '.rodape-dados :is(p, a, li)';

      await expect(page.locator(textos)).toHaveCount(6);
      expect(await textosForaDaCaixa(page, '.rodape-dados > div')).toEqual([]);
      expect(
        await caixasForaDaTela(
          page,
          `${textos}, .rodape-dados img, .rodape-fluxo > span, .rodape-cheia > span`,
        ),
      ).toEqual([]);
    });

    test('R-10: o título do site de exemplo não cai sobre a lâmina azul', async ({ page }) => {
      await abrirComFonteDobrada(page, tela);
      const titulo = '#servicos .site .grande';
      await page.locator(titulo).scrollIntoViewIfNeeded();

      // Grafite sobre papel dá 17:1; sobre o azul, menos de 2:1.
      expect(await piorContrasteDoTexto(page, titulo)).toBeGreaterThanOrEqual(4.5);
    });

    test('R-10: a clínica do site de exemplo não cai sobre a lâmina azul', async ({ page }) => {
      await abrirComFonteDobrada(page, tela);
      const clinica = '#servicos .site > p:first-child';
      await page.locator(clinica).scrollIntoViewIfNeeded();

      expect(await piorContrasteDoTexto(page, clinica)).toBeGreaterThanOrEqual(4.5);
    });

    // O texto do botão é papel, que contrasta também com o azul: aqui vale a cor do fim do botão, que é grafite.
    test('R-10: "Conhecer" não cai sobre a lâmina azul', async ({ page }) => {
      await abrirComFonteDobrada(page, tela);
      const botao = page.locator('#servicos .site .mini');
      await botao.scrollIntoViewIfNeeded();
      const caixa = await botao.boundingBox();
      if (!caixa) throw new Error('o botão do site de exemplo não está na página');

      expect(await corNoPonto(page, caixa.x + caixa.width - 4, caixa.y + caixa.height / 2)).toBe(
        'rgb(18, 18, 18)',
      );
    });
  });
}

// Um texto em px caberia em qualquer tela, porque não cresceria: os outros testes ficariam verdes sem provar nada.
test('R-13: com a fonte do navegador em 32 px, os textos da rotina e dos serviços dobram de tamanho', async ({
  page,
}) => {
  await abrirComFonteDobrada(page, { width: 320, height: 640 });

  await expect(page.locator('.rotina-cartoes h3').first()).toHaveCSS('font-size', '28px');
  await expect(page.locator('.rotina-cartoes li > p').first()).toHaveCSS('font-size', '36px');
  await expect(page.locator('.faixa')).toHaveCSS('font-size', '30px');
  await expect(page.locator('.servicos-lista h3').first()).toHaveCSS('font-size', '64px');
  await expect(page.locator('.servicos .linha').first()).toHaveCSS('font-size', '28px');
  await expect(page.locator('.servicos .linha b').first()).toHaveCSS('font-size', '30px');
});

test('R-13: com a fonte do navegador em 32 px, os textos das clínicas, dos passos e das perguntas dobram', async ({
  page,
}) => {
  await abrirComFonteDobrada(page, { width: 320, height: 640 });

  await expect(page.locator('.clinicas h3').first()).toHaveCSS('font-size', '56px');
  await expect(page.locator('.como h3').first()).toHaveCSS('font-size', '48px');
  await expect(page.locator('.numero').first()).toHaveCSS('font-size', '26px');
  await expect(page.locator('.perguntas summary').first()).toHaveCSS('font-size', '34px');
  await expect(page.locator('.perguntas details p').first()).toHaveCSS('font-size', '30px');
});

test('R-13: com a fonte do navegador em 32 px, os textos dos cases dobram, inclusive na tela do app', async ({
  page,
}) => {
  await abrirComFonteDobrada(page, { width: 320, height: 640 });

  await expect(page.locator('.case-etiqueta').first()).toHaveCSS('font-size', '24px');
  await expect(page.locator('.cases .case-principal h3')).toHaveCSS('font-size', '60px');
  await expect(page.locator('.cases h3').nth(1)).toHaveCSS('font-size', '48px');
  await expect(page.locator('.cases .case-principal h3 + p')).toHaveCSS('font-size', '32px');
  await expect(page.locator('.cases h3 + p').nth(1)).toHaveCSS('font-size', '32px');
  await expect(page.locator('.cases .nota').first()).toHaveCSS('font-size', '26px');
  await expect(page.locator('.case-app-titulo')).toHaveCSS('font-size', '34px');
  await expect(page.locator('.case-app li').first()).toHaveCSS('font-size', '26px');
});

test('R-13: com a fonte do navegador em 32 px, os textos do rodapé dobram de tamanho', async ({ page }) => {
  await abrirComFonteDobrada(page, { width: 320, height: 640 });

  await expect(page.locator('.rodape-dados > div > p').first()).toHaveCSS('font-size', '30px');
  await expect(page.locator('.rodape .rotulo').first()).toHaveCSS('font-size', '24px');
  await expect(page.locator('.rodape-dados a')).toHaveCSS('font-size', '30px');
  await expect(page.locator('.rodape-dados li').first()).toHaveCSS('font-size', '30px');
});

// Só na tela mais estreita a palavra não cabe inteira, e aí ela quebra com hífen.
test('R-13: com a fonte do navegador em 32 px, em 1024 px, "Automações" fica inteira numa linha', async ({
  page,
}) => {
  await abrirComFonteDobrada(page, { width: 1024, height: 768 });

  const linhas = await page
    .getByRole('heading', { name: 'Automações' })
    .evaluate((el) =>
      Math.round(el.getBoundingClientRect().height / Number.parseFloat(getComputedStyle(el).lineHeight)),
    );

  expect(linhas).toBe(1);
});

/**
 * O tamanho da letra e a altura da linha de cada texto da página, em px, divididos pela escala da fonte do navegador:
 * se tudo cresce na mesma proporção, o resultado é o mesmo com qualquer fonte. O placeholder e o que se digita
 * entram pelo campo.
 *
 * O anel da abertura e os cartões soltos ficam de fora: são um desenho, que mede em px e encolhe inteiro para caber,
 * como uma imagem. Só vale enquanto o desenho for escondido do leitor de tela e do foco, e o teste logo abaixo confere
 * que os serviços que ele mostra estão escritos na página.
 */
const DESENHO_DA_ABERTURA = '.anel-camada[aria-hidden="true"][inert]';
const medidasDosTextos = (page: Page, escala: number) =>
  page.locator('body').evaluate(
    (corpo, { escala, desenho }) => {
      const medidas: Record<string, string> = {};
      for (const el of corpo.querySelectorAll('*')) {
        const temTexto = [...el.childNodes].some((no) => no.nodeType === 3 && no.textContent?.trim());
        if ((!temTexto && el.tagName !== 'TEXTAREA') || el.tagName === 'SCRIPT') continue;
        if (el.closest(desenho)) continue;
        const { fontSize, lineHeight } = getComputedStyle(el);
        const normal = (medida: string) => (Number.parseFloat(medida) / escala).toFixed(1);
        const secao = el.closest('section')?.id ?? 'cabeçalho';
        const nome = `${secao}: ${el.tagName.toLowerCase()} ${el.textContent?.trim().slice(0, 40)}`;
        medidas[nome] = `letra ${normal(fontSize)}, linha ${normal(lineHeight)}`;
      }
      return medidas;
    },
    { escala, desenho: DESENHO_DA_ABERTURA },
  );

test('R-13: o desenho da abertura, que não cresce com a fonte, só repete serviços escritos na página', async ({
  page,
}) => {
  await page.goto('/');
  await expect(page.locator('.anel-camada')).toHaveCount(2);

  await expect(page.locator(DESENHO_DA_ABERTURA)).toHaveCount(2);
  await expect(
    page.locator('.anel-camada').locator('a, button, input, select, textarea, summary, [tabindex]'),
  ).toHaveCount(0);
  const nomes = await page
    .locator('.anel-servico b')
    .evaluateAll((els) => [...new Set(els.map((el) => el.textContent?.trim() ?? ''))]);
  expect(nomes).toHaveLength(6);
  for (const name of nomes)
    await expect(page.locator('#servicos').getByRole('heading', { name, exact: true })).toHaveCount(1);
});

for (const tela of [...TELAS, { width: 1440, height: 900 }])
  for (const fonte of [20, 24, 32])
    test.describe(`com a fonte do navegador em ${fonte} px, em ${tela.width} px`, () => {
      test('R-13: todo texto da página cresce na mesma proporção', async ({ page }) => {
        await abrirComFonte(page, 16, tela);
        const normais = await medidasDosTextos(page, 1);
        expect(Object.keys(normais).length).toBeGreaterThan(80);

        await abrirComFonte(page, fonte, tela);

        expect(await medidasDosTextos(page, fonte / 16)).toEqual(normais);
      });
    });

test('R-13: com a fonte do navegador em 32 px, os textos do calendário crescem na mesma proporção', async ({
  page,
}) => {
  const tela = { width: 390, height: 844 };
  await abrirComFonte(page, 16, tela);
  await chegarAoCalendario(page);
  const normais = await medidasDosTextos(page, 1);

  await abrirComFonte(page, 32, tela);
  await chegarAoCalendario(page);

  expect(await medidasDosTextos(page, 2)).toEqual(normais);
});

test('R-13: com a fonte do navegador em 32 px, os textos do resumo crescem na mesma proporção', async ({
  page,
}) => {
  const tela = { width: 390, height: 844 };
  await abrirComFonte(page, 16, tela);
  await chegarAoResumo(page);
  const normais = await medidasDosTextos(page, 1);

  await abrirComFonte(page, 32, tela);
  await chegarAoResumo(page);

  expect(await medidasDosTextos(page, 2)).toEqual(normais);
});

const TELA_ESTREITA = { width: 320, height: 640 };

test('R-06: com a fonte do navegador em 32 px, o campo cresce até cinco linhas inteiras', async ({
  page,
}) => {
  await abrirComFonteDobrada(page, { width: 390, height: 844 });
  await cartao(page).getByRole('textbox').fill('linha\n'.repeat(8));

  // Cinco linhas de 48 px e os 20 px de espaço interno.
  await expect(cartao(page).getByRole('textbox')).toHaveCSS('height', '260px');
});

test('R-13: com a fonte do navegador em 32 px, em 320 px, os dias do calendário não encostam um no outro', async ({
  page,
}) => {
  await abrirComFonteDobrada(page, TELA_ESTREITA);
  await chegarAoCalendario(page);

  const menorVao = await cartao(page)
    .locator('.calendario tr')
    .evaluateAll((semanas) => {
      const vaos = semanas.flatMap((semana) => {
        const numeros = [...semana.children].map((dia) => {
          const texto = document.createRange();
          texto.selectNodeContents(dia);
          return texto.getBoundingClientRect();
        });
        const comNumero = numeros.filter((n) => n.width > 0);
        return comNumero.slice(1).map((n, i) => n.left - comNumero[i].right);
      });
      return Math.min(...vaos);
    });

  expect(menorVao).toBeGreaterThanOrEqual(3);
});

test('R-13: com a fonte do navegador em 32 px, em 320 px, uma palavra da resposta dada não quebra no meio', async ({
  page,
}) => {
  await abrirComFonteDobrada(page, TELA_ESTREITA);
  await cartao(page).getByRole('button', { name: 'Confirmar consultas', exact: true }).click();
  await cartao(page).getByRole('button', { name: 'Odontologia', exact: true }).click();
  const resposta = cartao(page).locator('.dadas .balao', { hasText: 'Odontologia' });

  const linhas = await resposta.evaluate((el) => {
    const texto = document.createRange();
    texto.selectNodeContents(el);
    return texto.getClientRects().length;
  });

  expect(linhas).toBe(1);
});

for (const tela of [...TELAS, { width: 1440, height: 900 }])
  for (const [chamado, titulo] of [
    ['#conversa', '#t-conversa'],
    ['#cases', '#t-cases'],
  ])
    test(`R-13: com a fonte do navegador em 32 px, em ${tela.width} px, o link para ${chamado} mostra o título inteiro, abaixo do cabeçalho`, async ({
      page,
    }) => {
      await abrirComFonteDobrada(page, tela);
      await page.locator(`.abertura-acoes a[href="${chamado}"]`).click();
      await expect(page.locator('.cabecalho')).toHaveAttribute('data-rolado', 'sim');

      await exigirInteiroNaTela(page.locator(titulo));
      const cabecalho = await page.locator('.cabecalho').boundingBox();
      const caixa = await page.locator(titulo).boundingBox();
      expect(caixa?.y).toBeGreaterThanOrEqual(cabecalho?.height ?? Number.POSITIVE_INFINITY);
    });

/**
 * Quantas linhas inteiras de texto a tela mostra abaixo do cabeçalho, na pior posição da rolagem, de 100 em 100 px. Com
 * movimento reduzido, nada muda de lugar ao rolar: basta a conta sobre as posições das linhas na página. O rodapé
 * conta: é ele que está na tela no fim da rolagem. O texto do cabeçalho não, porque fica acima da linha de corte.
 */
const menosLinhasInteiras = (page: Page) =>
  page.locator('body').evaluate((pagina) => {
    const cabecalho = document.querySelector<HTMLElement>('.cabecalho')?.offsetHeight ?? 0;
    const textos = document.createTreeWalker(pagina, NodeFilter.SHOW_TEXT);
    const linhas: DOMRect[] = [];
    while (textos.nextNode()) {
      const pai = textos.currentNode.parentElement;
      const naRespostaFechada = pai?.closest('details:not([open])') && !pai.closest('summary');
      if (!textos.currentNode.textContent?.trim() || naRespostaFechada) continue;
      const texto = document.createRange();
      texto.selectNodeContents(textos.currentNode);
      linhas.push(...texto.getClientRects());
    }
    const ultima = document.documentElement.scrollHeight - innerHeight;
    const contagens = Array.from({ length: Math.ceil(ultima / 100) + 1 }, (_, i) => {
      const y = Math.min(i * 100, ultima) - scrollY;
      const inteiras = linhas.filter((l) => l.top - y >= cabecalho && l.bottom - y <= innerHeight);
      return new Set(inteiras.map((l) => Math.round(l.top))).size;
    });
    return Math.min(...contagens);
  });

for (const fonte of [20, 24, 32])
  test(`R-13: com a fonte do navegador em ${fonte} px, em 320 x 640, toda posição da rolagem tem linhas inteiras para ler`, async ({
    page,
  }) => {
    await abrirComFonte(page, fonte, TELA_ESTREITA);

    expect(await menosLinhasInteiras(page)).toBeGreaterThanOrEqual(3);
  });

// O código da conversa chega depois da página: a troca do link direto pela conversa não pode empurrar o que vem depois.
for (const { tela, fonte } of [
  { tela: { width: 320, height: 640 }, fonte: 24 },
  { tela: { width: 390, height: 844 }, fonte: 24 },
  { tela: { width: 1024, height: 768 }, fonte: 20 },
])
  test(`R-13: com a fonte do navegador em ${fonte} px, em ${tela.width} px, o cartão guarda a altura da conversa`, async ({
    page,
  }) => {
    await abrirComFonte(page, fonte, tela);
    const comConversa = (await cartao(page).boundingBox())?.height ?? 0;

    await cartao(page).evaluate((el) => el.removeAttribute('data-ligada'));
    const guardada = await cartao(page).evaluate((el) => {
      el.replaceChildren();
      return el.getBoundingClientRect().height;
    });

    expect(Math.abs(guardada - comConversa)).toBeLessThanOrEqual(4);
  });

// O botão corta o que passa dele, e a lateral não acusa: "Fale com a Floway" ocupa duas linhas nesta tela.
test('R-13: com a fonte do navegador em 32 px, em 320 px, o texto de cada botão cabe inteiro nele', async ({
  page,
}) => {
  await abrirComFonteDobrada(page, TELA_ESTREITA);
  const botoes = page.locator('.botao');
  await expect(botoes.filter({ hasText: 'Fale com a Floway' })).toHaveCount(2);

  const cortados = await botoes.evaluateAll((els) =>
    els
      .filter((el) => {
        const texto = document.createRange();
        texto.selectNodeContents(el);
        const [dentro, caixa] = [texto.getBoundingClientRect(), el.getBoundingClientRect()];
        return dentro.top < caixa.top || dentro.bottom > caixa.bottom;
      })
      .map((el) => el.textContent?.trim()),
  );

  expect(cortados).toEqual([]);
});

test('R-13: com a fonte do navegador em 32 px, em 320 px, os botões da abertura terminam dentro dela', async ({
  page,
}) => {
  await abrirComFonteDobrada(page, TELA_ESTREITA);

  const fimDaAbertura = await page.locator('.abertura').evaluate((el) => el.getBoundingClientRect().bottom);
  const fimDosBotoes = await page
    .locator('.abertura-acoes')
    .evaluate((el) => el.getBoundingClientRect().bottom);

  expect(fimDosBotoes).toBeLessThanOrEqual(fimDaAbertura);
});

// A proporção não acusa um tamanho errado que cresce certo: aqui vale o da tela aprovada.
test('R-06: com a fonte normal, a resposta de tocar tem letra de 15 px', async ({ page }) => {
  await abrirComFonte(page, 16, { width: 390, height: 844 });

  await expect(cartao(page).getByRole('button', { name: 'Confirmar consultas', exact: true })).toHaveCSS(
    'font-size',
    '15px',
  );
});

/** Rola até o fim dos botões da abertura ficar na altura dada da tela. */
const rolarComFimDosBotoesEm = (page: Page, altura: number) =>
  page.locator('.abertura-acoes').evaluate((el, altura) => {
    scrollBy({ top: el.getBoundingClientRect().bottom - altura, behavior: 'instant' });
  }, altura);

/** Com os botões da abertura à vista, o chamado some; daí eles passam para trás do cabeçalho, 10 px acima do fim dele. */
async function esconderBotoesAtrasDoCabecalho(page: Page) {
  const cabecalho = page.locator('.cabecalho');
  await rolarComFimDosBotoesEm(page, 200);
  await expect(cabecalho).toHaveAttribute('data-rolado', 'sim');
  await expect(cabecalho).toHaveAttribute('data-chamado', 'escondido');
  const altura = await cabecalho.evaluate((el: HTMLElement) => el.offsetHeight);
  await rolarComFimDosBotoesEm(page, altura - 10);
}

for (const fonte of [16, 32])
  test(`R-09: com a fonte do navegador em ${fonte} px, o chamado do cabeçalho aparece quando os da abertura somem atrás dele`, async ({
    page,
  }) => {
    await abrirComFonte(page, fonte, TELA_ESTREITA);

    await esconderBotoesAtrasDoCabecalho(page);

    await exigirInteiroNaTela(page.locator('.cabecalho-chamado'));
  });

test('R-09: se a fonte do navegador muda com a página aberta, o chamado do cabeçalho segue a altura nova', async ({
  page,
}) => {
  await abrirComFonte(page, 16, TELA_ESTREITA);
  const sessao = await page.context().newCDPSession(page);
  await sessao.send('Page.setFontSizes', { fontSizes: { standard: 32 } });
  await expect(page.locator('html')).toHaveCSS('font-size', '32px');

  await esconderBotoesAtrasDoCabecalho(page);

  await exigirInteiroNaTela(page.locator('.cabecalho-chamado'));
});

// A cena presa dos serviços (issue #14) só existe com o movimento ligado.
test.describe('com o movimento ligado', () => {
  test.use({ reducedMotion: 'no-preference' });

  for (const tela of TELAS)
    test(`R-13: com a fonte em 32 px, em ${tela.width} px, a cena não cabe, e os seis ficam em grade`, async ({
      page,
    }) => {
      await abrirComFonteDobrada(page, tela);
      await page.locator('.servicos').scrollIntoViewIfNeeded();

      await expect(page.locator('.servicos')).not.toHaveAttribute('data-cena');
      expect(await larguraAMais(page)).toBe(0);
      expect(await textosForaDaCaixa(page, '.servicos h3, .servicos .linha')).toEqual([]);
      expect(await caixasForaDaTela(page, '.servicos-lista > li, .painel')).toEqual([]);
    });

  test('R-13: com a fonte em 24 px, em 1440 px, a cena ainda cabe, com o serviço inteiro', async ({
    page,
  }) => {
    await abrirComFonte(page, 24, { width: 1440, height: 900 });
    await expect(page.locator('.servicos')).toHaveAttribute('data-cena', '');

    await pararNoServico(page, 1);

    await exigirInteiroNaTela(page.locator('.servicos h3').nth(1));
    await exigirInteiroNaTela(page.locator('.painel').nth(1));
    await expect(page.locator('.painel .linha').first()).toHaveCSS('font-size', '21px');
    expect(await textosForaDaCaixa(page, '.servicos li:nth-child(2) .linha')).toEqual([]);
    expect(await larguraAMais(page)).toBe(0);
  });
});
