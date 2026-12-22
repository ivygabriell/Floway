// Leitura de pixels da tela, para o que o axe não decide: o contraste sobre o degradê e a cor que de fato
// aparece num botão. A captura do Playwright volta para a página e é lida num canvas: o PNG não precisa de
// biblioteca para ser aberto, e nada sai da máquina. A conta é feita lá dentro, e só o resultado volta: a
// área de um título passa de setenta mil pixels.
// Fonte: https://playwright.dev/docs/api/class-page#page-screenshot
import type { Page } from '@playwright/test';

type Caixa = { x: number; y: number; width: number; height: number };
type Cor = [number, number, number];

/**
 * Captura um retângulo da tela e devolve, para cada pixel, o contraste com a cor dada, como no WCAG 2.2:
 * o menor, e a cor do primeiro pixel.
 */
async function medirPixels(page: Page, caixa: Caixa, cor: Cor) {
  const png = await page.screenshot({ clip: caixa, scale: 'css', animations: 'disabled' });
  return page.evaluate(
    async ({ base64, cor }) => {
      const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
      const imagem = await createImageBitmap(new Blob([bytes], { type: 'image/png' }));
      const tela = new OffscreenCanvas(imagem.width, imagem.height);
      const contexto = tela.getContext('2d');
      if (!contexto) return { piorContraste: 0, primeiro: [0, 0, 0] };
      contexto.drawImage(imagem, 0, 0);
      const dados = contexto.getImageData(0, 0, imagem.width, imagem.height).data;
      const linear = (c: number) =>
        c / 255 <= 0.04045 ? c / 255 / 12.92 : ((c / 255 + 0.055) / 1.055) ** 2.4;
      const luz = (r: number, g: number, b: number) =>
        0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
      const daCor = luz(...cor);
      let piorContraste = Number.POSITIVE_INFINITY;
      for (let i = 0; i < dados.length; i += 4) {
        const [claro, escuro] = [luz(dados[i], dados[i + 1], dados[i + 2]), daCor].sort((a, b) => b - a);
        piorContraste = Math.min(piorContraste, (claro + 0.05) / (escuro + 0.05));
      }
      return { piorContraste, primeiro: [dados[0], dados[1], dados[2]] };
    },
    { base64: png.toString('base64'), cor },
  );
}

/** A cor de um ponto da tela, em `rgb(r, g, b)`. */
export async function corNoPonto(page: Page, x: number, y: number) {
  const { primeiro } = await medirPixels(page, { x, y, width: 1, height: 1 }, [0, 0, 0]);
  return `rgb(${primeiro.join(', ')})`;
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
    return { cor: [n[0], n[1], n[2]] as Cor, caixa: { x: r.x, y: r.y, width: r.width, height: r.height } };
  });
  const { piorContraste } = await medirPixels(page, caixa, cor);
  await page.evaluate(() => {
    for (const parte of document.body.querySelectorAll<HTMLElement>('*')) parte.style.removeProperty('color');
  });
  return piorContraste;
}
