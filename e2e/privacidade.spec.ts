// Privacidade (CONSTRAINTS.md): nada sai do site e nada é gravado antes do toque em "Abrir no WhatsApp".
// A política de conteúdo barra as conexões, mas não a navegação, a conexão antecipada pedida por um <link>
// nem o WebRTC, que manda pacotes por fora da política: por isso este teste vigia os quatro. Cada teste abre a página, deixa os relógios correrem, rola até
// o fim e sai dela, porque o que a página faz ao rolar ou ao sair também conta.
import { expect, type Page, test } from '@playwright/test';

/**
 * Abre a página e desce até a conversa, já assentada. Num salto de mais de duas telas, o cartão se ajusta no primeiro
 * quadro (R-10), e o robô, que aperta antes disso, soltaria fora do botão.
 */
async function abrirNaConversa(page: Page) {
  await page.goto('/');
  await page.evaluate(() => scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' }));
  await expect(page.locator('#conversa .chat')).toHaveCSS('transform', 'none');
}

/** Abre a página, adianta os relógios em um minuto e rola com a roda do mouse até o fim. */
async function abrirERolar(page: Page) {
  await page.clock.install();
  await page.goto('/');
  await page.clock.runFor(60_000);
  const altura = await page.evaluate(() => document.documentElement.scrollHeight);
  for (let y = 0; y <= altura; y += 400) await page.mouse.wheel(0, 400);
  await page.clock.runFor(5_000);
}

test('ao abrir, rolar e sair, nenhuma requisição ou navegação sai do site', async ({
  page,
  context,
  baseURL,
}) => {
  const paraFora: string[] = [];
  const origem = new URL(baseURL ?? '').origin;
  context.on('request', (r) => {
    if (new URL(r.url()).origin !== origem) paraFora.push(r.url());
  });
  context.on('page', (p) => paraFora.push(`nova janela: ${p.url()}`));
  page.on('framenavigated', (f) => {
    if (f.url() !== 'about:blank' && new URL(f.url()).origin !== origem) paraFora.push(f.url());
  });
  // O WebRTC não passa pela política de conteúdo nem aparece como requisição: antes de a página carregar,
  // cada construtor dele é trocado por um que avisa o teste e recusa a conexão.
  await context.exposeBinding('avisarWebRTC', (_fonte, nome: string) => paraFora.push(`WebRTC: ${nome}`));
  await context.addInitScript(() => {
    const janela = window as unknown as Record<string, unknown> & { avisarWebRTC: (nome: string) => void };
    for (const nome of [
      'RTCPeerConnection',
      'webkitRTCPeerConnection',
      'RTCIceTransport',
      'RTCDataChannel',
    ]) {
      const original = janela[nome];
      if (typeof original !== 'function') continue;
      janela[nome] = new Proxy(original, {
        construct() {
          janela.avisarWebRTC(nome);
          throw new DOMException('WebRTC recusado pelo teste de privacidade', 'SecurityError');
        },
      });
    }
  });

  await abrirERolar(page);
  // Uma navegação disparada por um relógio só sai depois que a tarefa dele termina: dá tempo a ela.
  await page.waitForTimeout(1_000);
  await page.goto('about:blank');

  expect(paraFora).toEqual([]);
});

/** Os <link> da página que pedem conexão antecipada com outro site. */
const conexoesAntecipadas = (page: Page, baseURL = '') =>
  page.evaluate(
    (origem) =>
      [...document.querySelectorAll<HTMLLinkElement>('link[rel]')]
        .filter((l) =>
          /\b(?:preconnect|dns-prefetch|prefetch|preload|modulepreload|prerender)\b/i.test(l.rel),
        )
        .filter((l) => new URL(l.href, location.href).origin !== origem)
        .map((l) => `${l.rel} ${l.href}`),
    new URL(baseURL).origin,
  );

test('a página não pede conexão antecipada com outro site', async ({ page, baseURL }) => {
  await abrirERolar(page);

  expect(await conexoesAntecipadas(page, baseURL)).toEqual([]);
});

test('ao abrir, rolar e sair, nada fica gravado no navegador', async ({ page, context }) => {
  await abrirERolar(page);

  // Sai para um endereço do próprio site que não existe: a página sai de cena (pagehide e unload) e a
  // resposta 404, sem script, deixa ler o que ficou gravado para o site nesta mesma aba.
  await page.goto('/nao-existe');
  const gravado = await page.evaluate(async () => ({
    localStorage: localStorage.length,
    sessionStorage: sessionStorage.length,
    cookie: document.cookie,
    indexedDB: (await indexedDB.databases()).length,
    cache: (await caches.keys()).length,
    serviceWorker: (await navigator.serviceWorker.getRegistrations()).length,
  }));

  expect(gravado).toEqual({
    localStorage: 0,
    sessionStorage: 0,
    cookie: '',
    indexedDB: 0,
    cache: 0,
    serviceWorker: 0,
  });
  expect(await context.cookies()).toEqual([]);
});

// R-06, R-07 e R-08: a conversa inteira, até o resumo, com texto que tenta escapar. Aqui a régua é mais dura que a de
// fora do site: enquanto a pessoa responde e confere, nenhuma requisição, nem para o próprio site, nenhuma
// navegação, nenhum endereço novo e nada na área de transferência. O link "Abrir no WhatsApp", que só existe no
// resumo, é a única saída, e só com o toque dela.
const RESPOSTAS = {
  dor: 'SEGREDO1 <img src=x onerror=alert(1)><script>alert(2)</script>',
  tipo: 'SEGREDO2 😀 &text=outra #ancora ?a=b',
  clinica: 'SEGREDO3\nsegunda linha',
  nome: `SEGREDO4${'n'.repeat(292)}`,
};

/** Toca num "Mudar" com a pausa de uma pessoa. Sem ela, o robô pode tocar no mesmo ponto do "Enviar" em menos de
    350 ms, e a proteção do toque duplo barra o toque, como deve. */
async function tocarEmMudar(page: Page, nome: string) {
  await page.waitForTimeout(400);
  await page.locator('#conversa').getByRole('button', { name: nome }).click();
}

/** Na última pergunta, com a pausa de uma pessoa, escolhe o primeiro dia permitido e "Manhã". */
async function escolherODia(page: Page) {
  const conversa = page.locator('#conversa .chat');
  await page.waitForTimeout(400);
  await conversa.locator('td[aria-selected="false"]').first().click();
  await conversa.getByText('Manhã', { exact: true }).click();
  await expect(conversa.locator('td[aria-selected="true"]')).toHaveCount(1);
  await expect(conversa.getByRole('radio', { name: 'Manhã' })).toBeChecked();
}
/** O dia e o período escolhidos, como aparecem no resumo e na mensagem. */
const O_DIA = /^(segunda|terça|quarta|quinta|sexta)-feira, \d+º? de [a-zç]+, de manhã$/;

/** Responde às cinco perguntas, passa do limite uma vez, muda a primeira resposta e volta ao resumo. */
async function conversarInteiro(page: Page) {
  const conversa = page.locator('#conversa .chat');
  const campo = conversa.getByRole('textbox');
  const enviar = conversa.getByRole('button', { name: 'Enviar resposta' });
  await campo.fill(RESPOSTAS.dor);
  await enviar.click();
  await campo.fill(RESPOSTAS.tipo);
  await campo.press('Enter');
  await campo.fill(RESPOSTAS.clinica);
  await enviar.click();
  await campo.fill(`${RESPOSTAS.nome}n`);
  await enviar.click();
  await expect(conversa.getByRole('alert')).toHaveText('São até 300 caracteres. Você escreveu 301.');
  await campo.fill(RESPOSTAS.nome);
  await enviar.click();
  await escolherODia(page);
  await conversa.getByRole('button', { name: 'Continuar' }).click();
  await tocarEmMudar(page, 'Mudar o que mais toma tempo');
  await campo.fill(`${RESPOSTAS.dor} de novo`);
  await enviar.click();
  await expect(conversa.locator('.resumo dd:not(:has(button))')).toHaveText([
    `${RESPOSTAS.dor} de novo`,
    RESPOSTAS.tipo,
    /SEGREDO3\s+segunda linha/,
    RESPOSTAS.nome,
    O_DIA,
  ]);
}

/** Passa o mouse e põe o foco no link que leva as respostas, sem tocar nele: nada pode sair por isso. */
async function passarPeloLink(page: Page) {
  const link = page.locator('#conversa').getByRole('link', { name: 'Abrir no WhatsApp' });
  await link.hover();
  await link.focus();
  await expect(link).toBeFocused();
}

test('R-06: a conversa inteira não faz requisição, navegação, janela nem mudança de endereço', async ({
  page,
  context,
}) => {
  const saidas: string[] = [];
  await context.exposeBinding('avisarSaida', (_fonte, o: string) => saidas.push(o));
  await page.addInitScript(() => {
    const avisar = (window as unknown as { avisarSaida: (o: string) => void }).avisarSaida;
    // A política de conteúdo recusa a conexão antes de ela virar requisição: a tentativa também conta.
    document.addEventListener('securitypolicyviolation', (e) => avisar(`recusado: ${e.blockedURI}`));
    for (const nome of ['RTCPeerConnection', 'BroadcastChannel', 'SharedWorker', 'Worker'])
      Object.defineProperty(window, nome, {
        value: class {
          constructor() {
            avisar(nome);
          }
        },
      });
    navigator.sendBeacon = (url) => {
      avisar(`sendBeacon: ${url}`);
      return false;
    };
    // A área de transferência é lida por outros programas: sem o toque em "Copiar mensagem", nada vai para ela.
    for (const nome of ['write', 'writeText'] as const)
      navigator.clipboard[nome] = async () => avisar(`área de transferência: ${nome}`);
    document.execCommand = (comando) => {
      avisar(`execCommand: ${comando}`);
      return false;
    };
  });
  await page.clock.install();
  await page.goto('/');
  await page.waitForLoadState('load');
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(300);
  context.on('request', (r) => saidas.push(`requisição: ${r.url()}`));
  context.on('page', (p) => saidas.push(`janela: ${p.url()}`));
  page.on('framenavigated', (f) => saidas.push(`navegação: ${f.url()}`));
  page.on('websocket', (w) => saidas.push(`websocket: ${w.url()}`));
  page.on('console', (m) => saidas.push(`console: ${m.text()}`));
  // O título também vai para o histórico do navegador.
  const marcas = () =>
    page.evaluate(() => ({
      url: location.href,
      historico: history.length,
      nome: window.name,
      titulo: document.title,
    }));
  const antes = await marcas();

  await conversarInteiro(page);
  await passarPeloLink(page);
  // Um relógio pode mandar a resposta bem depois dela: adianta um minuto. O que ele disparar ainda leva um
  // instante de verdade para sair.
  await page.clock.runFor(60_000);
  await page.waitForTimeout(500);

  expect(saidas).toEqual([]);
  expect(await marcas()).toEqual(antes);
});

// Uma conexão antecipada levaria a resposta no nome do site, sem virar requisição.
test('R-06: depois da conversa, a página continua sem pedir conexão antecipada com outro site', async ({
  page,
  baseURL,
}) => {
  await page.clock.install();
  await page.goto('/');

  await conversarInteiro(page);
  await passarPeloLink(page);
  await page.clock.runFor(60_000);

  expect(await conexoesAntecipadas(page, baseURL)).toEqual([]);
});

/** Os endereços de cada link, formulário e recurso da página. */
const destinosDaPagina = (page: Page) =>
  page.evaluate(() =>
    [...document.querySelectorAll('a[href], form, [src], [action], [formaction]')].map((el) =>
      ['href', 'src', 'action', 'formaction'].map((a) => el.getAttribute(a) ?? '').join(' '),
    ),
  );
const LEVA_RESPOSTA = /SEGREDO|%53|text=|feira|manh|\d{4}-\d{2}-\d{2}/i;

test('R-06: até o resumo, nenhum link nem formulário da página leva uma resposta', async ({ page }) => {
  await page.goto('/');
  const conversa = page.locator('#conversa .chat');
  const campo = conversa.getByRole('textbox');
  for (const resposta of [RESPOSTAS.dor, RESPOSTAS.tipo, RESPOSTAS.clinica]) {
    await campo.fill(resposta);
    await conversa.getByRole('button', { name: 'Enviar resposta' }).click();
  }
  await campo.fill(RESPOSTAS.nome);

  const destinos = await destinosDaPagina(page);
  expect(destinos.length).toBeGreaterThan(3);
  expect(destinos.filter((d) => LEVA_RESPOSTA.test(d))).toEqual([]);
  await expect(conversa.getByRole('link')).toHaveCount(0);

  await conversa.getByRole('button', { name: 'Enviar resposta' }).click();
  await escolherODia(page);

  expect((await destinosDaPagina(page)).filter((d) => LEVA_RESPOSTA.test(d))).toEqual([]);
  await expect(conversa.getByRole('link')).toHaveCount(0);
});

test('R-08: no resumo, só o "Abrir no WhatsApp" leva as respostas, e só para o número da Floway', async ({
  page,
}) => {
  await page.goto('/');

  await conversarInteiro(page);

  const link = page.locator('#conversa').getByRole('link', { name: 'Abrir no WhatsApp' });
  const href = (await link.getAttribute('href')) ?? '';
  const destinos = await destinosDaPagina(page);
  expect(destinos.length).toBeGreaterThan(3);
  expect(destinos.map((d) => d.trim()).filter((d) => LEVA_RESPOSTA.test(d))).toEqual([href]);
  const endereco = new URL(href);
  expect(endereco.origin + endereco.pathname).toBe('https://wa.me/5500000000000');
  expect([...endereco.searchParams.keys()]).toEqual(['text']);
  expect(endereco.hash).toBe('');
  await expect(link).toHaveAttribute('rel', 'noopener noreferrer');
  await expect(link).not.toHaveAttribute('ping');
});

test('R-08: ao mudar uma resposta pelo resumo, o link que levava as respostas sai da página', async ({
  page,
}) => {
  await page.goto('/');
  await conversarInteiro(page);

  await tocarEmMudar(page, 'Mudar seu nome');

  expect((await destinosDaPagina(page)).filter((d) => LEVA_RESPOSTA.test(d))).toEqual([]);
});

test('R-06: depois da conversa inteira e de sair, nada fica gravado no navegador', async ({
  page,
  context,
}) => {
  await page.goto('/');
  await conversarInteiro(page);

  await page.goto('/nao-existe');
  const gravado = await page.evaluate(async () => ({
    localStorage: localStorage.length,
    sessionStorage: sessionStorage.length,
    cookie: document.cookie,
    indexedDB: (await indexedDB.databases()).length,
    cache: (await caches.keys()).length,
    serviceWorker: (await navigator.serviceWorker.getRegistrations()).length,
    estado: history.state,
  }));

  expect(gravado).toEqual({
    localStorage: 0,
    sessionStorage: 0,
    cookie: '',
    indexedDB: 0,
    cache: 0,
    serviceWorker: 0,
    estado: null,
  });
  expect(await context.cookies()).toEqual([]);
});

test('R-06: ao recarregar, o que estava escrito no campo não reaparece', async ({ page }) => {
  await page.goto('/');
  await page.locator('#conversa textarea').fill('SEGREDO5');

  await page.reload();

  await expect(page.locator('#conversa textarea')).toHaveValue('');
});

test('R-07: ao recarregar, o dia e o período escolhidos não reaparecem', async ({ page }) => {
  await page.goto('/');
  const conversa = page.locator('#conversa .chat');
  const responderAsQuatro = async () => {
    for (const resposta of ['a', 'b', 'c', 'd']) {
      await conversa.getByRole('textbox').fill(resposta);
      await conversa.getByRole('button', { name: 'Enviar resposta' }).click();
    }
    await expect(conversa.getByRole('heading')).toHaveText('Que dia fica melhor para a gente conversar?');
  };
  await responderAsQuatro();
  await escolherODia(page);

  await page.reload();

  await responderAsQuatro();
  await expect(conversa.locator('[aria-selected="true"]')).toHaveCount(0);
  await expect(conversa.locator('input:checked')).toHaveCount(0);
});

// Para restaurar a sessão, o navegador guarda em disco o texto dos campos, menos os com autocomplete="off"
// (no Firefox, toolkit/components/sessionstore/SessionStoreUtils.cpp). O campo só sugere o nome enquanto está
// vazio; com algo escrito, sai dessa conta.
test('R-06: com algo escrito, o campo do nome sai do que o navegador guarda da sessão', async ({ page }) => {
  await abrirNaConversa(page);
  const conversa = page.locator('#conversa .chat');
  const campo = conversa.getByRole('textbox');
  await conversa.getByRole('button', { name: 'Outra coisa' }).click();
  await conversa.getByRole('button', { name: 'As duas' }).click();
  await expect(campo).toHaveAttribute('autocomplete', 'organization');

  await campo.fill('SEGREDO6');
  await expect(campo).toHaveAttribute('autocomplete', 'off');
  await campo.press('Enter');
  await expect(campo).toHaveAttribute('autocomplete', 'given-name');
  await tocarEmMudar(page, 'Mudar resposta: Clínica');

  await expect(campo).toHaveValue('SEGREDO6');
  await expect(campo).toHaveAttribute('autocomplete', 'off');
});

// Ao sair, o navegador pode guardar a página inteira, com as respostas, e devolvê-la no Voltar (bfcache): num
// computador compartilhado, a pessoa seguinte veria a clínica e o nome. O Playwright desliga esse cache, então
// o teste dispara o evento que o navegador manda na volta.
// Fonte: https://web.dev/articles/bfcache
const voltarDoCache = (page: Page, persisted: boolean) =>
  page.evaluate(
    (persisted) => window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted })),
    persisted,
  );

