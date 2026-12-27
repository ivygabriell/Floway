// Ajuda para ver a rede de luz (R-10) nos testes. O desenho mora num canvas, que o DOM não descreve: para saber onde
// ela está, a mesma tela é fotografada com a rede e sem ela.
import type { Page } from '@playwright/test';

type Area = { x: number; y: number; width: number; height: number };

/**
 * Espera a página parar de se desenhar: nenhum quadro pedido que ainda não rodou, em três olhadas seguidas. Conta os
 * pedidos, e não o tempo: numa máquina lenta, um quadro demora mais do que qualquer espera. A rede liga depois da
 * primeira imagem, quando termina de compilar, e é esperada: só `semRede` diz que ela não vem.
 */
export async function esperarParar(page: Page, { semRede = false } = {}) {
  await page.evaluate(async (semRede) => {
    await document.fonts.ready;
    const original = window.requestAnimationFrame;
    const quadro = () => new Promise((pronto) => original.call(window, pronto));
    let pendentes = 0;
    window.requestAnimationFrame = (f) => {
      pendentes += 1;
      return original.call(window, (agora) => {
        pendentes -= 1;
        f(agora);
      });
    };
    const rede = document.querySelector<HTMLCanvasElement>('.rede-de-luz');
    while (!semRede && rede?.width === 300) await quadro();
    for (let quietos = 0; quietos < 3; ) {
      await quadro();
      await new Promise((pronto) => setTimeout(pronto));
      quietos = pendentes === 0 ? quietos + 1 : 0;
    }
    window.requestAnimationFrame = original;
    // As transições do cabeçalho e dos botões também assentam.
    await Promise.all(document.getAnimations().map((animacao) => animacao.finished.catch(() => {})));
  }, semRede);
}

/**
 * A rede inteira, como num aparelho em dia. O navegador dos testes a desenha por programa, devagar, e ela logo se
 * aliviaria: aqui o relógio dos quadros fica na mão do teste. 21 ms é o quadro mais longo que ainda conta como em dia,
 * e a entrada passa num salto, menos sem o `salto`. Com `fios`, ela desenha só alguns, para o teste em que a quantidade
 * não importa. Chame antes de abrir a página.
 */
export async function fingirEmDia(page: Page, { ms = 21, fios = 560, salto = 1600 } = {}) {
  await page.addInitScript(
    ({ ms, fios, salto }) => {
      const abrir = HTMLCanvasElement.prototype.getContext as (tipo: string, jeito?: object) => unknown;
      HTMLCanvasElement.prototype.getContext = function (
        this: HTMLCanvasElement,
        tipo: string,
        jeito?: object,
      ) {
        return abrir.call(this, tipo, { ...jeito, failIfMajorPerformanceCaveat: false });
      } as typeof HTMLCanvasElement.prototype.getContext;

      const desenhar = WebGL2RenderingContext.prototype.drawArraysInstanced;
      WebGL2RenderingContext.prototype.drawArraysInstanced = function (modo, inicio, vertices, quantos) {
        desenhar.call(this, modo, inicio, vertices, Math.min(quantos, fios));
      };

      const original = window.requestAnimationFrame;
      const relogio = { agora: 0, ligou: 0 };
      Object.assign(window, { relogio });
      let anterior = 0;
      window.requestAnimationFrame = (f) =>
        original.call(window, (real) => {
          if (real !== anterior) {
            const ligada = document.querySelector<HTMLCanvasElement>('.rede-de-luz')?.width !== 300;
            const entrada = ligada && relogio.ligou === 0;
            if (entrada) relogio.ligou = relogio.agora;
            relogio.agora += entrada ? salto : ms;
          }
          anterior = real;
          f(relogio.agora);
        });
    },
    { ms, fios, salto },
  );
}

/** O relógio do `fingirEmDia`, em ms: o quadro de agora, e o quadro em que a rede ligou. */
export const relogio = (page: Page) =>
  page.evaluate(() => (window as unknown as { relogio: { agora: number; ligou: number } }).relogio);

/** Rola até a posição e espera tudo parar. */
export async function rolarParado(page: Page, y: number) {
  await page.evaluate((y) => scrollTo({ top: y, behavior: 'instant' }), y);
  await esperarParar(page);
}

