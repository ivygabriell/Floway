// Testes da política de integração (processo/scripts/politica-de-integracao.mjs, issue #24).
// Cada teste roda a política como o CI roda (--pr N), numa cópia descartável, com um gh falso (POLITICA_GH)
// que responde ao `gh pr view` e ao `gh api .../pulls/N/files`. Nada aqui fala com o GitHub.
//
// O formato da lista de arquivos é o da API do GitHub (o "diff entry"): `filename`, `status` e,
// no arquivo renomeado, `previous_filename`. A consulta devolve no máximo 3.000 arquivos.
// Fonte: https://docs.github.com/en/rest/pulls/pulls#list-pull-requests-files

import { spawnSync } from 'node:child_process';
import { chmodSync, cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterEach, describe, expect, test } from 'vitest';

const RAIZ = resolve(import.meta.dirname, '..');
const PR = 901;
const SHA = 'e'.repeat(40);

const dirs: string[] = [];
afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});

type Arquivo = { filename: string; status: string; previous_filename?: string };
type Pr = {
  body?: string;
  labels?: string[];
  changedFiles?: number;
  paginas: Arquivo[][];
  apiFalha?: boolean;
};

/** O ambiente sem as variáveis GIT_*, para nenhum comando cair no repositório de quem roda o teste. */
function ambienteSemGit(extra: Record<string, string> = {}) {
  const env: Record<string, string> = {};
  for (const [nome, valor] of Object.entries(process.env))
    if (!nome.startsWith('GIT_') && valor) env[nome] = valor;
  return { ...env, ...extra };
}

const CORPO_BASICO = [
  '**Sua aprovação:** não precisa, é ajuste local.',
  'Impacto e motivo: Básico, ajuste local.',
  'Papel: designer',
].join('\n');

/**
 * Uma cópia descartável da política, da lista de áreas e dos harnesses, e um gh falso.
 * O `gh pr view` devolve, em `files`, só o caminho novo e no máximo 100 arquivos, como o gh de verdade;
 * o `gh api ... --paginate --slurp` devolve as páginas da API.
 */
function rodarPolitica(pr: Pr) {
  const dir = mkdtempSync(join(tmpdir(), 'politica-'));
  dirs.push(dir);
  mkdirSync(join(dir, 'processo', 'scripts'), { recursive: true });
  cpSync(
    join(RAIZ, 'processo', 'scripts', 'politica-de-integracao.mjs'),
    join(dir, 'processo', 'scripts', 'politica-de-integracao.mjs'),
  );
  cpSync(join(RAIZ, 'processo', 'aprovacoes.json'), join(dir, 'processo', 'aprovacoes.json'));
  cpSync(join(RAIZ, 'processo', 'agentes'), join(dir, 'processo', 'agentes'), { recursive: true });
  const todos = pr.paginas.flat();
  const vista = {
    number: PR,
    headRefOid: SHA,
    headRefName: 'tarefa',
    body: pr.body ?? CORPO_BASICO,
    files: todos.slice(0, 100).map((f) => ({ path: f.filename })),
    changedFiles: pr.changedFiles ?? todos.length,
    additions: 1,
    deletions: 0,
    labels: (pr.labels ?? ['lead-integra']).map((name) => ({ name })),
  };
  writeFileSync(join(dir, 'vista.json'), JSON.stringify(vista));
  writeFileSync(join(dir, 'paginas.json'), JSON.stringify(pr.paginas));
  const gh = join(dir, 'gh-falso.mjs');
  writeFileSync(
    gh,
    [
      '#!/usr/bin/env node',
      "import { readFileSync } from 'node:fs';",
      'const args = process.argv.slice(2);',
      `const dir = ${JSON.stringify(dir)};`,
      // Sem process.exit depois de escrever: num pipe, fora do Linux, a saída longa seria cortada.
      "if (args[0] === 'pr' && args[1] === 'view') process.stdout.write(readFileSync(dir + '/vista.json', 'utf8'));",
      `else if (args[0] === 'api' && args[1] === 'repos/{owner}/{repo}/pulls/${PR}/files' && args.includes('--paginate') && args.includes('--slurp')) {`,
      `  if (${pr.apiFalha ? 'true' : 'false'}) { process.stderr.write('gh falso: sem rede'); process.exitCode = 1; }`,
      "  else process.stdout.write(readFileSync(dir + '/paginas.json', 'utf8'));",
      "} else { process.stderr.write('gh falso: chamada inesperada ' + args.join(' ')); process.exitCode = 1; }",
    ].join('\n'),
  );
  chmodSync(gh, 0o755);
  const r = spawnSync(
    process.execPath,
    [join(dir, 'processo', 'scripts', 'politica-de-integracao.mjs'), '--pr', String(PR)],
    {
      cwd: dir,
      encoding: 'utf8',
      env: ambienteSemGit({ POLITICA_GH: gh }),
      timeout: 30_000,
    },
  );
  const resultado = r.stdout ? JSON.parse(r.stdout) : null;
  return { codigo: r.status, erro: r.stderr, resultado };
}

const areas = (r: ReturnType<typeof rodarPolitica>) =>
  (r.resultado?.areas ?? []).map((a: { area: string }) => a.area);
const arquivosDaArea = (r: ReturnType<typeof rodarPolitica>, area: string) =>
  (r.resultado?.areas ?? []).find((a: { area: string }) => a.area === area)?.arquivos ?? [];

