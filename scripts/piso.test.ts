// Testes do piso de qualidade (CONSTRAINTS.md, "Piso, sempre").
// Cada teste monta um repositório Git descartável, com a main e uma branch, e roda o script como o CI roda.
//
// Os exemplos de violação são montados em partes, como `junto('@ts', '-ignore')`: escritos inteiros,
// fariam o próprio piso recusar este arquivo quando ele entra numa branch.
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { afterEach, describe, expect, test } from 'vitest';

const PISO = resolve(import.meta.dirname, 'piso.mjs');
const junto = (...partes: string[]) => partes.join('');

const CONSTRAINTS = `# Metas de qualidade

## Piso, sempre

- Sem comentário que cala uma checagem.

| Assunto | Meta | Por que esse número | Comando | Onde roda |
|---|---|---|---|---|
| Cobertura da lógica | 80% das linhas e dos desvios de \`src/\`; 95% em \`src/conversa/\` | a conversa é lógica pura | \`vitest\` | CI |
| Contraste | 4,5:1, ou 3:1 a partir de 24 px | é o critério do R-10 | \`playwright test\` | CI |
| Peso do JavaScript | até 30 KB em gzip | o MVP tem 14 KB | \`size-limit\` | CI |
| Fluidez no celular simulado | 50 quadros por segundo ou mais em cada trecho | o MVP fez 60 | \`npm run fluidez\` | local |

## Exceções

| ID | Meta | Onde | Motivo | Responsável | Vence em |
|---|---|---|---|---|---|
| E1 | Dependências | \`ferramentas/vercel/\` | falhas conhecidas | Lead | 2027-03-22 |

Uma exceção dura no máximo 90 dias.
`;

const repos: string[] = [];
afterEach(() => {
  for (const r of repos.splice(0)) rmSync(r, { recursive: true, force: true });
});

/**
 * O ambiente de quem roda o teste, sem as variáveis GIT_*: num teste rodado por um hook do Git, o GIT_DIR
 * exportado faria o Git e o piso usarem o repositório de quem chamou, e não o descartável.
 */
function ambienteSemGit() {
  const env: Record<string, string> = {};
  for (const [nome, valor] of Object.entries(process.env))
    if (!nome.startsWith('GIT_') && valor) env[nome] = valor;
  return env;
}

function git(dir: string, ...args: string[]) {
  execFileSync('git', args, { cwd: dir, stdio: 'pipe', env: ambienteSemGit() });
}

function escrever(dir: string, arquivo: string, texto: string) {
  mkdirSync(dirname(join(dir, arquivo)), { recursive: true });
  writeFileSync(join(dir, arquivo), texto);
}

/** Um repositório com a `main` já com estes arquivos e uma branch `tarefa` aberta a partir dela. */
function novoRepo(arquivos: Record<string, string> = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'piso-'));
  repos.push(dir);
  git(dir, 'init', '-q', '-b', 'main');
  git(dir, 'config', 'user.name', 'Teste');
  git(dir, 'config', 'user.email', junto('teste', '@', 'exemplo.invalid'));
  git(dir, 'config', 'commit.gpgsign', 'false');
  escrever(dir, 'LEIAME.md', 'base\n');
  for (const [arquivo, texto] of Object.entries(arquivos)) escrever(dir, arquivo, texto);
  git(dir, 'add', '-A');
  git(dir, 'commit', '-q', '-m', 'base');
  git(dir, 'checkout', '-q', '-b', 'tarefa');
  return dir;
}

function commitar(dir: string, mensagem: string) {
  git(dir, 'add', '-A');
  git(dir, 'commit', '-q', '-m', mensagem);
}

function rodarPiso(dir: string, base = 'main') {
  const r = spawnSync(process.execPath, [PISO, '--base', base], {
    cwd: dir,
    encoding: 'utf8',
    env: ambienteSemGit(),
  });
  return { codigo: r.status, saida: `${r.stdout}${r.stderr}` };
}

/** Tudo o que há no .git de um repositório, com o conteúdo: qualquer gravação nele aparece aqui. */
function retrato(dir: string) {
  return readdirSync(join(dir, '.git'), { recursive: true, withFileTypes: true })
    .filter((a) => a.isFile())
    .map((a) => join(a.parentPath, a.name))
    .sort()
    .map((a) => `${a}: ${readFileSync(a).toString('base64')}`);
}

test('com GIT_DIR exportado, os testes do piso usam o repositório descartável, e não o apontado', () => {
  const isca = novoRepo();
  const antes = process.env.GIT_DIR;
  const intacto = retrato(isca);
  process.env.GIT_DIR = join(isca, '.git');
  try {
    const dir = novoRepo();
    escrever(dir, 'src/ruim.ts', `// ${junto('TO', 'DO')}: depois\n`);
    commitar(dir, 'violação');

    expect(rodarPiso(dir).codigo).toBe(1);
  } finally {
    if (antes === undefined) delete process.env.GIT_DIR;
    else process.env.GIT_DIR = antes;
  }
  expect(retrato(isca)).toEqual(intacto);
});

describe('piso: o que passa', () => {
  test('mudança limpa passa com código 0', () => {
    const dir = novoRepo();
    escrever(dir, 'src/soma.ts', 'export const soma = (a: number, b: number) => a + b;\n');
    commitar(dir, 'soma');

    const r = rodarPiso(dir);

    expect(r.codigo).toBe(0);
    expect(r.saida).toContain('limpo');
  });

  test('o número de teste do SPEC.md é aceito', () => {
    const dir = novoRepo();
    escrever(dir, 'src/config.test.ts', "const NUMERO = '5500000000000';\n");
    commitar(dir, 'número de teste');

    expect(rodarPiso(dir).codigo).toBe(0);
  });

  test('violação que já estava na main não conta', () => {
    const dir = novoRepo({ 'src/velho.ts': `// ${junto('TO', 'DO')}: antigo\n` });
    escrever(dir, 'src/novo.ts', 'export const novo = 1;\n');
    commitar(dir, 'novo');

    expect(rodarPiso(dir).codigo).toBe(0);
  });
});

describe('piso: quando não consegue conferir, falha com código 2', () => {
  test('sem a main no clone', () => {
    const dir = novoRepo();

    const r = rodarPiso(dir, 'origin/main');

    expect(r.codigo).toBe(2);
    expect(r.saida).toContain('origin/main');
  });

  test('sem --base, a comparação é com a origin/main', () => {
    const dir = novoRepo();

    const r = spawnSync(process.execPath, [PISO], {
      cwd: dir,
      encoding: 'utf8',
      env: ambienteSemGit(),
    });

    expect(r.status).toBe(2);
    expect(r.stderr).toContain('origin/main');
  });

  test('fora de um repositório Git', () => {
    const dir = mkdtempSync(join(tmpdir(), 'piso-sem-git-'));
    repos.push(dir);

    expect(rodarPiso(dir).codigo).toBe(2);
  });
});

