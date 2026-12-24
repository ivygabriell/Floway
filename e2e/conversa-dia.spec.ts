// R-07: a última pergunta da conversa, o dia preferido, no calendário (issue #17). A data é fixa em todo teste.
// As medidas, o contraste e o axe: conversa-tela.spec.ts. O que não pode sair da página: privacidade.spec.ts.
import { type BrowserContext, expect, type Page, test } from '@playwright/test';

test.use({ reducedMotion: 'reduce' });

const cartao = (page: Page) => page.locator('#conversa .chat');
const titulo = (page: Page) => cartao(page).getByRole('heading');
const campo = (page: Page) => cartao(page).getByRole('textbox', { name: 'Escreva a sua resposta' });
const botao = (page: Page, nome: string) => cartao(page).getByRole('button', { name: nome, exact: true });
const enviar = (page: Page) => botao(page, 'Enviar resposta');
const grade = (page: Page) => cartao(page).getByRole('grid');
const dia = (page: Page, nome: string) => grade(page).getByRole('gridcell', { name: nome, exact: true });
const periodo = (page: Page, nome: string) => cartao(page).getByRole('radio', { name: nome, exact: true });
const mes = (page: Page) => cartao(page).locator('#conversa-mes');
const aviso = (page: Page) => cartao(page).getByRole('alert');
const link = (page: Page) => cartao(page).getByRole('link', { name: 'Abrir no WhatsApp' });
const preferencia = (page: Page) => cartao(page).locator('.resumo dd:not(:has(button))').nth(4);
const escolhidos = (page: Page) => grade(page).locator('[aria-selected="true"]');

const PERGUNTA = 'Que dia fica melhor para a gente conversar?';
const FIM = 'Confira a sua mensagem';
const VENCIDO = 'O dia que você escolheu não está mais disponível. Escolha outro ou siga sem escolher.';
const TERCA = '2026-12-22T12:00:00-03:00';
const SEG_28 = 'segunda-feira, 28 de dezembro de 2026';

/** Abre a página no momento dado e responde às quatro primeiras perguntas. */
async function chegarAoDia(page: Page, momento = TERCA) {
  await page.clock.setFixedTime(new Date(momento));
  await page.goto('/');
  await botao(page, 'Confirmar consultas').click();
  await botao(page, 'Odontologia').click();
  await campo(page).fill('Clínica Exemplo');
  await enviar(page).click();
  await campo(page).fill('Ana');
  await enviar(page).click();
  await expect(titulo(page)).toHaveText(PERGUNTA);
  // A pausa de uma pessoa: perto do toque em "Enviar", o próximo contaria como toque duplo.
  await page.waitForTimeout(400);
}

/** A última linha da mensagem que o link leva. */
const naMensagem = async (page: Page) =>
  new URL((await link(page).getAttribute('href')) ?? '').searchParams.get('text')?.split('\n').at(-1);

/** Os dias que podem ser escolhidos no mês à vista, como a tela os mostra. */
const permitidos = (page: Page) => grade(page).locator('td[data-dia]:not([aria-disabled])').allInnerTexts();

/** Responde no lugar do WhatsApp e guarda cada pedido que iria para ele. */
async function interceptarWhatsapp(context: BrowserContext) {
  const pedidos: string[] = [];
  await context.route(/^https?:\/\/(?!localhost)/, async (rota) => {
    pedidos.push(rota.request().url());
    await rota.fulfill({ contentType: 'text/html', body: '<title>no lugar do WhatsApp</title>' });
  });
  return pedidos;
}

