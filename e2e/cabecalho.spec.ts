// R-09: o cabeçalho fixo, no topo e rolado, e os destinos dos chamados (issue #7). Como em
// processo/telas/design-system.md ("Cabeçalho" e "A página inicial") e R-09-cabecalho-rolado-desktop.
// O chamado do cabeçalho some na abertura, que já tem um, e dentro da conversa. Sem JavaScript, tudo aparece.
// As seções de hoje são curtas: os testes que precisam de rolagem acrescentam um espaço, como as seções que
// ainda vão chegar.
import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test } from '@playwright/test';
import { exigirInteiroNaTela } from './visivel';

const cabecalho = (page: Page) => page.getByRole('banner');
// Pelo destino, e não pelo nome: escondido, o chamado sai da árvore de acessibilidade e o nome some junto.
const chamadoDoCabecalho = (page: Page) => cabecalho(page).locator('a[href="#conversa"]');

/** Põe um espaço alto antes de um elemento, como fariam as seções que ainda não existem. */
async function espacoAntes(page: Page, seletor: string, altura: number) {
  await page.locator(seletor).evaluate((el, altura) => {
    const espaco = document.createElement('div');
    espaco.style.height = `${altura}px`;
    el.before(espaco);
  }, altura);
}

/** Rola até o meio da página, entre a abertura e a conversa, onde o chamado do cabeçalho aparece. */
async function rolarAteOMeio(page: Page) {
  await espacoAntes(page, '#conversa', 2000);
  await page.evaluate(() => window.scrollTo({ top: 1400, behavior: 'instant' }));
}

/** Espera os observadores da página atenderem a rolagem: dois quadros. */
async function esperarQuadros(page: Page) {
  await page.evaluate(
    () => new Promise((pronto) => requestAnimationFrame(() => requestAnimationFrame(pronto))),
  );
}

test('R-09: o cabeçalho tem o logo, que leva ao topo, e o chamado, que leva à conversa', async ({ page }) => {
  await page.goto('/');

  await expect(cabecalho(page).getByRole('link', { name: 'Floway, início' })).toHaveAttribute(
    'href',
    '#inicio',
  );
  await expect(chamadoDoCabecalho(page)).toHaveText('Fale com a Floway');
});

test('R-09: o cabeçalho fica preso no topo da tela', async ({ page }) => {
  await page.goto('/');

  await expect(cabecalho(page)).toHaveCSS('position', 'fixed');
  await expect(cabecalho(page)).toHaveCSS('top', '0px');
});

test('R-09: no topo, o cabeçalho tem 72 px e é transparente', async ({ page }) => {
  await page.goto('/');
  await esperarQuadros(page);

  await expect(cabecalho(page)).toHaveCSS('height', '72px');
  expect(await cabecalho(page).evaluate((c) => getComputedStyle(c, '::before').opacity)).toBe('0');
});

test('R-09: rolado, o cabeçalho tem 60 px e vira vidro de papel a 68%, com 20 px de desfoque', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');

  await rolarAteOMeio(page);
  await esperarQuadros(page);

  await expect(cabecalho(page)).toHaveCSS('height', '60px');
  expect(
    await cabecalho(page).evaluate((c) => {
      const vidro = getComputedStyle(c, '::before');
      return `${vidro.opacity} ${vidro.backgroundColor} ${vidro.backdropFilter}`;
    }),
  ).toBe('1 rgba(247, 247, 245, 0.68) blur(20px)');
});

test('R-09: rolado só um pouco, 30 px, o cabeçalho já vira vidro', async ({ page }) => {
  await page.goto('/');

  await espacoAntes(page, '#conversa', 2000);
  await page.evaluate(() => window.scrollTo({ top: 30, behavior: 'instant' }));
  await esperarQuadros(page);

  await expect(cabecalho(page)).toHaveAttribute('data-rolado', 'sim');
});

test('R-09: o chamado do cabeçalho some na abertura, que já tem o dela', async ({ page }) => {
  await page.goto('/');
  await esperarQuadros(page);

  await expect(chamadoDoCabecalho(page)).toBeHidden();
});

test('R-09: fora da abertura e da conversa, o chamado do cabeçalho aparece', async ({ page }) => {
  await page.goto('/');

  await rolarAteOMeio(page);

  await exigirInteiroNaTela(chamadoDoCabecalho(page));
});

