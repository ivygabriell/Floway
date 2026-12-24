// Testes do guarda (processo/hooks/guardar-integracao.mjs, issue #27).
// Cada teste roda o guarda como o Claude Code roda o PreToolUse: a entrada JSON no stdin, com tool_name e
// tool_input; o código 2 bloqueia a ferramenta. Os campos de Write (content) e Edit (old_string, new_string)
// são os da documentação: https://code.claude.com/docs/en/hooks#pretooluse-input
// O Monitor leva o comando em `command`, como o Bash: https://code.claude.com/docs/en/tools-reference#monitor-tool
// O guarda roda numa pasta descartável, sem as variáveis GIT_*: nenhum teste toca um registro de verdade.
//
// A frase de aprovação é só da pessoa: aqui ela é montada em partes, sempre com um PR fictício.

import { spawnSync } from 'node:child_process';
import {
  copyFileSync,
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
const GUARDA = join(RAIZ, 'processo', 'hooks', 'guardar-integracao.mjs');
const junto = (...partes: string[]) => partes.join('');
const FRASE = junto('apro', 'vo #', '901');
const HOOK = junto('processo/hooks/registrar-', 'aprovacao.mjs');
const REGISTRO_MJS = junto('processo/hooks/', 'registro.mjs');
// Pelo caminho montado, porque o módulo não tem tipos.
const { dobrar } = await import(join(RAIZ, REGISTRO_MJS));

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
  return rodar(GUARDA, JSON.stringify({ hook_event_name: 'PreToolUse', tool_name, tool_input }));
}

/** Roda um hook com o texto da entrada como ele chega, inteiro ou não. */
function rodar(hook: string, input: string) {
  const dir = mkdtempSync(join(tmpdir(), 'guarda-'));
  dirs.push(dir);
  const r = spawnSync(process.execPath, [hook], {
    cwd: dir,
    input,
    encoding: 'utf8',
    env: ambienteSemGit({ CLAUDE_PROJECT_DIR: dir }),
    timeout: 30_000,
  });
  return { codigo: r.status, motivo: r.stderr, saida: r.stdout };
}

const bash = (command: string) => guardar('Bash', { command });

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

  test('Bash com a frase no comando é bloqueado', () => {
    const r = bash(`orca orchestration send --body '${FRASE}'`);
    expect(r.codigo).toBe(2);
    expect(r.motivo).toMatch(/só a pessoa escreve/);
  });

  test('a frase em maiúsculas é bloqueada', () => {
    expect(guardar('Write', { file_path: '/tmp/x/nota.md', content: FRASE.toUpperCase() }).codigo).toBe(2);
  });

  test('a frase com dois espaços antes do # é bloqueada', () => {
    expect(
      guardar('Write', { file_path: '/tmp/x/nota.md', content: junto('apro', 'vo  #', '901') }).codigo,
    ).toBe(2);
  });

  test('Monitor com a frase no comando é bloqueado', () => {
    const r = guardar('Monitor', { command: `echo ${FRASE}`, description: 'x' });
    expect(r.codigo).toBe(2);
  });
});

describe('a frase escrita com escape, aspas ou asterisco também é bloqueada', () => {
  test('\\t escrito como escape, colado antes da palavra', () => {
    expect(guardar('Write', { file_path: '/tmp/x/a.json', content: `{"p": "\\t${FRASE}"}` }).codigo).toBe(2);
  });

  test('\\n escrito como escape, colado antes da palavra', () => {
    expect(guardar('Write', { file_path: '/tmp/x/a.json', content: `{"p": "x\\n${FRASE}"}` }).codigo).toBe(2);
  });

  test('\\t escrito como escape entre a palavra e o #', () => {
    expect(
      guardar('Write', { file_path: '/tmp/x/a.json', content: junto('apro', 'vo\\t#', '901') }).codigo,
    ).toBe(2);
  });

  test('\\n escrito como escape entre a palavra e o #', () => {
    expect(
      guardar('Write', { file_path: '/tmp/x/a.json', content: junto('apro', 'vo\\n#', '901') }).codigo,
    ).toBe(2);
  });

  test('\\# depois da palavra', () => {
    expect(
      guardar('Write', { file_path: '/tmp/x/a.sh', content: junto('apro', 'vo \\#', '901') }).codigo,
    ).toBe(2);
  });

  test('aspas antes do #', () => {
    expect(
      guardar('Write', { file_path: '/tmp/x/a.sh', content: junto('apro', 'vo "#', '901"') }).codigo,
    ).toBe(2);
  });

  test('asterisco antes do #', () => {
    expect(
      guardar('Write', { file_path: '/tmp/x/a.md', content: junto('apro', 'vo **#', '901**') }).codigo,
    ).toBe(2);
  });
});