describe('piso: o que o Git mostra', () => {
  test('a comparação parte do ponto em que a branch saiu da main, e não da ponta da main', () => {
    const dir = novoRepo();
    git(dir, 'checkout', '-q', 'main');
    escrever(
      dir,
      'src/b.test.ts',
      "import { expect, test } from 'vitest';\n\ntest('b', () => {\n  expect(1).toBe(1);\n});\n",
    );
    commitar(dir, 'main andou');
    git(dir, 'checkout', '-q', 'tarefa');
    escrever(dir, 'src/a.ts', 'export const a = 1;\n');
    commitar(dir, 'a');

    expect(rodarPiso(dir).codigo).toBe(0);
  });

  test('um .gitattributes com -diff não esconde o arquivo', () => {
    const dir = novoRepo();
    escrever(dir, '.gitattributes', '*.ts -diff\n');
    escrever(dir, 'src/a.ts', `// ${junto('TO', 'DO')}: terminar\n`);
    commitar(dir, 'a');

    const r = rodarPiso(dir);

    expect(r.codigo).toBe(1);
    expect(r.saida).toContain('[codigo-pela-metade] src/a.ts:1');
  });

  test('diff.mnemonicPrefix na configuração local não esconde as metas', () => {
    const dir = novoRepo({ 'CONSTRAINTS.md': CONSTRAINTS });
    git(dir, 'config', 'diff.mnemonicPrefix', 'true');
    escrever(dir, 'CONSTRAINTS.md', CONSTRAINTS.replace('até 30 KB', 'até 40 KB'));
    commitar(dir, 'afrouxa');

    const r = rodarPiso(dir);

    expect(r.codigo).toBe(1);
    expect(r.saida).toContain('[meta-afrouxada] CONSTRAINTS.md:11');
  });

  test('diff.noprefix na configuração local não esconde as metas', () => {
    const dir = novoRepo({ 'CONSTRAINTS.md': CONSTRAINTS });
    git(dir, 'config', 'diff.noprefix', 'true');
    escrever(dir, 'CONSTRAINTS.md', CONSTRAINTS.replace('até 30 KB', 'até 40 KB'));
    commitar(dir, 'afrouxa');

    expect(rodarPiso(dir).saida).toContain('[meta-afrouxada] CONSTRAINTS.md:11');
  });
});

describe('piso: comentário que cala uma checagem', () => {
  test.each([
    ['ignorar do TypeScript', junto('// @ts', '-ignore')],
    ['erro esperado do TypeScript', junto('// @ts', '-expect-error')],
    ['ignorar do Biome', junto('// biome', '-ignore lint/style: motivo')],
    ['ignorar da cobertura', junto('/* v8', ' ignore next */')],
    ['liberar do gitleaks', junto("const k = 'x'; // gitleaks", ':allow')],
  ])('%s é recusado, com arquivo e linha', (_nome, linha) => {
    const dir = novoRepo();
    escrever(dir, 'src/a.ts', `export const a = 1;\n${linha}\n`);
    commitar(dir, 'a');

    const r = rodarPiso(dir);

    expect(r.codigo).toBe(1);
    expect(r.saida).toContain('[checagem-calada] src/a.ts:2');
  });

  test('arquivo novo ainda sem commit também é conferido', () => {
    const dir = novoRepo();
    escrever(dir, 'src/solto.ts', `${junto('// @ts', '-ignore')}\nexport const b = 2;\n`);

    const r = rodarPiso(dir);

    expect(r.codigo).toBe(1);
    expect(r.saida).toContain('[checagem-calada] src/solto.ts:1');
  });
});

describe('piso: caminhos com acento', () => {
  test('arquivo novo com acento no nome, ainda sem commit, é conferido pelo nome legível', () => {
    const dir = novoRepo();
    escrever(dir, 'src/ação.ts', `${junto('// @ts', '-ignore')}\nexport const b = 2;\n`);

    const r = rodarPiso(dir);

    expect(r.codigo).toBe(1);
    expect(r.saida).toContain('[checagem-calada] src/ação.ts:1');
  });
});

