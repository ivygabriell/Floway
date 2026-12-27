// R-14: quem recebe o link no WhatsApp ou acha o site no Google vê título, descrição e imagem claros.
// O endereço só existe na construção, pela variável VITE_SITE, que o comando de publicar sempre passa. Por isso
// este teste constrói a página com um endereço de teste e lê o HTML que sairia, em vez do que o preview serve.
// Fontes: https://ogp.me e https://vite.dev/guide/env-and-mode#html-constant-replacement
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, type Page, test } from '@playwright/test';

const SITE = 'https://exemplo.invalid';
const TITULO = 'Floway: tecnologia para clínicas de estética e odontologia';
const DESCRICAO =
  'Sistemas, automações, apps e sites para clínicas de estética e odontologia em Anápolis e Goiânia. Conte o que a sua clínica precisa e fale no WhatsApp.';

/**
 * Constrói o site com o endereço de teste, numa pasta só deste teste, e devolve o HTML. O Vite recusa duas
 * construções ao mesmo tempo, para uma não escrever por cima da outra: com uma pasta por teste, isso não acontece.
 */
function construir() {
  const raiz = join(import.meta.dirname, '..');
  const saida = test.info().outputPath('site');
  execFileSync(
    process.execPath,
    [
      join(raiz, 'node_modules/vite/bin/vite.js'),
      'build',
      '--outDir',
      saida,
      '--logLevel',
      'error',
      '--bypass-lock',
    ],
    { cwd: raiz, env: { ...process.env, VITE_SITE: SITE }, stdio: 'pipe' },
  );
  return readFileSync(join(saida, 'index.html'), 'utf8');
}

/** O que quem monta a prévia do link lê no HTML, sem rodar o JavaScript da página. */
const lerCabeca = (page: Page, html: string) =>
  page.evaluate((texto) => {
    const { head, documentElement, title } = new DOMParser().parseFromString(texto, 'text/html');
    const metas = [...head.querySelectorAll('meta[name], meta[property]')].map((m) => [
      m.getAttribute('property') ?? m.getAttribute('name'),
      m.getAttribute('content'),
    ]);
    return {
      idioma: documentElement.lang,
      title,
      canonicos: [...head.querySelectorAll('link[rel="canonical"]')].map((l) => l.getAttribute('href')),
      repetidas: metas.length - new Set(metas.map(([nome]) => nome)).size,
      metas: Object.fromEntries(metas) as Record<string, string>,
    };
  }, html);

test('R-14: a versão construída tem título, descrição, imagem e endereço completos', async ({ page }) => {
  const html = construir();

  expect(await lerCabeca(page, html)).toEqual({
    idioma: 'pt-BR',
    title: TITULO,
    canonicos: [`${SITE}/`],
    repetidas: 0,
    metas: {
      viewport: 'width=device-width, initial-scale=1.0',
      description: DESCRICAO,
      'og:type': 'website',
      'og:site_name': 'Floway',
      'og:locale': 'pt_BR',
      'og:url': `${SITE}/`,
      'og:title': TITULO,
      'og:description': DESCRICAO,
      'og:image': `${SITE}/marca/compartilhar.png`,
      'og:image:type': 'image/png',
      'og:image:width': '1200',
      'og:image:height': '630',
      'og:image:alt':
        'Floway. Sua clínica, em fluxo. Sistemas, automações, apps e sites para estética e odontologia.',
      'twitter:card': 'summary_large_image',
    },
  });
});

test('R-14: a versão construída não sobra com variável sem valor nem se esconde do Google', () => {
  expect(construir()).not.toMatch(/%VITE_|noindex|name="robots"/i);
});

test('R-14: a descrição cabe no resultado do Google e cita as duas cidades', async ({ page }) => {
  await page.goto('/');

  const descricao = await page.locator('meta[name="description"]').getAttribute('content');

  expect(descricao?.length).toBeLessThanOrEqual(155);
  expect(descricao).toContain('Anápolis e Goiânia');
});

test('R-14: a imagem do link é um PNG de 1200 x 630 com menos de 300 kB', async ({ request }) => {
  const resposta = await request.get('/marca/compartilhar.png');
  const png = await resposta.body();

  expect(resposta.status()).toBe(200);
  expect(resposta.headers()['content-type']).toBe('image/png');
  // A largura e a altura são os dois primeiros números do bloco IHDR: https://www.w3.org/TR/png-3/#11IHDR
  expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([1200, 630]);
  expect(png.length).toBeLessThan(300_000);
});

