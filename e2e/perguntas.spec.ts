// R-17: "Perguntas" (issue #16). Três perguntas em <details> e <summary>, que abrem e fecham sem JavaScript, como em
// R-17-perguntas-aberta: a primeira já aberta. A resposta sobre o que o site guarda é a de processo/requisitos.md,
// palavra por palavra; a captura ainda traz a antiga.
import { expect, type Locator, type Page, test } from '@playwright/test';
import { contrasteDoDesenho, piorContrasteDoTexto } from './pixels';
import { exigirInteiroNaTela } from './visivel';

const GUARDA = 'O site guarda o que eu escrevo?';
const RESPOSTA_GUARDA =
  'Não. O texto só vai para o WhatsApp quando você toca em "Abrir no WhatsApp". A Floway usa a sua mensagem para responder, e você pode pedir para apagar por lá mesmo.';

const pergunta = (page: Page, texto: string) => page.locator('#perguntas summary', { hasText: texto });
const resposta = (page: Page, texto: string) =>
  page.locator('#perguntas details', { hasText: texto }).locator('p');

/** Leva o elemento ao meio da tela, sem rolagem suave. */
async function centralizar(alvo: Locator) {
  await alvo.evaluate((el) => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
}

/** O que o Chromium entrega ao leitor de tela sobre a pergunta: o nome, se recebe foco e se está aberta. */
async function noLeitorDeTela(page: Page, texto: string) {
  const sessao = await page.context().newCDPSession(page);
  const { root } = await sessao.send('DOM.getDocument');
  const { nodeIds } = await sessao.send('DOM.querySelectorAll', {
    nodeId: root.nodeId,
    selector: '#perguntas summary',
  });
  const nos = await Promise.all(
    nodeIds.map((nodeId) => sessao.send('Accessibility.getPartialAXTree', { nodeId, fetchRelatives: false })),
  );
  const no = nos.map(({ nodes }) => nodes[0]).find((n) => n.name?.value === texto);
  const propriedade = (nome: string) => no?.properties?.find((p) => p.name === nome)?.value.value;
  return { nome: no?.name?.value, foco: propriedade('focusable'), aberta: propriedade('expanded') };
}

// O estado parado é o do movimento reduzido.
test.use({ reducedMotion: 'reduce' });

test('R-17: as três perguntas e as respostas são as aprovadas', async ({ page }) => {
  await page.goto('/');

  await expect(page.locator('#perguntas .rotulo')).toHaveText('Perguntas');
  await expect(page.getByRole('heading', { name: 'Antes de você chamar.', level: 2 })).toHaveCount(1);
  await expect(page.locator('#perguntas summary')).toHaveText([
    'Os cases são de clientes?',
    GUARDA,
    'Preciso marcar um horário para conversar?',
  ]);
  await expect(page.locator('#perguntas details p')).toHaveText([
    'Não. São projetos conceituais, criados pela Floway para mostrar o que dá para fazer.',
    RESPOSTA_GUARDA,
    'Não. Se quiser, diga o dia que prefere, e a gente combina o horário no WhatsApp.',
  ]);
});

test('R-17: a página abre só com a primeira resposta à vista', async ({ page }) => {
  await page.goto('/');
  const respostas = page.locator('#perguntas details p');

  await expect(respostas.nth(0)).toBeVisible();
  await expect(respostas.nth(1)).toBeHidden();
  await expect(respostas.nth(2)).toBeHidden();
});

test('R-17: abrir uma pergunta não fecha a outra', async ({ page }) => {
  await page.goto('/');

  await pergunta(page, GUARDA).click();

  await expect(resposta(page, GUARDA)).toBeVisible();
  await expect(resposta(page, 'Os cases são de clientes?')).toBeVisible();
});

test('R-17: o leitor de tela ouve a pergunta fechada e, depois de abrir, aberta', async ({ page }) => {
  await page.goto('/');

  const antes = await noLeitorDeTela(page, GUARDA);
  await pergunta(page, GUARDA).click();
  const depois = await noLeitorDeTela(page, GUARDA);

  expect(antes).toEqual({ nome: GUARDA, foco: true, aberta: false });
  expect(depois).toEqual({ nome: GUARDA, foco: true, aberta: true });
});

test('R-17: o Tab passa pelas três perguntas, na ordem, com o anel de foco', async ({ page }) => {
  await page.goto('/');
  const perguntas = page.locator('#perguntas summary');

  await perguntas.nth(0).focus();
  await page.keyboard.press('Tab');
  await expect(perguntas.nth(1)).toBeFocused();
  await expect(perguntas.nth(1)).toHaveCSS('outline', '2px solid rgb(0, 47, 167)');
  await page.keyboard.press('Tab');
  await expect(perguntas.nth(2)).toBeFocused();
});

// O outline calculado não diz se o anel foi cortado: aqui cada lado é medido na tela, até 5 px fora da pergunta.
test('R-17: na última pergunta, o anel de foco aparece inteiro, nos quatro lados', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => document.fonts.ready);
  const ultima = page.locator('#perguntas summary').last();
  await page.locator('#perguntas summary').nth(1).focus();
  await page.keyboard.press('Tab');
  await expect(ultima).toBeFocused();
  await centralizar(ultima);
  const caixa = await ultima.boundingBox();
  if (!caixa) throw new Error('a última pergunta não está na página');
  const { x, y, width, height } = caixa;
  // Entre o texto e o sinal, dentro da pergunta, só há fundo.
  const fundo = { x: x + width - 24, y: y + height / 2 };

  const emCima = await contrasteDoDesenho(page, { x: x + 40, y: y - 5, width: 4, height: 5 }, fundo);
  const embaixo = await contrasteDoDesenho(page, { x: x + 40, y: y + height, width: 4, height: 5 }, fundo);
  const aEsquerda = await contrasteDoDesenho(page, { x: x - 5, y: y + 20, width: 5, height: 4 }, fundo);
  const aDireita = await contrasteDoDesenho(page, { x: x + width, y: y + 20, width: 5, height: 4 }, fundo);

  expect(emCima).toBeGreaterThanOrEqual(3);
  expect(embaixo).toBeGreaterThanOrEqual(3);
  expect(aEsquerda).toBeGreaterThanOrEqual(3);
  expect(aDireita).toBeGreaterThanOrEqual(3);
});