test.describe('R-07: a pergunta', () => {
  test('é a quinta, com o calendário, o período, a frase da preferência e os dois botões', async ({
    page,
  }) => {
    await chegarAoDia(page);

    await expect(cartao(page).locator('.pergunta')).toMatchAriaSnapshot(`
      - paragraph: Floway
      - heading "Que dia fica melhor para a gente conversar?" [level=3]
      - alert
      - button "Mês anterior" [disabled]
      - paragraph: Dezembro de 2026
      - button "Próximo mês"
      - grid "Dezembro de 2026"
      - group "Período":
        - text: Período
        - radio "Manhã"
        - text: Manhã
        - radio "Tarde"
        - text: Tarde
        - radio "Tanto faz"
        - text: Tanto faz
      - paragraph: É só a sua preferência. A gente combina o horário no WhatsApp.
      - button "Continuar"
      - button "Seguir sem escolher"
    `);
    await expect(titulo(page)).toBeFocused();
    await expect(cartao(page).locator('.dadas .balao')).toHaveText([
      'Confirmar consultas',
      'Odontologia',
      'Clínica Exemplo',
      'Ana',
    ]);
  });

  test('nada na tela parece uma reserva', async ({ page }) => {
    await chegarAoDia(page);
    await dia(page, SEG_28).click();
    await periodo(page, 'Tarde').check();
    const noCalendario = await cartao(page).innerText();
    await botao(page, 'Continuar').click();
    await expect(titulo(page)).toHaveText(FIM);

    expect(`${noCalendario} ${await cartao(page).innerText()}`).not.toMatch(
      /reserv|agendad|marcad|confirmad|horário marcado|vaga/i,
    );
  });

  test('as colunas têm o nome do dia da semana para o leitor de tela', async ({ page }) => {
    await chegarAoDia(page);

    expect(
      await grade(page)
        .locator('th')
        .evaluateAll((ths) => ths.map((t) => t.getAttribute('abbr'))),
    ).toEqual(['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado']);
  });
});

test.describe('R-07: os dias que podem', () => {
  test('numa terça, vão de quarta até a sexta antes dos 60 dias, sem fim de semana', async ({ page }) => {
    await chegarAoDia(page);

    expect(await permitidos(page)).toEqual(['23', '24', '25', '28', '29', '30', '31']);
    await botao(page, 'Próximo mês').click();
    await botao(page, 'Próximo mês').click();
    await expect(mes(page)).toHaveText('Fevereiro de 2027');
    expect((await permitidos(page)).at(-1)).toBe('19');
    await expect(botao(page, 'Próximo mês')).toHaveAttribute('aria-disabled', 'true');
  });

  test('na sexta, no sábado e no domingo, o primeiro é a segunda', async ({ page }) => {
    await chegarAoDia(page, '2026-12-18T12:00:00-03:00');
    expect((await permitidos(page))[0]).toBe('21');
    await chegarAoDia(page, '2026-12-19T12:00:00-03:00');
    expect((await permitidos(page))[0]).toBe('21');
    await chegarAoDia(page, '2026-12-20T12:00:00-03:00');
    expect((await permitidos(page))[0]).toBe('21');
  });

  test('em 31 de dezembro, o calendário abre em janeiro', async ({ page }) => {
    await chegarAoDia(page, '2026-12-31T12:00:00-03:00');

    await expect(mes(page)).toHaveText('Janeiro de 2027');
    expect((await permitidos(page))[0]).toBe('1');
    await expect(botao(page, 'Mês anterior')).toHaveAttribute('aria-disabled', 'true');
  });

  test('em 28 de fevereiro de ano bissexto, o primeiro é o dia 29', async ({ page }) => {
    await chegarAoDia(page, '2028-02-28T12:00:00-03:00');

    await dia(page, 'terça-feira, 29 de fevereiro de 2028').click();
    await botao(page, 'Continuar').click();

    await expect(preferencia(page)).toHaveText('terça-feira, 29 de fevereiro');
  });

  test('às 23 h em São Paulo, o dia ainda não virou', async ({ page }) => {
    await chegarAoDia(page, '2026-12-22T23:00:00-03:00');

    await expect(dia(page, 'terça-feira, 22 de dezembro de 2026')).toHaveAttribute('aria-current', 'date');
    expect((await permitidos(page))[0]).toBe('23');
  });

  test('um dia riscado não pode ser escolhido pelo toque', async ({ page }) => {
    await chegarAoDia(page);

    // O force toca mesmo assim: o Playwright esperaria o dia ficar disponível.
    await dia(page, 'sábado, 26 de dezembro de 2026').click({ force: true });
    await dia(page, 'terça-feira, 22 de dezembro de 2026').click({ force: true });
    await dia(page, 'segunda-feira, 21 de dezembro de 2026').click({ force: true });

    await expect(escolhidos(page)).toHaveCount(0);
    await expect(aviso(page)).toBeEmpty();
    await botao(page, 'Continuar').click();
    await expect(preferencia(page)).toHaveText('Sem preferência de dia');
  });
});

