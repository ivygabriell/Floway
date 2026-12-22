// R-13: nenhuma violação crítica ou séria do axe, com a página parada.
// Fonte: https://playwright.dev/docs/accessibility-testing
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

test('R-13: a página parada não tem violação crítica nem séria', async ({ page }) => {
  await page.goto('/');
  await page.waitForLoadState('load');

  const resultado = await new AxeBuilder({ page })
    // best-practice traz regras que o axe marca como sérias, como o tabindex positivo.
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'])
    .analyze();
  const graves = resultado.violations
    .filter((v) => v.impact === 'critical' || v.impact === 'serious')
    .map((v) => `${v.id} (${v.impact}): ${v.nodes.length} elemento(s)`);

  expect(graves).toEqual([]);
});
