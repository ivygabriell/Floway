// Botão, chip, cartão de vidro e foco do base.css, como em processo/telas/design-system.md (issue #6).
// A página ainda não tem esses componentes: cada teste abre a versão construída e monta uma amostra com a
// API do DOM, que a política de conteúdo aceita, num fundo do tema pedido. A amostra fica num <main> só dela,
// no lugar do conteúdo da página: o que as seções acrescentarem, como um link no cabeçalho, não entra na ordem
// do Tab que os testes de foco seguem.
// Fonte da emulação de mídia: https://playwright.dev/docs/api/class-page#page-emulate-media
import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test } from '@playwright/test';
import { corNoPonto } from './pixels';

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

    const link = novo('a', 'botao', 'Fale com a Floway');
    link.href = '#amostra';
    link.dataset.amostra = 'link';

    const ariaDesativado = novo('button', 'botao', 'Fale com a Floway');
    ariaDesativado.dataset.amostra = 'aria-desativado';
    ariaDesativado.setAttribute('aria-disabled', 'true');

    secao.append(
      primario,
      secundario,
      textual,
      desativado,
      secundarioDesativado,
      grupo,
      link,
      ariaDesativado,
    );
    if (tema !== 'grafite') secao.append(cartao);
    const principal = document.createElement('main');
    principal.append(secao);
    document.body.replaceChildren(principal);
  }, tema);
}

function amostra(page: Page, nome: string) {
  return page.locator(`[data-amostra="${nome}"]`);
}

/**
 * O contraste do texto de cada botão ativo da amostra, medido pelas cores calculadas: o fundo do botão sobre os
 * fundos de trás e, no hover, a camada da lâmina por cima. O axe não decide esse contraste, por causa da lâmina
 * no ::before, e o devolve como incompleto. Devolve os botões abaixo de 4,5:1. O desativado fica fora: o
 * critério 1.4.3 o isenta.
 */