test('R-09: logo depois que os chamados da abertura saem da tela, o do cabeçalho aparece', async ({
  page,
}) => {
  await page.goto('/');
  await espacoAntes(page, '#conversa', 2000);

  await page
    .locator('.abertura-acoes')
    .evaluate((acoes) =>
      window.scrollTo({ top: acoes.getBoundingClientRect().bottom + scrollY - 60 + 10, behavior: 'instant' }),
    );

  await exigirInteiroNaTela(chamadoDoCabecalho(page));
});

test('R-09: com os cases no topo da tela, o chamado do cabeçalho aparece', async ({ page }) => {
  await page.goto('/');
  await espacoAntes(page, '#conversa', 2000);

  await page
    .locator('#cases')
    .evaluate((cases: HTMLElement) => window.scrollTo({ top: cases.offsetTop, behavior: 'instant' }));

  await exigirInteiroNaTela(chamadoDoCabecalho(page));
});

test('R-09: dentro da conversa, o chamado do cabeçalho some', async ({ page }) => {
  await page.goto('/');
  await rolarAteOMeio(page);
  await expect(chamadoDoCabecalho(page)).toBeVisible();

  await page
    .locator('#conversa')
    .evaluate((el: HTMLElement) => window.scrollTo({ top: el.offsetTop, behavior: 'instant' }));

  await expect(chamadoDoCabecalho(page)).toBeHidden();
});

// A conversa completa vai ser mais alta que a tela: depois que o título passa para cima, a pessoa continua
// nela enquanto ela ocupa a metade de cima da tela.
test('R-09: com o título da conversa já acima da tela, o chamado continua escondido', async ({ page }) => {
  await page.goto('/');
  await page.locator('#conversa h2').evaluate((titulo) => {
    const resto = document.createElement('div');
    resto.style.height = '2000px';
    titulo.after(resto);
  });
  await rolarAteOMeio(page);
  await expect(chamadoDoCabecalho(page)).toBeVisible();

  await page
    .locator('#conversa h2')
    .evaluate((titulo: HTMLElement) =>
      window.scrollTo({ top: titulo.getBoundingClientRect().bottom + scrollY + 200, behavior: 'instant' }),
    );

  await expect(page.locator('#conversa h2')).not.toBeInViewport();
  await expect(chamadoDoCabecalho(page)).toBeHidden();
});

test('R-09: o chamado do cabeçalho rolado é sólido, azul, com texto papel', async ({ page }) => {
  await page.goto('/');

  await rolarAteOMeio(page);

  await expect(chamadoDoCabecalho(page)).toHaveCSS('background-color', 'rgb(0, 47, 167)');
  await expect(chamadoDoCabecalho(page)).toHaveCSS('color', 'rgb(247, 247, 245)');
});

// A medida da captura aprovada, R-01-abertura-inicio-celular: a página inicial vale sobre a base.
test('R-09: no celular, o logo é só o símbolo, com 24 px de altura', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  const logo = cabecalho(page).locator('img');

  await expect(logo).toHaveJSProperty('complete', true);
  expect(await logo.evaluate((img: HTMLImageElement) => new URL(img.currentSrc).pathname)).toBe(
    '/marca/floway-simbolo-fundo-claro.svg',
  );
  await expect(logo).toHaveCSS('height', '24px');
  await exigirInteiroNaTela(logo);
});

test('R-09: no computador, o logo é a assinatura, com 24 px de altura', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  const logo = cabecalho(page).locator('img');

  await expect(logo).toHaveJSProperty('complete', true);
  expect(await logo.evaluate((img: HTMLImageElement) => new URL(img.currentSrc).pathname)).toBe(
    '/marca/floway-assinatura-horizontal-fundo-claro.svg',
  );
  await expect(logo).toHaveCSS('height', '24px');
  await exigirInteiroNaTela(logo);
});

test('R-09: os arquivos do logo chegam do próprio site', async ({ request }) => {
  const assinatura = await request.get('/marca/floway-assinatura-horizontal-fundo-claro.svg');
  const simbolo = await request.get('/marca/floway-simbolo-fundo-claro.svg');

  expect([assinatura.status(), simbolo.status()]).toEqual([200, 200]);
});

test('R-09: abaixo de 360 px, o chamado do cabeçalho perde a seta', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto('/');

  await rolarAteOMeio(page);

  await expect(chamadoDoCabecalho(page)).toBeVisible();
  await expect(chamadoDoCabecalho(page).locator('svg')).toBeHidden();
});

