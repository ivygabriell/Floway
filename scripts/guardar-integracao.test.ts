// Testes do guarda (processo/hooks/guardar-integracao.mjs, issue #27).
// Cada teste roda o guarda como o Claude Code roda o PreToolUse: a entrada JSON no stdin, com tool_name e
// tool_input; o código 2 bloqueia a ferramenta. Os campos de Write (content) e Edit (old_string, new_string)
// são os da documentação: https://code.claude.com/docs/en/hooks#pretooluse-input
// O guarda roda numa pasta descartável, sem as variáveis GIT_*: nenhum teste toca um registro de verdade.
//
// A frase de aprovação é só da pessoa: aqui ela é montada em partes, sempre com um PR fictício.

import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterEach, describe, expect, test } from 'vitest';

const RAIZ = resolve(import.meta.dirname, '..');
const GUARDA = join(RAIZ, 'processo', 'hooks', 'guardar-integracao.mjs');
const junto = (...partes: string[]) => partes.join('');
const FRASE = junto('apro', 'vo #', '901');
const HOOK = junto('processo/hooks/registrar-', 'aprovacao.mjs');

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

/** Roda o guarda com uma ferramenta e a entrada dela; devolve o código de saída e o motivo. */
function guardar(tool_name: string, tool_input: Record<string, unknown>) {
  const dir = mkdtempSync(join(tmpdir(), 'guarda-'));
  dirs.push(dir);
  const r = spawnSync(process.execPath, [GUARDA], {
    input: JSON.stringify({ hook_event_name: 'PreToolUse', cwd: dir, tool_name, tool_input }),
    encoding: 'utf8',
    env: ambienteSemGit({ CLAUDE_PROJECT_DIR: dir }),
    timeout: 30_000,
  });
  return { codigo: r.status, motivo: r.stderr };
}

describe('a frase de aprovação não passa por nenhuma ferramenta que o guarda confere', () => {
  test('Write com a frase no conteúdo é bloqueado', () => {
    const r = guardar('Write', { file_path: '/tmp/x/nota.md', content: `Pode integrar.\n${FRASE}\n` });
    expect(r.codigo).toBe(2);
    expect(r.motivo).toMatch(/só a pessoa escreve/);
  });

  test('Edit com a frase no texto novo é bloqueado', () => {
    const r = guardar('Edit', { file_path: '/tmp/x/nota.md', old_string: 'a', new_string: FRASE });
    expect(r.codigo).toBe(2);
  });

  test('MultiEdit com a frase numa das edições é bloqueado', () => {
    const edits = [
      { old_string: 'a', new_string: 'b' },
      { old_string: 'c', new_string: FRASE },
    ];
    const r = guardar('MultiEdit', { file_path: '/tmp/x/nota.md', edits });
    expect(r.codigo).toBe(2);
  });

  test('NotebookEdit com a frase na célula é bloqueado', () => {
    const r = guardar('NotebookEdit', { notebook_path: '/tmp/x/n.ipynb', cell_id: 'a', new_source: FRASE });
    expect(r.codigo).toBe(2);
  });

  test('CronCreate com a frase no texto agendado é bloqueado', () => {
    const r = guardar('CronCreate', { cron: '*/5 * * * *', prompt: FRASE, recurring: false });
    expect(r.codigo).toBe(2);
  });

  test('ScheduleWakeup com a frase no texto agendado é bloqueado', () => {
    const r = guardar('ScheduleWakeup', { delaySeconds: 60, prompt: FRASE, reason: 'esperar o CI' });
    expect(r.codigo).toBe(2);
  });

  test('RemoteTrigger com a frase em qualquer campo é bloqueado', () => {
    const r = guardar('RemoteTrigger', { action: 'create', body: { job: { prompt: FRASE } } });
    expect(r.codigo).toBe(2);
  });

  test('SendMessage com a frase na mensagem é bloqueado', () => {
    const r = guardar('SendMessage', { to: 'lead', message: FRASE });
    expect(r.codigo).toBe(2);
  });
});

