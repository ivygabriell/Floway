// Ajuda para ver a rede de luz (R-10) nos testes. O desenho mora num canvas, que o DOM não descreve: para saber onde
// ela está, a mesma tela é fotografada com a rede e sem ela.
import type { Page } from '@playwright/test';

type Area = { x: number; y: number; width: number; height: number };

/** Espera a página parar de se desenhar: um tempo sem nenhum quadro pedido, depois da entrada da rede. */
export async function esperarParar(page: Page) {
  await page.evaluate(async () => {
    await document.fonts.ready;
    const original = window.requestAnimationFrame;
    let ultimo = performance.now();
    window.requestAnimationFrame = (f) => {
      ultimo = performance.now();
      return original.call(window, (agora) => {
        ultimo = performance.now();
        f(agora);
      });
    };
    while (performance.now() - ultimo < 250) await new Promise((pronto) => setTimeout(pronto, 50));
    window.requestAnimationFrame = original;
  });
}

/** Rola até a posição e espera tudo parar. */
export async function rolarParado(page: Page, y: number) {
  await page.evaluate((y) => scrollTo({ top: y, behavior: 'instant' }), y);
  await esperarParar(page);
}

/** O topo do elemento na página, em px. */
export const topoDe = (page: Page, seletor: string) =>
  page
    .locator(seletor)
    .first()
    .evaluate((el) => el.getBoundingClientRect().top + scrollY);

/**
 * O que a rede muda numa área da tela: a parte dos pixels em que ela aparece, de 0 a 1, e a maior mudança num canal,
 * de 0 a 255.
 */
export async function marcaDaRede(page: Page, area: Area) {
  const fotografar = () => page.screenshot({ clip: area, scale: 'css', animations: 'disabled' });
  const rede = page.locator('.rede-de-luz');
  const com = await fotografar();
  await rede.evaluate((el: HTMLElement) => el.style.setProperty('visibility', 'hidden'));
  const sem = await fotografar();
  await rede.evaluate((el: HTMLElement) => el.style.removeProperty('visibility'));
  return page.evaluate(
    async (fotos) => {
      const [a, b] = await Promise.all(
        fotos.map(async (base64) => {
          const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
          const imagem = await createImageBitmap(new Blob([bytes], { type: 'image/png' }));
          const contexto = new OffscreenCanvas(imagem.width, imagem.height).getContext('2d');
          if (!contexto) throw new Error('sem canvas para ler a captura');
          contexto.drawImage(imagem, 0, 0);
          return contexto.getImageData(0, 0, imagem.width, imagem.height).data;
        }),
      );
      let marcados = 0;
      let maior = 0;
      for (let i = 0; i < a.length; i += 4) {
        const mudanca = Math.max(...[0, 1, 2].map((c) => Math.abs(a[i + c] - b[i + c])));
        if (mudanca > 3) marcados += 1;
        maior = Math.max(maior, mudanca);
      }
      return { cobertura: marcados / (a.length / 4), maior };
    },
    [com.toString('base64'), sem.toString('base64')],
  );
}
