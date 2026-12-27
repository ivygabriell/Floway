// A medição de verdade precisa de placa de vídeo e não roda no CI (CONSTRAINTS.md, "Como medir a fluidez").
// Aqui se provam as contas e a decisão: o que conta como fora da meta e o que nem vale como medida.
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { expect, onTestFinished, test, vi } from 'vitest';

// O caminho numa variável: é um .mjs, sem tipos.
const FLUIDEZ = './fluidez.mjs';
const { avaliar, concluir, medirQuadros, mediana } = await import(FLUIDEZ);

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

test('R-10: com menos de três rodadas num trecho, a medida não vale', () => {
  const celular = { ...RODADAS_BOAS, abertura: [boa] };

  expect(avaliar({ ...AMBIENTE, computador: RODADAS_BOAS, celular }).invalida).toEqual([
    'celular, abertura: 1 de 3 rodadas',
  ]);
});

test('R-10: sem o trecho da página inteira, a medida não vale', () => {
  const { pagina: _, ...semPagina } = RODADAS_BOAS;

  expect(avaliar({ ...AMBIENTE, computador: semPagina, celular: RODADAS_BOAS }).invalida).toEqual([
    'computador, pagina: 0 de 3 rodadas',
  ]);
});

test('R-10: o comando sai com 0 dentro da meta, 1 fora dela e 2 quando a medida não vale', () => {
  const erros = vi.spyOn(console, 'error').mockImplementation(() => {});
  vi.spyOn(console, 'log').mockImplementation(() => {});
  onTestFinished(() => {
    vi.restoreAllMocks();
  });

  expect(concluir({ invalida: [], falhas: [] })).toBe(0);
  expect(concluir({ invalida: [], falhas: ['celular, pagina'] })).toBe(1);
  expect(concluir({ invalida: ['sem placa de vídeo'], falhas: ['celular, pagina'] })).toBe(2);
  expect(erros).toHaveBeenCalledWith('Fora da meta: celular, pagina');
});

// A medida abre um navegador com placa de vídeo, e aqui não dá para rodá-la: o teste lê o que ela manda ao Chrome.
test('R-10: o celular é medido com o processador 4 vezes mais lento, e o computador, sem lentidão', () => {
  const script = readFileSync(resolve(import.meta.dirname, FLUIDEZ), 'utf8');
  const aparelhos = script.slice(script.indexOf('const APARELHOS'), script.indexOf('export const mediana'));

  expect([...aparelhos.matchAll(/nome: '(\w+)'|lentidao: (\d+)/g)].map((m) => m[1] ?? Number(m[2]))).toEqual([
    'computador',
    1,
    'celular',
    4,
  ]);
  expect(script).toContain("cdp.send('Emulation.setCPUThrottlingRate', { rate: lentidao })");
});

const vivo = (pid: number) => {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
};

test.each(['SIGINT', 'SIGTERM'] as const)(
  'R-10: com %s só no script, o servidor fecha junto',
  async (sinal) => {
    const pasta = mkdtempSync(join(tmpdir(), 'fluidez-'));
    writeFileSync(join(pasta, 'index.html'), '<!doctype html><title>Teste</title>');
    const modulo = pathToFileURL(resolve(import.meta.dirname, FLUIDEZ)).href;
    const script = spawn(
      process.execPath,
      [
        '--input-type=module',
        '--eval',
        `import { servir } from ${JSON.stringify(modulo)};
       const servidor = await servir({ porta: 4178, pasta: ${JSON.stringify(pasta)} });
       console.log(servidor.pid);
       setInterval(() => {}, 1000);`,
      ],
      { stdio: ['ignore', 'pipe', 'inherit'] },
    );
    let servidor = 0;
    onTestFinished(() => {
      script.kill('SIGKILL');
      if (servidor && vivo(servidor)) process.kill(servidor, 'SIGKILL');
      rmSync(pasta, { recursive: true });
    });
    const [saida] = await once(script.stdout, 'data');
    servidor = Number(saida);
    expect(vivo(servidor)).toBe(true);

    script.kill(sinal);
    await once(script, 'exit');

    await expect.poll(() => vivo(servidor), { timeout: 5000 }).toBe(false);
  },
  20_000,
);
