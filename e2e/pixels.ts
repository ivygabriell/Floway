// Leitura de pixels da tela, para o que o axe não decide: o contraste sobre o degradê e a cor que de fato
// aparece num botão. A captura do Playwright volta para a página e é lida num canvas: o PNG não precisa de
// biblioteca para ser aberto, e nada sai da máquina.
// Fonte: https://playwright.dev/docs/api/class-page#page-screenshot
import type { Page } from '@playwright/test';

type Caixa = { x: number; y: number; width: number; height: number };

/** Os pixels de um retângulo da tela, como [r, g, b] de 0 a 255, linha por linha. */
async function lerPixels(page: Page, caixa: Caixa) {
  const png = await page.screenshot({ clip: caixa, scale: 'css', animations: 'disabled' });
  return page.evaluate(async (base64) => {
    const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
    const imagem = await createImageBitmap(new Blob([bytes], { type: 'image/png' }));
    const tela = new OffscreenCanvas(imagem.width, imagem.height);
    const contexto = tela.getContext('2d');
    if (!contexto) return [];
    contexto.drawImage(imagem, 0, 0);
    const dados = contexto.getImageData(0, 0, imagem.width, imagem.height).data;
    const pixels: [number, number, number][] = [];
    for (let i = 0; i < dados.length; i += 4) pixels.push([dados[i], dados[i + 1], dados[i + 2]]);
    return pixels;
  }, png.toString('base64'));
}

/** A cor de um ponto da tela, em `rgb(r, g, b)`. */
export async function corNoPonto(page: Page, x: number, y: number) {
  const [[r, g, b]] = await lerPixels(page, { x, y, width: 1, height: 1 });
  return `rgb(${r}, ${g}, ${b})`;
}

/** A luminância relativa de uma cor sRGB, como no WCAG 2.2. */
function luminancia([r, g, b]: number[]) {
  const linear = (c: number) => (c / 255 <= 0.04045 ? c / 255 / 12.92 : ((c / 255 + 0.055) / 1.055) ** 2.4);
  return 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
}

/**
 * O pior contraste entre a cor de um texto e o fundo real atrás dele. Todo o texto da página fica
 * transparente, e a área das letras do elemento (o retângulo do texto, sem o contorno de um botão) é
 * capturada: cada pixel do fundo entra na conta. A cor do texto é a calculada, antes de escondê-lo.
 */
export async function piorContrasteDoTexto(page: Page, seletor: string) {
  const { cor, caixa } = await page.locator(seletor).evaluate((el) => {
    const n = (getComputedStyle(el).color.match(/[\d.]+/g) ?? []).map(Number);
    const intervalo = document.createRange();
    intervalo.selectNodeContents(el);
    const r = intervalo.getBoundingClientRect();
    for (const parte of document.body.querySelectorAll<HTMLElement>('*')) parte.style.color = 'transparent';
    return { cor: n.slice(0, 3), caixa: { x: r.x, y: r.y, width: r.width, height: r.height } };
  });
  const pixels = await lerPixels(page, caixa);
  await page.evaluate(() => {
    for (const parte of document.body.querySelectorAll<HTMLElement>('*')) parte.style.removeProperty('color');
  });
  const texto = luminancia(cor);
  // Um laço, e não Math.min(...): a área de um título passa de cem mil pixels, demais para argumentos.
  let pior = Number.POSITIVE_INFINITY;
  for (const p of pixels) {
    const [claro, escuro] = [luminancia(p), texto].sort((a, b) => b - a);
    pior = Math.min(pior, (claro + 0.05) / (escuro + 0.05));
  }
  return pior;
}
