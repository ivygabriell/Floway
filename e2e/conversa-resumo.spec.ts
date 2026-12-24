// R-08: o fim da conversa, em que a pessoa confere a mensagem, muda o que quiser e abre o WhatsApp ou copia o
// texto (issue #10). O WhatsApp de verdade nunca é aberto: a saída é interceptada, e o teste confere o endereço.
// As medidas, o contraste e o axe: conversa-tela.spec.ts. O que não pode sair da página: privacidade.spec.ts.
import { type BrowserContext, expect, type Page, test } from '@playwright/test';

test.use({ reducedMotion: 'reduce' });

const cartao = (page: Page) => page.locator('#conversa .chat');
const titulo = (page: Page) => cartao(page).getByRole('heading');
const campo = (page: Page) => cartao(page).getByRole('textbox', { name: 'Escreva a sua resposta' });
const opcao = (page: Page, nome: string) => cartao(page).getByRole('button', { name: nome, exact: true });
const enviar = (page: Page) => cartao(page).getByRole('button', { name: 'Enviar resposta' });
const mudar = (page: Page, nome: string) =>
  cartao(page).getByRole('button', { name: `Mudar ${nome}`, exact: true });
const link = (page: Page) => cartao(page).getByRole('link', { name: 'Abrir no WhatsApp' });
const copiar = (page: Page) => cartao(page).getByRole('button', { name: 'Copiar mensagem' });
const recado = (page: Page) => cartao(page).getByRole('status');
const textoParaSelecionar = (page: Page) =>
  cartao(page).getByRole('textbox', { name: 'Mensagem para copiar' });
/** As respostas do resumo, na ordem. */
const respostas = (page: Page) => cartao(page).locator('dd:not(:has(button))');

const TITULO = 'Confira a sua mensagem';
const MENSAGEM = [
  'Oi, vim pelo site da Floway.',
  '',
  'O que mais toma tempo: Confirmar consultas',
  'Tipo de clínica: Odontologia',
  'Clínica: Clínica Exemplo',
  'Seu nome: Ana',
  'Preferência para conversar: Sem preferência de dia',
].join('\n');

/** Segue pelo calendário sem escolher um dia (o dia: conversa-dia.spec.ts). */
async function pularODia(page: Page) {
  // A pausa de uma pessoa: perto do toque em "Enviar", este contaria como toque duplo.
  await page.waitForTimeout(400);
  await opcao(page, 'Seguir sem escolher').click();
}

/** Abre a página e responde a tudo: as duas primeiras por toque, as outras duas escritas, e sem escolher o dia. */
async function chegarAoResumo(page: Page, clinica = 'Clínica Exemplo', nome = 'Ana') {
  await page.goto('/');
  await opcao(page, 'Confirmar consultas').click();
  await opcao(page, 'Odontologia').click();
  await campo(page).fill(clinica);
  await enviar(page).click();
  await campo(page).fill(nome);
  await enviar(page).click();
  await pularODia(page);
  await expect(titulo(page)).toHaveText(TITULO);
}

/** O destino e a mensagem que o link leva. */
async function lerLink(page: Page) {
  const endereco = new URL((await link(page).getAttribute('href')) ?? '');
  return {
    destino: endereco.origin + endereco.pathname,
    parametros: [...endereco.searchParams],
    ancora: endereco.hash,
  };
}
const linkCom = (mensagem: string) => ({
  destino: 'https://wa.me/5500000000000',
  parametros: [['text', mensagem]],
  ancora: '',
});

/** Responde no lugar do WhatsApp e guarda cada pedido que iria para ele. */
async function interceptarWhatsapp(context: BrowserContext) {
  const pedidos: { url: string; referencia: string | undefined }[] = [];
  await context.route(/^https?:\/\/(?!localhost)/, async (rota) => {
    pedidos.push({ url: rota.request().url(), referencia: (await rota.request().allHeaders()).referer });
    await rota.fulfill({ contentType: 'text/html', body: '<title>no lugar do WhatsApp</title>' });
  });
  return pedidos;
}