test('R-09: os destinos dos links têm os títulos aprovados', async ({ page }) => {
  await page.goto('/');

  await expect(page.locator('#cases h2')).toHaveText('Três ideias para ver de perto.');
  await expect(page.locator('#conversa h2')).toHaveText('Conte o que a sua clínica precisa.');
});

// O título começa fora da tela: com o foco nele, ele também precisa chegar à vista.
test('R-09: o chamado da abertura leva o foco do teclado ao título da conversa, à vista', async ({
  page,
}) => {
  await page.goto('/');
  await espacoAntes(page, '#conversa', 1000);

  await page.locator('.abertura').getByRole('link', { name: 'Fale com a Floway' }).click();

  await expect(page.locator('#conversa h2')).toBeFocused();
  await expect(page).toHaveURL(/#conversa$/);
  await exigirInteiroNaTela(page.locator('#conversa h2'));
});

test('R-09: o chamado do cabeçalho leva o foco do teclado ao título da conversa, à vista', async ({
  page,
}) => {
  await page.goto('/');
  await rolarAteOMeio(page);

  await chamadoDoCabecalho(page).click();

  await expect(page.locator('#conversa h2')).toBeFocused();
  await exigirInteiroNaTela(page.locator('#conversa h2'));
});

test('R-09: pelo teclado, o Enter no chamado leva o foco ao título da conversa, à vista', async ({
  page,
}) => {
  await page.goto('/');
  await espacoAntes(page, '#conversa', 1000);
  await page.locator('.abertura').getByRole('link', { name: 'Fale com a Floway' }).focus();

  await page.keyboard.press('Enter');

  await expect(page.locator('#conversa h2')).toBeFocused();
  await exigirInteiroNaTela(page.locator('#conversa h2'));
});

test('R-09: ao chegar à conversa, o título dela não fica atrás do cabeçalho', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await espacoAntes(page, '#conversa', 2000);
  await page.locator('main').evaluate((m) => {
    const fim = document.createElement('div');
    fim.style.height = '2000px';
    m.after(fim);
  });

  await page.locator('.abertura').getByRole('link', { name: 'Fale com a Floway' }).click();
  await esperarQuadros(page);

  // O alvo do link é a seção: o topo dela fica logo abaixo do cabeçalho, e o título, perto do topo da tela.
  const [alvo, titulo, fimDoCabecalho] = await page.evaluate(() => [
    document.querySelector('#conversa')?.getBoundingClientRect().top ?? -1,
    document.querySelector('#conversa h2')?.getBoundingClientRect().top ?? -1,
    document.querySelector('header')?.getBoundingClientRect().bottom ?? Number.POSITIVE_INFINITY,
  ]);
  expect(alvo).toBeGreaterThanOrEqual(fimDoCabecalho);
  expect(titulo).toBeGreaterThanOrEqual(fimDoCabecalho);
  expect(titulo).toBeLessThan(300);
});

test('R-09: ao chegar aos cases, o título deles não fica atrás do cabeçalho', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await espacoAntes(page, '#cases', 2000);
  await page.locator('main').evaluate((m) => {
    const fim = document.createElement('div');
    fim.style.height = '2000px';
    m.after(fim);
  });

  await page.locator('.abertura').getByRole('link', { name: 'Ver os cases' }).click();
  await esperarQuadros(page);

  // O alvo do link é a seção: o topo dela fica logo abaixo do cabeçalho, e o título, perto do topo da tela.
  const [alvo, titulo, fimDoCabecalho] = await page.evaluate(() => [
    document.querySelector('#cases')?.getBoundingClientRect().top ?? -1,
    document.querySelector('#cases h2')?.getBoundingClientRect().top ?? -1,
    document.querySelector('header')?.getBoundingClientRect().bottom ?? Number.POSITIVE_INFINITY,
  ]);
  expect(alvo).toBeGreaterThanOrEqual(fimDoCabecalho);
  expect(titulo).toBeGreaterThanOrEqual(fimDoCabecalho);
  expect(titulo).toBeLessThan(300);
});

test('R-09: a rolagem até o destino é suave', async ({ page }) => {
  await page.goto('/');

  await expect(page.locator('html')).toHaveCSS('scroll-behavior', 'smooth');
});

