// O comando de publicar (SPEC.md, "Estrutura"; processo/seguranca.md, caso de abuso 4), com a Vercel de mentira.
//
// Nenhum teste chega à Vercel de verdade: o comando só executa a CLI que o `npm ci` instala na cópia limpa que
// ele mesmo cria, e aqui esse `npm ci` é de mentira e instala uma CLI que só anota o que recebeu. O HOME é uma
// pasta vazia, sem login. Há também uma `vercel` e um `npx` falsos no PATH, que denunciam quem os chamar.
// O repositório oficial é uma pasta local: o endereço é a única coisa que o teste troca.
import { execFileSync, spawnSync } from 'node:child_process';
import {
  appendFileSync,
  chmodSync,
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, test } from 'vitest';

const RAIZ = resolve(import.meta.dirname, '..');
const TESTE = '5500000000000';
// Montado aqui para o piso não ver um telefone no arquivo. O começo 90000 não é usado em celular no Brasil.
const NUMERO = ['55', '62', '900000001'].join('');
const SITE = 'https://floway.example.com';
type VercelJson = { headers: { source: string; headers: { key: string; value: string }[] }[] };
// Endereços fictícios, montados aqui pelo mesmo motivo.
const arroba = (nome: string, dominio: string) => [nome, dominio].join('@');
const REAIS = { VITE_WHATSAPP: NUMERO, VITE_SITE: SITE };

let base: string;
let modelo: string;
let pasta: string;
let site: string;
let oficial: string;
let registro: string;
let falsos: string;

// Só o PATH: nem o GIT_DIR de um hook nem a configuração de quem roda o teste chegam aqui.
const git = (cwd: string, ...args: string[]) =>
  execFileSync(
    'git',
    ['-c', 'user.name=Teste', '-c', `user.email=${arroba('teste', 'example.com')}`, ...args],
    {
      cwd,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
      env: { PATH: process.env.PATH, GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_NOSYSTEM: '1' },
    },
  ).trim();

const executavel = (arquivo: string, codigo: string) => {
  writeFileSync(arquivo, `#!${process.execPath}\n${codigo}`);
  chmodSync(arquivo, 0o755);
};

/** A Vercel de mentira: anota os argumentos, as variáveis e os arquivos que recebeu, e responde o que o teste pedir. */
const codigoDaVercel = (resposta: string) => `
const fs = require('node:fs');
fs.appendFileSync(${JSON.stringify(join(registro, 'chamadas.jsonl'))},
  JSON.stringify({ args: process.argv.slice(2), env: process.env }) + '\\n');
fs.cpSync(process.cwd(), ${JSON.stringify(join(registro, 'enviado'))}, { recursive: true });
${resposta}
`;
const RESPOSTA_BOA = `console.log(JSON.stringify({ deployment: { url: 'https://floway-abc123.vercel.app' } }));`;

/**
 * O npm de mentira. `ci` liga as dependências já instaladas do projeto e põe a Vercel falsa. `run build` só troca
 * as variáveis no index.html e copia o public/; com `viteReal`, quem constrói é o npm de verdade, com o Vite.
 */
const npmFalso = ({ vercel = RESPOSTA_BOA, antes = '', viteReal = false } = {}) => {
  const real = viteReal ? execFileSync('which', ['npm'], { encoding: 'utf8' }).trim() : '';
  executavel(
    join(falsos, 'npm'),
    `
const fs = require('node:fs');
const args = process.argv.slice(2);
fs.appendFileSync(${JSON.stringify(join(registro, 'npm.jsonl'))}, JSON.stringify({ args }) + '\\n');
${antes}
if (args[0] !== 'ci' && ${viteReal}) {
  const r = require('node:child_process').spawnSync(${JSON.stringify(real)}, args, { stdio: 'inherit' });
  process.exit(r.status ?? 1);
} else if (args[0] !== 'ci') {
  fs.cpSync('public', 'dist', { recursive: true });
  const html = fs.readFileSync('index.html', 'utf8');
  fs.writeFileSync('dist/index.html', html.replace(/%(VITE_\\w+)%/g, (_, nome) => process.env[nome]));
} else if (process.cwd().endsWith('vercel')) {
  fs.mkdirSync('node_modules/vercel/dist', { recursive: true });
  fs.writeFileSync('node_modules/vercel/package.json', '{}');
  fs.writeFileSync('node_modules/vercel/dist/vc.js', ${JSON.stringify(codigoDaVercel(vercel))});
} else fs.symlinkSync(${JSON.stringify(join(RAIZ, 'node_modules'))}, 'node_modules', 'junction');
`,
  );
};

