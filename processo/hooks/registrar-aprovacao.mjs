#!/usr/bin/env node
// Hook UserPromptSubmit do Claude Code (decisão 027 do método).
// Quando a pessoa escreve "aprovo #N" na sessão, registra a aprovação do PR N no commit atual dele.
// O hook também roda no relatório de subagente, na mensagem de outra sessão e nos avisos automáticos,
// e a entrada não diz quem escreveu (https://code.claude.com/docs/en/hooks#userpromptsubmit).
// Por isso a mensagem inteira, sem os espaços das pontas, precisa ser só a frase (ou só linhas com a frase, uma por PR).
// Qualquer outro texto recusa a mensagem inteira, com o motivo: na dúvida, não registra (issue #25).
// O outro hook impede que uma sessão escreva essa frase num comando.
import { REGISTRO_ILEGIVEL, avaliarPr, lerEntrada, lerRegistro, gravarRegistro } from './registro.mjs';

const entrada = lerEntrada();
const texto = String(entrada.prompt || '');
// De 1 a 20 espaços, o mesmo limite do guarda: com mais, o guarda deixaria passar uma frase que este hook registraria.
const FRASE = /^aprovo[ \t]{1,20}#(\d+)$/i;
// Só espaço, tabulação e quebra de linha contam como ponta; o trim() do JavaScript tiraria também invisíveis como o BOM.
const pontas = (t) => t.replace(/^[ \t\r\n]+|[ \t\r\n]+$/g, '');
const linhasDe = (t) => pontas(t).split(/\r?\n/).map(pontas).filter(Boolean);

// A forma normalizada (NFKC, sem caracteres invisíveis) só decide se vale avisar; nunca registra.
const normal = texto.normalize('NFKC').replace(/[\p{Cf}\p{Default_Ignorable_Code_Point}]/gu, '');
// O aviso: a palavra, até 30 caracteres da mesma linha sem dígito, e então # com número ou "PR" com número.
// Pega "aprovo#N", "aprovo: #N", "aprovo este PR #N", "aprovo **#N**" e "aprovo o PR N"; deixa calado "aprovo 2 cases".
// As repetições têm limite, para o tempo crescer só com o tamanho da mensagem.
if (!/\baprovo\b[^\d\n]{0,30}(?:#[ \t]{0,5}\d|\bpr[ \t]{0,5}\d)/i.test(normal)) process.exit(0);

const FORMA = 'A forma certa é a palavra aprovo, um espaço e #N (o número do PR, com espaço antes do #), sozinha numa mensagem, sem mais nada.';
function recusar(motivo) {
  process.stdout.write(`Não registrei a aprovação: ${motivo} ${FORMA} Peça à pessoa que escreva a frase sozinha numa mensagem.\n`);
  process.exit(0);
}
// A frase sozinha cabe com folga em 2.000 caracteres. Acima disso, nunca registra, e o texto longo
// não passa pelas expressões das pontas e das linhas, cujo tempo cresceria com o quadrado do tamanho.
const LIMITE = 2_000;
if (texto.length > LIMITE) recusar(`a mensagem tem mais de ${LIMITE} caracteres, e a frase só vale sozinha.`);
const linhas = linhasDe(texto);
if (!linhas.every((l) => FRASE.test(l))) {
  if (linhasDe(normal).every((l) => FRASE.test(l)))
    recusar('a frase tem caractere invisível ou de outra largura (como um dígito de largura total).');
  if (/\baprovo[ \t]+#\d+/i.test(normal))
    recusar('a mensagem tem outro texto além da frase, e a frase só vale sozinha.');
  recusar('a frase está escrita de outro jeito.');
}
const pedidos = [...new Set(linhas.map((l) => Number(l.match(FRASE)[1])))];

const raiz = process.env.CLAUDE_PROJECT_DIR || entrada.cwd || process.cwd();
const registro = lerRegistro(raiz);
if (registro === null) {
  process.stdout.write(`${pedidos.map((pr) => `Não registrei a aprovação do PR #${pr}: ${REGISTRO_ILEGIVEL}`).join('\n')}\n`);
  process.exit(0);
}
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
if (!gravarRegistro(raiz, registro)) {
  process.stdout.write(`${pedidos.map((pr) => `Não registrei a aprovação do PR #${pr}: não consegui gravar o registro de aprovações.`).join('\n')}\n`);
  process.exit(0);
}
process.stdout.write(`${avisos.join('\n')}\n`);
process.exit(0);
