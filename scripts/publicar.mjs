#!/usr/bin/env node
// O único caminho para publicar o site (SPEC.md, "Estrutura"):
//
//   npm run publicar -- --demonstracao     a demonstração, com o número de teste e noindex
//   npm run publicar -- --site-final       o site final, com os dados reais
//
// O modo é sempre escrito: sem o -- do meio, o npm fica com a opção e não a repassa. Cada modo tem o seu projeto na
// Vercel, para uma demonstração não tomar o lugar do site final. O comando só compara as ligações desta pasta: numa
// cópia nova, sem a do site final, ele não percebe a demonstração ligada ao projeto errado.
//
// O que vai para o ar é o commit, e não a pasta de quem publica: o comando baixa a main do GitHub numa pasta
// temporária, instala e constrói ali. Um dist antigo, um .env.local, uma origin trocada ou um arquivo que o Git
// foi mandado ignorar não têm como entrar. A Vercel só é chamada depois de tudo conferido, uma vez.
//
// Fontes, para a Vercel CLI 69.7:
// https://vercel.com/docs/build-output-api                 a pasta .vercel/output pode ser montada sem `vercel build`
// https://vercel.com/docs/build-output-api/configuration   os cabeçalhos no config.json
// https://vercel.com/docs/cli/deploy#prebuilt              --prebuilt envia só essa pasta, e não o código
// https://vercel.com/docs/cli/global-options               --non-interactive, sem perguntas
// https://developers.google.com/search/docs/crawling-indexing/block-indexing   o cabeçalho X-Robots-Tag
import { spawnSync } from 'node:child_process';
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, extname, join, resolve } from 'node:path';
import { setImmediate as respirar } from 'node:timers/promises';
import { parseEnv } from 'node:util';
import { lerWhatsapp, WHATSAPP_DE_TESTE } from '../src/config.ts';

const REPOSITORIO = 'https://github.com/ivygabriell/Floway.git';
const RAIZ = resolve(import.meta.dirname, '..');
const SITE_DE_TESTE = 'https://exemplo.invalid';
// O que roda desta pasta, e não do commit baixado: este arquivo e o que ele importa.
const DESTE_COMANDO = ['scripts/publicar.mjs', 'src/config.ts'];
const CLI = 'ferramentas/vercel/node_modules/vercel/dist/vc.js';
const ENTRAR = `node ${CLI} login`;
const NOMES = { demonstracao: 'a demonstração', 'site-final': 'o site final' };

/** Um motivo para parar, já escrito para quem publica. */
class Parada extends Error {}

// --- Os dados do site ---

