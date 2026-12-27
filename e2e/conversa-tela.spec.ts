// R-06, R-07, R-08, R-10 e R-13: a tela da conversa parada, em cada estado: medidas, contraste por pixel, axe, larguras,
// foco à vista e nenhum salto. As telas são as R-06-conversa-*, a R-07-conversa-calendario e a R-08-conversa-resumo, sem o bot (#18).
import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test } from '@playwright/test';
import { contrasteDoDesenho, piorContrasteDoTexto } from './pixels';
import { esperarParar } from './rede';
import { exigirInteiroNaTela } from './visivel';

test.use({ reducedMotion: 'reduce' });

const cartao = (page: Page) => page.locator('#conversa .chat');
const pergunta = (page: Page) => cartao(page).getByRole('heading');
const campo = (page: Page) => cartao(page).getByRole('textbox');
const opcao = (page: Page, nome: string) => cartao(page).getByRole('button', { name: nome, exact: true });
const enviar = (page: Page) => cartao(page).getByRole('button', { name: 'Enviar resposta' });
const copiar = (page: Page) => cartao(page).getByRole('button', { name: 'Copiar mensagem' });
/** Perto do toque em "Seguir sem escolher", o próximo, no mesmo ponto da tela, contaria como toque duplo. */
const pausaDeUmaPessoa = (page: Page) => page.waitForTimeout(400);
const recado = (page: Page) => cartao(page).getByRole('status');

// Cada estado da conversa, a partir da página aberta.
const ESTADOS: Record<string, (page: Page) => Promise<void>> = {
  'no começo': async (page) => {
    await expect(pergunta(page)).toHaveText('O que mais toma tempo da recepção hoje?');
  },
  'com respostas dadas': async (page) => {
    await opcao(page, 'Confirmar consultas').click();
    await opcao(page, 'Odontologia').click();
  },
  'com erro': async (page) => {
    await enviar(page).click();
    await page.mouse.move(0, 0);
  },
  'ao mudar': async (page) => {
    await opcao(page, 'Confirmar consultas').click();
    await cartao(page)
      .getByRole('button', { name: /^Mudar resposta/ })
      .click();
  },
  'no calendário': async (page) => {
    await chegarAoCalendario(page, 'Clínica Exemplo', 'Ana');
    await dia(page, 28).click();
    await cartao(page).getByText('Tarde', { exact: true }).click();
    await page.mouse.move(0, 0);
  },
  'no resumo': (page) => chegarAoResumo(page, 'Clínica Exemplo', 'Ana'),
  'no resumo com respostas longas': (page) => chegarAoResumo(page, 'm'.repeat(300), LONGA),
  'com a mensagem copiada': async (page) => {
    await page.context().grantPermissions(['clipboard-write']);
    await chegarAoResumo(page, 'Clínica Exemplo', 'Ana');
    await pausaDeUmaPessoa(page);
    await copiar(page).click();
    await expect(recado(page)).toHaveText('Mensagem copiada.');
    await page.mouse.move(0, 0);
  },
  'com respostas longas e a cópia recusada': async (page) => {
    await chegarAoResumo(page, LONGA, LONGA);
    await pausaDeUmaPessoa(page);
    await copiar(page).click();
    await expect(recado(page)).toHaveText('Não deu para copiar. Selecione o texto abaixo.');
    await page.mouse.move(0, 0);
  },
  // Sem a permissão, o Chromium dos testes recusa a cópia de verdade.
  'com a cópia recusada': async (page) => {
    await chegarAoResumo(page, 'm'.repeat(300), 'Ana');
    await pausaDeUmaPessoa(page);
    await copiar(page).click();
    await expect(recado(page)).toHaveText('Não deu para copiar. Selecione o texto abaixo.');
    await page.mouse.move(0, 0);
  },
};

const LONGA = 'Ana Beatriz da recepção '.repeat(12).trim();

/** Um dia de dezembro de 2026, na grade. */
const dia = (page: Page, numero: number) => cartao(page).locator(`[data-dia="2026-12-${numero}"]`);

/** Responde às quatro primeiras perguntas numa terça, 22 de dezembro de 2026. */
async function chegarAoCalendario(page: Page, clinica: string, nome: string) {
  await page.clock.setFixedTime(new Date('2026-12-22T12:00:00-03:00'));
  await opcao(page, 'Confirmar consultas').click();
  await opcao(page, 'Odontologia').click();
  await campo(page).fill(clinica);
  await enviar(page).click();
  await campo(page).fill(nome);
  await enviar(page).click();
  await expect(pergunta(page)).toHaveText('Que dia fica melhor para a gente conversar?');
  // A pausa de uma pessoa: perto do toque em "Enviar", o próximo contaria como toque duplo.
  await page.waitForTimeout(400);
}

/** Escolhe amanhã, deixa o dia virar e tenta continuar: o calendário volta com o aviso. */
async function deixarODiaVencer(page: Page) {
  await chegarAoCalendario(page, 'Clínica Exemplo', 'Ana');
  await dia(page, 23).click();
  await page.clock.setFixedTime(new Date('2026-12-23T00:05:00-03:00'));
  await opcao(page, 'Continuar').click();
  await expect(cartao(page).getByRole('alert')).toHaveText(/não está mais disponível/);
}