function botoesAbaixoDe45(page: Page, estado: 'repouso' | 'hover') {
  return page.evaluate((estado) => {
    const canais = (cor: string) => {
      const n = (cor.match(/[\d.]+/g) ?? []).map(Number);
      const [r, g, b] = cor.startsWith('color(srgb') ? n.slice(0, 3).map((c) => c * 255) : n.slice(0, 3);
      return { r, g, b, a: n[3] ?? 1 };
    };
    type Canais = ReturnType<typeof canais>;
    const sobre = (cima: Canais, baixo: Canais): Canais => ({
      r: cima.r * cima.a + baixo.r * (1 - cima.a),
      g: cima.g * cima.a + baixo.g * (1 - cima.a),
      b: cima.b * cima.a + baixo.b * (1 - cima.a),
      a: 1,
    });
    const fundoDeTras = (el: Element | null): Canais => {
      if (!el) return { r: 255, g: 255, b: 255, a: 1 };
      const cor = canais(getComputedStyle(el).backgroundColor);
      return cor.a === 1 ? cor : sobre(cor, fundoDeTras(el.parentElement));
    };
    const luz = ({ r, g, b }: Canais) => {
      const l = (c: number) => (c / 255 <= 0.04045 ? c / 255 / 12.92 : ((c / 255 + 0.055) / 1.055) ** 2.4);
      return 0.2126 * l(r) + 0.7152 * l(g) + 0.0722 * l(b);
    };
    return [
      ...document.querySelectorAll<HTMLElement>('[data-tema] .botao:not(:disabled, [aria-disabled="true"])'),
    ]
      .filter((b) => estado === 'repouso' || b.matches(':hover'))
      .map((b) => {
        let fundo = fundoDeTras(b);
        const lamina = getComputedStyle(b, '::before');
        // A lâmina só conta quando cobre o botão inteiro: encolhida (scaleX(0)), ela existe mas não aparece.
        const estendida = lamina.transform === 'none' || lamina.transform === 'matrix(1, 0, 0, 1, 0, 0)';
        if (estado === 'hover' && lamina.content !== 'none' && estendida)
          fundo = sobre(canais(lamina.backgroundColor), fundo);
        const [claro, escuro] = [luz(fundo), luz(canais(getComputedStyle(b).color))].sort((x, y) => y - x);
        return { nome: b.dataset.amostra, razao: (claro + 0.05) / (escuro + 0.05) };
      })
      .filter((m) => m.razao < 4.5)
      .map((m) => `${m.nome} em ${estado}: ${m.razao.toFixed(2)}:1`);
  }, estado);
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

test('o botão secundário mostra o anel de foco pelo teclado', async ({ page }) => {
  await abrirAmostra(page, 'papel');

  await page.keyboard.press('Tab'); // primário
  await page.keyboard.press('Tab'); // secundário

  await expect(amostra(page, 'secundario')).toBeFocused();
  expect(await anelDoFocado(page)).toBe('2px solid rgb(0, 47, 167), afastado 2px');
});

test('o botão de texto mostra o anel de foco pelo teclado', async ({ page }) => {
  await abrirAmostra(page, 'papel');

  await page.keyboard.press('Tab'); // primário
  await page.keyboard.press('Tab'); // secundário
  await page.keyboard.press('Tab'); // texto

  await expect(amostra(page, 'texto')).toBeFocused();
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

// "Ver os cases" na abertura (R-01-abertura-inicio): sem destaque, papel a 80% e contorno de 1 px.
test('o botão secundário tem contorno de 1 px na borda de controle e fundo papel a 80%', async ({ page }) => {
  await abrirAmostra(page, 'papel');
  const botao = amostra(page, 'secundario');

  await expect(botao).toHaveCSS('height', '44px');
  await expect(botao).toHaveCSS('color', 'rgb(18, 18, 18)');
  await expect(botao).toHaveCSS('background-color', /^color\(srgb 0\.96\d* 0\.96\d* 0\.96\d* \/ 0\.8\)$/);
  await expect(botao).toHaveCSS('box-shadow', 'rgb(120, 120, 120) 0px 0px 0px 1px inset');
});

test('o botão secundário fica cheio de grafite no hover, com texto papel', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await abrirAmostra(page, 'papel');
  const botao = amostra(page, 'secundario');

  await botao.hover();

  await expect(botao).toHaveCSS('color', 'rgb(247, 247, 245)');
  expect(await botao.evaluate((b) => getComputedStyle(b, '::before').backgroundColor)).toBe(
    'rgb(18, 18, 18)',
  );
});

// A cor do ::before não basta: sem a regra que estende a lâmina no hover, ela continua grafite e encolhida,
// e o texto papel fica sobre o papel. A tela é que diz se a lâmina apareceu, nas duas pontas do botão.
test('o botão secundário fica grafite na tela, de ponta a ponta, no hover', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await abrirAmostra(page, 'papel');
  const botao = amostra(page, 'secundario');
  await botao.hover();
  const caixa = await botao.boundingBox();
  if (!caixa) throw new Error('o botão secundário não está na tela');

  const meio = caixa.y + caixa.height / 2;
  const pontas = [
    await corNoPonto(page, caixa.x + 8, meio),
    await corNoPonto(page, caixa.x + caixa.width - 9, meio),
  ];

  expect(pontas).toEqual(['rgb(18, 18, 18)', 'rgb(18, 18, 18)']);
});

test('o botão primário fica grafite na tela, de ponta a ponta, no hover', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await abrirAmostra(page, 'papel');
  const botao = amostra(page, 'primario');
  await botao.hover();
  const caixa = await botao.boundingBox();
  if (!caixa) throw new Error('o botão primário não está na tela');

  const meio = caixa.y + caixa.height / 2;
  const pontas = [
    await corNoPonto(page, caixa.x + 8, meio),
    await corNoPonto(page, caixa.x + caixa.width - 9, meio),
  ];

  expect(pontas).toEqual(['rgb(18, 18, 18)', 'rgb(18, 18, 18)']);
});