test('R-13: com movimento reduzido, o link salta direto, sem rolagem suave', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');

  await expect(page.locator('html')).toHaveCSS('scroll-behavior', 'auto');
});

test('R-13: o primeiro Tab mostra "Pular para o conteúdo" na tela', async ({ page }) => {
  await page.goto('/');

  await page.keyboard.press('Tab');

  const pular = page.getByRole('link', { name: 'Pular para o conteúdo' });
  await expect(pular).toBeFocused();
  await expect(pular).toBeInViewport({ ratio: 1 });
});

test('R-13: sem o foco, "Pular para o conteúdo" fica fora da tela', async ({ page }) => {
  await page.goto('/');

  await expect(page.getByRole('link', { name: 'Pular para o conteúdo' })).not.toBeInViewport();
});

test('R-13: "Pular para o conteúdo" leva o próximo Tab ao primeiro chamado da abertura', async ({ page }) => {
  await page.goto('/');
  await page.keyboard.press('Tab');

  await page.keyboard.press('Enter');
  await page.keyboard.press('Tab');

  await expect(page.locator('.abertura').getByRole('link', { name: 'Fale com a Floway' })).toBeFocused();
});

test('R-13: no topo, o Tab passa pelo logo e vai à abertura, sem cair no chamado escondido', async ({
  page,
}) => {
  await page.goto('/');
  await esperarQuadros(page);

  await page.keyboard.press('Tab'); // Pular para o conteúdo
  await page.keyboard.press('Tab'); // logo
  await expect(cabecalho(page).getByRole('link', { name: 'Floway, início' })).toBeFocused();
  await page.keyboard.press('Tab');

  await expect(page.locator('.abertura').getByRole('link', { name: 'Fale com a Floway' })).toBeFocused();
});

test('R-13: na conversa, o Shift+Tab a partir do título não cai no chamado escondido', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await page.locator('.abertura').getByRole('link', { name: 'Fale com a Floway' }).click();
  await expect(page.locator('#conversa h2')).toBeFocused();
  await expect(chamadoDoCabecalho(page)).toBeHidden();

  await page.keyboard.press('Shift+Tab');

  await expect(chamadoDoCabecalho(page)).not.toBeFocused();
  // O último controle antes da conversa é a última pergunta (R-17).
  await expect(page.locator('#perguntas summary').last()).toBeFocused();
});

test('R-13: o chamado do cabeçalho com o foco não some debaixo dele', async ({ page }) => {
  // Sem transição: a conferência é do estado final, e não dos 300 ms em que ele ainda some aos poucos.
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await rolarAteOMeio(page);
  await expect(chamadoDoCabecalho(page)).toBeVisible();
  await chamadoDoCabecalho(page).focus();

  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
  await expect(cabecalho(page)).toHaveAttribute('data-chamado', 'escondido');

  await expect(chamadoDoCabecalho(page)).toBeFocused();
  await expect(chamadoDoCabecalho(page)).toBeVisible();
});

test('R-13: com movimento reduzido, o cabeçalho troca de estado sem transição', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');

  await rolarAteOMeio(page);

  await expect(cabecalho(page)).toHaveCSS('transition-duration', '0s');
  await expect(chamadoDoCabecalho(page)).toHaveCSS('transition-duration', '0s');
});

test('R-13: o cabeçalho rolado, sobre o conteúdo, não tem violação crítica nem séria', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await rolarAteOMeio(page);
  await esperarQuadros(page);

  const resultado = await new AxeBuilder({ page })
    .include('header')
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'])
    .analyze();
  const graves = resultado.violations
    .filter((v) => v.impact === 'critical' || v.impact === 'serious')
    .map((v) => `${v.id} (${v.impact}): ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`);

  expect(graves).toEqual([]);
});

// Revisão do PR #30: com o quadro lento, o marco do topo sai e volta antes de o observador avisar, e o aviso
// chega com duas entradas, a mais velha primeiro. Esse atraso não se força de modo estável no navegador: o
// teste guarda o aviso de cada observador da página e o chama com as duas entradas, na ordem do navegador.
async function guardarObservadores(page: Page) {
  await page.addInitScript(() => {
    const Original = window.IntersectionObserver;
    const guardados: { aviso: IntersectionObserverCallback; alvos: Element[] }[] = [];
    (window as unknown as { observadores: typeof guardados }).observadores = guardados;
    window.IntersectionObserver = class extends Original {
      constructor(aviso: IntersectionObserverCallback, opcoes?: IntersectionObserverInit) {
        super(aviso, opcoes);
        guardados.push({ aviso, alvos: [] });
      }
      observe(alvo: Element) {
        (window as unknown as { observadores: typeof guardados }).observadores.at(-1)?.alvos.push(alvo);
        super.observe(alvo);
      }
    };
  });
}

