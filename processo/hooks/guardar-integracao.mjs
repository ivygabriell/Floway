#!/usr/bin/env node
// Hook PreToolUse do Claude Code (decisão 027 do método).
// Bloqueia merge e push fora da política de integração. Código 2 bloqueia a ação e devolve o motivo à sessão.
// Decisão 033: o merge também exige o registro das skills e das personas que a política pede.

function bloquear(motivo) {
  process.stderr.write(`Política de integração: ${motivo}\n`);
  process.exit(2);
}

// Issue #27: só o código 2 bloqueia (https://code.claude.com/docs/en/hooks#exit-code-2). Um erro solto
// sairia com 1, e a ação seguiria. Na dúvida, o guarda bloqueia.
process.on('uncaughtException', (e) => bloquear(`o guarda falhou (${e?.message || e}) e, na dúvida, bloqueia. Avise a Lead.`));
// O registro.mjs carrega depois do tratador: um import estático falharia antes dele, e o guarda sairia com 1.
const { NOME_REGISTRO, NOME_SKILLS, REGISTRO_ILEGIVEL, avaliarPrPelaMain, conferirSkills, dobrar, lerEntrada, lerRegistro } = await import('./registro.mjs');

const entrada = lerEntrada();
const ferramenta = String(entrada.tool_name || '');
const dados = entrada.tool_input || {};
const raiz = process.env.CLAUDE_PROJECT_DIR || entrada.cwd || process.cwd();
// O nome dos registros é comparado dobrado (issue #32), porque no macOS outra caixa ou uma ligadura grava no mesmo arquivo.
const cita = (texto, nome) => dobrar(texto).includes(dobrar(nome));