test.describe('R-07: num aparelho em Tóquio', () => {
  test.use({ timezoneId: 'Asia/Tokyo' });

  test('o dia de hoje e o que a pessoa toca são os de Tóquio, até na mensagem', async ({ page }) => {
    // 1 h da manhã do dia 23 em Tóquio; em São Paulo e em UTC ainda é dia 22.
    await chegarAoDia(page, '2026-12-22T16:00:00Z');

    await expect(dia(page, 'quarta-feira, 23 de dezembro de 2026')).toHaveAttribute('aria-current', 'date');
    expect((await permitidos(page))[0]).toBe('24');
    await dia(page, SEG_28).click();
    await botao(page, 'Continuar').click();

    expect(await naMensagem(page)).toBe('Preferência para conversar: segunda-feira, 28 de dezembro');
  });
});

test.describe('R-07: o que vai na mensagem', () => {
  test('dia e período, no resumo e no link', async ({ page }) => {
    await chegarAoDia(page);

    await dia(page, SEG_28).click();
    await periodo(page, 'Tarde').check();
    await botao(page, 'Continuar').click();

    await expect(titulo(page)).toHaveText(FIM);
    await expect(preferencia(page)).toHaveText('segunda-feira, 28 de dezembro, à tarde');
    expect(await naMensagem(page)).toBe('Preferência para conversar: segunda-feira, 28 de dezembro, à tarde');
  });

  test('só o período vale, e a mensagem leva só ele', async ({ page }) => {
    await chegarAoDia(page);

    await periodo(page, 'Manhã').check();
    await botao(page, 'Continuar').click();

    await expect(preferencia(page)).toHaveText('de manhã');
    expect(await naMensagem(page)).toBe('Preferência para conversar: de manhã');
  });

  test('dá para seguir sem escolher nada, pelos dois botões', async ({ page }) => {
    await chegarAoDia(page);
    await botao(page, 'Continuar').click();
    await expect(preferencia(page)).toHaveText('Sem preferência de dia');

    await botao(page, 'Mudar preferência para conversar').click();
    await botao(page, 'Seguir sem escolher').click();

    await expect(titulo(page)).toHaveText(FIM);
    expect(await naMensagem(page)).toBe('Preferência para conversar: Sem preferência de dia');
  });

  test('"Seguir sem escolher" apaga o que estava escolhido', async ({ page }) => {
    await chegarAoDia(page);
    await dia(page, SEG_28).click();
    await periodo(page, 'Tarde').check();

    await botao(page, 'Seguir sem escolher').click();
    await expect(preferencia(page)).toHaveText('Sem preferência de dia');
    await botao(page, 'Mudar preferência para conversar').click();

    await expect(escolhidos(page)).toHaveCount(0);
    await expect(cartao(page).locator('input:checked')).toHaveCount(0);
  });

  test('tocar de novo no dia escolhido desfaz a escolha', async ({ page }) => {
    await chegarAoDia(page);
    await dia(page, SEG_28).click();
    await expect(escolhidos(page)).toHaveCount(1);
    await page.waitForTimeout(400);

    await dia(page, SEG_28).click();

    await expect(escolhidos(page)).toHaveCount(0);
  });

  test('escolher outro dia troca o escolhido', async ({ page }) => {
    await chegarAoDia(page);
    await dia(page, SEG_28).click();

    await dia(page, 'quarta-feira, 30 de dezembro de 2026').click();

    await expect(escolhidos(page)).toHaveText(['30']);
  });
});

