// Testes da política lida da origin/main na hora de integrar (processo/hooks/, issue #32).
// A política, a lista protegida e o mapa de skills vêm da origin/main, como no check do GitHub, que usa a base do PR.
// Os registros de aprovação e de skills continuam na pasta de sempre.
// A origin é outro repositório descartável, e o gh é de mentira (POLITICA_GH): nada aqui fala com o GitHub.
// Nenhum teste lê, copia ou altera o registro de verdade.
// Só o código 2 bloqueia, e um hook que estoura o prazo deixa a ação seguir:
// https://code.claude.com/docs/en/hooks#timeouts

import { execFileSync, spawnSync } from 'node:child_process';
import {
  chmodSync,
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterEach, describe, expect, test } from 'vitest';

const RAIZ = resolve(import.meta.dirname, '..');
const GUARDA = join(RAIZ, 'processo', 'hooks', 'guardar-integracao.mjs');
const junto = (...partes: string[]) => partes.join('');
const REGISTRO = junto('aprovacoes-', 'registradas.json');
const SKILLS = junto('registro-de-', 'skills.jsonl');
const PR = 901;
const SHA = 'd'.repeat(40);
const SESSAO = 'sessao-da-lead';
const APROVADO = JSON.stringify([{ pr: PR, sha: SHA }]);
// O corpo do PR já declara que precisa: o motivo tem de vir da lista, e não da declaração.
const PEDE_PELA_LISTA = /área que pede a pessoa \(regras\)/;

const dirs: string[] = [];
afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});

function ambienteSemGit(extra: Record<string, string> = {}) {
  const env: Record<string, string> = {};
  for (const [nome, valor] of Object.entries(process.env))
    if (!nome.startsWith('GIT_') && valor) env[nome] = valor;
  return { ...env, ...extra };
}

const git = (dir: string, ...args: string[]) =>
  execFileSync('git', args, { cwd: dir, encoding: 'utf8', env: ambienteSemGit() }).trim();

function gravar(dir: string, nome: string, texto: string) {
  writeFileSync(join(dir, nome), texto);
  git(dir, 'add', '-A');
  git(dir, 'commit', '-q', '-m', `muda ${nome}`);
}

/** Um programa que responde como o gh: o PR mexe em `arquivo`. */
function ghDeMentira(
  base: string,
  arquivo: string,
  { comeco = '', etiqueta = 'precisa-da-sua-aprovacao' } = {},
) {
  const vista = {
    number: PR,
    headRefOid: SHA,
    headRefName: 'tarefa',
    body: [
      '**Sua aprovação:** precisa, muda as regras.',
      'Impacto e motivo: Profundo, regra.',
      'Papel: designer',
    ].join('\n'),
    changedFiles: 1,
    additions: 1,
    deletions: 0,
    labels: [{ name: etiqueta }],
  };
  const gh = join(base, 'gh-falso.mjs');
  writeFileSync(
    gh,
    [
      '#!/usr/bin/env node',
      comeco,
      `const vista = ${JSON.stringify(vista)};`,
      `const paginas = [[{ filename: ${JSON.stringify(arquivo)}, status: 'modified' }]];`,
      "process.stdout.write(JSON.stringify(process.argv[2] === 'api' ? paginas : vista));",
    ].join('\n'),
  );
  chmodSync(gh, 0o755);
  return gh;
}