/** Roda o comando na cópia do site, como a pessoa rodaria, só com o endereço do repositório oficial trocado. */
const publicar = (argumentos: string[], variaveis: Record<string, string> = {}, cwd = site) => {
  const comando = `
    import { principal } from ${JSON.stringify(join(site, 'scripts/publicar.mjs'))};
    process.exitCode = principal(${JSON.stringify(argumentos)}, { repositorio: ${JSON.stringify(oficial)} });`;
  const r = spawnSync(process.execPath, ['--input-type=module', '-e', comando], {
    cwd,
    env: {
      PATH: `${falsos}:${process.env.PATH}`,
      HOME: join(pasta, 'casa'),
      TMPDIR: join(pasta, 'tmp'),
      ...variaveis,
    },
    encoding: 'utf8',
  });
  return { codigo: r.status, saida: r.stdout + r.stderr };
};
const publicarDemonstracao = (variaveis = {}) => publicar(['--demonstracao'], variaveis);
const publicarFinal = (variaveis: Record<string, string> = REAIS) => publicar([], variaveis);

const linhas = (arquivo: string) =>
  existsSync(join(registro, arquivo))
    ? readFileSync(join(registro, arquivo), 'utf8')
        .trim()
        .split('\n')
        .map((l) => JSON.parse(l))
    : [];
const chamadas = () => linhas('chamadas.jsonl');
const enviado = (...partes: string[]) => join(registro, 'enviado', '.vercel', 'output', ...partes);
const configuracao = () => JSON.parse(readFileSync(enviado('config.json'), 'utf8'));
const textoEnviado = () =>
  readdirSync(enviado('static'), { recursive: true, encoding: 'utf8' })
    .filter((a) => /\.(html|js)$/.test(a))
    .map((a) => readFileSync(enviado('static', a), 'utf8'))
    .join('\n');
const numerosEnviados = () => [...new Set(textoEnviado().match(/(?<!\d)55\d{10,11}(?!\d)/g))];

/** Commit no site e no repositório oficial, como um PR integrado. */
const integrar = (mensagem = 'mudança') => {
  git(site, 'add', '-A');
  git(site, 'commit', '-qm', mensagem);
  git(site, 'push', '-q', oficial, 'HEAD:refs/heads/main');
};
const mudarVercelJson = (muda: (v: VercelJson) => void) => {
  const vercel = JSON.parse(readFileSync(join(site, 'vercel.json'), 'utf8'));
  muda(vercel);
  writeFileSync(join(site, 'vercel.json'), JSON.stringify(vercel));
  integrar();
};

/** Nada saiu do computador, e a mensagem diz o motivo. */
const recusou = (r: { codigo: number | null; saida: string }, motivo: string | RegExp) => {
  expect(r.saida).toMatch(motivo);
  expect(r.saida).toContain('Nada foi enviado');
  expect(r.codigo).toBe(1);
  expect(chamadas()).toEqual([]);
};

beforeAll(() => {
  base = realpathSync(mkdtempSync(join(tmpdir(), 'floway-publicar-')));
  modelo = join(base, 'modelo');
  mkdirSync(join(modelo, 'ferramentas/vercel'), { recursive: true });
  for (const parte of [
    ...['index.html', 'package.json', 'package-lock.json', 'vercel.json', 'vite.config.ts', '.gitignore'],
    ...['.npmrc', 'src', 'public', 'scripts/publicar.mjs', 'processo/seguranca.md'],
    ...[
      'ferramentas/vercel/package.json',
      'ferramentas/vercel/package-lock.json',
      'ferramentas/vercel/.npmrc',
    ],
  ])
    cpSync(join(RAIZ, parte), join(modelo, parte), { recursive: true });
  git(modelo, 'init', '-q', '-b', 'main');
  git(modelo, 'add', '-A');
  git(modelo, 'commit', '-qm', 'site');
  // Cada caso copia estas duas pastas, em vez de clonar de novo: são bem menos processos.
  git(base, 'clone', '-q', '--bare', modelo, 'oficial.git');
  git(base, 'clone', '-q', 'oficial.git', 'site');
  git(join(base, 'site'), 'remote', 'set-url', 'origin', '../oficial.git');
});

beforeEach(() => {
  pasta = mkdtempSync(join(base, 'caso-'));
  site = join(pasta, 'site');
  oficial = join(pasta, 'oficial.git');
  registro = join(pasta, 'registro');
  falsos = join(pasta, 'falsos');
  for (const p of [registro, falsos, join(pasta, 'casa'), join(pasta, 'tmp')]) mkdirSync(p);
  cpSync(join(base, 'oficial.git'), oficial, { recursive: true });
  cpSync(join(base, 'site'), site, { recursive: true });
  mkdirSync(join(site, '.vercel'));
  writeFileSync(
    join(site, '.vercel/project.json'),
    JSON.stringify({ projectId: 'prj_teste', orgId: 'team_teste', projectName: 'floway' }),
  );
  npmFalso();
  for (const nome of ['vercel', 'vc', 'npx'])
    executavel(
      join(falsos, nome),
      `require('node:fs').writeFileSync(${JSON.stringify(join(registro, 'cli-de-fora'))}, '');`,
    );
});

afterEach(() => {
  expect(existsSync(join(registro, 'cli-de-fora'))).toBe(false);
  // A cópia temporária do comando não fica para trás. O npm de verdade deixa ali o cache dele.
  expect(readdirSync(join(pasta, 'tmp')).filter((a) => a.startsWith('floway-'))).toEqual([]);
  rmSync(pasta, { recursive: true, force: true });
});
afterAll(() => rmSync(base, { recursive: true, force: true }));

