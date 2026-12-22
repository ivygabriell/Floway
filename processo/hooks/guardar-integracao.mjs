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
// Um trecho do comando que cita o arquivo passa só quando começa por um programa que lê (cat, grep, git...)
// e não cita um interpretador. O resto, na dúvida, é bloqueado. Reduz o risco, mas não o elimina.
// Fora da lista ficam os que rodam outro programa: rg --pre, less (LESSOPEN), awk (system).
const LEITORES = new Set(['cat', 'head', 'tail', 'grep', 'egrep', 'fgrep', 'wc', 'ls', 'stat', 'file', 'diff', 'cmp', 'git', 'sed']);
const INTERPRETADOR = /(^|[\s"'`(=;|&])(node|nodejs|bun|deno|tsx|ts-node|npx|sh|bash|zsh|fish|dash|ksh|python3?|perl|ruby|awk|gawk|nawk|exec|eval|source|env|xargs)(?=$|[\s"'`);|&])/;
const HOOK_DE_APROVACAO = 'registrar-aprovacao.mjs';
// Corta o comando em ;, &, &&, || e quebra de linha, fora das aspas. O pipe (|) não corta: o pipeline inteiro
// é um trecho, para "cat <hook> | node" contar como rodar o hook. O corpo de um heredoc fica no trecho
// do comando que o recebe: a mensagem de commit é dado do git, e o código num heredoc do node é do node.
function trechos(texto) {
  const lista = [];
  const pendentes = [];
  let atual = '';
  let aspa = null;
  for (let i = 0; i < texto.length; i++) {
    const c = texto[i];
    if (aspa) {
      atual += c;
      if (c === '\\' && aspa === '"' && i + 1 < texto.length) atual += texto[++i];
      else if (c === aspa) aspa = null;
      continue;
    }
    if (c === '\\' && i + 1 < texto.length) { atual += c + texto[++i]; continue; }
    if (c === "'" || c === '"') { aspa = c; atual += c; continue; }
    // O here-string (<<<) é uma linha só, e não um heredoc.
    if (texto.startsWith('<<<', i)) { atual += '<<<'; i += 2; continue; }
    const doc = c === '<' ? texto.slice(i).match(/^<<(-?)[ \t]*(['"]?)([A-Za-z_][A-Za-z0-9_]*)\2/) : null;
    if (doc) { pendentes.push({ fim: doc[3], tabs: doc[1] === '-' }); atual += doc[0]; i += doc[0].length - 1; continue; }
    if (c === '\n' && pendentes.length) {
      let pos = i + 1;
      for (const { fim, tabs } of pendentes.splice(0)) {
        while (pos <= texto.length) {
          const quebra = texto.indexOf('\n', pos);
          const linha = texto.slice(pos, quebra < 0 ? texto.length : quebra);
          atual += `\n${linha}`;
          pos = quebra < 0 ? texto.length + 1 : quebra + 1;
          if ((tabs ? linha.replace(/^\t+/, '') : linha) === fim) break;
        }
      }
      lista.push(atual);
      atual = '';
      i = pos - 1;
      continue;
    }
    const separa = c === '\n' || c === ';' || (c === '|' && texto[i + 1] === '|') || (c === '&' && texto[i - 1] !== '>' && texto[i - 1] !== '|' && texto[i + 1] !== '>');
    if (separa) {
      lista.push(atual);
      atual = '';
      if ((c === '|' || c === '&') && texto[i + 1] === c) i++;
      continue;
    }
    atual += c;
  }
  lista.push(atual);
  return lista;
}
for (const trecho of cmd.includes(HOOK_DE_APROVACAO) ? trechos(cmd) : []) {
  if (!trecho.includes(HOOK_DE_APROVACAO)) continue;
  const palavras = trecho.trim().split(/\s+/);
  while (palavras.length && /^[A-Za-z_][A-Za-z0-9_]*=/.test(palavras[0])) palavras.shift();
  const programa = (palavras[0] || '').split('/').pop();
  // O sed só para ler um trecho (sed -n 1,40p): o comando e dele executa, e o -i escreve.
  const sedQueNaoSoLe = programa === 'sed' && !/^\s*sed\s+-n\s+(['"]?)\d+(,(\d+|\$))?p\1\s/.test(trecho);
  // O git roda o que vem na configuração: alias com !, -c, --config-env.
  const gitQueRoda = programa === 'git' && /(^|\s)(-c|--config-env)(\s|=)|alias|!/.test(trecho);
  if (!LEITORES.has(programa) || sedQueNaoSoLe || gitQueRoda || INTERPRETADOR.test(trecho) || /\$\(|`/.test(trecho))
    bloquear('o hook que registra a aprovação só roda pelo Claude Code, a partir da mensagem da pessoa. Para ler o arquivo, use cat, sed -n ou grep.');
}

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
