// O estilo de base e as três fontes na versão construída (issue #6). Se o build sair sem o CSS ou sem uma
// das fontes, estes testes falham: o size-limit só mede o que existe.
import { expect, type Page, test } from '@playwright/test';

const FAMILIAS = ['Funnel Display', 'Funnel Sans', 'Geist Mono'];

// Todos os caracteres do site: A-Z, a-z, 0-9 e a pontuação do ASCII, os acentos do português, as aspas curvas,
// os travessões, as reticências, o marcador e os ordinais. A seta → fica de fora: a Funnel não a tem, e as
// setas da página são ícones em SVG.
const CARACTERES = `${String.fromCharCode(...Array.from({ length: 94 }, (_, i) => 33 + i))}ÁÀÂÃÉÊÍÓÔÕÚÜÇáàâãéêíóôõúüç–—‘’“”•…ºª`;

test('a versão construída sai com o CSS do estilo', async ({ page }) => {
  await page.goto('/');

  const corpo = await page.evaluate(() => {
    const estilo = getComputedStyle(document.body);
    return { fonte: estilo.fontFamily, fundo: estilo.backgroundColor, texto: estilo.color };
  });

  expect(corpo).toEqual({
    fonte: '"Funnel Sans", system-ui, sans-serif',
    fundo: 'rgb(247, 247, 245)',
    texto: 'rgb(18, 18, 18)',
  });
});

test('a versão construída sai com as três fontes, servidas pelo próprio site', async ({ page }) => {
  await page.goto('/');

  const carregadas = await page.evaluate(async (familias) => {
    const faces = await Promise.all(familias.map((f) => document.fonts.load(`16px "${f}"`)));
    return faces.flat().map((f) => `${f.family.replaceAll('"', '')}: ${f.status}`);
  }, FAMILIAS);

  expect(carregadas).toEqual(['Funnel Display: loaded', 'Funnel Sans: loaded', 'Geist Mono: loaded']);
});

test('as fontes mostram o texto com a fonte de reserva enquanto carregam', async ({ page }) => {
  await page.goto('/');

  const exibicao = await page.evaluate(() =>
    [...document.fonts].map((f) => `${f.family.replaceAll('"', '')}: ${f.display}`).sort(),
  );

  expect(exibicao).toEqual(['Funnel Display: swap', 'Funnel Sans: swap', 'Geist Mono: swap']);
});

/**
 * As fontes que o navegador usou para desenhar o texto de um elemento, pelo protocolo do Chromium: o nome da
 * fonte no arquivo e se ela é a do site. Um caractere que falta cai na reserva e aparece como outra fonte.
 * Fonte: https://chromedevtools.github.io/devtools-protocol/tot/CSS/#method-getPlatformFontsForNode
 */
async function fontesUsadas(page: Page, seletor: string) {
  const sessao = await page.context().newCDPSession(page);
  await sessao.send('DOM.enable');
  await sessao.send('CSS.enable');
  const { root } = await sessao.send('DOM.getDocument');
  const { nodeId } = await sessao.send('DOM.querySelector', { nodeId: root.nodeId, selector: seletor });
  const { fonts } = await sessao.send('CSS.getPlatformFontsForNode', { nodeId });
  return fonts.map((f) => `${f.familyName}${f.isCustomFont ? ', do site' : ', do sistema'}`);
}

/** Acrescenta um parágrafo com todos os caracteres do site, na família pedida, com a serifada de reserva. */
async function escreverComFonte(page: Page, id: string, familia: string) {
  await page.evaluate(
    async ({ id, familia, texto }) => {
      const p = document.createElement('p');
      p.id = id;
      p.style.fontFamily = `"${familia}", serif`;
      p.textContent = texto;
      document.body.append(p);
      await document.fonts.load(`16px "${familia}"`, texto);
    },
    { id, familia, texto: CARACTERES },
  );
}

test('a Funnel Display desenha todos os caracteres do site', async ({ page }) => {
  await page.goto('/');
  await escreverComFonte(page, 'display', 'Funnel Display');

  expect(await fontesUsadas(page, '#display')).toEqual(['Funnel Display Light, do site']);
});