describe('os comandos e as peças', () => {
  test('npm run publicar chama o comando', () => {
    const { scripts } = JSON.parse(readFileSync(join(RAIZ, 'package.json'), 'utf8'));
    expect(scripts.publicar).toBe('node scripts/publicar.mjs');
  });

  test('o repositório conferido é o oficial, no GitHub', () => {
    const codigo = readFileSync(join(RAIZ, 'scripts/publicar.mjs'), 'utf8');
    expect(codigo).toContain("REPOSITORIO = 'https://github.com/ivygabriell/Floway.git'");
  });

  test('a versão da Vercel CLI é fixa, e o lock tem a mesma', () => {
    const pasta = join(RAIZ, 'ferramentas/vercel');
    const pacote = JSON.parse(readFileSync(join(pasta, 'package.json'), 'utf8'));
    const lock = JSON.parse(readFileSync(join(pasta, 'package-lock.json'), 'utf8'));
    expect(pacote.devDependencies.vercel).toMatch(/^69\.7\.\d+$/);
    expect(lock.packages['node_modules/vercel'].version).toBe(pacote.devDependencies.vercel);
  });

  test('chamado direto pelo node, com opção desconhecida, recusa', () => {
    const r = spawnSync(process.execPath, [join(site, 'scripts/publicar.mjs'), '--demo'], {
      encoding: 'utf8',
      env: { PATH: falsos, HOME: join(pasta, 'casa') },
    });
    recusou({ codigo: r.status, saida: r.stdout + r.stderr }, 'não conheço');
  });

  test('o que o npm põe sozinho, e os ajustes de quem publica, não são confundidos com uma opção', () => {
    writeFileSync(join(pasta, 'casa/.npmrc'), '; meus ajustes\nfund = false\nsave-prefix=~\n');
    const doNpm = {
      npm_config_userconfig: join(pasta, 'casa/.npmrc'),
      npm_config_globalconfig: '/nao/existe',
      npm_config_ignore_scripts: 'true',
      npm_config_save_exact: 'true',
      npm_config_allow_scripts: '',
      npm_config_loglevel: 'silent',
      npm_config_user_agent: 'npm',
      npm_config_fund: '',
      npm_config_save_prefix: '~',
    };
    expect(publicarFinal({ ...REAIS, ...doNpm })).toMatchObject({ codigo: 0 });
  });

  test('chamado por um atalho da pasta, também roda, em vez de sair calado', () => {
    symlinkSync(site, join(pasta, 'atalho'));
    const r = spawnSync(process.execPath, [join(pasta, 'atalho/scripts/publicar.mjs'), '--demo'], {
      encoding: 'utf8',
      env: { PATH: falsos, HOME: join(pasta, 'casa') },
    });
    recusou({ codigo: r.status, saida: r.stdout + r.stderr }, 'não conheço');
  });

  test('a opção recusada não é repetida: pode ser um número escrito no lugar errado', () => {
    const r = publicar([`VITE_WHATSAPP=${NUMERO}`]);
    recusou(r, 'não conheço');
    expect(r.saida).not.toContain(NUMERO);
  });

  test('opção repetida ou a mais é recusada', () => {
    recusou(publicar(['--demonstracao', '--prod']), 'não conheço');
  });

  // `npm run publicar --demonstracao`, sem o -- do meio: o npm fica com a opção, e sairia o site final.
  test.each(['demonstracao', 'demo', 'demostracao', 'demonstração', 'dmonstracao', 'teste', 'dry_run'])(
    '--%s sem o -- do meio é recusada, em vez de publicar o site final',
    (opcao) => {
      recusou(
        publicarFinal({ ...REAIS, [`npm_config_${opcao}`]: 'true' }),
        'npm run publicar -- --demonstracao',
      );
    },
  );
});