/** Chama o aviso do observador que olha o alvo, com uma entrada por estado, da mais velha à mais nova. */
async function avisarEmSequencia(page: Page, seletor: string, estados: boolean[]) {
  await page.evaluate(
    ({ seletor, estados }) => {
      const alvo = document.querySelector(seletor);
      const guardados = (
        window as unknown as { observadores: { aviso: IntersectionObserverCallback; alvos: Element[] }[] }
      ).observadores;
      const dono = guardados.find((o) => alvo && o.alvos.includes(alvo));
      if (!alvo || !dono) throw new Error(`nenhum observador olha ${seletor}`);
      const entradas = estados.map((visto) => ({ target: alvo, isIntersecting: visto }));
      dono.aviso(entradas as unknown as IntersectionObserverEntry[], {} as IntersectionObserver);
    },
    { seletor, estados },
  );
}

test('R-09: o marco sai e volta antes do aviso, e o cabeçalho fica no topo, pela entrada mais nova', async ({
  page,
}) => {
  await guardarObservadores(page);
  await page.goto('/');
  await esperarQuadros(page);

  await avisarEmSequencia(page, '.abertura-marco', [false, true]);

  await expect(cabecalho(page)).toHaveAttribute('data-rolado', 'nao');
});

test('R-09: o marco volta e sai antes do aviso, e o cabeçalho fica rolado, pela entrada mais nova', async ({
  page,
}) => {
  await guardarObservadores(page);
  await page.goto('/');
  await esperarQuadros(page);

  await avisarEmSequencia(page, '.abertura-marco', [true, false]);

  await expect(cabecalho(page)).toHaveAttribute('data-rolado', 'sim');
});

test('R-09: os chamados da abertura saem e voltam antes do aviso, e o do cabeçalho fica escondido', async ({
  page,
}) => {
  await guardarObservadores(page);
  await page.goto('/');
  await esperarQuadros(page);

  await avisarEmSequencia(page, '.abertura-acoes', [false, true]);

  await expect(cabecalho(page)).toHaveAttribute('data-chamado', 'escondido');
});

// Revisão do PR #30: antes de o JavaScript chegar, a abertura já abre como fica depois dele, sem o vidro e
// sem o segundo chamado. O estado inicial vem do CSS, por @media (scripting: enabled).
test('R-09: com o script atrasado, a abertura já abre sem o vidro e sem o chamado do cabeçalho', async ({
  page,
}) => {
  // O script fica preso até a leitura acabar, por mais lento que esteja o processador.
  let soltarScript = () => {};
  const scriptSolto = new Promise<void>((solta) => {
    soltarScript = solta;
  });
  await page.route('**/assets/*.js', async (rota) => {
    await scriptSolto;
    await rota.continue();
  });

  await page.goto('/', { waitUntil: 'commit' });
  // O estilo já chegou: o corpo tem o fundo de papel. O script ainda não.
  await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(247, 247, 245)');

  // Uma leitura só, no mesmo instante: uma asserção que espera acabaria esperando o script chegar.
  const antesDoScript = await page.evaluate(() => {
    const cabecalho = document.querySelector('header');
    const chamado = cabecalho?.querySelector('a[href="#conversa"]');
    return {
      script: document.documentElement.dataset.js ?? 'ainda não rodou',
      chamado: chamado ? getComputedStyle(chamado).visibility : 'sem chamado',
      vidro: cabecalho ? getComputedStyle(cabecalho, '::before').opacity : 'sem cabeçalho',
    };
  });

  soltarScript();

  expect(antesDoScript).toEqual({ script: 'ainda não rodou', chamado: 'hidden', vidro: '0' });
  // Solto, o script chega e liga a página: a rota não fica pendurada no fim do teste.
  await expect(page.locator('html')).toHaveAttribute('data-js', 'ligado');
});