/** Esconde a rede, para ler o que está atrás dela: o fundo das seções. */
export const esconderRede = (page: Page) =>
  page.locator('.rede-de-luz').evaluate((el: HTMLElement) => el.style.setProperty('visibility', 'hidden'));

/** O topo do elemento na página, em px. */
export const topoDe = (page: Page, seletor: string) =>
  page
    .locator(seletor)
    .first()
    .evaluate((el) => el.getBoundingClientRect().top + scrollY);

/**
 * Apaga as letras enquanto a ação roda, e as traz de volta. Pela folha de estilo, porque a política de segurança da
 * página recusa um style posto no HTML.
 */
async function semLetras<T>(page: Page, acao: () => Promise<T>): Promise<T> {
  const folha = await page.evaluateHandle(() => {
    const folha = new CSSStyleSheet();
    folha.replaceSync('* { color: transparent !important; transition: none !important }');
    document.adoptedStyleSheets.push(folha);
    return folha;
  });
  try {
    return await acao();
  } finally {
    await folha.evaluate((folha) => {
      document.adoptedStyleSheets = document.adoptedStyleSheets.filter((outra) => outra !== folha);
      // A cor de um botão volta com transição: a próxima medida a pegaria no meio.
      for (const animacao of document.getAnimations())
        if (animacao instanceof CSSTransition && animacao.transitionProperty === 'color') animacao.finish();
    });
  }
}

/**
 * O que a rede muda numa área da tela: a parte dos pixels em que ela aparece, de 0 a 1, e a maior mudança num canal,
 * de 0 a 255.
 */
export async function marcaDaRede(page: Page, area: Area) {
  const fotografar = () => page.screenshot({ clip: area, scale: 'css', animations: 'disabled' });
  const rede = page.locator('.rede-de-luz');
  // No Linux, as letras trocam de serrilhado conforme haja ou não uma camada atrás delas: não é rede.
  const [com, sem] = await semLetras(page, async () => {
    const com = await fotografar();
    await esconderRede(page);
    return [com, await fotografar()];
  });
  await rede.evaluate((el: HTMLElement) => el.style.removeProperty('visibility'));
  return page.evaluate(
    async (fotos) => {
      const [a, b] = await Promise.all(
        fotos.map(async (base64) => {
          const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
          const imagem = await createImageBitmap(new Blob([bytes], { type: 'image/png' }));
          const contexto = new OffscreenCanvas(imagem.width, imagem.height).getContext('2d');
          if (!contexto) throw new Error('sem canvas para ler a captura');
          contexto.drawImage(imagem, 0, 0);
          return contexto.getImageData(0, 0, imagem.width, imagem.height).data;
        }),
      );
      let marcados = 0;
      let maior = 0;
      for (let i = 0; i < a.length; i += 4) {
        const mudanca = Math.max(...[0, 1, 2].map((c) => Math.abs(a[i + c] - b[i + c])));
        if (mudanca > 3) marcados += 1;
        maior = Math.max(maior, mudanca);
      }
      return { cobertura: marcados / (a.length / 4), maior };
    },
    [com.toString('base64'), sem.toString('base64')],
  );
}

/** A maior mudança num canal, de 0 a 255, entre um pixel e o de baixo dele. */
export async function maiorDegrau(page: Page, area: Area) {
  const foto = (await page.screenshot({ clip: area, scale: 'css', animations: 'disabled' })).toString(
    'base64',
  );
  return page.evaluate(async (foto) => {
    const bytes = Uint8Array.from(atob(foto), (c) => c.charCodeAt(0));
    const imagem = await createImageBitmap(new Blob([bytes], { type: 'image/png' }));
    const contexto = new OffscreenCanvas(imagem.width, imagem.height).getContext('2d');
    if (!contexto) throw new Error('sem canvas para ler a captura');
    contexto.drawImage(imagem, 0, 0);
    const { data } = contexto.getImageData(0, 0, imagem.width, imagem.height);
    let maior = 0;
    for (let i = imagem.width * 4; i < data.length; i++)
      maior = Math.max(maior, Math.abs(data[i] - data[i - imagem.width * 4]));
    return maior;
  }, foto);
}

/**
 * Os textos à vista com contraste abaixo da meta, medidos pixel a pixel sobre o fundo real, e quantos foram medidos.
 * Só conta o texto inteiro na tela, abaixo do cabeçalho e que já chegou. O que é transparente parado conta a partir de
 * 62%, a opacidade do nome de serviço apagado. A meta é 4,5:1, ou 3:1 a partir de 24 px. As letras ficam
 * transparentes, uma foto só da tela serve a todas, e o que se mede é o pior pixel embaixo de cada linha.
 */