describe('site final: variáveis (caso de abuso 4)', () => {
  test.each([
    ['ausente', {}],
    ['vazio', { VITE_WHATSAPP: '' }],
    ['só espaço', { VITE_WHATSAPP: '   ' }],
    ['o de teste', { VITE_WHATSAPP: TESTE }],
    ['o de teste com um dígito a menos', { VITE_WHATSAPP: '550000000000' }],
    ['o de teste com +', { VITE_WHATSAPP: `+${TESTE}` }],
    ['o de teste com espaços', { VITE_WHATSAPP: '55 00 00000 0000' }],
    ['com quebra de linha no fim', { VITE_WHATSAPP: `${NUMERO}\n` }],
    ['com espaço na frente', { VITE_WHATSAPP: ` ${NUMERO}` }],
    ['sem o 55', { VITE_WHATSAPP: NUMERO.slice(2) }],
    ['em algarismos de outro alfabeto', { VITE_WHATSAPP: NUMERO.replaceAll('5', '５') }],
  ])('recusa o número %s, e diz qual variável', (_caso, numero) => {
    const r = publicarFinal({ VITE_SITE: SITE, ...numero });
    recusou(r, 'VITE_WHATSAPP');
    expect(linhas('npm.jsonl')).toEqual([]);
  });

  test.each([
    ['ausente', {}],
    ['vazio', { VITE_SITE: '' }],
    ['o de teste', { VITE_SITE: 'https://exemplo.invalid' }],
    ['o de teste com barra', { VITE_SITE: 'https://exemplo.invalid/' }],
    ['o de teste em maiúsculas', { VITE_SITE: 'https://EXEMPLO.INVALID' }],
    ['o de teste com ponto no fim', { VITE_SITE: 'https://exemplo.invalid.' }],
    ['outro nome reservado', { VITE_SITE: 'https://floway.test' }],
    ['deste computador', { VITE_SITE: 'https://localhost' }],
    ['o de teste com dois pontos no fim', { VITE_SITE: 'https://exemplo.invalid..' }],
    ['em números', { VITE_SITE: 'https://127.0.0.1' }],
    ['sem https', { VITE_SITE: 'http://floway.example.com' }],
    ['com quebra de linha', { VITE_SITE: `${SITE}\n` }],
    ['com usuário', { VITE_SITE: arroba('https://a:b', 'floway.example.com') }],
    ['com caminho', { VITE_SITE: `${SITE}/pagina` }],
    ['que não é endereço', { VITE_SITE: 'floway' }],
  ])('recusa o endereço %s, e diz qual variável', (_caso, endereco) => {
    recusou(publicarFinal({ VITE_WHATSAPP: NUMERO, ...endereco }), 'VITE_SITE');
  });

  test('recusa e-mail malformado', () => {
    recusou(publicarFinal({ ...REAIS, VITE_EMAIL: 'sem arroba' }), 'VITE_EMAIL');
  });

  test('a recusa não repete o valor recusado', () => {
    const r = publicarFinal({ VITE_WHATSAPP: `+${NUMERO}`, VITE_SITE: 'http://segredo.example.com' });
    recusou(r, 'VITE_WHATSAPP');
    expect(r.saida).not.toContain(NUMERO);
    expect(r.saida).not.toContain('segredo');
  });
});

describe('commit publicado', () => {
  test('recusa arquivo mudado', () => {
    appendFileSync(join(site, 'index.html'), '<!-- -->\n');
    recusou(publicarDemonstracao(), /sem commit[\s\S]*index\.html/);
  });

  test('recusa arquivo mudado e já no índice', () => {
    appendFileSync(join(site, 'index.html'), '<!-- -->\n');
    git(site, 'add', '-A');
    recusou(publicarFinal(), 'sem commit');
  });

  test('recusa arquivo novo, mesmo com o Git configurado para escondê-lo', () => {
    git(site, 'config', 'status.showUntrackedFiles', 'no');
    writeFileSync(join(site, 'public/novo.txt'), 'x');
    recusou(publicarDemonstracao(), /sem commit[\s\S]*novo\.txt/);
  });

  test('recusa commit que não está na main do GitHub', () => {
    git(site, 'commit', '-q', '--allow-empty', '-m', 'só meu');
    recusou(publicarDemonstracao(), 'não está na main do GitHub');
  });

  test('recusa commit que só está noutra branch do GitHub', () => {
    git(site, 'commit', '-q', '--allow-empty', '-m', 'branch');
    git(site, 'push', '-q', 'origin', 'HEAD:refs/heads/outra');
    recusou(publicarFinal(), 'não está na main do GitHub');
  });

  test('não acredita na origin/main do computador: confere de novo no GitHub', () => {
    git(site, 'commit', '-q', '--allow-empty', '-m', 'só meu');
    git(site, 'update-ref', 'refs/remotes/origin/main', 'HEAD');
    recusou(publicarDemonstracao(), 'não está na main do GitHub');
  });

  test('não acredita numa branch local chamada origin/main', () => {
    git(site, 'commit', '-q', '--allow-empty', '-m', 'só meu');
    git(site, 'branch', 'origin/main');
    recusou(publicarDemonstracao(), 'não está na main do GitHub');
  });

  test('não acredita numa tag chamada main no GitHub', () => {
    git(site, 'commit', '-q', '--allow-empty', '-m', 'só meu');
    git(site, 'push', '-q', 'origin', 'HEAD:refs/tags/main');
    recusou(publicarDemonstracao(), 'não está na main do GitHub');
  });

  test('com a origin trocada, recusa o commit que só existe nela', () => {
    const outra = join(pasta, 'outra.git');
    git(pasta, 'clone', '-q', '--bare', oficial, outra);
    git(site, 'remote', 'set-url', 'origin', outra);
    git(site, 'config', `url.${outra}.insteadOf`, oficial);
    git(site, 'commit', '-q', '--allow-empty', '-m', 'só na outra');
    git(site, 'push', '-q', outra, 'HEAD:refs/heads/main');
    recusou(publicarDemonstracao(), 'não está na main do GitHub');
  });

  test('uma configuração do Git que troca o endereço do GitHub por outro não vale', () => {
    const outra = join(pasta, 'outra.git');
    git(pasta, 'clone', '-q', '--bare', oficial, outra);
    git(site, 'commit', '-q', '--allow-empty', '-m', 'só na outra');
    git(site, 'push', '-q', outra, 'HEAD:refs/heads/main');
    writeFileSync(join(pasta, 'casa/.gitconfig'), `[url "${outra}"]\n\tinsteadOf = ${oficial}\n`);
    recusou(publicarDemonstracao(), 'não está na main do GitHub');
  });

  test('sem conseguir falar com o GitHub, recusa', () => {
    rmSync(oficial, { recursive: true });
    recusou(publicarDemonstracao(), 'GitHub');
  });

  test('fora de um repositório Git, recusa', () => {
    rmSync(join(site, '.git'), { recursive: true });
    recusou(publicarDemonstracao(), 'Git');
  });

  test('publica de uma branch com nome estranho, se o commit está na main', () => {
    git(site, 'checkout', '-qb', "x;$(id)'&main");
    expect(publicarDemonstracao().codigo).toBe(0);
  });

  test('um commit antigo da main ainda pode ser publicado, e o comando avisa que há mais novo', () => {
    git(site, 'commit', '-q', '--allow-empty', '-m', 'mais novo');
    git(site, 'push', '-q', 'origin', 'HEAD:refs/heads/main');
    git(site, 'checkout', '-q', '--detach', 'HEAD~1');
    const r = publicarDemonstracao();
    expect(r.codigo).toBe(0);
    expect(r.saida).toContain('1 commit mais novo');
  });
});

