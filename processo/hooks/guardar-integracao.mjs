#!/usr/bin/env node
// Hook PreToolUse do Claude Code (decisão 027 do método).
// Bloqueia merge e push fora da política de integração. Código 2 bloqueia a ação e devolve o motivo à sessão.
// Decisão 033: o merge também exige o registro das skills e das personas que a política pede.
import { NOME_REGISTRO, NOME_SKILLS, REGISTRO_ILEGIVEL, avaliarPr, conferirSkills, lerEntrada, lerRegistro } from './registro.mjs';

const entrada = lerEntrada();
const ferramenta = String(entrada.tool_name || '');
const dados = entrada.tool_input || {};
const raiz = process.env.CLAUDE_PROJECT_DIR || entrada.cwd || process.cwd();

function bloquear(motivo) {
  process.stderr.write(`Política de integração: ${motivo}\n`);
  process.exit(2);
}

// Issue #27: a frase não passa por nenhuma ferramenta que este guarda confere. O matcher do PreToolUse
// em .claude/settings.json diz quais: o Bash, as de arquivo e as que levam texto a uma sessão
// (os agendamentos e as mensagens, que disparam o UserPromptSubmit: https://code.claude.com/docs/en/hooks#userpromptsubmit).
// Confere todo texto da entrada, menos o old_string, que é o texto que sai do arquivo.
const FRASE = /\baprovo\s+#\d+/i;
const textos = (v, chave = '') => {
  if (typeof v === 'string') return chave === 'old_string' ? [] : [v];
  if (Array.isArray(v)) return v.flatMap((x) => textos(x));
  if (v && typeof v === 'object') return Object.entries(v).flatMap(([k, x]) => textos(x, k));
  return [];
};
if (textos(dados).some((t) => FRASE.test(t))) bloquear('só a pessoa escreve "aprovo #N". Nenhuma sessão passa essa frase adiante.');

if (['Write', 'Edit', 'MultiEdit', 'NotebookEdit'].includes(ferramenta)) {
  const alvo = String(dados.file_path || dados.notebook_path || '');
  if (alvo.includes(NOME_REGISTRO)) bloquear('o registro de aprovações só é escrito pelo hook, a partir da mensagem da pessoa.');
  if (alvo.includes(NOME_SKILLS)) bloquear('o registro de skills só é escrito pelo hook, quando a skill é carregada pela ferramenta Skill.');
  process.exit(0);
}
if (ferramenta !== 'Bash') process.exit(0);

const cmd = String(dados.command || '');
if (cmd.includes(NOME_REGISTRO)) bloquear('o registro de aprovações só é escrito pelo hook, a partir da mensagem da pessoa.');
if (cmd.includes(NOME_SKILLS)) bloquear('o registro de skills só é escrito pelo hook. Para ler, use node processo/scripts/skills-carregadas.mjs.');

// Issue #27: o hook que registra a aprovação só roda pelo Claude Code, com a mensagem da pessoa.
// Uma regra só: o comando que cita o arquivo é recusado quando também cita um interpretador ou quem roda
// outro programa, ou quando o próprio arquivo é o programa chamado (no começo, depois de ; & | ( ` ou de uma
// quebra de linha). Ler com cat, grep, sed -n, git diff e git log continua passando. Reduz o risco, mas não o
// elimina: os limites aceitos estão no PR #29.
const HOOK_DE_APROVACAO = 'registrar-aprovacao.mjs';
const INTERPRETADOR = /(^|[\s"'`(=;|&])(node|nodejs|bun|deno|tsx|ts-node|npx|sh|bash|zsh|fish|dash|ksh|python3?|perl|ruby|awk|gawk|nawk|exec|eval|source|env|xargs)(?=$|[\s"'`);|&])/;
const HOOK_COMO_PROGRAMA = /(^|[;&|\n(`])\s*(?:[A-Za-z_][A-Za-z0-9_]*=\S*\s+)*['"]?[^\s'"]*registrar-aprovacao\.mjs/;
if (cmd.includes(HOOK_DE_APROVACAO) && (INTERPRETADOR.test(cmd) || HOOK_COMO_PROGRAMA.test(cmd)))
  bloquear('o hook que registra a aprovação só roda pelo Claude Code, a partir da mensagem da pessoa. Este comando cita o arquivo junto com um interpretador ou como o programa chamado. Para ler o arquivo, use cat, grep, sed -n ou git diff, e rode o resto (o Vitest, por exemplo) num comando separado.');

for (const trecho of cmd.split(/&&|\|\||;|\n|\|/)) {
  if (!/\bgit\s+push\b/.test(trecho)) continue;
  if (/(^|\s)(--force|--force-with-lease|-f)(=|\s|$)/.test(trecho)) bloquear('push --force só com a confirmação explícita da pessoa, e quem roda é ela.');
  if (/\s(\+?\S*:)?(main|master)(\s|$)/.test(trecho.replace(/\bgit\s+push\b/, ''))) bloquear('nada vai direto para a main. Abra um PR.');
}

if (/\bgh\s+api\b[^;&|\n]*\/pulls\/\d+\/merge/.test(cmd)) bloquear('integre com gh pr merge N --merge --match-head-commit <SHA>, para a política conferir o PR.');
const merge = cmd.match(/\bgh\s+pr\s+merge\b([^;&|\n]*)/);
if (!merge) process.exit(0);

const COM_VALOR = new Set(['--match-head-commit', '--subject', '-t', '--body', '-b', '--body-file', '-F', '--author-email', '-A', '--repo', '-R']);
const tokens = merge[1].trim().split(/\s+/).filter(Boolean);
let pr = null;
let sha = null;
for (let i = 0; i < tokens.length; i++) {
  const t = tokens[i];
  if (t.startsWith('--match-head-commit=')) { sha = t.split('=')[1]; continue; }
  if (COM_VALOR.has(t)) { if (t === '--match-head-commit') sha = tokens[i + 1]; i++; continue; }
  if (t.startsWith('-')) continue;
  if (!pr) pr = (t.match(/(?:pull\/)?#?(\d+)\/?$/) || [])[1] || null;
}
if (!pr) bloquear('informe o número do PR: gh pr merge N --merge --match-head-commit <SHA>.');
if (!tokens.includes('--merge')) bloquear('integre com commit de merge (--merge).');
if (tokens.includes('--delete-branch') || tokens.includes('-d')) bloquear('a branch integrada fica no GitHub. Tire --delete-branch.');
if (!sha || sha.length < 7) bloquear('informe o SHA verificado: --match-head-commit <SHA>.');

const r = avaliarPr(raiz, pr);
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