export async function textosSemContraste(page: Page) {
  const textos = await page.evaluate(() => {
    const achados: { texto: string; cor: number[]; minimo: number; caixa: Area }[] = [];
    type Area = { x: number; y: number; width: number; height: number };
    const alto = document.querySelector('.cabecalho')?.getBoundingClientRect().bottom ?? 0;
    const caminho = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    while (caminho.nextNode()) {
      const no = caminho.currentNode as Text;
      const pai = no.parentElement;
      if (!pai || no.data.trim() === '' || pai.closest('[aria-hidden], [aria-disabled="true"], .pular'))
        continue;
      // A resposta de uma pergunta fechada tem caixa, mas ninguém a vê.
      if (!pai.checkVisibility()) continue;
      const estilo = getComputedStyle(pai);
      let opacidade = estilo.visibility === 'visible' ? 1 : 0;
      for (let e: Element | null = pai; e; e = e.parentElement)
        opacidade *= Number(getComputedStyle(e).opacity);
      if (opacidade < (pai.closest('[data-chega]') ? 1 : 0.62)) continue;
      const canais = (estilo.color.match(/[\d.]+/g) ?? []).map(Number);
      const cor = estilo.color.startsWith('color(srgb')
        ? canais.map((c, i) => (i < 3 ? c * 255 : c))
        : canais;
      cor[3] = (cor[3] ?? 1) * opacidade;
      const intervalo = document.createRange();
      intervalo.selectNodeContents(no);
      for (const { x, y, width, height } of intervalo.getClientRects()) {
        const noCabecalho = pai.closest('.cabecalho') !== null;
        if (width < 1 || x < 0 || x + width > innerWidth || y + height > innerHeight) continue;
        if (!noCabecalho && y < alto) continue;
        const minimo = Number.parseFloat(estilo.fontSize) >= 24 ? 3 : 4.5;
        // A linha tem folga em cima e embaixo das letras, e num botão redondo os cantos dela caem fora do botão.
        const folga = height * 0.15;
        const caixa = { x, y: y + folga, width, height: height - 2 * folga };
        achados.push({ texto: no.data.trim().slice(0, 40), cor, minimo, caixa });
      }
    }
    return achados;
  });
  const foto = (
    await semLetras(page, () => page.screenshot({ scale: 'css', animations: 'disabled' }))
  ).toString('base64');
  const fracos = await page.evaluate(
    async ({ foto, textos }) => {
      const bytes = Uint8Array.from(atob(foto), (c) => c.charCodeAt(0));
      const imagem = await createImageBitmap(new Blob([bytes], { type: 'image/png' }));
      const contexto = new OffscreenCanvas(imagem.width, imagem.height).getContext('2d');
      if (!contexto) throw new Error('sem canvas para ler a captura');
      contexto.drawImage(imagem, 0, 0);
      const linear = (c: number) =>
        c / 255 <= 0.04045 ? c / 255 / 12.92 : ((c / 255 + 0.055) / 1.055) ** 2.4;
      const luz = (cor: number[]) =>
        0.2126 * linear(cor[0]) + 0.7152 * linear(cor[1]) + 0.0722 * linear(cor[2]);
      return textos.flatMap(({ texto, cor, minimo, caixa }) => {
        const { data } = contexto.getImageData(
          Math.floor(caixa.x),
          Math.floor(caixa.y),
          Math.ceil(caixa.width),
          Math.ceil(caixa.height),
        );
        const alfa = cor[3];
        let pior = Number.POSITIVE_INFINITY;
        for (let i = 0; i < data.length; i += 4) {
          const fundo = [data[i], data[i + 1], data[i + 2]];
          const letra = fundo.map((c, n) => alfa * cor[n] + (1 - alfa) * c);
          const [claro, escuro] = [luz(fundo), luz(letra)].sort((a, b) => b - a);
          pior = Math.min(pior, (claro + 0.05) / (escuro + 0.05));
        }
        return pior < minimo ? [`${texto}: ${pior.toFixed(2)}, e a meta é ${minimo}`] : [];
      });
    },
    { foto, textos },
  );
  return { medidos: textos.length, fracos };
}
