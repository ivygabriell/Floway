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

type Arquivo = { filename?: string; status: string; previous_filename?: string };
type Pr = {
  body?: string;
  labels?: string[];
  changedFiles?: number;
  paginas: Arquivo[][];
  apiFalha?: boolean;
  /** A resposta crua do `gh api`, no lugar das páginas. */
  respostaApi?: string;
  /** O commit que o `gh pr view` devolve da segunda vez em diante, como se o PR mudasse no meio da leitura. */
  shaDepois?: string;
  /** A segunda leitura do commit responde, mas sai com erro. */
  segundaLeituraFalha?: boolean;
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
    files: todos.slice(0, 100).map((f) => ({ path: f.filename ?? '' })),
    changedFiles: pr.changedFiles ?? todos.length,
    additions: 1,
    deletions: 0,
    labels: (pr.labels ?? ['lead-integra']).map((name) => ({ name })),
  };
  writeFileSync(join(dir, 'vista.json'), JSON.stringify(vista));
  writeFileSync(join(dir, 'vista2.json'), JSON.stringify({ ...vista, headRefOid: pr.shaDepois ?? SHA }));
  writeFileSync(join(dir, 'paginas.json'), pr.respostaApi ?? JSON.stringify(pr.paginas));
  const gh = join(dir, 'gh-falso.mjs');
  writeFileSync(
    gh,
    [
      '#!/usr/bin/env node',
      "import { existsSync, readFileSync, writeFileSync } from 'node:fs';",
      'const args = process.argv.slice(2);',
      `const dir = ${JSON.stringify(dir)};`,
      // Sem process.exit depois de escrever: num pipe, fora do Linux, a saída longa seria cortada.
      // O `gh pr view` devolve só os campos pedidos no --json, como o gh de verdade.
      "if (args[0] === 'pr' && args[1] === 'view') {",
      "  const vez = existsSync(dir + '/vezes') ? Number(readFileSync(dir + '/vezes', 'utf8')) : 0;",
      "  writeFileSync(dir + '/vezes', String(vez + 1));",
      "  const v = JSON.parse(readFileSync(dir + (vez === 0 ? '/vista.json' : '/vista2.json'), 'utf8'));",
      "  const campos = args[args.indexOf('--json') + 1].split(',');",
      `  if (vez > 0 && ${pr.segundaLeituraFalha ? 'true' : 'false'}) process.exitCode = 1;`,
      '  process.stdout.write(JSON.stringify(Object.fromEntries(campos.filter((c) => c in v).map((c) => [c, v[c]]))));',
      '}',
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

describe('a comparação de caminhos não depende de maiúsculas nem de quebra de linha', () => {
  test('processo/Hooks/registro.mjs, com maiúscula, toca a área de regras', () => {
    const r = rodarPolitica({ paginas: [[{ filename: 'processo/Hooks/registro.mjs', status: 'modified' }]] });
    expect(arquivosDaArea(r, 'regras')).toEqual(['processo/Hooks/registro.mjs']);
  });

  test('claude.md, em minúsculas, toca a área de regras', () => {
    const r = rodarPolitica({ paginas: [[{ filename: 'claude.md', status: 'added' }]] });
    expect(arquivosDaArea(r, 'regras')).toEqual(['claude.md']);
  });

  test('um nome com quebra de linha dentro de processo/hooks toca a área de regras', () => {
    const r = rodarPolitica({ paginas: [[{ filename: 'processo/hooks/a\nb.mjs', status: 'added' }]] });
    expect(arquivosDaArea(r, 'regras')).toEqual(['processo/hooks/a\nb.mjs']);
  });
});

describe('a pasta protegida também casa sozinha, como symlink ou submódulo', () => {
  test('api, sem nada depois, toca a área de regras', () => {
    const r = rodarPolitica({ paginas: [[{ filename: 'api', status: 'added' }]] });
    expect(arquivosDaArea(r, 'regras')).toEqual(['api']);
  });

  test('ferramentas, sem nada depois, toca a área de regras', () => {
    const r = rodarPolitica({ paginas: [[{ filename: 'ferramentas', status: 'added' }]] });
    expect(arquivosDaArea(r, 'regras')).toEqual(['ferramentas']);
  });

  test('apis, que só começa igual, não toca área sensível', () => {
    const r = rodarPolitica({ paginas: [[{ filename: 'apis', status: 'added' }]] });
    expect(areas(r)).toEqual([]);
  });
});

describe('a lista de arquivos precisa estar inteira', () => {
  test('um item sem filename não passa', () => {
    const r = rodarPolitica({ paginas: [[{ status: 'modified' }]] });
    expect(r.codigo).toBe(1);
    expect(r.resultado.erros.join('\n')).toMatch(/sem o nome/);
  });

  test('um item repetido entre páginas não passa, porque a lista fica com menos arquivos do que o total', () => {
    const item = { filename: 'src/a.ts', status: 'modified' };
    const r = rodarPolitica({ paginas: [[item], [item]], changedFiles: 2 });
    expect(r.codigo).toBe(1);
    expect(r.resultado.erros.join('\n')).toMatch(/2 arquivos.*1/);
  });

  test('mais arquivos do que o total do PR não passa', () => {
    const r = rodarPolitica({
      paginas: [
        [
          { filename: 'src/a.ts', status: 'modified' },
          { filename: 'src/b.ts', status: 'modified' },
        ],
      ],
      changedFiles: 1,
    });
    expect(r.codigo).toBe(1);
  });

  test('um arquivo renomeado com o total maior do que os itens recebidos não passa', () => {
    const r = rodarPolitica({
      paginas: [[{ filename: 'src/b.ts', status: 'renamed', previous_filename: 'src/a.ts' }]],
      changedFiles: 2,
    });
    expect(r.codigo).toBe(1);
    expect(r.resultado.erros.join('\n')).toMatch(/2 arquivos.*1/);
  });

  test('o commit que muda durante a leitura não passa', () => {
    const r = rodarPolitica({
      paginas: [[{ filename: 'src/a.ts', status: 'modified' }]],
      shaDepois: 'c'.repeat(40),
    });
    expect(r.codigo).toBe(1);
    expect(r.resultado.erros.join('\n')).toMatch(/mudou durante a leitura/);
  });

  test('a resposta da API num formato desconhecido não passa', () => {
    const r = rodarPolitica({ paginas: [], respostaApi: '{"message": "Not Found"}' });
    expect(r.codigo).toBe(1);
    expect(r.resultado.erros.join('\n')).toMatch(/formato que não conheço/);
  });

  test('a resposta da API acima de 1 MB é lida inteira e passa', () => {
    const pagina = Array.from({ length: 2_000 }, (_, i) => ({
      filename: `src/${'x'.repeat(600)}${i}.ts`,
      status: 'added',
    }));
    const r = rodarPolitica({ paginas: [pagina] });
    expect(JSON.stringify([pagina]).length).toBeGreaterThan(1_000_000);
    expect(r.resultado?.erros).toEqual([]);
    expect(r.codigo).toBe(0);
  });
});

describe('a escolha das personas conta os itens da API', () => {
  const CORPO_PADRAO = [
    '**Sua aprovação:** não precisa, é mudança de comportamento sem área sensível.',
    'Impacto e motivo: Padrão, muda comportamento.',
    'Papel: designer',
  ].join('\n');

  test('um arquivo renomeado e outro mudado, com poucas linhas, pedem só o code-reviewer', () => {
    const r = rodarPolitica({
      body: CORPO_PADRAO,
      paginas: [
        [
          { filename: 'src/b.ts', status: 'renamed', previous_filename: 'src/a.ts' },
          { filename: 'src/c.ts', status: 'modified' },
        ],
      ],
    });
    expect(r.resultado.personas_exigidas.map((p: { skill: string }) => p.skill)).toEqual([
      'agent-skills:code-reviewer',
    ]);
  });
});

describe('as configurações do PostCSS e da Vercel são protegidas também numa subpasta', () => {
  test('site/.postcssrc.json toca a área de regras', () => {
    const r = rodarPolitica({ paginas: [[{ filename: 'site/.postcssrc.json', status: 'added' }]] });
    expect(arquivosDaArea(r, 'regras')).toEqual(['site/.postcssrc.json']);
  });

  test('site/.vercelignore toca a área de regras', () => {
    const r = rodarPolitica({ paginas: [[{ filename: 'site/.vercelignore', status: 'added' }]] });
    expect(arquivosDaArea(r, 'regras')).toEqual(['site/.vercelignore']);
  });
});

describe('segunda passada da revisão: a comparação segue a caixa do Unicode', () => {
  test('o s longo (U+017F) no nome da pasta toca a área de regras', () => {
    const nome = 'proce\u017Fso/hooks/x.mjs';
    const r = rodarPolitica({ paginas: [[{ filename: nome, status: 'added' }]] });
    expect(arquivosDaArea(r, 'regras')).toEqual([nome]);
  });
});

describe('issue #32: a segunda leitura do commit precisa dar certo', () => {
  test('com a segunda leitura saindo com erro, o PR não passa, mesmo com o mesmo commit na resposta', () => {
    const r = rodarPolitica({
      paginas: [[{ filename: 'src/a.ts', status: 'modified' }]],
      segundaLeituraFalha: true,
    });
    expect(r.codigo).toBe(1);
    expect(r.resultado.erros.join()).toMatch(/mudou durante a leitura/);
  });
});

describe('issue #32: o que pode desligar os hooks ou trocar o destino do WhatsApp é regra', () => {
  test('.claude/settings.local.json toca a área de regras', () => {
    const r = rodarPolitica({ paginas: [[{ filename: '.claude/settings.local.json', status: 'added' }]] });
    expect(arquivosDaArea(r, 'regras')).toEqual(['.claude/settings.local.json']);
  });

  test('.claude/settings.json continua na área de regras', () => {
    const r = rodarPolitica({ paginas: [[{ filename: '.claude/settings.json', status: 'modified' }]] });
    expect(arquivosDaArea(r, 'regras')).toEqual(['.claude/settings.json']);
  });

  test('uma skill dentro de .claude toca a área de regras', () => {
    const r = rodarPolitica({ paginas: [[{ filename: '.claude/skills/x/SKILL.md', status: 'added' }]] });
    expect(arquivosDaArea(r, 'regras')).toEqual(['.claude/skills/x/SKILL.md']);
  });

  test('src/config.ts toca a área de regras', () => {
    const r = rodarPolitica({ paginas: [[{ filename: 'src/config.ts', status: 'modified' }]] });
    expect(arquivosDaArea(r, 'regras')).toEqual(['src/config.ts']);
  });

  test('src/config.test.ts e src/principal.ts não tocam nenhuma área', () => {
    const r = rodarPolitica({
      paginas: [
        [
          { filename: 'src/config.test.ts', status: 'modified' },
          { filename: 'src/principal.ts', status: 'modified' },
        ],
      ],
    });
    expect(areas(r)).toEqual([]);
  });
});

describe('issue #32: os nomes que o macOS trata como o mesmo arquivo tocam a mesma área', () => {
  test('o \u00DF no lugar de ss', () => {
    const nome = 'proce\u00DFo/hooks/x.mjs';
    const r = rodarPolitica({ paginas: [[{ filename: nome, status: 'added' }]] });
    expect(arquivosDaArea(r, 'regras')).toEqual([nome]);
  });

  test('o \u1E9E, a versão maiúscula, no lugar de ss', () => {
    const nome = 'proce\u1E9Eo/hooks/x.mjs';
    const r = rodarPolitica({ paginas: [[{ filename: nome, status: 'added' }]] });
    expect(arquivosDaArea(r, 'regras')).toEqual([nome]);
  });

  test('a ligadura fi no lugar de fi', () => {
    const nome = 'src/con\uFB01g.ts';
    const r = rodarPolitica({ paginas: [[{ filename: nome, status: 'added' }]] });
    expect(arquivosDaArea(r, 'regras')).toEqual([nome]);
  });
});
