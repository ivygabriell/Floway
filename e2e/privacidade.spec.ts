// Privacidade (CONSTRAINTS.md): nada sai do site e nada é gravado antes do toque em "Abrir no WhatsApp".
// A política de conteúdo barra as conexões, mas não a navegação, a conexão antecipada pedida por um <link>
// nem o WebRTC, que manda pacotes por fora da política: por isso este teste vigia os quatro. Cada teste abre a página, deixa os relógios correrem, rola até
// o fim e sai dela, porque o que a página faz ao rolar ou ao sair também conta.
import { expect, type Page, test } from '@playwright/test';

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

// R-06 (issue #9): a conversa inteira, com texto que tenta escapar. Aqui a régua é mais dura que a de fora do
// site: enquanto a pessoa responde, nenhuma requisição, nem para o próprio site, nenhuma navegação e nenhum
// endereço novo. O link do WhatsApp é a única saída, só com o toque dela, e nesta fase não leva resposta.
const RESPOSTAS = {
  dor: 'SEGREDO1 <img src=x onerror=alert(1)><script>alert(2)</script>',
  tipo: 'SEGREDO2 😀 &text=outra #ancora ?a=b',
  clinica: 'SEGREDO3\nsegunda linha',
  nome: `SEGREDO4${'n'.repeat(292)}`,
};

/** Responde às quatro perguntas, passa do limite uma vez e muda a primeira resposta. */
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
  await conversa.getByRole('button', { name: 'Mudar resposta: O que mais toma tempo' }).click();
  await campo.fill(`${RESPOSTAS.dor} de novo`);
  await enviar.click();
  await expect(conversa.locator('.dadas .balao')).toHaveText([
    `${RESPOSTAS.dor} de novo`,
    RESPOSTAS.tipo,
    /SEGREDO3\s+segunda linha/,
    RESPOSTAS.nome,
  ]);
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
  await page.clock.runFor(60_000);

  expect(await conexoesAntecipadas(page, baseURL)).toEqual([]);
});

test('R-06: nenhum link nem formulário da página leva uma resposta', async ({ page }) => {
  await page.goto('/');

  await conversarInteiro(page);

  const destinos = await page.evaluate(() =>
    [...document.querySelectorAll('a[href], form, [src], [action], [formaction]')].map((el) =>
      ['href', 'src', 'action', 'formaction'].map((a) => el.getAttribute(a) ?? '').join(' '),
    ),
  );
  expect(destinos.length).toBeGreaterThan(3);
  expect(destinos.filter((d) => /SEGREDO|%53|text=/i.test(d))).toEqual([]);
  await expect(page.locator('#conversa').getByRole('link', { name: 'Abrir o WhatsApp' })).toHaveAttribute(
    'href',
    'https://wa.me/5500000000000',
  );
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

// Para restaurar a sessão, o navegador guarda em disco o texto dos campos, menos os com autocomplete="off"
// (no Firefox, toolkit/components/sessionstore/SessionStoreUtils.cpp). O campo só sugere o nome enquanto está
// vazio; com algo escrito, sai dessa conta.
test('R-06: com algo escrito, o campo do nome sai do que o navegador guarda da sessão', async ({ page }) => {
  await page.goto('/');
  const conversa = page.locator('#conversa .chat');
  const campo = conversa.getByRole('textbox');
  await conversa.getByRole('button', { name: 'Outra coisa' }).click();
  await conversa.getByRole('button', { name: 'As duas' }).click();
  await expect(campo).toHaveAttribute('autocomplete', 'organization');

  await campo.fill('SEGREDO6');
  await expect(campo).toHaveAttribute('autocomplete', 'off');
  await campo.press('Enter');
  await expect(campo).toHaveAttribute('autocomplete', 'given-name');
  await conversa.getByRole('button', { name: 'Mudar resposta: Clínica' }).click();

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
  expect(await page.content()).not.toContain('SEGREDO');
});

test('R-06: na página que volta do cache, o rascunho de outra pergunta também se apaga', async ({ page }) => {
  await page.goto('/');
  const conversa = page.locator('#conversa .chat');
  await conversa.getByRole('button', { name: 'Outra coisa' }).click();
  await conversa.getByRole('textbox').fill('SEGREDO7');
  await conversa.getByRole('button', { name: 'Mudar resposta: O que mais toma tempo' }).click();

  await voltarDoCache(page, true);
  await conversa.getByRole('button', { name: 'Outra coisa' }).click();

  await expect(conversa.getByRole('heading')).toHaveText('A sua clínica é de quê?');
  await expect(conversa.getByRole('textbox')).toHaveValue('');
});

// O mesmo evento, sem o cache, chega no fim da primeira carga: quem respondeu antes dele não perde nada.
test('R-06: o fim da carga normal não apaga o que a pessoa já respondeu', async ({ page }) => {
  await page.goto('/');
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