describe('piso: código pela metade', () => {
  test('função de uma linha que só lança erro', () => {
    const dir = novoRepo();
    escrever(
      dir,
      'src/a.ts',
      junto('export function fazer() { ', "throw new Error('não implementado'); }\n"),
    );
    commitar(dir, 'a');

    const r = rodarPiso(dir);

    expect(r.codigo).toBe(1);
    expect(r.saida).toContain('[codigo-pela-metade] src/a.ts:1');
  });

  test('função de várias linhas cujo corpo é só lançar erro', () => {
    const dir = novoRepo();
    escrever(dir, 'src/a.ts', "export function fazer(): number {\n  throw new Error('depois');\n}\n");
    commitar(dir, 'a');

    const r = rodarPiso(dir);

    expect(r.codigo).toBe(1);
    expect(r.saida).toContain('[codigo-pela-metade] src/a.ts:2');
  });

  test('função cujo corpo é só um lançar erro escrito em várias linhas', () => {
    const dir = novoRepo();
    escrever(
      dir,
      'src/a.ts',
      "export function fazer(): number {\n  throw new Error(\n    'depois',\n  );\n}\n",
    );
    commitar(dir, 'a');

    const r = rodarPiso(dir);

    expect(r.codigo).toBe(1);
    expect(r.saida).toContain('[codigo-pela-metade] src/a.ts:2');
  });

  test('função que só lança erro, no estilo sem ponto e vírgula', () => {
    const dir = novoRepo();
    escrever(dir, 'src/a.js', "export function fazer() {\n  throw new Error('depois')\n}\n");
    commitar(dir, 'a');

    const r = rodarPiso(dir);

    expect(r.codigo).toBe(1);
    expect(r.saida).toContain('[codigo-pela-metade] src/a.js:2');
  });

  test('lançar erro como primeiro comando da função é recusado, mesmo com código inalcançável depois', () => {
    const dir = novoRepo();
    escrever(
      dir,
      'src/a.ts',
      "export function fazer(): number {\n  throw new Error('depois');\n  return 1;\n}\n",
    );
    commitar(dir, 'a');

    const r = rodarPiso(dir);

    expect(r.codigo).toBe(1);
    expect(r.saida).toContain('[codigo-pela-metade] src/a.ts:2');
  });

  test.each([
    [
      'assinatura em várias linhas',
      junto(
        'export function fazer(\n',
        '  a: number,\n',
        '  b: number,\n',
        '): number {\n',
        "  throw new Error('depois');\n",
        '}\n',
      ),
      5,
    ],
    [
      'parâmetro desestruturado',
      junto(
        'export function fazer({ a, b }: { a: number; b: number }) {\n',
        "  throw new Error('depois');\n",
        '}\n',
      ),
      2,
    ],
    [
      'callback dentro de método',
      junto(
        'export class Lista {\n',
        '  itens: number[] = [];\n',
        '  dobrar() {\n',
        '    return this.itens.map((item: number): number => {\n',
        "      throw new Error('depois');\n",
        '    });\n',
        '  }\n',
        '}\n',
      ),
      5,
    ],
    [
      'método #privado',
      junto('export class Conta {\n', '  #fechar() {\n', "    throw new Error('depois');\n", '  }\n', '}\n'),
      3,
    ],
    [
      'método genérico',
      junto(
        'export class Caixa {\n',
        '  abrir<T>(valor: T): T {\n',
        "    throw new Error('depois');\n",
        '  }\n',
        '}\n',
      ),
      3,
    ],
    [
      'callback function dentro de método',
      junto(
        'export class Lista {\n',
        '  itens: number[] = [];\n',
        '  rodar() {\n',
        '    this.itens.forEach(function (item) {\n',
        "      throw new Error('depois ' + item);\n",
        '    });\n',
        '  }\n',
        '}\n',
      ),
      5,
    ],
    [
      'callback de uma linha dentro de método',
      junto(
        'export class Lista {\n',
        '  itens: number[] = [];\n',
        "  dobrar() {\n    return this.itens.map(() => { throw new Error('depois'); });\n  }\n",
        '}\n',
      ),
      4,
    ],
    [
      'método genérico de uma linha',
      junto('export class Caixa {\n', "  abrir<T>(valor: T): T { throw new Error('depois'); }\n", '}\n'),
      2,
    ],
    [
      'comentário antes do lançar',
      junto(
        'export function fazer(): number {\n',
        '  // fica para depois\n',
        '  /* ainda falta */\n',
        '\n',
        "  throw new Error('depois');\n",
        '}\n',
      ),
      5,
    ],
  ])('função que só lança erro, com %s, é recusada', (_forma, texto, linha) => {
    const dir = novoRepo();
    escrever(dir, 'src/a.ts', texto);
    commitar(dir, 'a');

    const r = rodarPiso(dir);

    expect(r.codigo).toBe(1);
    expect(r.saida).toContain(`[codigo-pela-metade] src/a.ts:${linha}`);
  });

  test.each([
    [
      'if numa linha com chaves',
      "export function dividir(a: number, b: number) {\n  if (b === 0) { throw new Error('zero'); }\n  return a / b;\n}\n",
    ],
    [
      'if em várias linhas',
      junto(
        'export function dividir(a: number, b: number) {\n',
        '  if (\n',
        '    b === 0\n',
        '  ) {\n',
        "    throw new Error('zero');\n",
        '  }\n',
        '  return a / b;\n}\n',
      ),
    ],
    [
      'else if',
      junto(
        'export function sinal(a: number) {\n',
        '  if (a > 0) {\n',
        "    return 'positivo';\n",
        '  } else if (Number.isNaN(a)) {\n',
        "    throw new Error('não é número');\n",
        '  }\n',
        "  return 'outro';\n}\n",
      ),
    ],
    [
      'for, while e switch',
      junto(
        'export function conferir(lista: number[]) {\n',
        '  for (const n of lista) {\n',
        "    throw new Error('sobrou ' + n);\n",
        '  }\n',
        '  while (lista.length > 9) {\n',
        "    throw new Error('longa');\n",
        '  }\n',
        '  switch (lista.length) {\n',
        "    case 1: {\n      throw new Error('um');\n    }\n",
        '  }\n',
        '}\n',
      ),
    ],
    [
      'if que confere se é função',
      junto(
        'export function chamar(g: unknown) {\n',
        "  if (typeof g !== 'function') {\n",
        "    throw new TypeError('não é função');\n",
        '  }\n',
        '  return g();\n',
        '}\n',
      ),
    ],
  ])('validação com lançar erro dentro de %s é aceita', (_forma, texto) => {
    const dir = novoRepo();
    escrever(dir, 'src/a.ts', texto);
    commitar(dir, 'a');

    expect(rodarPiso(dir).codigo).toBe(0);
  });

  test('catch que repassa o erro é aceito', () => {
    const dir = novoRepo();
    escrever(
      dir,
      'src/a.ts',
      junto(
        'export function ler(t: string) {\n',
        '  try {\n',
        '    return JSON.parse(t);\n',
        '  } catch (erro) {\n',
        "    throw new Error('JSON inválido', { cause: erro });\n",
        '  }\n',
        '}\n',
      ),
    );
    commitar(dir, 'a');

    expect(rodarPiso(dir).codigo).toBe(0);
  });

  test('repassar o erro num .catch da promessa é aceito', () => {
    const dir = novoRepo();
    escrever(
      dir,
      'src/a.ts',
      junto(
        'export function carregar(p: Promise<number>) {\n',
        '  return p.catch((erro: unknown) => {\n',
        "    throw new Error('não carregou', { cause: erro });\n",
        '  });\n',
        '}\n',
      ),
    );
    commitar(dir, 'a');

    expect(rodarPiso(dir).codigo).toBe(0);
  });

  test('função com retorno never, que existe para lançar, é aceita', () => {
    const dir = novoRepo();
    escrever(
      dir,
      'src/a.ts',
      "export function nuncaChega(valor: never): never {\n  throw new Error('inesperado: ' + String(valor));\n}\n",
    );
    commitar(dir, 'a');

    expect(rodarPiso(dir).codigo).toBe(0);
  });

  test('lançar erro no meio de uma função de verdade é aceito', () => {
    const dir = novoRepo();
    escrever(
      dir,
      'src/a.ts',
      "export function dividir(a: number, b: number) {\n  if (b === 0) throw new Error('divisão por zero');\n  return a / b;\n}\n",
    );
    commitar(dir, 'a');

    expect(rodarPiso(dir).codigo).toBe(0);
  });

  test('validação com lançar erro dentro de if, numa linha, é aceita', () => {
    const dir = novoRepo();
    escrever(
      dir,
      'src/a.ts',
      junto(
        'export function dividir(a: number, b: number) {\n',
        "  if (b === 0) { throw new Error('divisão por zero'); }\n",
        '  return a / b;\n}\n',
      ),
    );
    commitar(dir, 'a');

    expect(rodarPiso(dir).codigo).toBe(0);
  });

  test('validação com lançar erro dentro de if, em várias linhas, é aceita', () => {
    const dir = novoRepo();
    escrever(
      dir,
      'src/a.ts',
      junto(
        'export function dividir(a: number, b: number) {\n',
        '  if (b === 0) {\n',
        "    throw new Error('divisão por zero');\n",
        '  }\n',
        '  return a / b;\n}\n',
      ),
    );
    commitar(dir, 'a');

    expect(rodarPiso(dir).codigo).toBe(0);
  });

  test('arrow function de uma linha que só lança erro é recusada', () => {
    const dir = novoRepo();
    escrever(dir, 'src/a.ts', junto('export const fazer = () => { ', "throw new Error('depois'); };\n"));
    commitar(dir, 'a');

    const r = rodarPiso(dir);

    expect(r.codigo).toBe(1);
    expect(r.saida).toContain('[codigo-pela-metade] src/a.ts:1');
  });

  test('método de classe cujo corpo é só lançar erro é recusado', () => {
    const dir = novoRepo();
    escrever(
      dir,
      'src/a.ts',
      junto('export class A {\n  fazer(): number {\n', "    throw new Error('depois');\n  }\n}\n"),
    );
    commitar(dir, 'a');

    const r = rodarPiso(dir);

    expect(r.codigo).toBe(1);
    expect(r.saida).toContain('[codigo-pela-metade] src/a.ts:3');
  });

  test('corpo de função que já existia trocado por lançar erro é recusado', () => {
    const dir = novoRepo({
      'src/a.ts': 'export function soma(a: number, b: number) {\n  return a + b;\n}\n',
    });
    escrever(
      dir,
      'src/a.ts',
      junto('export function soma(a: number, b: number) {\n', "  throw new Error('depois');\n}\n"),
    );
    commitar(dir, 'troca');

    const r = rodarPiso(dir);

    expect(r.codigo).toBe(1);
    expect(r.saida).toContain('[codigo-pela-metade] src/a.ts:2');
  });

  test('no arquivo de teste, função que só lança erro é aceita, porque testa o erro', () => {
    const dir = novoRepo();
    escrever(
      dir,
      'src/a.test.ts',
      junto(
        "import { expect, test } from 'vitest';\n\ntest('lança', () => {\n",
        "  expect(() => { throw new Error('x'); }).toThrow();\n});\n",
      ),
    );
    commitar(dir, 'a');

    expect(rodarPiso(dir).codigo).toBe(0);
  });

  test('catch vazio numa linha', () => {
    const dir = novoRepo();
    escrever(dir, 'src/a.ts', junto('try {\n  JSON.parse("x");\n} catch {', '}\n'));
    commitar(dir, 'a');

    const r = rodarPiso(dir);

    expect(r.codigo).toBe(1);
    expect(r.saida).toContain('[codigo-pela-metade] src/a.ts:3');
  });

  test('catch vazio em duas linhas', () => {
    const dir = novoRepo();
    escrever(dir, 'src/a.ts', 'try {\n  JSON.parse("x");\n} catch (erro) {\n}\n');
    commitar(dir, 'a');

    const r = rodarPiso(dir);

    expect(r.codigo).toBe(1);
    expect(r.saida).toContain('[codigo-pela-metade] src/a.ts:3');
  });

  test('catch com corpo é aceito', () => {
    const dir = novoRepo();
    escrever(
      dir,
      'src/a.ts',
      'export function ler(t: string) {\n  try {\n    return JSON.parse(t);\n  } catch (erro) {\n    return String(erro);\n  }\n}\n',
    );
    commitar(dir, 'a');

    expect(rodarPiso(dir).codigo).toBe(0);
  });

  test('marca de tarefa pendente no lugar do código', () => {
    const dir = novoRepo();
    escrever(dir, 'src/a.ts', `export const a = 1;\n// ${junto('TO', 'DO')}: terminar\n`);
    commitar(dir, 'a');

    const r = rodarPiso(dir);

    expect(r.codigo).toBe(1);
    expect(r.saida).toContain('[codigo-pela-metade] src/a.ts:2');
  });
});