// "Mudar resposta" e "Copiar mensagem" (R-06-conversa-pergunta e R-08-conversa-resumo).
test('o botão de texto é azul, de 14 px, sempre sublinhado, com 28 px de alvo', async ({ page }) => {
  await abrirAmostra(page, 'papel');
  const botao = amostra(page, 'texto');

  await expect(botao).toHaveCSS('height', '28px');
  await expect(botao).toHaveCSS('font-size', '14px');
  await expect(botao).toHaveCSS('color', 'rgb(0, 47, 167)');
  await expect(botao).toHaveCSS('text-decoration-line', 'underline');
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
  await expect(botao).toHaveCSS('box-shadow', 'rgb(120, 120, 120) 0px 0px 0px 1px inset');
});

test('o botão com aria-disabled fica como o desativado', async ({ page }) => {
  await abrirAmostra(page, 'papel');
  const botao = amostra(page, 'aria-desativado');

  await expect(botao).toHaveCSS('background-color', 'rgb(220, 220, 216)');
  await expect(botao).toHaveCSS('color', 'rgb(120, 120, 120)');
  await expect(botao).toHaveCSS('cursor', 'not-allowed');
});

test('com movimento reduzido, a cor do botão troca direto', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await abrirAmostra(page, 'papel');

  await expect(amostra(page, 'primario')).toHaveCSS('transition-duration', '0s');
});

test('com movimento reduzido, a lâmina do hover entra direto', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await abrirAmostra(page, 'papel');
  const botao = amostra(page, 'primario');

  expect(await botao.evaluate((b) => getComputedStyle(b, '::before').transitionDuration)).toBe('0s');
});

test('o toque encolhe o botão a 97%', async ({ page }) => {
  await abrirAmostra(page, 'papel');
  const botao = amostra(page, 'primario');
  await botao.hover();

  await page.mouse.down();

  await expect(botao).toHaveCSS('transform', 'matrix(0.97, 0, 0, 0.97, 0, 0)');
  await page.mouse.up();
});

test('com movimento reduzido, o toque não encolhe o botão', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await abrirAmostra(page, 'papel');
  const botao = amostra(page, 'primario');
  await botao.hover();

  await page.mouse.down();
  // Uma leitura só, depois do tempo da transição: com o encolhimento ligado, ele já teria acontecido.
  await page.waitForTimeout(200);
  const transformacao = await botao.evaluate((b) => getComputedStyle(b).transform);
  await page.mouse.up();

  expect(transformacao).toBe('none');
});

// Os chips da conversa (R-06-conversa-pergunta): contorno de 1 px na cor do texto, 2 px no hover.
test('o chip tem 44 px e contorno de 1 px na cor do texto', async ({ page }) => {
  await abrirAmostra(page, 'papel');
  const chip = amostra(page, 'chip Automações');

  await expect(chip).toHaveCSS('height', '44px');
  await expect(chip).toHaveCSS('border-radius', '1000px');
  await expect(chip).toHaveCSS('box-shadow', 'rgb(18, 18, 18) 0px 0px 0px 1px inset');
});

test('o chip ganha contorno de 2 px no hover', async ({ page }) => {
  await abrirAmostra(page, 'papel');
  const chip = amostra(page, 'chip Automações');

  await chip.hover();

  await expect(chip).toHaveCSS('box-shadow', 'rgb(18, 18, 18) 0px 0px 0px 2px inset');
});

// Com cores forçadas, o navegador tira fundos e sombras: o contorno vira borda de verdade.
test('com cores forçadas, o botão em link mantém um contorno', async ({ page }) => {
  await page.emulateMedia({ forcedColors: 'active' });
  await abrirAmostra(page, 'papel');
  const botao = amostra(page, 'link');

  await expect(botao).toHaveCSS('border-top-style', 'solid');
  await expect(botao).toHaveCSS('border-top-width', '1px');
});

test('com cores forçadas, o chip mantém um contorno', async ({ page }) => {
  await page.emulateMedia({ forcedColors: 'active' });
  await abrirAmostra(page, 'papel');
  const chip = amostra(page, 'chip Automações');

  await expect(chip).toHaveCSS('border-top-style', 'solid');
  await expect(chip).toHaveCSS('border-top-width', '1px');
});