// O anel tem 2 px e fica a 2 px da pergunta: a resposta aberta começa depois dele.
test('R-17: com a pergunta aberta, o anel de foco não cobre a resposta', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => document.fonts.ready);

  const fimDaPergunta = await page
    .locator('#perguntas summary')
    .first()
    .evaluate((el) => el.getBoundingClientRect().bottom);
  const topoDasLetras = await page
    .locator('#perguntas details p')
    .first()
    .evaluate((el) => {
      const letras = document.createRange();
      letras.selectNodeContents(el);
      return letras.getBoundingClientRect().top;
    });

  expect(topoDasLetras - fimDaPergunta).toBeGreaterThanOrEqual(4);
});

test.describe('com o JavaScript bloqueado', () => {
  test.use({ javaScriptEnabled: false, hasTouch: true });

  test('R-17: o toque abre e fecha a pergunta', async ({ page }) => {
    await page.goto('/');

    await pergunta(page, GUARDA).tap();
    await expect(resposta(page, GUARDA)).toBeVisible();
    await pergunta(page, GUARDA).tap();
    await expect(resposta(page, GUARDA)).toBeHidden();
  });

  test('R-17: o Enter abre a pergunta, e o Espaço fecha', async ({ page }) => {
    await page.goto('/');

    await pergunta(page, GUARDA).focus();
    await page.keyboard.press('Enter');
    await expect(resposta(page, GUARDA)).toBeVisible();
    await page.keyboard.press('Space');
    await expect(resposta(page, GUARDA)).toBeHidden();
  });

  test('R-17: com as três abertas, o cartão aparece inteiro', async ({ page }) => {
    await page.goto('/');

    await pergunta(page, GUARDA).tap();
    await pergunta(page, 'Preciso marcar').tap();
    await centralizar(page.locator('#t-perguntas'));
    await exigirInteiroNaTela(page.locator('#t-perguntas'));
    await centralizar(page.locator('#perguntas .vidro'));
    await exigirInteiroNaTela(page.locator('#perguntas .vidro'));
  });
});