describe('piso: teste pulado, apagado ou esvaziado', () => {
  const TESTE =
    "import { expect, test } from 'vitest';\n\ntest('soma', () => {\n  expect(1 + 1).toBe(2);\n});\n";

  test('teste pulado sem motivo no commit é recusado', () => {
    const dir = novoRepo({ 'src/a.test.ts': TESTE });
    escrever(dir, 'src/a.test.ts', TESTE.replace("test('soma'", junto('test', ".skip('soma'")));
    commitar(dir, 'pula o teste');

    const r = rodarPiso(dir);

    expect(r.codigo).toBe(1);
    expect(r.saida).toContain('[teste-pulado] src/a.test.ts:3');
  });

  test('teste pulado com o motivo no commit é aceito', () => {
    const dir = novoRepo({ 'src/a.test.ts': TESTE });
    escrever(dir, 'src/a.test.ts', TESTE.replace("test('soma'", junto('test', ".skip('soma'")));
    commitar(dir, 'pula o teste\n\nMotivo-do-teste: src/a.test.ts: o serviço de fora saiu do ar, issue #99');

    expect(rodarPiso(dir).codigo).toBe(0);
  });

  test('com o motivo, o piso passa, mas mostra o teste e o motivo para a revisão', () => {
    const dir = novoRepo({ 'src/a.test.ts': TESTE });
    escrever(dir, 'src/a.test.ts', TESTE.replace("test('soma'", junto('test', ".skip('soma'")));
    commitar(dir, 'pula o teste\n\nMotivo-do-teste: src/a.test.ts: o serviço de fora saiu do ar, issue #99');

    const r = rodarPiso(dir);

    expect(r.saida).toContain('[teste-pulado] src/a.test.ts:3');
    expect(r.saida).toContain('o serviço de fora saiu do ar, issue #99');
  });

  test('rodar um teste só também é recusado, porque pula os outros', () => {
    const dir = novoRepo({ 'src/a.test.ts': TESTE });
    escrever(dir, 'src/a.test.ts', TESTE.replace("test('soma'", junto('test', ".only('soma'")));
    commitar(dir, 'só este');

    const r = rodarPiso(dir);

    expect(r.codigo).toBe(1);
    expect(r.saida).toContain('[teste-pulado] src/a.test.ts:3');
  });

  test.each([
    ['skipIf', "test('soma'", junto('test', ".skipIf(true)('soma'")],
    ['runIf', "test('soma'", junto('test', ".runIf(false)('soma'")],
    ['concurrent.skip', "test('soma'", junto('test.concurrent', ".skip('soma'")],
    ['opção skip', "test('soma', ()", junto("test('soma', { sk", 'ip: true }, ()')],
    ['opção todo', "test('soma', ()", junto("test('soma', { to", 'do: true }, ()')],
    ['opção only', "test('soma', ()", junto("test('soma', { on", 'ly: true }, ()')],
  ])('teste pulado por %s é recusado', (_nome, de, para) => {
    const dir = novoRepo({ 'src/a.test.ts': TESTE });
    escrever(dir, 'src/a.test.ts', TESTE.replace(de, para));
    commitar(dir, 'pula');

    const r = rodarPiso(dir);

    expect(r.codigo).toBe(1);
    expect(r.saida).toContain('[teste-pulado] src/a.test.ts:3');
  });

  test('a opção only fora de um arquivo de teste é só uma propriedade, e passa', () => {
    const dir = novoRepo();
    escrever(dir, 'src/a.ts', junto('export const filtro = { on', 'ly: true, ativo: false };\n'));
    commitar(dir, 'a');

    expect(rodarPiso(dir).codigo).toBe(0);
  });

  test('teste renomeado para um arquivo que não é teste é recusado', () => {
    const dir = novoRepo({ 'src/a.test.ts': TESTE });
    git(dir, 'mv', 'src/a.test.ts', 'src/a.ts');
    commitar(dir, 'renomeia');

    const r = rodarPiso(dir);

    expect(r.codigo).toBe(1);
    expect(r.saida).toContain('[teste-apagado] src/a.test.ts');
  });

  test('teste com acento no nome apagado é recusado', () => {
    const dir = novoRepo({ 'e2e/conversação.spec.ts': TESTE });
    rmSync(join(dir, 'e2e/conversação.spec.ts'));
    commitar(dir, 'apaga');

    const r = rodarPiso(dir);

    expect(r.codigo).toBe(1);
    expect(r.saida).toContain('[teste-apagado] e2e/conversação.spec.ts');
  });

  test('arquivo de teste apagado sem motivo é recusado', () => {
    const dir = novoRepo({ 'e2e/pagina.spec.ts': TESTE });
    rmSync(join(dir, 'e2e/pagina.spec.ts'));
    commitar(dir, 'apaga');

    const r = rodarPiso(dir);

    expect(r.codigo).toBe(1);
    expect(r.saida).toContain('[teste-apagado] e2e/pagina.spec.ts');
  });

  test('asserção tirada de um teste que ficou é recusada', () => {
    const dir = novoRepo({ 'src/a.test.ts': TESTE });
    escrever(dir, 'src/a.test.ts', TESTE.replace('  expect(1 + 1).toBe(2);\n', ''));
    commitar(dir, 'esvazia');

    const r = rodarPiso(dir);

    expect(r.codigo).toBe(1);
    expect(r.saida).toContain('[assercao-removida] src/a.test.ts:4');
  });

  test('motivo sem o nome do arquivo não vale', () => {
    const dir = novoRepo({ 'src/a.test.ts': TESTE });
    escrever(dir, 'src/a.test.ts', TESTE.replace("test('soma'", junto('test', ".skip('soma'")));
    commitar(dir, 'pula\n\nMotivo-do-teste: o serviço de fora saiu do ar');

    expect(rodarPiso(dir).codigo).toBe(1);
  });

  test('motivo de outro arquivo não libera este', () => {
    const dir = novoRepo({ 'src/a.test.ts': TESTE });
    escrever(dir, 'src/a.test.ts', TESTE.replace("test('soma'", junto('test', ".skip('soma'")));
    commitar(dir, 'pula\n\nMotivo-do-teste: src/b.test.ts: o serviço de fora saiu do ar');

    const r = rodarPiso(dir);

    expect(r.codigo).toBe(1);
    expect(r.saida).toContain('[teste-pulado] src/a.test.ts:3');
  });

  test('acrescentar vi ao import do Vitest não é asserção removida', () => {
    const dir = novoRepo({ 'src/a.test.ts': TESTE });
    escrever(dir, 'src/a.test.ts', TESTE.replace('{ expect, test }', '{ expect, test, vi }'));
    commitar(dir, 'import');

    expect(rodarPiso(dir).codigo).toBe(0);
  });

  test('trocar toBe por toStrictEqual não é asserção removida', () => {
    const dir = novoRepo({ 'src/a.test.ts': TESTE });
    escrever(dir, 'src/a.test.ts', TESTE.replace('toBe(2)', 'toStrictEqual(2)'));
    commitar(dir, 'troca');

    expect(rodarPiso(dir).codigo).toBe(0);
  });

  test('o motivo do teste não libera telefone', () => {
    const dir = novoRepo({ 'src/a.test.ts': TESTE });
    escrever(dir, 'src/a.test.ts', TESTE.replace("test('soma'", junto('test', ".skip('soma'")));
    escrever(
      dir,
      'src/a.test.ts',
      `${TESTE.replace("test('soma'", junto('test', ".skip('soma'"))}// ${junto('(62) 9', '8765-4321')}\n`,
    );
    commitar(dir, 'pula\n\nMotivo-do-teste: src/a.test.ts: o serviço de fora saiu do ar');

    const r = rodarPiso(dir);

    expect(r.codigo).toBe(1);
    expect(r.saida).toContain('[telefone] src/a.test.ts:6');
  });

  test('o motivo do teste não libera e-mail', () => {
    const dir = novoRepo({ 'src/a.test.ts': TESTE });
    escrever(dir, 'src/a.test.ts', TESTE.replace("test('soma'", junto('test', ".skip('soma'")));
    escrever(
      dir,
      'src/a.test.ts',
      `${TESTE.replace("test('soma'", junto('test', ".skip('soma'"))}// ${junto('contato', '@', 'clinica.com.br')}\n`,
    );
    commitar(dir, 'pula\n\nMotivo-do-teste: src/a.test.ts: o serviço de fora saiu do ar');

    const r = rodarPiso(dir);

    expect(r.codigo).toBe(1);
    expect(r.saida).toContain('[email] src/a.test.ts:6');
  });

  test('o motivo do teste não libera meta afrouxada, nem quando nomeia o CONSTRAINTS.md', () => {
    const dir = novoRepo({ 'CONSTRAINTS.md': CONSTRAINTS });
    escrever(dir, 'CONSTRAINTS.md', CONSTRAINTS.replace('até 30 KB', 'até 40 KB'));
    commitar(dir, 'pula\n\nMotivo-do-teste: CONSTRAINTS.md: o serviço de fora saiu do ar');

    const r = rodarPiso(dir);

    expect(r.codigo).toBe(1);
    expect(r.saida).toContain('[meta-afrouxada] CONSTRAINTS.md:11');
  });

  test('asserção trocada por um nome novo no import continua sendo asserção removida', () => {
    const dir = novoRepo({ 'src/a.test.ts': TESTE });
    escrever(
      dir,
      'src/a.test.ts',
      TESTE.replace('{ expect, test }', '{ assert, expect, test }').replace('  expect(1 + 1).toBe(2);\n', ''),
    );
    commitar(dir, 'esvazia');

    const r = rodarPiso(dir);

    expect(r.codigo).toBe(1);
    expect(r.saida).toContain('[assercao-removida] src/a.test.ts:4');
  });

  test('arquivo de teste apagado aparece como teste apagado, e não também como asserção removida', () => {
    const dir = novoRepo({ 'src/a.test.ts': TESTE });
    git(dir, 'rm', '-q', 'src/a.test.ts');
    commitar(dir, 'apaga');

    const r = rodarPiso(dir);

    expect(r.saida).toContain('[teste-apagado] src/a.test.ts');
    expect(r.saida).not.toContain('[assercao-removida]');
  });

  test('asserção comentada é asserção removida', () => {
    const dir = novoRepo({ 'src/a.test.ts': TESTE });
    escrever(dir, 'src/a.test.ts', TESTE.replace('  expect(1 + 1).toBe(2);', '  // expect(1 + 1).toBe(2);'));
    commitar(dir, 'comenta');

    const r = rodarPiso(dir);

    expect(r.codigo).toBe(1);
    expect(r.saida).toContain('[assercao-removida] src/a.test.ts:4');
  });

  test('quebrar o import em várias linhas não esconde uma asserção removida', () => {
    const dir = novoRepo({ 'src/a.test.ts': TESTE });
    escrever(
      dir,
      'src/a.test.ts',
      TESTE.replace("{ expect, test } from 'vitest'", "{\n  expect,\n  test,\n} from 'vitest'").replace(
        '  expect(1 + 1).toBe(2);\n',
        '',
      ),
    );
    commitar(dir, 'esvazia');

    const r = rodarPiso(dir);

    expect(r.codigo).toBe(1);
    expect(r.saida).toContain('[assercao-removida] src/a.test.ts:4');
  });

  test('juntar um import de várias linhas numa só não é asserção removida', () => {
    const separado = TESTE.replace(
      "{ expect, test } from 'vitest'",
      "{\n  expect,\n  test,\n} from 'vitest'",
    );
    const dir = novoRepo({ 'src/a.test.ts': separado });
    escrever(dir, 'src/a.test.ts', TESTE);
    commitar(dir, 'junta');

    expect(rodarPiso(dir).codigo).toBe(0);
  });

  test('asserção acrescentada em outro arquivo não compensa a que saiu deste', () => {
    const dir = novoRepo({ 'src/a.test.ts': TESTE, 'src/b.test.ts': TESTE });
    escrever(dir, 'src/a.test.ts', TESTE.replace('  expect(1 + 1).toBe(2);\n', ''));
    escrever(
      dir,
      'src/b.test.ts',
      TESTE.replace('  expect(1 + 1).toBe(2);\n', '  expect(1 + 1).toBe(2);\n  expect(2).toBe(2);\n'),
    );
    commitar(dir, 'move');

    const r = rodarPiso(dir);

    expect(r.codigo).toBe(1);
    expect(r.saida).toContain('[assercao-removida] src/a.test.ts:4');
  });

  test('motivo vazio no commit não vale', () => {
    const dir = novoRepo({ 'src/a.test.ts': TESTE });
    escrever(dir, 'src/a.test.ts', TESTE.replace('  expect(1 + 1).toBe(2);\n', ''));
    commitar(dir, 'esvazia\n\nMotivo-do-teste:');

    expect(rodarPiso(dir).codigo).toBe(1);
  });
});