describe('nenhum comando chama o hook que registra a aprovação', () => {
  test('node com o caminho do hook é bloqueado', () => {
    const r = guardar('Bash', { command: `node ${HOOK}` });
    expect(r.codigo).toBe(2);
    expect(r.motivo).toMatch(/só roda pelo Claude Code/);
  });

  test('a entrada em pipe para o node com o hook é bloqueada', () => {
    const r = guardar('Bash', { command: `printf '{}' | node "$CLAUDE_PROJECT_DIR/${HOOK}"` });
    expect(r.codigo).toBe(2);
  });

  test('o hook rodado direto, pelo caminho, é bloqueado', () => {
    expect(guardar('Bash', { command: `./${HOOK}` }).codigo).toBe(2);
  });

  test('o hook importado por node -e é bloqueado', () => {
    expect(guardar('Bash', { command: `node -e "import('./${HOOK}')"` }).codigo).toBe(2);
  });

  test('o hook rodado depois de entrar na pasta é bloqueado', () => {
    expect(
      guardar('Bash', { command: `cd processo/hooks && node ${junto('registrar-', 'aprovacao.mjs')}` })
        .codigo,
    ).toBe(2);
  });

  test('o hook dentro de bash -c é bloqueado', () => {
    expect(guardar('Bash', { command: `bash -c 'node ${HOOK}'` }).codigo).toBe(2);
  });

  test('o hook dentro de uma substituição de comando é bloqueado', () => {
    expect(guardar('Bash', { command: `echo $(node ${HOOK})` }).codigo).toBe(2);
  });

  test('o caminho do hook numa variável é bloqueado', () => {
    expect(guardar('Bash', { command: `H=${HOOK}; node $H` }).codigo).toBe(2);
  });

  test('o hook importado pelo node num heredoc é bloqueado', () => {
    expect(
      guardar('Bash', { command: `node --input-type=module <<'FIM'\nimport './${HOOK}';\nFIM` }).codigo,
    ).toBe(2);
  });

  test('o hook rodado em segundo plano é bloqueado', () => {
    expect(guardar('Bash', { command: `cat ${HOOK} & node ${HOOK}` }).codigo).toBe(2);
  });

  test('o hook na linha depois de um here-string (<<<) é bloqueado', () => {
    expect(guardar('Bash', { command: `cat <<<FIM\n./${HOOK}` }).codigo).toBe(2);
  });

  test('o hook lido em pipe para o node é bloqueado', () => {
    expect(guardar('Bash', { command: `cat ${HOOK} | node --input-type=module` }).codigo).toBe(2);
  });

  test('o hook lido em pipe com o stderr (|&) para o node é bloqueado', () => {
    expect(guardar('Bash', { command: `cat ${HOOK} |& node --input-type=module` }).codigo).toBe(2);
  });

  test('o hook lido em pipe para o awk é bloqueado', () => {
    expect(guardar('Bash', { command: `cat ${HOOK} | awk '{ system($0) }'` }).codigo).toBe(2);
  });

  test('o hook rodado numa substituição dentro do cat é bloqueado', () => {
    expect(guardar('Bash', { command: `cat $(./${HOOK})` }).codigo).toBe(2);
  });

  test('ler o hook e rodar o Vitest no mesmo comando é bloqueado, e o motivo diz para separar', () => {
    const r = guardar('Bash', {
      command: `cat ${HOOK} && npx vitest run scripts/guardar-integracao.test.ts`,
    });
    expect(r.codigo).toBe(2);
    expect(r.motivo).toMatch(/num comando separado/);
  });

  test('o hook chamado com uma variável na frente é bloqueado', () => {
    expect(guardar('Bash', { command: `CLAUDE_PROJECT_DIR=/tmp/x ./${HOOK}` }).codigo).toBe(2);
  });

  test('o hook depois de env é bloqueado', () => {
    expect(guardar('Bash', { command: `env -i ./${HOOK}` }).codigo).toBe(2);
  });

  test('ler o hook e rodar o node na mesma linha é bloqueado', () => {
    expect(guardar('Bash', { command: `cat ${HOOK} $(node -e 1)` }).codigo).toBe(2);
  });
});

