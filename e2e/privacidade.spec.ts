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

test('a página não pede conexão antecipada com outro site', async ({ page, baseURL }) => {
  await abrirERolar(page);

  const antecipadas = await page.evaluate(
    (origem) =>
      [...document.querySelectorAll<HTMLLinkElement>('link[rel]')]
        .filter((l) =>
          /\b(?:preconnect|dns-prefetch|prefetch|preload|modulepreload|prerender)\b/i.test(l.rel),
        )
        .filter((l) => new URL(l.href, location.href).origin !== origem)
        .map((l) => `${l.rel} ${l.href}`),
    new URL(baseURL ?? '').origin,
  );

  expect(antecipadas).toEqual([]);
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
