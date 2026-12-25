// R-10: quando a cena dos serviços (issue #14) dá lugar à grade, ou muda de altura com a tela, quem está lendo não sai
// do lugar. O Chromium ancora a rolagem sozinho; o Safari, só quando a página cresce. Sem a âncora, o Chromium
// mostra o pior caso, e com ela, que nada é compensado duas vezes.
import { expect, type Page, test } from '@playwright/test';
import { oQueAparece, pararEm, pararNoServico } from './cena';

const topoNaTela = (page: Page, seletor: string) =>
  page.locator(seletor).evaluate((el) => Math.round(el.getBoundingClientRect().top));

/** Para com a seção logo abaixo do cabeçalho, como um link faz, e devolve onde ela ficou. */
async function lerSecao(page: Page, seletor: string) {
  const topo = await page.locator(seletor).evaluate((el) => el.getBoundingClientRect().top + scrollY);
  await pararEm(page, topo - 72);
  return topoNaTela(page, seletor);
}

async function abrir(page: Page, ancora: string, width: number, height: number) {
  await page.setViewportSize({ width, height });
  await page.goto('/');
  await page.evaluate(async (ancora) => {
    document.documentElement.style.setProperty('overflow-anchor', ancora);
    await document.fonts.ready;
  }, ancora);
  await expect(page.locator('.servicos')).toHaveAttribute('data-cena', '');
}

/** Dá tempo de um segundo ajuste, que não pode existir, e confere que a seção ficou onde estava. */
async function exigirNoLugar(page: Page, seletor: string, antes: number) {
  await expect.poll(() => topoNaTela(page, seletor)).toBeGreaterThanOrEqual(antes - 1);
  await page.waitForTimeout(300);
  expect(Math.abs((await topoNaTela(page, seletor)) - antes)).toBeLessThanOrEqual(1);
}

for (const [ancora, nome] of [
  ['none', 'sem a âncora do navegador'],
  ['auto', 'com a âncora do navegador'],
] as const)
  test.describe(nome, () => {
    test('R-10: ligar e desligar o movimento reduzido não desloca quem lê depois da cena', async ({
      page,
    }) => {
      await abrir(page, ancora, 1440, 900);
      const antes = await lerSecao(page, '#como');

      await page.emulateMedia({ reducedMotion: 'reduce' });
      await expect(page.locator('.servicos')).not.toHaveAttribute('data-cena');
      await exigirNoLugar(page, '#como', antes);

      await page.emulateMedia({ reducedMotion: 'no-preference' });
      await expect(page.locator('.servicos')).toHaveAttribute('data-cena', '');
      await exigirNoLugar(page, '#como', antes);
    });

    test('R-10: uma janela que fica baixa, e volta, não desloca quem lê a conversa', async ({ page }) => {
      await abrir(page, ancora, 390, 844);
      const antes = await lerSecao(page, '#conversa');

      await page.setViewportSize({ width: 390, height: 500 });
      await expect(page.locator('.servicos')).not.toHaveAttribute('data-cena');
      await exigirNoLugar(page, '#conversa', antes);

      await page.setViewportSize({ width: 390, height: 844 });
      await expect(page.locator('.servicos')).toHaveAttribute('data-cena', '');
      await exigirNoLugar(page, '#conversa', antes);
    });

    test('R-10: uma janela mais baixa, em que a cena continua, não desloca quem lê depois dela', async ({
      page,
    }) => {
      await abrir(page, ancora, 390, 844);
      const antes = await lerSecao(page, '#clinicas');

      await page.setViewportSize({ width: 390, height: 700 });
      await exigirNoLugar(page, '#clinicas', antes);
      await expect(page.locator('.servicos')).toHaveAttribute('data-cena', '');
    });

    test('R-10: imprimir não desloca quem lê depois da cena', async ({ page }) => {
      await abrir(page, ancora, 1440, 900);
      const antes = await lerSecao(page, '#como');

      await page.emulateMedia({ media: 'print' });
      await expect(page.locator('.servicos')).not.toHaveAttribute('data-cena');
      await page.waitForTimeout(300);
      await page.emulateMedia({ media: 'screen' });
      await expect(page.locator('.servicos')).toHaveAttribute('data-cena', '');

      await exigirNoLugar(page, '#como', antes);
    });

    // Imprimir de verdade: a cena solta e prende de novo sem a tela desenhar a grade.
    for (const seletor of ['#clinicas', '#como', '#conversa'])
      test(`R-10: três impressões de verdade não deslocam quem lê ${seletor}`, async ({ page }) => {
        await abrir(page, ancora, 1440, 900);
        const antes = await lerSecao(page, seletor);

        for (let vez = 0; vez < 3; vez++) {
          await page.pdf();
          await expect(page.locator('.servicos')).toHaveAttribute('data-cena', '');
          await exigirNoLugar(page, seletor, antes);
        }
      });

    test('R-10: três impressões de verdade no quarto serviço continuam nele', async ({ page }) => {
      await abrir(page, ancora, 1440, 900);
      await pararNoServico(page, 3);
      const antes = await page.evaluate(() => scrollY);

      for (let vez = 0; vez < 3; vez++) {
        await page.pdf();
        await page.waitForTimeout(600);
        expect(await oQueAparece(page)).toEqual({ acesos: [3], paineis: [3], pelaMetade: 0 });
        expect(Math.abs((await page.evaluate(() => scrollY)) - antes)).toBeLessThanOrEqual(1);
      }
    });

    for (const servico of [1, 3, 5])
      test(`R-10: girar o tablet no serviço ${servico + 1}, e de volta, continua nele`, async ({ page }) => {
        const so = { acesos: [servico], paineis: [servico], pelaMetade: 0 };
        await abrir(page, ancora, 768, 1024);
        await pararNoServico(page, servico);

        await page.setViewportSize({ width: 1024, height: 768 });
        await page.waitForTimeout(600);
        expect(await oQueAparece(page)).toEqual(so);

        await page.setViewportSize({ width: 768, height: 1024 });
        await page.waitForTimeout(600);
        expect(await oQueAparece(page)).toEqual(so);
      });
  });