describe('renomear ou apagar um arquivo protegido conta como mexer nele', () => {
  test('renomear .npmrc para npmrc.txt toca a área de regras', () => {
    const r = rodarPolitica({
      paginas: [[{ filename: 'npmrc.txt', status: 'renamed', previous_filename: '.npmrc' }]],
    });
    expect(arquivosDaArea(r, 'regras')).toEqual(['.npmrc']);
  });

  test('renomear .npmrc pede a aprovação da pessoa', () => {
    const r = rodarPolitica({
      paginas: [[{ filename: 'npmrc.txt', status: 'renamed', previous_filename: '.npmrc' }]],
    });
    expect(r.resultado.requer_aprovacao).toBe(true);
  });

  test('renomear .npmrc num PR que se declara Básico não passa', () => {
    const r = rodarPolitica({
      paginas: [[{ filename: 'npmrc.txt', status: 'renamed', previous_filename: '.npmrc' }]],
    });
    expect(r.codigo).toBe(1);
    expect(r.resultado.erros.join('\n')).toMatch(/Área sensível pede Profundo/);
  });

  test('apagar CONSTRAINTS.md toca a área de regras', () => {
    const r = rodarPolitica({ paginas: [[{ filename: 'CONSTRAINTS.md', status: 'removed' }]] });
    expect(arquivosDaArea(r, 'regras')).toEqual(['CONSTRAINTS.md']);
  });

  test('o arquivo protegido na segunda página da consulta conta', () => {
    const primeira = Array.from({ length: 100 }, (_, i) => ({ filename: `src/a${i}.ts`, status: 'added' }));
    const r = rodarPolitica({ paginas: [primeira, [{ filename: 'package.json', status: 'modified' }]] });
    expect(arquivosDaArea(r, 'regras')).toEqual(['package.json']);
  });
});

describe('um PR com mais arquivos do que a consulta devolve não passa sem ser conferido', () => {
  test('3.001 arquivos no PR e 3.000 na consulta não passa e diz por quê', () => {
    const pagina = Array.from({ length: 3_000 }, (_, i) => ({ filename: `src/a${i}.ts`, status: 'added' }));
    const r = rodarPolitica({ paginas: [pagina], changedFiles: 3_001 });
    expect(r.codigo).toBe(1);
    expect(r.resultado.erros.join('\n')).toMatch(/3001 arquivos.*3000/);
  });

  test('sem o total de arquivos do PR não passa', () => {
    const r = rodarPolitica({
      paginas: [[{ filename: 'src/a.ts', status: 'modified' }]],
      changedFiles: Number.NaN,
    });
    expect(r.codigo).toBe(1);
    expect(r.resultado.erros.join('\n')).toMatch(/total de arquivos/);
  });

  test('quando a consulta dos arquivos falha, o PR não passa e o commit continua na resposta', () => {
    const r = rodarPolitica({ paginas: [[{ filename: 'src/a.ts', status: 'modified' }]], apiFalha: true });
    expect(r.codigo).toBe(1);
    expect(r.resultado.sha).toBe(SHA);
    expect(r.resultado.erros.join('\n')).toMatch(/lista de arquivos/);
  });
});

describe('o trabalho normal continua passando', () => {
  test('um PR Básico que só mexe em src/ passa', () => {
    const r = rodarPolitica({ paginas: [[{ filename: 'src/a.ts', status: 'modified' }]] });
    expect(r.resultado?.erros).toEqual([]);
    expect(r.codigo).toBe(0);
  });

  test('renomear um arquivo dentro de src/ não toca área sensível', () => {
    const r = rodarPolitica({
      paginas: [[{ filename: 'src/b.ts', status: 'renamed', previous_filename: 'src/a.ts' }]],
    });
    expect(areas(r)).toEqual([]);
    expect(r.codigo).toBe(0);
  });

  test('um PR com 150 arquivos fora das áreas sensíveis passa', () => {
    const pagina = Array.from({ length: 100 }, (_, i) => ({ filename: `src/a${i}.ts`, status: 'added' }));
    const segunda = Array.from({ length: 50 }, (_, i) => ({ filename: `src/b${i}.ts`, status: 'added' }));
    const r = rodarPolitica({ paginas: [pagina, segunda] });
    expect(r.resultado?.erros).toEqual([]);
    expect(r.codigo).toBe(0);
  });
});

describe('as configurações do PostCSS e da Vercel são protegidas', () => {
  test('mexer no .postcssrc.json toca a área de regras', () => {
    const r = rodarPolitica({ paginas: [[{ filename: '.postcssrc.json', status: 'added' }]] });
    expect(arquivosDaArea(r, 'regras')).toEqual(['.postcssrc.json']);
  });

  test('mexer no .postcssrc sem extensão toca a área de regras', () => {
    const r = rodarPolitica({ paginas: [[{ filename: '.postcssrc', status: 'added' }]] });
    expect(arquivosDaArea(r, 'regras')).toEqual(['.postcssrc']);
  });

  test('mexer no .vercelignore toca a área de regras', () => {
    const r = rodarPolitica({ paginas: [[{ filename: '.vercelignore', status: 'modified' }]] });
    expect(arquivosDaArea(r, 'regras')).toEqual(['.vercelignore']);
  });
});