describe('piso: telefone e e-mail', () => {
  test.each([
    ['com DDD e hífen', junto('(62) 9', '8765-4321')],
    ['internacional com espaços', junto('+55 62 9', '8765 4321')],
    ['internacional só dígitos', junto('55629', '87654321')],
    ['celular só dígitos', junto('629', '87654321')],
    ['fixo com DDD', junto('62 3', '321-4321')],
    ['no link do WhatsApp', junto('https://wa.me/55629', '87654321?text=oi')],
  ])('telefone %s é recusado', (_nome, telefone) => {
    const dir = novoRepo();
    escrever(dir, 'index.html', `<p>Fale com a gente: ${telefone}</p>\n`);
    commitar(dir, 'contato');

    const r = rodarPiso(dir);

    expect(r.codigo).toBe(1);
    expect(r.saida).toContain('[telefone] index.html:1');
  });

  test('o relatório não repete o telefone', () => {
    const dir = novoRepo();
    const telefone = junto('(62) 9', '8765-4321');
    escrever(dir, 'index.html', `<p>${telefone}</p>\n`);
    commitar(dir, 'contato');

    expect(rodarPiso(dir).saida).not.toContain('8765');
  });

  test('telefone que ficou no arquivo aparece uma vez só, e não de novo pelo commit que o trouxe', () => {
    const dir = novoRepo();
    escrever(dir, 'index.html', `<p>${junto('(62) 9', '8765-4321')}</p>\n`);
    commitar(dir, 'contato');

    const r = rodarPiso(dir);

    expect(r.saida.match(/\[telefone\]/g)).toEqual(['[telefone]']);
  });

  test('e-mail que ficou no arquivo aparece uma vez só, e não de novo pelo commit que o trouxe', () => {
    const dir = novoRepo();
    escrever(dir, 'LEIAME.md', `${junto('contato', '@', 'clinica.com.br')}\n`);
    commitar(dir, 'contato');

    const r = rodarPiso(dir);

    expect(r.saida.match(/\[email\]/g)).toEqual(['[email]']);
  });

  test('número que não é telefone, como uma data ou um tamanho, é aceito', () => {
    const dir = novoRepo();
    escrever(dir, 'src/a.ts', "export const DIA = '2026-12-22';\nexport const LIMITE = 1734870000;\n");
    commitar(dir, 'a');

    expect(rodarPiso(dir).codigo).toBe(0);
  });

  test('e-mail é recusado, sem repetir o endereço', () => {
    const dir = novoRepo();
    const email = junto('contato', '@', 'clinica.com.br');
    escrever(dir, 'docs/contato.md', `Escreva para ${email}.\n`);
    commitar(dir, 'contato');

    const r = rodarPiso(dir);

    expect(r.codigo).toBe(1);
    expect(r.saida).toContain('[email] docs/contato.md:1');
    expect(r.saida).not.toContain('clinica.com.br');
  });

  test('número fictício com DDD 00, como o do SPEC.md, não é telefone', () => {
    const dir = novoRepo();
    escrever(
      dir,
      'src/a.ts',
      "export const ficticio = '5500000000000';\nexport const formatado = '(00) 0000-0000';\n",
    );
    commitar(dir, 'a');

    expect(rodarPiso(dir).codigo).toBe(0);
  });

  test('imagem de alta densidade, como logo@2x.png, não é e-mail', () => {
    const dir = novoRepo();
    escrever(dir, 'index.html', '<img src="/logo@2x.png" alt="Floway" />\n');
    commitar(dir, 'a');

    expect(rodarPiso(dir).codigo).toBe(0);
  });

  test('pacote com escopo não é e-mail', () => {
    const dir = novoRepo();
    escrever(dir, 'e2e/a.spec.ts', "import AxeBuilder from '@axe-core/playwright';\n");
    commitar(dir, 'a');

    expect(rodarPiso(dir).codigo).toBe(0);
  });
});

