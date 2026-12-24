#!/usr/bin/env node
// Hook PreToolUse do Claude Code (decisão 027 do método).
// Bloqueia merge e push fora da política de integração. Código 2 bloqueia a ação e devolve o motivo à sessão.
// Decisão 033: o merge também exige o registro das skills e das personas que a política pede.

import { runInNewContext } from 'node:vm';

function bloquear(motivo) {
  process.stderr.write(`Política de integração: ${motivo}\n`);
  process.exit(2);
}

// Issue #27: só o código 2 bloqueia (https://code.claude.com/docs/en/hooks#exit-code-2). Um erro solto
// sairia com 1, e a ação seguiria. Na dúvida, o guarda bloqueia.
process.on('uncaughtException', (e) => bloquear(`o guarda falhou (${e?.message || e}) e, na dúvida, bloqueia. Avise a Lead.`));
// O registro.mjs carrega depois do tratador: um import estático falharia antes dele, e o guarda sairia com 1.
const { NOME_REGISTRO, NOME_SKILLS, REGISTRO_ILEGIVEL, avaliarPrPelaMain, conferirSkills, dobrar, lerFerramenta, lerRegistro, prazo } = await import('./registro.mjs');

const entrada = lerFerramenta();
if (!entrada) bloquear('não consegui ler o que o Claude Code mandou para este guarda, e na dúvida ele recusa. Tente de novo; se continuar, avise a Lead.');
const ferramenta = entrada.tool_name;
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
const LEITURA = /^[ \t]*(?:cat|head|tail|grep|ls|wc|git(?:[ \t]+-C[ \t]+[^ \t;&|<>`$()'"\\]+)?[ \t]+(?:diff|log|show|status|blame|add))(?:[ \t][^;&|<>`\n\r]*)?$/;
if (SENSIVEL.test(dobrar(cmd)) && (!LEITURA.test(cmd) || /[\n\r()#]/.test(cmd)))
  bloquear('o hook que registra a aprovação e o registro.mjs só rodam pelo Claude Code, a partir da mensagem da pessoa. '
    + 'Um comando que cita um deles só passa se for um comando simples de leitura, numa linha só: cat, head, tail, grep, ls, wc, ou git diff, log, show, status, blame ou add, sem ; & | < > ( ) # nem crase. '
    + 'Contornos: para ler, use a ferramenta Read; para o commit, git commit -F com a mensagem num arquivo; o git add numa linha só; e rode o resto (o Vitest, por exemplo) em comandos separados.');

for (const trecho of cmd.split(/&&|\|\||;|\n|\|/)) {
  if (!/\bgit\s+push\b/.test(trecho)) continue;
  if (/(^|\s)(--force|--force-with-lease|-f)(=|\s|$)/.test(trecho)) bloquear('push --force só com a confirmação explícita da pessoa, e quem roda é ela.');
  if (/\s(\+?\S*:)?(main|master)(\s|$)/.test(trecho.replace(/\bgit\s+push\b/, ''))) bloquear('nada vai direto para a main. Abra um PR.');
}

// Issue #32: toda forma de integrar pelo gh passa pela política ou é recusada. Só uma forma passa: número, --merge e o
// commit, numa linha só, sem aspas e sem outra opção. O que parece integrar e não está nela é recusado com a forma no
// motivo. Um texto que cita o comando também conta, porque pode ser um comando para outro shell: vá por arquivo.
const FORMA = 'integre com gh pr merge N --merge --match-head-commit <SHA>, nessa ordem, numa linha só, sem aspas e sem outra opção '
  + '(nem --auto, --admin ou --delete-branch), para a política conferir o PR. Se era só um texto que cita o comando, passe o texto num arquivo.';
// Lê o comando e devolve as integrações escritas na forma certa. O que parece integrar de outro jeito é recusado aqui.
function acharIntegracoes() {
  // Três leituras do comando: o texto cru e, sem aspas nem barras, com as linhas continuadas juntas (mer\⏎ge) e separadas,
  // porque num comentário a barra não junta a linha seguinte. Uma leitura só esconderia o que as outras mostram.
  // A saída desviada (> arquivo, 2>&1, &>arquivo) pode vir no meio do comando: sai da segunda e da terceira leitura.
  const semSaida = (texto) => texto.replace(/(^|\s)(?:\d|&)?>>?[ \t]?(?:&\d|[\w./~$@%+,:=-]+)/g, '$1');
  const semAspas = (texto) => semSaida(texto.replace(/['"\\]/g, ''));
  const leituras = [...new Set([cmd, ...['', ' '].map((junta) => semAspas(cmd.replace(/\\\r?\n/g, junta)))])].join('\n');

  // O gh aceita opções antes do subcomando (gh pr -R dona/repo merge N), pode vir de uma variável ou de $(which gh) e, no
  // macOS, atende em maiúsculas. As repetições têm limite, para o tempo não crescer ao quadrado num comando comprido.
  const E = String.raw`[^\S\n]+`;
  const PARENTESES = String.raw`\$\((?:[^()\n]|\([^()\n]{0,100}\)){0,200}\)`;
  const CRASES = String.raw`\x60[^\x60\n]{0,200}\x60`;
  const VALOR = String.raw`(?:(?:${PARENTESES}|${CRASES}|(?!\$\()[^\s\x60]){1,200}|\S+)`;
  const GH = String.raw`\b[gG][hH][)\x60]?${E}`;
  const GH_OU_VARIAVEL = String.raw`(?:\b[gG][hH][)\x60]?|\$\w+|\$\{[^}\s]{0,60}\}|${PARENTESES}|${CRASES})${E}`;
  const OPCOES = String.raw`(?:(?:-R|--repo)${E}${VALOR}${E}|(?:-R|--repo=)${VALOR}${E}|(?!(?:-R|--repo)\s)-\S+${E}(?:(?!-)${VALOR}${E})?){0,4}`;
  const REPO = String.raw`(?:(?:-R|--repo)${E}${VALOR}${E}|(?:-R|--repo=)${VALOR}${E}){0,4}`;
  // Um texto também cita o gh antes de uma variável ("explica o gh $VERSAO"): aqui, só o gh no lugar de um comando conta.
  // É o começo do comando, seguido ou não de palavras que levam outro comando (if, env, timeout 60, A=1, bash -c).
  const LEVA = String.raw`(?:if|elif|while|until|do|then|else|time|command|exec|env|nohup|xargs|eval|sudo|timeout|(?:ba|z|da)?sh|[({!]|\d{1,6}[smhd]?|-\S{1,20}|[A-Za-z_]\w{0,40}=\S{0,100})`;
  const COMANDO = String.raw`(?:^|[\n;&|{\x60]|\$\()[ \t"']{0,9}(?:${LEVA}[ \t"']{1,9}){0,6}(?:[\w./~-]{0,80}\/)?`;
  const tem = (padrao) => new RegExp(padrao).test(leituras);

  if (tem(String.raw`${GH}${OPCOES}alias\s+(?:set|import)\b`)) bloquear('um atalho do gh esconde o comando deste guarda. Escreva o comando inteiro.');
  if (tem(String.raw`${COMANDO}${GH}${OPCOES}(?:pr${E}${REPO})?["']?[$\x60]`)) bloquear(`o subcomando do gh está numa variável, e não dá para saber se ele integra. Escreva-o direto. Para integrar: ${FORMA}`);
  // Antes do subcomando, o gh pr só tem -R, --repo e a ajuda. Outra opção ali é do merge, escrita fora de ordem.
  const FORA_DE_ORDEM = String.raw`${OPCOES}pr${E}${REPO}-(?!R|-repo\b|h\b|-help\b)`;
  if (tem(GH + FORA_DE_ORDEM) || tem(String.raw`${GH_OU_VARIAVEL}${FORA_DE_ORDEM}[^\n]{0,300}\bmerge\b`)) bloquear(FORMA);

  // A API: https://docs.github.com/en/rest/pulls/pulls#merge-a-pull-request, https://docs.github.com/en/rest/branches/branches#merge-a-branch,
  // https://docs.github.com/en/rest/git/refs#update-a-reference e https://docs.github.com/en/graphql/reference/mutations
  if (tem(String.raw`${GH_OU_VARIAVEL}${OPCOES}api\b`) || /\bgh\s+api\b/i.test(leituras) || /\bapi\.github\.com\b/i.test(leituras)) {
    const metodo = (nome) => new RegExp(String.raw`(?:-X|--(?:method|request))[\s=]*(?:${nome}\b|["']?[$\x60])`, 'i').test(leituras);
    if (/\bpulls\/[^\s/]+\/merge(?![\w-])/i.test(leituras) || (metodo('PUT') && /\/merge(?![\w.-])/i.test(leituras))) bloquear(FORMA);
    if (/\/merges(?![\w.-])/i.test(leituras) || (metodo('PATCH') && /\/git\/refs\/(?:heads\/)?(?:(?:main|master)\b|[$\x60])/i.test(leituras))) bloquear(FORMA);
    if (/\bgraphql\b/i.test(leituras)) {
      if (/\b(?:mergePullRequest|enablePullRequestAutoMerge|enqueuePullRequest|mergeBranch|updateRefs?)\b/i.test(leituras)) bloquear(FORMA);
      if (/--input[\s=]|query=(?:@|\x60|\$(?!\(cat\s*<<(?!<)))/i.test(leituras))
        bloquear(`não vejo a consulta do GraphQL, e ela poderia integrar um PR: escreva a consulta no próprio comando, em -f query='...'. Para integrar: ${FORMA}`);
    }
  }

  // Uma quebra de linha entre as palavras: $(echo "gh pr⏎merge 902") junta tudo de novo.
  if (/\bgh\s+pr\s+merge(?![\w-])/i.test(leituras.replace(/\bgh[^\S\n]+pr[^\S\n]+merge\b/gi, ''))) bloquear(FORMA);

  // Cada integração do comando é conferida, e não só a primeira. As leituras repetem as mesmas: o Set junta as iguais.
  const integracoes = new Set();
  for (const m of leituras.matchAll(new RegExp(String.raw`${GH_OU_VARIAVEL}${OPCOES}pr${E}${REPO}merge(?![\w-])(?=((?:\d?>&\d|&>|[^;&|\n])*))`, 'g'))) {
    const opcoes = semSaida(m[1]).trim();
    if (/^(?:--help|-h)$/.test(opcoes)) continue;
    if (!/^gh\s+pr\s+merge$/i.test(m[0]) || !/^\d+\s+--merge\s+--match-head-commit[\s=]+[0-9a-f]{7,40}$/.test(opcoes)) bloquear(FORMA);
    integracoes.add(opcoes);
  }
  return integracoes;
}

// Um hook que estoura o prazo deixa a ação seguir, e uma expressão pode demorar demais num comando feito para isso. O vm
// interrompe a leitura, e o guarda recusa: https://nodejs.org/api/vm.html#vmruninnewcontextcode-contextobject-options
let integracoes;
try {
  integracoes = runInNewContext('achar()', { achar: acharIntegracoes }, { timeout: prazo(10_000) });
} catch (e) {
  if (e?.code !== 'ERR_SCRIPT_EXECUTION_TIMEOUT') throw e;
  bloquear(`não terminei de ler este comando no prazo. Divida-o ou passe o texto num arquivo. Para integrar: ${FORMA}`);
}
if (!integracoes.size) process.exit(0);
// Um só, também pelo prazo: cada conferência fala com o GitHub, e a soma não pode chegar ao prazo do hook.
if (integracoes.size > 1) bloquear('integre um PR por comando, para cada um ser conferido sozinho.');

const [pr, , , sha] = [...integracoes][0].split(/[\s=]+/);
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
process.exit(0);