async function chegarAoResumo(page: Page, clinica: string, nome: string) {
  await chegarAoCalendario(page, clinica, nome);
  await opcao(page, 'Seguir sem escolher').click();
  await expect(pergunta(page)).toHaveText('Confira a sua mensagem');
  await page.mouse.move(0, 0);
}

const larguraQueSobra = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

for (const [estado, chegar] of Object.entries(ESTADOS)) {
  test(`R-13: a conversa ${estado} não tem violação crítica nem séria`, async ({ page }) => {
    await page.goto('/');
    await chegar(page);

    const resultado = await new AxeBuilder({ page })
      .include('#conversa')
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'])
      .analyze();

    expect(
      resultado.violations
        .filter((v) => v.impact === 'critical' || v.impact === 'serious')
        .map((v) => `${v.id} (${v.impact}): ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`),
    ).toEqual([]);
  });

  // O axe não decide o contraste sobre o degradê e o vidro: cada texto da seção é medido sobre o fundo real.
  test(`R-10: a conversa ${estado} tem cada texto a 4,5:1, ou 3:1 a partir de 24 px`, async ({ page }) => {
    // O calendário tem mais de 50 textos, e cada um é uma captura: passa dos 30 s com a máquina ocupada.
    test.slow(estado === 'no calendário');
    await page.goto('/');
    await chegar(page);
    // A rede de luz passa atrás destes textos: sem ela na tela, a medida não valeria.
    await esperarParar(page);
    // Marca cada elemento da seção que tem texto próprio à vista.
    const total = await page.locator('#conversa').evaluate((secao) => {
      const comTexto = [...secao.querySelectorAll<HTMLElement>('*')].filter(
        (el) =>
          [...el.childNodes].some((n) => n.nodeType === Node.TEXT_NODE && n.textContent?.trim()) &&
          el.getBoundingClientRect().width > 0,
      );
      for (const [i, el] of comTexto.entries()) el.dataset.medida = String(i);
      return comTexto.length;
    });
    const abaixo: string[] = [];
    for (let i = 0; i < total; i++) {
      const alvo = page.locator(`[data-medida="${i}"]`);
      await alvo.evaluate((el) => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
      const { texto, minimo } = await alvo.evaluate((el) => ({
        texto: el.textContent,
        minimo: Number.parseFloat(getComputedStyle(el).fontSize) >= 24 ? 3 : 4.5,
      }));
      const contraste = await piorContrasteDoTexto(page, `[data-medida="${i}"]`);
      if (contraste < minimo) abaixo.push(`"${texto}": ${contraste.toFixed(2)}`);
    }

    expect(total).toBeGreaterThanOrEqual(8);
    expect(abaixo).toEqual([]);
  });

  test(`R-13: a conversa ${estado} não rola de lado em 320, 768 e 1024 px`, async ({ page }) => {
    await page.goto('/');
    await chegar(page);

    await page.setViewportSize({ width: 320, height: 640 });
    const em320 = await larguraQueSobra(page);
    await page.setViewportSize({ width: 768, height: 1024 });
    const em768 = await larguraQueSobra(page);
    await page.setViewportSize({ width: 1024, height: 768 });
    const em1024 = await larguraQueSobra(page);

    expect([em320, em768, em1024]).toEqual([0, 0, 0]);
  });
}

test('R-13: em 320 px, uma palavra de 300 letras quebra dentro do balão', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto('/');

  await campo(page).fill('m'.repeat(300));
  await enviar(page).click();

  const [balao, chat] = await page.evaluate(() => [
    document.querySelector('.dadas .balao')?.getBoundingClientRect().left ?? -1,
    document.querySelector('.chat')?.getBoundingClientRect().left ?? -1,
  ]);
  expect(balao).toBeGreaterThan(chat);
  expect(await larguraQueSobra(page)).toBe(0);
  expect(await cartao(page).evaluate((c) => c.scrollWidth - c.clientWidth)).toBe(0);
});

/** A caixa de cada dia do mês à vista e a do cartão. */
const medirDias = (page: Page) =>
  cartao(page).evaluate((c) => ({
    dentro: { esquerda: c.getBoundingClientRect().left, direita: c.getBoundingClientRect().right },
    dias: [...c.querySelectorAll('[data-dia]')].map((d) => {
      const { left, right, top, bottom } = d.getBoundingClientRect();
      return { left, right, top, bottom };
    }),
  }));

// 48 px de largura no computador, 44 em 390 px e 34 em 320 px; a altura é a da tela aprovada.
for (const [largura, doDia] of [
  [1440, 48],
  [390, 44],
  [320, 34],
]) {
  test(`R-07: em ${largura} px, cada dia tem ${doDia} x 42 px, cabe no cartão e não invade o vizinho`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: largura, height: 844 });
    await page.goto('/');
    await ESTADOS['no calendário'](page);

    const { dentro, dias } = await medirDias(page);

    expect(dias).toHaveLength(31);
    expect(new Set(dias.map((d) => Math.round(d.bottom - d.top)))).toEqual(new Set([42]));
    expect(new Set(dias.map((d) => Math.floor(d.right - d.left)))).toEqual(new Set([doDia]));
    expect(Math.min(...dias.map((d) => d.left))).toBeGreaterThanOrEqual(dentro.esquerda + 20);
    expect(Math.max(...dias.map((d) => d.right))).toBeLessThanOrEqual(dentro.direita - 20);
    const sobrepostos = dias.flatMap((a, i) =>
      dias
        .slice(i + 1)
        .filter(
          (b) =>
            a.left < b.right - 0.1 &&
            b.left < a.right - 0.1 &&
            a.top < b.bottom - 0.1 &&
            b.top < a.bottom - 0.1,
        ),
    );
    expect(sobrepostos).toEqual([]);
  });
}

