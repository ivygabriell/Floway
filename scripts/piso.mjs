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
import { existsSync, readFileSync } from 'node:fs';

const base = (() => {
  const i = process.argv.indexOf('--base');
  return i > -1 ? process.argv[i + 1] : 'origin/main';
})();

// Caminhos com acento saem legíveis (quotePath=false), e renomear conta como apagar e criar (--no-renames):
// assim um teste renomeado para um arquivo que não é teste aparece como teste apagado. O --text e os
// prefixos fixos impedem que um .gitattributes com -diff ou uma configuração local do Git escondam linhas.
// `git diff --no-index` sai com 1 quando os lados diferem, o normal para um arquivo novo: a saída vale.
// Qualquer outra falha vira null, e null nunca é lido como limpo.
const git = (args, { diffSaiCom1 = false } = {}) => {
  try {
    return execFileSync('git', ['-c', 'core.quotePath=false', '-c', 'log.showSignature=false', ...args], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
      maxBuffer: 256 * 1024 * 1024,
    });
  } catch (e) {
    return diffSaiCom1 && e.status === 1 && typeof e.stdout === 'string' ? e.stdout : null;
  }
};
const desistir = (msg) => {
  console.error(`piso: ${msg}`);
  process.exit(2);
};
const DIFF = [
  '--unified=0',
  '--no-color',
  '--no-ext-diff',
  '--no-renames',
  '--text',
  '--src-prefix=a/',
  '--dst-prefix=b/',
];

// Roda da raiz do repositório: `git ls-files` só lista a pasta atual.
const raiz = git(['rev-parse', '--show-toplevel'])?.trim();
if (!raiz) desistir('não estou dentro de um repositório Git');
process.chdir(raiz);

const mergeBase = git(['merge-base', base, 'HEAD'])?.trim();
if (!mergeBase) desistir(`sem base comum com ${base}. Traga a main para o clone (fetch-depth: 0 no CI).`);

const rastreados = git(['diff', ...DIFF, mergeBase, '--']);
if (rastreados === null) desistir(`não consegui comparar com ${mergeBase}`);
const listaSoltos = git(['ls-files', '--others', '--exclude-standard']);
if (listaSoltos === null) desistir('não consegui listar os arquivos novos sem commit');
const soltos = listaSoltos
  .split('\n')
  .filter(Boolean)
  .map((f) => {
    const d = git(['diff', '--no-index', ...DIFF, '/dev/null', f], { diffSaiCom1: true });
    if (d === null) desistir(`não consegui ler o arquivo novo ${f}`);
    return d;
  })
  .join('\n');
// Cada commit da branch, lido sozinho: a mensagem e o que ele mudou. Sem separador entre commits, porque
// qualquer byte pode aparecer num binário ou numa mensagem. Num merge, o --remerge-diff mostra só o que a
// resolução mudou além do merge automático: o que veio limpo da main não aparece, e o que foi posto à mão
// no merge é conferido.
const lista = git(['rev-list', `${mergeBase}..HEAD`]);
if (lista === null) desistir('não consegui listar os commits da branch');
const commits = lista
  .split('\n')
  .filter(Boolean)
  .map((sha) => {
    const mensagem = git(['log', '-1', '--format=%B', sha]);
    const patch = git(['diff-tree', '-p', '--root', '--remerge-diff', '--no-commit-id', ...DIFF, sha]);
    if (mensagem === null || patch === null) desistir(`não consegui ler o commit ${sha.slice(0, 7)}`);
    return { sha: sha.slice(0, 7), mensagem, patch };
  });
const mensagens = commits.map((c) => c.mensagem).join('\n');

// Lê um diff unificado. `---` e `+++` só são cabeçalho entre a linha `diff` e o primeiro `@@`.
function lerDiff(texto) {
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
  for (const linha of texto.split('\n')) {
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
    } else if (linha.startsWith('+'))
      adicionadas.push({ arquivo, linha: linhaNova++, texto: linha.slice(1) });
    else if (linha.startsWith('-')) removidas.push({ arquivo, linha: linhaAntiga++, texto: linha.slice(1) });
    else if (linha.startsWith(' ')) {
      linhaAntiga++;
      linhaNova++;
    }
  }
  return { adicionadas, removidas, apagados, tocados };
}
const { adicionadas, removidas, apagados, tocados } = lerDiff(`${rastreados}\n${soltos}`);