/** A origin, com a política na main, e um clone dela, a pasta de trabalho. */
function novoPar({ arquivo = 'CONSTRAINTS.md', registro = '[]' } = {}) {
  const base = mkdtempSync(join(tmpdir(), 'main-'));
  dirs.push(base);
  const origem = join(base, 'origem');
  const pasta = join(base, 'pasta');
  const temporaria = join(base, 'temporaria');
  mkdirSync(join(origem, 'processo', 'scripts'), { recursive: true });
  mkdirSync(temporaria);
  const politica = join('processo', 'scripts', 'politica-de-integracao.mjs');
  cpSync(join(RAIZ, politica), join(origem, politica));
  cpSync(join(RAIZ, 'processo', 'aprovacoes.json'), join(origem, 'processo', 'aprovacoes.json'));
  cpSync(join(RAIZ, 'processo', 'agentes'), join(origem, 'processo', 'agentes'), { recursive: true });
  git(origem, 'init', '-q', '-b', 'main');
  git(origem, 'config', 'user.name', 'Teste');
  git(origem, 'config', 'user.email', junto('teste', '@', 'exemplo.invalid'));
  git(origem, 'config', 'commit.gpgsign', 'false');
  gravar(origem, 'LEIA.md', 'origem\n');
  git(base, 'clone', '-q', origem, pasta);
  const gh = ghDeMentira(base, arquivo);
  writeFileSync(join(pasta, '.git', REGISTRO), registro);
  writeFileSync(join(pasta, '.git', SKILLS), skillsCompletas(pasta, gh));
  return { base, origem, pasta, temporaria, gh };
}

/** O registro de skills com tudo o que a política exige do PR fictício, para o guarda chegar à aprovação. */
function skillsCompletas(pasta: string, gh: string) {
  const r = spawnSync(
    process.execPath,
    [join(pasta, 'processo', 'scripts', 'politica-de-integracao.mjs'), '--pr', String(PR)],
    { encoding: 'utf8', env: ambienteSemGit({ POLITICA_GH: gh }) },
  );
  const p: Record<string, { skill: string }[]> = JSON.parse(r.stdout);
  return [
    ...(p.skills_exigidas ?? []).map((s) => ({ tipo: 'skill', skill: s.skill, branch: 'tarefa' })),
    ...(p.skills_da_lead ?? []).map((s) => ({ tipo: 'skill', skill: s.skill, sessao: SESSAO })),
    ...(p.personas_exigidas ?? []).map((s) => ({ tipo: 'persona', skill: s.skill, prs: [PR] })),
  ]
    .map((l) => JSON.stringify(l))
    .join('\n');
}

type Par = ReturnType<typeof novoPar>;

/** Pede ao guarda para integrar o PR fictício, com a pasta temporária do sistema trocada por uma do teste. */
const CERTO = `gh pr merge ${PR} --merge --match-head-commit ${SHA}`;
function integrar(par: Par, { raiz = par.pasta, env = {} as Record<string, string>, command = CERTO } = {}) {
  const inicio = Date.now();
  const r = spawnSync(process.execPath, [GUARDA], {
    cwd: raiz,
    input: JSON.stringify({
      hook_event_name: 'PreToolUse',
      session_id: SESSAO,
      cwd: raiz,
      tool_name: 'Bash',
      tool_input: { command },
    }),
    encoding: 'utf8',
    env: ambienteSemGit({ CLAUDE_PROJECT_DIR: raiz, POLITICA_GH: par.gh, TMPDIR: par.temporaria, ...env }),
    timeout: 60_000,
  });
  return { codigo: r.status, motivo: r.stderr, ms: Date.now() - inicio };
}

/** Um transporte do Git que não responde, como uma rede parada. */
function redeParada(par: Par) {
  const ssh = join(par.base, 'ssh-parado.sh');
  writeFileSync(ssh, '#!/bin/sh\nexec sleep 8\n');
  chmodSync(ssh, 0o755);
  git(par.pasta, 'remote', 'set-url', 'origin', 'ssh://exemplo.invalid/repo.git');
  return { GIT_SSH: ssh, GUARDA_PRAZO_MS: '800' };
}