test('R-07: o dia que não pode é riscado, e o escolhido tem fundo e peso', async ({ page }) => {
  await page.goto('/');
  await ESTADOS['no calendário'](page);

  await expect(dia(page, 26)).toHaveCSS('text-decoration-line', 'line-through');
  await expect(dia(page, 29)).toHaveCSS('text-decoration-line', 'none');
  await expect(dia(page, 28)).toHaveCSS('background-color', 'rgb(0, 47, 167)');
  await expect(dia(page, 28)).toHaveCSS('font-weight', '600');
});

test('R-07: a letra de cada dia da semana fica no centro da coluna dela', async ({ page }) => {
  await page.goto('/');
  await ESTADOS['no calendário'](page);

  const centros = await cartao(page).evaluate((c) => {
    const centro = (el: Element) => {
      const texto = document.createRange();
      texto.selectNodeContents(el);
      const { left, right } = texto.getBoundingClientRect();
      return (left + right) / 2;
    };
    const semana = c.querySelectorAll('tbody tr')[1].querySelectorAll('td');
    return [...c.querySelectorAll('th')].map((th, i) => Math.abs(centro(th) - centro(semana[i])));
  });

  expect(centros).toHaveLength(7);
  expect(Math.max(...centros)).toBeLessThanOrEqual(1);
});

test('R-07: hoje tem um traço embaixo, com 3:1', async ({ page }) => {
  await page.goto('/');
  await ESTADOS['no calendário'](page);
  await dia(page, 22).scrollIntoViewIfNeeded();
  const caixa = await dia(page, 22).boundingBox();
  if (!caixa) throw new Error('hoje não está na página');
  const x = caixa.x + caixa.width / 2;

  const contraste = await contrasteDoDesenho(
    page,
    { x: x - 6, y: caixa.y + 33, width: 12, height: 5 },
    { x, y: caixa.y + 40 },
  );

  expect(contraste).toBeGreaterThanOrEqual(3);
});

test('R-07: a seta do mês tem 44 px e aparece com 3:1 sobre o cartão', async ({ page }) => {
  await page.goto('/');
  await ESTADOS['no calendário'](page);
  const proximo = opcao(page, 'Próximo mês');
  await proximo.scrollIntoViewIfNeeded();
  const caixa = await proximo.boundingBox();
  if (!caixa) throw new Error('a seta não está na página');

  expect([caixa.width, caixa.height]).toEqual([44, 44]);
  expect(await contrasteDoDesenho(page, caixa, { x: caixa.x + 1, y: caixa.y + 1 })).toBeGreaterThanOrEqual(3);
});

test('R-13: pelo teclado, o dia mostra o anel de foco, com 3:1', async ({ page }) => {
  await page.goto('/');
  await ESTADOS['no calendário'](page);
  await opcao(page, 'Próximo mês').focus();

  await page.keyboard.press('Tab');
  await page.keyboard.press('ArrowRight');

  await expect(dia(page, 29)).toBeFocused();
  await expect(dia(page, 29)).toHaveCSS('outline', '2px solid rgb(0, 47, 167)');
  const caixa = await dia(page, 29).boundingBox();
  if (!caixa) throw new Error('o dia não está na página');
  const x = caixa.x + caixa.width / 2;
  expect(
    await contrasteDoDesenho(page, { x, y: caixa.y - 5, width: 1, height: 5 }, { x, y: caixa.y - 6 }),
  ).toBeGreaterThanOrEqual(3);
});

test('R-13: com cores forçadas, o dia escolhido continua com fundo, e as setas, visíveis', async ({
  page,
}) => {
  await page.emulateMedia({ forcedColors: 'active' });
  await page.goto('/');
  await ESTADOS['no calendário'](page);

  const fundo = (n: number) => dia(page, n).evaluate((d) => getComputedStyle(d).backgroundColor);
  expect(await fundo(28)).not.toBe(await fundo(29));
  await expect(opcao(page, 'Mês anterior')).toHaveCSS('opacity', '1');
});

test('R-07: numa tela baixa, o aviso do dia vencido fica à vista, abaixo do cabeçalho', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 600 });
  await page.goto('/');

  await deixarODiaVencer(page);

  const aviso = cartao(page).getByRole('alert');
  await exigirInteiroNaTela(aviso);
  expect((await aviso.boundingBox())?.y).toBeGreaterThanOrEqual(72);
});

test('R-07: o aviso do dia vencido tem 4,5:1 e cabe em 320 px', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto('/');
  await deixarODiaVencer(page);

  expect(await piorContrasteDoTexto(page, '#conversa .aviso')).toBeGreaterThanOrEqual(4.5);
  expect(await larguraQueSobra(page)).toBe(0);
});

