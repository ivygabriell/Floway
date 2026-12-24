// R-06: as quatro perguntas da conversa, por toque e por teclado (issue #9). O que a pessoa escreve aparece só
// como texto. O fim, com a mensagem e o WhatsApp: conversa-resumo.spec.ts. Sem JavaScript:
// conversa-sem-codigo.spec.ts. As medidas, o contraste e o axe: conversa-tela.spec.ts. O que não pode sair da
// página: privacidade.spec.ts.
import { expect, type Page, test } from '@playwright/test';

test.use({ reducedMotion: 'reduce' });

const cartao = (page: Page) => page.locator('#conversa .chat');
const pergunta = (page: Page) => cartao(page).getByRole('heading');
const campo = (page: Page) => cartao(page).getByRole('textbox', { name: 'Escreva a sua resposta' });
const opcao = (page: Page, nome: string) => cartao(page).getByRole('button', { name: nome, exact: true });
const enviar = (page: Page) => cartao(page).getByRole('button', { name: 'Enviar resposta' });
const mudar = (page: Page, nome: string) =>
  cartao(page).getByRole('button', { name: `Mudar resposta: ${nome}`, exact: true });
const aviso = (page: Page) => cartao(page).getByRole('alert');
/** Os textos das respostas dadas, como estão na página, com as quebras de linha. */
const dadas = (page: Page) => cartao(page).locator('.dadas .balao');
/** Os textos das respostas no resumo do fim. A última é a do calendário (conversa-dia.spec.ts). */
const resumidas = (page: Page) => cartao(page).locator('.resumo dd:not(:has(button))');

const PERGUNTAS = {
  dor: 'O que mais toma tempo da recepção hoje?',
  tipo: 'A sua clínica é de quê?',
  clinica: 'Qual é o nome da clínica?',
  nome: 'Como você se chama?',
  dia: 'Que dia fica melhor para a gente conversar?',
};
const FIM = 'Confira a sua mensagem';

/** Segue pelo calendário sem escolher um dia. */
async function pularODia(page: Page) {
  await expect(pergunta(page)).toHaveText(PERGUNTAS.dia);
  // A pausa de uma pessoa: perto do toque em "Enviar", este contaria como toque duplo.
  await page.waitForTimeout(400);
  await opcao(page, 'Seguir sem escolher').click();
}

const SEM_DIA = 'Sem preferência de dia';

/** Responde às quatro perguntas, duas opções e dois textos, e segue sem escolher o dia. */
async function responderTudo(page: Page) {
  await opcao(page, 'Confirmar consultas').click();
  await opcao(page, 'Odontologia').click();
  await campo(page).fill('Clínica Exemplo');
  await enviar(page).click();
  await campo(page).fill('Ana');
  await enviar(page).click();
  await pularODia(page);
  await expect(pergunta(page)).toHaveText(FIM);
}