describe('piso: arquivo binário', () => {
  /** Bytes de imagem ou fonte com um telefone e um e-mail no meio, como acontece por acaso num binário. */
  function binario() {
    return Buffer.concat([
      Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00]),
      Buffer.from(`\n${junto('(62) 9', '8765-4321')} ${junto('a', '@', 'b.com')}\n`),
      Buffer.from([0x00, 0xff, 0xfe, 0x00]),
    ]);
  }

  test.each([
    'public/foto.png',
    'public/foto.jpg',
    'public/foto.webp',
    'public/foto.avif',
    'public/favicon.ico',
    'public/fontes/marca.woff2',
  ])('%s com bytes que parecem telefone e e-mail passa', (arquivo) => {
    const dir = novoRepo();
    mkdirSync(dirname(join(dir, arquivo)), { recursive: true });
    writeFileSync(join(dir, arquivo), binario());
    commitar(dir, 'imagem');

    expect(rodarPiso(dir).codigo).toBe(0);
  });

  test('binário que entra num commit e sai no seguinte não trava a branch', () => {
    const dir = novoRepo();
    mkdirSync(join(dir, 'public'), { recursive: true });
    writeFileSync(join(dir, 'public/foto.png'), binario());
    commitar(dir, 'imagem');
    git(dir, 'rm', '-q', 'public/foto.png');
    commitar(dir, 'tira a imagem');

    expect(rodarPiso(dir).codigo).toBe(0);
  });

  test('binário com o byte separador 0x1e no meio não confunde a leitura do histórico', () => {
    const dir = novoRepo();
    mkdirSync(join(dir, 'public'), { recursive: true });
    writeFileSync(
      join(dir, 'public/foto.png'),
      Buffer.concat([binario(), Buffer.from(`\x1elixo\n${junto('a', '@', 'b.com')}\n\x1fmais\n`)]),
    );
    commitar(dir, 'imagem');

    expect(rodarPiso(dir).codigo).toBe(0);
  });

  test('SVG é texto e continua conferido', () => {
    const dir = novoRepo();
    escrever(dir, 'public/logo.svg', `<svg><text>${junto('(62) 9', '8765-4321')}</text></svg>\n`);
    commitar(dir, 'logo');

    const r = rodarPiso(dir);

    expect(r.codigo).toBe(1);
    expect(r.saida).toContain('[telefone] public/logo.svg:1');
  });
});

