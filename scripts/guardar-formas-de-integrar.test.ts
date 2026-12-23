// Testes das formas de integrar um PR que o guarda confere (processo/hooks/guardar-integracao.mjs, issue #32).
// Toda forma de integrar pelo gh passa pela política ou é recusada, e o trabalho comum continua passando.
// O guarda só lê o texto do comando: nada aqui roda o gh. A pasta de cada teste não tem a política,
// e por isso uma integração bem escrita para em "não consegui avaliar", sem falar com o GitHub.
// Fontes: https://cli.github.com/manual/gh_pr_merge, https://cli.github.com/manual/gh_api,
// https://docs.github.com/en/rest/pulls/pulls#merge-a-pull-request e
// https://docs.github.com/en/graphql/reference/mutations#mergepullrequest

import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterEach, describe, expect, test } from 'vitest';

const GUARDA = resolve(import.meta.dirname, '..', 'processo', 'hooks', 'guardar-integracao.mjs');
const SHA = 'd'.repeat(40);
const CERTO = `gh pr merge 901 --merge --match-head-commit ${SHA}`;
const FORMA_CERTA = /gh pr merge N --merge --match-head-commit <SHA>/;
const CHEGOU_NA_POLITICA = /não consegui avaliar o PR #901/;

const dirs: string[] = [];
afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});

/** Roda o guarda como o Claude Code roda, com um comando do Bash. */
function bash(command: string) {
  const dir = mkdtempSync(join(tmpdir(), 'formas-'));
  dirs.push(dir);
  const env = Object.fromEntries(Object.entries(process.env).filter(([nome]) => !nome.startsWith('GIT_')));
  const r = spawnSync(process.execPath, [GUARDA], {
    input: JSON.stringify({
      hook_event_name: 'PreToolUse',
      cwd: dir,
      tool_name: 'Bash',
      tool_input: { command },
    }),
    encoding: 'utf8',
    env: { ...env, CLAUDE_PROJECT_DIR: dir },
    timeout: 30_000,
  });
  return { codigo: r.status, motivo: r.stderr };
}

describe('a forma certa de integrar chega à política', () => {
  test.each([
    ['sozinha', CERTO],
    ['depois de entrar na pasta', `cd /tmp/x && ${CERTO}`],
    ['seguida de outros comandos', `${CERTO} 2>&1; git switch -q main && git pull -q`],
    [
      'quebrada em linhas com a barra invertida',
      `gh pr merge 901 \\\n  --merge \\\n  --match-head-commit ${SHA}`,
    ],
    ['com o commit entre aspas', `gh pr merge 901 --merge --match-head-commit "${SHA}"`],
  ])('%s', (_nome, comando) => {
    const r = bash(comando);
    expect(r.motivo).toMatch(CHEGOU_NA_POLITICA);
    expect(r.codigo).toBe(2);
  });
});

describe('a integração escrita de outro jeito é recusada, e o motivo mostra a forma certa', () => {
  test.each([
    ['-R entre pr e merge', `gh pr -R dona/repo merge 901 --merge --match-head-commit ${SHA}`],
    ['-R colado no valor', `gh pr -Rdona/repo merge 901 --merge --match-head-commit ${SHA}`],
    ['--repo= entre pr e merge', `gh pr --repo=dona/repo merge 901 --merge --match-head-commit ${SHA}`],
    ['-R entre gh e pr', `gh -R dona/repo pr merge 901 --merge --match-head-commit ${SHA}`],
    ['opções do merge antes dele', `gh pr --merge=true --match-head-commit=${SHA} merge 901`],
    ['merge entre aspas', `gh pr -R dona/repo "merge" 901`],
    ['gh em maiúsculas, que no macOS é o mesmo programa', `GH pr -R dona/repo merge 901`],
    ['o gh guardado numa variável', `G="gh -R dona/repo"; $G pr merge 901 --merge`],
    ['o gh achado pelo which', '$(which gh) pr merge 901 --merge'],
    ['a palavra merge numa variável', 'A=merge; gh pr $A 901'],
    ['a palavra merge numa substituição', 'gh pr -R dona/repo $(echo merge) 901'],
  ])('%s', (_nome, comando) => {
    const r = bash(comando);
    expect(r.motivo).toMatch(FORMA_CERTA);
    expect(r.codigo).toBe(2);
  });

  test('aspas no meio da palavra não escondem a integração', () => {
    expect(bash(`gh pr mer"ge" 901 --merge --match-head-commit ${SHA}`).motivo).toMatch(CHEGOU_NA_POLITICA);
  });

  test('a palavra partida pela quebra de linha não esconde a integração', () => {
    expect(bash(`gh pr mer\\\nge 901 --merge --match-head-commit ${SHA}`).motivo).toMatch(CHEGOU_NA_POLITICA);
  });
});