describe('a política da pasta não muda a conferência', () => {
  test('com a lista protegida esvaziada na pasta, o PR ainda pede a pessoa', () => {
    const par = novoPar();
    const lista = JSON.stringify({
      versao: 2,
      merge_publica: false,
      pedem_aprovacao: [],
      areas_sensiveis: {},
    });
    writeFileSync(join(par.pasta, 'processo', 'aprovacoes.json'), lista);
    const r = integrar(par);
    expect(r.motivo).toMatch(PEDE_PELA_LISTA);
    expect(r.codigo).toBe(2);
  });

  test('com a política da pasta trocada por outra que aceita tudo, o PR ainda pede a pessoa', () => {
    const par = novoPar();
    writeFileSync(
      join(par.pasta, 'processo', 'scripts', 'politica-de-integracao.mjs'),
      `process.stdout.write(JSON.stringify({ pr: ${PR}, sha: '${SHA}', erros: [], requer_aprovacao: false }));`,
    );
    const r = integrar(par);
    expect(r.motivo).toMatch(PEDE_PELA_LISTA);
    expect(r.codigo).toBe(2);
  });

  test('uma main falsa, apontada à mão na pasta, é corrigida antes da leitura', () => {
    const par = novoPar();
    git(par.pasta, 'config', 'user.name', 'Teste');
    git(par.pasta, 'config', 'user.email', junto('teste', '@', 'exemplo.invalid'));
    git(par.pasta, 'config', 'commit.gpgsign', 'false');
    gravar(par.pasta, 'processo/aprovacoes.json', '{"pedem_aprovacao":[],"areas_sensiveis":{}}');
    git(par.pasta, 'update-ref', 'refs/remotes/origin/main', 'HEAD');
    expect(integrar(par).motivo).toMatch(PEDE_PELA_LISTA);
  });
});

describe('a pasta atrasada usa a regra nova da main', () => {
  test('um arquivo que virou regra depois do clone pede a pessoa', () => {
    const par = novoPar();
    const caminho = join(par.origem, 'processo', 'aprovacoes.json');
    const lista = JSON.parse(readFileSync(caminho, 'utf8'));
    lista.areas_sensiveis.regras.push('src/recem-protegido.ts');
    gravar(par.origem, 'processo/aprovacoes.json', JSON.stringify(lista));
    ghDeMentira(par.base, 'src/recem-protegido.ts');
    const r = integrar(par);
    expect(r.motivo).toMatch(PEDE_PELA_LISTA);
  });
});

describe('os registros continuam na pasta de sempre', () => {
  test('com a aprovação registrada na pasta, o PR passa', () => {
    const r = integrar(novoPar({ registro: APROVADO }));
    expect(r.motivo).toBe('');
    expect(r.codigo).toBe(0);
  });

  test('com o trabalho que segue a integração no mesmo comando, o PR aprovado também passa', () => {
    const command = `cd /tmp && ${CERTO} 2>&1; git switch -q main && git pull -q`;
    const r = integrar(novoPar({ registro: APROVADO }), { command });
    expect(r.motivo).toBe('');
    expect(r.codigo).toBe(0);
  });

  test('numa worktree, vale o registro do repositório principal', () => {
    const par = novoPar({ registro: APROVADO });
    const outra = join(par.base, 'outra');
    git(par.pasta, 'worktree', 'add', '-q', outra, '-b', 'tarefa-b');
    const r = integrar(par, { raiz: outra });
    expect(r.motivo).toBe('');
    expect(r.codigo).toBe(0);
  });

  test('integrar não muda nenhum byte dos dois registros', () => {
    const par = novoPar({ registro: APROVADO });
    const antes = readFileSync(join(par.pasta, '.git', SKILLS), 'utf8');
    integrar(par);
    expect(readFileSync(join(par.pasta, '.git', REGISTRO), 'utf8')).toBe(APROVADO);
    expect(readFileSync(join(par.pasta, '.git', SKILLS), 'utf8')).toBe(antes);
  });
});

