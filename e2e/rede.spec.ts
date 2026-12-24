// R-10: a rede de luz e os degradês (issue #12). A rede é enfeite, desenhada em WebGL2 atrás do conteúdo. Aqui se
// prova o que a pessoa vê: a mesma tela é fotografada com a rede e sem ela, e a diferença é a rede. As contas têm
// teste próprio em src/movimento/contas-da-rede.test.ts.
import { expect, test } from '@playwright/test';
import { esperarParar, marcaDaRede, rolarParado, topoDe } from './rede';

const COMPUTADOR = { width: 1440, height: 900 };

test('R-10: a rede aparece na abertura, no centro, onde o anel vai girar', async ({ page }) => {
  await page.goto('/');
  await esperarParar(page);
  const { width, height } = page.viewportSize() ?? COMPUTADOR;

  const { cobertura } = await marcaDaRede(page, {
    x: width / 2 - 60,
    y: height * 0.7,
    width: 120,
    height: 80,
  });

  expect(cobertura).toBeGreaterThan(0.5);
});

test('R-10: a rede atravessa a página: toda seção tem um pedaço dela', async ({ page }) => {
  test.setTimeout(90_000);
  await page.goto('/');
  const { width, height } = page.viewportSize() ?? COMPUTADOR;
  const vazias: string[] = [];

  for (const secao of [
    'abertura',
    'rotina',
    'servicos',
    'clinicas',
    'cases',
    'como',
    'perguntas',
    'conversa',
  ]) {
    await rolarParado(page, (await topoDe(page, `.${secao}`)) - 60);
    const { cobertura } = await marcaDaRede(page, { x: 0, y: 60, width, height: height - 60 });
    if (cobertura < 0.02) vazias.push(`${secao}: ${cobertura}`);
  }

  expect(vazias).toEqual([]);
});

test('R-10: a rede é enfeite: fora da leitura, sem clique e sem foco', async ({ page }) => {
  await page.goto('/');
  const rede = page.locator('.rede-de-luz');

  await expect(rede).toHaveAttribute('aria-hidden', 'true');
  await expect(rede).toHaveCSS('pointer-events', 'none');
  const { width, height } = page.viewportSize() ?? COMPUTADOR;
  const embaixo = await page.evaluate(
    ([x, y]) => document.elementsFromPoint(x, y).map((el) => el.className),
    [width / 2, height * 0.8],
  );
  expect(embaixo).not.toContain('rede-de-luz');
});

test('R-10: a rede fica atrás do conteúdo: não pinta em cima de um botão', async ({ page }) => {
  await page.goto('/');
  await esperarParar(page);
  const botao = await page.locator('.abertura-acoes .botao').first().boundingBox();
  if (!botao) throw new Error('o botão da abertura não está na tela');

  const dentro = { x: botao.x + 12, y: botao.y + 6, width: botao.width - 24, height: botao.height - 12 };

  // As letras podem mudar de serrilhado entre duas fotos. A rede por cima mudaria o botão quase todo.
  expect((await marcaDaRede(page, dentro)).cobertura).toBeLessThan(0.02);
});
