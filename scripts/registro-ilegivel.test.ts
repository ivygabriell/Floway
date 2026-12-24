// Testes do registro de aprovações que não dá para ler (processo/hooks/registro.mjs, issue #27).
// Um registro corrompido nunca é sobrescrito: o hook que registra avisa e não grava, e o guarda do merge
// diz que não conseguiu ler, em vez de pedir a aprovação de novo.
// Tudo roda num repositório Git descartável, sem as variáveis GIT_* e com um gh falso (POLITICA_GH).
// Nenhum teste lê, copia ou altera o registro de verdade.
//
// A frase de aprovação é só da pessoa: aqui ela é montada em partes, sempre com um PR fictício.

import { execFileSync, spawnSync } from 'node:child_process';
import {
  chmodSync,
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterEach, describe, expect, test } from 'vitest';

const RAIZ = resolve(import.meta.dirname, '..');
const HOOKS = join(RAIZ, 'processo', 'hooks');
const junto = (...partes: string[]) => partes.join('');
const REGISTRO = junto('aprovacoes-', 'registradas.json');
const SKILLS = junto('registro-de-', 'skills.jsonl');
const PR = 901;
const SHA = 'd'.repeat(40);
const FRASE = junto('apro', 'vo #', String(PR));
const SESSAO = 'sessao-da-lead';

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

/**
 * Um repositório descartável com a política, os harnesses e um gh falso.
 * O PR fictício mexe no CONSTRAINTS.md, que é regra: precisa da aprovação da pessoa.
 */
function novoRepo(registro?: string, { semGit = false } = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'registro-'));
  dirs.push(dir);
  const git = (...args: string[]) => execFileSync('git', args, { cwd: dir, env: ambienteSemGit() });
  if (!semGit) git('init', '-q', '-b', 'main');
  mkdirSync(join(dir, 'processo', 'scripts'), { recursive: true });
  cpSync(
    join(RAIZ, 'processo', 'scripts', 'politica-de-integracao.mjs'),
    join(dir, 'processo', 'scripts', 'politica-de-integracao.mjs'),
  );
  cpSync(join(RAIZ, 'processo', 'aprovacoes.json'), join(dir, 'processo', 'aprovacoes.json'));
  cpSync(join(RAIZ, 'processo', 'agentes'), join(dir, 'processo', 'agentes'), { recursive: true });
  // A integração lê a política da origin/main (issue #32): aqui a origin é o próprio repositório descartável.
  if (!semGit) {
    git('config', 'user.name', 'Teste');
    git('config', 'user.email', junto('teste', '@', 'exemplo.invalid'));
    git('config', 'commit.gpgsign', 'false');
    git('add', 'processo');
    git('commit', '-q', '-m', 'a política');
    git('remote', 'add', 'origin', dir);
  }
  if (registro !== undefined) writeFileSync(join(dir, '.git', REGISTRO), registro);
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
    labels: [{ name: 'precisa-da-sua-aprovacao' }],
  };
  writeFileSync(join(dir, 'vista.json'), JSON.stringify(vista));
  writeFileSync(
    join(dir, 'paginas.json'),
    JSON.stringify([[{ filename: 'CONSTRAINTS.md', status: 'modified' }]]),
  );
  const gh = join(dir, 'gh-falso.mjs');
  writeFileSync(
    gh,
    [
      '#!/usr/bin/env node',
      "import { readFileSync } from 'node:fs';",
      'const args = process.argv.slice(2);',
      `const dir = ${JSON.stringify(dir)};`,
      // Só os campos pedidos no --json, como o gh de verdade.
      "if (args[0] === 'pr' && args[1] === 'view') { const v = JSON.parse(readFileSync(dir + '/vista.json', 'utf8')); const campos = args[args.indexOf('--json') + 1].split(','); process.stdout.write(JSON.stringify(Object.fromEntries(campos.filter((c) => c in v).map((c) => [c, v[c]])))); }",
      "else if (args[0] === 'api') process.stdout.write(readFileSync(dir + '/paginas.json', 'utf8'));",
      "else { process.stderr.write('gh falso: chamada inesperada'); process.exitCode = 1; }",
    ].join('\n'),
  );
  chmodSync(gh, 0o755);
  return { dir, gh, caminho: join(dir, '.git', REGISTRO) };
}

