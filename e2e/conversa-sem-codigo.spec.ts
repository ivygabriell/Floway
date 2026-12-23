// R-06: sem JavaScript, ou se o código falhar, no lugar da conversa há um link direto para o WhatsApp. Ele é
// o conteúdo inicial do HTML (SPEC.md, "Conversa"). O link nunca é aberto aqui: só o endereço é conferido.
import { expect, type Page, test } from '@playwright/test';
import { exigirInteiroNaTela } from './visivel';

const cartao = (page: Page) => page.locator('#conversa .chat');
const linkDireto = (page: Page) => cartao(page).getByRole('link', { name: 'Abrir o WhatsApp' });

async function exigirLinkDireto(page: Page) {
  await expect(linkDireto(page)).toHaveAttribute('href', 'https://wa.me/5500000000000');
  await expect(linkDireto(page)).toHaveAttribute('target', '_blank');
  await expect(linkDireto(page)).toHaveAttribute('rel', 'noopener noreferrer');
  await expect(cartao(page).getByRole('heading')).toHaveText('Fale com a Floway pelo WhatsApp.');
  await linkDireto(page).scrollIntoViewIfNeeded();
  await exigirInteiroNaTela(linkDireto(page));
}

test.describe('com o JavaScript bloqueado', () => {
  test.use({ javaScriptEnabled: false });

  test('R-06: no lugar da conversa, o link direto para o WhatsApp', async ({ page }) => {
    await page.goto('/');

    await exigirLinkDireto(page);
  });

  test('R-06: não há campo nem pergunta que não funcionariam', async ({ page }) => {
    await page.goto('/');

    await expect(cartao(page).locator('textarea, button')).toHaveCount(0);
  });

  test('R-06: o rótulo e o título aparecem, e a frase das quatro perguntas não', async ({ page }) => {
    await page.goto('/');

    await expect(page.locator('#conversa .rotulo').first()).toHaveText('A sua vez');
    await expect(page.locator('#conversa h2')).toBeVisible();
    await expect(page.locator('#conversa .apoio')).toBeHidden();
  });
});

test('R-06: se o código não chegar, o link direto continua no lugar da conversa', async ({ page }) => {
  await page.route('**/assets/*.js', (rota) => rota.abort());
  await page.goto('/');

  await exigirLinkDireto(page);
});

// O código chega, mas quebra no meio da montagem: o botão de enviar é a última peça do campo.
test('R-06: se o código falhar no meio da montagem, o link direto continua inteiro', async ({ page }) => {
  await page.addInitScript(() => {
    const original = document.createElement.bind(document);
    document.createElement = ((tag: string) => {
      if (tag === 'textarea') throw new Error('falha de propósito');
      return original(tag);
    }) as typeof document.createElement;
  });
  const falhas: string[] = [];
  page.on('pageerror', (e) => falhas.push(e.message));
  await page.goto('/');

  await exigirLinkDireto(page);
  await expect(cartao(page).locator('textarea, button')).toHaveCount(0);
  expect(falhas).toEqual(['falha de propósito']);
});
