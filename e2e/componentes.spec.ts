// Botão, chip, cartão de vidro e foco do base.css, como em processo/telas/design-system.md (issue #6).
// A página ainda não tem esses componentes: cada teste abre a versão construída e monta uma amostra com a
// API do DOM, que a política de conteúdo aceita, num fundo do tema pedido.
// Fonte da emulação de mídia: https://playwright.dev/docs/api/class-page#page-emulate-media
import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test } from '@playwright/test';

type Tema = 'papel' | 'grafite' | 'azul';

/**
 * Abre a página e acrescenta, num fundo do tema, um botão de cada tipo, um grupo de chips e um cartão de vidro.
 * O cartão fica fora do fundo grafite: a página aprovada não tem seção grafite, e o vidro papel a 62% sobre
 * ele deixaria o rótulo azul em 4,1:1.
 */
async function abrirAmostra(page: Page, tema: Tema) {
  await page.goto('/');
  await page.evaluate((tema) => {
    const secao = document.createElement('section');
    secao.dataset.tema = tema;
    secao.setAttribute('aria-label', `Amostra no tema ${tema}`);

    const novo = <K extends keyof HTMLElementTagNameMap>(tag: K, classe: string, texto = '') => {
      const el = document.createElement(tag);
      el.className = classe;
      el.textContent = texto;
      return el;
    };
    const primario = novo('button', 'botao', 'Fale com a Floway');
    primario.dataset.amostra = 'primario';
    const secundario = novo('button', 'botao secundario', 'Ver os cases');
    secundario.dataset.amostra = 'secundario';
    const textual = novo('button', 'botao texto', 'Mudar resposta');
    textual.dataset.amostra = 'texto';
    const desativado = novo('button', 'botao', 'Fale com a Floway');
    desativado.dataset.amostra = 'desativado';
    desativado.disabled = true;
    const secundarioDesativado = novo('button', 'botao secundario', 'Ver os cases');
    secundarioDesativado.dataset.amostra = 'secundario-desativado';
    secundarioDesativado.disabled = true;

    const grupo = document.createElement('fieldset');
    grupo.append(novo('legend', '', 'O que a clínica quer resolver?'));
    for (const nome of ['Automações', 'Sistemas Web']) {
      const chip = novo('label', 'chip');
      chip.dataset.amostra = `chip ${nome}`;
      const caixa = document.createElement('input');
      caixa.type = 'checkbox';
      chip.append(caixa, nome);
      grupo.append(chip);
    }

    const cartao = novo('article', 'vidro');
    cartao.dataset.tema = 'papel';
    cartao.dataset.amostra = 'vidro';
    cartao.append(
      novo('p', 'rotulo', 'Exemplo'),
      novo('h2', '', 'Agenda cheia.'),
      novo('p', '', 'Texto de apoio.'),
    );

    secao.append(primario, secundario, textual, desativado, secundarioDesativado, grupo);
    if (tema !== 'grafite') secao.append(cartao);
    document.querySelector('main')?.append(secao);
  }, tema);
}

function amostra(page: Page, nome: string) {
  return page.locator(`[data-amostra="${nome}"]`);
}

function anelDoFocado(page: Page) {
  return page.evaluate(() => {
    const focado = document.activeElement as HTMLElement;
    const alvo = (focado.closest('.chip') as HTMLElement | null) ?? focado;
    const e = getComputedStyle(alvo);
    return `${e.outlineWidth} ${e.outlineStyle} ${e.outlineColor}, afastado ${e.outlineOffset}`;
  });
}

test('o foco pelo teclado mostra o anel azul no fundo claro', async ({ page }) => {
  await abrirAmostra(page, 'papel');

  await page.keyboard.press('Tab');

  await expect(amostra(page, 'primario')).toBeFocused();
  expect(await anelDoFocado(page)).toBe('2px solid rgb(0, 47, 167), afastado 2px');
});

test('o foco pelo teclado mostra o anel papel no fundo escuro', async ({ page }) => {
  await abrirAmostra(page, 'grafite');

  await page.keyboard.press('Tab');

  await expect(amostra(page, 'primario')).toBeFocused();
  expect(await anelDoFocado(page)).toBe('2px solid rgb(247, 247, 245), afastado 2px');
});

test('o foco pelo teclado mostra o anel papel no fundo azul', async ({ page }) => {
  await abrirAmostra(page, 'azul');

  await page.keyboard.press('Tab');

  await expect(amostra(page, 'primario')).toBeFocused();
  expect(await anelDoFocado(page)).toBe('2px solid rgb(247, 247, 245), afastado 2px');
});

test('o chip mostra o anel de foco em volta dele quando a caixa recebe o foco', async ({ page }) => {
  await abrirAmostra(page, 'papel');

  await page.keyboard.press('Tab'); // primário
  await page.keyboard.press('Tab'); // secundário
  await page.keyboard.press('Tab'); // texto
  await page.keyboard.press('Tab'); // pula os desativados e chega à primeira caixa

  await expect(amostra(page, 'chip Automações').locator('input')).toBeFocused();
  expect(await anelDoFocado(page)).toBe('2px solid rgb(0, 47, 167), afastado 2px');
});

test('o clique com o mouse não mostra o anel de foco', async ({ page }) => {
  await abrirAmostra(page, 'papel');

  await amostra(page, 'primario').click();

  await expect(amostra(page, 'primario')).toHaveCSS('outline-style', 'none');
});

