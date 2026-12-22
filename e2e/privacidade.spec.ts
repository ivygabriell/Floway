// Privacidade (CONSTRAINTS.md): nada sai do site e nada é gravado antes do toque em "Abrir no WhatsApp".
// A política de conteúdo barra as conexões, mas não a navegação: por isso este teste vigia as duas.
import { expect, test } from '@playwright/test';

test('ao abrir a página, nenhuma requisição ou navegação sai do site', async ({ page, context, baseURL }) => {
  const paraFora: string[] = [];
  const origem = new URL(baseURL ?? '').origin;
  context.on('request', (r) => {
    if (new URL(r.url()).origin !== origem) paraFora.push(r.url());
  });
  context.on('page', (p) => paraFora.push(`nova janela: ${p.url()}`));
  page.on('framenavigated', (f) => {
    if (f.url() !== 'about:blank' && new URL(f.url()).origin !== origem) paraFora.push(f.url());
  });
  await page.clock.install();

  await page.goto('/');
  await page.clock.runFor(60_000);
  // Uma navegação disparada por um relógio só sai depois que a tarefa dele termina: dá tempo a ela.
  await page.waitForTimeout(1_000);

  expect(paraFora).toEqual([]);
});

test('ao abrir a página, nada fica gravado no navegador', async ({ page, context }) => {
  await page.clock.install();
  await page.goto('/');
  await page.clock.runFor(60_000);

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
