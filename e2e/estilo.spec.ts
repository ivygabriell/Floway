// O estilo de base e as três fontes na versão construída (issue #6). Se o build sair sem o CSS ou sem uma
// das fontes, estes testes falham: o size-limit só mede o que existe.
import { expect, test } from '@playwright/test';

const FAMILIAS = ['Funnel Display', 'Funnel Sans', 'Geist Mono'];

// O português da página: acentos, cedilha, aspas curvas, travessão, reticências e marcador.
// A seta → fica de fora: a Funnel não a tem, e as setas da página são ícones em SVG.
const PORTUGUES = 'ÁÉÍÓÚÂÊÔÃÕÀÇÜ áéíóúâêôãõàçü “aspas” ‘simples’ — – … • ºª';

test('a versão construída sai com o CSS do estilo', async ({ page }) => {
  await page.goto('/');

  const corpo = await page.evaluate(() => {
    const estilo = getComputedStyle(document.body);
    return { fonte: estilo.fontFamily, fundo: estilo.backgroundColor, texto: estilo.color };
  });

  expect(corpo).toEqual({
    fonte: '"Funnel Sans", system-ui, sans-serif',
    fundo: 'rgb(247, 247, 245)',
    texto: 'rgb(18, 18, 18)',
  });
});

test('a versão construída sai com as três fontes, servidas pelo próprio site', async ({ page }) => {
  await page.goto('/');

  const carregadas = await page.evaluate(async (familias) => {
    const faces = await Promise.all(familias.map((f) => document.fonts.load(`16px "${f}"`)));
    return faces.flat().map((f) => `${f.family.replaceAll('"', '')}: ${f.status}`);
  }, FAMILIAS);

  expect(carregadas).toEqual(['Funnel Display: loaded', 'Funnel Sans: loaded', 'Geist Mono: loaded']);
});

test('as fontes mostram o texto com a fonte de reserva enquanto carregam', async ({ page }) => {
  await page.goto('/');

  const exibicao = await page.evaluate(() =>
    [...document.fonts].map((f) => `${f.family.replaceAll('"', '')}: ${f.display}`).sort(),
  );

  expect(exibicao).toEqual(['Funnel Display: swap', 'Funnel Sans: swap', 'Geist Mono: swap']);
});

test('as três fontes desenham todo o português, sem cair na fonte de reserva', async ({ page }) => {
  await page.goto('/');

  // Um caractere que falta na fonte sai da reserva. Cada fonte é medida com duas reservas de larguras
  // diferentes: outra fonte do site, que tem os caracteres, e a serifada do sistema. A largura do texto só é a
  // mesma se nenhum caractere cair na reserva. Duas reservas genéricas não bastam: quando nenhuma das duas tem
  // o caractere, as duas caem na mesma fonte do sistema e a largura empata.
  const diferencas = await page.evaluate(async (texto) => {
    const pares = [
      ['Funnel Display', 'Geist Mono'],
      ['Funnel Sans', 'Geist Mono'],
      ['Geist Mono', 'Funnel Display'],
    ];
    await Promise.all(pares.flat().map((f) => document.fonts.load(`16px "${f}"`, texto)));
    const largura = (fonte: string) => {
      const medida = document.createElement('span');
      medida.style.font = `32px ${fonte}`;
      medida.style.whiteSpace = 'pre';
      medida.textContent = texto;
      document.body.append(medida);
      const l = medida.getBoundingClientRect().width;
      medida.remove();
      return l;
    };
    return pares
      .filter(([fonte, reserva]) => largura(`"${fonte}", "${reserva}"`) !== largura(`"${fonte}", serif`))
      .map(([fonte]) => `${fonte} deixa caracteres para a reserva`);
  }, PORTUGUES);

  expect(diferencas).toEqual([]);
});

test('a fonte que chega atrasada não empurra a página', async ({ page }) => {
  await page.route('**/fontes/*.woff2', async (rota) => {
    await new Promise((pronto) => setTimeout(pronto, 1_500));
    await rota.continue();
  });
  await page.addInitScript(() => {
    const janela = window as unknown as { salto: number };
    janela.salto = 0;
    new PerformanceObserver((lista) => {
      for (const e of lista.getEntries() as unknown as { value: number }[]) janela.salto += e.value;
    }).observe({ type: 'layout-shift', buffered: true });
  });

  await page.goto('/');
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(500);
  const salto = await page.evaluate(() => (window as unknown as { salto: number }).salto);

  // A meta de CLS do CONSTRAINTS.md.
  expect(salto).toBeLessThanOrEqual(0.05);
});