test.describe('R-07: "Mudar"', () => {
  test('reabre o calendário como estava, e continuar sem mexer mantém a preferência', async ({ page }) => {
    await chegarAoDia(page);
    await botao(page, 'Próximo mês').click();
    await dia(page, 'quinta-feira, 14 de janeiro de 2027').click();
    await periodo(page, 'Tanto faz').check();
    await botao(page, 'Continuar').click();

    await botao(page, 'Mudar preferência para conversar').click();

    await expect(titulo(page)).toHaveText(PERGUNTA);
    await expect(titulo(page)).toBeFocused();
    await expect(mes(page)).toHaveText('Janeiro de 2027');
    await expect(escolhidos(page)).toHaveText(['14']);
    await expect(periodo(page, 'Tanto faz')).toBeChecked();
    await botao(page, 'Continuar').click();
    await expect(preferencia(page)).toHaveText('quinta-feira, 14 de janeiro, qualquer período');
  });

  test('mudar outra resposta pelo resumo mantém a preferência', async ({ page }) => {
    await chegarAoDia(page);
    await dia(page, SEG_28).click();
    await botao(page, 'Continuar').click();

    await botao(page, 'Mudar clínica').click();
    await expect(cartao(page).locator('.dadas .balao').last()).toHaveText('segunda-feira, 28 de dezembro');
    await campo(page).fill('Outra Clínica');
    await enviar(page).click();

    await expect(preferencia(page)).toHaveText('segunda-feira, 28 de dezembro');
  });

  test('sair do calendário para mudar outra resposta não perde o que já estava escolhido', async ({
    page,
  }) => {
    await chegarAoDia(page);
    await dia(page, SEG_28).click();
    await periodo(page, 'Manhã').check();

    await botao(page, 'Mudar resposta: Tipo de clínica').click();
    await botao(page, 'Estética').click();

    await expect(titulo(page)).toHaveText(PERGUNTA);
    await expect(escolhidos(page)).toHaveText(['28']);
    await expect(periodo(page, 'Manhã')).toBeChecked();
  });

  // Quem mexe na preferência e sai para mudar outra resposta não levaria a escolha antiga sem perceber.
  const QUA_30 = 'quarta-feira, 30 de dezembro de 2026';
  for (const [caso, mexer, dias, mensagem] of [
    [
      'trocar o dia',
      (page: Page) => dia(page, QUA_30).click(),
      ['30'],
      'quarta-feira, 30 de dezembro, à tarde',
    ],
    ['desmarcar o dia', (page: Page) => dia(page, SEG_28).click(), [], 'à tarde'],
    [
      'trocar o período',
      (page: Page) => periodo(page, 'Manhã').check(),
      ['28'],
      'segunda-feira, 28 de dezembro, de manhã',
    ],
  ] as const) {
    test(`${caso} e sair para mudar outra resposta volta ao calendário, com a escolha nova`, async ({
      page,
    }) => {
      await chegarAoDia(page);
      await dia(page, SEG_28).click();
      await periodo(page, 'Tarde').check();
      await botao(page, 'Continuar').click();
      await botao(page, 'Mudar preferência para conversar').click();
      await page.waitForTimeout(400);
      await mexer(page);

      await botao(page, 'Mudar resposta: Clínica').click();
      await expect(cartao(page).locator('.dadas')).not.toContainText('28 de dezembro');
      await campo(page).fill('Outra Clínica');
      await enviar(page).click();

      await expect(titulo(page)).toHaveText(PERGUNTA);
      await expect(aviso(page)).toBeEmpty();
      await expect(escolhidos(page)).toHaveText([...dias]);
      await page.waitForTimeout(400);
      await botao(page, 'Continuar').click();
      await expect(preferencia(page)).toHaveText(mensagem);
      expect(await naMensagem(page)).toBe(`Preferência para conversar: ${mensagem}`);
    });
  }

  test('se o dia antigo vence depois da troca, o novo continua marcado, sem aviso', async ({ page }) => {
    await chegarAoDia(page, '2026-12-22T23:50:00-03:00');
    await dia(page, 'quarta-feira, 23 de dezembro de 2026').click();
    await botao(page, 'Continuar').click();
    await botao(page, 'Mudar preferência para conversar').click();
    await page.waitForTimeout(400);
    await dia(page, QUA_30).click();
    await botao(page, 'Mudar resposta: Clínica').click();
    await campo(page).fill('Outra Clínica');
    await page.clock.setFixedTime(new Date('2026-12-23T00:05:00-03:00'));

    await enviar(page).click();

    await expect(titulo(page)).toHaveText(PERGUNTA);
    await expect(aviso(page)).toBeEmpty();
    await expect(escolhidos(page)).toHaveText(['30']);
  });

  test('sair do calendário sem mexer na preferência não a pergunta de novo', async ({ page }) => {
    await chegarAoDia(page);
    await dia(page, SEG_28).click();
    await botao(page, 'Continuar').click();
    await botao(page, 'Mudar preferência para conversar').click();

    await botao(page, 'Mudar resposta: Clínica').click();
    await campo(page).fill('Outra Clínica');
    await enviar(page).click();

    await expect(titulo(page)).toHaveText(FIM);
    await expect(preferencia(page)).toHaveText('segunda-feira, 28 de dezembro');
  });
});