/** As variáveis do terminal e, para as que não estão nele, as do .env.local, como o Vite faz. */
function lerVariaveis() {
  const arquivo = join(RAIZ, '.env.local');
  // Sem a marca de ordem de bytes, que alguns editores põem no começo e que esconderia a primeira variável.
  const doArquivo = existsSync(arquivo) ? parseEnv(readFileSync(arquivo, 'utf8').replace(/^\uFEFF/, '')) : {};
  // Os valores dos dois lugares, sem o https:// e a barra do fim: não saem no terminal nem na demonstração.
  const valores = [doArquivo, process.env]
    .flatMap(Object.entries)
    .filter(([nome]) => nome.startsWith('VITE_'))
    .map(([, valor]) =>
      valor
        .trim()
        .replace(/^https?:\/\//i, '')
        .replace(/\/$/, ''),
    )
    .filter((valor) => valor.length > 3)
    .sort((a, b) => b.length - a.length);
  return { variaveis: { ...doArquivo, ...process.env }, valores };
}

/** O endereço sem a barra do fim, ou null se tiver qualquer coisa além de https e de um nome de site. */
function lerEndereco(valor) {
  const endereco = valor.toLowerCase().replace(/\/$/, '');
  return /^https:\/\/([a-z0-9-]+\.)+[a-z][a-z0-9-]*$/.test(endereco) ? endereco : null;
}

function dadosDoSiteFinal(variaveis) {
  const { VITE_WHATSAPP: numero = '', VITE_SITE: site = '', VITE_EMAIL: email = '' } = variaveis;
  const onde = 'Escreva o valor no arquivo .env.local, na pasta do projeto, e rode de novo.';
  if (numero.trim() === '') throw new Parada(`Falta o número do WhatsApp (VITE_WHATSAPP). ${onde}`);
  try {
    lerWhatsapp(numero);
  } catch (e) {
    throw new Parada(`${e.message} ${onde}`);
  }
  // O DDD 00 não existe: é o número de teste, inteiro ou com um dígito a menos.
  if (!/^55[1-9]{2}[1-9]/.test(numero))
    throw new Parada(`O número em VITE_WHATSAPP é o de teste, ou tem um DDD que não existe. ${onde}`);

  if (site.trim() === '') throw new Parada(`Falta o endereço do site (VITE_SITE). ${onde}`);
  const endereco = lerEndereco(site);
  if (!endereco)
    throw new Parada(`O endereço em VITE_SITE precisa ser só https:// e o nome do site. ${onde}`);
  // Nomes reservados para teste e exemplo: https://www.rfc-editor.org/rfc/rfc2606
  if (/(\.(invalid|test|example|localhost)|[/.]example\.(com|net|org)|\.vercel\.app)$/.test(endereco))
    throw new Parada(`O endereço em VITE_SITE é de teste, ou o provisório da Vercel. ${onde}`);

  if (email !== '' && !/^[^\s@"<>]+@[^\s@"<>]+\.[^\s@"<>]+$/.test(email))
    throw new Parada(
      `O e-mail em VITE_EMAIL não parece um e-mail. Corrija, ou apague a linha: ele é opcional. ${onde}`,
    );
  return { VITE_WHATSAPP: numero, VITE_SITE: endereco, ...(email && { VITE_EMAIL: email }) };
}

/** Nunca lê os dados reais. O endereço só existe depois da primeira publicação: até lá, vale o de teste. */
function dadosDaDemonstracao({ SITE_DEMONSTRACAO: site }) {
  const endereco = site === undefined ? SITE_DE_TESTE : lerEndereco(site);
  if (site !== undefined && !/^https:\/\/[a-z0-9-]+\.vercel\.app$/.test(endereco ?? ''))
    throw new Parada(
      'O endereço em SITE_DEMONSTRACAO precisa ser só https:// e um nome terminado em .vercel.app. Corrija, ou apague a variável: ela é opcional.',
    );
  return { VITE_WHATSAPP: WHATSAPP_DE_TESTE, VITE_SITE: endereco };
}

/** O projeto da Vercel ligado a um modo, ou undefined se ainda não houver. */
function lerLigacao(modo) {
  const arquivo = join(RAIZ, '.vercel', modo, '.vercel/project.json');
  if (!existsSync(arquivo)) return undefined;
  let ligacao;
  try {
    ligacao = JSON.parse(readFileSync(arquivo, 'utf8'));
  } catch {
    ligacao = null;
  }
  const { projectId, orgId } = ligacao ?? {};
  if (!/^prj_\w+$/.test(projectId ?? '') || !/^\w+$/.test(orgId ?? ''))
    throw new Parada(`A ligação em .vercel/${modo} está estragada. Apague essa pasta e rode de novo.`);
  return { projectId, orgId };
}

/** O projeto do modo pedido, que a pessoa liga uma vez. O comando não cria projeto nem usa o do outro modo. */
function escolherProjeto(modo) {
  const ligacao = lerLigacao(modo);
  const outro = lerLigacao(modo === 'demonstracao' ? 'site-final' : 'demonstracao');
  if (!ligacao)
    throw new Parada(`Falta ligar ${NOMES[modo]} a um projeto na Vercel. Uma vez só, na pasta do projeto, rode:
  npm ci --prefix ferramentas/vercel
  ${ENTRAR}
  mkdir -p .vercel/${modo}
  node ${CLI} link --cwd .vercel/${modo}
Escolha ou crie um projeto só para ${NOMES[modo]}. Se ela oferecer ligar o GitHub ou baixar variáveis, responda que não.`);
  if (ligacao.projectId === outro?.projectId)
    throw new Parada(
      `A demonstração e o site final estão ligados ao mesmo projeto na Vercel, e um tomaria o lugar do outro. Apague a pasta .vercel/${modo}, rode de novo e siga os passos com outro projeto.`,
    );
  return ligacao;
}

// --- Os programas que o comando chama ---

// Só o que eles precisam (a CLI guarda o login em HOME ou XDG_DATA_HOME). Ficam de fora os dados reais, as chaves e
// tudo o que muda o destino ou o comportamento, como VERCEL_PROJECT_ID, GIT_DIR e NODE_OPTIONS.
const AMBIENTE = Object.fromEntries(
  ['PATH', 'HOME', 'XDG_DATA_HOME', 'USER', 'LOGNAME', 'TMPDIR', 'LANG', 'LC_ALL']
    .filter((nome) => process.env[nome] !== undefined)
    .map((nome) => [nome, process.env[nome]]),
);
// O `npm run` põe a node_modules/.bin da pasta na frente: um pacote poderia pôr ali um git ou um npm falso.
AMBIENTE.PATH = AMBIENTE.PATH?.split(delimiter)
  .filter((pasta) => !pasta.includes('node_modules'))
  .join(delimiter);

/** Roda sem shell e guarda a saída, para nada ir ao terminal sem passar por `esconder`. */
function rodar(programa, argumentos, cwd, env = {}) {
  const r = spawnSync(programa, argumentos, {
    cwd,
    env: { ...AMBIENTE, ...env },
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
    maxBuffer: 64 * 1024 * 1024,
    timeout: 10 * 60 * 1000,
  });
  const erro = r.error ? `Não consegui rodar o ${programa}: ${r.error.message}` : `${r.stdout}\n${r.stderr}`;
  return { ok: r.status === 0, stdout: r.stdout ?? '', erro: erro.trim() };
}

// Sem a configuração do computador, que pode trocar um endereço por outro (url.<base>.insteadOf), e sem pedir senha.
const git = (cwd, ...argumentos) =>
  rodar('git', ['-c', 'core.fsmonitor=false', ...argumentos], cwd, {
    GIT_CONFIG_GLOBAL: '/dev/null',
    GIT_CONFIG_NOSYSTEM: '1',
    GIT_TERMINAL_PROMPT: '0',
  });

// Sem o .npmrc de quem publica, que pode trocar o shell da construção ou pôr código nela. O npm recusa o mesmo
// arquivo nos dois lugares, e aceita um que não existe.
const npm = (cwd, argumentos, env = {}) =>
  rodar('npm', argumentos, cwd, {
    ...env,
    NPM_CONFIG_USERCONFIG: join(cwd, '.npmrc-sem-usuario'),
    NPM_CONFIG_GLOBALCONFIG: join(cwd, '.npmrc-sem-global'),
  });

/** Instala o que está no lock, sem rodar o código dos pacotes. */
function instalar(pasta, oQue) {
  const r = npm(pasta, ['ci', '--ignore-scripts', '--no-audit', '--no-fund']);
  if (!r.ok) throw new Parada(`Não consegui instalar ${oQue}. Confira a internet e rode de novo.\n${r.erro}`);
}

// --- Os passos ---

/** O commit em que a pasta está, se não houver nada solto. */
function commitDaPasta() {
  const commit = git(RAIZ, 'rev-parse', '--verify', 'HEAD^{commit}');
  const soltos = git(RAIZ, 'status', '--porcelain', '--untracked-files=all', '--ignore-submodules=none');
  if (!commit.ok || !soltos.ok)
    throw new Parada(`Não consegui ler o Git nesta pasta.\n${commit.ok ? soltos.erro : commit.erro}`);
  const lista = soltos.stdout.split('\n').filter(Boolean);
  if (lista.length > 0)
    throw new Parada(
      `Há mudança sem commit. Integre por um PR, ou desfaça, e rode de novo:\n${lista.slice(0, 10).join('\n')}${lista.length > 10 ? `\ne mais ${lista.length - 10}` : ''}`,
    );
  return commit.stdout.trim();
}

/** Baixa a main direto do GitHub, sem usar a origin da pasta, e deixa `destino` no commit, se ele estiver nela. */
function baixarDoGitHub(repositorio, commit, destino) {
  mkdirSync(destino);
  const inicio = git(destino, 'init', '-q', '--template=');
  if (!inicio.ok) throw new Parada(`O Git não conseguiu criar a cópia temporária.\n${inicio.erro}`);
  const busca = git(destino, 'fetch', '-q', '--no-tags', repositorio, 'refs/heads/main');
  if (!busca.ok)
    throw new Parada(
      `Não consegui conferir a main no GitHub. Confira a internet e rode de novo.\n${busca.erro}`,
    );
  if (!git(destino, 'merge-base', '--is-ancestor', commit, 'FETCH_HEAD').ok)
    throw new Parada(
      'Este commit não está na main do GitHub. Integre o PR, rode "git switch main" e "git pull", e tente de novo.',
    );
  const copia = git(destino, 'checkout', '-q', '--detach', commit);
  if (!copia.ok) throw new Parada(`O Git não conseguiu copiar o commit.\n${copia.erro}`);
  // O `git status` não vê a mudança num arquivo que o Git foi mandado ignorar, e é daqui que o comando roda.
  const mudado = DESTE_COMANDO.find(
    (arquivo) => !readFileSync(join(RAIZ, arquivo)).equals(readFileSync(join(destino, arquivo))),
  );
  if (mudado)
    throw new Parada(
      `O arquivo ${mudado} desta pasta é diferente do que está no commit. Rode "git update-index --no-assume-unchanged ${mudado}" e "git restore ${mudado}", e tente de novo.`,
    );
  return Number(git(destino, 'rev-list', '--count', `${commit}..FETCH_HEAD`).stdout);
}

function construir(site, dados) {
  rmSync(join(site, 'dist'), { recursive: true, force: true });
  const r = npm(site, ['run', 'build'], dados);
  if (!r.ok) throw new Parada(`A construção do site falhou. Avise a Lead, com esta mensagem:\n${r.erro}`);
  if (!existsSync(join(site, 'dist/index.html')))
    throw new Parada('A construção terminou sem gerar a página. Avise a Lead.');
}

/** Os cabeçalhos do vercel.json, no formato do config.json. O que não souber levar, recusa: nada some calado. */
function rotas(vercel) {
  const soTem = (objeto, ...campos) => Object.keys(objeto).every((c) => campos.includes(c));
  const blocos = vercel.headers ?? [];
  const conhecido =
    soTem(vercel, '$schema', 'git', 'headers') &&
    blocos.length > 0 &&
    blocos.every((b) => soTem(b, 'source', 'headers') && b.source === '/(.*)' && b.headers.length > 0) &&
    blocos.every((b) => b.headers.every((c) => soTem(c, 'key', 'value') && c.key && c.value)) &&
    blocos.every((b) => new Set(b.headers.map((c) => c.key.toLowerCase())).size === b.headers.length);
  if (!conhecido)
    throw new Parada(
      'O vercel.json tem algo que este comando não sabe levar para a Vercel. Avise a Lead: o comando precisa mudar.',
    );
  return blocos.map((b) => ({
    src: '^/(.*)$',
    headers: Object.fromEntries(b.headers.map((c) => [c.key, c.value])),
    continue: true,
  }));
}

/** Monta a pasta que vai para a Vercel, fora de qualquer repositório: dentro de um, a CLI manda junto o nome e o e-mail do autor do commit. */
function montarPacote(site, pacote, ligacao, demonstracao) {
  const saida = join(pacote, '.vercel/output');
  mkdirSync(saida, { recursive: true });
  cpSync(join(site, 'dist'), join(saida, 'static'), { recursive: true });
  const routes = rotas(JSON.parse(readFileSync(join(site, 'vercel.json'), 'utf8')));
  if (demonstracao) routes.push({ src: '^/(.*)$', headers: { 'X-Robots-Tag': 'noindex' }, continue: true });
  writeFileSync(join(saida, 'config.json'), JSON.stringify({ version: 3, routes }, null, 2));
  writeFileSync(join(pacote, '.vercel/project.json'), JSON.stringify(ligacao));
}

const DO_SITE = ['.html', '.css', '.js', '.svg', '.png', '.jpg', '.webp', '.ico', '.woff2', '.txt', '.xml'];

const EMAIL = /[\w.+-]+@(?!\dx\.)[\w-]+\.[\w.-]*[a-z]/i; // logo@2x.png não é e-mail
const CNPJ =
  /(?<![\d.])\d{2}\.?\d{3}\.?\d{3}(?:\s*\/\s*)?\d{4}(?:\s*[-–—]\s*)?\d{2}(?!\d)|[\dA-Z]{2}\.[\dA-Z]{3}\.[\dA-Z]{3}\s*\/\s*[\dA-Z]{4}\s*[-–—]\s*\d{2}(?!\d)/;
// Num link; com o DDD; sem o DDD; 0800 e 0300. O 9 do celular pode vir separado. Um ponto só, como em 12.12345678, é número decimal.
const TELEFONE =
  /(?<=wa\.me\/|tel:)\+?\d+|(?<![\d.])(?:(?:\+?55[\s-]*)?\(?\d{2}\)?(?:[\s–-]*(?:9[\s–-]+)?\d{4,5}[\s.–-]?\d{4}|\.(?:9\.)?\d{4,5}[.–-]\d{4})|(?:9[\s–-]+\d{4}|[3-59]\d{3,4})[–-]\d{4}|0[38]00[\s.-]?\d{3}[\s.-]?\d{4})(?!\d)/g;

/** O dado de contato que a demonstração não pode ter: só o número e o endereço de teste passam. */
function dadoReal(texto, dados, valores) {
  const digitos = (t) => t.replace(/\D/g, '');
  const deTeste = (t) => digitos(t).length >= 8 && dados.VITE_WHATSAPP.endsWith(digitos(t));
  const aparece = (valor) => {
    const numero = digitos(valor).replace(/^55(?=\d{10,11}$)/, '');
    return (
      texto.toLowerCase().includes(valor.toLowerCase()) ||
      (numero.length >= 8 && digitos(texto).includes(numero))
    );
  };
  if (EMAIL.test(texto)) return 'um e-mail';
  if (CNPJ.test(texto)) return 'um CNPJ';
  if (texto.match(TELEFONE)?.some((telefone) => !deTeste(telefone)))
    return 'um telefone que não é o de teste';
  const reais = valores.filter((v) => !deTeste(v) && !dados.VITE_SITE.includes(v.toLowerCase()));
  if (reais.some(aparece)) return 'um dado real deste computador';
  return undefined;
}

/** A última conferência, sobre os arquivos que serão enviados. */
function conferirPacote(pacote, dados, demonstracao, valores) {
  const estatica = join(pacote, '.vercel/output/static');
  const arquivos = readdirSync(pacote, { recursive: true, withFileTypes: true })
    .filter((a) => !a.isDirectory())
    .map((a) => ({ caminho: join(a.parentPath, a.name), nome: a.name, comum: a.isFile() }));
  const esperados = [join(pacote, '.vercel/project.json'), join(pacote, '.vercel/output/config.json')];
  const estranho = arquivos.find(
    ({ caminho, nome, comum }) =>
      !comum ||
      (!esperados.includes(caminho) &&
        !(caminho.startsWith(`${estatica}/`) && !nome.startsWith('.') && DO_SITE.includes(extname(nome)))),
  );
  if (estranho)
    throw new Parada(`Há um arquivo que não é do site entre os construídos: ${estranho.nome}. Avise a Lead.`);

  const texto = arquivos
    .filter(({ nome }) => /\.(html|css|js|svg|json|txt|xml)$/.test(nome))
    .map(({ caminho }) => readFileSync(caminho, 'utf8'))
    .join('\n');
  const numeros = new Set(texto.match(/(?<!\d)55\d{10,11}(?!\d)/g));
  if (numeros.size !== 1 || !numeros.has(dados.VITE_WHATSAPP))
    throw new Parada(
      'A página construída não tem o número de WhatsApp certo, ou tem mais de um. Avise a Lead.',
    );
  if (texto.includes('%VITE_'))
    throw new Parada('A página construída tem uma variável sem valor, como %VITE_EMAIL%. Avise a Lead.');

  if (demonstracao) {
    const real = dadoReal(texto, dados, valores);
    if (real) throw new Parada(`A demonstração tem ${real}, e só pode ter dados de teste. Avise a Lead.`);
    return;
  }
  // `none` vale o mesmo que noindex: https://developers.google.com/search/docs/crawling-indexing/robots-meta-tag
  if (/noindex|x-robots-tag|<meta(?=[^>]*bot)[^>]*\bnone\b/i.test(texto))
    throw new Parada('O site final tem um noindex, que o esconderia do Google. Avise a Lead.');
  if (/^[^\S\n]*disallow[^\S\n]*:[^\S\n]*(\/\**|\*)[^\S\n]*(#.*)?$/im.test(texto))
    throw new Parada('O robots.txt do site final fecha o site inteiro para o Google. Avise a Lead.');
  if (texto.includes(SITE_DE_TESTE)) throw new Parada('O site final tem o endereço de teste. Avise a Lead.');
}

// --- O comando ---

/** Publica, ou para com o motivo escrito. Devolve o código de saída. Só os testes trocam o repositório. */
export async function principal(argumentos, { repositorio = REPOSITORIO } = {}) {
  let valores = [];
  const esconder = (texto) =>
    valores
      .reduce((t, valor) => t.replaceAll(new RegExp(RegExp.escape(valor), 'gi'), '[oculto]'), texto)
      .replace(/\bvc[a-z]_\w+/g, '[oculto]');
  const dizer = (texto) => console.log(esconder(texto));
  // Com um ouvinte, o sinal não mata o Node antes da limpeza. Ele só é ouvido entre um passo e outro, quando o
  // programa da vez termina; no Ctrl-C, o terminal também interrompe esse programa.
  let interrompido = false;
  for (const sinal of ['SIGINT', 'SIGTERM', 'SIGHUP'])
    process.on(sinal, () => {
      interrompido = true;
    });
  const passo = async (texto) => {
    await respirar();
    if (interrompido) throw new Parada();
    dizer(texto);
  };
  let temporaria;
  let chamouAVercel = false;
  try {
    const modo = Object.keys(NOMES).find((nome) => argumentos.length === 1 && argumentos[0] === `--${nome}`);
    if (!modo)
      throw new Parada(`Diga o que publicar, com o -- no meio:
  npm run publicar -- --demonstracao
  npm run publicar -- --site-final`);
    const demonstracao = modo === 'demonstracao';

    const lidas = lerVariaveis();
    valores = lidas.valores;
    const dados = demonstracao ? dadosDaDemonstracao(lidas.variaveis) : dadosDoSiteFinal(lidas.variaveis);
    const ligacao = escolherProjeto(modo);
    const commit = commitDaPasta();

    temporaria = mkdtempSync(join(tmpdir(), 'floway-publicar-'));
    const site = join(temporaria, 'site');
    const pacote = join(temporaria, 'pacote');
    dizer(`Publicar ${NOMES[modo]}, commit ${commit.slice(0, 7)}.`);
    await passo('1 de 5: conferindo o commit na main do GitHub.');
    const maisNovos = baixarDoGitHub(repositorio, commit, site);
    if (maisNovos > 0)
      dizer(
        `Atenção: a main tem ${maisNovos} ${maisNovos === 1 ? 'commit mais novo' : 'commits mais novos'} que este.`,
      );
    await passo('2 de 5: instalando as dependências.');
    instalar(site, 'as dependências do site');
    await passo('3 de 5: construindo o site do zero.');
    construir(site, dados);
    await passo('4 de 5: preparando e conferindo o que será enviado.');
    instalar(join(site, 'ferramentas/vercel'), 'a Vercel CLI');
    montarPacote(site, pacote, ligacao, demonstracao);
    conferirPacote(pacote, dados, demonstracao, valores);

    await passo('5 de 5: enviando para a Vercel. Não feche nem interrompa até terminar.');
    chamouAVercel = true;
    // Com --project e o código do projeto, a CLI para se ele não existir. Só com a ligação, ela criaria outro.
    const envio = rodar(
      process.execPath,
      [
        ...[join(site, CLI), 'deploy', '--prebuilt', '--prod', '--non-interactive'],
        ...['--project', ligacao.projectId, '--meta', `commit=${commit}`, '--meta', `modo=${modo}`],
      ],
      pacote,
      { VERCEL_TELEMETRY_DISABLED: '1' },
    );
    if (!envio.ok)
      throw new Parada(
        `A Vercel recusou, ou parou no meio. Se faltou entrar na conta, rode: ${ENTRAR}\nNão siga outra sugestão dela para publicar. O que ela disse:\n${envio.erro}`,
      );
    const endereco =
      envio.stdout.match(/https:\/\/[\w.-]+\.vercel\.app\b/)?.[0] ?? 'veja no painel da Vercel';
    dizer(`Publicado: ${NOMES[modo]}, commit ${commit.slice(0, 7)}.\nEndereço desta publicação: ${endereco}`);
    dizer('Agora abra o endereço principal do site e confira a página, o WhatsApp e os cabeçalhos.');
    dizer('Para voltar à versão anterior: https://vercel.com/docs/instant-rollback');
    return 0;
  } catch (e) {
    await respirar();
    let motivo = e instanceof Parada ? e.message : `Erro inesperado: ${e.message}. Avise a Lead.`;
    if (interrompido) motivo = 'O comando foi interrompido.';
    const estado = chamouAVercel
      ? 'Não sei se a publicação entrou. Confira no painel da Vercel antes de tentar de novo.'
      : 'Nada foi enviado para a Vercel.';
    console.error(esconder(`\nParei. ${motivo}\n\n${estado}`));
    return 1;
  } finally {
    if (temporaria) rmSync(temporaria, { recursive: true, force: true });
  }
}

if (process.argv[1] && realpathSync(process.argv[1]) === import.meta.filename)
  process.exitCode = await principal(process.argv.slice(2));