// O texto de um campo não é um nó de texto, e a medida de cada estado não o vê.
test('R-10: a mensagem para selecionar tem 4,5:1 com o fundo do campo, e o contorno dele, 3:1', async ({
  page,
}) => {
  await page.goto('/');
  await ESTADOS['com a cópia recusada'](page);
  const texto = cartao(page).getByRole('textbox', { name: 'Mensagem para copiar' });
  await texto.evaluate((c) => c.scrollIntoView({ block: 'start', behavior: 'instant' }));
  const caixa = await texto.boundingBox();
  if (!caixa) throw new Error('a mensagem não está na página');
  const y = caixa.y + 100;

  const letras = await contrasteDoDesenho(
    page,
    { x: caixa.x + 17, y: caixa.y + 10, width: 200, height: 24 },
    { x: caixa.x + 6, y },
  );
  // Uma faixa que atravessa o contorno da esquerda, de 3 px fora a 5 px dentro.
  const contorno = await contrasteDoDesenho(
    page,
    { x: caixa.x - 3, y, width: 8, height: 1 },
    { x: caixa.x + 4, y },
  );

  expect(letras).toBeGreaterThanOrEqual(4.5);
  expect(contorno).toBeGreaterThanOrEqual(3);
});

test('R-13: em 320 px, o resumo com respostas longas e a mensagem para selecionar cabem no cartão', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto('/');
  await ESTADOS['com a cópia recusada'](page);

  expect(await cartao(page).evaluate((c) => c.scrollWidth - c.clientWidth)).toBe(0);
  const lados = await cartao(page).evaluate((c) => {
    const dentro = c.getBoundingClientRect();
    return [...c.querySelectorAll('dd, a, button, textarea')].filter((el) => {
      const r = el.getBoundingClientRect();
      return r.left < dentro.left + 20 || r.right > dentro.right - 20;
    }).length;
  });
  expect(lados).toBe(0);
});

test('R-13: em 320 px, uma resposta com centenas de espaços não estoura o cartão', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto('/');

  await chegarAoResumo(page, `a${' '.repeat(298)}b`, `${'m'.repeat(40)}${' '.repeat(220)}${'m'.repeat(40)}`);

  expect(await larguraQueSobra(page)).toBe(0);
  expect(await cartao(page).evaluate((c) => c.scrollWidth - c.clientWidth)).toBe(0);
});

// Prevenção: a prévia do toque longo no Safari do iPhone talvez carregue o endereço, com as respostas, sem o toque.
// O Chromium descarta a propriedade, que é só do iPhone: o teste lê o arquivo que o site serve.
// Fonte: https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/-webkit-touch-callout
test('R-08: o toque longo no link do WhatsApp não pede a prévia do iPhone', async ({ page, request }) => {
  await page.goto('/');

  const folha = await page.locator('link[rel="stylesheet"]').getAttribute('href');
  const css = await (await request.get(folha ?? '')).text();

  expect(css.match(/\.resumo a\s*\{[^}]*\}/)?.[0]).toMatch(/-webkit-touch-callout:\s*none/);
});

test('R-08: o link tem 48 px de altura, e "Mudar" e "Copiar mensagem", pelo menos 28', async ({ page }) => {
  await page.goto('/');
  await ESTADOS['no resumo'](page);

  const altura = (el: Element) => Math.round(el.getBoundingClientRect().height);
  expect(await cartao(page).getByRole('link').evaluate(altura)).toBe(48);
  const botoes = await cartao(page)
    .getByRole('button')
    .evaluateAll((b) => b.map((el) => el.getBoundingClientRect().height));
  expect(botoes).toHaveLength(6);
  expect(Math.min(...botoes)).toBeGreaterThanOrEqual(28);
});

// Como na R-08-conversa-resumo: uma linha a cada 64 px, com a resposta em negrito e "Mudar" no meio, à direita.
test('R-08: cada linha do resumo tem 64 px, com "Mudar" centrado à direita', async ({ page }) => {
  await page.goto('/');
  await ESTADOS['no resumo'](page);

  const linhas = await cartao(page)
    .locator('dl > div')
    .evaluateAll((divs) =>
      divs.map((d) => {
        const linha = d.getBoundingClientRect();
        const botao = d.querySelector('button')?.getBoundingClientRect();
        if (!botao) throw new Error('a linha não tem botão');
        return {
          altura: Math.round(linha.height),
          aDireita: Math.round(linha.right - botao.right),
          foraDoCentro: Math.abs((botao.top + botao.bottom) / 2 - (linha.top + linha.bottom) / 2),
        };
      }),
    );

  expect(linhas.map((l) => l.altura)).toEqual([64, 64, 64, 64, 64]);
  expect(linhas.map((l) => l.aDireita)).toEqual([0, 0, 0, 0, 0]);
  expect(Math.max(...linhas.map((l) => l.foraDoCentro))).toBeLessThanOrEqual(1);
});

test('R-08: ao copiar, o recado que nasceria fora da tela é trazido à vista', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 600 });
  await page.goto('/');
  await ESTADOS['no resumo'](page);
  await copiar(page).evaluate((b) =>
    scrollBy({ top: b.getBoundingClientRect().bottom - innerHeight + 4, behavior: 'instant' }),
  );
  await expect(recado(page)).not.toBeInViewport();

  await copiar(page).evaluate((b: HTMLElement) => b.click());

  await expect(recado(page)).toHaveText('Não deu para copiar. Selecione o texto abaixo.');
  await exigirInteiroNaTela(recado(page));
  expect((await recado(page).boundingBox())?.y).toBeGreaterThanOrEqual(72);
});