test.describe('R-08: conferir', () => {
  test('o resumo mostra cada resposta com "Mudar", o link, a cópia e a frase aprovada', async ({ page }) => {
    await chegarAoResumo(page);

    await expect(cartao(page)).toMatchAriaSnapshot(`
      - paragraph: Floway
      - heading "Confira a sua mensagem" [level=3]
      - term: O que mais toma tempo
      - definition: Confirmar consultas
      - definition:
        - button "Mudar o que mais toma tempo"
      - term: Tipo de clínica
      - definition: Odontologia
      - definition:
        - button "Mudar tipo de clínica"
      - term: Clínica
      - definition: Clínica Exemplo
      - definition:
        - button "Mudar clínica"
      - term: Seu nome
      - definition: Ana
      - definition:
        - button "Mudar seu nome"
      - term: Preferência para conversar
      - definition: Sem preferência de dia
      - definition:
        - button "Mudar preferência para conversar"
      - link "Abrir no WhatsApp"
      - button "Copiar mensagem"
      - paragraph: O WhatsApp abre com a mensagem escrita. Você confere e envia.
      - status
    `);
  });

  test('o foco vai para o título do resumo', async ({ page }) => {
    await chegarAoResumo(page);

    await expect(titulo(page)).toBeFocused();
  });

  test('caso de abuso 1: HTML e script nas respostas aparecem como texto, e nada executa', async ({
    page,
  }) => {
    const ataque = '<img src=x onerror="window.invadido=1"><script>window.invadido=2</script>';
    await chegarAoResumo(page, `1 ${ataque}`, `2 ${ataque}`);

    await expect(respostas(page).nth(2)).toHaveText(`1 ${ataque}`);
    await expect(respostas(page).nth(3)).toHaveText(`2 ${ataque}`);
    await expect(cartao(page).locator('img, script')).toHaveCount(0);
    expect(await page.evaluate(() => (window as unknown as { invadido?: number }).invadido)).toBeUndefined();
  });
});