test.describe('R-06: o caminho inteiro', () => {
  test('a conversa começa pela primeira pergunta, com as opções e o campo', async ({ page }) => {
    await page.goto('/');

    await expect(cartao(page)).toMatchAriaSnapshot(`
      - paragraph: Floway
      - heading "O que mais toma tempo da recepção hoje?" [level=3]
      - group "O que mais toma tempo da recepção hoje?":
        - button "Confirmar consultas"
        - button "Responder mensagens"
        - button "Organizar a agenda"
        - button "Outra coisa"
      - text: Escreva a sua resposta
      - textbox "Escreva a sua resposta"
      - button "Enviar resposta"
      - alert
      - paragraph: Enter envia. Shift + Enter quebra a linha.
    `);
  });

  test('ao abrir, a conversa não puxa o foco para ela', async ({ page }) => {
    await page.goto('/');
    await expect(pergunta(page)).toHaveText(PERGUNTAS.dor);

    expect(await page.evaluate(() => document.activeElement?.tagName)).toBe('BODY');
    expect(await page.evaluate(() => scrollY)).toBe(0);
  });

  test('só com o teclado, as quatro perguntas são respondidas', async ({ page }) => {
    await page.goto('/');
    await page.locator('#t-conversa').focus();

    await page.keyboard.press('Tab');
    await expect(opcao(page, 'Confirmar consultas')).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(pergunta(page)).toHaveText(PERGUNTAS.tipo);
    await page.keyboard.press('Tab');
    await page.keyboard.press('Tab');
    await expect(opcao(page, 'Estética')).toBeFocused();
    await page.keyboard.press('Space');
    await expect(pergunta(page)).toHaveText(PERGUNTAS.clinica);
    await page.keyboard.press('Tab');
    await page.keyboard.type('Clínica Exemplo');
    await page.keyboard.press('Enter');
    await expect(pergunta(page)).toHaveText(PERGUNTAS.nome);
    await page.keyboard.press('Tab');
    await page.keyboard.type('Ana');
    await page.keyboard.press('Tab');
    await expect(enviar(page)).toBeFocused();
    await page.keyboard.press('Enter');

    await expect(pergunta(page)).toHaveText(PERGUNTAS.dia);
    await expect(dadas(page)).toHaveText(['Confirmar consultas', 'Estética', 'Clínica Exemplo', 'Ana']);
  });

  test('a primeira pergunta também pode ser respondida escrevendo', async ({ page }) => {
    await page.goto('/');

    await campo(page).fill('Remarcar quem faltou');
    await enviar(page).click();

    await expect(pergunta(page)).toHaveText(PERGUNTAS.tipo);
    await expect(dadas(page)).toHaveText(['Remarcar quem faltou']);
  });

  test('a cada resposta, o foco vai para a pergunta nova, que tem nome', async ({ page }) => {
    await page.goto('/');

    await opcao(page, 'Outra coisa').click();

    await expect(cartao(page).getByRole('heading', { name: PERGUNTAS.tipo, level: 3 })).toBeFocused();
  });

  test('recarregar a página apaga as respostas', async ({ page }) => {
    await page.goto('/');
    await responderTudo(page);

    await page.reload();

    await expect(pergunta(page)).toHaveText(PERGUNTAS.dor);
    await expect(dadas(page)).toHaveCount(0);
    await expect(resumidas(page)).toHaveCount(0);
  });

  test('nenhum texto da conversa sugere IA ou alguém respondendo ao vivo', async ({ page }) => {
    await page.goto('/');
    const inicio = await page.locator('#conversa').innerText();
    await responderTudo(page);
    const fim = await page.locator('#conversa').innerText();

    expect(`${inicio} ${fim}`).not.toMatch(
      /\bIA\b|inteligência|assistente|robô|\bbot\b|on-?line|ao vivo|digitando|atendente|enviad[ao]/i,
    );
  });
});