test('R-14: o corte em quadrado do WhatsApp não tira nada da imagem do link', async ({ page }) => {
  await page.goto('/');

  // O fundo só muda de cima para baixo: numa linha, todo ponto que difere da borda é desenho.
  const desenho = await page.evaluate(async () => {
    const imagem = new Image();
    imagem.src = '/marca/compartilhar.png';
    await imagem.decode();
    const contexto = new OffscreenCanvas(imagem.width, imagem.height).getContext('2d');
    if (!contexto) throw new Error('sem canvas');
    contexto.drawImage(imagem, 0, 0);
    const { data, width, height } = contexto.getImageData(0, 0, imagem.width, imagem.height);
    const area = { esquerda: width, direita: 0, topo: height, base: 0 };
    for (let y = 0; y < height; y++)
      for (let x = 0; x < width; x++) {
        const [i, borda] = [(y * width + x) * 4, y * width * 4];
        if ([0, 1, 2].every((c) => Math.abs(data[i + c] - data[borda + c]) <= 8)) continue;
        area.esquerda = Math.min(area.esquerda, x);
        area.direita = Math.max(area.direita, x);
        area.topo = Math.min(area.topo, y);
        area.base = Math.max(area.base, y);
      }
    return area;
  });

  // Sem desenho, a área sai invertida e passaria pelas conferências de baixo: o título sozinho tem mais de 400 px.
  expect(desenho.direita - desenho.esquerda).toBeGreaterThan(400);
  // O quadrado do meio vai de 285 a 915; a folga é de 32 px em cada borda dele.
  expect(desenho.esquerda).toBeGreaterThanOrEqual(285 + 32);
  expect(desenho.direita).toBeLessThanOrEqual(915 - 32);
  expect(desenho.topo).toBeGreaterThanOrEqual(32);
  expect(desenho.base).toBeLessThanOrEqual(630 - 32);
});

test('R-14: a aba e a busca do Google têm o ícone da Floway, servido pelo próprio site', async ({
  page,
  request,
}) => {
  await page.goto('/');

  const icones = await page
    .locator('link[rel="icon"]')
    .evaluateAll((links) => links.map((l) => `${l.getAttribute('href')} ${l.getAttribute('sizes')}`));
  const respostas = await Promise.all(
    ['/marca/favicon-16.svg', '/marca/icone-96.png', '/marca/icon.svg'].map((c) => request.get(c)),
  );

  // O Google não lista SVG entre os formatos que mostra na busca, e recomenda um quadrado com mais de 48 px:
  // https://developers.google.com/search/docs/appearance/favicon-in-search
  expect(icones).toEqual(['/marca/favicon-16.svg 16x16', '/marca/icone-96.png 96x96', '/marca/icon.svg any']);
  expect(respostas.map((r) => `${r.status()} ${r.headers()['content-type']}`)).toEqual([
    '200 image/svg+xml',
    '200 image/png',
    '200 image/svg+xml',
  ]);
});

for (const [icone, lado] of [
  ['favicon-16.svg', 16],
  ['icone-96.png', 96],
  ['icon.svg', 32],
] as const)
  test(`R-14: o ${icone} é um quadrado de ${lado} px com o F desenhado`, async ({ page }) => {
    await page.goto('/');

    const { largura, altura, colunasComDesenho } = await page.evaluate(async (endereco) => {
      const imagem = new Image();
      imagem.src = endereco;
      await imagem.decode();
      const { naturalWidth: largura, naturalHeight: altura } = imagem;
      const contexto = new OffscreenCanvas(largura, altura).getContext('2d');
      if (!contexto) throw new Error('sem canvas');
      contexto.drawImage(imagem, 0, 0);
      const { data } = contexto.getImageData(0, 0, largura, altura);
      // O fundo é liso: todo ponto que difere bastante do primeiro é desenho.
      const colunas = new Set<number>();
      for (let i = 0; i < data.length; i += 4)
        if ([0, 1, 2].some((c) => Math.abs(data[i + c] - data[c]) > 64)) colunas.add((i / 4) % largura);
      return { largura, altura, colunasComDesenho: colunas.size };
    }, `/marca/${icone}`);

    expect([largura, altura]).toEqual([lado, lado]);
    // O F ocupa três quartos da largura no ícone grande, e um pouco mais no de 16 px.
    expect(colunasComDesenho).toBeGreaterThan(lado * 0.6);
  });