test.describe('R-07: só com o teclado', () => {
  test('o caminho inteiro: do título ao dia, ao período e ao resumo', async ({ page }) => {
    await chegarAoDia(page);

    await page.keyboard.press('Tab');
    await expect(botao(page, 'Mês anterior')).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(botao(page, 'Próximo mês')).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(dia(page, 'quarta-feira, 23 de dezembro de 2026')).toBeFocused();
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('ArrowLeft');
    await page.keyboard.press('ArrowLeft');
    await expect(dia(page, SEG_28)).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(dia(page, SEG_28)).toHaveAttribute('aria-selected', 'true');
    await expect(dia(page, SEG_28)).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(periodo(page, 'Manhã')).toBeFocused();
    await page.keyboard.press('ArrowRight');
    await expect(periodo(page, 'Tarde')).toBeChecked();
    await page.keyboard.press('Tab');
    await expect(botao(page, 'Continuar')).toBeFocused();
    await page.keyboard.press('Enter');

    await expect(titulo(page)).toBeFocused();
    await expect(preferencia(page)).toHaveText('segunda-feira, 28 de dezembro, à tarde');
  });

  test('Page Down e Page Up trocam o mês, com o foco no mesmo dia', async ({ page }) => {
    await chegarAoDia(page);
    await dia(page, 'quarta-feira, 23 de dezembro de 2026').focus();

    await page.keyboard.press('PageDown');
    await expect(mes(page)).toHaveText('Janeiro de 2027');
    await expect(dia(page, 'sábado, 23 de janeiro de 2027')).toBeFocused();
    await page.keyboard.press('PageUp');

    await expect(dia(page, 'quarta-feira, 23 de dezembro de 2026')).toBeFocused();
  });

  test('a seta atravessa o fim do mês e do ano', async ({ page }) => {
    await chegarAoDia(page);
    await dia(page, 'quarta-feira, 23 de dezembro de 2026').focus();
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('ArrowRight');

    await page.keyboard.press('ArrowRight');

    await expect(dia(page, 'sexta-feira, 1 de janeiro de 2027')).toBeFocused();
    await expect(mes(page)).toHaveText('Janeiro de 2027');
  });

  test('o espaço também escolhe, e a página não rola', async ({ page }) => {
    await chegarAoDia(page);
    await dia(page, 'quarta-feira, 23 de dezembro de 2026').focus();
    const antes = await page.evaluate(() => scrollY);

    await page.keyboard.press('Space');

    await expect(escolhidos(page)).toHaveText(['23']);
    expect(await page.evaluate(() => scrollY)).toBe(antes);
  });

  test('Enter num dia riscado não escolhe', async ({ page }) => {
    await chegarAoDia(page);
    await dia(page, 'quarta-feira, 23 de dezembro de 2026').focus();
    await page.keyboard.press('End');
    await expect(dia(page, 'sábado, 26 de dezembro de 2026')).toBeFocused();

    await page.keyboard.press('Enter');

    await expect(escolhidos(page)).toHaveCount(0);
  });

  test('depois de clicar num dia riscado, a seta parte dele', async ({ page }) => {
    await chegarAoDia(page);
    await dia(page, 'domingo, 27 de dezembro de 2026').click({ force: true });

    await page.keyboard.press('ArrowRight');

    await expect(dia(page, SEG_28)).toBeFocused();
  });

  test('segurar o Enter não escolhe e desfaz sem parar', async ({ page }) => {
    await chegarAoDia(page);
    await dia(page, 'quarta-feira, 23 de dezembro de 2026').focus();

    await page.keyboard.down('Enter');
    await page.keyboard.down('Enter');
    await page.keyboard.up('Enter');

    await expect(escolhidos(page)).toHaveText(['23']);
  });

  test('no último mês, o foco continua na seta, que diz que não há mais', async ({ page }) => {
    await chegarAoDia(page);
    await botao(page, 'Próximo mês').focus();

    await page.keyboard.press('Enter');
    await page.keyboard.press('Enter');
    await page.keyboard.press('Enter');

    await expect(mes(page)).toHaveText('Fevereiro de 2027');
    await expect(botao(page, 'Próximo mês')).toBeFocused();
    await expect(botao(page, 'Próximo mês')).toHaveAttribute('aria-disabled', 'true');
  });

  test('um só dia da grade está no caminho do Tab', async ({ page }) => {
    await chegarAoDia(page);

    await dia(page, SEG_28).click();

    await expect(grade(page).locator('[tabindex="0"]')).toHaveText(['28']);
  });
});