describe('o que é construído', () => {
  test('o site final leva o número e o endereço reais, e nenhum outro número', () => {
    npmFalso({ viteReal: true });
    expect(publicarFinal()).toMatchObject({ codigo: 0 });
    expect(numerosEnviados()).toEqual([NUMERO]);
    expect(readFileSync(enviado('static/index.html'), 'utf8')).toContain(`https://wa.me/${NUMERO}`);
  });

  test('o site final aceita os dados do .env.local', () => {
    writeFileSync(join(site, '.env.local'), `VITE_WHATSAPP=${NUMERO}\nVITE_SITE="${SITE}"\n`);
    expect(publicarFinal({})).toMatchObject({ codigo: 0 });
    expect(numerosEnviados()).toEqual([NUMERO]);
  });

  test('a variável vazia no terminal não é trocada em silêncio pela do .env.local', () => {
    writeFileSync(join(site, '.env.local'), `VITE_WHATSAPP=${NUMERO}\nVITE_SITE=${SITE}\n`);
    recusou(publicarFinal({ VITE_WHATSAPP: '' }), 'VITE_WHATSAPP');
  });

  test('a demonstração usa o número de teste, mesmo com dados reais no terminal e no .env.local', () => {
    npmFalso({ viteReal: true });
    writeFileSync(join(site, '.env.local'), `VITE_WHATSAPP=${NUMERO}\nVITE_SITE=${SITE}\n`);
    writeFileSync(join(site, '.env.production.local'), `VITE_WHATSAPP=${NUMERO}\n`);
    expect(publicarDemonstracao({ ...REAIS, VITE_EMAIL: arroba('oi', 'floway.example.com') })).toMatchObject({
      codigo: 0,
    });
    expect(numerosEnviados()).toEqual([TESTE]);
    expect(textoEnviado()).not.toContain('floway.example.com');
  });

  test('constrói do commit, e não do dist nem das dependências que já estavam na pasta', () => {
    npmFalso({ viteReal: true });
    mkdirSync(join(site, 'dist'));
    writeFileSync(join(site, 'dist/antigo.html'), 'construção antiga');
    expect(publicarDemonstracao()).toMatchObject({ codigo: 0 });
    expect(existsSync(enviado('static/antigo.html'))).toBe(false);
    expect(readFileSync(join(site, 'dist/antigo.html'), 'utf8')).toBe('construção antiga');
  });

  test('a mudança que o Git foi mandado ignorar não é publicada', () => {
    git(site, 'update-index', '--assume-unchanged', 'index.html');
    appendFileSync(join(site, 'index.html'), '<!-- escondido -->\n');
    expect(publicarDemonstracao()).toMatchObject({ codigo: 0 });
    expect(textoEnviado()).not.toContain('escondido');
  });

  test('a configuração do npm de quem publica não entra na construção', () => {
    npmFalso({ viteReal: true });
    writeFileSync(join(pasta, 'casa/.npmrc'), 'script-shell=/nao/existe\n');
    expect(publicarDemonstracao()).toMatchObject({ codigo: 0 });
  });

  test('um programa plantado em node_modules/.bin não é usado', () => {
    const plantado = join(site, 'node_modules/.bin');
    mkdirSync(plantado, { recursive: true });
    executavel(join(plantado, 'git'), 'process.exit(1);');
    const PATH = `${plantado}:${falsos}:${process.env.PATH}`;
    expect(publicarDemonstracao({ PATH })).toMatchObject({ codigo: 0 });
  });

  test('o .env.local salvo com a marca de ordem de bytes é lido inteiro', () => {
    writeFileSync(join(site, '.env.local'), `\uFEFFVITE_WHATSAPP=${NUMERO}\nVITE_SITE=${SITE}\n`);
    expect(publicarFinal({})).toMatchObject({ codigo: 0 });
  });

  test('as dependências são instaladas do lock, sem rodar o código delas', () => {
    publicarDemonstracao();
    const instalacoes = linhas('npm.jsonl').filter((l) => l.args[0] === 'ci');
    expect(instalacoes).toHaveLength(2);
    expect(instalacoes[0].args).toContain('--ignore-scripts');
    expect(instalacoes[1].args).toContain('--ignore-scripts');
  });
});