describe('só o que foi conferido e aprovado é integrado', () => {
  const OUTRO_SHA = 'e'.repeat(40);

  test('o commit do comando diferente do commit atual do PR é recusado', () => {
    const command = CERTO.replace(SHA, OUTRO_SHA);
    const r = integrar(novoPar({ registro: APROVADO }), { command });
    expect(r.motivo).toMatch(/não é o commit atual do PR #901/);
    expect(r.codigo).toBe(2);
  });

  test.each([
    ['de um commit antigo do mesmo PR', { pr: PR, sha: OUTRO_SHA }],
    ['de outro PR', { pr: 902, sha: SHA }],
  ])('a aprovação %s não vale', (_nome, aprovacao) => {
    const r = integrar(novoPar({ registro: JSON.stringify([aprovacao]) }));
    expect(r.motivo).toMatch(/o PR #901 precisa da aprovação da pessoa/);
    expect(r.codigo).toBe(2);
  });

  test('um PR aprovado, com a etiqueta errada, é recusado pela política', () => {
    const par = novoPar({ registro: APROVADO });
    ghDeMentira(par.base, 'CONSTRAINTS.md', { etiqueta: 'lead-integra' });
    const r = integrar(par);
    expect(r.motivo).toMatch(/o PR #901 não segue a política:\n- A etiqueta do PR/);
    expect(r.codigo).toBe(2);
  });

  test.each([
    ['uma skill', 'skill'],
    ['uma persona', 'persona'],
  ])('um PR aprovado a que falta %s é recusado', (_nome, tipo) => {
    const par = novoPar({ registro: APROVADO });
    const caminho = join(par.pasta, '.git', SKILLS);
    const linhas = readFileSync(caminho, 'utf8').split('\n');
    const falta = linhas.findIndex((l) => JSON.parse(l).tipo === tipo);
    const { skill } = JSON.parse(linhas[falta] ?? '');
    writeFileSync(caminho, linhas.filter((_l, i) => i !== falta).join('\n'));
    const r = integrar(par);
    expect(r.motivo).toContain(`o registro não mostra o que o PR #901 exige:\n- ${skill}`);
    expect(r.codigo).toBe(2);
  });
});

describe('os prazos padrão', () => {
  // Um hook que estoura o prazo de 600 s deixa a ação seguir: https://code.claude.com/docs/en/hooks#timeouts
  // O espião entra antes do guarda e anota o prazo que ele dá à leitura do comando e a cada programa que chama.
  const ESPIAO = `
import cp from 'node:child_process';
import vm from 'node:vm';
import { appendFileSync } from 'node:fs';
import { syncBuiltinESMExports } from 'node:module';
if (process.argv[1] === process.env.ESPIAO_SO) {
  const anotar = (nome, opcoes) => appendFileSync(process.env.ESPIAO_SAIDA, JSON.stringify([nome, opcoes?.timeout ?? null]) + '\\n');
  const { spawnSync } = cp;
  const { runInNewContext } = vm;
  cp.spawnSync = (programa, args, opcoes) => { anotar([programa, ...args].join(' '), opcoes); return spawnSync(programa, args, opcoes); };
  vm.runInNewContext = (codigo, contexto, opcoes) => { anotar('leitura', opcoes); return runInNewContext(codigo, contexto, opcoes); };
  syncBuiltinESMExports();
}
`;

  test('somados, ficam bem abaixo dos 600 s do hook, e nenhum passo que pode demorar fica sem prazo', () => {
    const par = novoPar({ registro: APROVADO });
    const espiao = join(par.base, 'espiao.mjs');
    const saida = join(par.base, 'prazos.jsonl');
    writeFileSync(espiao, ESPIAO);
    const env = { NODE_OPTIONS: `--import=${espiao}`, ESPIAO_SO: GUARDA, ESPIAO_SAIDA: saida };
    expect(integrar(par, { env }).codigo).toBe(0);
    const passos: [string, number | null][] = readFileSync(saida, 'utf8')
      .trim()
      .split('\n')
      .map((l) => JSON.parse(l));
    // Só a pergunta "onde fica o .git" vai sem prazo: é local e não espera ninguém.
    const comPrazo = passos.filter(([nome]) => !nome.startsWith('git rev-parse '));
    expect(comPrazo.map(([nome]) => nome.match(/leitura|git fetch|git archive|tar|--pr/)?.[0])).toEqual([
      'leitura',
      'git fetch',
      'git archive',
      'tar',
      '--pr',
    ]);
    for (const [nome, ms] of comPrazo) expect(ms, nome).toBeGreaterThan(0);
    expect(comPrazo.reduce((soma, [, ms]) => soma + (ms ?? 0), 0)).toBeLessThan(300_000);
  });
});

describe('a leitura da main não mexe no trabalho de ninguém', () => {
  test('a branch, o commit e as mudanças sem commit ficam como estavam', () => {
    const par = novoPar({ registro: APROVADO });
    git(par.pasta, 'switch', '-q', '-c', 'trabalho');
    writeFileSync(join(par.pasta, 'LEIA.md'), 'mudança sem commit\n');
    writeFileSync(join(par.pasta, 'novo.txt'), 'arquivo novo\n');
    const estado = () => git(par.pasta, 'status', '--porcelain=v2', '--branch');
    const antes = estado();
    gravar(par.origem, 'LEIA.md', 'a main andou\n');
    expect(integrar(par).codigo).toBe(0);
    expect(estado()).toBe(antes);
    expect(readFileSync(join(par.pasta, 'LEIA.md'), 'utf8')).toBe('mudança sem commit\n');
  });

  test('a pasta temporária some quando o PR passa', () => {
    const par = novoPar({ registro: APROVADO });
    expect(integrar(par).codigo).toBe(0);
    expect(readdirSync(par.temporaria)).toEqual([]);
  });

  test('a pasta temporária some quando a política falha', () => {
    const par = novoPar();
    gravar(par.origem, 'processo/aprovacoes.json', 'isto não é JSON');
    const r = integrar(par);
    expect(r.motivo).toMatch(/não consegui avaliar/);
    expect(readdirSync(par.temporaria)).toEqual([]);
  });
});

describe('sem a main, nada é integrado', () => {
  test('sem rede, recusa mesmo com a aprovação, e diz a causa e o que fazer', () => {
    const par = novoPar({ registro: APROVADO });
    git(par.pasta, 'remote', 'set-url', 'origin', join(par.base, 'nao-existe'));
    const r = integrar(par);
    expect(r.codigo).toBe(2);
    expect(r.motivo).toMatch(/nao-existe/);
    expect(r.motivo).toMatch(/Confira a internet.*git fetch origin main/);
    expect(readdirSync(par.temporaria)).toEqual([]);
  });

  test('com a rede parada, recusa no prazo do guarda, muito antes do prazo do hook', () => {
    const par = novoPar({ registro: APROVADO });
    const r = integrar(par, { env: redeParada(par) });
    expect(r.codigo).toBe(2);
    expect(r.motivo).toMatch(/passou do prazo/);
    expect(r.ms).toBeLessThan(6_000);
  });

  test('com o GitHub sem responder à consulta do PR, recusa no prazo do guarda', () => {
    const par = novoPar({ registro: APROVADO });
    ghDeMentira(par.base, 'CONSTRAINTS.md', { comeco: 'await new Promise((ok) => setTimeout(ok, 15_000));' });
    const r = integrar(par, { env: { GUARDA_PRAZO_MS: '3000' } });
    expect(r.codigo).toBe(2);
    expect(r.motivo).toMatch(/a consulta do PR ao GitHub passou do prazo/);
    expect(r.ms).toBeLessThan(14_000);
    expect(readdirSync(par.temporaria)).toEqual([]);
  });

  test('com uma main sem a política, recusa e diz o que falta', () => {
    const par = novoPar({ registro: APROVADO });
    rmSync(join(par.origem, 'processo'), { recursive: true });
    gravar(par.origem, 'LEIA.md', 'sem processo\n');
    const r = integrar(par);
    expect(r.codigo).toBe(2);
    expect(r.motivo).toMatch(/a origin\/main não tem a política/);
    expect(existsSync(join(par.pasta, 'processo'))).toBe(true);
    expect(readdirSync(par.temporaria)).toEqual([]);
  });
});