test.describe('R-07: o leitor de tela', () => {
  test('ouve o dia por extenso e se está escolhido ou indisponível', async ({ page }) => {
    await chegarAoDia(page);

    await dia(page, SEG_28).click();

    await expect(dia(page, SEG_28)).toHaveAttribute('aria-selected', 'true');
    await expect(dia(page, 'terça-feira, 29 de dezembro de 2026')).toHaveAttribute('aria-selected', 'false');
    await expect(dia(page, 'domingo, 27 de dezembro de 2026')).toHaveAttribute('aria-disabled', 'true');
    await expect(dia(page, 'domingo, 27 de dezembro de 2026')).not.toHaveAttribute('aria-selected');
  });

  test('ouve o mês novo quando a seta o troca', async ({ page }) => {
    await chegarAoDia(page);
    await expect(mes(page)).toHaveAttribute('aria-live', 'polite');

    await botao(page, 'Próximo mês').click();

    await expect(mes(page)).toHaveText('Janeiro de 2027');
    await expect(cartao(page).getByRole('grid', { name: 'Janeiro de 2027' })).toBeVisible();
  });
});

test('R-07: o navegador não guarda o período com a sessão', async ({ page }) => {
  await chegarAoDia(page);

  expect(
    await cartao(page)
      .getByRole('radio')
      .evaluateAll((radios) => radios.map((r) => r.getAttribute('autocomplete'))),
  ).toEqual(['off', 'off', 'off']);
});

test.describe('R-07: o toque duplo', () => {
  test('num dia, escolhe uma vez, sem desfazer', async ({ page }) => {
    await chegarAoDia(page);

    await dia(page, SEG_28).dblclick();

    await expect(escolhidos(page)).toHaveText(['28']);
  });

  test('em "Continuar", mostra o resumo e não aciona o que apareceu no lugar', async ({ page, context }) => {
    const pedidos = await interceptarWhatsapp(context);
    await chegarAoDia(page);

    await botao(page, 'Continuar').dblclick();
    await page.waitForTimeout(300);

    await expect(titulo(page)).toHaveText(FIM);
    expect(pedidos).toEqual([]);
    expect(context.pages()).toHaveLength(1);
  });

  test('em "Enviar resposta", na quarta pergunta, não escolhe um dia nem segue', async ({ page }) => {
    await page.clock.setFixedTime(new Date(TERCA));
    await page.goto('/');
    await botao(page, 'Confirmar consultas').click();
    await botao(page, 'Odontologia').click();
    await campo(page).fill('Clínica Exemplo');
    await enviar(page).click();
    await campo(page).fill('Ana');

    await enviar(page).dblclick();

    await expect(titulo(page)).toHaveText(PERGUNTA);
    await expect(escolhidos(page)).toHaveCount(0);
    await expect(cartao(page).locator('input:checked')).toHaveCount(0);
  });

  // Aqui o segundo toque é de propósito: a seta continua no mesmo lugar, e nada novo aparece embaixo dele.
  test('na seta do mês, os dois toques valem', async ({ page }) => {
    await chegarAoDia(page);

    await botao(page, 'Próximo mês').dblclick();

    await expect(mes(page)).toHaveText('Fevereiro de 2027');
  });

  test('o segundo toque de "Mudar" que cai na seta do mês não a aciona', async ({ page }) => {
    await chegarAoDia(page);
    await botao(page, 'Continuar').click();
    await page.waitForTimeout(400);

    await page.evaluate(() => {
      const tocar = (seletor: string) =>
        document.querySelector(seletor)?.dispatchEvent(
          new MouseEvent('click', {
            bubbles: true,
            cancelable: true,
            detail: 1,
            clientX: 200,
            clientY: 300,
          }),
        );
      tocar('#conversa [aria-label="Mudar preferência para conversar"]');
      tocar('#conversa [aria-label="Próximo mês"]');
    });

    await expect(mes(page)).toHaveText('Dezembro de 2026');
  });
});