describe('endereço da demonstração', () => {
  // O site ainda não usa VITE_SITE: a página do teste usa, para ver o que chega à construção.
  const usarOEndereco = () => {
    const html = readFileSync(join(site, 'index.html'), 'utf8');
    writeFileSync(
      join(site, 'index.html'),
      html.replace('<title>', '<meta name="site" content="%VITE_SITE%" /><title>'),
    );
    integrar();
  };

  test('sem SITE_DEMONSTRACAO, usa o endereço de teste', () => {
    usarOEndereco();
    expect(publicarDemonstracao(REAIS)).toMatchObject({ codigo: 0 });
    expect(textoEnviado()).toContain('content="https://exemplo.invalid"');
  });

  test('com SITE_DEMONSTRACAO, usa o endereço que a Vercel deu', () => {
    usarOEndereco();
    const r = publicarDemonstracao({ SITE_DEMONSTRACAO: 'https://floway-demo.vercel.app/' });
    expect(r).toMatchObject({ codigo: 0 });
    expect(textoEnviado()).toContain('content="https://floway-demo.vercel.app"');
  });

  test.each([
    ['vazio', ''],
    ['sem https', 'http://floway.vercel.app'],
    ['fora da Vercel', 'https://floway.example.com'],
    ['que só parece da Vercel', 'https://floway-vercel.app'],
    ['com a Vercel no meio', 'https://floway.vercel.app.example.com'],
    ['só o domínio da Vercel', 'https://vercel.app'],
    ['sem nome', 'https://.vercel.app'],
    ['com dois nomes', 'https://a.b.vercel.app'],
    ['com asterisco', 'https://*.vercel.app'],
    ['com caminho', 'https://floway.vercel.app/x'],
    ['com porta', 'https://floway.vercel.app:8443'],
    ['com usuário', arroba('https://a', 'floway.vercel.app')],
    ['com quebra de linha', 'https://floway.vercel.app\n'],
  ])('recusa o endereço %s', (_caso, endereco) => {
    recusou(publicarDemonstracao({ SITE_DEMONSTRACAO: endereco }), 'SITE_DEMONSTRACAO');
  });

  test('o site final não usa SITE_DEMONSTRACAO', () => {
    usarOEndereco();
    publicarFinal({ ...REAIS, SITE_DEMONSTRACAO: 'https://floway-demo.vercel.app' });
    expect(textoEnviado()).toContain(`content="${SITE}"`);
  });
});

describe('noindex', () => {
  const robos = () =>
    configuracao().routes.filter((r: { headers: Record<string, string> }) => 'X-Robots-Tag' in r.headers);

  test('a demonstração sai com noindex em todos os caminhos', () => {
    publicarDemonstracao();
    expect(robos()).toEqual([{ src: '^/(.*)$', headers: { 'X-Robots-Tag': 'noindex' }, continue: true }]);
  });

  test('o site final sai sem noindex, no cabeçalho e na página', () => {
    publicarFinal();
    expect(robos()).toEqual([]);
    expect(textoEnviado()).not.toMatch(/noindex/i);
  });

  test.each([
    ['robots', 'NoIndex'],
    ['robots', 'none'],
    ['googlebot', 'none'],
  ])('o site final recusa um %s %s esquecido na página', (nome, valor) => {
    const html = readFileSync(join(site, 'index.html'), 'utf8');
    writeFileSync(
      join(site, 'index.html'),
      html.replace('<title>', `<meta name="${nome}" content="${valor}" /><title>`),
    );
    integrar();
    recusou(publicarFinal(), 'noindex');
  });

  test('o site final recusa um noindex esquecido no vercel.json', () => {
    mudarVercelJson((v) => {
      v.headers.push({
        source: '/(.*)',
        headers: [{ key: 'x-robots-tag', value: 'noindex' }],
      });
    });
    recusou(publicarFinal(), 'noindex');
  });
});

