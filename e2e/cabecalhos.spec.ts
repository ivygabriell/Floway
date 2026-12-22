// Os cabeçalhos de processo/seguranca.md, servidos pelo `vite preview` a partir do vercel.json.
import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';

// Copiados de processo/seguranca.md, "Cabeçalhos". Mudar um deles é mudar a política de segurança.
const POLITICA =
  "default-src 'none'; script-src 'self'; style-src 'self'; font-src 'self'; img-src 'self' data:; " +
  "connect-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'; " +
  "require-trusted-types-for 'script'; trusted-types 'none'";

test('a página vem com a política de conteúdo de processo/seguranca.md', async ({ request }) => {
  const resposta = await request.get('/');

  expect(resposta.headers()['content-security-policy']).toBe(POLITICA);
});

test('a página vem com HSTS', async ({ request }) => {
  const resposta = await request.get('/');

  // Sem includeSubDomains nem preload enquanto o domínio não for decidido.
  expect(resposta.headers()['strict-transport-security']).toBe('max-age=63072000');
});

test('a página vem com nosniff', async ({ request }) => {
  const resposta = await request.get('/');

  expect(resposta.headers()['x-content-type-options']).toBe('nosniff');
});

test('a página não manda o endereço de origem para fora', async ({ request }) => {
  const resposta = await request.get('/');

  expect(resposta.headers()['referrer-policy']).toBe('no-referrer');
});

test('a página desliga câmera, microfone e localização', async ({ request }) => {
  const resposta = await request.get('/');

  expect(resposta.headers()['permissions-policy']).toBe('camera=(), microphone=(), geolocation=()');
});

test('o JavaScript da página também vem com a política de conteúdo', async ({ page, request }) => {
  await page.goto('/');
  const script = await page.locator('script[type="module"]').getAttribute('src');

  const resposta = await request.get(script ?? '');

  expect(resposta.headers()['content-security-policy']).toBe(POLITICA);
});

test('a página carrega sem nenhuma violação da política de conteúdo', async ({ page }) => {
  const violacoes: string[] = [];
  page.on('console', (mensagem) => {
    if (mensagem.type() === 'error') violacoes.push(mensagem.text());
  });
  await page.addInitScript(() => {
    document.addEventListener('securitypolicyviolation', (e) => {
      console.error(`violação: ${e.violatedDirective}`);
    });
  });

  await page.goto('/');
  await page.waitForLoadState('load');

  expect(violacoes).toEqual([]);
  await expect(page.locator('html')).toHaveAttribute('data-js', 'ligado');
});

test('outro site não consegue abrir a página dentro de uma moldura', async ({ page, baseURL }) => {
  // O `load` da página de fora só chega depois que a moldura terminou de carregar ou foi recusada.
  await page.setContent(`<iframe src="${baseURL}/" title="moldura"></iframe>`, { waitUntil: 'load' });

  await expect(page.frameLocator('iframe').locator('h1')).toHaveCount(0);
});

test('o vercel.json tem uma regra só, para todas as páginas, com os cabeçalhos de processo/seguranca.md', () => {
  const vercel = JSON.parse(readFileSync('vercel.json', 'utf8'));

  // Inteiro: uma segunda regra, um "has" que limita a outro host ou um valor a mais também quebram.
  expect(vercel.headers).toEqual([
    {
      source: '/(.*)',
      headers: [
        { key: 'Content-Security-Policy', value: POLITICA },
        { key: 'Strict-Transport-Security', value: 'max-age=63072000' },
        { key: 'X-Content-Type-Options', value: 'nosniff' },
        { key: 'Referrer-Policy', value: 'no-referrer' },
        { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
      ],
    },
  ]);
});

test('a Vercel não publica sozinha a cada push', () => {
  const vercel = JSON.parse(readFileSync('vercel.json', 'utf8'));

  expect(vercel.git).toEqual({ deploymentEnabled: false });
});

test('o vercel.json não tem outras chaves, como redirects ou rewrites para fora', () => {
  const vercel = JSON.parse(readFileSync('vercel.json', 'utf8'));

  // Uma chave nova (redirects, rewrites, routes, cleanUrls...) muda o que o site serve: entra por PR com o
  // teste dela, e este teste é atualizado junto.
  expect(Object.keys(vercel).sort()).toEqual(['$schema', 'git', 'headers']);
});
