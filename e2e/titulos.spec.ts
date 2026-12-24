// R-13: os títulos da página seguem uma hierarquia só, de h1 a h4, sem pular nível
// (processo/telas/design-system.md, "Tipografia"). O leitor de tela navega por eles.
import { expect, test } from '@playwright/test';

test('R-13: os títulos da página, em ordem, nunca descem mais de um nível de uma vez', async ({ page }) => {
  await page.goto('/');

  const niveis = await page
    .locator('h1, h2, h3, h4, h5, h6')
    .evaluateAll((titulos) => titulos.map((t) => Number(t.tagName[1])));
  const saltos = niveis.filter((nivel, i) => i > 0 && nivel > niveis[i - 1] + 1);

  expect(niveis[0]).toBe(1);
  expect(saltos).toEqual([]);
});

test('R-13: a página tem um h1 só', async ({ page }) => {
  await page.goto('/');

  await expect(page.locator('h1')).toHaveCount(1);
});

test('R-13: a ordem das seções é abertura, rotina, serviços, clínicas, cases, como trabalhamos, perguntas e conversa', async ({
  page,
}) => {
  await page.goto('/');

  const ordem = await page.locator('main > section').evaluateAll((secoes) => secoes.map((s) => s.id));

  expect(ordem).toEqual([
    'inicio',
    'rotina',
    'servicos',
    'clinicas',
    'cases',
    'como',
    'perguntas',
    'conversa',
  ]);
});