test('o chip escolhido fica azul e ganha a marca de conferência', async ({ page }) => {
  await abrirAmostra(page, 'papel');
  const chip = amostra(page, 'chip Automações');

  await chip.click();

  await expect(chip.locator('input')).toBeChecked();
  await expect(chip).toHaveCSS('background-color', 'rgb(0, 47, 167)');
  await expect(chip).toHaveCSS('color', 'rgb(247, 247, 245)');
  expect(
    await chip.evaluate((c) => {
      const marca = getComputedStyle(c, '::before');
      return `${marca.display} ${marca.width}×${marca.height}, traço ${marca.borderBottomWidth} ${marca.borderBottomColor}`;
    }),
  ).toBe('block 10px×5px, traço 2px rgb(247, 247, 245)');
});

test('o chip não escolhido fica sem a marca de conferência', async ({ page }) => {
  await abrirAmostra(page, 'papel');
  const chip = amostra(page, 'chip Automações');

  expect(await chip.evaluate((c) => getComputedStyle(c, '::before').display)).toBe('none');
});

test('a página aparece: o corpo não fica transparente nem escondido', async ({ page }) => {
  await abrirAmostra(page, 'papel');
  const corpo = page.locator('body');

  await expect(corpo).toHaveCSS('opacity', '1');
  await expect(corpo).toHaveCSS('visibility', 'visible');
});

test('o cartão de vidro é papel a 62%, com desfoque de 16 px e raio de 20 px', async ({ page }) => {
  await abrirAmostra(page, 'papel');
  const cartao = amostra(page, 'vidro');

  await expect(cartao).toHaveCSS('background-color', 'rgba(247, 247, 245, 0.62)');
  await expect(cartao).toHaveCSS('backdrop-filter', 'blur(16px)');
  await expect(cartao).toHaveCSS('border-radius', '20px');
});

// Os cartões da rotina (R-02-rotina-padrao): só o contorno de dentro e o de fora, sem sombra.
test('o cartão de vidro não tem sombra, só o contorno de fora', async ({ page }) => {
  await abrirAmostra(page, 'papel');
  const cartao = amostra(page, 'vidro');

  await expect(cartao).toHaveCSS('box-shadow', /^color\(srgb 0 0\.18\d* 0\.65\d* \/ 0\.1\) 0px 0px 0px 1px$/);
  await expect(cartao).toHaveCSS(
    'border-top',
    /^1px solid color\(srgb 0\.96\d* 0\.96\d* 0\.96\d* \/ 0\.95\)$/,
  );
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
    // Contraste que o axe não decide só passa se for medido à parte (CONSTRAINTS.md, "Acessibilidade"):
    // os botões são medidos no teste abaixo; qualquer outro elemento incompleto falha.
    const incompletos = resultado.incomplete
      .filter((v) => v.id === 'color-contrast')
      .flatMap((v) => v.nodes.map((n) => n.target.join(' ')));
    const semMedida = await page.evaluate(
      (alvos) => alvos.filter((a) => !document.querySelector(a)?.closest('.botao')),
      incompletos,
    );

    expect([...graves, ...semMedida.map((a) => `color-contrast incompleto, sem medida: ${a}`)]).toEqual([]);
  });

  test(`R-13: o texto dos botões passa de 4,5:1 em repouso e no hover, no tema ${tema}`, async ({ page }) => {
    // Sem transição, o hover já está no estado final quando é medido.
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await abrirAmostra(page, tema);
    const abaixo = await botoesAbaixoDe45(page, 'repouso');

    await amostra(page, 'primario').hover();
    abaixo.push(...(await botoesAbaixoDe45(page, 'hover')));
    await amostra(page, 'secundario').hover();
    abaixo.push(...(await botoesAbaixoDe45(page, 'hover')));
    await amostra(page, 'texto').hover();
    abaixo.push(...(await botoesAbaixoDe45(page, 'hover')));
    await amostra(page, 'link').hover();
    abaixo.push(...(await botoesAbaixoDe45(page, 'hover')));

    expect(abaixo).toEqual([]);
  });
}