test('R-08: ao girar o celular, a mensagem para selecionar continua inteira', async ({ page }) => {
  await page.setViewportSize({ width: 844, height: 390 });
  await page.goto('/');
  await ESTADOS['com a cópia recusada'](page);
  const texto = cartao(page).getByRole('textbox', { name: 'Mensagem para copiar' });
  const deitado = (await texto.boundingBox())?.height ?? 0;

  await page.setViewportSize({ width: 390, height: 844 });

  await expect.poll(() => texto.evaluate((c) => c.scrollHeight - c.clientHeight)).toBe(0);
  expect((await texto.boundingBox())?.height).toBeGreaterThan(deitado);
});

/** Muda o tamanho da janela e espera a página reagir a ele. */
async function mudarJanela(page: Page, width: number, height: number) {
  await page.setViewportSize({ width, height });
  await page.waitForFunction((h) => innerHeight === h, height);
  await page.evaluate(() => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok))));
}
const fimDoTexto = (page: Page) =>
  cartao(page)
    .getByRole('textbox', { name: 'Mensagem para copiar' })
    .evaluate((c) => c.getBoundingClientRect().bottom);

// No celular, a barra do navegador some ao rolar, e só a altura da janela muda. No fim da página, os 56 px a mais
// descem o texto em até 56 px: é o navegador que mantém a página encostada no fim da tela.
test('R-08: quando a barra do navegador some, a mensagem que a pessoa lê não salta', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 664 });
  await page.goto('/');
  await ESTADOS['com respostas longas e a cópia recusada'](page);
  await page.evaluate(() => scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' }));
  const antes = await fimDoTexto(page);

  await mudarJanela(page, 390, 720);

  expect(antes).toBeLessThan(664);
  expect(Math.abs((await fimDoTexto(page)) - antes)).toBeLessThanOrEqual(56);
});

test('R-08: com a cópia recusada de novo, a mensagem que a pessoa lê não pula', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 620 });
  await page.goto('/');
  await chegarAoResumo(page, 'Clínica Exemplo', 'Ana');
  await copiar(page).click();
  await expect(recado(page)).toHaveText('Não deu para copiar. Selecione o texto abaixo.');
  // Tudo cabe na tela, longe do fim da página: lá, o navegador compensa o pulo, e o teste não o veria.
  await page.evaluate(() => {
    const fim = document.querySelector('.copia')?.getBoundingClientRect().bottom ?? 0;
    scrollBy({ top: fim - innerHeight + 40, behavior: 'instant' });
  });
  const antes = await fimDoTexto(page);

  const posicoes = await copiar(page).evaluate(async (b: HTMLElement) => {
    const texto = document.querySelector('.copia textarea') as HTMLElement;
    const vistas = new Set<number>();
    const fim = performance.now() + 500;
    b.click();
    while (performance.now() < fim) {
      await new Promise(requestAnimationFrame);
      vistas.add(texto.getBoundingClientRect().bottom);
    }
    return [...vistas];
  });

  expect(posicoes).toEqual([antes]);
});

test('R-13: com cores forçadas, o link e a mensagem inteira para selecionar mantêm um contorno', async ({
  page,
}) => {
  await page.emulateMedia({ forcedColors: 'active' });
  await page.goto('/');
  await ESTADOS['com a cópia recusada'](page);

  await expect(cartao(page).getByRole('link')).toHaveCSS('border-top-style', 'solid');
  await expect(cartao(page).getByRole('textbox')).toHaveCSS('border-top-style', 'solid');
  expect(
    await cartao(page)
      .getByRole('textbox')
      .evaluate((c) => c.scrollHeight - c.clientHeight),
  ).toBe(0);
});

test('R-06: o cartão é o vidro da conversa, papel a 80% com 16 px de desfoque', async ({ page }) => {
  await page.goto('/');

  await expect(cartao(page)).toHaveCSS('background-color', 'rgba(247, 247, 245, 0.8)');
  await expect(cartao(page)).toHaveCSS('backdrop-filter', 'blur(16px)');
});

// Só o degradê, de borda a borda, como na tela aprovada: nenhum brilho em volta do cartão.
test('R-06: o fundo da conversa vai do papel ao céu e volta um tom', async ({ page }) => {
  await page.goto('/');

  await expect(page.locator('#conversa')).toHaveCSS(
    'background-image',
    'linear-gradient(rgb(247, 247, 245), rgb(217, 223, 236) 34%, rgb(193, 203, 228) 72%, rgb(217, 223, 236))',
  );
});

test('R-06: com menos transparência, o cartão vira papel sólido', async ({ page }) => {
  const sessao = await page.context().newCDPSession(page);
  await sessao.send('Emulation.setEmulatedMedia', {
    features: [{ name: 'prefers-reduced-transparency', value: 'reduce' }],
  });
  await page.goto('/');

  await expect(cartao(page)).toHaveCSS('background-color', 'rgb(247, 247, 245)');
});

test('R-06: o rótulo, o título e a frase de apoio são os aprovados', async ({ page }) => {
  await page.goto('/');

  await expect(page.locator('#conversa .miolo > .rotulo')).toHaveText('A sua vez');
  await expect(page.locator('#conversa h2')).toHaveText('Conte o que a sua clínica precisa.');
  await expect(page.locator('#conversa .apoio')).toHaveText(
    'São cinco perguntas rápidas, e a última é opcional. No fim, o WhatsApp abre com a sua mensagem.',
  );
});