// Se o script falhar ao carregar, o cabeçalho fica como no topo: transparente, com o logo e sem o chamado.
// A abertura continua legível, e os chamados dela funcionam, porque são links.
test('R-01: se o script falhar ao carregar, os chamados da abertura levam aos destinos', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.route('**/assets/*.js', (rota) => rota.abort());
  await page.goto('/');
  await exigirInteiroNaTela(page.locator('h1'));
  await exigirInteiroNaTela(cabecalho(page).getByRole('link', { name: 'Floway, início' }));

  await page.locator('.abertura').getByRole('link', { name: 'Fale com a Floway' }).click();

  await expect(page).toHaveURL(/#conversa$/);
  await exigirInteiroNaTela(page.locator('#conversa h2'));
});

test('R-01: se o script falhar ao carregar, "Ver os cases" leva aos cases', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.route('**/assets/*.js', (rota) => rota.abort());
  await page.goto('/');

  await page.locator('.abertura').getByRole('link', { name: 'Ver os cases' }).click();

  await expect(page).toHaveURL(/#cases$/);
  await exigirInteiroNaTela(page.locator('#cases h2'));
});

// Revisão do PR #30: Cmd, Ctrl ou Shift + clique abre o destino em outra aba ou janela. Esta aba fica como
// está, sem o foco mudar de lugar.
test('R-09: Cmd ou Ctrl + clique num chamado abre outra aba e não move o foco desta', async ({
  page,
  context,
}) => {
  await page.goto('/');
  const chamado = page.locator('.abertura').getByRole('link', { name: 'Fale com a Floway' });

  const outraAba = context.waitForEvent('page');
  await chamado.click({ modifiers: ['ControlOrMeta'] });
  await outraAba;
  await page.waitForTimeout(300);

  await expect(page.locator('#conversa h2')).not.toBeFocused();
  await expect(page).not.toHaveURL(/#conversa$/);
});

test('R-09: Shift + clique num chamado abre outra janela e não move o foco desta', async ({
  page,
  context,
}) => {
  await page.goto('/');
  const chamado = page.locator('.abertura').getByRole('link', { name: 'Fale com a Floway' });

  const outraJanela = context.waitForEvent('page');
  await chamado.click({ modifiers: ['Shift'] });
  await outraJanela;
  await page.waitForTimeout(300);

  await expect(page.locator('#conversa h2')).not.toBeFocused();
  await expect(page).not.toHaveURL(/#conversa$/);
});

test.describe('com o JavaScript bloqueado', () => {
  test.use({ javaScriptEnabled: false });

  test('R-09: o cabeçalho, com o logo e o chamado, aparece inteiro', async ({ page }) => {
    await page.goto('/');

    await exigirInteiroNaTela(cabecalho(page).getByRole('link', { name: 'Floway, início' }));
    await exigirInteiroNaTela(chamadoDoCabecalho(page));
  });

  test('R-09: o cabeçalho fica de vidro, para o texto que passa por baixo não confundir', async ({
    page,
  }) => {
    await page.goto('/');

    expect(await cabecalho(page).evaluate((c) => getComputedStyle(c, '::before').opacity)).toBe('1');
  });

  test('R-09: o chamado do cabeçalho leva à conversa', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');

    await chamadoDoCabecalho(page).click();

    await expect(page).toHaveURL(/#conversa$/);
    await exigirInteiroNaTela(page.locator('#conversa h2'));
  });

  test('R-09: o chamado da abertura leva à conversa', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');

    await page.locator('.abertura').getByRole('link', { name: 'Fale com a Floway' }).click();

    await expect(page).toHaveURL(/#conversa$/);
    await exigirInteiroNaTela(page.locator('#conversa h2'));
  });

  test('R-09: depois do chamado, o próximo Tab segue dentro da conversa, e não volta ao topo', async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    await page.locator('.abertura').getByRole('link', { name: 'Fale com a Floway' }).click();

    await page.keyboard.press('Shift+Tab');

    // O último controle antes da conversa é a última pergunta (R-17).
    await expect(page.locator('#perguntas summary').last()).toBeFocused();
  });

  test('R-09: "Ver os cases" leva aos cases', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');

    await page.locator('.abertura').getByRole('link', { name: 'Ver os cases' }).click();

    await expect(page).toHaveURL(/#cases$/);
    await exigirInteiroNaTela(page.locator('#cases h2'));
  });
});