describe('piso: telefone e e-mail no histórico da branch', () => {
  test('telefone que entra num commit e sai no seguinte é recusado', () => {
    const dir = novoRepo();
    escrever(dir, 'index.html', `<p>${junto('(62) 9', '8765-4321')}</p>\n`);
    commitar(dir, 'põe');
    escrever(dir, 'index.html', '<p>sem contato</p>\n');
    commitar(dir, 'tira');

    const r = rodarPiso(dir);

    expect(r.codigo).toBe(1);
    expect(r.saida).toMatch(/\[telefone\] commit [0-9a-f]{7} index\.html:1/);
  });

  test('telefone posto na resolução de um merge e tirado no commit seguinte é recusado', () => {
    const dir = novoRepo();
    escrever(dir, 'src/a.ts', 'export const a = 1;\n');
    commitar(dir, 'a');
    git(dir, 'checkout', '-q', 'main');
    escrever(dir, 'src/b.ts', 'export const b = 2;\n');
    commitar(dir, 'main andou');
    git(dir, 'checkout', '-q', 'tarefa');
    git(dir, 'merge', '-q', '--no-commit', '--no-ff', 'main');
    escrever(dir, 'index.html', `<p>${junto('(62) 9', '8765-4321')}</p>\n`);
    commitar(dir, 'merge da main');
    escrever(dir, 'index.html', '<p>sem contato</p>\n');
    commitar(dir, 'tira');

    const r = rodarPiso(dir);

    expect(r.codigo).toBe(1);
    expect(r.saida).toMatch(/\[telefone\] commit [0-9a-f]{7} index\.html:1/);
  });

  test('merge limpo da main não acusa o que veio da main', () => {
    const dir = novoRepo();
    escrever(dir, 'src/a.ts', 'export const a = 1;\n');
    commitar(dir, 'a');
    git(dir, 'checkout', '-q', 'main');
    escrever(dir, 'LEIAME.md', `base\n${junto('(62) 9', '8765-4321')}\n`);
    commitar(dir, 'main com um telefone que já é da main');
    git(dir, 'checkout', '-q', 'tarefa');
    git(dir, 'merge', '-q', '--no-edit', 'main');

    expect(rodarPiso(dir).codigo).toBe(0);
  });

  test('um .gitattributes com -diff não esconde o telefone que entrou num commit e saiu no seguinte', () => {
    const dir = novoRepo({ '.gitattributes': '*.html -diff\n' });
    escrever(dir, 'index.html', `<p>${junto('(62) 9', '8765-4321')}</p>\n`);
    commitar(dir, 'põe');
    escrever(dir, 'index.html', '<p>sem contato</p>\n');
    commitar(dir, 'tira');

    const r = rodarPiso(dir);

    expect(r.codigo).toBe(1);
    expect(r.saida).toMatch(/\[telefone\] commit [0-9a-f]{7} index\.html:1/);
  });

  test('e-mail que entra num commit e sai no seguinte é recusado', () => {
    const dir = novoRepo();
    escrever(dir, 'LEIAME.md', `${junto('contato', '@', 'clinica.com.br')}\n`);
    commitar(dir, 'põe');
    escrever(dir, 'LEIAME.md', 'base\n');
    commitar(dir, 'tira');

    const r = rodarPiso(dir);

    expect(r.codigo).toBe(1);
    expect(r.saida).toMatch(/\[email\] commit [0-9a-f]{7} LEIAME\.md:1/);
  });

  test('e-mail na mensagem de um commit é recusado, sem repetir o endereço', () => {
    const dir = novoRepo();
    escrever(dir, 'src/a.ts', 'export const a = 1;\n');
    commitar(dir, `a\n\nDúvidas: ${junto('contato', '@', 'clinica.com.br')}`);

    const r = rodarPiso(dir);

    expect(r.codigo).toBe(1);
    expect(r.saida).toMatch(/\[email\] mensagem do commit [0-9a-f]{7}/);
    expect(r.saida).not.toContain('clinica.com.br');
  });

  test('e-mail depois de um byte separador na mensagem do commit é recusado', () => {
    const dir = novoRepo();
    escrever(dir, 'src/a.ts', 'export const a = 1;\n');
    commitar(dir, `a\n\n\x1e${junto('contato', '@', 'clinica.com.br')}\x1f`);

    const r = rodarPiso(dir);

    expect(r.codigo).toBe(1);
    expect(r.saida).toContain('[email] mensagem do commit');
  });

  test('telefone na mensagem de um commit é recusado', () => {
    const dir = novoRepo();
    escrever(dir, 'src/a.ts', 'export const a = 1;\n');
    commitar(dir, `a\n\nLigue ${junto('(62) 9', '8765-4321')}`);

    const r = rodarPiso(dir);

    expect(r.codigo).toBe(1);
    expect(r.saida).toMatch(/\[telefone\] mensagem do commit [0-9a-f]{7}/);
  });

  test('a linha Co-Authored-By com o endereço noreply é aceita', () => {
    const dir = novoRepo();
    escrever(dir, 'src/a.ts', 'export const a = 1;\n');
    commitar(dir, `a\n\nCo-Authored-By: Claude <${junto('noreply', '@', 'anthropic.com')}>`);

    expect(rodarPiso(dir).codigo).toBe(0);
  });

  test('endereço noreply do GitHub na mensagem é aceito', () => {
    const dir = novoRepo();
    escrever(dir, 'src/a.ts', 'export const a = 1;\n');
    commitar(dir, `a\n\nCo-authored-by: Fulana <${junto('123+fulana', '@', 'users.noreply.github.com')}>`);

    expect(rodarPiso(dir).codigo).toBe(0);
  });

  test('outro endereço na linha Co-Authored-By é recusado', () => {
    const dir = novoRepo();
    escrever(dir, 'src/a.ts', 'export const a = 1;\n');
    commitar(dir, `a\n\nCo-Authored-By: Fulana <${junto('fulana', '@', 'clinica.com.br')}>`);

    expect(rodarPiso(dir).codigo).toBe(1);
  });
});