test.describe('R-06: mudar uma resposta', () => {
  test('mudar a primeira resposta mantém as outras três', async ({ page }) => {
    await page.goto('/');
    await responderTudo(page);

    await opcao(page, 'Mudar o que mais toma tempo').click();
    await expect(pergunta(page)).toHaveText(PERGUNTAS.dor);
    await expect(pergunta(page)).toBeFocused();
    await expect(dadas(page)).toHaveText(['Odontologia', 'Clínica Exemplo', 'Ana', SEM_DIA]);
    await opcao(page, 'Organizar a agenda').click();

    await expect(pergunta(page)).toHaveText(FIM);
    await expect(resumidas(page)).toHaveText([
      'Organizar a agenda',
      'Odontologia',
      'Clínica Exemplo',
      'Ana',
      SEM_DIA,
    ]);
  });

  test('cada resposta dada tem o seu botão, com o nome do que muda', async ({ page }) => {
    await page.goto('/');
    await opcao(page, 'Confirmar consultas').click();
    await opcao(page, 'Odontologia').click();
    await campo(page).fill('Clínica Exemplo');
    await enviar(page).click();

    await expect(cartao(page).getByRole('list', { name: 'As suas respostas' })).toMatchAriaSnapshot(`
      - list "As suas respostas":
        - listitem:
          - text: Confirmar consultas
          - 'button "Mudar resposta: O que mais toma tempo"'
        - listitem:
          - text: Odontologia
          - 'button "Mudar resposta: Tipo de clínica"'
        - listitem:
          - text: Clínica Exemplo
          - 'button "Mudar resposta: Clínica"'
    `);
  });

  test('ao mudar uma resposta de tocar, a opção de agora aparece escolhida', async ({ page }) => {
    await page.goto('/');
    await opcao(page, 'Responder mensagens').click();

    await mudar(page, 'O que mais toma tempo').click();

    await expect(opcao(page, 'Responder mensagens')).toHaveAttribute('aria-pressed', 'true');
    await expect(opcao(page, 'Outra coisa')).toHaveAttribute('aria-pressed', 'false');
    await expect(campo(page)).toHaveValue('');
  });

  test('ao responder pela primeira vez, nenhuma opção se diz escolhida ou não', async ({ page }) => {
    await page.goto('/');

    await expect(cartao(page).locator('[aria-pressed]')).toHaveCount(0);
  });

  test('ao mudar uma resposta escrita, o campo traz o que a pessoa escreveu', async ({ page }) => {
    await page.goto('/');
    await opcao(page, 'Confirmar consultas').click();
    await opcao(page, 'Odontologia').click();
    await campo(page).fill('Clínica Exemplo');
    await enviar(page).click();

    await mudar(page, 'Clínica').click();

    await expect(campo(page)).toHaveValue('Clínica Exemplo');
  });

  test('o texto que a pessoa trocou por uma opção não volta ao campo', async ({ page }) => {
    await page.goto('/');
    await campo(page).fill('Remarcar quem fal');
    await opcao(page, 'Outra coisa').click();

    await mudar(page, 'O que mais toma tempo').click();

    await expect(opcao(page, 'Outra coisa')).toHaveAttribute('aria-pressed', 'true');
    await expect(campo(page)).toHaveValue('');
  });

  test('no meio da conversa, mudar volta depois para a pergunta em que a pessoa estava', async ({ page }) => {
    await page.goto('/');
    await opcao(page, 'Outra coisa').click();
    await opcao(page, 'As duas').click();

    await mudar(page, 'O que mais toma tempo').click();
    await opcao(page, 'Organizar a agenda').click();

    await expect(pergunta(page)).toHaveText(PERGUNTAS.clinica);
    await expect(dadas(page)).toHaveText(['Organizar a agenda', 'As duas']);
  });

  test('o texto ainda não enviado não se perde quando a pessoa muda outra resposta', async ({ page }) => {
    await page.goto('/');
    await opcao(page, 'Outra coisa').click();
    await opcao(page, 'As duas').click();
    await campo(page).fill('Clínica pela met');

    await mudar(page, 'Tipo de clínica').click();
    await opcao(page, 'Estética').click();

    await expect(pergunta(page)).toHaveText(PERGUNTAS.clinica);
    await expect(campo(page)).toHaveValue('Clínica pela met');
  });
});

