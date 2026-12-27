// Rolar como a página se anima: um ajudante só para os testes do movimento (R-10).
import type { Locator, Page } from '@playwright/test';

/** Rola até a posição e espera o desenho parar: ele segue a rolagem com um pequeno atraso. */
export async function rolarAte(page: Page, y: number) {
  await page.evaluate(async (y) => {
    const quadro = () => new Promise((pronto) => requestAnimationFrame(pronto));
    const desenho = () =>
      [...document.querySelectorAll<HTMLElement>('[data-chega], [data-chega] *')]
        .map((el) => el.style.cssText)
        .join();
    scrollTo({ top: y, behavior: 'instant' });
    await quadro();
    await quadro();
    for (let iguais = 0, antes = desenho(); iguais < 4; ) {
      await quadro();
      const agora = desenho();
      iguais = agora === antes ? iguais + 1 : 0;
      antes = agora;
    }
  }, y);
}

/** Rola até o topo do elemento, sem as transformações, ficar na fração dada da altura da tela. */
export async function rolarComTopoEm(page: Page, alvo: Locator, fracao: number) {
  const y = await alvo.evaluate((el, fracao) => {
    let topo = 0;
    for (let e: Element | null = el; e instanceof HTMLElement; e = e.offsetParent) topo += e.offsetTop;
    return topo - innerHeight * fracao;
  }, fracao);
  await rolarAte(page, y);
}
