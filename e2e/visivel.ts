// O que a pessoa precisa ver está na tela de verdade: não basta existir nem ter caixa. Um texto com
// opacity: 0, visibility: hidden, um ancestral transparente ou uma parte cortada pela tela ou por um
// contêiner passaria por toBeVisible. Um ajudante só, para todas as seções.
// Fonte: https://playwright.dev/docs/api/class-locatorassertions#locator-assertions-to-be-in-viewport
import { expect, type Locator } from '@playwright/test';

/**
 * Exige que o elemento e tudo dentro dele estejam visíveis, com opacidade 1 contando os ancestrais, e que a
 * caixa dele caiba inteira na tela, sem corte. Espera as transições assentarem.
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
          return { opacidade, escondidos };
        }),
      { message: 'visível, com opacidade 1 contando os ancestrais e os filhos' },
    )
    .toEqual({ opacidade: 1, escondidos: [] });
  await expect(alvo).toBeInViewport({ ratio: 1 });
}