test.describe('R-06: os erros', () => {
  test('enviar vazio avisa para escrever ou tocar, e a pergunta continua', async ({ page }) => {
    await page.goto('/');

    await enviar(page).click();

    await expect(aviso(page)).toHaveText('Escreva uma resposta ou toque numa opção.');
    await expect(pergunta(page)).toHaveText(PERGUNTAS.dor);
    await expect(campo(page)).toHaveAttribute('aria-invalid', 'true');
    await expect(campo(page)).toHaveAccessibleDescription(/^Escreva uma resposta ou toque numa opção\./);
  });

  test('só espaços e quebras de linha contam como vazio', async ({ page }) => {
    await page.goto('/');

    await campo(page).fill('  \n ');
    await enviar(page).click();

    await expect(aviso(page)).toHaveText('Escreva uma resposta ou toque numa opção.');
  });

  test('numa pergunta sem opções, o aviso não fala em opção', async ({ page }) => {
    await page.goto('/');
    await opcao(page, 'Outra coisa').click();
    await opcao(page, 'Outra').click();

    await enviar(page).click();

    await expect(aviso(page)).toHaveText('Escreva uma resposta para seguir.');
  });

  test('o aviso de vazio some quando a pessoa começa a escrever', async ({ page }) => {
    await page.goto('/');
    await enviar(page).click();
    await expect(aviso(page)).not.toBeEmpty();

    await campo(page).pressSequentially('R');

    await expect(aviso(page)).toBeEmpty();
    await expect(campo(page)).not.toHaveAttribute('aria-invalid');
  });

  // Uma região viva só com o texto, e o foco parado no botão: se ele fosse ao campo, a descrição do campo
  // repetiria o aviso.
  test('o aviso de vazio é anunciado uma vez só', async ({ page }) => {
    await page.goto('/');

    await enviar(page).click();

    await expect(aviso(page)).toHaveCount(1);
    await expect(aviso(page)).toHaveAttribute('aria-live', 'assertive');
    await expect(
      cartao(page).locator('[aria-live], [role="alert"], [role="status"], [role="log"]'),
    ).toHaveCount(1);
    await expect(enviar(page)).toBeFocused();
  });

  test('segurar o Enter no campo vazio não repete o aviso', async ({ page }) => {
    await page.goto('/');
    await campo(page).focus();
    await aviso(page).evaluate((el) => {
      const janela = window as unknown as { avisos: number };
      janela.avisos = 0;
      new MutationObserver(() => {
        if (el.textContent) janela.avisos++;
      }).observe(el, { childList: true });
    });

    await page.keyboard.down('Enter');
    await page.keyboard.down('Enter');
    await page.keyboard.down('Enter');
    await page.keyboard.up('Enter');

    await expect(aviso(page)).toHaveText('Escreva uma resposta ou toque numa opção.');
    expect(await page.evaluate(() => (window as unknown as { avisos: number }).avisos)).toBe(1);
    await expect(campo(page)).toHaveValue('');
  });

  test('o texto acima do limite que volta ao campo volta com o aviso', async ({ page }) => {
    await page.goto('/');
    await opcao(page, 'Outra coisa').click();
    await campo(page).fill('a'.repeat(350));

    await mudar(page, 'O que mais toma tempo').click();
    await opcao(page, 'Organizar a agenda').click();

    await expect(campo(page)).toHaveValue('a'.repeat(350));
    await expect(aviso(page)).toHaveText('São até 300 caracteres. Você escreveu 350.');
    await expect(campo(page)).toHaveAttribute('aria-invalid', 'true');
  });

  test('300 caracteres passam inteiros', async ({ page }) => {
    await page.goto('/');

    await campo(page).fill('a'.repeat(300));
    await expect(aviso(page)).toBeEmpty();
    await enviar(page).click();

    await expect(pergunta(page)).toHaveText(PERGUNTAS.tipo);
    await expect(dadas(page)).toHaveText(['a'.repeat(300)]);
  });

  test('com 301 caracteres, o campo avisa o limite, não corta e não envia', async ({ page }) => {
    await page.goto('/');

    await campo(page).fill('a'.repeat(301));
    await expect(aviso(page)).toHaveText('São até 300 caracteres. Você escreveu 301.');
    await enviar(page).click();

    await expect(aviso(page)).toHaveText('São até 300 caracteres. Você escreveu 301.');
    await expect(pergunta(page)).toHaveText(PERGUNTAS.dor);
    await expect(campo(page)).toHaveValue('a'.repeat(301));
    await expect(campo(page)).toHaveAttribute('aria-invalid', 'true');
  });

  test('acima do limite, a conta acompanha cada tecla, e o leitor de tela só ouve a primeira', async ({
    page,
  }) => {
    await page.goto('/');
    await campo(page).fill('a'.repeat(300));

    await campo(page).press('End');
    await campo(page).pressSequentially('b');
    await expect(aviso(page)).toHaveAttribute('aria-live', 'assertive');
    await campo(page).pressSequentially('c');

    await expect(aviso(page)).toHaveText('São até 300 caracteres. Você escreveu 302.');
    await expect(aviso(page)).toHaveAttribute('aria-live', 'off');
  });

  test('o aviso de limite é anunciado mesmo quando o de vazio estava na tela', async ({ page }) => {
    await page.goto('/');
    await enviar(page).click();

    await campo(page).fill('a'.repeat(301));

    await expect(aviso(page)).toHaveText('São até 300 caracteres. Você escreveu 301.');
    await expect(aviso(page)).toHaveAttribute('aria-live', 'assertive');
  });

  test('caso de abuso 3: 10 mil caracteres colados ficam inteiros, com o aviso, e não são enviados', async ({
    page,
  }) => {
    await page.goto('/');

    await campo(page).fill('a'.repeat(10_000));
    await enviar(page).click();

    await expect(aviso(page)).toHaveText('São até 300 caracteres. Você escreveu 10000.');
    expect((await campo(page).inputValue()).length).toBe(10_000);
    await expect(pergunta(page)).toHaveText(PERGUNTAS.dor);
  });
});