test.describe('R-08: abrir o WhatsApp', () => {
  test('o link leva a mensagem inteira ao número da Floway, em outra aba e sem ligação com esta', async ({
    page,
  }) => {
    await chegarAoResumo(page);

    expect(await lerLink(page)).toEqual(linkCom(MENSAGEM));
    await expect(link(page)).toHaveAttribute('target', '_blank');
    await expect(link(page)).toHaveAttribute('rel', 'noopener noreferrer');
  });

  test('o link avisa que abre o WhatsApp', async ({ page }) => {
    await chegarAoResumo(page);

    await expect(link(page)).toHaveAccessibleDescription(
      'O WhatsApp abre com a mensagem escrita. Você confere e envia.',
    );
  });

  test('o toque abre o endereço montado, uma vez, e a página não muda nem diz que enviou', async ({
    page,
    context,
  }) => {
    const pedidos = await interceptarWhatsapp(context);
    await page.clock.install();
    await chegarAoResumo(page);
    const href = await link(page).getAttribute('href');
    const antes = await cartao(page).innerText();
    expect(pedidos).toEqual([]);

    const [aba] = await Promise.all([context.waitForEvent('page'), link(page).click()]);
    await aba.waitForLoadState();

    expect(pedidos.filter((p) => !p.url.endsWith('/favicon.ico'))).toEqual([
      { url: href, referencia: undefined },
    ]);
    expect(await aba.evaluate(() => window.opener)).toBeNull();
    expect(await cartao(page).innerText()).toBe(antes);
    // Uma frase que diga que enviou pode vir depois: adianta um minuto e confere de novo.
    await page.clock.runFor(60_000);
    expect(await cartao(page).innerText()).toBe(antes);
    expect(await page.locator('#conversa').innerText()).not.toMatch(
      /enviad[ao]|enviamos|recebemos|recebid[ao]/i,
    );
  });

  test('pelo teclado, o Enter no link abre o WhatsApp', async ({ page, context }) => {
    const pedidos = await interceptarWhatsapp(context);
    await chegarAoResumo(page);
    await link(page).focus();

    const [aba] = await Promise.all([context.waitForEvent('page'), page.keyboard.press('Enter')]);
    await aba.waitForLoadState();

    expect(pedidos[0].url).toMatch(/^https:\/\/wa\.me\/5500000000000\?text=Oi%2C%20vim%20pelo%20site/);
  });

  test('o clique duplo no link abre uma aba só', async ({ page, context }) => {
    const pedidos = await interceptarWhatsapp(context);
    await chegarAoResumo(page);

    await link(page).dblclick();
    await page.waitForTimeout(500);

    expect(context.pages()).toHaveLength(2);
    expect(pedidos.filter((p) => p.url.includes('text='))).toHaveLength(1);
  });

  // Cada clique do mouse vem com detail 1, como os dois toques do iPhone.
  test('dois toques seguidos no link abrem uma aba só', async ({ page, context }) => {
    const pedidos = await interceptarWhatsapp(context);
    await chegarAoResumo(page);
    await link(page).scrollIntoViewIfNeeded();
    const caixa = await link(page).boundingBox();
    if (!caixa) throw new Error('o link não está na página');

    await page.mouse.click(caixa.x + 40, caixa.y + 20);
    await page.mouse.click(caixa.x + 42, caixa.y + 21);
    await page.waitForTimeout(500);

    expect(context.pages()).toHaveLength(2);
    expect(pedidos.filter((p) => p.url.includes('text='))).toHaveLength(1);
  });

  // A área de transferência é lida por outros programas: só o "Copiar mensagem" escreve nela.
  test('o toque no link não escreve na área de transferência', async ({ page, context }) => {
    await interceptarWhatsapp(context);
    await page.addInitScript(() => {
      const janela = window as unknown as { escritas: string[] };
      janela.escritas = [];
      for (const nome of ['write', 'writeText'] as const)
        navigator.clipboard[nome] = async () => void janela.escritas.push(nome);
      document.execCommand = (comando) => janela.escritas.push(comando) > 0;
    });
    await page.clock.install();
    await chegarAoResumo(page);

    await Promise.all([context.waitForEvent('page'), link(page).click()]);
    await page.clock.runFor(60_000);

    expect(await page.evaluate(() => (window as unknown as { escritas: string[] }).escritas)).toEqual([]);
  });

  test('caso de abuso 2: o que parece parte de um endereço chega inteiro e não muda o destino', async ({
    page,
  }) => {
    const nome = 'Ana&text=outra#fim?phone=1%26+1';
    await chegarAoResumo(page, 'Clínica Exemplo', nome);

    expect(await lerLink(page)).toEqual(linkCom(MENSAGEM.replace('Seu nome: Ana', `Seu nome: ${nome}`)));
  });

  test('acento, emoji e quebra de linha chegam como a pessoa escreveu', async ({ page }) => {
    const nome = 'Conceição\nda recepção 👩\u200d⚕️ 😀';
    await chegarAoResumo(page, 'Clínica Exemplo', nome);

    expect(await lerLink(page)).toEqual(linkCom(MENSAGEM.replace('Seu nome: Ana', `Seu nome: ${nome}`)));
    expect(await respostas(page).nth(3).innerText()).toBe(nome);
  });

  test('os espaços aparecem na conferência como vão na mensagem', async ({ page }) => {
    const nome = 'Ana   Beatriz\n  da recepção';
    await chegarAoResumo(page, 'Clínica Exemplo', nome);

    expect(await respostas(page).nth(3).innerText()).toBe(nome);
    expect((await lerLink(page)).parametros[0][1]).toContain(`Seu nome: ${nome}`);
  });

  test('um emoji cortado ao meio não impede o resumo nem o link', async ({ page }) => {
    await chegarAoResumo(page);
    await mudar(page, 'seu nome').click();
    // O fill não aceita meio emoji: o valor entra como um programa que cola o texto cortado.
    await campo(page).evaluate((c: HTMLTextAreaElement) => {
      c.value = 'Ana \ud83d';
      c.dispatchEvent(new Event('input', { bubbles: true }));
    });

    await enviar(page).click();

    await expect(titulo(page)).toHaveText(TITULO);
    expect(await lerLink(page)).toEqual(linkCom(MENSAGEM.replace('Seu nome: Ana', 'Seu nome: Ana \ufffd')));
  });

  test('as quatro respostas com 300 caracteres vão inteiras', async ({ page }) => {
    await page.goto('/');
    for (const letra of ['ã', 'b', 'ç', 'd']) {
      await campo(page).fill(letra.repeat(300));
      await enviar(page).click();
    }
    await pularODia(page);

    const { destino, parametros } = await lerLink(page);
    expect(destino).toBe('https://wa.me/5500000000000');
    expect(parametros[0][1]).toBe(
      [
        'Oi, vim pelo site da Floway.',
        '',
        `O que mais toma tempo: ${'ã'.repeat(300)}`,
        `Tipo de clínica: ${'b'.repeat(300)}`,
        `Clínica: ${'ç'.repeat(300)}`,
        `Seu nome: ${'d'.repeat(300)}`,
        'Preferência para conversar: Sem preferência de dia',
      ].join('\n'),
    );
  });
});

