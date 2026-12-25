// O tokens.css repete os valores de processo/telas/tokens.json (SPEC.md, "Estrutura"). Este teste lê os dois
// e falha se um valor, um token ou um tema existir só de um lado.
//
// Como cada token do JSON vira uma variável no CSS:
// - o nome é o caminho sem o grupo de cima, com hífen: Primitivos.cor.azul vira --cor-azul. O grupo Pagina
//   guarda o prefixo, porque repete nomes da base: Pagina.altura.botao vira --pagina-altura-botao;
// - uma referência {Primitivos.cor.azul} vira var(--cor-azul);
// - os temas do grupo Tema ficam em :root e [data-tema="papel"], e em [data-tema="nevoa"], "grafite" e "azul";
// - o modo Desktop do grupo Tipografia fica numa @media a partir de 768 px, só com o que muda;
// - o que segura texto sai em rem, para crescer com a fonte do navegador (R-13): as medidas do grupo Tipografia e,
//   da Pagina, o tamanho, a altura e a largura. O design system mede em px com a fonte normal, de 16 px: 72 px
//   viram 4.5rem. O resto fica em px.
//
// Os arquivos são lidos do disco: o Vitest troca todo CSS importado, até com ?raw, por um texto vazio.
/// <reference types="node" />
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const tokensJson = readFileSync(new URL('../../processo/telas/tokens.json', import.meta.url), 'utf8');
const tokensCss = readFileSync(new URL('./tokens.css', import.meta.url), 'utf8');

type Bloco = Record<string, string>;
type Folha = Record<string, Bloco>;
type Token = {
  $type: string;
  $value: unknown;
  $extensions?: { 'ai.storyteller.figcraft'?: { modes?: Record<string, unknown> } };
};
type Cor = { hex: string; alpha?: number };
type Medida = { value: number; unit: string };

/** A fonte normal do navegador, em px: a base em que o design system mede. */
const FONTE_NORMAL = 16;
const RAIZ = ':root';
const DESKTOP = '@media (min-width: 768px) :root';
const TEMAS: Record<string, string> = {
  Papel: ':root, [data-tema="papel"]',
  Névoa: '[data-tema="nevoa"]',
  Grafite: '[data-tema="grafite"]',
  Azul: '[data-tema="azul"]',
};

function nome(caminho: string[]): string {
  const [grupo, ...resto] = caminho;
  return `--${(grupo === 'Pagina' ? ['pagina', ...resto] : resto).join('-')}`;
}

function referencia(valor: string): string {
  return `var(${nome(valor.slice(1, -1).split('.'))})`;
}

function cor(valor: Cor | string): string {
  if (typeof valor === 'string') return referencia(valor);
  const hex = valor.hex.toLowerCase();
  if (valor.alpha === undefined || valor.alpha === 1) return hex;
  const [r, g, b] = [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16));
  return `rgb(${r} ${g} ${b} / ${Number(valor.alpha.toFixed(2))})`;
}

function medida(valor: Medida | string): string {
  return typeof valor === 'string' ? referencia(valor) : `${valor.value}${valor.unit}`;
}

function seguraTexto([grupo, familia]: string[]): boolean {
  return grupo === 'Tipografia' || (grupo === 'Pagina' && ['tamanho', 'altura', 'largura'].includes(familia));
}

/** Uma medida em px, dita em rem. A divisão por 16 é exata: nada se arredonda. */
function emRem(valor: Medida | string): string {
  if (typeof valor === 'string') return referencia(valor);
  if (valor.unit !== 'px') throw new Error(`medida de texto sem px no tokens.json: ${valor.unit}`);
  return `${valor.value / FONTE_NORMAL}rem`;
}

function curva(valor: number[] | string): string {
  return typeof valor === 'string' ? referencia(valor) : `cubic-bezier(${valor.join(', ')})`;
}

function sombra(valor: Record<string, unknown>): string {
  const { offsetX, offsetY, blur, spread, color } = valor as Record<string, Medida> & { color: Cor };
  return `${medida(offsetX)} ${medida(offsetY)} ${medida(blur)} ${medida(spread)} ${cor(color)}`;
}

function formatar(tipo: string, valor: unknown, caminho: string[]): string {
  if (typeof valor === 'string' && valor.startsWith('{')) return referencia(valor);
  switch (tipo) {
    case 'color':
      return cor(valor as Cor);
    case 'dimension':
      return seguraTexto(caminho) ? emRem(valor as Medida) : medida(valor as Medida);
    case 'duration':
      return medida(valor as Medida);
    case 'cubicBezier':
      return curva(valor as number[]);
    case 'number':
      return String(valor);
    case 'fontFamily':
      return (valor as string[]).map((f) => (f.includes(' ') ? `"${f}"` : f)).join(', ');
    case 'shadow':
      return [valor]
        .flat()
        .map((s) => sombra(s as Record<string, unknown>))
        .join(', ');
    case 'transition': {
      const t = valor as {
        duration: Medida | string;
        timingFunction: number[] | string;
        delay: Medida | string;
      };
      return `${medida(t.duration)} ${curva(t.timingFunction)} ${medida(t.delay)}`;
    }
    default:
      throw new Error(`tipo de token sem regra no teste: ${tipo}`);
  }
}