/** O registro de skills com tudo o que a política exige do PR fictício, para o guarda chegar à aprovação. */
function registrarSkills(dir: string, gh: string, linhaExtra?: string) {
  const r = spawnSync(
    process.execPath,
    [join(dir, 'processo', 'scripts', 'politica-de-integracao.mjs'), '--pr', String(PR)],
    {
      encoding: 'utf8',
      env: ambienteSemGit({ POLITICA_GH: gh }),
    },
  );
  const politica = JSON.parse(r.stdout);
  const linhas = [
    ...politica.skills_exigidas.map((s: { skill: string }) => ({
      tipo: 'skill',
      skill: s.skill,
      branch: 'tarefa',
    })),
    ...politica.skills_da_lead.map((s: { skill: string }) => ({
      tipo: 'skill',
      skill: s.skill,
      sessao: SESSAO,
    })),
    ...politica.personas_exigidas.map((s: { skill: string }) => ({
      tipo: 'persona',
      skill: s.skill,
      prs: [PR],
    })),
  ];
  // A linha extra vai na frente: o some() para no primeiro item que confere, e uma linha estragada no fim nunca seria lida.
  const texto = [...(linhaExtra === undefined ? [] : [linhaExtra]), ...linhas.map((l) => JSON.stringify(l))];
  writeFileSync(join(dir, '.git', SKILLS), texto.join('\n'));
}

function rodarRegistro(registro?: string, opcoes: { semGit?: boolean } = {}) {
  const repo = novoRepo(registro, opcoes);
  const r = spawnSync(process.execPath, [join(HOOKS, 'registrar-aprovacao.mjs')], {
    input: JSON.stringify({ hook_event_name: 'UserPromptSubmit', cwd: repo.dir, prompt: FRASE }),
    encoding: 'utf8',
    env: ambienteSemGit({ CLAUDE_PROJECT_DIR: repo.dir, POLITICA_GH: repo.gh }),
    timeout: 30_000,
  });
  const depois = existsSync(repo.caminho) ? readFileSync(repo.caminho, 'utf8') : null;
  return { codigo: r.status, saida: r.stdout, depois };
}

function rodarMerge(registro?: string, linhaExtraDeSkills?: string) {
  const repo = novoRepo(registro);
  registrarSkills(repo.dir, repo.gh, linhaExtraDeSkills);
  const r = spawnSync(process.execPath, [join(HOOKS, 'guardar-integracao.mjs')], {
    input: JSON.stringify({
      hook_event_name: 'PreToolUse',
      session_id: SESSAO,
      cwd: repo.dir,
      tool_name: 'Bash',
      tool_input: { command: `gh pr merge ${PR} --merge --match-head-commit ${SHA}` },
    }),
    encoding: 'utf8',
    env: ambienteSemGit({ CLAUDE_PROJECT_DIR: repo.dir, POLITICA_GH: repo.gh }),
    timeout: 30_000,
  });
  return { codigo: r.status, motivo: r.stderr };
}

