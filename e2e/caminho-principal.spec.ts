// O caminho principal (SPEC.md, "Testes"): da abertura ao "Abrir no WhatsApp", como uma pessoa o faz, com o
// movimento ligado. É o único arquivo que roda também em WebKit e Firefox (playwright.config.ts): o que é de uma
// parte só fica no arquivo dela. O WhatsApp de verdade nunca é aberto: a saída é interceptada.
import { type BrowserContext, expect, type Locator, type Page, test } from '@playwright/test';
import { exigirInteiroNaTela } from './visivel';

const conversa = (page: Page) => page.locator('#conversa .chat');
const titulo = (page: Page) => conversa(page).getByRole('heading');
const link = (page: Page) => conversa(page).getByRole('link', { name: 'Abrir no WhatsApp' });

/** Uma pessoa leva mais que isto entre um toque e outro. Mais depressa, a proteção do toque duplo barra o segundo. */
const PAUSA = 400;

/** No webkit-celular a tela é de toque, como a do iPhone. Nos outros, é o mouse. */
const comToque = () => test.info().project.use.hasTouch === true;
const acionar = (alvo: Locator) => (comToque() ? alvo.tap() : alvo.click());

async function tocar(page: Page, nome: string) {
  await page.waitForTimeout(PAUSA);
  await acionar(conversa(page).getByRole('button', { name: nome, exact: true }));
}

const campo = (page: Page) => conversa(page).getByRole('textbox', { name: 'Escreva a sua resposta' });

async function escrever(page: Page, texto: string) {
  await campo(page).fill(texto);
  await tocar(page, 'Enviar resposta');
}

/** Na tela de toque, o Enter quebra a linha (R-06): ali, quem envia é o botão. */
async function escreverEDarEnter(page: Page, texto: string) {
  if (comToque()) return escrever(page, texto);
  await campo(page).fill(texto);
  await campo(page).press('Enter');
}

// A conversa inteira, na ordem. Uma pergunta nova entra só aqui: o teste tira desta lista o que responder, o que
// conferir e a mensagem.
const PERGUNTAS = [
  {
    pergunta: 'O que mais toma tempo da recepção hoje?',
    rotulo: 'O que mais toma tempo',
    resposta: 'Confirmar consultas',
    responder: tocar,
  },
  {
    pergunta: 'A sua clínica é de quê?',
    rotulo: 'Tipo de clínica',
    resposta: 'Estética e fisioterapia',
    responder: escrever,
  },
  {
    pergunta: 'Qual é o nome da clínica?',
    rotulo: 'Clínica',
    resposta: 'Clínica São João & Cia',
    responder: escreverEDarEnter,
  },
  { pergunta: 'Como você se chama?', rotulo: 'Seu nome', resposta: 'Conceição', responder: escrever },
  {
    pergunta: 'Que dia fica melhor para a gente conversar?',
    rotulo: 'Preferência para conversar',
    resposta: 'Sem preferência de dia',
    responder: (page: Page) => tocar(page, 'Seguir sem escolher'),
  },
];

/**
 * Quem chega por um link vê o cartão reto, e ele continua reto (R-10, issue #52). O rolagem.spec.ts o detalha. O
 * tempo maior é para o WebKit do CI, que desenha poucos quadros por segundo: ali o cartão leva mais de 5 s para
 * assentar, e no computador, menos de 1 s.
 */
const exigirCartaoReto = (page: Page) =>
  expect(conversa(page)).toHaveCSS('transform', 'none', { timeout: 20_000 });

/** O que a conferência mostra e o endereço que o link leva, com a primeira resposta trocada ou não. */
function esperado(primeira = PERGUNTAS[0].resposta) {
  const respostas = [primeira, ...PERGUNTAS.slice(1).map((p) => p.resposta)];
  const linhas = PERGUNTAS.map((p, i) => `${p.rotulo}: ${respostas[i]}`);
  const mensagem = ['Oi, vim pelo site da Floway.', '', ...linhas].join('\n');
  return { respostas, endereco: `https://wa.me/5500000000000?text=${encodeURIComponent(mensagem)}` };
}

async function conferir(page: Page, { respostas, endereco }: ReturnType<typeof esperado>) {
  await expect(titulo(page)).toHaveText('Confira a sua mensagem');
  await expect(conversa(page).locator('dt')).toHaveText(PERGUNTAS.map((p) => p.rotulo));
  await expect(conversa(page).locator('dd:not(:has(button))')).toHaveText(respostas);
  await expect(link(page)).toHaveAttribute('href', endereco);
  await exigirCartaoReto(page);
  await exigirInteiroNaTela(titulo(page));
  await exigirInteiroNaTela(link(page));
}