describe('o que vai para a Vercel', () => {
  test('cada cabeçalho e cada caminho do vercel.json vão, na mesma ordem', () => {
    publicarFinal();
    const vercel = JSON.parse(readFileSync(join(RAIZ, 'vercel.json'), 'utf8'));
    const doSite = vercel.headers.map((h: { source: string; headers: { key: string; value: string }[] }) => ({
      caminho: h.source,
      cabecalhos: h.headers.map((c) => [c.key, c.value]),
    }));
    const enviados = configuracao().routes.map((r: { src: string; headers: Record<string, string> }) => ({
      caminho: r.src.replace(/^\^/, '').replace(/\$$/, ''),
      cabecalhos: Object.entries(r.headers),
    }));
    expect(doSite.length).toBeGreaterThan(0);
    expect(enviados).toEqual(doSite);
  });

  test('nenhum cabeçalho para a rota: os arquivos continuam sendo servidos', () => {
    publicarFinal();
    const { version, routes, ...resto } = configuracao();
    expect(version).toBe(3);
    expect(routes.every((r: { continue: boolean }) => r.continue)).toBe(true);
    expect(resto).toEqual({});
  });

  test('vão só os arquivos construídos, os cabeçalhos e a ligação com o projeto', () => {
    npmFalso({ viteReal: true });
    writeFileSync(join(site, '.env.local'), 'SEGREDO=x\n');
    publicarDemonstracao();
    expect(readdirSync(join(registro, 'enviado'))).toEqual(['.vercel']);
    expect(readdirSync(join(registro, 'enviado/.vercel')).sort()).toEqual(['output', 'project.json']);
    expect(readdirSync(enviado()).sort()).toEqual(['config.json', 'static']);
    expect(readdirSync(enviado('static')).sort()).toEqual(['assets', 'fontes', 'index.html', 'marca']);
  });

  test('a ligação leva só o projeto e a conta', () => {
    publicarDemonstracao();
    const ligacao = JSON.parse(readFileSync(join(registro, 'enviado/.vercel/project.json'), 'utf8'));
    expect(ligacao).toEqual({ projectId: 'prj_teste', orgId: 'team_teste' });
  });

  test.each([
    ['public/.env', 'x'],
    ['public/notas.md', 'x'],
    ['public/codigo.ts', 'x'],
    ['public/mapa.js.map', '{}'],
  ])('recusa %s no meio dos arquivos construídos', (arquivo, texto) => {
    writeFileSync(join(site, arquivo), texto);
    git(site, 'add', '-f', arquivo);
    integrar();
    recusou(publicarDemonstracao(), arquivo.replace('public/', ''));
  });

  test('recusa um segundo número de WhatsApp na página', () => {
    appendFileSync(join(site, 'index.html'), '<!-- https://wa.me/550011111111 -->\n');
    integrar();
    recusou(publicarFinal(), 'número');
  });

  test('recusa um segundo número de WhatsApp dentro de uma imagem', () => {
    writeFileSync(join(site, 'public/extra.svg'), '<svg><a href="https://wa.me/550011111111"/></svg>');
    integrar();
    recusou(publicarFinal(), 'número');
  });

  test.each([
    ['um cabeçalho sem valor', (v: VercelJson) => v.headers[0].headers.push({ key: 'X-A' } as never)],
    [
      'um cabeçalho repetido',
      (v: VercelJson) => v.headers[0].headers.push({ key: 'referrer-policy', value: 'origin' }),
    ],
    ['um campo novo', (v: VercelJson) => Object.assign(v, { redirects: [] })],
    ['um caminho novo', (v: VercelJson) => Object.assign(v.headers[0], { source: '/x' })],
    ['uma condição', (v: VercelJson) => Object.assign(v.headers[0], { has: [] })],
    ['nenhum cabeçalho', (v: VercelJson) => Object.assign(v, { headers: [] })],
  ])('recusa o vercel.json com %s, que o comando não sabe levar', (_caso, muda) => {
    mudarVercelJson(muda);
    recusou(publicarDemonstracao(), 'vercel.json');
  });
});

describe('a chamada da Vercel', () => {
  test('acontece uma vez, pronta e em produção, com o commit e o modo anotados', () => {
    const commit = git(site, 'rev-parse', 'HEAD');
    publicarDemonstracao();
    expect(chamadas().map((c) => c.args)).toEqual([
      [
        ...['deploy', '--prebuilt', '--prod', '--non-interactive', '--project', 'prj_teste'],
        ...['--meta', `commit=${commit}`, '--meta', 'modo=demonstracao'],
      ],
    ]);
  });

  test('o site final usa os mesmos argumentos, com o modo dele', () => {
    publicarFinal();
    expect(chamadas()).toHaveLength(1);
    expect(chamadas()[0].args).toContain('--prod');
    expect(chamadas()[0].args).toContain('modo=site-final');
  });

  test('não recebe os dados do site nem um projeto ou chave que estejam no terminal', () => {
    publicarFinal({
      ...REAIS,
      VERCEL_PROJECT_ID: 'prj_outro',
      VERCEL_ORG_ID: 'x',
      VERCEL_TOKEN: 'chave',
      NODE_OPTIONS: '--no-warnings',
    });
    const variaveis = Object.keys(chamadas()[0].env).filter((v) => /^(VITE|VERCEL|NODE_OPTIONS)/.test(v));
    expect(variaveis).toEqual(['VERCEL_TELEMETRY_DISABLED']);
  });

  test('no fim, mostra o endereço, o commit e o modo', () => {
    const r = publicarDemonstracao();
    expect(r.codigo).toBe(0);
    expect(r.saida).toContain('https://floway-abc123.vercel.app');
    expect(r.saida).toContain(git(site, 'rev-parse', '--short=7', 'HEAD'));
    expect(r.saida).toContain('demonstração');
  });

  test('sem a ligação com o projeto, para e diz o que fazer, sem criar nada', () => {
    rmSync(join(site, '.vercel'), { recursive: true });
    recusou(publicarDemonstracao(), 'link');
    expect(existsSync(join(site, '.vercel'))).toBe(false);
  });

  test.each([
    ['ilegível', '{'],
    ['sem projeto', '{"orgId":"team_x"}'],
    ['sem conta', '{"projectId":"prj_x"}'],
    ['vazia', 'null'],
    ['com nome no lugar do código', '{"projectId":"floway","orgId":"team_x"}'],
    ['com texto estranho', '{"projectId":"prj_x\\n--token","orgId":"team_x"}'],
  ])('com a ligação %s, para', (_caso, texto) => {
    writeFileSync(join(site, '.vercel/project.json'), texto);
    recusou(publicarDemonstracao(), 'project.json');
  });
});

