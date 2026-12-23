#!/usr/bin/env node
// Mede a fluidez da versão construída, como manda o CONSTRAINTS.md ("Como medir a fluidez"): Chrome com placa de
// vídeo, sem janela, três trechos em velocidade constante, três rodadas, um navegador por vez.
//
// Uso: npm run fluidez, com o computador na tomada e sem outra tarefa pesada. Leva perto de um minuto e meio.
// Código 0: dentro da meta. Código 1: fora da meta. Código 2: a medida não vale ou não deu para medir.
//
// O canal 'chromium' do Playwright é o Chrome de verdade no modo sem janela. O padrão dele é outro programa.
// Fonte: https://playwright.dev/docs/browsers#chromium-new-headless-mode
import { spawn } from 'node:child_process';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const PORTA = 4176;
const RODADAS = 3;
const QUADROS_DESCARTADOS = 3;
const PIOR_QUADRO = 34;
const QUADROS_POR_SEGUNDO = 50;
/** Abaixo disto numa página vazia, quem está lento é o computador. */
const VAZIA = 55;

const TRECHOS = [
  { nome: 'parada', ate: 'topo', ms: 3000 },
  { nome: 'abertura', ate: 'abertura', ms: 2500 },
  { nome: 'pagina', ate: 'fim', ms: 8000 },
];
const APARELHOS = [
  { nome: 'computador', tela: { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 }, lentidao: 1 },
  {
    nome: 'celular',
    tela: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true },
    lentidao: 4,
  },
];

export const mediana = (valores) => [...valores].sort((a, b) => a - b)[Math.floor(valores.length / 2)];

/** Dos instantes dos quadros, em ms, tira os quadros por segundo e o quadro mais demorado. */
export function medirQuadros(tempos) {
  const duracoes = tempos
    .slice(1)
    .map((t, i) => t - tempos[i])
    .slice(QUADROS_DESCARTADOS);
  if (duracoes.length === 0) throw new Error('poucos quadros para medir');
  const total = duracoes.reduce((soma, d) => soma + d, 0);
  return { qps: (1000 * duracoes.length) / total, pior: Math.max(...duracoes) };
}

/** Compara a mediana das rodadas com as metas, e diz se a medida vale. */
export function avaliar({ placa, vazia, computador, celular }) {
  const invalida = [];
  if (!placa || /swiftshader|llvmpipe|software|basic render/i.test(placa))
    invalida.push(`sem placa de vídeo: ${placa ?? 'nenhuma'}`);
  if (vazia < VAZIA)
    invalida.push(
      `a página vazia fez ${vazia.toFixed(1)} quadros por segundo: ligue o computador na tomada e feche o que for pesado`,
    );
  for (const [aparelho, trechos] of Object.entries({ computador, celular }))
    for (const { nome } of TRECHOS) {
      const rodadas = trechos[nome]?.length ?? 0;
      if (rodadas !== RODADAS) invalida.push(`${aparelho}, ${nome}: ${rodadas} de ${RODADAS} rodadas`);
    }

  const falhas = [];
  for (const [trecho, rodadas] of Object.entries(computador)) {
    const pior = mediana(rodadas.map((r) => r.pior));
    if (pior > PIOR_QUADRO)
      falhas.push(
        `computador, ${trecho}: pior quadro de ${pior.toFixed(1)} ms, e a meta é até ${PIOR_QUADRO} ms`,
      );
  }
  for (const [trecho, rodadas] of Object.entries(celular)) {
    const qps = mediana(rodadas.map((r) => r.qps));
    if (qps < QUADROS_POR_SEGUNDO)
      falhas.push(
        `celular, ${trecho}: ${qps.toFixed(1)} quadros por segundo, e a meta é ${QUADROS_POR_SEGUNDO} ou mais`,
      );
  }
  return { invalida, falhas };
}

/** Escreve o resultado e devolve o código de saída. */
export function concluir({ invalida, falhas }) {
  for (const motivo of invalida) console.error(`A medida não vale: ${motivo}`);
  for (const falha of falhas) console.error(`Fora da meta: ${falha}`);
  if (invalida.length > 0) return 2;
  if (falhas.length > 0) return 1;
  console.log('Dentro da meta.');
  return 0;
}