function guardar(folha: Folha, contexto: string, variavel: string, valor: string) {
  folha[contexto] ??= {};
  if (variavel in folha[contexto]) throw new Error(`dois tokens dão a mesma variável: ${variavel}`);
  folha[contexto][variavel] = valor;
}

/** A folha que o tokens.json pede: contexto do CSS → variável → valor. */
function esperada(json: Record<string, unknown>): Folha {
  const folha: Folha = {};
  const visitar = (no: Record<string, unknown>, caminho: string[]) => {
    if ('$value' in no) {
      const token = no as Token;
      const variavel = nome(caminho);
      const modos = token.$extensions?.['ai.storyteller.figcraft']?.modes ?? {};
      if (caminho[0] === 'Tema') {
        for (const tema of Object.keys(modos))
          if (!(tema in TEMAS)) throw new Error(`tema do tokens.json sem seletor no teste: ${tema}`);
        for (const [tema, seletor] of Object.entries(TEMAS))
          guardar(folha, seletor, variavel, formatar(token.$type, modos[tema], caminho));
        return;
      }
      const base = formatar(token.$type, token.$value, caminho);
      guardar(folha, RAIZ, variavel, base);
      // A família não muda com o tamanho da tela: o modo dela guarda só o primeiro nome.
      if (caminho[0] === 'Tipografia' && token.$type !== 'fontFamily' && 'Desktop' in modos) {
        const desktop = formatar(token.$type, modos.Desktop, caminho);
        if (desktop !== base) guardar(folha, DESKTOP, variavel, desktop);
      }
      return;
    }
    for (const [chave, filho] of Object.entries(no))
      if (!chave.startsWith('$')) visitar(filho as Record<string, unknown>, [...caminho, chave]);
  };
  visitar(json, []);
  return folha;
}

function declaracoes(texto: string): Bloco {
  const bloco: Bloco = {};
  for (const d of texto.split(';')) {
    const i = d.indexOf(':');
    if (i > 0)
      bloco[d.slice(0, i).trim()] = d
        .slice(i + 1)
        .trim()
        .replace(/\s+/g, ' ');
  }
  return bloco;
}

/**
 * O que o tokens.css declara: contexto do CSS → variável → valor. Aceita só regras e @media com regras, e cada
 * contexto uma vez: um bloco repetido sumiria debaixo do outro na comparação.
 */
function lida(css: string): Folha {
  const folha: Folha = {};
  const guardarBloco = (contexto: string, corpo: string) => {
    if (contexto in folha) throw new Error(`seletor repetido no tokens.css: ${contexto}`);
    folha[contexto] = declaracoes(corpo);
  };
  let resto = css.replace(/\/\*[\s\S]*?\*\//g, '');
  const media = /(@media[^{]+)\{((?:[^{}]*\{[^{}]*\})*)\s*\}/g;
  for (const [, condicao, dentro] of resto.matchAll(media))
    for (const [, seletor, corpo] of dentro.matchAll(/([^{}]+)\{([^{}]*)\}/g))
      guardarBloco(`${condicao.trim()} ${seletor.trim()}`, corpo);
  resto = resto.replace(media, '');
  for (const [, seletor, corpo] of resto.matchAll(/([^{}]+)\{([^{}]*)\}/g))
    guardarBloco(seletor.trim().replace(/\s+/g, ' '), corpo);
  return folha;
}

describe('tokens.css', () => {
  it('declara cada token do tokens.json com o mesmo valor, e nada além deles', () => {
    expect(lida(tokensCss)).toEqual(esperada(JSON.parse(tokensJson)));
  });

  it('tem o azul da marca na raiz', () => {
    expect(lida(tokensCss)[RAIZ]['--cor-azul']).toBe('#002fa7');
  });

  it('troca o anel de foco para papel no tema azul', () => {
    expect(lida(tokensCss)[TEMAS.Azul]['--foco-anel']).toBe('var(--cor-papel)');
  });

  it('não deixa passar um bloco repetido antes do principal', () => {
    const repetido = `:root { --sobra: 1px; }\n${tokensCss}`;

    expect(() => lida(repetido)).toThrow('seletor repetido no tokens.css: :root');
  });

  it('não ignora um tema novo no tokens.json', () => {
    const json = JSON.parse(tokensJson);
    json.Tema.fundo.pagina.$extensions['ai.storyteller.figcraft'].modes.Areia = '{Primitivos.cor.papel}';

    expect(() => esperada(json)).toThrow('tema do tokens.json sem seletor no teste: Areia');
  });

  it('aumenta o título 2 no desktop', () => {
    expect(lida(tokensCss)[DESKTOP]['--tamanho-titulo-2']).toBe('4rem');
  });

  it('não aceita uma medida de texto em px, que não cresceria com a fonte do navegador', () => {
    const emPx = tokensCss.replace('--tamanho-corpo: 1rem;', '--tamanho-corpo: 16px;');

    expect(emPx).not.toBe(tokensCss);
    expect(lida(emPx)).not.toEqual(esperada(JSON.parse(tokensJson)));
  });
});