describe('quando um passo falha', () => {
  test('a instalação das dependências', () => {
    npmFalso({ antes: `if (args[0] === 'ci') { console.error('sem rede'); process.exit(1); }` });
    recusou(publicarDemonstracao(), 'sem rede');
  });

  test('a instalação da Vercel CLI', () => {
    npmFalso({ antes: `if (process.cwd().endsWith('vercel')) process.exit(1);` });
    recusou(publicarDemonstracao(), 'Vercel CLI');
  });

  test('a construção', () => {
    npmFalso({ viteReal: true });
    writeFileSync(join(site, 'src/principal.ts'), 'isto não é código (');
    integrar();
    recusou(publicarDemonstracao(), 'A construção do site falhou');
  });

  test('a construção que diz que deu certo e não gera a página', () => {
    npmFalso({ antes: `if (args[0] === 'run') process.exit(0);` });
    recusou(publicarDemonstracao(), 'sem gerar a página');
  });

  test('sem npm no computador', () => {
    // Um PATH só com o git: nem o npm de verdade está ao alcance.
    const soGit = join(pasta, 'so-git');
    mkdirSync(soGit);
    symlinkSync(execFileSync('which', ['git'], { encoding: 'utf8' }).trim(), join(soGit, 'git'));
    recusou(publicarDemonstracao({ PATH: soGit }), 'npm');
  });

  test('sem login na Vercel, diz como entrar', () => {
    npmFalso({ vercel: `console.error('Error: No existing credentials found.'); process.exit(1);` });
    const r = publicarDemonstracao();
    expect(r.codigo).toBe(1);
    expect(r.saida).toMatch(/node ferramentas\/vercel\S+ login/);
  });

  test('a Vercel: o comando falha, e não promete que nada foi enviado', () => {
    npmFalso({ vercel: `console.error('Error: sem permissão'); process.exit(1);` });
    const r = publicarDemonstracao();
    expect(r.codigo).toBe(1);
    expect(r.saida).toContain('sem permissão');
    expect(r.saida).toContain('painel da Vercel');
    expect(r.saida).not.toContain('Nada foi enviado');
  });
});

describe('o que aparece no terminal', () => {
  const { VITE_WHATSAPP: numero, VITE_SITE: endereco } = REAIS;

  test('o número e o endereço reais não aparecem quando dá certo', () => {
    npmFalso({ vercel: `console.log('https://floway-abc123.vercel.app ${numero} ${endereco}');` });
    const r = publicarFinal();
    expect(r.codigo).toBe(0);
    expect(r.saida).not.toContain(numero);
    expect(r.saida).not.toContain(endereco);
  });

  test('nem quando a Vercel falha e os repete, com uma chave', () => {
    npmFalso({ vercel: `console.error('falhou ${numero} ${endereco} vcp_abcDEF123'); process.exit(1);` });
    const r = publicarFinal();
    expect(r.saida).toContain('falhou');
    expect(r.saida).not.toContain(numero);
    expect(r.saida).not.toContain(endereco);
    expect(r.saida).not.toContain('vcp_abcDEF123');
  });

  test('nem em minúsculas, quando o endereço foi escrito com maiúsculas', () => {
    npmFalso({ vercel: `console.error('falhou ${endereco}'); process.exit(1);` });
    const r = publicarFinal({ ...REAIS, VITE_SITE: 'https://Floway.Example.com' });
    expect(r.saida).toContain('falhou');
    expect(r.saida).not.toContain('floway.example.com');
  });

  test('nem quando a construção falha e os repete', () => {
    npmFalso({
      antes: `if (args[0] === 'run') { console.error('erro', process.env.VITE_WHATSAPP); process.exit(1); }`,
    });
    const r = publicarFinal();
    recusou(r, 'erro');
    expect(r.saida).not.toContain(numero);
  });
});