test('R-06: na página que volta do cache do navegador, a conversa recomeça vazia', async ({ page }) => {
  await page.goto('/');
  await conversarInteiro(page);

  await voltarDoCache(page, true);

  const conversa = page.locator('#conversa .chat');
  await expect(conversa.getByRole('heading')).toHaveText('O que mais toma tempo da recepção hoje?');
  await expect(conversa.getByRole('textbox')).toHaveValue('');
  await expect(conversa.locator('.dadas')).toHaveCount(0);
  await expect(conversa.locator('.resumo')).toHaveCount(0);
  await expect(conversa.getByRole('link')).toHaveCount(0);
  expect(await page.content()).not.toContain('SEGREDO');
});

test('R-07: na página que volta do cache, o dia e o período também se apagam', async ({ page }) => {
  await page.goto('/');
  await conversarInteiro(page);

  await voltarDoCache(page, true);

  const conversa = page.locator('#conversa .chat');
  expect(await conversa.innerHTML()).not.toMatch(/feira|manhã/);
  for (const resposta of ['a', 'b', 'c', 'd']) {
    await conversa.getByRole('textbox').fill(resposta);
    await conversa.getByRole('button', { name: 'Enviar resposta' }).click();
  }
  await expect(conversa.getByRole('heading')).toHaveText('Que dia fica melhor para a gente conversar?');
  await expect(conversa.locator('[aria-selected="true"]')).toHaveCount(0);
  await expect(conversa.locator('input:checked')).toHaveCount(0);
});