// O segundo toque cairia no que acabou de aparecer no lugar do botão de seguir.
test.describe('R-08: o toque duplo que chega ao resumo', () => {
  const seguir = (page: Page) => opcao(page, 'Continuar');
  /** Deixa o calendário, a última pergunta, pronto para o toque duplo em "Continuar". */
  async function chegarAoCalendario(page: Page) {
    await page.goto('/');
    await opcao(page, 'Confirmar consultas').click();
    await opcao(page, 'Odontologia').click();
    await campo(page).fill('Clínica Exemplo');
    await enviar(page).click();
    await campo(page).fill('Ana');
    await enviar(page).click();
    await expect(seguir(page)).toBeVisible();
    await page.waitForTimeout(400);
  }

  test('com o mouse, não abre o WhatsApp nem volta a uma pergunta', async ({ page, context }) => {
    const pedidos = await interceptarWhatsapp(context);
    await chegarAoCalendario(page);

    await seguir(page).dblclick();
    await page.waitForTimeout(300);

    await expect(titulo(page)).toHaveText(TITULO);
    expect(pedidos).toEqual([]);
    expect(context.pages()).toHaveLength(1);
  });

  // No iPhone, os dois toques chegam como cliques separados, com detail 1. O segundo cai no link.
  test('com o dedo, o segundo toque em cima do link não abre o WhatsApp', async ({ page, context }) => {
    const pedidos = await interceptarWhatsapp(context);
    await chegarAoCalendario(page);

    const abriria = await page.evaluate(() => {
      const tocar = (seletor: string) =>
        document.querySelector(seletor)?.dispatchEvent(
          new MouseEvent('click', {
            bubbles: true,
            cancelable: true,
            detail: 1,
            clientX: 100,
            clientY: 300,
          }),
        );
      tocar('#conversa .acoes .botao');
      return tocar('#conversa a.botao');
    });
    await page.waitForTimeout(300);

    await expect(titulo(page)).toHaveText(TITULO);
    expect(abriria).toBe(false);
    expect(pedidos).toEqual([]);
    expect(context.pages()).toHaveLength(1);
  });

  // O segundo toque foi barrado e conta como o último: o terceiro ainda vem na mesma sequência.
  test('com o dedo, o terceiro toque, 400 ms depois do primeiro, também não abre', async ({
    page,
    context,
  }) => {
    const pedidos = await interceptarWhatsapp(context);
    await chegarAoCalendario(page);

    const abriria = await page.evaluate(() => {
      const tocar = (seletor: string, momento: number) => {
        const toque = new MouseEvent('click', {
          bubbles: true,
          cancelable: true,
          detail: 1,
          clientX: 100,
          clientY: 300,
        });
        // O momento é fixo, para o teste não depender da carga da máquina.
        Object.defineProperty(toque, 'timeStamp', { value: performance.now() + momento });
        return document.querySelector(seletor)?.dispatchEvent(toque);
      };
      tocar('#conversa .acoes .botao', 0);
      return [tocar('#conversa a.botao', 200), tocar('#conversa a.botao', 400)];
    });
    await page.waitForTimeout(300);

    expect(abriria).toEqual([false, false]);
    expect(pedidos).toEqual([]);
    expect(context.pages()).toHaveLength(1);
  });

  test('depois de uma pausa, o toque no link abre', async ({ page, context }) => {
    await interceptarWhatsapp(context);
    await chegarAoCalendario(page);
    await seguir(page).dblclick();
    await page.waitForTimeout(500);

    const [aba] = await Promise.all([context.waitForEvent('page'), link(page).click()]);

    expect(aba.url()).toMatch(/^(about:blank|https:\/\/wa\.me\/5500000000000\?text=)/);
  });
});

