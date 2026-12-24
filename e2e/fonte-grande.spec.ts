// R-13: quem dobra a fonte padrão do navegador, de 16 para 32 px, lê a página sem rolar de lado e sem texto
// cortado (issue #34). O zoom não serve para este teste: ele encolhe a tela junto, e as medidas em px crescem na
// mesma proporção do texto. A fonte padrão muda só o que é medido em rem, e só o protocolo do Chromium a troca.
// Fonte: https://chromedevtools.github.io/devtools-protocol/tot/Page/#method-setFontSizes
import { expect, type Locator, type Page, test } from '@playwright/test';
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

/** Abre a página com a fonte padrão do navegador em 32 px, já com a primeira pergunta da conversa. */
async function abrirComFonteDobrada(page: Page, tela: { width: number; height: number }) {
  await page.setViewportSize(tela);
  const sessao = await page.context().newCDPSession(page);
  await sessao.send('Page.enable');
  await sessao.send('Page.setFontSizes', { fontSizes: { standard: 32 } });
  await page.goto('/');
  await page.evaluate(() => document.fonts.ready);
  await expect(page.locator('html')).toHaveCSS('font-size', '32px');
  await expect(cartao(page).getByRole('heading')).toHaveText('O que mais toma tempo da recepção hoje?');
}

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
