#!/usr/bin/env node
// Piso de qualidade: confere a branch contra a main, como pede o CONSTRAINTS.md ("Piso, sempre").
// Adaptado da referência floor-guard da skill constraint-driven-development, do Agent Skills.
//
// Uso: node scripts/piso.mjs [--base <ref>]     (a base padrão é origin/main)
// Código 0: limpo. Código 1: pelo menos uma violação. Código 2: não deu para conferir (sem Git, sem a base).
//
// O relatório diz a regra, o arquivo e a linha, nunca o texto da linha: a linha recusada pode ser
// justamente a que tem um telefone, um e-mail ou uma chave.
//
// Alguns padrões abaixo têm uma letra entre colchetes, como [i]gnore: escrito inteiro, o padrão
// casaria consigo mesmo e o piso recusaria o próprio arquivo.
import { execFileSync } from 'node:child_process';

const base = (() => {
  const i = process.argv.indexOf('--base');
  return i > -1 ? process.argv[i + 1] : 'origin/main';
})();

// `git diff --no-index` sai com 1 quando os lados diferem, o normal para um arquivo novo: a saída vale.
// Qualquer outra falha vira null, e null nunca é lido como limpo.
const git = (args, { diffSaiCom1 = false } = {}) => {
  try {
    return execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  } catch (e) {
    return diffSaiCom1 && e.status === 1 && typeof e.stdout === 'string' ? e.stdout : null;
  }
};
const desistir = (msg) => {
  console.error(`piso: ${msg}`);
  process.exit(2);
};

// Roda da raiz do repositório: `git ls-files` só lista a pasta atual.
const raiz = git(['rev-parse', '--show-toplevel'])?.trim();
if (!raiz) desistir('não estou dentro de um repositório Git');
process.chdir(raiz);

const mergeBase = git(['merge-base', base, 'HEAD'])?.trim();
if (!mergeBase) desistir(`sem base comum com ${base}. Traga a main para o clone (fetch-depth: 0 no CI).`);

const rastreados = git(['diff', '--unified=0', '--no-color', '--no-ext-diff', mergeBase, '--']);
if (rastreados === null) desistir(`não consegui comparar com ${mergeBase}`);
const listaSoltos = git(['ls-files', '--others', '--exclude-standard']);
if (listaSoltos === null) desistir('não consegui listar os arquivos novos sem commit');
const soltos = listaSoltos
  .split('\n')
  .filter(Boolean)
  .map((f) => {
    const d = git(['diff', '--no-index', '--unified=0', '--no-color', '/dev/null', f], { diffSaiCom1: true });
    if (d === null) desistir(`não consegui ler o arquivo novo ${f}`);
    return d;
  })
  .join('\n');
const mensagens = git(['log', '--format=%B', `${mergeBase}..HEAD`]);
if (mensagens === null) desistir('não consegui ler as mensagens dos commits');

