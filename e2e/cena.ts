// O que os testes da cena dos seis serviços (R-03, R-10) têm em comum: chegar a um serviço pela rolagem e ler
// o que a tela mostra.
import type { Page } from '@playwright/test';

export const SERVICOS = ['IA', 'Automações', 'Sistemas Web', 'Apps mobile', 'SaaS', 'Sites'] as const;

/** Rola até a posição e espera a troca do painel terminar sozinha, com a rolagem parada. */
export async function pararEm(page: Page, y: number) {
  await page.evaluate(async (y) => {
    const quadro = () => new Promise((pronto) => requestAnimationFrame(pronto));
    const desenho = () =>
      [...document.querySelectorAll<HTMLElement>('.servicos h3, .painel')]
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

/** Onde a cena prende e onde solta, em px da página, medido pelo que está na tela. */
export function trechoPreso(page: Page) {
  return page.locator('.servicos').evaluate((secao: HTMLElement) => {
    const palco = secao.querySelector<HTMLElement>('.miolo');
    const prende = secao.getBoundingClientRect().top + scrollY;
    return { prende, solta: prende + secao.offsetHeight - (palco?.offsetHeight ?? 0) };
  });
}

/** Para no meio do trecho de um dos seis serviços, contado de 0 a 5. */
export async function pararNoServico(page: Page, indice: number) {
  const { prende, solta } = await trechoPreso(page);
  await pararEm(page, prende + ((solta - prende) * (indice + 0.5)) / 6);
}

/** Os nomes acesos e os painéis à mostra, pelo número do serviço, e quantos estão pela metade. */
export function oQueAparece(page: Page) {
  return page.evaluate(() => {
    const opacidades = (seletor: string) =>
      [...document.querySelectorAll(seletor)].map((el) => Number(getComputedStyle(el).opacity));
    const nomes = opacidades('.servicos h3');
    const paineis = opacidades('.painel');
    const onde = (valores: number[], valor: number) => valores.flatMap((v, i) => (v === valor ? [i] : []));
    return {
      acesos: onde(nomes, 1),
      paineis: onde(paineis, 1),
      pelaMetade:
        nomes.filter((v) => v !== 1 && v !== 0.62).length + paineis.filter((v) => v !== 1 && v !== 0).length,
    };
  });
}

/**
 * Os textos do serviço que alguma coisa cobre: no meio de cada linha de letras, o que está por cima não é o
 * próprio texto. Pega o painel de outro serviço, o cabeçalho e o que saiu da tela.
 */
export function textosCobertos(page: Page, indice: number) {
  return page
    .locator('.servicos-lista > li')
    .nth(indice)
    .evaluate((li) => {
      const cobertos: string[] = [];
      const caminho = document.createTreeWalker(li, NodeFilter.SHOW_TEXT);
      while (caminho.nextNode()) {
        const texto = caminho.currentNode as Text;
        if (texto.data.trim() === '') continue;
        const letras = document.createRange();
        letras.selectNodeContents(texto);
        for (const linha of letras.getClientRects()) {
          const emCima = document.elementFromPoint(linha.x + linha.width / 2, linha.y + linha.height / 2);
          if (emCima !== texto.parentElement) cobertos.push(texto.data.trim());
        }
      }
      return cobertos;
    });
}