/** Responde no lugar de tudo o que não é o próprio site e guarda cada pedido. */
async function interceptarSaidas(context: BrowserContext) {
  const pedidos: string[] = [];
  await context.route(/^https?:\/\/(?!localhost[:/])/, async (rota) => {
    pedidos.push(rota.request().url());
    await rota.fulfill({ contentType: 'text/html', body: '<title>no lugar do WhatsApp</title>' });
  });
  return pedidos;
}

test('R-01, R-06 e R-08: da abertura ao WhatsApp, e de volta à página', async ({ page, context }) => {
  test.setTimeout(60_000);
  const pedidos = await interceptarSaidas(context);
  const erros: string[] = [];
  page.on('pageerror', (erro) => erros.push(erro.message));
  // O que a política de conteúdo (CSP) bloqueia só aparece no console.
  page.on('console', (recado) => recado.type() === 'error' && erros.push(recado.text()));
  await page.goto('/');

  await test.step('a abertura está inteira na tela', async () => {
    await exigirInteiroNaTela(page.getByRole('heading', { level: 1, name: 'Sua clínica, em fluxo.' }));
    await exigirInteiroNaTela(page.locator('.abertura').getByRole('link', { name: 'Fale com a Floway' }));
  });

  const chegouAConversa = async () => {
    await expect(page).toHaveURL('/#conversa');
    const destino = page.getByRole('heading', { level: 2, name: 'Conte o que a sua clínica precisa.' });
    await expect(destino).toBeFocused();
    await expect(destino).toBeInViewport({ ratio: 1 });
    await exigirCartaoReto(page);
  };

  await test.step('o chamado da abertura leva à conversa', async () => {
    await acionar(page.locator('.abertura').getByRole('link', { name: 'Fale com a Floway' }));
    await chegouAConversa();
  });

  await test.step('de volta aos serviços, o chamado do cabeçalho também leva', async () => {
    await page.locator('#servicos').evaluate((secao) => secao.scrollIntoView());
    const chamado = page.locator('.cabecalho').getByRole('link', { name: 'Fale com a Floway' });
    await exigirInteiroNaTela(chamado);
    await acionar(chamado);
    await chegouAConversa();
  });

  for (const { pergunta, resposta, responder } of PERGUNTAS)
    await test.step(pergunta, async () => {
      await expect(titulo(page)).toHaveText(pergunta);
      await exigirCartaoReto(page);
      await exigirInteiroNaTela(titulo(page));
      await responder(page, resposta);
    });

  await test.step('a conferência mostra as respostas e o link leva a mensagem', async () => {
    await expect(titulo(page)).toBeFocused();
    await conferir(page, esperado());
  });

  await test.step('"Mudar" troca uma resposta e mantém as outras', async () => {
    await tocar(page, 'Mudar o que mais toma tempo');
    await expect(titulo(page)).toHaveText(PERGUNTAS[0].pergunta);
    await tocar(page, 'Organizar a agenda');
    await conferir(page, esperado('Organizar a agenda'));
  });

  await test.step('o toque abre o WhatsApp em outra aba, com a mensagem', async () => {
    expect(pedidos).toEqual([]);
    await page.waitForTimeout(PAUSA);
    const [aba] = await Promise.all([context.waitForEvent('page'), acionar(link(page))]);
    await expect(aba).toHaveTitle('no lugar do WhatsApp');
    expect(aba.url()).toBe(esperado('Organizar a agenda').endereco);
    expect(pedidos.filter((url) => !url.endsWith('/favicon.ico'))).toEqual([aba.url()]);
    await aba.close();
  });

  await test.step('de volta à página, a mensagem continua lá', async () => {
    await page.bringToFront();
    await expect(page).toHaveURL('/#conversa');
    // Quando a primeira tentativa de clique no link falha, o Playwright o rola até o pé da tela. No Firefox do CI,
    // a página ficou 37 px acima de onde o link da conversa para, no meio da chegada do cartão, que ali se inclina de
    // propósito. O teste volta aonde uma pessoa estaria: no destino do link e, dele, só o que falta para ver o botão.
    await page.locator('#conversa').evaluate((el) => el.scrollIntoView({ behavior: 'instant' }));
    await exigirCartaoReto(page);
    await link(page).evaluate((el) => {
      const falta = el.getBoundingClientRect().bottom + 8 - innerHeight;
      scrollBy({ top: Math.max(0, falta), behavior: 'instant' });
    });
    await conferir(page, esperado('Organizar a agenda'));
  });

  expect(erros).toEqual([]);
});