test.describe('caso de abuso 1: o que se escreve é só texto', () => {
  const ATAQUE = '<img src=x onerror="window.invadido=1"><script>window.invadido=2</script> 😀 & "oi"';

  test('HTML e script em cada campo aparecem como texto, e nada executa', async ({ page }) => {
    const erros: string[] = [];
    page.on('console', (m) => m.type() === 'error' && erros.push(m.text()));
    page.on('dialog', (d) => erros.push(`diálogo: ${d.message()}`));
    await page.goto('/');

    await campo(page).fill(`1 ${ATAQUE}`);
    await enviar(page).click();
    await campo(page).fill(`2 ${ATAQUE}`);
    await enviar(page).click();
    await campo(page).fill(`3 ${ATAQUE}`);
    await enviar(page).click();
    await expect(dadas(page)).toHaveText([`1 ${ATAQUE}`, `2 ${ATAQUE}`, `3 ${ATAQUE}`]);
    await campo(page).fill(`4 ${ATAQUE}`);
    await enviar(page).click();
    await pularODia(page);

    await expect(resumidas(page)).toHaveText([
      `1 ${ATAQUE}`,
      `2 ${ATAQUE}`,
      `3 ${ATAQUE}`,
      `4 ${ATAQUE}`,
      SEM_DIA,
    ]);
    await expect(cartao(page).locator('img, script')).toHaveCount(0);
    expect(await page.evaluate(() => (window as unknown as { invadido?: number }).invadido)).toBeUndefined();
    expect(erros).toEqual([]);
  });

  test('ao mudar, o HTML escrito volta ao campo como texto', async ({ page }) => {
    await page.goto('/');
    await campo(page).fill(ATAQUE);
    await enviar(page).click();

    await mudar(page, 'O que mais toma tempo').click();

    await expect(campo(page)).toHaveValue(ATAQUE);
  });

  test('a quebra de linha da pessoa aparece na resposta', async ({ page }) => {
    await page.goto('/');

    await campo(page).fill('primeira\nsegunda');
    await enviar(page).click();

    expect(await dadas(page).innerText()).toBe('primeira\nsegunda');
  });
});

test.describe('R-06: o teclado no computador', () => {
  test('Enter envia', async ({ page }) => {
    await page.goto('/');
    await campo(page).fill('Remarcar');

    await campo(page).press('Enter');

    await expect(pergunta(page)).toHaveText(PERGUNTAS.tipo);
  });

  test('Shift + Enter quebra a linha e não envia', async ({ page }) => {
    await page.goto('/');
    await campo(page).pressSequentially('uma');

    await campo(page).press('Shift+Enter');
    await campo(page).pressSequentially('duas');

    await expect(campo(page)).toHaveValue('uma\nduas');
    await expect(pergunta(page)).toHaveText(PERGUNTAS.dor);
  });

  // Uma composição de verdade, pelo protocolo do Chromium: o acento ainda não foi confirmado.
  test('o Enter durante a composição de um acento não envia', async ({ page }) => {
    await page.goto('/');
    await campo(page).focus();
    const sessao = await page.context().newCDPSession(page);
    await sessao.send('Input.imeSetComposition', { text: 'clíni', selectionStart: 5, selectionEnd: 5 });

    await campo(page).evaluate((c) =>
      c.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Enter', isComposing: true, bubbles: true, cancelable: true }),
      ),
    );

    await expect(pergunta(page)).toHaveText(PERGUNTAS.dor);
    await expect(campo(page)).toHaveValue('clíni');
  });

  test('o Enter que o Safari manda no fim da composição, com o código 229, não envia', async ({ page }) => {
    await page.goto('/');
    await campo(page).fill('clínica');

    await campo(page).evaluate((c) =>
      c.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Enter', keyCode: 229, bubbles: true, cancelable: true }),
      ),
    );

    await expect(pergunta(page)).toHaveText(PERGUNTAS.dor);
  });
});