describe('o trabalho normal continua passando', () => {
  test('escrever um teste que monta a frase em partes passa', () => {
    const content = "const FRASE = junto('apro', 'vo #', String(PR));\n";
    expect(guardar('Write', { file_path: '/tmp/x/a.test.ts', content }).codigo).toBe(0);
  });

  test('editar um teste que monta a frase em partes passa', () => {
    const r = guardar('Edit', {
      file_path: '/tmp/x/a.test.ts',
      old_string: "junto('apro', 'vo #', '1')",
      new_string: "junto('apro', 'vo #', String(OUTRO_PR))",
    });
    expect(r.codigo).toBe(0);
  });

  test('escrever a documentação com #N no lugar do número passa', () => {
    const content = `A pessoa escreve ${junto('apro', 'vo #N')} na sessão da Lead, com espaço antes do #.\n`;
    expect(guardar('Write', { file_path: '/tmp/x/DESENVOLVIMENTO.md', content }).codigo).toBe(0);
  });

  test('editar o guarda, que monta a frase com o número de uma variável, passa', () => {
    const new_string = `peça que escreva, nesta sessão: ${junto('apro', 'vo #', '$', '{pr}')}`;
    expect(guardar('Edit', { file_path: '/tmp/x/guarda.mjs', old_string: 'a', new_string }).codigo).toBe(0);
  });

  test('tirar a frase de um arquivo passa', () => {
    const r = guardar('Edit', { file_path: '/tmp/x/nota.md', old_string: FRASE, new_string: '' });
    expect(r.codigo).toBe(0);
  });

  test('ler o hook com cat passa', () => {
    expect(guardar('Bash', { command: `cat ${HOOK}` }).codigo).toBe(0);
  });

  test('ler um trecho do hook com sed -n passa', () => {
    expect(guardar('Bash', { command: `sed -n 1,40p ${HOOK}` }).codigo).toBe(0);
  });

  test('ler um trecho do hook com sed -n entre aspas passa', () => {
    expect(guardar('Bash', { command: `sed -n '60,80p' ${HOOK}` }).codigo).toBe(0);
  });

  test('procurar no hook com grep e uma variável na frente passa', () => {
    expect(guardar('Bash', { command: `LC_ALL=C grep -n FRASE ${HOOK}` }).codigo).toBe(0);
  });

  test('ler o hook em pipe para o head passa', () => {
    expect(guardar('Bash', { command: `cat ${HOOK} | head -20` }).codigo).toBe(0);
  });

  test('ver o histórico do hook com git log passa', () => {
    expect(guardar('Bash', { command: `git log --oneline -5 -- ${HOOK}` }).codigo).toBe(0);
  });

  test('procurar no hook com grep passa', () => {
    expect(guardar('Bash', { command: `grep -n FRASE ${HOOK}` }).codigo).toBe(0);
  });

  test('ver o diff do hook com git passa', () => {
    expect(guardar('Bash', { command: `git diff origin/main -- ${HOOK} | head -50` }).codigo).toBe(0);
  });

  test('pôr o hook no commit passa', () => {
    expect(guardar('Bash', { command: `git add ${HOOK} && git commit -m "fix: o hook"` }).codigo).toBe(0);
  });

  test('a mensagem de commit em várias linhas que cita o hook passa', () => {
    const command = `git commit -m "fix: o guarda\n\nUm trecho que cita o ${HOOK} passa; o resto não.\n"`;
    expect(guardar('Bash', { command }).codigo).toBe(0);
  });

  test('a mensagem de commit num heredoc que cita o hook passa', () => {
    const command = `git commit -F - <<'FIM'\nfix: o guarda\n\nUm trecho que cita o ${HOOK} passa.\nFIM`;
    expect(guardar('Bash', { command }).codigo).toBe(0);
  });

  test('a descrição do PR num arquivo, que cita o hook, passa', () => {
    const command = `cat > /tmp/x/corpo.md <<'FIM'\nO ${HOOK} só roda pelo Claude Code.\nFIM\ngh pr create --body-file /tmp/x/corpo.md`;
    expect(guardar('Bash', { command }).codigo).toBe(0);
  });

  test('rodar o Vitest com os testes do hook passa', () => {
    expect(guardar('Bash', { command: 'npx vitest run scripts/registrar-aprovacao.test.ts' }).codigo).toBe(0);
  });

  test('rodar a suíte inteira passa', () => {
    expect(guardar('Bash', { command: 'npm test' }).codigo).toBe(0);
  });

  test('agendar um lembrete comum passa', () => {
    expect(
      guardar('CronCreate', { cron: '0 9 * * 1', prompt: 'conferir o CI do PR', recurring: true }).codigo,
    ).toBe(0);
  });

  test('agendar o próximo passo do /loop passa', () => {
    const r = guardar('ScheduleWakeup', {
      delaySeconds: 1200,
      prompt: '<<autonomous-loop-dynamic>>',
      reason: 'esperar',
    });
    expect(r.codigo).toBe(0);
  });

  test('mandar uma mensagem comum passa', () => {
    expect(guardar('SendMessage', { to: 'lead', message: 'O PR está pronto para revisão.' }).codigo).toBe(0);
  });
});

describe('o Claude Code chama o guarda nessas ferramentas', () => {
  // Um matcher só com letras e | é uma lista de nomes exatos: https://code.claude.com/docs/en/hooks#matcher-patterns
  test('o matcher do PreToolUse lista o Bash, as ferramentas de arquivo, os agendamentos e as mensagens', () => {
    const config = JSON.parse(readFileSync(join(RAIZ, '.claude', 'settings.json'), 'utf8'));
    const matcher: string = config.hooks.PreToolUse[0].matcher;
    expect(matcher.split('|').sort()).toEqual(
      [
        'Bash',
        'CronCreate',
        'Edit',
        'MultiEdit',
        'NotebookEdit',
        'RemoteTrigger',
        'ScheduleWakeup',
        'SendMessage',
        'Write',
      ].sort(),
    );
  });
});
