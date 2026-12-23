// O número do WhatsApp entra na versão construída pela variável VITE_WHATSAPP (SPEC.md, "Variáveis de
// construção"). Cada teste constrói o site de verdade numa pasta temporária, com a variável de um jeito.
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, expect, test } from 'vitest';

const RAIZ = resolve(import.meta.dirname, '..');
let saida: string;

beforeEach(() => {
  saida = mkdtempSync(join(tmpdir(), 'floway-construcao-'));
});

afterEach(() => {
  rmSync(saida, { recursive: true });
});

/** Constrói o site com a variável dada e devolve o código de saída e o que apareceu no terminal. */
function construir(numero: string | undefined) {
  const env = { ...process.env, NODE_ENV: 'production', VITE_WHATSAPP: numero };
  const r = spawnSync(
    process.execPath,
    [join(RAIZ, 'node_modules/vite/bin/vite.js'), 'build', '--outDir', saida],
    {
      cwd: RAIZ,
      env,
      encoding: 'utf8',
    },
  );
  return { codigo: r.status, terminal: r.stdout + r.stderr };
}

const enderecosDoWhatsapp = () =>
  readFileSync(join(saida, 'index.html'), 'utf8').match(/https:\/\/wa\.me\/[^"]*/g);

test('sem a variável, a construção usa o número de teste e avisa no terminal', () => {
  const { codigo, terminal } = construir(undefined);

  expect(codigo).toBe(0);
  expect(enderecosDoWhatsapp()).toEqual(['https://wa.me/5500000000000']);
  expect(terminal).toContain('número de teste');
});

test('com a variável malformada, a construção para e diz qual variável corrigir', () => {
  const { codigo, terminal } = construir('+55 00 00000-0000');

  expect(codigo).not.toBe(0);
  expect(terminal).toContain('VITE_WHATSAPP');
});

test('com a variável vazia, a construção para', () => {
  expect(construir('').codigo).not.toBe(0);
});

test('com a variável válida, a construção usa o número dela, sem o aviso', () => {
  const { codigo, terminal } = construir('550000000000');

  expect(codigo).toBe(0);
  expect(enderecosDoWhatsapp()).toEqual(['https://wa.me/550000000000']);
  expect(terminal).not.toContain('número de teste');
});