test.describe('R-08: mudar pelo resumo', () => {
  test('mudar uma resposta mantém as outras e atualiza o resumo e o link', async ({ page }) => {
    await chegarAoResumo(page);

    await mudar(page, 'o que mais toma tempo').click();
    await expect(titulo(page)).toHaveText('O que mais toma tempo da recepção hoje?');
    await expect(titulo(page)).toBeFocused();
    await expect(link(page)).toHaveCount(0);
    await opcao(page, 'Organizar a agenda').click();

    await expect(titulo(page)).toHaveText(TITULO);
    await expect(titulo(page)).toBeFocused();
    await expect(respostas(page)).toHaveText([
      'Organizar a agenda',
      'Odontologia',
      'Clínica Exemplo',
      'Ana',
      'Sem preferência de dia',
    ]);
    expect(await lerLink(page)).toEqual(
      linkCom(MENSAGEM.replace('Confirmar consultas', 'Organizar a agenda')),
    );
  });

  test('ao mudar uma resposta escrita, o campo traz o que estava no resumo', async ({ page }) => {
    await chegarAoResumo(page);

    await mudar(page, 'clínica').click();

    await expect(campo(page)).toHaveValue('Clínica Exemplo');
  });
});

test.describe('R-08: copiar', () => {
  /**
   * Guarda cada texto por que a região viva passa. Para o leitor de tela ler de novo o mesmo recado, ela se
   * esvazia antes. Se a região sai da página e volta, o leitor pode repetir o texto ou perdê-lo, e isso também
   * fica guardado.
   */
  const ouvirRecados = (page: Page) =>
    recado(page).evaluate((el) => {
      const janela = window as unknown as { lidos: string[] };
      janela.lidos = [];
      new MutationObserver((mudancas) => {
        if (mudancas.some((m) => [...m.removedNodes].includes(el))) janela.lidos.push('a região saiu');
        if (mudancas.some((m) => m.target === el)) janela.lidos.push(el.textContent);
      }).observe(document.body, { childList: true, subtree: true });
    });
  const lidos = (page: Page) => page.evaluate(() => (window as unknown as { lidos: string[] }).lidos);

  test.describe('com a área de transferência', () => {
    test.use({ permissions: ['clipboard-read', 'clipboard-write'] });
    const copiado = (page: Page) => page.evaluate(() => navigator.clipboard.readText());

    test('"Copiar mensagem" copia o mesmo texto do link e confirma na tela', async ({ page }) => {
      await chegarAoResumo(page, 'Clínica & Cia', 'Conceição\nda recepção 😀');

      await copiar(page).click();

      await expect(recado(page)).toHaveText('Mensagem copiada.');
      expect(await copiado(page)).toBe((await lerLink(page)).parametros[0][1]);
      await expect(textoParaSelecionar(page)).toHaveCount(0);
    });

    test('depois de mudar uma resposta, copiar de novo leva a mensagem nova', async ({ page }) => {
      await chegarAoResumo(page);
      await copiar(page).click();
      await expect(recado(page)).toHaveText('Mensagem copiada.');

      await mudar(page, 'seu nome').click();
      await campo(page).fill('Bia');
      await enviar(page).click();
      await expect(recado(page)).toBeEmpty();
      await copiar(page).click();

      await expect(recado(page)).toHaveText('Mensagem copiada.');
      expect(await copiado(page)).toBe(MENSAGEM.replace('Seu nome: Ana', 'Seu nome: Bia'));
    });

    test('a confirmação é lida uma vez a cada cópia, e o foco fica no botão', async ({ page }) => {
      await chegarAoResumo(page);
      await ouvirRecados(page);

      await copiar(page).focus();
      await page.keyboard.press('Enter');
      await expect(recado(page)).toHaveText('Mensagem copiada.');
      expect(await lidos(page)).toEqual(['Mensagem copiada.']);
      await page.keyboard.press('Enter');

      await expect.poll(() => lidos(page)).toEqual(['Mensagem copiada.', '', 'Mensagem copiada.']);
      await expect(copiar(page)).toBeFocused();
      await expect(cartao(page).locator('[aria-live], [role="alert"], [role="status"]')).toHaveCount(1);
    });

    test('sem o toque em "Copiar mensagem", nada é copiado', async ({ page }) => {
      await page.goto('/');
      await page.evaluate(() => navigator.clipboard.writeText('o que a pessoa tinha copiado'));

      await chegarAoResumo(page);

      expect(await copiado(page)).toBe('o que a pessoa tinha copiado');
    });
  });

  // Sem a permissão, o Chromium dos testes recusa a cópia de verdade, com NotAllowedError.
  test('se a cópia é recusada, a tela mostra a mensagem inteira, para selecionar', async ({ page }) => {
    await chegarAoResumo(page);

    await copiar(page).click();

    await expect(recado(page)).toHaveText('Não deu para copiar. Selecione o texto abaixo.');
    await expect(textoParaSelecionar(page)).toHaveValue(MENSAGEM);
    await expect(textoParaSelecionar(page)).toHaveAttribute('readonly', '');
    expect(await textoParaSelecionar(page).evaluate((c) => c.scrollHeight - c.clientHeight)).toBe(0);
    await expect(copiar(page)).toBeFocused();
  });

  test('num navegador sem área de transferência, a tela também mostra a mensagem', async ({ page }) => {
    await page.addInitScript(() => Object.defineProperty(navigator, 'clipboard', { value: undefined }));
    await chegarAoResumo(page);

    await copiar(page).click();

    await expect(textoParaSelecionar(page)).toHaveValue(MENSAGEM);
  });

  // Sem a área de transferência, a falha é imediata. Se o recado se esvaziasse e voltasse na mesma tarefa, nenhum
  // quadro mostraria o vazio, e o leitor de tela poderia não perceber que ele mudou.
  test('num navegador sem área de transferência, o recado fica vazio por um instante antes de voltar', async ({
    page,
  }) => {
    await page.addInitScript(() => Object.defineProperty(navigator, 'clipboard', { value: undefined }));
    await chegarAoResumo(page);
    await copiar(page).focus();
    await page.keyboard.press('Enter');
    await expect(textoParaSelecionar(page)).toBeVisible();
    await recado(page).evaluate((el) => {
      const janela = window as unknown as { quadros: string[] };
      janela.quadros = [el.textContent];
      const olhar = () => {
        if (janela.quadros.at(-1) !== el.textContent) janela.quadros.push(el.textContent);
        requestAnimationFrame(olhar);
      };
      requestAnimationFrame(olhar);
    });

    await page.keyboard.press('Enter');

    await expect
      .poll(() => page.evaluate(() => (window as unknown as { quadros: string[] }).quadros))
      .toEqual([
        'Não deu para copiar. Selecione o texto abaixo.',
        '',
        'Não deu para copiar. Selecione o texto abaixo.',
      ]);
  });

  test('com duas cópias pendentes, vale só o resultado da última', async ({ page }) => {
    await page.addInitScript(() => {
      const janela = window as unknown as { terminarAPrimeira: () => void };
      let vezes = 0;
      navigator.clipboard.writeText = () =>
        vezes++ === 0
          ? new Promise((ok) => {
              janela.terminarAPrimeira = ok;
            })
          : Promise.reject(new DOMException('recusado', 'NotAllowedError'));
    });
    await chegarAoResumo(page);
    await copiar(page).focus();
    await page.keyboard.press('Enter');
    await page.keyboard.press('Enter');
    await expect(textoParaSelecionar(page)).toBeVisible();

    await page.evaluate(() => (window as unknown as { terminarAPrimeira: () => void }).terminarAPrimeira());
    await page.waitForTimeout(500);

    await expect(recado(page)).toHaveText('Não deu para copiar. Selecione o texto abaixo.');
    await expect(textoParaSelecionar(page)).toHaveCount(1);
  });

  test('pelo teclado, o texto mostrado é o próximo Tab e pode ser todo selecionado', async ({ page }) => {
    await chegarAoResumo(page);
    await copiar(page).focus();
    await page.keyboard.press('Enter');
    await expect(textoParaSelecionar(page)).toBeVisible();

    await page.keyboard.press('Tab');
    await expect(textoParaSelecionar(page)).toBeFocused();
    await page.keyboard.press('ControlOrMeta+a');

    expect(
      await textoParaSelecionar(page).evaluate((c: HTMLTextAreaElement) =>
        c.value.slice(c.selectionStart, c.selectionEnd),
      ),
    ).toBe(MENSAGEM);
  });

  test('recusada duas vezes, o recado é lido a cada vez, e a mensagem aparece uma vez só', async ({
    page,
  }) => {
    await chegarAoResumo(page);
    await ouvirRecados(page);

    await copiar(page).focus();
    await page.keyboard.press('Enter');
    await expect(textoParaSelecionar(page)).toBeVisible();
    await page.keyboard.press('Enter');

    await expect
      .poll(() => lidos(page))
      .toEqual([
        'Não deu para copiar. Selecione o texto abaixo.',
        '',
        'Não deu para copiar. Selecione o texto abaixo.',
      ]);
    await expect(textoParaSelecionar(page)).toHaveCount(1);
  });

  test('se a segunda tentativa copia, o texto para selecionar sai', async ({ page }) => {
    await page.addInitScript(() => {
      let vezes = 0;
      navigator.clipboard.writeText = () =>
        vezes++ === 0 ? Promise.reject(new DOMException('recusado', 'NotAllowedError')) : Promise.resolve();
    });
    await chegarAoResumo(page);
    await copiar(page).focus();
    await page.keyboard.press('Enter');
    await expect(textoParaSelecionar(page)).toBeVisible();

    await page.keyboard.press('Enter');

    await expect(recado(page)).toHaveText('Mensagem copiada.');
    await expect(textoParaSelecionar(page)).toHaveCount(0);
  });

  test('o texto para selecionar não é lido pelo corretor nem guardado com a sessão', async ({ page }) => {
    await chegarAoResumo(page);

    await copiar(page).click();

    await expect(textoParaSelecionar(page)).toHaveAttribute('spellcheck', 'false');
    await expect(textoParaSelecionar(page)).toHaveAttribute('writingsuggestions', 'false');
    await expect(textoParaSelecionar(page)).toHaveAttribute('autocomplete', 'off');
  });
});
