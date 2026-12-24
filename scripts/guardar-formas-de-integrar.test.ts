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
function bash(command: string, extra: Record<string, string> = {}) {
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
    env: { ...env, CLAUDE_PROJECT_DIR: dir, ...extra },
    timeout: 30_000,
  });
  return { codigo: r.status, motivo: r.stderr };
}

describe('a forma certa de integrar chega à política', () => {
  test.each([
    ['sozinha', CERTO],
    ['depois de entrar na pasta', `cd /tmp/x && ${CERTO}`],
    ['seguida de outros comandos', `${CERTO} 2>&1; git switch -q main && git pull -q`],
    ['com a saída num arquivo', `${CERTO} > /tmp/x/saida.txt 2>&1`],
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
    ['quebrada em linhas', `gh pr merge 901 \\\n  --merge \\\n  --match-head-commit ${SHA}`],
    ['com o commit entre aspas', `gh pr merge 901 --merge --match-head-commit "${SHA}"`],
    ['com as opções em outra ordem', `gh pr merge --merge 901 --match-head-commit ${SHA}`],
    ['com squash', `gh pr merge 901 --squash --match-head-commit ${SHA}`],
    [
      'com squash e um texto que cita a opção certa',
      `gh pr merge 901 --squash --match-head-commit ${SHA} --body "use --merge"`,
    ],
    ['com um título que tem ; e --auto depois', `${CERTO} --subject "a; b" --auto`],
    ['com --auto depois da saída', `${CERTO} 2>&1 --auto`],
    ['com --admin depois de &>', `${CERTO} &>/dev/null --admin`],
    ['apagando a branch depois de &>', `${CERTO} &> saida.txt --delete-branch`],
    ['com outro commit depois de &>', `${CERTO} &>saida.txt --match-head-commit ${'e'.repeat(40)}`],
    ['com --admin depois de um arquivo com ; no nome', `${CERTO} > "a;b" --admin`],
    ['com --admin depois de um arquivo com \\; no nome', `${CERTO} > a\\;b --admin`],
    ['com --admin depois de um arquivo com ; na variável', `${CERTO} > \${X:-a;b} --admin`],
    ['com a ajuda desligada depois de &>', 'gh pr merge --help &>/dev/null --help=false 901 --squash'],
    ['com o repositório lido do git', 'gh pr -R "$(git remote get-url origin)" merge 901 --squash'],
    [
      'com o repositório lido do git, antes do pr',
      'gh -R "$(git remote get-url origin)" pr merge 901 --squash',
    ],
    [
      'com o repositório lido do gh',
      'gh pr --repo "$(gh repo view --json nameWithOwner -q .nameWithOwner)" merge 901 --squash',
    ],
    ['com o repositório lido entre crases', 'gh pr -R `git remote get-url origin` merge 901 --squash'],
    [
      'com o repositório lido em dois passos',
      'gh pr --repo="$(basename $(git remote get-url origin))" merge 901 --squash',
    ],
    ['com um texto de duas linhas antes do merge', 'gh pr --body "a\nb" merge 901 --squash'],
    ['com o gh achado entre crases', '`which gh` pr merge 901 --squash'],
    [
      'com aspas, depois de um comentário que termina em barra',
      "echo ok # nota\\\ngh 'pr' merge 901 --squash",
    ],
    [
      'com o repositório montado em partes',
      'gh pr --repo "$(gh api user -q .login)/repo" merge 901 --squash',
    ],
    [
      'com o repositório montado em partes, antes do pr',
      'gh -R "dona/$(basename "$PWD")" pr merge 901 --squash',
    ],
    ['com o merge numa variável, dentro de um if', 'A=merge; if gh pr $A 901 --squash; then echo ok; fi'],
    ['com o merge numa variável, num while', 'A=merge\nwhile gh pr "$A" 901 --squash; do break; done'],
    ['com o merge numa variável, com prazo', 'A=merge; timeout 60 gh pr $A 901 --squash'],
    ['com o merge numa variável, com o tempo medido', 'A=merge; true && time gh pr $A 901 --squash'],
    ['com o merge numa variável, depois de outra variável', 'A=merge; GH_PAGER=cat gh pr $A 901 --squash'],
    ['com o merge numa variável, para outro shell', 'A=merge; bash -lc "gh pr $A 901 --squash"'],
    ['com o gh achado por dois comandos entre crases', '`which gh | head -1` pr merge 901 --squash'],
    ['com uma quebra de linha que o shell junta', '$(echo "gh pr\nmerge 901 --squash")'],
    ['com a saída no meio', 'gh pr 2>/dev/null merge 901 --squash'],
    ['com a saída depois do gh', 'gh 2>/dev/null pr merge 901 --squash'],
    ['com uma opção do merge antes do pr', 'gh --match-head-commit abc pr merge 901 --squash'],
    ['com o gh achado por outro comando', '$(ls /opt/homebrew/bin/gh | head -1) pr merge 901 --squash'],
    ['apagando a branch', `${CERTO} --delete-branch=true`],
    ['com um texto vazio', `gh pr merge 901 --merge --body '' --match-head-commit ${SHA}`],
    ['com a ajuda ligada e desligada', 'gh pr merge --help --help=false 901 --squash'],
    ['com um texto de duas palavras antes do merge', 'gh pr --body "a b" merge 901 --squash'],
    ['com o gh num valor padrão', `\${GH:-gh} pr merge 901 --squash`],
    ['com o gh numa lista', `GH=(gh -R dona/repo); "\${GH[@]}" pr merge 901 --squash`],
    ['com tudo numa lista', `args=(pr merge 901 --squash); gh "\${args[@]}"`],
    ['dentro do env -S', 'env -S"gh pr merge 901 --squash"'],
    ['com a tabulação escrita', "bash -c $'gh pr merge\\t901 --squash'"],
    ['pelo xargs', 'echo 901 | xargs gh pr merge --merge'],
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

// O shell não junta as linhas num comentário nem depois de uma barra dupla: o comando da linha seguinte roda.
describe('a barra no fim da linha não esconde o comando da linha seguinte', () => {
  test('num comentário', () => {
    expect(bash('# integra o PR\\\ngh pr merge 901').motivo).toMatch(FORMA_CERTA);
  });

  test('depois de uma barra dupla', () => {
    expect(bash('echo a\\\\\ngh pr merge 901').motivo).toMatch(FORMA_CERTA);
  });

  test('num comentário, antes de criar um atalho', () => {
    expect(bash('# atalho\\\ngh alias set x y').motivo).toMatch(/atalho/);
  });
});

describe('um comando integra um PR só', () => {
  test('dois PRs no mesmo comando são recusados', () => {
    const r = bash(`${CERTO}; ${CERTO.replace('901', '902')}`);
    expect(r.motivo).toMatch(/um PR por comando/);
    expect(r.codigo).toBe(2);
  });

  test('a segunda integração é conferida, mesmo com a primeira só pedindo ajuda', () => {
    expect(bash('gh pr merge --help; gh pr merge 902 --merge').motivo).toMatch(FORMA_CERTA);
  });

  test('a integração dentro do valor de outra é conferida', () => {
    expect(bash(`gh pr merge --help "$(gh pr merge 902)"`).motivo).toMatch(FORMA_CERTA);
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
    [
      'REST com o número numa substituição',
      'gh api -X PUT "repos/dona/repo/pulls/$(gh pr view --json number --jq .number)/merge"',
    ],
    ['REST escrito para outro shell', "printf 'gh api -X PUT repos/dona/repo/pulls/901/merge\\n' | sh"],
    ['REST que junta a branch à main', 'gh api -X POST repos/dona/repo/merges -f base=main -f head=tarefa'],
    ['REST com as opções numa variável', 'gh api repos/dona/repo/pulls/901/merge $OPCOES'],
    ['REST que move a main', 'gh api -X PATCH repos/dona/repo/git/refs/heads/main -f sha=x'],
    [
      'REST que move uma branch numa variável',
      'gh api -X PATCH "repos/dona/repo/git/refs/heads/$BASE" -f sha=x',
    ],
    ['REST com o método numa variável', 'M=PUT; gh api -X $M "$(gh pr view 901 --json url -q .url)/merge"'],
    [
      'REST com uma opção antes do api',
      'gh --hostname github.com api -X PUT repos/dona/repo/pulls/901/merge',
    ],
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
      'GraphQL que junta a branch à main',
      `gh api graphql -f query='mutation{mergeBranch(input:{base:"main",head:"tarefa"}){clientMutationId}}'`,
    ],
    [
      'GraphQL que move a main',
      `gh api graphql -f query='mutation{updateRef(input:{refId:"x",oid:"y"}){clientMutationId}}'`,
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
    ['numa variável, por <<<', 'gh api graphql -f query="$(cat <<<"$Q")"'],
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
    'grep -c gh "$ARQUIVO"',
    'grep -rc gh $PASTA',
    'echo "aberto (gh $VERSAO)"',
    'for n in 1 2; do gh pr view $n --json state; done',
    'gh run view $ID && gh pr checks $N 2>&1 | tail -5',
    'echo "versão do gh $(gh --version)"',
    'GH=$(which gh)\n$GH --version',
    'command -v gh\n$HOME/bin/x',
    'brew install gh $OUTROS',
    'git commit -m "docs: explica o gh $VERSAO"',
    "gh pr comment 901 --body 'use o gh `pr checks` antes'",
    'echo "$N pr - aberto"',
    '"$HOME/bin/x" --sem gh',
    'gh pr -R "$(git remote get-url origin)" view 901',
    'gh -R "$(git remote get-url origin)" pr checks 901 2>/dev/null',
    'gh pr view 901 &>/dev/null && echo ok',
    'echo "$X alias set"',
    'echo "$(date +%H:%M) PR $N: $STATE"',
    'for n in 1 2; do s=$(gh pr view $n --json state --jq .state); echo "$s PR $n"; done',
    'echo "$n pr $s"',
    'gh pr create --title "fix(guarda) pr merge" --body-file /tmp/x/corpo.md',
    'gh api repos/dona/repo/pulls/901 > "$OUTPUT/merge"',
    'gh api repos/dona/repo/pulls/901 && grep -rn mergePullRequest scripts',
    'gh api repos/dona/repo/git/refs/heads/main --jq .object.sha',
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
  // Um hook que estoura o prazo deixa a ação seguir: cada forma repetida tem 300 KB, e o tempo não pode crescer ao quadrado.
  test.each([
    '$a -b ',
    'gh -b ',
    'gh pr -R ',
    '-R ',
    '${',
    'graphql ',
    'gh api graphql pulls/',
    'gh pr ',
    'gh -R $(a ',
    '$(a ',
    'gh pr -R `a ',
    '> a ',
    '$a pr -b ',
  ])('%s repetido termina em menos de 10 s', (parte) => {
    const inicio = Date.now();
    bash(`echo ${parte.repeat(Math.ceil(300_000 / parte.length))}`);
    expect(Date.now() - inicio).toBeLessThan(10_000);
  });

  test.each([
    ['atribuições e barras', `${'a='.repeat(2_000)}${'/'.repeat(4_000)}`],
    ['muitas atribuições e barras', `${'a='.repeat(70_000)}${'/'.repeat(140_000)}`],
    ['linhas em branco', `a${'\n'.repeat(300_000)}x`],
    ['pastas numa variável', `A=${'/a'.repeat(150_000)} x`],
    ['aspas', `${`"'`.repeat(150_000)}x`],
    ['palavras de comando', 'env time '.repeat(33_000)],
    ['opções depois do env', `env ${'-a '.repeat(100_000)}`],
    ['valores colados', `gh -R ${'$(a)'.repeat(75_000)}`],
  ])('%s antes de integrar terminam em menos de 10 s, com recusa', (_nome, texto) => {
    const inicio = Date.now();
    expect(bash(`echo ${texto}; gh pr merge 901 --squash`).codigo).toBe(2);
    expect(Date.now() - inicio).toBeLessThan(10_000);
  });

  test('um comando que o guarda não termina de ler no prazo é recusado', () => {
    const r = bash(`echo ${'gh -b '.repeat(50_000)}`, { GUARDA_PRAZO_MS: '1' });
    expect(r.motivo).toMatch(/não terminei de ler este comando/);
    expect(r.codigo).toBe(2);
  });

  test('300 KB de espaços num comando que cita o hook terminam em menos de 10 s', () => {
    const inicio = Date.now();
    expect(bash(`cat${' '.repeat(300_000)}; node processo/hooks/${'registrar'}-aprovacao.mjs`).codigo).toBe(
      2,
    );
    expect(Date.now() - inicio).toBeLessThan(10_000);
  });
});