test('o botão primário é uma pílula azul de 44 px, com texto papel de 15 px', async ({ page }) => {
  await abrirAmostra(page, 'papel');
  const botao = amostra(page, 'primario');

  await expect(botao).toHaveCSS('height', '44px');
  await expect(botao).toHaveCSS('border-radius', '1000px');
  await expect(botao).toHaveCSS('background-color', 'rgb(0, 47, 167)');
  await expect(botao).toHaveCSS('color', 'rgb(247, 247, 245)');
  await expect(botao).toHaveCSS('font', '600 15px / 22.5px "Funnel Sans", system-ui, sans-serif');
});

test('o botão primário no fundo azul fica papel, com texto azul', async ({ page }) => {
  await abrirAmostra(page, 'azul');
  const botao = amostra(page, 'primario');

  await expect(botao).toHaveCSS('background-color', 'rgb(247, 247, 245)');
  await expect(botao).toHaveCSS('color', 'rgb(0, 47, 167)');
});

test('o botão secundário tem contorno de 2 px na cor do texto e fundo transparente', async ({ page }) => {
  await abrirAmostra(page, 'papel');
  const botao = amostra(page, 'secundario');

  await expect(botao).toHaveCSS('height', '44px');
  await expect(botao).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  await expect(botao).toHaveCSS('box-shadow', 'rgb(18, 18, 18) 0px 0px 0px 2px inset');
});

test('o botão de texto tem 44 px de alvo e a cor do acento', async ({ page }) => {
  await abrirAmostra(page, 'papel');
  const botao = amostra(page, 'texto');

  await expect(botao).toHaveCSS('height', '44px');
  await expect(botao).toHaveCSS('color', 'rgb(0, 47, 167)');
});

test('o botão desativado fica em névoa, com texto cinza', async ({ page }) => {
  await abrirAmostra(page, 'papel');
  const botao = amostra(page, 'desativado');

  await expect(botao).toHaveCSS('background-color', 'rgb(220, 220, 216)');
  await expect(botao).toHaveCSS('color', 'rgb(120, 120, 120)');
});

test('o botão secundário desativado continua visível no fundo escuro, em cinza', async ({ page }) => {
  await abrirAmostra(page, 'grafite');
  const botao = amostra(page, 'secundario-desativado');

  await expect(botao).toHaveCSS('color', 'rgb(120, 120, 120)');
  await expect(botao).toHaveCSS('box-shadow', 'rgb(120, 120, 120) 0px 0px 0px 2px inset');
});

test('com movimento reduzido, o hover e o toque do botão trocam direto', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await abrirAmostra(page, 'papel');

  await expect(amostra(page, 'primario')).toHaveCSS('transition-duration', '0s');
});

test('o chip tem 44 px e borda de controle', async ({ page }) => {
  await abrirAmostra(page, 'papel');
  const chip = amostra(page, 'chip Automações');

  await expect(chip).toHaveCSS('height', '44px');
  await expect(chip).toHaveCSS('border-radius', '1000px');
  await expect(chip).toHaveCSS('box-shadow', 'rgb(120, 120, 120) 0px 0px 0px 1px inset');
});

test('o chip escolhido fica azul e ganha a marca de conferência', async ({ page }) => {
  await abrirAmostra(page, 'papel');
  const chip = amostra(page, 'chip Automações');

  await chip.click();

  await expect(chip.locator('input')).toBeChecked();
  await expect(chip).toHaveCSS('background-color', 'rgb(0, 47, 167)');
  await expect(chip).toHaveCSS('color', 'rgb(247, 247, 245)');
  expect(await chip.evaluate((c) => getComputedStyle(c, '::before').display)).not.toBe('none');
});

test('o chip não escolhido fica sem a marca de conferência', async ({ page }) => {
  await abrirAmostra(page, 'papel');
  const chip = amostra(page, 'chip Automações');

  expect(await chip.evaluate((c) => getComputedStyle(c, '::before').display)).toBe('none');
});

test('o cartão de vidro é papel a 62%, com desfoque de 16 px e raio de 20 px', async ({ page }) => {
  await abrirAmostra(page, 'papel');
  const cartao = amostra(page, 'vidro');

  await expect(cartao).toHaveCSS('background-color', 'rgba(247, 247, 245, 0.62)');
  await expect(cartao).toHaveCSS('backdrop-filter', 'blur(16px)');
  await expect(cartao).toHaveCSS('border-radius', '20px');
});

test('com menos transparência, o cartão de vidro vira papel sólido', async ({ page }) => {
  // O Playwright ainda não emula prefers-reduced-transparency: o Chromium emula pelo protocolo dele.
  const sessao = await page.context().newCDPSession(page);
  await sessao.send('Emulation.setEmulatedMedia', {
    features: [{ name: 'prefers-reduced-transparency', value: 'reduce' }],
  });
  await abrirAmostra(page, 'papel');
  const cartao = amostra(page, 'vidro');

  await expect(cartao).toHaveCSS('background-color', 'rgb(247, 247, 245)');
  await expect(cartao).toHaveCSS('backdrop-filter', 'none');
});

for (const tema of ['papel', 'grafite', 'azul'] as const) {
  test(`R-13: botão, chip e cartão no tema ${tema} não têm violação crítica nem séria`, async ({ page }) => {
    await abrirAmostra(page, tema);

    const resultado = await new AxeBuilder({ page })
      .include(`[data-tema="${tema}"]`)
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'])
      .analyze();
    const graves = resultado.violations
      .filter((v) => v.impact === 'critical' || v.impact === 'serious')
      .map((v) => `${v.id} (${v.impact}): ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`);

    expect(graves).toEqual([]);
  });
}
