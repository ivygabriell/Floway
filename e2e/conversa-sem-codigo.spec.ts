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

// A frase sai depois de um tempo sem a conversa, e deixa o lugar dela: na carga normal, nada pisca nem se move.
test('R-06: se o código não chegar, a frase das quatro perguntas sai sem mover o cartão', async ({
  page,
}) => {
  await page.route('**/assets/*.js', (rota) => rota.abort());
  await page.goto('/');
  await expect(page.locator('#conversa .apoio')).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  const antes = await cartao(page).evaluate((c: HTMLElement) => c.offsetTop);

  await expect(page.locator('#conversa .apoio')).toBeHidden({ timeout: 10_000 });

  expect(await cartao(page).evaluate((c: HTMLElement) => c.offsetTop)).toBe(antes);
});

test('R-06: com a conversa no lugar, nada agenda a saída da frase das quatro perguntas', async ({ page }) => {
  await page.goto('/');
  await expect(cartao(page)).toHaveAttribute('data-ligada', '');

  await expect(page.locator('#conversa .apoio')).toBeVisible();
  await expect(page.locator('#conversa .apoio')).toHaveCSS('animation-name', 'none');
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

// R-09: a conversa é montada por último. Se ela falhar, o cabeçalho já está ligado.
test('R-06: se a conversa falhar, o cabeçalho e os chamados continuam funcionando', async ({ page }) => {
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
  await expect(page.locator('.cabecalho')).toHaveAttribute('data-rolado', 'nao');
  await expect(page.locator('.cabecalho')).toHaveAttribute('data-chamado', 'escondido');

  await page.locator('.abertura a[href="#conversa"]').click();

  await expect(page.locator('#t-conversa')).toBeFocused();
  await expect(page.locator('.cabecalho')).toHaveAttribute('data-rolado', 'sim');
  expect(falhas).toEqual(['falha de propósito']);
});

// A conta da altura do campo só existe com a conversa já na página: uma falha nela tiraria o link.
test('R-06: a montagem não depende de medir a página, que poderia falhar depois da troca', async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(Element.prototype, 'scrollHeight', {
      get() {
        throw new Error('medida recusada');
      },
    });
  });
  const falhas: string[] = [];
  page.on('pageerror', (e) => falhas.push(e.message));

  await page.goto('/');

  await expect(cartao(page).getByRole('heading')).toHaveText('O que mais toma tempo da recepção hoje?');
  await expect(cartao(page)).toHaveAttribute('data-ligada', '');
  expect(falhas).toEqual([]);
});

test('R-06: se a pessoa já estava com o foco no link, ele vai para a pergunta que entra no lugar', async ({
  page,
}) => {
  let soltar = () => {};
  const solto = new Promise<void>((s) => {
    soltar = s;
  });
  await page.route('**/assets/*.js', async (rota) => {
    await solto;
    await rota.continue();
  });
  await page.goto('/', { waitUntil: 'commit' });
  await linkDireto(page).focus();
  await expect(linkDireto(page)).toBeFocused();

  soltar();

  await expect(cartao(page).getByRole('heading')).toHaveText('O que mais toma tempo da recepção hoje?');
  await expect(cartao(page).getByRole('heading')).toBeFocused();
});
