#!/usr/bin/env node
// Hook UserPromptSubmit do Claude Code (decisão 027 do método).
// Quando a pessoa escreve "aprovo #N" na sessão, registra a aprovação do PR N no commit atual dele.
// O hook também roda no relatório de subagente, na mensagem de outra sessão e nos avisos automáticos,
// e a entrada não diz quem escreveu (https://code.claude.com/docs/en/hooks#userpromptsubmit).
// Por isso a frase só vale sozinha numa linha, numa mensagem sem bloco de outra origem; na dúvida, não registra (issue #25).
// O outro hook impede que uma sessão escreva essa frase num comando.
import { avaliarPr, lerEntrada, lerRegistro, gravarRegistro } from './registro.mjs';

const entrada = lerEntrada();
const texto = String(entrada.prompt || '');
if (!/\baprovo\s+#\d+/i.test(texto)) process.exit(0);

// O que o Claude Code e o Orca põem na mensagem: qualquer etiqueta (agent-message, cross-session-message,
// task-notification, system-reminder, pasted_content...), o cabeçalho do relatório de subagente e o aviso do Orca.
const DE_OUTRA_ORIGEM = [
  /<\/?[a-z][\w-]*(\s[^<>]*)?>/i,
  /Another Claude session sent a message/i,
  /\[Subagent hand-back\]/i,
  /\borchestration messages?\b|\borca orchestration\b/i,
];
function recusar(motivo) {
  process.stdout.write(`Não registrei a aprovação: ${motivo} Peça à pessoa que escreva a frase sozinha numa mensagem.\n`);
  process.exit(0);
}
if (DE_OUTRA_ORIGEM.some((p) => p.test(texto)))
  recusar('a mensagem traz texto que não foi escrito pela pessoa (relatório de subagente, outra sessão, aviso do sistema, Orca ou texto colado).');
const linhas = texto.split(/\r?\n/).map((l) => l.match(/^\s*aprovo\s+#(\d+)\s*$/i)).filter(Boolean);
const pedidos = [...new Set(linhas.map((m) => Number(m[1])))];
if (!pedidos.length) recusar('a frase só vale como uma linha inteira, e aqui ela está no meio de outro texto.');

const raiz = process.env.CLAUDE_PROJECT_DIR || entrada.cwd || process.cwd();
const registro = lerRegistro(raiz);
const avisos = [];
for (const pr of pedidos) {
  const r = avaliarPr(raiz, pr);
  if (r.falha || !r.sha) {
    avisos.push(`Não registrei a aprovação do PR #${pr}: ${r.falha || 'o PR não tem commit'}.`);
    continue;
  }
  registro.push({ pr, sha: r.sha, em: new Date().toISOString(), texto: texto.slice(0, 200) });
  avisos.push(`Aprovação da pessoa registrada pelo hook: PR #${pr} no commit ${r.sha.slice(0, 7)}. Copie a aprovação para o PR, com a data.`);
}
gravarRegistro(raiz, registro);
process.stdout.write(`${avisos.join('\n')}\n`);
process.exit(0);