describe('cada integração do comando é conferida, e não só a primeira', () => {
  test('a segunda sem o commit é recusada, mesmo com a primeira só pedindo ajuda', () => {
    const r = bash('gh pr merge --help; gh pr merge 902 --merge');
    expect(r.motivo).toMatch(/--match-head-commit/);
    expect(r.codigo).toBe(2);
  });

  test('a integração dentro do valor de outra é conferida', () => {
    const r = bash(`gh pr merge --help "$(gh pr merge 902)"`);
    expect(r.motivo).toMatch(/informe o número|integre com commit de merge/);
    expect(r.codigo).toBe(2);
  });

  test('a ajuda no valor de outra opção não dispensa a conferência', () => {
    const r = bash(`gh pr merge 901 --merge --match-head-commit ${SHA} --body --help`);
    expect(r.motivo).toMatch(CHEGOU_NA_POLITICA);
  });
});

describe('integrar mais tarde, ou por cima das regras, é recusado', () => {
  test('--auto é recusado: o PR poderia receber outro commit antes de integrar', () => {
    const r = bash(`${CERTO} --auto`);
    expect(r.motivo).toMatch(/--auto/);
    expect(r.motivo).not.toMatch(CHEGOU_NA_POLITICA);
  });

  test('--admin é recusado', () => {
    const r = bash(`${CERTO} --admin`);
    expect(r.motivo).toMatch(/--admin/);
    expect(r.motivo).not.toMatch(CHEGOU_NA_POLITICA);
  });
});

describe('integrar pela API é recusado, e o motivo mostra a forma certa', () => {
  test.each([
    ['REST com o número', 'gh api -X PUT repos/dona/repo/pulls/901/merge'],
    ['REST com a barra na frente e o método depois', 'gh api /repos/dona/repo/pulls/901/merge --method PUT'],
    ['REST com o número numa variável', 'N=901; gh api -X PUT "repos/dona/repo/pulls/$N/merge"'],
    ['REST com o número entre chaves', `gh api -X PUT repos/dona/repo/pulls/\${N}/merge`],
    ['REST com o PR inteiro numa variável', 'U=repos/dona/repo/pulls/901; gh api -X PUT $U/merge'],
    ['REST quebrado em linhas', 'gh api \\\n  -X PUT \\\n  repos/dona/repo/pulls/901/merge'],
    ['REST pelo curl', 'curl -X PUT https://api.github.com/repos/dona/repo/pulls/901/merge'],
    [
      'GraphQL, mergePullRequest',
      `gh api graphql -f query='mutation{mergePullRequest(input:{pullRequestId:"x"}){clientMutationId}}'`,
    ],
    [
      'GraphQL em várias linhas',
      `gh api graphql -f id=x -f query='\nmutation($id:ID!){\n  mergePullRequest(input:{pullRequestId:$id}){clientMutationId}\n}'`,
    ],
    [
      'GraphQL, integração automática',
      `gh api graphql -f query='mutation{enablePullRequestAutoMerge(input:{pullRequestId:"x"}){clientMutationId}}'`,
    ],
    [
      'GraphQL, fila de integração',
      `gh api graphql -f query='mutation{enqueuePullRequest(input:{pullRequestId:"x"}){clientMutationId}}'`,
    ],
  ])('%s', (_nome, comando) => {
    const r = bash(comando);
    expect(r.motivo).toMatch(FORMA_CERTA);
    expect(r.codigo).toBe(2);
  });

  test.each([
    ['num arquivo', 'gh api graphql -F query=@/tmp/x/consulta.graphql'],
    ['no --input', 'gh api graphql --input /tmp/x/corpo.json'],
    ['numa variável', 'gh api graphql -f query="$Q"'],
    ['lida por outro comando', 'gh api graphql -f query="$(cat /tmp/x/consulta.graphql)"'],
  ])('GraphQL com a consulta %s é recusado, porque o guarda não a vê', (_nome, comando) => {
    const r = bash(comando);
    expect(r.motivo).toMatch(/escreva a consulta no próprio comando/);
    expect(r.codigo).toBe(2);
  });
});