describe('piso: CONSTRAINTS.md', () => {
  test('meta com teto afrouxada é recusada', () => {
    const dir = novoRepo({ 'CONSTRAINTS.md': CONSTRAINTS, 'src/a.ts': 'export const a = 1;\n' });
    escrever(dir, 'CONSTRAINTS.md', CONSTRAINTS.replace('até 30 KB', 'até 40 KB'));
    commitar(dir, 'afrouxa');

    const r = rodarPiso(dir);

    expect(r.codigo).toBe(1);
    expect(r.saida).toContain('[meta-afrouxada] CONSTRAINTS.md:11');
  });

  test('número de meta que some é recusado', () => {
    const dir = novoRepo({ 'CONSTRAINTS.md': CONSTRAINTS });
    escrever(dir, 'CONSTRAINTS.md', CONSTRAINTS.replace('até 30 KB em gzip', 'leve em gzip'));
    commitar(dir, 'tira o número');

    const r = rodarPiso(dir);

    expect(r.codigo).toBe(1);
    expect(r.saida).toContain('[meta-removida] CONSTRAINTS.md:11');
  });

  test('número sem sentido conhecido que muda é recusado, porque o piso não sabe se afrouxa', () => {
    const dir = novoRepo({ 'CONSTRAINTS.md': CONSTRAINTS });
    escrever(dir, 'CONSTRAINTS.md', CONSTRAINTS.replace('o MVP tem 14 KB', 'o MVP tem 20 KB'));
    commitar(dir, 'muda o número');

    const r = rodarPiso(dir);

    expect(r.codigo).toBe(1);
    expect(r.saida).toContain('[meta-alterada] CONSTRAINTS.md:11');
  });

  test('meta com teto apertada passa', () => {
    const dir = novoRepo({ 'CONSTRAINTS.md': CONSTRAINTS });
    escrever(dir, 'CONSTRAINTS.md', CONSTRAINTS.replace('até 30 KB', 'até 25 KB'));
    commitar(dir, 'aperta');

    expect(rodarPiso(dir).codigo).toBe(0);
  });

  test('mínimo com "a partir de" que sobe aperta a meta, e passa', () => {
    const dir = novoRepo({ 'CONSTRAINTS.md': CONSTRAINTS });
    escrever(dir, 'CONSTRAINTS.md', CONSTRAINTS.replace('a partir de 24 px', 'a partir de 30 px'));
    commitar(dir, 'aperta');

    expect(rodarPiso(dir).codigo).toBe(0);
  });

  test('mínimo com "a partir de" que desce afrouxa a meta, e é recusado', () => {
    const dir = novoRepo({ 'CONSTRAINTS.md': CONSTRAINTS });
    escrever(dir, 'CONSTRAINTS.md', CONSTRAINTS.replace('a partir de 24 px', 'a partir de 18 px'));
    commitar(dir, 'afrouxa');

    const r = rodarPiso(dir);

    expect(r.codigo).toBe(1);
    expect(r.saida).toContain('[meta-afrouxada] CONSTRAINTS.md:10');
  });

  test('cobertura baixada é recusada', () => {
    const dir = novoRepo({ 'CONSTRAINTS.md': CONSTRAINTS });
    escrever(dir, 'CONSTRAINTS.md', CONSTRAINTS.replace('95% em', '90% em'));
    commitar(dir, 'baixa');

    const r = rodarPiso(dir);

    expect(r.codigo).toBe(1);
    expect(r.saida).toContain('[meta-afrouxada] CONSTRAINTS.md:9');
  });

  test('cobertura subida passa', () => {
    const dir = novoRepo({ 'CONSTRAINTS.md': CONSTRAINTS });
    escrever(dir, 'CONSTRAINTS.md', CONSTRAINTS.replace('80% das linhas', '85% das linhas'));
    commitar(dir, 'sobe');

    expect(rodarPiso(dir).codigo).toBe(0);
  });

  test('contraste com decimal de vírgula baixado é recusado', () => {
    const dir = novoRepo({ 'CONSTRAINTS.md': CONSTRAINTS });
    escrever(dir, 'CONSTRAINTS.md', CONSTRAINTS.replace('4,5:1', '4:1'));
    commitar(dir, 'baixa');

    const r = rodarPiso(dir);

    expect(r.codigo).toBe(1);
    expect(r.saida).toContain('[meta-afrouxada] CONSTRAINTS.md:10');
  });

  test('mínimo escrito como "ou mais" baixado é recusado', () => {
    const dir = novoRepo({ 'CONSTRAINTS.md': CONSTRAINTS });
    escrever(dir, 'CONSTRAINTS.md', CONSTRAINTS.replace('50 quadros', '40 quadros'));
    commitar(dir, 'baixa');

    expect(rodarPiso(dir).saida).toContain('[meta-afrouxada] CONSTRAINTS.md:12');
  });

  test('prazo de exceção alongado no texto corrido é recusado', () => {
    const dir = novoRepo({ 'CONSTRAINTS.md': CONSTRAINTS });
    escrever(dir, 'CONSTRAINTS.md', CONSTRAINTS.replace('no máximo 90 dias', 'no máximo 180 dias'));
    commitar(dir, 'alonga');

    const r = rodarPiso(dir);

    expect(r.codigo).toBe(1);
    expect(r.saida).toContain('[meta-afrouxada] CONSTRAINTS.md:20');
  });

  test('linha de meta apagada é recusada', () => {
    const dir = novoRepo({ 'CONSTRAINTS.md': CONSTRAINTS });
    escrever(dir, 'CONSTRAINTS.md', CONSTRAINTS.replace(/\| Contraste .*\n/, ''));
    commitar(dir, 'apaga');

    const r = rodarPiso(dir);

    expect(r.codigo).toBe(1);
    expect(r.saida).toContain('[meta-removida] CONSTRAINTS.md:10');
  });

  test('regra do piso reescrita é recusada', () => {
    const dir = novoRepo({ 'CONSTRAINTS.md': CONSTRAINTS });
    escrever(
      dir,
      'CONSTRAINTS.md',
      CONSTRAINTS.replace('Sem comentário que cala', 'Evite comentário que cala'),
    );
    commitar(dir, 'reescreve');

    expect(rodarPiso(dir).saida).toContain('[meta-removida] CONSTRAINTS.md:5');
  });

  test('exceção vencida apagada passa', () => {
    const dir = novoRepo({ 'CONSTRAINTS.md': CONSTRAINTS });
    escrever(dir, 'CONSTRAINTS.md', CONSTRAINTS.replace(/\| E1 .*\n/, ''));
    commitar(dir, 'tira a exceção');

    expect(rodarPiso(dir).codigo).toBe(0);
  });

  test('exceção nova junto com outra mudança é recusada', () => {
    const dir = novoRepo({ 'CONSTRAINTS.md': CONSTRAINTS });
    const nova = '| E2 | Peso | `src/` | teste | Lead | 2027-01-31 |\n';
    escrever(dir, 'CONSTRAINTS.md', CONSTRAINTS.replace(/(\| E1 .*\n)/, `$1${nova}`));
    escrever(dir, 'src/grande.ts', 'export const grande = 1;\n');
    commitar(dir, 'exceção e código');

    const r = rodarPiso(dir);

    expect(r.codigo).toBe(1);
    expect(r.saida).toContain('[excecao-fora-de-pr-proprio] CONSTRAINTS.md:19');
  });

  test('exceção nova num PR próprio, só com o CONSTRAINTS.md, passa', () => {
    const dir = novoRepo({ 'CONSTRAINTS.md': CONSTRAINTS });
    const nova = '| E2 | Peso | `src/` | teste | Lead | 2027-01-31 |\n';
    escrever(dir, 'CONSTRAINTS.md', CONSTRAINTS.replace(/(\| E1 .*\n)/, `$1${nova}`));
    commitar(dir, 'exceção');

    expect(rodarPiso(dir).codigo).toBe(0);
  });
});