test('R-06: cada opção e o botão de enviar têm pelo menos 44 px de altura e de largura', async ({ page }) => {
  await page.goto('/');
  await opcao(page, 'Outra coisa').click();

  const menores = await cartao(page)
    .locator('.chip, .enviar')
    .evaluateAll((botoes) =>
      botoes.flatMap((b) => {
        const r = b.getBoundingClientRect();
        return [r.width, r.height];
      }),
    );

  expect(menores).toHaveLength(10);
  expect(Math.min(...menores)).toBeGreaterThanOrEqual(44);
});

// O axe não mede ícone nem contorno, que pedem 3:1 (WCAG 2.2, 1.4.11).
test('R-10: a seta do botão de enviar aparece com 3:1 sobre o botão', async ({ page }) => {
  await page.goto('/');
  await enviar(page).scrollIntoViewIfNeeded();
  const seta = await enviar(page).locator('svg').boundingBox();
  if (!seta) throw new Error('a seta não está na página');

  const contraste = await contrasteDoDesenho(page, seta, { x: seta.x, y: seta.y });

  expect(contraste).toBeGreaterThanOrEqual(3);
});

for (const estado of ['no começo', 'com erro']) {
  test(`R-10: ${estado}, o contorno do campo tem 3:1 com o cartão e com o fundo do campo`, async ({
    page,
  }) => {
    await page.goto('/');
    await ESTADOS[estado](page);
    await enviar(page).scrollIntoViewIfNeeded();
    const caixa = await cartao(page).locator('.caixa').boundingBox();
    if (!caixa) throw new Error('o campo não está na página');
    const y = caixa.y + caixa.height / 2;
    // Uma faixa que atravessa o contorno da esquerda, de 3 px fora a 5 px dentro.
    const faixa = { x: caixa.x - 3, y, width: 8, height: 1 };

    const comOCartao = await contrasteDoDesenho(page, faixa, { x: caixa.x - 3, y });
    const comOFundo = await contrasteDoDesenho(page, faixa, { x: caixa.x + 4, y });

    expect(comOCartao).toBeGreaterThanOrEqual(3);
    expect(comOFundo).toBeGreaterThanOrEqual(3);
  });
}

test('R-06: o campo tem fonte de 16 px, para o celular não dar zoom', async ({ page }) => {
  await page.goto('/');

  await expect(campo(page)).toHaveCSS('font-size', '16px');
});

test('R-06: o campo cresce com o texto até cinco linhas e depois rola por dentro', async ({ page }) => {
  await page.goto('/');

  const alturas = [];
  for (const linhas of [1, 3, 9]) {
    await campo(page).fill(Array(linhas).fill('linha').join('\n'));
    alturas.push(await campo(page).evaluate((c: HTMLElement) => c.offsetHeight));
  }

  expect(alturas).toEqual([44, 92, 140]);
});

test('R-13: pelo teclado, a opção mostra o anel de foco', async ({ page }) => {
  await page.goto('/');
  await page.locator('#t-conversa').focus();

  await page.keyboard.press('Tab');

  await expect(opcao(page, 'Confirmar consultas')).toBeFocused();
  await expect(opcao(page, 'Confirmar consultas')).toHaveCSS('outline', '2px solid rgb(0, 47, 167)');
});

test('R-13: com o foco no campo, o anel fica em volta da caixa inteira', async ({ page }) => {
  await page.goto('/');

  await campo(page).focus();

  await expect(cartao(page).locator('.caixa')).toHaveCSS('outline', '2px solid rgb(0, 47, 167)');
});

/** O contraste do anel de foco com o cartão, numa faixa que o atravessa à esquerda do elemento. */
async function contrasteDoAnel(page: Page) {
  const caixa = await page.locator(':focus').boundingBox();
  if (!caixa) throw new Error('nada está com o foco');
  const y = caixa.y + caixa.height / 2;
  return contrasteDoDesenho(page, { x: caixa.x - 5, y, width: 4, height: 1 }, { x: caixa.x - 8, y });
}

test('R-13: pelo teclado, "Mudar", o link e "Copiar mensagem" mostram o anel de foco', async ({ page }) => {
  await page.goto('/');
  await ESTADOS['no resumo'](page);
  const ultimoMudar = cartao(page).getByRole('button', { name: 'Mudar preferência para conversar' });
  const link = cartao(page).getByRole('link', { name: 'Abrir no WhatsApp' });
  await cartao(page).getByRole('button', { name: 'Mudar seu nome' }).focus();

  await page.keyboard.press('Tab');
  await expect(ultimoMudar).toBeFocused();
  await expect(ultimoMudar).toHaveCSS('outline', '2px solid rgb(0, 47, 167)');
  expect(await contrasteDoAnel(page)).toBeGreaterThanOrEqual(3);

  await page.keyboard.press('Tab');
  await expect(link).toBeFocused();
  await expect(link).toHaveCSS('outline', '2px solid rgb(0, 47, 167)');
  expect(await contrasteDoAnel(page)).toBeGreaterThanOrEqual(3);

  await page.keyboard.press('Tab');
  await expect(copiar(page)).toBeFocused();
  await expect(copiar(page)).toHaveCSS('outline', '2px solid rgb(0, 47, 167)');
  expect(await contrasteDoAnel(page)).toBeGreaterThanOrEqual(3);
});

test('R-13: com cores forçadas, as opções, o campo e o botão de enviar mantêm um contorno', async ({
  page,
}) => {
  await page.emulateMedia({ forcedColors: 'active' });
  await page.goto('/');

  await expect(opcao(page, 'Outra coisa')).toHaveCSS('border-top-style', 'solid');
  await expect(cartao(page).locator('.caixa')).toHaveCSS('border-top-style', 'solid');
  await expect(enviar(page)).toHaveCSS('border-top-style', 'solid');
});