/** Sobe o `vite preview`. Só segue quando ele mesmo avisa que abriu: outro servidor na porta não serve. */
export function servir({ porta = PORTA, pasta = 'dist' } = {}) {
  const vite = resolve(import.meta.dirname, '../node_modules/vite/bin/vite.js');
  const servidor = spawn(
    process.execPath,
    [vite, 'preview', '--port', String(porta), '--strictPort', '--outDir', pasta],
    {
      cwd: resolve(import.meta.dirname, '..'),
      stdio: ['ignore', 'pipe', 'inherit'],
    },
  );
  // O Ctrl+C no terminal chega aos dois processos; um sinal mandado só ao script deixaria o servidor aberto.
  process.on('exit', () => servidor.kill());
  for (const [sinal, codigo] of [
    ['SIGINT', 130],
    ['SIGTERM', 143],
  ])
    process.on(sinal, () => process.exit(codigo));
  return new Promise((pronto, falhou) => {
    servidor.stdout.on('data', (texto) => {
      if (String(texto).includes('Local')) pronto(servidor);
    });
    servidor.on('exit', () => falhou(new Error(`o servidor não abriu na porta ${porta}`)));
  });
}

/** Percorre um trecho em velocidade constante e devolve o instante de cada quadro. */
const percorrer = (page, { ate, ms }) =>
  page.evaluate(
    ([ate, ms]) =>
      new Promise((pronto, falhou) => {
        document.documentElement.style.scrollBehavior = 'auto';
        const fim = document.documentElement.scrollHeight - innerHeight;
        const abertura = document.querySelector('main > section')?.offsetHeight ?? 0;
        const alvo = { topo: 0, abertura: Math.min(abertura, fim), fim }[ate];
        scrollTo(0, 0);
        const tempos = [];
        const quadro = (agora) => {
          tempos.push(agora);
          const parte = Math.min(1, (agora - tempos[0]) / ms);
          scrollTo(0, alvo * parte);
          if (parte < 1) requestAnimationFrame(quadro);
          else if (Math.abs(scrollY - alvo) > 1)
            falhou(new Error(`a página parou em ${scrollY}, e não em ${alvo}`));
          else pronto(tempos);
        };
        requestAnimationFrame(quadro);
      }),
    [ate, ms],
  );

const placaDeVideo = (page) =>
  page.evaluate(() => {
    const gl = document.createElement('canvas').getContext('webgl2');
    const nomes = gl?.getExtension('WEBGL_debug_renderer_info');
    return gl ? gl.getParameter(nomes ? nomes.UNMASKED_RENDERER_WEBGL : gl.RENDERER) : null;
  });

async function medir() {
  const medidas = { placa: null, vazia: 0 };
  for (const { nome, tela, lentidao } of APARELHOS) {
    const trechos = Object.fromEntries(TRECHOS.map((t) => [t.nome, []]));
    medidas[nome] = trechos;
    for (let rodada = 0; rodada < RODADAS; rodada++) {
      const navegador = await chromium.launch({
        channel: 'chromium',
        args: [
          '--enable-gpu',
          '--ignore-gpu-blocklist',
          ...(process.platform === 'darwin' ? ['--use-angle=metal'] : []),
        ],
      });
      try {
        const page = await (await navegador.newContext(tela)).newPage();
        if (medidas.placa === null) {
          medidas.placa = await placaDeVideo(page);
          medidas.vazia = medirQuadros(await percorrer(page, { ate: 'topo', ms: 2000 })).qps;
        }
        const cdp = await page.context().newCDPSession(page);
        await cdp.send('Emulation.setCPUThrottlingRate', { rate: lentidao });
        await page.goto(`http://localhost:${PORTA}/`);
        await page.evaluate(() => document.fonts.ready);
        await page.waitForTimeout(500);
        if ((await page.locator('[data-chega][style], [data-chega] [style]').count()) === 0)
          throw new Error('o movimento não ligou, e a página parada não mede nada');
        for (const trecho of TRECHOS) {
          // De volta ao topo, o desenho ainda alcança a rolagem por alguns quadros: isso não é do trecho novo.
          await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
          await page.waitForTimeout(700);
          trechos[trecho.nome].push(medirQuadros(await percorrer(page, trecho)));
        }
      } finally {
        await navegador.close();
      }
    }
  }
  return medidas;
}

function relatar(medidas) {
  console.log(`placa de vídeo: ${medidas.placa}`);
  console.log(`página vazia: ${medidas.vazia.toFixed(1)} quadros por segundo`);
  for (const { nome } of APARELHOS)
    for (const [trecho, rodadas] of Object.entries(medidas[nome])) {
      const qps = mediana(rodadas.map((r) => r.qps)).toFixed(1);
      const pior = mediana(rodadas.map((r) => r.pior)).toFixed(1);
      const piores = rodadas.map((r) => r.pior.toFixed(1)).join(' / ');
      console.log(`${nome}, ${trecho}: ${qps} quadros por segundo, pior quadro ${pior} ms (${piores})`);
    }
}

async function principal() {
  const servidor = await servir();
  try {
    const medidas = await medir();
    relatar(medidas);
    return concluir(avaliar(medidas));
  } finally {
    servidor.kill();
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url))
  process.exitCode = await principal().catch((erro) => {
    console.error(`fluidez: ${erro.message}`);
    return 2;
  });