// Sem a permissão, o Chromium dos testes recusa a cópia, e a mensagem aparece num campo, fora do HTML da página.
test('R-08: na página que volta do cache, a mensagem mostrada para copiar também some', async ({ page }) => {
  await page.goto('/');
  await conversarInteiro(page);
  const conversa = page.locator('#conversa .chat');
  await conversa.getByRole('button', { name: 'Copiar mensagem' }).click();
  await expect(conversa.getByRole('textbox', { name: 'Mensagem para copiar' })).toHaveValue(/SEGREDO1/);

  await voltarDoCache(page, true);

  await expect(conversa.getByRole('heading')).toHaveText('O que mais toma tempo da recepção hoje?');
  await expect(conversa.getByRole('textbox')).toHaveCount(1);
  await expect(conversa.getByRole('textbox')).toHaveValue('');
});

test('R-06: na página que volta do cache, o rascunho de outra pergunta também se apaga', async ({ page }) => {
  await abrirNaConversa(page);
  const conversa = page.locator('#conversa .chat');
  await conversa.getByRole('button', { name: 'Outra coisa' }).click();
  await conversa.getByRole('textbox').fill('SEGREDO7');
  await tocarEmMudar(page, 'Mudar resposta: O que mais toma tempo');

  await voltarDoCache(page, true);
  await conversa.getByRole('button', { name: 'Outra coisa' }).click();

  await expect(conversa.getByRole('heading')).toHaveText('A sua clínica é de quê?');
  await expect(conversa.getByRole('textbox')).toHaveValue('');
});

// O mesmo evento, sem o cache, chega no fim da primeira carga: quem respondeu antes dele não perde nada.
test('R-06: o fim da carga normal não apaga o que a pessoa já respondeu', async ({ page }) => {
  await abrirNaConversa(page);
  const conversa = page.locator('#conversa .chat');
  await conversa.getByRole('button', { name: 'Outra coisa' }).click();

  await voltarDoCache(page, false);

  await expect(conversa.locator('.dadas .balao')).toHaveText(['Outra coisa']);
});

// O corretor avançado e as sugestões de escrita de alguns navegadores mandam o texto ao fornecedor.
// Fonte: https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Global_attributes/spellcheck#security_and_privacy_concerns
test('R-06: o campo não deixa o corretor nem as sugestões do navegador lerem o texto', async ({ page }) => {
  await page.goto('/');

  const campo = page.locator('#conversa textarea');
  await expect(campo).toHaveAttribute('spellcheck', 'false');
  await expect(campo).toHaveAttribute('writingsuggestions', 'false');
});