test('R-17: cada pergunta tem pelo menos 44 px de altura para o toque', async ({ page }) => {
  await page.goto('/');

  const chegamA44 = await page
    .locator('#perguntas summary')
    .evaluateAll((itens) => itens.map((i) => i.getBoundingClientRect().height >= 44));

  expect(chegamA44).toEqual([true, true, true]);
});

test('R-17: no computador, o cartão tem 680 px, no meio da tela', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');

  const caixa = await page.locator('#perguntas .vidro').boundingBox();

  expect([caixa?.x, caixa?.width]).toEqual([380, 680]);
});

// O sinal é "+" fechada e "−" aberta: o traço deitado existe nas duas, e o traço em pé, só na fechada.
async function contrasteDosTracos(page: Page, texto: string) {
  await centralizar(pergunta(page, texto));
  const { direita, meio } = await pergunta(page, texto).evaluate((el) => {
    const letras = document.createRange();
    letras.selectNodeContents(el);
    const r = letras.getBoundingClientRect();
    return { direita: el.getBoundingClientRect().right, meio: r.top + r.height / 2 };
  });
  // Cada área pega um traço só: a ponta esquerda do deitado e o alto do que fica em pé.
  const fundo = { x: direita - 14, y: meio - 6 };
  return {
    deitado: await contrasteDoDesenho(page, { x: direita - 15, y: meio - 2, width: 4, height: 4 }, fundo),
    emPe: await contrasteDoDesenho(page, { x: direita - 9, y: meio - 7, width: 2, height: 4 }, fundo),
  };
}

test('R-17: fechada, a pergunta mostra "+": o traço deitado e o traço em pé', async ({ page }) => {
  await page.goto('/');

  const { deitado, emPe } = await contrasteDosTracos(page, GUARDA);

  expect(deitado).toBeGreaterThanOrEqual(3);
  expect(emPe).toBeGreaterThanOrEqual(3);
});

test('R-17: aberta, a pergunta mostra "−": só o traço deitado', async ({ page }) => {
  await page.goto('/');
  await pergunta(page, GUARDA).click();

  const { deitado, emPe } = await contrasteDosTracos(page, GUARDA);

  expect(deitado).toBeGreaterThanOrEqual(3);
  expect(emPe).toBeLessThan(1.1);
});

test('R-13: com cores forçadas, o sinal da pergunta continua à vista', async ({ page }) => {
  await page.emulateMedia({ forcedColors: 'active' });
  await page.goto('/');

  const { deitado, emPe } = await contrasteDosTracos(page, GUARDA);

  expect(deitado).toBeGreaterThanOrEqual(3);
  expect(emPe).toBeGreaterThanOrEqual(3);
});

// O axe não decide o contraste sobre o vidro. A conta é pixel a pixel, com o fundo real e as três abertas.
const TEXTOS: [string, string, number][] = [
  ['o rótulo', '#perguntas .rotulo', 4.5],
  ['o título', '#t-perguntas', 3],
  ['a primeira pergunta', '#perguntas details:nth-child(1) summary', 4.5],
  ['a primeira resposta', '#perguntas details:nth-child(1) p', 4.5],
  ['a segunda pergunta', '#perguntas details:nth-child(2) summary', 4.5],
  ['a segunda resposta', '#perguntas details:nth-child(2) p', 4.5],
  ['a terceira pergunta', '#perguntas details:nth-child(3) summary', 4.5],
  ['a terceira resposta', '#perguntas details:nth-child(3) p', 4.5],
];

for (const [nome, seletor, minimo] of TEXTOS) {
  test(`R-10: ${nome} passa de ${minimo}:1 sobre o fundo real, pixel a pixel`, async ({ page }) => {
    await page.goto('/');
    await page.evaluate(() => document.fonts.ready);
    await pergunta(page, GUARDA).click();
    await pergunta(page, 'Preciso marcar').click();
    await centralizar(page.locator(seletor));

    expect(await piorContrasteDoTexto(page, seletor)).toBeGreaterThanOrEqual(minimo);
  });
}