// Percorre o diff. `---` e `+++` só são cabeçalho entre a linha `diff` e o primeiro `@@`.
const adicionadas = [];
const removidas = [];
const apagados = [];
const tocados = new Set();
const caminho = (s) => s.replace(/^[ab]\//, '').replace(/\t$/, '');
let arquivo = '';
let antigo = '';
let noCabecalho = false;
let linhaAntiga = 0;
let linhaNova = 0;
for (const linha of `${rastreados}\n${soltos}`.split('\n')) {
  if (linha.startsWith('diff ')) noCabecalho = true;
  else if (linha.startsWith('@@')) {
    noCabecalho = false;
    const m = /^@@ -(\d+)(?:,\d+)? \+(\d+)/.exec(linha);
    if (m) {
      linhaAntiga = Number(m[1]);
      linhaNova = Number(m[2]);
    }
  } else if (noCabecalho) {
    if (linha.startsWith('--- ')) antigo = caminho(linha.slice(4));
    else if (linha.startsWith('+++ ')) {
      const novo = caminho(linha.slice(4));
      arquivo = novo === '/dev/null' ? antigo : novo;
      if (novo === '/dev/null') apagados.push(arquivo);
      tocados.add(arquivo);
    }
  } else if (linha.startsWith('+')) adicionadas.push({ arquivo, linha: linhaNova++, texto: linha.slice(1) });
  else if (linha.startsWith('-')) removidas.push({ arquivo, linha: linhaAntiga++, texto: linha.slice(1) });
  else if (linha.startsWith(' ')) {
    linhaAntiga++;
    linhaNova++;
  }
}

const achados = [];
const acusar = (regra, onde) => achados.push({ regra, onde });
const em = (l) => `${l.arquivo}:${l.linha}`;
const naBase = (l) => `${l.arquivo}:${l.linha} (removida)`;
const ehTeste = (f) => /\.(test|spec)\.[cm]?[jt]sx?$/.test(f);
const ehConstraints = (f) => f === 'CONSTRAINTS.md';

// 1. Comentário que cala uma checagem.
const CALA =
  /@ts-[i]gnore|@ts-[e]xpect-error|@ts-[n]ocheck|biome-[i]gnore|[v]8 ignore|[c]8 ignore|[i]stanbul ignore|eslint-[d]isable|gitleaks:[a]llow|[n]osemgrep/;
// 2. Código pela metade: a marca de tarefa pendente, o catch vazio numa linha e a função de uma linha que só lança.
const PENDENTE = /\b(?:T[O]DO|F[I]XME)\b/;
const CATCH_VAZIO = /\bcatch\s*(?:\([^)]*\))?\s*\{\s*\}/;
const SO_LANCA = /(?:\)|=>)\s*(?::[^{]*)?\{\s*throw\b[^;]*;?\s*\}/;
const ABRE_FUNCAO = /(?:\)|=>)\s*(?::[^{]*)?\{\s*$/;
const ABRE_CATCH = /\bcatch\s*(?:\([^)]*\))?\s*\{\s*$/;
const LANCA = /^\s*throw\b/;
const FECHA = /^\s*\}/;
// 3. Teste pulado (o .only também pula: os outros testes deixam de rodar).
const PULA = /\b(?:test|it|describe)\.(?:s[k]ip|t[o]do|f[i]xme|o[n]ly)\b|\b(?:xit|xdescribe|xtest)\(/;
const ASSERCAO = /\b(?:expect|assert)\b/;
// 4. Telefone e e-mail. O número de teste do SPEC.md (5500000000000) não casa: o DDD 00 não existe.
const TELEFONES = [
  /(?<![\w/])(?:\+?55[\s.-]?)?\(?[1-9]{2}\)?[\s.-]?9?[\s.-]?\d{4}[\s.-]\d{4}(?!\d)/,
  /(?<![\w.])\+?55[\s.-]?\(?[1-9]{2}\)?[\s.-]?9?\d{4}[\s.-]?\d{4}(?!\d)/,
  /(?<![\w.])[1-9]{2}9\d{8}(?!\d)/,
];
const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}\b/;

const porArquivo = new Map();
for (const l of adicionadas) porArquivo.set(`${l.arquivo}:${l.linha}`, l);
const vizinha = (l, passo) => porArquivo.get(`${l.arquivo}:${l.linha + passo}`);

for (const l of adicionadas) {
  const { texto } = l;
  if (CALA.test(texto)) acusar('checagem-calada', em(l));
  if (PENDENTE.test(texto) || CATCH_VAZIO.test(texto) || SO_LANCA.test(texto))
    acusar('codigo-pela-metade', em(l));
  const antes = vizinha(l, -1);
  const depois = vizinha(l, 1);
  if (LANCA.test(texto) && antes && ABRE_FUNCAO.test(antes.texto) && depois && FECHA.test(depois.texto))
    acusar('codigo-pela-metade', em(l));
  if (ABRE_CATCH.test(texto) && depois && FECHA.test(depois.texto)) acusar('codigo-pela-metade', em(l));
  if (PULA.test(texto)) acusar('teste-pulado', em(l));
  if (TELEFONES.some((re) => re.test(texto))) acusar('telefone', em(l));
  if (EMAIL.test(texto)) acusar('email', em(l));
}

for (const f of apagados) if (ehTeste(f)) acusar('teste-apagado', `${f} (apagado)`);
for (const l of removidas)
  if (ehTeste(l.arquivo) && !apagados.includes(l.arquivo) && ASSERCAO.test(l.texto))
    acusar('assercao-removida', naBase(l));

// Teste pulado, apagado ou esvaziado vale com o motivo num commit da branch: "Motivo-do-teste: <texto>".
// Nesse caso o piso passa, mas mostra o teste e o motivo, para a revisão ver.
const motivos = [...mensagens.matchAll(/^Motivo-do-teste:[ \t]*(\S.*)$/gm)].map((m) => m[1].trim());
const temMotivo = motivos.length > 0;
const DE_TESTE = new Set(['teste-pulado', 'teste-apagado', 'assercao-removida']);

// 5. CONSTRAINTS.md: meta afrouxada ou removida, e exceção nova fora de um PR próprio.
// Uma regra é uma linha de tabela (a chave é a primeira célula), um item de lista (o texto antes do
// primeiro dois-pontos) ou uma linha de texto corrido (o texto, sem os números). Cada número ganha um
// sentido pelas palavras em volta: mínimo (afrouxa ao descer) ou teto (afrouxa ao subir). Número sem
// sentido conhecido é acusado em qualquer mudança: na dúvida, o piso não fica quieto.
const ehExcecao = (t) => /^\| *E\d+ *\|/.test(t.trim());
const chave = (t) => {
  const s = t.trim();
  if (s === '' || s.startsWith('#') || /^\|[-| :]+\|$/.test(s)) return null;
  if (s.startsWith('|'))
    return `|${
      s
        .split('|')
        .map((c) => c.trim())
        .filter(Boolean)[0] ?? ''
    }`;
  if (/^[-*] /.test(s))
    return `-${s
      .slice(2)
      .split(':')[0]
      .replace(/\d+(?:[.,]\d+)?/g, '#')
      .trim()}`;
  return s.replace(/\d+(?:[.,]\d+)?/g, '#');
};
const MIN_ANTES = /(>=|≥|>|no mínimo|pelo menos|a partir de|mínimo de)\s*$/;
const MAX_ANTES = /(<=|≤|<|até|no máximo|acima de|abaixo de|não subir de|máximo de)\s*$/;
const MIN_DEPOIS = /^(?:\s*%|:1|[^|;.]{0,30}?\bou mais\b)/;
const MAX_DEPOIS = /^[^|;.]{0,30}?\bou menos\b/;
const numeros = (t) => {
  const saida = [];
  const re = /\d+(?:[.,]\d+)?/g;
  let m = re.exec(t);
  while (m) {
    const antes = t.slice(Math.max(0, m.index - 24), m.index).toLowerCase();
    const depois = t.slice(m.index + m[0].length, m.index + m[0].length + 30).toLowerCase();
    const sentido =
      MIN_ANTES.test(antes) || MIN_DEPOIS.test(depois)
        ? 'min'
        : MAX_ANTES.test(antes) || MAX_DEPOIS.test(depois)
          ? 'max'
          : null;
    saida.push({ n: Number(m[0].replace(',', '.')), sentido });
    m = re.exec(t);
  }
  return saida;
};
const regrasRemovidas = removidas.filter((l) => ehConstraints(l.arquivo) && chave(l.texto) !== null);
const regrasNovas = adicionadas.filter((l) => ehConstraints(l.arquivo) && chave(l.texto) !== null);
for (const r of regrasRemovidas) {
  const a = regrasNovas.find((x) => chave(x.texto) === chave(r.texto));
  if (!a) {
    if (!ehExcecao(r.texto)) acusar('meta-removida', naBase(r)); // tirar uma exceção aperta: fica quieto
    continue;
  }
  const antes = numeros(r.texto);
  const depois = numeros(a.texto);
  let veredito = null;
  for (const sentido of ['min', 'max', null]) {
    const eram = antes.filter((x) => x.sentido === sentido);
    const sao = depois.filter((x) => x.sentido === sentido);
    eram.forEach((b, i) => {
      const n = sao[i];
      if (veredito || (n && n.n === b.n)) return;
      if (!n) veredito = 'meta-removida';
      else if (sentido === 'min' ? n.n < b.n : sentido === 'max' ? n.n > b.n : true)
        veredito = sentido ? 'meta-afrouxada' : 'meta-alterada';
    });
  }
  if (veredito) acusar(veredito, `${naBase(r)} -> ${em(a)}`);
}
const prProprio = [...tocados].every(ehConstraints);
for (const l of adicionadas)
  if (ehConstraints(l.arquivo) && ehExcecao(l.texto) && !prProprio) {
    const jaExistia = removidas.some((r) => ehConstraints(r.arquivo) && chave(r.texto) === chave(l.texto));
    if (!jaExistia) acusar('excecao-fora-de-pr-proprio', em(l));
  }

const valem = achados.filter((a) => !(temMotivo && DE_TESTE.has(a.regra)));
const aceitos = achados.filter((a) => temMotivo && DE_TESTE.has(a.regra));
if (aceitos.length > 0) {
  console.log('piso: mudança em teste aceita pelo motivo escrito no commit. Confira na revisão:');
  for (const a of aceitos) console.log(`  [${a.regra}] ${a.onde}`);
  for (const m of motivos) console.log(`  Motivo-do-teste: ${m}`);
}
if (valem.length === 0) {
  console.log(`piso: limpo (comparado com ${base})`);
  process.exit(0);
}
console.error(`piso: ${valem.length} violação(ões) do piso, comparando com ${base}:`);
for (const a of valem) console.error(`  [${a.regra}] ${a.onde}`);
console.error('\nCada uma rebaixa o piso do CONSTRAINTS.md. Corrija o código em vez de afrouxar a regra.');
if (valem.some((a) => DE_TESTE.has(a.regra)))
  console.error(
    'Teste pulado, apagado ou esvaziado de propósito: escreva o motivo num commit, na linha "Motivo-do-teste: ...".',
  );
if (valem.some((a) => a.regra === 'meta-removida'))
  console.error(
    'Uma meta-removida pode ser só o nome da regra que mudou: renomeie num commit e mude o número em outro.',
  );
process.exit(1);