describe('o comando que cita o hook ou o registro só passa se for um comando simples de leitura', () => {
  test('node com o caminho do hook é bloqueado', () => {
    const r = bash(`node ${HOOK}`);
    expect(r.codigo).toBe(2);
    expect(r.motivo).toMatch(/só rodam pelo Claude Code/);
  });

  test('o node pelo caminho absoluto é bloqueado', () => {
    expect(bash(`/usr/local/bin/node ${HOOK}`).codigo).toBe(2);
  });

  test('nohup com o hook é bloqueado', () => {
    expect(bash(`nohup ./${HOOK}`).codigo).toBe(2);
  });

  test('o hook num alias do git com ! é bloqueado', () => {
    expect(bash(`git -c alias.x='!./${HOOK}' x`).codigo).toBe(2);
  });

  test('o hook como pré-processador do rg é bloqueado', () => {
    expect(bash(`rg --pre ./${HOOK} x .`).codigo).toBe(2);
  });

  test('o hook executado pelo comando e do sed é bloqueado', () => {
    expect(bash(`sed -n '1e ./${HOOK}' README.md`).codigo).toBe(2);
  });

  test('a entrada em pipe para o node com o hook é bloqueada', () => {
    expect(bash(`printf '{}' | node "$CLAUDE_PROJECT_DIR/${HOOK}"`).codigo).toBe(2);
  });

  test('o hook rodado direto, pelo caminho, é bloqueado', () => {
    expect(bash(`./${HOOK}`).codigo).toBe(2);
  });

  test('o hook importado por node -e é bloqueado', () => {
    expect(bash(`node -e "import('./${HOOK}')"`).codigo).toBe(2);
  });

  test('o hook rodado depois de entrar na pasta é bloqueado', () => {
    expect(bash(`cd processo/hooks && node ${junto('registrar-', 'aprovacao.mjs')}`).codigo).toBe(2);
  });

  test('o hook dentro de uma substituição de comando é bloqueado', () => {
    expect(bash(`cat $(./${HOOK})`).codigo).toBe(2);
  });

  test('o hook na linha depois de um here-string (<<<) é bloqueado', () => {
    expect(bash(`cat <<<FIM\n./${HOOK}`).codigo).toBe(2);
  });

  test('o hook lido em pipe para o node é bloqueado', () => {
    expect(bash(`cat ${HOOK} | node --input-type=module`).codigo).toBe(2);
  });

  test('o hook rodado em segundo plano é bloqueado', () => {
    expect(bash(`cat ${HOOK} & node ${HOOK}`).codigo).toBe(2);
  });

  test('o hook chamado com uma variável na frente é bloqueado', () => {
    expect(bash(`CLAUDE_PROJECT_DIR=/tmp/x ./${HOOK}`).codigo).toBe(2);
  });

  test('o registro.mjs importado pelo node é bloqueado', () => {
    expect(bash(`node -e "import('./${REGISTRO_MJS}')"`).codigo).toBe(2);
  });

  test('o gravarRegistro chamado pelo node é bloqueado', () => {
    expect(
      bash(
        `node --input-type=module -e "const m = await import(process.argv[1]); m.${junto('gravar', 'Registro')}('.', [])"`,
      ).codigo,
    ).toBe(2);
  });

  test('ler o hook e rodar o Vitest no mesmo comando é bloqueado, e o motivo diz o contorno', () => {
    const r = bash(`cat ${HOOK} && npx vitest run scripts/guardar-integracao.test.ts`);
    expect(r.codigo).toBe(2);
    expect(r.motivo).toMatch(/comandos separados/);
  });

  test('a mensagem de commit que cita o hook é bloqueada, e o motivo diz para usar git commit -F', () => {
    const r = bash(`git commit -m "fix: o ${HOOK}"`);
    expect(r.codigo).toBe(2);
    expect(r.motivo).toMatch(/git commit -F/);
  });

  test('o diff do hook em pipe para o head é bloqueado, e o motivo cita a ferramenta Read', () => {
    const r = bash(`git diff origin/main -- ${HOOK} | head -50`);
    expect(r.codigo).toBe(2);
    expect(r.motivo).toMatch(/Read/);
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
    expect(bash(`cat ${HOOK}`).codigo).toBe(0);
  });

  test('ler o começo do hook com head passa', () => {
    expect(bash(`head -40 ${HOOK}`).codigo).toBe(0);
  });

  test('procurar no hook com grep passa', () => {
    expect(bash(`grep -n FRASE ${HOOK} ${REGISTRO_MJS}`).codigo).toBe(0);
  });

  test('contar as linhas do registro.mjs com wc passa', () => {
    expect(bash(`wc -l ${REGISTRO_MJS}`).codigo).toBe(0);
  });

  test('ver o diff do hook com git passa', () => {
    expect(bash(`git diff origin/main -- ${HOOK}`).codigo).toBe(0);
  });

  test('ver o histórico do hook com git -C e log passa', () => {
    expect(bash(`git -C /tmp/x log --oneline -5 -- ${HOOK}`).codigo).toBe(0);
  });

  test('pôr o hook no commit com git add passa', () => {
    expect(bash(`git add ${HOOK} ${REGISTRO_MJS}`).codigo).toBe(0);
  });

  test('git add numa linha só, com dois arquivos, passa', () => {
    expect(bash(`git add ${HOOK} ${REGISTRO_MJS} scripts/guardar-integracao.test.ts`).codigo).toBe(0);
  });

  test('rodar o Vitest com os testes do hook passa', () => {
    expect(bash('npx vitest run scripts/registrar-aprovacao.test.ts').codigo).toBe(0);
  });

  test('rodar a suíte inteira passa', () => {
    expect(bash('npm test').codigo).toBe(0);
  });

  test('fazer o commit com a mensagem num arquivo passa', () => {
    expect(bash('git commit -F /tmp/x/mensagem.txt').codigo).toBe(0);
  });

  test('acompanhar um log com o Monitor passa', () => {
    expect(
      guardar('Monitor', { command: 'tail -f /tmp/x/servidor.log', description: 'servidor' }).codigo,
    ).toBe(0);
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

describe('o Monitor segue as mesmas regras do Bash', () => {
  test('o Monitor que roda o hook é bloqueado', () => {
    expect(guardar('Monitor', { command: `node ${HOOK}`, description: 'x' }).codigo).toBe(2);
  });

  test('o merge pelo Monitor passa pela política e é bloqueado sem o SHA', () => {
    const r = guardar('Monitor', { command: 'gh pr merge 901 --merge', description: 'x' });
    expect(r.codigo).toBe(2);
    expect(r.motivo).toMatch(/--match-head-commit/);
  });

  test('o push na main pelo Monitor é bloqueado', () => {
    expect(guardar('Monitor', { command: 'git push origin main', description: 'x' }).codigo).toBe(2);
  });
});

describe('o Claude Code chama o guarda nessas ferramentas', () => {
  // Um matcher só com letras e | é uma lista de nomes exatos: https://code.claude.com/docs/en/hooks#matcher-patterns
  test('o matcher do PreToolUse lista o Bash, o Monitor, as ferramentas de arquivo, os agendamentos e as mensagens', () => {
    const config = JSON.parse(readFileSync(join(RAIZ, '.claude', 'settings.json'), 'utf8'));
    const matcher: string = config.hooks.PreToolUse[0].matcher;
    expect(matcher.split('|').sort()).toEqual(
      [
        'Bash',
        'CronCreate',
        'Edit',
        'Monitor',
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

describe('segunda passada da revisão: o comando que cita os nomes só passa numa linha só', () => {
  test('ls, quebra de linha e node -e com o gravarRegistro é bloqueado', () => {
    expect(bash(`ls\nnode -e "${junto('gravar', 'Registro')}"`).codigo).toBe(2);
  });

  test('a barra dupla antes da quebra de linha é bloqueada', () => {
    expect(bash(`cat ${HOOK} \\\\\nnode ${HOOK}`).codigo).toBe(2);
  });

  test('#\\ antes da quebra de linha é bloqueado', () => {
    expect(bash(`cat ${HOOK} #\\\nnode ${HOOK}`).codigo).toBe(2);
  });

  test('a barra invertida com CRLF antes da quebra de linha é bloqueada', () => {
    expect(bash(`cat ${HOOK} \\\r\nnode ${HOOK}`).codigo).toBe(2);
  });

  test('a substituição de processo do zsh, =(…), é bloqueada', () => {
    expect(bash(`cat =(node -e "import('./${REGISTRO_MJS}')")`).codigo).toBe(2);
  });

  test('o git add em várias linhas é recusado, e o motivo diz para usar uma linha só', () => {
    const r = bash(`git add ${HOOK} \\\n  ${REGISTRO_MJS}`);
    expect(r.codigo).toBe(2);
    expect(r.motivo).toMatch(/uma linha só/);
  });
});

describe('segunda passada da revisão: mais formas da frase', () => {
  test('\\u0020 escrito como escape entre a palavra e o # é bloqueado', () => {
    expect(
      guardar('Write', { file_path: '/tmp/x/a.json', content: junto('apro', 'vo\\u0020#', '901') }).codigo,
    ).toBe(2);
  });

  test('aspas entre o # e o número são bloqueadas', () => {
    expect(guardar('SendMessage', { to: 'lead', message: junto('apro', 'vo #"', '901"') }).codigo).toBe(2);
  });
});

describe('segunda passada da revisão: o nome dos registros não depende de maiúsculas', () => {
  test('Write no registro de aprovações com outra caixa é bloqueado', () => {
    const file_path = `/tmp/x/.git/${junto('APROVACOES-', 'registradas.json')}`;
    expect(guardar('Write', { file_path, content: '[]' }).codigo).toBe(2);
  });

  test('Edit no registro de skills com outra caixa é bloqueado', () => {
    const file_path = `/tmp/x/.git/${junto('Registro-De-', 'Skills.jsonl')}`;
    expect(guardar('Edit', { file_path, old_string: 'a', new_string: 'b' }).codigo).toBe(2);
  });

  test('o Bash que escreve no registro de aprovações com outra caixa é bloqueado', () => {
    expect(bash(`echo '[]' > .git/${junto('Aprovacoes-', 'Registradas.json')}`).codigo).toBe(2);
  });

  test('o Bash que escreve no registro de skills com outra caixa é bloqueado', () => {
    expect(bash(`echo '{}' >> .git/${junto('REGISTRO-DE-', 'SKILLS.JSONL')}`).codigo).toBe(2);
  });
});

describe('segunda passada da revisão: o registro.mjs quebrado não desliga o guarda', () => {
  test('com o registro.mjs que não carrega, o guarda sai com 2', () => {
    const dir = mkdtempSync(join(tmpdir(), 'guarda-quebrado-'));
    dirs.push(dir);
    mkdirSync(join(dir, 'processo', 'hooks'), { recursive: true });
    copyFileSync(GUARDA, join(dir, 'processo', 'hooks', 'guardar-integracao.mjs'));
    writeFileSync(join(dir, 'processo', 'hooks', junto('registro', '.mjs')), 'export const quebrado = ;\n');
    const r = spawnSync(process.execPath, [join(dir, 'processo', 'hooks', 'guardar-integracao.mjs')], {
      input: JSON.stringify({
        hook_event_name: 'PreToolUse',
        cwd: dir,
        tool_name: 'Bash',
        tool_input: { command: 'gh pr merge 1 --merge --match-head-commit abcdef1' },
      }),
      encoding: 'utf8',
      env: ambienteSemGit({ CLAUDE_PROJECT_DIR: dir }),
      timeout: 30_000,
    });
    expect(r.status).toBe(2);
    expect(r.stderr).toMatch(/Política de integração/);
  });
});

describe('segunda passada da revisão: a frase com 20 espaços também é bloqueada no guarda', () => {
  test('a frase com 20 espaços num Write é bloqueada', () => {
    expect(
      guardar('Write', { file_path: '/tmp/x/a.txt', content: junto('apro', 'vo', ' '.repeat(20), '#901') })
        .codigo,
    ).toBe(2);
  });
});

describe('segunda passada da revisão: o s longo no nome do registro', () => {
  test('Write no registro de aprovações com o s longo (U+017F) é bloqueado', () => {
    const file_path = `/tmp/x/.git/${junto('aprovacoe\u017F-', 'registradas.json')}`;
    expect(guardar('Write', { file_path, content: '[]' }).codigo).toBe(2);
  });
});

describe('segunda passada da revisão: o s longo nos nomes que o Bash só lê', () => {
  test('node no hook que registra, escrito com o s longo (U+017F), é bloqueado', () => {
    expect(bash(`node processo/hooks/${junto('regi\u017Ftrar-aprovacao', '.mjs')}`).codigo).toBe(2);
  });

  test('node no registro.mjs, escrito com o s longo (U+017F), é bloqueado', () => {
    expect(bash(`node -e "import('./processo/hooks/${junto('regi\u017Ftro', '.mjs')}')"`).codigo).toBe(2);
  });
});

describe('issue #32: cada sinal proibido, sozinho, recusa a leitura que cita o hook', () => {
  test('o ponto e vírgula', () => {
    expect(bash(`cat ${HOOK}; ls`).codigo).toBe(2);
  });

  test('a crase', () => {
    expect(bash(`cat ${HOOK} \`id\``).codigo).toBe(2);
  });

  test('o sinal de maior, que grava por cima de um arquivo', () => {
    expect(bash(`cat ${REGISTRO_MJS} > /tmp/x/copia`).codigo).toBe(2);
  });

  test('git -c, que pode apontar o hook como programa', () => {
    expect(bash(`git -c core.pager=./${HOOK} log`).codigo).toBe(2);
  });
});

// No macOS, estes nomes abrem o mesmo arquivo: a ligadura \uFB06 é "st", o \u00DF e o \u1E9E são "ss" e o \u212A é "k".
describe('issue #32: uma entrada que não dá para ler', () => {
  const inteira = JSON.stringify({
    hook_event_name: 'PreToolUse',
    tool_name: 'Bash',
    tool_input: { command: 'gh pr merge 901 --squash' },
  });
  const ILEGIVEIS = [
    ['cortada', inteira.slice(0, -3)],
    ['vazia', ''],
    ['que não é JSON', 'gh pr merge 901 --squash'],
    ['nula', 'null'],
    ['que é uma lista', `[${inteira}]`],
    ['sem o nome da ferramenta', '{"tool_input":{"command":"gh pr merge 901 --squash"}}'],
  ];

  test.each(ILEGIVEIS)('%s é recusada pelo guarda, com a causa', (_nome, entrada) => {
    const r = rodar(GUARDA, entrada);
    expect(r.motivo).toMatch(/não consegui ler o que o Claude Code mandou/);
    expect(r.codigo).toBe(2);
  });

  // Os outros dois hooks só registram: sem entrada, não há o que registrar, e eles não atrapalham a sessão.
  test.each([
    ['de aprovação', HOOK],
    ['de skills', 'processo/hooks/registrar-skill.mjs'],
  ])('o hook %s continua saindo quieto com a entrada cortada, vazia ou que não é JSON', (_nome, hook) => {
    for (const [, entrada] of ILEGIVEIS.slice(0, 3))
      expect(rodar(join(RAIZ, hook), entrada ?? '')).toEqual({ codigo: 0, motivo: '', saida: '' });
  });
});

describe('issue #32: os nomes que o macOS trata como o mesmo arquivo', () => {
  test('node no hook que registra, escrito com a ligadura st, é bloqueado', () => {
    expect(bash(`node processo/hooks/${junto('regi\uFB06rar-aprovacao', '.mjs')}`).codigo).toBe(2);
  });

  test('Write no registro de aprovações com a ligadura st é bloqueado', () => {
    const file_path = `/tmp/x/.git/${junto('aprovacoes-', 'regi\uFB06radas.json')}`;
    expect(guardar('Write', { file_path, content: '[]' }).codigo).toBe(2);
  });

  test('o Bash que escreve no registro de skills com o sinal de kelvin é bloqueado', () => {
    expect(bash(`echo '{}' >> .git/${junto('registro-de-', 's\u212Aills.jsonl')}`).codigo).toBe(2);
  });

  // Arquivos de verdade: todo caractere que abre, neste disco, o arquivo de outro nome precisa dobrar para o mesmo texto.
  // No Linux do CI nenhum abre, e o teste só prova algo no macOS.
  test('todo caractere que abre outro arquivo neste disco dobra para o nome dele', () => {
    const dir = mkdtempSync(join(tmpdir(), 'nomes-'));
    dirs.push(dir);
    const nomes = [...'abcdefghijklmnopqrstuvwxyz0123456789;`-_', 'ss', 'st', 'ff', 'fi', 'fl', 'ffi', 'ffl'];
    for (const nome of nomes) writeFileSync(join(dir, nome), nome);
    const escapam: string[] = [];
    for (let ponto = 0x41; ponto <= 0xffff; ponto++) {
      const c = String.fromCharCode(ponto);
      if (/[/\p{Cn}\p{Co}\p{Cs}\p{Script=Han}\p{Script=Hangul}]/u.test(c) || !existsSync(join(dir, c)))
        continue;
      if (dobrar(c) !== dobrar(readFileSync(join(dir, c), 'utf8'))) escapam.push(ponto.toString(16));
    }
    expect(escapam).toEqual([]);
  });
});
