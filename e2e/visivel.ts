// O que a pessoa precisa ver está na tela de verdade: não basta existir nem ter caixa. Um texto com
// opacity: 0, visibility: hidden, um ancestral transparente ou uma parte cortada pela tela ou por um
// contêiner passaria por toBeVisible. Um ajudante só, para todas as seções.
// Fonte: https://playwright.dev/docs/api/class-locatorassertions#locator-assertions-to-be-in-viewport
import { expect, type Locator } from '@playwright/test';

/**
 * Exige que o elemento e tudo dentro dele estejam visíveis, com opacidade 1 contando os ancestrais, sem nada
 * recortado por dentro (uma caixa que corta o que transborda e tem conteúdo maior do que ela, ou um clip-path), e
 * que a caixa dele caiba inteira na tela, sem corte. Espera as transições assentarem.
 */
export async function exigirInteiroNaTela(alvo: Locator) {
  await expect
    .poll(
      () =>
        alvo.evaluate((el) => {
          let opacidade = 1;
          for (let e: Element | null = el; e; e = e.parentElement)
            opacidade *= Number(getComputedStyle(e).opacity);
          const escondidos = [el, ...el.querySelectorAll('*')]
            .filter((e) => getComputedStyle(e).display !== 'none')
            .filter(
              (e) => getComputedStyle(e).visibility !== 'visible' || getComputedStyle(e).opacity !== '1',
            )
            .map((e) => e.tagName.toLowerCase());
          // Uma caixa que não deixa transbordar (overflow diferente de visible) e tem conteúdo maior do que
          // ela corta texto que nenhuma das outras contas vê: a caixa inteira cabe na tela, e o texto, não.
          const recortados = [el, ...el.querySelectorAll('*')]
            .filter((e) => getComputedStyle(e).display !== 'none')
            .filter((e) => {
              const estilo = getComputedStyle(e);
              const cortaOQueTransborda = estilo.overflowX !== 'visible' || estilo.overflowY !== 'visible';
              const transborda = e.scrollWidth > e.clientWidth || e.scrollHeight > e.clientHeight;
              return (cortaOQueTransborda && transborda) || estilo.clipPath !== 'none';
            })
            .map((e) => e.tagName.toLowerCase());
          return { opacidade, escondidos, recortados };
        }),
      {
        message:
          'visível, com opacidade 1 contando os ancestrais e os filhos, e sem nada recortado por dentro',
      },
    )
    .toEqual({ opacidade: 1, escondidos: [], recortados: [] });
  await expect(alvo).toBeInViewport({ ratio: 1 });
}
