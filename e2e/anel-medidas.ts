// A medida do anel da abertura em uma volta inteira, para anel.spec.ts e fonte-grande.spec.ts.
import type { Page } from '@playwright/test';

/**
 * Gira o anel de 10 em 10 graus e devolve, em px da página, o ponto mais alto e o mais baixo que um cartão alcança,
 * o fim do texto da abertura e o fim da abertura. Pede o movimento reduzido: com o anel solto, nada reescreve a pose
 * no meio da conta.
 */
export function voltaInteira(page: Page) {
  return page.evaluate(() => {
    const giros = [...document.querySelectorAll<HTMLElement>('.anel-giro')];
    const poses = giros.map((el) => el.style.transform);
    let topo = Number.POSITIVE_INFINITY;
    let fundo = Number.NEGATIVE_INFINITY;
    for (let angulo = 0; angulo < 360; angulo += 10) {
      for (const [i, el] of giros.entries())
        el.style.transform = poses[i].replace(/rotateY\([^)]*\)/, `rotateY(${angulo}deg)`);
      for (const fatia of document.querySelectorAll('.anel-fatia')) {
        const caixa = fatia.getBoundingClientRect();
        if (caixa.height === 0) continue;
        topo = Math.min(topo, caixa.top + scrollY);
        fundo = Math.max(fundo, caixa.bottom + scrollY);
      }
    }
    for (const [i, el] of giros.entries()) el.style.transform = poses[i];
    const fim = (seletor: string) =>
      (document.querySelector(seletor)?.getBoundingClientRect().bottom ?? Number.NaN) + scrollY;
    return { topo, fundo, fimDoTexto: fim('.abertura-texto'), fimDaAbertura: fim('.abertura') };
  });
}