test('a Funnel Sans desenha todos os caracteres do site', async ({ page }) => {
  await page.goto('/');
  await escreverComFonte(page, 'sans', 'Funnel Sans');

  expect(await fontesUsadas(page, '#sans')).toEqual(['Funnel Sans Light, do site']);
});

test('a Geist Mono desenha todos os caracteres do site', async ({ page }) => {
  await page.goto('/');
  await escreverComFonte(page, 'mono', 'Geist Mono');

  expect(await fontesUsadas(page, '#mono')).toEqual(['Geist Mono, do site']);
});

test('o título sai na Funnel Display', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => document.fonts.ready);

  expect(await fontesUsadas(page, 'h1')).toEqual(['Funnel Display Light, do site']);
});

test('o rótulo sai na Geist Mono', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(async () => {
    const rotulo = document.createElement('p');
    rotulo.className = 'rotulo';
    rotulo.textContent = 'A rotina da clínica';
    document.body.append(rotulo);
    await document.fonts.load('12px "Geist Mono"', rotulo.textContent);
  });

  expect(await fontesUsadas(page, '.rotulo')).toEqual(['Geist Mono, do site']);
});

test('a fonte que chega atrasada não empurra a página, com títulos do tamanho dos reais, em 390 px', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.route('**/fontes/*.woff2', async (rota) => {
    await new Promise((pronto) => setTimeout(pronto, 1_500));
    await rota.continue();
  });
  await page.addInitScript(() => {
    const janela = window as unknown as { salto: number };
    janela.salto = 0;
    new PerformanceObserver((lista) => {
      for (const e of lista.getEntries() as unknown as { value: number }[]) janela.salto += e.value;
    }).observe({ type: 'layout-shift', buffered: true });
  });

  // Antes de a fonte chegar, a página ganha os textos aprovados da abertura, da rotina e dos serviços, mais
  // altos que a tela, na fonte de reserva: o salto pesa pela parte da tela que se move.
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await page.evaluate(async () => {
    const novo = (tag: string, texto: string, classe = '') => {
      const el = document.createElement(tag);
      el.className = classe;
      el.textContent = texto;
      return el;
    };
    document
      .querySelector('main')
      ?.replaceChildren(
        novo('h1', 'Sua clínica, em fluxo.'),
        novo('p', 'Sistemas, automações, apps e sites para estética e odontologia.'),
        novo('p', 'A rotina da clínica', 'rotulo'),
        novo('h2', 'A recepção faz muita coisa que ninguém vê.'),
        novo('h3', 'Confirmar consultas'),
        novo('p', 'O lembrete sai na véspera, e a agenda mostra quem confirmou.'),
        novo('h3', 'Responder mensagens'),
        novo('p', 'O que se repete já tem resposta. O que é delicado chega a você.'),
        novo('h3', 'Organizar a agenda'),
        novo('p', 'Uma agenda só, igual para a recepção e para quem atende.'),
        novo('p', 'O que a Floway faz', 'rotulo'),
        novo('h3', 'Automações'),
        novo('p', 'Lembrete, confirmação e retorno saem sozinhos, na hora certa.'),
        novo('h3', 'Sistemas Web'),
        novo('p', 'Agenda, fichas e retornos no mesmo lugar.'),
        novo('h3', 'Apps mobile'),
        novo('p', 'A consulta no celular de quem vem.'),
        novo('h3', 'SaaS'),
        novo('p', 'Um sistema por assinatura, sem instalar nada.'),
      );
    await new Promise((pronto) => requestAnimationFrame(() => requestAnimationFrame(pronto)));
    (window as unknown as { salto: number }).salto = 0;
  });
  const antes = await page.evaluate(() => document.fonts.check('16px "Funnel Sans"'));
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(500);
  const salto = await page.evaluate(() => (window as unknown as { salto: number }).salto);

  // A fonte ainda não tinha chegado quando o texto foi montado; a meta de CLS é a do CONSTRAINTS.md.
  expect(antes).toBe(false);
  expect(salto).toBeLessThanOrEqual(0.05);
});