/** Soma os saltos de layout daqui em diante, inclusive os que vêm logo depois de um toque, que a medida oficial perdoa. */
async function vigiarSaltos(page: Page) {
  await page.evaluate(() => {
    const janela = window as unknown as { saltos: number };
    janela.saltos = 0;
    new PerformanceObserver((lista) => {
      for (const e of lista.getEntries() as unknown as { value: number }[]) janela.saltos += e.value;
    }).observe({ type: 'layout-shift' });
  });
}

// As larguras em que as opções passam a ocupar outra quantidade de linhas, com mouse e com toque: a altura
// reservada para a conversa muda junto.
for (const largura of [320, 345, 360, 375, 390, 430, 480, 540, 600, 700, 767, 768, 1024, 1440]) {
  for (const toque of [false, true]) {
    test.describe(`a troca pela conversa em ${largura} px, ${toque ? 'com toque' : 'com mouse'}`, () => {
      test.use({ viewport: { width: largura, height: 844 }, hasTouch: toque, isMobile: toque });

      test('R-06: o código atrasado troca o link pela conversa sem mudar o cartão de tamanho', async ({
        page,
      }) => {
        const alturaDoCartao = () => cartao(page).evaluate((c) => c.getBoundingClientRect().height);
        let soltar = () => {};
        const solto = new Promise<void>((s) => {
          soltar = s;
        });
        await page.route('**/assets/*.js', async (rota) => {
          await solto;
          await rota.continue();
        });
        await page.goto('/#conversa', { waitUntil: 'commit' });
        await expect(cartao(page).getByRole('link', { name: 'Abrir o WhatsApp' })).toBeVisible();
        await page.evaluate(() => document.fonts.ready);
        const antes = await alturaDoCartao();
        await vigiarSaltos(page);

        soltar();
        await expect(pergunta(page)).toHaveText('O que mais toma tempo da recepção hoje?');
        await page.waitForTimeout(300);

        // Menos de 1 px: a altura reservada é inteira, e a da conversa tem fração, pelas linhas de texto.
        expect(Math.abs((await alturaDoCartao()) - antes)).toBeLessThan(1);
        expect(await page.evaluate(() => (window as unknown as { saltos: number }).saltos)).toBeLessThan(
          0.001,
        );
      });
    });
  }
}

test('R-06: com a pergunta à vista, responder não rola a página nem move o cartão', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1200 });
  await page.goto('/');
  await cartao(page).evaluate((c) => c.scrollIntoView({ block: 'center' }));
  const antes = [await page.evaluate(() => scrollY), (await cartao(page).boundingBox())?.y];

  await opcao(page, 'Outra coisa').click();

  await expect(pergunta(page)).toHaveText('A sua clínica é de quê?');
  expect([await page.evaluate(() => scrollY), (await cartao(page).boundingBox())?.y]).toEqual(antes);
});

test('R-06: numa tela baixa, a pergunta nova fica à vista, sem o cabeçalho por cima', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 600 });
  await page.goto('/');
  await opcao(page, 'Confirmar consultas').click();
  await opcao(page, 'Odontologia').click();
  await campo(page).fill('Clínica Exemplo');

  await enviar(page).click();

  await expect(pergunta(page)).toHaveText('Como você se chama?');
  await exigirInteiroNaTela(pergunta(page));
  expect((await pergunta(page).boundingBox())?.y).toBeGreaterThanOrEqual(72);
});

// Uma resposta longa empurra a pergunta seguinte para fora da tela: a página rola só o que falta.
test('R-06: depois de uma resposta de 300 caracteres, a pergunta nova e o campo ficam à vista', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 700 });
  await page.goto('/');
  await campo(page).fill('palavra '.repeat(37).trim());

  await enviar(page).click();

  await expect(pergunta(page)).toHaveText('A sua clínica é de quê?');
  await exigirInteiroNaTela(pergunta(page));
  await expect(enviar(page)).toBeInViewport({ ratio: 1 });
  expect((await pergunta(page).boundingBox())?.y).toBeGreaterThanOrEqual(72);
});

// Com o rodapé embaixo, há página para rolar demais: ela rola só o que falta para a pergunta.
test('R-06: com a pergunta quase atrás do cabeçalho, a página volta só o que falta', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await page.locator('main').evaluate((m) => {
    const fim = document.createElement('div');
    fim.style.height = '2000px';
    m.after(fim);
  });
  await opcao(page, 'Confirmar consultas').click();
  await cartao(page).evaluate((c) =>
    scrollBy({ top: c.getBoundingClientRect().top - 40, behavior: 'instant' }),
  );

  // Clique direto no elemento: o do Playwright rolaria a página antes.
  await cartao(page)
    .getByRole('button', { name: /^Mudar resposta/ })
    .evaluate((b: HTMLElement) => b.click());

  await expect(pergunta(page)).toHaveText('O que mais toma tempo da recepção hoje?');
  expect(Math.round((await pergunta(page).boundingBox())?.y ?? 0)).toBe(120);
});