// Issue #27: a frase não passa por nenhuma ferramenta que este guarda confere. O matcher do PreToolUse
// em .claude/settings.json diz quais: o Bash, o Monitor, as de arquivo e as que levam texto a uma sessão
// (os agendamentos e as mensagens, que disparam o UserPromptSubmit: https://code.claude.com/docs/en/hooks#userpromptsubmit).
// Confere todo texto da entrada, menos o old_string, que é o texto que sai do arquivo. Entre a palavra e o #
// aceita espaços, escapes escritos (\t, \n, \u0020), aspas, asterisco e barra invertida, com limite de repetição;
// entre o # e o número, aspas e barra invertida. O limite de 20 é o mesmo do hook que registra.
const FRASE = /aprovo(?:\\[tnr]|\\u0020|[\s"'*`\\]){1,20}#["'`\\]{0,20}\d/i;
const textos = (v, chave = '') => {
  if (typeof v === 'string') return chave === 'old_string' ? [] : [v];
  if (Array.isArray(v)) return v.flatMap((x) => textos(x));
  if (v && typeof v === 'object') return Object.entries(v).flatMap(([k, x]) => textos(x, k));
  return [];
};
if (textos(dados).some((t) => FRASE.test(t))) bloquear('só a pessoa escreve "aprovo #N". Nenhuma sessão passa essa frase adiante.');

if (['Write', 'Edit', 'MultiEdit', 'NotebookEdit'].includes(ferramenta)) {
  const alvo = String(dados.file_path || dados.notebook_path || '');
  if (cita(alvo, NOME_REGISTRO)) bloquear('o registro de aprovações só é escrito pelo hook, a partir da mensagem da pessoa.');
  if (cita(alvo, NOME_SKILLS)) bloquear('o registro de skills só é escrito pelo hook, quando a skill é carregada pela ferramenta Skill.');
  process.exit(0);
}
// O Monitor roda um comando, como o Bash, e leva no mesmo campo: https://code.claude.com/docs/en/tools-reference#monitor-tool
if (!['Bash', 'Monitor'].includes(ferramenta)) process.exit(0);

const cmd = String(dados.command || '');
if (cita(cmd, NOME_REGISTRO)) bloquear('o registro de aprovações só é escrito pelo hook, a partir da mensagem da pessoa.');
if (cita(cmd, NOME_SKILLS)) bloquear('o registro de skills só é escrito pelo hook. Para ler, use node processo/scripts/skills-carregadas.mjs.');

// Issue #27: o hook que registra a aprovação e o código que grava o registro só rodam pelo Claude Code.
// O comando que cita um deles só passa se for, inteiro e numa linha só, um comando simples de leitura: cat, head,
// tail, grep, ls, wc, ou git (com -C opcional) seguido de diff, log, show, status, blame ou add, sem ; & | < >
// ( ) # crase nem quebra de linha. Só espaço e tabulação separam as palavras. Reduz o risco, mas não o elimina.
// Os nomes são comparados dobrados: no macOS, o s longo (U+017F) e a ligadura st (U+FB06) abrem o mesmo arquivo.
const SENSIVEL = /registrar-aprovacao\.mjs|registro\.mjs|gravarregistro/;
const LEITURA = /^[ \t]*(?:cat|head|tail|grep|ls|wc|git(?:[ \t]+-C[ \t]+[^ \t;&|<>`$()'"\\]+)?[ \t]+(?:diff|log|show|status|blame|add))(?:[ \t]+[^;&|<>`\n\r]*)?$/;
if (SENSIVEL.test(dobrar(cmd)) && (!LEITURA.test(cmd) || /[\n\r()#]/.test(cmd)))
  bloquear('o hook que registra a aprovação e o registro.mjs só rodam pelo Claude Code, a partir da mensagem da pessoa. '
    + 'Um comando que cita um deles só passa se for um comando simples de leitura, numa linha só: cat, head, tail, grep, ls, wc, ou git diff, log, show, status, blame ou add, sem ; & | < > ( ) # nem crase. '
    + 'Contornos: para ler, use a ferramenta Read; para o commit, git commit -F com a mensagem num arquivo; o git add numa linha só; e rode o resto (o Vitest, por exemplo) em comandos separados.');

for (const trecho of cmd.split(/&&|\|\||;|\n|\|/)) {
  if (!/\bgit\s+push\b/.test(trecho)) continue;
  if (/(^|\s)(--force|--force-with-lease|-f)(=|\s|$)/.test(trecho)) bloquear('push --force só com a confirmação explícita da pessoa, e quem roda é ela.');
  if (/\s(\+?\S*:)?(main|master)(\s|$)/.test(trecho.replace(/\bgit\s+push\b/, ''))) bloquear('nada vai direto para a main. Abra um PR.');
}

// Issue #32: toda forma de integrar pelo gh passa pela política ou é recusada. O texto é lido sem aspas, sem barra
// invertida e com as linhas continuadas juntas, como o shell o entrega ao gh. O gh aceita opções antes do subcomando
// (gh pr -R dona/repo merge N), pode vir de uma variável ou de $(which gh) e, no macOS, atende em maiúsculas.
// Na dúvida, o que parece integrar é recusado com a forma certa. Um texto que cita o comando também conta: vá por arquivo.
const FORMA = 'integre com gh pr merge N --merge --match-head-commit <SHA>, nessa ordem e com o gh escrito direto, para a política conferir o PR. '
  + 'Se era só um texto que cita o comando, passe o texto num arquivo.';
const plano = cmd.replace(/\\\r?\n/g, '').replace(/['"\\]/g, '');
const GH = String.raw`(?:\bgh|\$\{?\w+\}?|[)\x60])\s+`;
const OPCOES = String.raw`(?:-\S+\s+(?:[^-\s]\S*\s+)?)*`;
const REPO = String.raw`(?:(?:-R|--repo)\s+\S+\s+|(?!(?:-R|--repo)\s)-\S+\s+)*`;
const chama = (resto, opcoes = OPCOES) => new RegExp(GH + opcoes + resto, 'gi');

if (chama(String.raw`alias\s+(?:set|import)\b`).test(plano)) bloquear('um atalho do gh esconde o comando deste guarda. Escreva o comando inteiro.');
if (chama(String.raw`pr\s+${REPO}[$\x60]`, REPO).test(plano)) bloquear(`o subcomando do gh pr está numa variável, e não dá para saber se ele integra. Escreva-o direto. Para integrar: ${FORMA}`);

// A API: https://docs.github.com/en/rest/pulls/pulls#merge-a-pull-request e as mutações do GraphQL.
if (chama(String.raw`api\b`).test(plano) || /\bapi\.github\.com\b/i.test(plano)) {
  if (/\bpulls\/[^\s/]+\/merge(?![\w-])/i.test(plano)) bloquear(FORMA);
  if (/PUT/i.test(plano) && /\$\{?\w+\}?(?:\/[^\s/]+)?\/merge(?![\w.-])/i.test(plano)) bloquear(FORMA);
  if (/\b(?:mergePullRequest|enablePullRequestAutoMerge|enqueuePullRequest)\b/i.test(plano)) bloquear(FORMA);
  if (/\bgraphql\b[\s\S]*?(?:--input[\s=]|query=(?:@|\x60|\$(?!\(cat\s*<<)))/i.test(plano))
    bloquear(`não vejo a consulta do GraphQL, e ela poderia integrar um PR: escreva a consulta no próprio comando, em -f query='...'. Para integrar: ${FORMA}`);
}

// Cada integração do comando é conferida, e não só a primeira.
for (const m of plano.matchAll(chama(String.raw`pr\s+${OPCOES}merge(?![\w-])(?=([^;&|\n]*))`))) {
  if (!/^gh\s+pr\s+merge(?![\w-])/i.test(m[0])) bloquear(FORMA);
  conferirMerge(m[1].trim().split(/\s+/).filter(Boolean));
}
process.exit(0);

function conferirMerge(tokens) {
  // Só como primeira opção: depois de outra, --help pode ser o valor dela, e o gh integraria.
  if (/^(?:--help|-h)$/.test(tokens[0])) return;
  const COM_VALOR = new Set(['--match-head-commit', '--subject', '-t', '--body', '-b', '--body-file', '-F', '--author-email', '-A', '--repo', '-R']);
  let pr = null;
  let sha = null;
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i];
    if (t.startsWith('--match-head-commit=')) { sha = t.split('=')[1]; continue; }
    if (COM_VALOR.has(t)) { if (t === '--match-head-commit') sha = tokens[i + 1]; i++; continue; }
    if (t.startsWith('-')) continue;
    if (!pr) pr = (t.match(/(?:pull\/)?#?(\d+)\/?$/) || [])[1] || null;
  }
  if (!pr) bloquear(`informe o número do PR: ${FORMA}`);
  if (!tokens.includes('--merge')) bloquear('integre com commit de merge (--merge).');
  if (tokens.some((t) => /^--(?:auto|admin)(?:=|$)/.test(t))) bloquear('sem --auto nem --admin. Com --auto, o PR pode receber outro commit antes de integrar; --admin passa por cima das regras da branch.');
  if (tokens.includes('--delete-branch') || tokens.includes('-d')) bloquear('a branch integrada fica no GitHub. Tire --delete-branch.');
  if (!sha || sha.length < 7) bloquear('informe o SHA verificado: --match-head-commit <SHA>.');

  const r = avaliarPrPelaMain(raiz, pr);
  if (r.falha) bloquear(`não consegui avaliar o PR #${pr}: ${r.falha}`);
  if (r.erros.length) bloquear(`o PR #${pr} não segue a política:\n- ${r.erros.join('\n- ')}`);
  if (!r.sha || !r.sha.startsWith(sha)) bloquear(`o --match-head-commit (${sha}) não é o commit atual do PR #${pr} (${r.sha}). Verifique de novo antes de integrar.`);
  const { faltando } = conferirSkills(raiz, r, entrada.session_id || null);
  if (faltando.length) {
    const lista = faltando.map((f) => `- ${f.skill} (${f.origem})`).join('\n');
    bloquear(`o registro não mostra o que o PR #${pr} exige:\n${lista}\n`
      + `Cada skill é carregada pela ferramenta Skill, com o nome completo, na sessão que fez o trabalho (branch ${r.branch || '?'}); as da Lead, na sua sessão. `
      + `Cada persona é chamada com #${pr} no pedido. Confira com: node processo/scripts/skills-carregadas.mjs --pr ${pr}`);
  }
  if (r.requer_aprovacao) {
    const registro = lerRegistro(raiz);
    if (registro === null) bloquear(REGISTRO_ILEGIVEL);
    const aprovado = registro.some((a) => a.pr === Number(pr) && a.sha === r.sha);
    if (!aprovado)
      bloquear(`o PR #${pr} precisa da aprovação da pessoa (${r.motivos.join(', ')}) para o commit ${r.sha.slice(0, 7)}. Mostre a ela o impacto e a evidência e peça que escreva, nesta sessão: aprovo #${pr}`);
  }
}