const achados = [];
const acusar = (regra, onde, arquivo = null) => achados.push({ regra, onde, arquivo });
const em = (l) => `${l.arquivo}:${l.linha}`;
const naBase = (l) => `${l.arquivo}:${l.linha} (removida)`;
const ehTeste = (f) => /\.(test|spec)\.[cm]?[jt]sx?$/.test(f);
const ehConstraints = (f) => f === 'CONSTRAINTS.md';

// 1. Comentário que cala uma checagem.
const CALA =
  /@ts-[i]gnore|@ts-[e]xpect-error|@ts-[n]ocheck|biome-[i]gnore|[v]8 ignore|[c]8 ignore|[i]stanbul ignore|eslint-[d]isable|gitleaks:[a]llow|[n]osemgrep/;
// 2. Código pela metade: a marca de tarefa pendente, o catch vazio e a função cujo corpo inteiro é lançar
// um erro. Lançar erro dentro de um if é validação, e vale. Nos testes, a função que só lança é a que
// prova o erro, e também vale. Um lançar logo depois do cabeçalho é o primeiro comando da função; o que
// viesse depois dele seria inalcançável, e o Biome recusa (noUnreachable). Também valem o .catch que
// repassa o erro e a função com retorno never, que existe para lançar.
const PENDENTE = /\b(?:T[O]DO|F[I]XME)\b/;
const CATCH_VAZIO = /\bcatch\s*(?:\([^)]*\))?\s*\{\s*\}/;
const ABRE_CATCH = /\bcatch\s*(?:\([^)]*\))?\s*\{\s*$/;
// O cabeçalho de uma função: `)` ou a seta, talvez o tipo de retorno, e a chave que abre. Não é função
// quando o comando é if, else, for, while, switch, catch ou with: aí é um bloco de validação.
const FUNCAO = /(?:\)|=>)\s*(?::[^{]*)?\{/.source;
const SO_LANCA = new RegExp(`${FUNCAO}\\s*throw\\b[^;]*;?\\s*\\}`);
const ABRE_FUNCAO = new RegExp(`${FUNCAO}\\s*$`);
const NAO_E_FUNCAO = /^[\s}]*(?:if|else|for|while|switch|catch|with)\b/;
const BLOCO_QUE_LANCA =
  /\b(?:if|for|while|switch|catch|with)\s*\((?:[^()]|\([^()]*\))*\)\s*\{\s*throw\b[^;]*;?\s*\}/g;
const LANCAR_LEGITIMO = /\.catch\(|:\s*never\s*(?:=>\s*)?\{/;
const LANCA = /^\s*throw\b/;
const FECHA = /^\s*\}/;
// 3. Teste pulado: .skip, .todo, .fixme, .only (pula os outros), skipIf, runIf e as opções skip, todo e only.
const PULA =
  /\b(?:test|it|describe)(?:\.[a-z]+)*\.(?:s[k]ip|t[o]do|f[i]xme|o[n]ly|s[k]ipIf|r[u]nIf)\b|\b(?:xit|xdescribe|xtest)\(/;
const PULA_OPCAO = /\b(?:s[k]ip|t[o]do|o[n]ly)\s*:\s*true\b/;
// Uma asserção é a chamada ou o uso de expect e assert: `expect(`, `expect.`, `assert(` ou `assert.`. O
// nome solto, como num import, não conta.
const ASSERCOES = /\b(?:expect|assert)\s*[(.]/g;
// 4. Telefone e e-mail. O número de teste do SPEC.md (5500000000000) não casa: o DDD 00 não existe.
const TELEFONES = [
  /(?<![\w/])(?:\+?55[\s.-]?)?\(?[1-9]{2}\)?[\s.-]?9?[\s.-]?\d{4}[\s.-]\d{4}(?!\d)/,
  /(?<![\w.])\+?55[\s.-]?\(?[1-9]{2}\)?[\s.-]?9?\d{4}[\s.-]?\d{4}(?!\d)/,
  /(?<![\w.])[1-9]{2}9\d{8}(?!\d)/,
];
const EMAIL = /[A-Za-z0-9._%+-]+@([A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,})\b/g;
// Em binário (imagem, fonte, áudio, vídeo, PDF, compactado), o --text mostra bytes que às vezes parecem
// um telefone ou um e-mail. Ali essas duas buscas não valem: um acerto por acaso num commit travaria a
// branch, porque o histórico também é conferido. SVG é texto e continua conferido.
const BINARIO =
  /\.(?:png|jpe?g|gif|webp|avif|ico|bmp|tiff?|heic|woff2?|ttf|otf|eot|mp3|mp4|m4a|ogg|wav|webm|mov|pdf|zip|gz|br|wasm)$/i;
const temTelefone = (texto) => TELEFONES.some((re) => re.test(texto));
// `logo@2x.png` é nome de imagem, não endereço.
const emails = (texto) => [...texto.matchAll(EMAIL)].filter((m) => !/^\d+(?:\.\d+)?x\./i.test(m[1]));
const temEmail = (texto) => emails(texto).length > 0;
// Nas mensagens dos commits valem só os endereços noreply do GitHub e o da linha Co-Authored-By.
const NOREPLY_GITHUB = /@users\.noreply\.github\.com$/i;
const COAUTOR = /^\s*Co-Authored-By:.*<noreply@anthropic\.com>\s*$/i;
const temEmailNaMensagem = (mensagem) =>
  mensagem
    .split('\n')
    .some((linha) => !COAUTOR.test(linha) && emails(linha).some((m) => !NOREPLY_GITHUB.test(m[0])));

// A linha de antes e a de depois, no arquivo como ele está agora: pega também o corpo de uma função
// antiga trocado por um lançar erro, quando o cabeçalho não mudou.
const conteudo = new Map();
const linhaDoArquivo = (arquivo, n) => {
  if (!conteudo.has(arquivo))
    conteudo.set(arquivo, existsSync(arquivo) ? readFileSync(arquivo, 'utf8').split('\n') : []);
  return conteudo.get(arquivo)[n - 1];
};
// A linha onde começa o comando: quando a linha começa com `)`, a assinatura (ou a condição) ocupa várias
// linhas, e o comando começa na linha de cima com o mesmo recuo.
const recuo = (t) => /^\s*/.exec(t)[0].length;
const inicioDoComando = (arquivo, n) => {
  const t = linhaDoArquivo(arquivo, n) ?? '';
  if (!/^\s*\)/.test(t)) return t;
  for (let i = n - 1; i >= 1; i--) {
    const u = linhaDoArquivo(arquivo, i);
    if (u.trim() !== '' && recuo(u) === recuo(t)) return u;
  }
  return t;
};
// A linha de código antes desta, pulando as em branco e as de comentário.
const COMENTARIO = /^\s*(?:\/\/|\/\*|\*)/;
const codigoAntes = (arquivo, n) => {
  for (let i = n - 1; i >= 1; i--) {
    const t = linhaDoArquivo(arquivo, i);
    if (t.trim() !== '' && !COMENTARIO.test(t)) return { texto: t, linha: i };
  }
  return { texto: '', linha: 0 };
};
const soLancaNumaLinha = (t) => SO_LANCA.test(t.replace(BLOCO_QUE_LANCA, '')) && !LANCAR_LEGITIMO.test(t);
const lancaLogoNoCabecalho = (arquivo, l) => {
  const { texto: antes, linha } = codigoAntes(arquivo, l.linha);
  if (!LANCA.test(l.texto) || !ABRE_FUNCAO.test(antes)) return false;
  const inicio = inicioDoComando(arquivo, linha);
  return !NAO_E_FUNCAO.test(inicio) && !LANCAR_LEGITIMO.test(antes) && !LANCAR_LEGITIMO.test(inicio);
};

for (const l of adicionadas) {
  const { arquivo, texto } = l;
  if (CALA.test(texto)) acusar('checagem-calada', em(l), arquivo);
  if (PENDENTE.test(texto) || CATCH_VAZIO.test(texto)) acusar('codigo-pela-metade', em(l), arquivo);
  const depois = linhaDoArquivo(arquivo, l.linha + 1) ?? '';
  if (!ehTeste(arquivo) && (soLancaNumaLinha(texto) || lancaLogoNoCabecalho(arquivo, l)))
    acusar('codigo-pela-metade', em(l), arquivo);
  if (ABRE_CATCH.test(texto) && FECHA.test(depois)) acusar('codigo-pela-metade', em(l), arquivo);
  if (PULA.test(texto) || (ehTeste(arquivo) && PULA_OPCAO.test(texto)))
    acusar('teste-pulado', em(l), arquivo);
  if (BINARIO.test(arquivo)) continue;
  if (temTelefone(texto)) acusar('telefone', em(l), arquivo);
  if (temEmail(texto)) acusar('email', em(l), arquivo);
}

// Telefone ou e-mail que entrou num commit e saiu no seguinte fica no histórico público: confere cada commit
// da branch e cada mensagem. O que já foi acusado no diff final não se repete.
const jaAcusado = (regra, arquivo) =>
  achados.some((a) => a.regra === regra && a.onde.startsWith(`${arquivo}:`));
for (const { sha, patch } of commits) {
  for (const l of lerDiff(patch).adicionadas) {
    if (BINARIO.test(l.arquivo)) continue;
    if (temTelefone(l.texto) && !jaAcusado('telefone', l.arquivo))
      acusar('telefone', `commit ${sha} ${em(l)}`, l.arquivo);
    if (temEmail(l.texto) && !jaAcusado('email', l.arquivo))
      acusar('email', `commit ${sha} ${em(l)}`, l.arquivo);
  }
}
for (const { sha, mensagem } of commits) {
  if (temTelefone(mensagem)) acusar('telefone', `mensagem do commit ${sha}`);
  if (temEmailNaMensagem(mensagem)) acusar('email', `mensagem do commit ${sha}`);
}

for (const f of apagados) if (ehTeste(f)) acusar('teste-apagado', `${f} (apagado)`, f);
// Asserção removida: por arquivo de teste que ficou, conta as asserções que saíram e as que entraram, fora
// das linhas de comentário. Trocar toBe por toStrictEqual, mexer no import ou comentar uma asserção não
// engana a conta.
const assercoes = (l) => (COMENTARIO.test(l.texto) ? 0 : (l.texto.match(ASSERCOES) ?? []).length);
const contarAssercoes = (linhas) => linhas.reduce((n, l) => n + assercoes(l), 0);
for (const f of new Set(removidas.map((l) => l.arquivo))) {
  if (!ehTeste(f) || apagados.includes(f)) continue;
  const sairam = removidas.filter((l) => l.arquivo === f && assercoes(l) > 0);
  const entraram = adicionadas.filter((l) => l.arquivo === f);
  if (contarAssercoes(sairam) > contarAssercoes(entraram)) acusar('assercao-removida', naBase(sairam[0]), f);
}

// Teste pulado, apagado ou esvaziado vale com o motivo num commit da branch, que nomeia o arquivo:
// "Motivo-do-teste: <arquivo>: <motivo>". O motivo libera só aquele arquivo, e o piso mostra o teste e o
// motivo, para a revisão ver. Telefone, e-mail e meta nunca são liberados por ele.
const motivos = [...mensagens.matchAll(/^Motivo-do-teste:[ \t]*(\S+?):?[ \t]+(\S.*)$/gm)].map((m) => ({
  arquivo: m[1],
  texto: m[2].trim(),
}));
const liberado = (a) => DE_TESTE.has(a.regra) && motivos.some((m) => m.arquivo === a.arquivo);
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
    if (!ehExcecao(r.texto)) acusar('meta-removida', naBase(r), r.arquivo); // tirar uma exceção aperta: fica quieto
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
  if (veredito) acusar(veredito, `${naBase(r)} -> ${em(a)}`, r.arquivo);
}
const prProprio = [...tocados].every(ehConstraints);
for (const l of adicionadas)
  if (ehConstraints(l.arquivo) && ehExcecao(l.texto) && !prProprio) {
    const jaExistia = removidas.some((r) => ehConstraints(r.arquivo) && chave(r.texto) === chave(l.texto));
    if (!jaExistia) acusar('excecao-fora-de-pr-proprio', em(l), l.arquivo);
  }

const valem = achados.filter((a) => !liberado(a));
const aceitos = achados.filter(liberado);
if (aceitos.length > 0) {
  console.log('piso: mudança em teste aceita pelo motivo escrito no commit. Confira na revisão:');
  for (const a of aceitos) {
    console.log(`  [${a.regra}] ${a.onde}`);
    for (const m of motivos.filter((x) => x.arquivo === a.arquivo))
      console.log(`    Motivo-do-teste: ${m.texto}`);
  }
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
    'Teste pulado, apagado ou esvaziado de propósito: escreva num commit a linha "Motivo-do-teste: <arquivo>: <motivo>".',
  );
if (valem.some((a) => a.regra === 'meta-removida'))
  console.error(
    'Uma meta-removida pode ser só o nome da regra que mudou: renomeie num commit e mude o número em outro.',
  );
process.exit(1);
