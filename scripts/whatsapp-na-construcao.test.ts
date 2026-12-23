// O número do WhatsApp entra na versão construída pela variável VITE_WHATSAPP (SPEC.md, "Variáveis de
// construção"). Cada teste constrói o site de verdade numa pasta temporária, com a variável de um jeito.
import { spawnSync } from 'node:child_process';
import {
  cpSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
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

// O link do resumo é montado pelo código (R-08), e o link direto está no HTML: os dois saem da mesma variável.
test('o código leva o mesmo número do HTML, e não o de teste', () => {
  construir('550000000000');

  const codigo = readdirSync(join(saida, 'assets'))
    .filter((a) => a.endsWith('.js'))
    .map((a) => readFileSync(join(saida, 'assets', a), 'utf8'))
    .join('\n');
  expect(codigo).toContain('https://wa.me/');
  expect(codigo.match(/\b55\d{10,11}\b/g)).toEqual(['550000000000']);
});

// O .env.local mora na raiz do site, e a construção pode ser chamada de outra pasta. O site é copiado, para o
// teste não escrever um .env.local na pasta de quem trabalha.
test('com o .env.local malformado, a construção para também quando é chamada de outra pasta', () => {
  const site = join(saida, 'site');
  mkdirSync(site);
  for (const parte of ['index.html', 'package.json', 'vercel.json', 'vite.config.ts', 'src', 'public'])
    cpSync(join(RAIZ, parte), join(site, parte), { recursive: true });
  symlinkSync(join(RAIZ, 'node_modules'), join(site, 'node_modules'), 'junction');
  writeFileSync(join(site, '.env.local'), 'VITE_WHATSAPP=+55 00 00000-0000\n');
  const { VITE_WHATSAPP: _, ...env } = process.env;

  const r = spawnSync(
    process.execPath,
    [join(RAIZ, 'node_modules/vite/bin/vite.js'), 'build', site, '--config', join(site, 'vite.config.ts')],
    { cwd: saida, env: { ...env, NODE_ENV: 'production' }, encoding: 'utf8' },
  );

  expect(r.stdout + r.stderr).toContain('VITE_WHATSAPP: use só dígitos');
  expect(r.status).not.toBe(0);
});