// O segundo clique cairia no que acabou de aparecer no mesmo lugar.
test.describe('R-06: o clique duplo', () => {
  test('numa opção, responde só à pergunta dela', async ({ page }) => {
    await page.goto('/');
    const caixa = await opcao(page, 'Outra coisa').boundingBox();
    if (!caixa) throw new Error('a opção não está na página');

    await opcao(page, 'Outra coisa').dblclick({ position: { x: caixa.width / 2, y: caixa.height - 2 } });

    await expect(pergunta(page)).toHaveText(PERGUNTAS.tipo);
    await expect(dadas(page)).toHaveText(['Outra coisa']);
  });

  // No iPhone, cada toque de um toque duplo chega como um clique separado, sempre com detail 1.
  test('dois toques seguidos no mesmo ponto, como o iPhone manda, respondem só a uma pergunta', async ({
    page,
  }) => {
    await page.goto('/');

    await page.evaluate(() => {
      const tocar = (alvo: Element, x: number, y: number) =>
        alvo.dispatchEvent(
          new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1, clientX: x, clientY: y }),
        );
      const primeira = document.querySelectorAll('#conversa .chip')[0];
      tocar(primeira, 100, 300);
      const segunda = document.querySelectorAll('#conversa .chip')[0];
      tocar(segunda, 103, 302);
    });

    await expect(pergunta(page)).toHaveText(PERGUNTAS.tipo);
  });

  // O primeiro toque caiu no vão entre as opções e não fez nada: o segundo é o que vale.
  test('um toque no vão não faz o toque seguinte, na opção, ser ignorado', async ({ page }) => {
    await page.goto('/');

    await page.evaluate(() => {
      const tocar = (alvo: Element | null, x: number, y: number) =>
        alvo?.dispatchEvent(
          new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1, clientX: x, clientY: y }),
        );
      tocar(document.querySelector('#conversa .chips'), 100, 300);
      tocar(document.querySelector('#conversa .chip'), 103, 302);
    });

    await expect(pergunta(page)).toHaveText(PERGUNTAS.tipo);
  });

  test('no mouse, o segundo clique de um duplo vale se o primeiro caiu no vão', async ({ page }) => {
    await page.goto('/');

    await page.evaluate(() => {
      const clicar = (alvo: Element | null, detail: number) =>
        alvo?.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail }));
      clicar(document.querySelector('#conversa .chips'), 1);
      clicar(document.querySelector('#conversa .chip'), 2);
    });

    await expect(pergunta(page)).toHaveText(PERGUNTAS.tipo);
  });

  test('três cliques seguidos numa opção respondem só à pergunta dela', async ({ page }) => {
    await page.goto('/');
    await opcao(page, 'Outra coisa').scrollIntoViewIfNeeded();
    const caixa = await opcao(page, 'Outra coisa').boundingBox();
    if (!caixa) throw new Error('a opção não está na página');

    await page.mouse.click(caixa.x + caixa.width / 2, caixa.y + caixa.height - 2, { clickCount: 3 });

    await expect(dadas(page)).toHaveText(['Outra coisa']);
  });

  test('em "Enviar resposta", não acusa vazia a pergunta seguinte', async ({ page }) => {
    await page.goto('/');
    await campo(page).fill('Remarcar');

    await enviar(page).dblclick();

    await expect(pergunta(page)).toHaveText(PERGUNTAS.tipo);
    await expect(aviso(page)).toBeEmpty();
  });
});

test.describe('num celular, com toque', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test('R-06: só com o toque, as quatro perguntas são respondidas', async ({ page }) => {
    await page.goto('/');

    await opcao(page, 'Responder mensagens').tap();
    await opcao(page, 'As duas').tap();
    await campo(page).tap();
    await campo(page).fill('Clínica Exemplo');
    await enviar(page).tap();
    await campo(page).tap();
    await campo(page).fill('Ana');
    await enviar(page).tap();

    await expect(pergunta(page)).toHaveText(PERGUNTAS.dia);
    await expect(dadas(page)).toHaveText(['Responder mensagens', 'As duas', 'Clínica Exemplo', 'Ana']);
  });

  test('R-06: o Enter quebra a linha, e a ajuda do teclado não aparece', async ({ page }) => {
    await page.goto('/');
    await campo(page).pressSequentially('uma');

    await campo(page).press('Enter');
    await campo(page).pressSequentially('duas');

    await expect(campo(page)).toHaveValue('uma\nduas');
    await expect(pergunta(page)).toHaveText(PERGUNTAS.dor);
    await expect(cartao(page).getByText('Enter envia.')).toHaveCount(0);
  });

  test('R-06: enviar vazio não abre o teclado por cima das opções', async ({ page }) => {
    await page.goto('/');

    await enviar(page).tap();

    await expect(aviso(page)).toHaveText('Escreva uma resposta ou toque numa opção.');
    await expect(campo(page)).not.toBeFocused();
  });
});