describe('criar um atalho do gh é recusado, porque ele esconde o comando', () => {
  test('gh alias set', () => {
    const r = bash("gh alias set integrar 'pr merge'");
    expect(r.motivo).toMatch(/atalho/);
    expect(r.codigo).toBe(2);
  });

  test('gh alias import', () => {
    expect(bash('gh alias import /tmp/x/atalhos.yml').motivo).toMatch(/atalho/);
  });
});

describe('os comandos de todo dia continuam passando', () => {
  test.each([
    'gh pr view 901 --json headRefOid,mergeStateStatus,mergeable,statusCheckRollup --jq .headRefOid',
    'gh pr view 901 --json mergedAt,mergeCommit --jq ".mergeCommit.oid"',
    'gh pr -R dona/repo view 901 --json number',
    'gh -R dona/repo pr view 901',
    'R=dona/repo; gh pr -R $R view 901',
    'gh api repos/dona/repo/pulls/901 > "$S/merge"',
    'gh pr checks 901 --watch 2>&1 | tail -3',
    'gh pr edit 901 --body-file /tmp/x/corpo.md --add-label lead-integra',
    'gh pr comment 901 --body "pronto para o merge depois do CI"',
    'gh pr create --title "fix: o merge da main" --body-file /tmp/x/corpo.md',
    'gh pr list --state merged --search "merge conflict"',
    'gh pr diff 901 --name-only',
    'gh pr ready 901',
    'gh pr checkout 901',
    'gh pr review 901 --comment --body "merge só depois do CI"',
    'gh pr update-branch 901',
    'gh pr merge --help',
    'gh help pr merge',
    'for n in 1 2; do gh pr view $n --json state; done',
    'N=901; gh pr view "$N" --json state',
    'gh alias list',
    'gh issue create --title "o merge" --body-file /tmp/x/corpo.md',
    'gh issue comment 32 --body "a Lead faz o merge"',
    'gh run view 1 --log-failed',
    'gh api user --jq .login',
    "gh api 'repos/{owner}/{repo}/pulls/901/files' --paginate --slurp",
    'gh api repos/dona/repo/pulls/901 --jq .merge_commit_sha',
    'gh api repos/dona/repo/pulls/901/comments',
    'gh api repos/dona/repo/issues/901/comments -f body="depois do merge"',
    'gh api repos/dona/repo/commits/main --jq .sha && git merge origin/main',
    `gh api graphql -f query='{repository(owner:"d",name:"r"){pullRequest(number:901){mergeable autoMergeRequest{enabledAt}}}}'`,
    `gh api graphql -F n=901 -f query='query($n:Int!){repository(owner:"d",name:"r"){pullRequest(number:$n){state}}}'`,
    `gh api graphql -f query="$(cat <<'FIM'\nquery{viewer{login}}\nFIM\n)"`,
    'git fetch origin && git merge origin/main',
    'git merge --no-ff tarefa',
    'git log --merges --oneline -5',
    'git push origin tarefa',
    'git commit -m "test: o merge pela API"',
    'npm test',
    'npm run check',
    'npx vitest run scripts/guardar-formas-de-integrar.test.ts',
    'node processo/scripts/politica-de-integracao.mjs --pr 901 --resumo',
    'node processo/scripts/skills-carregadas.mjs --pr 901',
    `python3 -c "print('merge')"`,
    'grep -rn mergePullRequest scripts',
  ])('%s', (comando) => {
    const r = bash(comando);
    expect(r.motivo).toBe('');
    expect(r.codigo).toBe(0);
  });
});

describe('um comando comprido não trava o guarda', () => {
  test('milhares de opções repetidas terminam em menos de 5 s', () => {
    const inicio = Date.now();
    expect(bash(`gh pr ${'-R '.repeat(5_000)}view`).codigo).toBe(0);
    expect(Date.now() - inicio).toBeLessThan(5_000);
  });
});
