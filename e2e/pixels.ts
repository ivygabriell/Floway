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
 * o menor, o maior e a cor do primeiro pixel. Com alfa abaixo de 1, a cor é composta sobre cada pixel antes da conta,
 * como o navegador faz com o texto translúcido.
 */
async function medirPixels(page: Page, caixa: Caixa, cor: Cor, alfa = 1) {
  const png = await page.screenshot({ clip: caixa, scale: 'css', animations: 'disabled' });
  return page.evaluate(
    async ({ base64, cor, alfa }) => {
      const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
      const imagem = await createImageBitmap(new Blob([bytes], { type: 'image/png' }));
      const tela = new OffscreenCanvas(imagem.width, imagem.height);
      const contexto = tela.getContext('2d');
      if (!contexto) return { piorContraste: 0, maiorContraste: 0, primeiro: [0, 0, 0] };
      contexto.drawImage(imagem, 0, 0);
      const dados = contexto.getImageData(0, 0, imagem.width, imagem.height).data;
      const linear = (c: number) =>
        c / 255 <= 0.04045 ? c / 255 / 12.92 : ((c / 255 + 0.055) / 1.055) ** 2.4;
      const luz = (r: number, g: number, b: number) =>
        0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
      const sobre = (c: number, fundo: number) => alfa * c + (1 - alfa) * fundo;
      let piorContraste = Number.POSITIVE_INFINITY;
      let maiorContraste = 0;
      for (let i = 0; i < dados.length; i += 4) {
        const [r, g, b] = [dados[i], dados[i + 1], dados[i + 2]];
        const daCor = luz(sobre(cor[0], r), sobre(cor[1], g), sobre(cor[2], b));
        const [claro, escuro] = [luz(r, g, b), daCor].sort((a, b) => b - a);
        const contraste = (claro + 0.05) / (escuro + 0.05);
        piorContraste = Math.min(piorContraste, contraste);
        maiorContraste = Math.max(maiorContraste, contraste);
      }
      return { piorContraste, maiorContraste, primeiro: [dados[0], dados[1], dados[2]] };
    },
    { base64: png.toString('base64'), cor, alfa },
  );
}

/** A cor de um ponto da tela, em `rgb(r, g, b)`. */
export async function corNoPonto(page: Page, x: number, y: number) {
  const { primeiro } = await medirPixels(page, { x, y, width: 1, height: 1 }, [0, 0, 0]);
  return `rgb(${primeiro.join(', ')})`;
}

/**
 * O contraste de um desenho (um ícone, um contorno) com o fundo ao lado dele: o do pixel da área que mais se
 * distingue da cor do ponto dado. Se o desenho não aparece, dá perto de 1.
 */
export async function contrasteDoDesenho(page: Page, area: Caixa, fundo: { x: number; y: number }) {
  const { primeiro } = await medirPixels(page, { ...fundo, width: 1, height: 1 }, [0, 0, 0]);
  const { maiorContraste } = await medirPixels(page, area, primeiro as Cor);
  return maiorContraste;
}

/**
 * Espera a rede de luz acompanhar a página: depois de um salto da rolagem ou de uma mudança de altura, ela só se
 * redesenha no quadro seguinte, e a foto pegaria a rede da posição anterior.
 */
async function esperarDesenho(page: Page) {
  await page.evaluate(async () => {
    for (let i = 0; i < 3; i++) await new Promise((pronto) => requestAnimationFrame(pronto));
  });
}

/**
 * O pior contraste entre a cor de um texto e o fundo real atrás dele. Todo o texto da página fica
 * transparente, e a área das letras do elemento (o retângulo do texto, sem o contorno de um botão) é
 * capturada: cada pixel do fundo entra na conta. A cor do texto é a calculada, antes de escondê-lo, com o
 * alfa dela vezes a opacidade do elemento e dos ancestrais.
 */
export async function piorContrasteDoTexto(page: Page, seletor: string) {
  await esperarDesenho(page);
  const { cor, alfa, caixa } = await page.locator(seletor).evaluate((el) => {
    // rgb(r, g, b), rgba(r, g, b, a) ou color(srgb r g b / a), com os canais de 0 a 1.
    const texto = getComputedStyle(el).color;
    const n = (texto.match(/[\d.]+/g) ?? []).map(Number);
    const canais = texto.startsWith('color(srgb') ? n.slice(0, 3).map((c) => c * 255) : n.slice(0, 3);
    let opacidade = 1;
    for (let e: Element | null = el; e; e = e.parentElement) opacidade *= Number(getComputedStyle(e).opacity);
    const intervalo = document.createRange();
    intervalo.selectNodeContents(el);
    const r = intervalo.getBoundingClientRect();
    for (const parte of document.body.querySelectorAll<HTMLElement>('*')) parte.style.color = 'transparent';
    return {
      cor: [canais[0], canais[1], canais[2]] as Cor,
      alfa: (n[3] ?? 1) * opacidade,
      caixa: { x: r.x, y: r.y, width: r.width, height: r.height },
    };
  });
  const { piorContraste } = await medirPixels(page, caixa, cor, alfa);
  await page.evaluate(() => {
    for (const parte of document.body.querySelectorAll<HTMLElement>('*')) parte.style.removeProperty('color');
  });
  return piorContraste;
}