test.describe('R-07: a página aberta de um dia para o outro', () => {
  const AMANHA = 'quarta-feira, 23 de dezembro de 2026';
  const virarODia = (page: Page) => page.clock.setFixedTime(new Date('2026-12-23T00:05:00-03:00'));

  /** Escolhe amanhã de manhã, chega ao resumo e deixa o dia virar. */
  async function deixarVencerNoResumo(page: Page) {
    await chegarAoDia(page, '2026-12-22T23:50:00-03:00');
    await dia(page, AMANHA).click();
    await periodo(page, 'Manhã').check();
    await botao(page, 'Continuar').click();
    await expect(titulo(page)).toHaveText(FIM);
    await virarODia(page);
    await page.waitForTimeout(400);
  }

  /** O calendário de volta, com o aviso, o período e nenhum dia. */
  async function exigirOutroDia(page: Page) {
    await expect(titulo(page)).toHaveText(PERGUNTA);
    await expect(aviso(page)).toHaveText(VENCIDO);
    await expect(escolhidos(page)).toHaveCount(0);
    await expect(periodo(page, 'Manhã')).toBeChecked();
    await expect(dia(page, AMANHA)).toHaveAttribute('aria-disabled', 'true');
    expect((await permitidos(page))[0]).toBe('24');
  }

  test('ao tocar no link com o dia vencido, volta ao calendário e não abre', async ({ page, context }) => {
    const pedidos = await interceptarWhatsapp(context);
    await deixarVencerNoResumo(page);

    await link(page).click();

    await exigirOutroDia(page);
    await expect(titulo(page)).toBeFocused();
    expect(pedidos).toEqual([]);
    expect(context.pages()).toHaveLength(1);
  });

  test('com o botão do meio, também não abre', async ({ page, context }) => {
    const pedidos = await interceptarWhatsapp(context);
    await deixarVencerNoResumo(page);

    await link(page).click({ button: 'middle' });
    await page.waitForTimeout(300);

    await exigirOutroDia(page);
    expect(pedidos).toEqual([]);
    expect(context.pages()).toHaveLength(1);
  });

  test('pelo teclado, o Enter no link também não abre', async ({ page, context }) => {
    const pedidos = await interceptarWhatsapp(context);
    await deixarVencerNoResumo(page);
    await link(page).focus();

    await page.keyboard.press('Enter');
    await page.waitForTimeout(300);

    await exigirOutroDia(page);
    expect(pedidos).toEqual([]);
    expect(context.pages()).toHaveLength(1);
  });

  test('o menu do botão direito, que abriria o link, também não vem', async ({ page }) => {
    await deixarVencerNoResumo(page);

    await link(page).click({ button: 'right' });

    await exigirOutroDia(page);
  });

  test('o menu do toque longo, que não passa por um clique, também não vem', async ({ page }) => {
    await deixarVencerNoResumo(page);

    const abriria = await link(page).evaluate((a) =>
      a.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true })),
    );

    expect(abriria).toBe(false);
    await exigirOutroDia(page);
  });

  test('"Copiar mensagem" com o dia vencido não copia', async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await deixarVencerNoResumo(page);
    await page.evaluate(() => navigator.clipboard.writeText('o que a pessoa tinha copiado'));

    await botao(page, 'Copiar mensagem').click();

    await exigirOutroDia(page);
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('o que a pessoa tinha copiado');
  });

  // Sem a permissão, o Chromium dos testes recusa a cópia do botão, e a mensagem aparece num campo.
  test('a mensagem mostrada para copiar, com o dia vencido, não se copia pelo teclado', async ({
    page,
    context,
  }) => {
    await chegarAoDia(page, '2026-12-22T23:50:00-03:00');
    await dia(page, AMANHA).click();
    await periodo(page, 'Manhã').check();
    await botao(page, 'Continuar').click();
    await page.waitForTimeout(400);
    await botao(page, 'Copiar mensagem').click();
    const mensagem = cartao(page).getByRole('textbox', { name: 'Mensagem para copiar' });
    await expect(mensagem).toHaveValue(/23 de dezembro/);
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await page.evaluate(() => navigator.clipboard.writeText('o que a pessoa tinha copiado'));
    await mensagem.focus();
    await page.keyboard.press('ControlOrMeta+a');
    await virarODia(page);

    await page.keyboard.press('ControlOrMeta+c');

    await exigirOutroDia(page);
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('o que a pessoa tinha copiado');
  });

  test('o link com o dia vencido não se arrasta para fora', async ({ page }) => {
    await deixarVencerNoResumo(page);
    await page.evaluate(() => {
      const janela = window as unknown as { arrastou: boolean[] };
      janela.arrastou = [];
      // Depois de todos os ouvintes da conversa: diz se o navegador seguiria com o arraste.
      addEventListener('dragstart', (e) => setTimeout(() => janela.arrastou.push(!e.defaultPrevented)), {
        capture: true,
      });
    });
    await link(page).hover();

    await page.mouse.down();
    await page.mouse.move(300, 300, { steps: 5 });
    await page.mouse.up();

    await expect
      .poll(() => page.evaluate(() => (window as unknown as { arrastou: boolean[] }).arrastou))
      .toEqual([false]);
    await exigirOutroDia(page);
  });

  test('tocar para desfazer um dia que venceu também avisa', async ({ page }) => {
    await chegarAoDia(page, '2026-12-22T23:50:00-03:00');
    await dia(page, AMANHA).click();
    await periodo(page, 'Manhã').check();
    await virarODia(page);
    await page.waitForTimeout(400);

    await dia(page, AMANHA).click();

    await exigirOutroDia(page);
  });

  test('"Continuar" com o dia vencido fica no calendário, com o aviso', async ({ page }) => {
    await chegarAoDia(page, '2026-12-22T23:50:00-03:00');
    await dia(page, AMANHA).click();
    await periodo(page, 'Manhã').check();
    await virarODia(page);

    await botao(page, 'Continuar').click();

    await exigirOutroDia(page);
  });

  test('tocar num dia que valia até ontem avisa, e ele aparece riscado', async ({ page }) => {
    await chegarAoDia(page, '2026-12-22T23:50:00-03:00');
    await periodo(page, 'Manhã').check();
    await virarODia(page);

    await dia(page, AMANHA).click();

    await exigirOutroDia(page);
  });

  test('com o calendário aberto, a seta do mês já mostra riscado o dia que venceu', async ({ page }) => {
    await chegarAoDia(page, '2026-12-22T23:50:00-03:00');
    await expect(dia(page, AMANHA)).not.toHaveAttribute('aria-disabled');
    await virarODia(page);

    await botao(page, 'Próximo mês').click();
    await botao(page, 'Mês anterior').click();

    await expect(dia(page, AMANHA)).toHaveAttribute('aria-disabled', 'true');
    expect((await permitidos(page))[0]).toBe('24');
  });

  test('com o calendário aberto, a tecla já mostra riscado o dia que venceu', async ({ page }) => {
    await chegarAoDia(page, '2026-12-22T23:50:00-03:00');
    await dia(page, AMANHA).focus();
    await virarODia(page);

    await page.keyboard.press('ArrowRight');

    await expect(dia(page, 'quinta-feira, 24 de dezembro de 2026')).toBeFocused();
    await expect(dia(page, AMANHA)).toHaveAttribute('aria-disabled', 'true');
    expect((await permitidos(page))[0]).toBe('24');
  });

  test('ao mudar outra resposta, o dia vencido é perguntado de novo antes do resumo', async ({ page }) => {
    await deixarVencerNoResumo(page);

    await botao(page, 'Mudar seu nome').click();
    await campo(page).fill('Bia');
    await enviar(page).click();

    await exigirOutroDia(page);
  });

  test('ao escolher outro dia, o aviso sai, e a mensagem leva o dia novo', async ({ page }) => {
    await deixarVencerNoResumo(page);
    await botao(page, 'Mudar preferência para conversar').click();
    await exigirOutroDia(page);

    await dia(page, SEG_28).click();
    await expect(aviso(page)).toBeEmpty();
    await botao(page, 'Continuar').click();

    expect(await naMensagem(page)).toBe(
      'Preferência para conversar: segunda-feira, 28 de dezembro, de manhã',
    );
  });

  test('com um dia que ainda vale, a virada não muda nada, e o link abre', async ({ page, context }) => {
    const pedidos = await interceptarWhatsapp(context);
    await chegarAoDia(page, '2026-12-22T23:50:00-03:00');
    await dia(page, SEG_28).click();
    await botao(page, 'Continuar').click();
    await virarODia(page);
    await page.waitForTimeout(400);

    const [aba] = await Promise.all([context.waitForEvent('page'), link(page).click()]);
    await aba.waitForLoadState();

    expect(pedidos[0]).toContain('28%20de%20dezembro');
  });
});

test.describe('num celular, com toque', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test('R-07: só com o toque, o dia e o período vão para o resumo', async ({ page }) => {
    await chegarAoDia(page);

    await dia(page, SEG_28).tap();
    await cartao(page).getByText('Tarde', { exact: true }).tap();
    await botao(page, 'Continuar').tap();

    await expect(preferencia(page)).toHaveText('segunda-feira, 28 de dezembro, à tarde');
  });
});
