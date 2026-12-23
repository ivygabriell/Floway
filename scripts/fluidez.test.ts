// A medição de verdade precisa de placa de vídeo e não roda no CI (CONSTRAINTS.md, "Como medir a fluidez").
// Aqui se provam as contas e a decisão: o que conta como fora da meta e o que nem vale como medida.
import { expect, test } from 'vitest';

// O caminho numa variável: é um .mjs, sem tipos.
const FLUIDEZ = './fluidez.mjs';
const { avaliar, medirQuadros, mediana } = await import(FLUIDEZ);

/** Os instantes de uma sequência de quadros com as durações dadas, em ms. */
function instantes(...duracoes: number[]) {
  const tempos = [0];
  for (const duracao of duracoes) tempos.push(tempos[tempos.length - 1] + duracao);
  return tempos;
}
const boa = { qps: 60, pior: 17 };
const RODADAS_BOAS = { parada: [boa, boa, boa], abertura: [boa, boa, boa], pagina: [boa, boa, boa] };
const AMBIENTE = { placa: 'ANGLE (Apple, ANGLE Metal Renderer: Apple M4)', vazia: 60 };

test('R-10: os três primeiros quadros do trecho não contam', () => {
  expect(medirQuadros(instantes(90, 80, 70, 20, 20, 20))).toEqual({ qps: 50, pior: 20 });
});

test('R-10: o quarto quadro lento conta como o pior', () => {
  expect(medirQuadros(instantes(10, 10, 10, 40, 10)).pior).toBe(40);
});

test('R-10: a mediana ignora uma rodada ruim sozinha, e duas não', () => {
  expect(mediana([17, 90, 18])).toBe(18);
  expect(mediana([17, 90, 80])).toBe(80);
});

test('R-10: tudo dentro da meta, nenhuma falha', () => {
  expect(avaliar({ ...AMBIENTE, computador: RODADAS_BOAS, celular: RODADAS_BOAS })).toEqual({
    invalida: [],
    falhas: [],
  });
});

test('R-10: no computador, um quadro acima de 34 ms em duas rodadas é falha, com o trecho', () => {
  const lenta = { qps: 59, pior: 34.1 };
  const computador = { ...RODADAS_BOAS, pagina: [lenta, boa, lenta] };

  expect(avaliar({ ...AMBIENTE, computador, celular: RODADAS_BOAS }).falhas).toEqual([
    'computador, pagina: pior quadro de 34.1 ms, e a meta é até 34 ms',
  ]);
});

test('R-10: no celular, menos de 50 quadros por segundo em um trecho é falha', () => {
  const lenta = { qps: 49.9, pior: 30 };
  const celular = { ...RODADAS_BOAS, abertura: [lenta, lenta, boa] };

  expect(avaliar({ ...AMBIENTE, computador: RODADAS_BOAS, celular }).falhas).toEqual([
    'celular, abertura: 49.9 quadros por segundo, e a meta é 50 ou mais',
  ]);
});

test('R-10: no limite exato, passa', () => {
  const limite = { qps: 50, pior: 34 };
  const rodadas = { parada: [limite, limite, limite] };

  expect(avaliar({ ...AMBIENTE, computador: rodadas, celular: rodadas }).falhas).toEqual([]);
});

test('R-10: sem placa de vídeo, a medida não vale', () => {
  const placa = 'ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero)), SwiftShader driver)';

  expect(avaliar({ placa, vazia: 60, computador: RODADAS_BOAS, celular: RODADAS_BOAS }).invalida).toEqual([
    `sem placa de vídeo: ${placa}`,
  ]);
  expect(
    avaliar({ placa: null, vazia: 60, computador: RODADAS_BOAS, celular: RODADAS_BOAS }).invalida,
  ).toEqual(['sem placa de vídeo: nenhuma']);
});

test('R-10: com a página vazia já lenta, o computador está ocupado ou na bateria, e a medida não vale', () => {
  const { invalida } = avaliar({ ...AMBIENTE, vazia: 30, computador: RODADAS_BOAS, celular: RODADAS_BOAS });

  expect(invalida).toEqual([
    'a página vazia fez 30.0 quadros por segundo: ligue o computador na tomada e feche o que for pesado',
  ]);
});

test('R-10: um trecho sem quadros que cheguem não passa por bom', () => {
  expect(() => medirQuadros(instantes(16, 16, 16))).toThrow('poucos quadros');
});