test('R-06: ao mudar a primeira resposta no fim, a pergunta dela fica à vista', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 600 });
  await page.goto('/');
  await ESTADOS['no resumo'](page);

  await cartao(page).getByRole('button', { name: 'Mudar o que mais toma tempo' }).click();

  await exigirInteiroNaTela(pergunta(page));
  expect((await pergunta(page).boundingBox())?.y).toBeGreaterThanOrEqual(72);
});

// O envio recusado: o aviso nasce embaixo do campo, que pode estar no fim da tela. Se ele ficasse fora dela, o envio
// pareceria não funcionar. A medida vem logo depois do clique: com movimento reduzido, a página não desliza.
const recusarEMedir = (page: Page) =>
  enviar(page).evaluate((botao: HTMLElement) => {
    botao.click();
    const aviso = document.querySelector('#conversa-aviso')?.getBoundingClientRect();
    const tela = visualViewport;
    if (!aviso || !tela) throw new Error('não há aviso na página');
    return {
      alto: aviso.top - tela.offsetTop,
      sobraEmbaixo: tela.offsetTop + tela.height - aviso.bottom,
      altura: aviso.height,
      rolagem: scrollY,
    };
  });
/** Rola a página até o fim do cartão ficar a esta distância do fim da tela, em px. */
const porFimDoCartao = (page: Page, distancia: number) =>
  cartao(page).evaluate(
    (c, distancia) =>
      scrollBy({ top: c.getBoundingClientRect().bottom - innerHeight + distancia, behavior: 'instant' }),
    distancia,
  );

test('R-06: em 390 x 844, o aviso de erro que nasceria fora da tela é trazido à vista', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await porFimDoCartao(page, -50);
  const antes = await page.evaluate(() => scrollY);

  const { alto, sobraEmbaixo, altura, rolagem } = await recusarEMedir(page);

  expect(altura).toBeGreaterThan(10);
  expect(alto).toBeGreaterThanOrEqual(72);
  expect(sobraEmbaixo).toBeGreaterThanOrEqual(0);
  // Só o que falta: o aviso para logo acima do fim da tela.
  expect(sobraEmbaixo).toBeLessThanOrEqual(24);
  expect(rolagem).toBeGreaterThan(antes);
});

test('R-06: com o aviso de erro já à vista, a página não se move', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await porFimDoCartao(page, 100);
  const antes = await page.evaluate(() => scrollY);

  const { rolagem } = await recusarEMedir(page);

  expect(rolagem).toBe(antes);
});

test('R-06: o aviso de erro não fica atrás do cabeçalho', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 600 });
  await page.goto('/');
  // Com o rodapé embaixo, há página para rolar até o aviso passar por baixo do cabeçalho.
  await page.locator('main').evaluate((m) => {
    const fim = document.createElement('div');
    fim.style.height = '2000px';
    m.after(fim);
  });
  // O campo já saiu por cima, com o foco ainda no botão: quem envia é o teclado.
  await cartao(page)
    .locator('.caixa')
    .evaluate((c) => scrollBy({ top: c.getBoundingClientRect().bottom - 20, behavior: 'instant' }));

  const { alto, altura } = await recusarEMedir(page);

  expect(altura).toBeGreaterThan(10);
  // O navegador arredonda a rolagem para pixels inteiros: a posição varia até meio pixel com a altura do que vem antes.
  expect(Math.round(alto)).toBeGreaterThanOrEqual(72);
});

test('R-06: ao trazer o aviso de erro à vista, o foco fica onde estava', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await porFimDoCartao(page, -50);
  await campo(page).evaluate((c: HTMLElement) => c.focus({ preventScroll: true }));

  await recusarEMedir(page);

  await expect(campo(page)).toBeFocused();
});

test('R-06: ao girar o celular, o campo se ajusta às linhas que o texto passa a ocupar', async ({ page }) => {
  await page.setViewportSize({ width: 844, height: 390 });
  await page.goto('/');
  await campo(page).fill(
    'Confirmar as consultas do dia seguinte e remarcar quem não pode vir, sem perder o horário.',
  );
  const alturas = [await campo(page).evaluate((c: HTMLElement) => c.offsetHeight)];

  await page.setViewportSize({ width: 390, height: 844 });
  await expect.poll(() => campo(page).evaluate((c) => c.scrollHeight - c.clientHeight)).toBe(0);
  alturas.push(await campo(page).evaluate((c: HTMLElement) => c.offsetHeight));
  await page.setViewportSize({ width: 844, height: 390 });
  await expect.poll(() => campo(page).evaluate((c: HTMLElement) => c.offsetHeight)).toBe(alturas[0]);

  expect(alturas[1]).toBeGreaterThan(alturas[0]);
});

test.describe('num celular, com o teclado aberto', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  // O teclado encolhe a parte da página que a pessoa vê, sem mudar o tamanho da página. O zoom faz o mesmo no
  // Chromium: a parte à vista fica com metade da altura.
  test('R-06: o aviso de erro fica na parte da página que a pessoa vê', async ({ page }) => {
    await page.goto('/');
    await porFimDoCartao(page, 20);
    const sessao = await page.context().newCDPSession(page);
    await sessao.send('Emulation.setPageScaleFactor', { pageScaleFactor: 2 });
    await expect.poll(() => page.evaluate(() => visualViewport?.height)).toBeLessThan(500);

    const { alto, sobraEmbaixo } = await recusarEMedir(page);

    expect(alto).toBeGreaterThanOrEqual(0);
    expect(sobraEmbaixo).toBeGreaterThanOrEqual(0);
  });
});