describe('um registro que não dá para ler nunca é sobrescrito', () => {
  test('o registro com JSON quebrado fica como estava', () => {
    const r = rodarRegistro('[{"pr": 5, "sha": "abc"');
    expect(r.depois).toBe('[{"pr": 5, "sha": "abc"');
  });

  test('o registro com JSON quebrado recebe o aviso e nada é registrado', () => {
    const r = rodarRegistro('[{"pr": 5, "sha": "abc"');
    expect(r.codigo).toBe(0);
    expect(r.saida).toMatch(/Não registrei a aprovação do PR #901/);
    expect(r.saida).toMatch(/não dá para ler/);
  });

  test('o registro que é um objeto, e não uma lista, fica como estava e recebe o aviso', () => {
    const r = rodarRegistro('{"pr": 5}');
    expect(r.depois).toBe('{"pr": 5}');
    expect(r.saida).toMatch(/não dá para ler/);
  });

  test('o registro vazio, sem nenhum byte, fica como estava e recebe o aviso', () => {
    const r = rodarRegistro('');
    expect(r.depois).toBe('');
    expect(r.saida).toMatch(/não dá para ler/);
  });
});

describe('o registro que dá para ler continua recebendo a aprovação', () => {
  test('sem registro, o hook cria um com a aprovação', () => {
    const r = rodarRegistro(undefined);
    expect(JSON.parse(r.depois ?? '[]').map((a: { pr: number }) => a.pr)).toEqual([PR]);
  });

  test('com uma lista vazia, o hook acrescenta a aprovação', () => {
    const r = rodarRegistro('[]');
    expect(JSON.parse(r.depois ?? '[]').map((a: { pr: number }) => a.pr)).toEqual([PR]);
  });
});

describe('o guarda do merge e o registro', () => {
  test('com o registro ilegível, o merge é bloqueado e o guarda diz que não conseguiu ler', () => {
    const r = rodarMerge('[{"pr": 901');
    expect(r.codigo).toBe(2);
    expect(r.motivo).toMatch(/não dá para ler/);
  });

  test('com a aprovação no commit atual, o merge passa', () => {
    const r = rodarMerge(JSON.stringify([{ pr: PR, sha: SHA }]));
    expect(r.motivo).toBe('');
    expect(r.codigo).toBe(0);
  });

  test('sem a aprovação, o merge é bloqueado e pede a frase à pessoa', () => {
    const r = rodarMerge('[]');
    expect(r.codigo).toBe(2);
    expect(r.motivo).toMatch(/precisa da aprovação da pessoa/);
  });
});

describe('um item inválido torna o registro ilegível', () => {
  test('o registro [null] fica como estava e recebe o aviso', () => {
    const r = rodarRegistro('[null]');
    expect(r.depois).toBe('[null]');
    expect(r.saida).toMatch(/não dá para ler/);
  });

  test('o registro com o número do PR em texto fica como estava e recebe o aviso', () => {
    const r = rodarRegistro('[{"pr": "5", "sha": "abc"}]');
    expect(r.depois).toBe('[{"pr": "5", "sha": "abc"}]');
    expect(r.saida).toMatch(/não dá para ler/);
  });

  test('o registro com o commit que não é texto fica como estava e recebe o aviso', () => {
    const r = rodarRegistro('[{"pr": 5, "sha": 7}]');
    expect(r.depois).toBe('[{"pr": 5, "sha": 7}]');
    expect(r.saida).toMatch(/não dá para ler/);
  });

  test('com o registro [null], o merge é bloqueado com o código 2', () => {
    const r = rodarMerge('[null]');
    expect(r.codigo).toBe(2);
    expect(r.motivo).toMatch(/não dá para ler/);
  });
});

describe('o guarda sai com 2 em qualquer erro', () => {
  test('uma linha null no registro de skills faz o guarda falhar, e o merge é bloqueado com o código 2', () => {
    const r = rodarMerge(JSON.stringify([{ pr: PR, sha: SHA }]), 'null');
    expect(r.codigo).toBe(2);
    expect(r.motivo).toMatch(/o guarda falhou/);
  });
});

describe('a gravação recusada', () => {
  test('fora de um repositório Git, o hook diz que não registrou, e não que registrou', () => {
    const r = rodarRegistro(undefined, { semGit: true });
    expect(r.depois).toBeNull();
    expect(r.saida).toMatch(/Não registrei a aprovação do PR #901: não consegui gravar/);
    expect(r.saida).not.toMatch(/registrada/);
  });
});
