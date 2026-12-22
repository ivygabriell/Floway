#!/usr/bin/env node
// Hook UserPromptSubmit do Claude Code (decisão 027 do método).
// Quando a pessoa escreve "aprovo #N" na sessão, registra a aprovação do PR N no commit atual dele.
// Só a mensagem da pessoa passa por aqui; o outro hook impede que uma sessão escreva essa frase.
import { avaliarPr, lerEntrada, lerRegistro, gravarRegistro } from './registro.mjs';

const entrada = lerEntrada();
const texto = String(entrada.prompt || '');
const pedidos = [...new Set([...texto.matchAll(/\baprovo\s+#(\d+)\b/gi)].map((m) => Number(m[1])))];
if (!pedidos.length) process.exit(0);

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
