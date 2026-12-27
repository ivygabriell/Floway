// As contas da rede de luz (R-10), sem tocar na página: por onde ela passa e quais textos a enfraquecem. As medidas
// visuais são as do MVP aprovado. Quem lê a página e desenha é o rede.ts.
//
// A rede é medida em unidades próprias: 1 px numa tela de 1440, e menos nas menores, para o desenho encolher junto.

export type Secao = { nome: string; topo: number; altura: number };
/** Um retângulo da página e, se ele fica preso enquanto a cena passa, desde onde e por quantos px. */
export type Texto = {
  esquerda: number;
  topo: number;
  direita: number;
  base: number;
  preso: { inicio: number; folga: number };
};

/** O menor limite de largura de textura que o WebGL2 garante: um ponto do percurso por coluna. */
export const MAXIMO_DE_PONTOS = 2048;
/** Entre um ponto do percurso e o seguinte, na vertical. */
const PASSO = 20;
/** Quantos pontos de cada lado entram na média que arredonda as curvas. */
const VIZINHOS = 6;
/** Textos a menos disto um do outro são um só para a rede, em px. */
const JUNTO = 24;

const entre = (minimo: number, maximo: number, valor: number) => Math.min(maximo, Math.max(minimo, valor));
/** De 0, em `de`, a 1, em `ate`, com começo e fim suaves. */
const suave = (de: number, ate: number, valor: number) => {
  const x = entre(0, 1, (valor - de) / (ate - de));
  return x * x * (3 - 2 * x);
};

/** Quantos px vale uma unidade da rede. */
export const escalaDaRede = (largura: number) => entre(0.62, 1, largura / 1440);

/** Por onde a rede passa numa seção: a altura, em fração dela, o centro, o raio e o giro acumulado, em graus. */
type Passagem = [altura: number, centro: number, raio: number, giro: number];

/**
 * O caminho aprovado, seção por seção, pelo nome da classe. Uma seção que não existe não entra, e a rede liga as
 * vizinhas. `largura`, em unidades: os lados ficam rente à tela no celular e fora do conteúdo no computador.
 */
function caminho(largura: number, celular: boolean, escala: number): Record<string, Passagem[]> {
  const meio = largura / 2;
  const conteudo = Math.min(520 / escala, meio - 24 / escala);
  const esquerda = Math.max(celular ? 4 : 26, meio - conteudo - 70);
  const direita = largura - esquerda;
  const painel = meio + (celular ? 0.1 : 0.24) * largura;
  const g = celular ? 0.72 : 1;
  return {
    abertura: [
      [0, meio, 0.62 * largura, 0],
      [0.5, meio, Math.min(135, 0.2 * largura), 50],
      [0.8, meio, Math.min(118, 0.18 * largura), 110],
      [1.06, meio - 20, Math.min(260, 0.32 * largura), 170],
    ],
    rotina: [
      [0.26, esquerda, 44 * g, 230],
      [0.4, esquerda, 44 * g, 260],
      [0.72, meio, 200 * g, 310],
      [1, direita - 30, 60 * g, 360],
    ],
    servicos: [
      [0.14, painel, 200 * g, 400],
      [0.5, painel + 20, 250 * g, 420],
      [0.84, painel, 200 * g, 430],
      [0.98, meio, 90 * g, 440],
    ],
    clinicas: [
      [0.16, esquerda, 40 * g, 450],
      [0.34, esquerda, 40 * g, 470],
      [0.68, meio, 210 * g, 560],
      [1, direita, 42 * g, 630],
    ],
    cases: [
      [0.2, direita + 8, 26 * g, 670],
      [0.85, direita + 8, 26 * g, 740],
    ],
    como: [
      [0.12, direita, 40 * g, 770],
      [0.6, meio, 130 * g, 900],
      [0.98, esquerda, 42 * g, 990],
    ],
    perguntas: [
      [0.12, esquerda, 42 * g, 1080],
      [0.3, esquerda, 44 * g, 1110],
      [0.68, meio, 200 * g, 1260],
      [0.98, direita - 60 * g, 70 * g, 1390],
    ],
    conversa: [
      [0.2, meio, 0.5 * largura, 1440],
      [0.5, meio, Math.min(165, 0.3 * largura), 1560],
      [1, meio, Math.min(120, 0.22 * largura), 1690],
    ],
    rodape: [
      [0.42, meio, Math.min(120, 0.22 * largura), 1720],
      [1, meio, 0.66 * largura, 1800],
    ],
  };
}

/**
 * O percurso da rede pela página, do alto ao fim: um ponto a cada `passo` unidades, com quatro números cada: o
 * centro, o raio, o giro em radianos e o impacto da seção, de 0, nas de leitura, a 1.
 */
export function percurso(secoes: Secao[], largura: number, alturaDaPagina: number) {
  const escala = escalaDaRede(largura);
  const fim = alturaDaPagina / escala;
  const passo = Math.max(PASSO, fim / (MAXIMO_DE_PONTOS - VIZINHOS));
  const trajeto = caminho(largura / escala, largura < 768, escala);
  const conhecidas = secoes
    .filter(({ nome }) => Object.hasOwn(trajeto, nome))
    .map(({ nome, topo, altura }) => ({ nome, topo: topo / escala, altura: altura / escala }))
    .sort((a, b) => a.topo - b.topo);
  if (conhecidas.length === 0) return { pontos: new Float32Array(), passo };

  const passagens = conhecidas.flatMap(({ nome, topo, altura }) =>
    trajeto[nome].map(([y, ...resto]) => [topo + altura * y, ...resto]),
  );
  const quantos = Math.min(MAXIMO_DE_PONTOS, Math.ceil(fim / passo) + VIZINHOS);
  let trecho = 0;
  const cantos = Array.from({ length: quantos }, (_, i) => {
    const y = i * passo;
    while (trecho < passagens.length - 2 && y > passagens[trecho + 1][0]) trecho++;
    const [de, ate] = [passagens[trecho], passagens[trecho + 1]];
    const f = suave(de[0], ate[0], y);
    return [1, 2, 3].map((n) => de[n] + (ate[n] - de[n]) * f);
  });

  const impacto = (y: number) => {
    const forcas = conhecidas.map(({ nome, topo, altura }) => {
      const base = topo + altura;
      if (nome === 'abertura') return 1 - suave(base, base + 350, y);
      if (nome === 'servicos')
        return suave(topo - 200, topo + 200, y) * (1 - suave(base - 200, base + 200, y));
      if (nome === 'conversa') return suave(topo - 150, topo + 250, y);
      return 0;
    });
    return Math.max(...forcas);
  };

  const pontos = new Float32Array(quantos * 4);
  for (let i = 0; i < quantos; i++) {
    const vizinhos = Array.from(
      { length: 2 * VIZINHOS + 1 },
      (_, n) => cantos[entre(0, quantos - 1, i + n - VIZINHOS)],
    );
    const media = (n: number) => vizinhos.reduce((soma, v) => soma + v[n], 0) / vizinhos.length;
    pontos.set([media(0), media(1), (media(2) * Math.PI) / 180, impacto(i * passo)], i * 4);
  }
  return { pontos, passo };
}

/** Quanto falta para um texto encostar no outro, em px. Presos em cenas diferentes, eles não ficam lado a lado. */
function distancia(a: Texto, b: Texto): number {
  if (a.preso.inicio !== b.preso.inicio || a.preso.folga !== b.preso.folga) return Number.POSITIVE_INFINITY;
  const deLado = Math.max(a.esquerda, b.esquerda) - Math.min(a.direita, b.direita);
  const deAlto = Math.max(a.topo, b.topo) - Math.min(a.base, b.base);
  return Math.max(0, deLado, deAlto);
}

/**
 * Junta os textos vizinhos, palavra por palavra e linha por linha, nos retângulos em que a rede fica fraca. O desenho
 * aceita `maximo` deles: se sobrarem, os mais próximos se juntam, porque entre a beleza e a leitura vence a leitura.
 */
export function juntarTextos(textos: Texto[], maximo: number): Texto[] {
  const grupos = [...textos];
  for (;;) {
    let menor = { d: Number.POSITIVE_INFINITY, a: 0, b: 0 };
    for (let a = 0; a < grupos.length; a++)
      for (let b = a + 1; b < grupos.length; b++) {
        const d = distancia(grupos[a], grupos[b]);
        if (d < menor.d) menor = { d, a, b };
      }
    if (menor.d === Number.POSITIVE_INFINITY || (menor.d > JUNTO && grupos.length <= maximo)) return grupos;
    const [um, outro] = [grupos[menor.a], ...grupos.splice(menor.b, 1)];
    grupos[menor.a] = {
      esquerda: Math.min(um.esquerda, outro.esquerda),
      topo: Math.min(um.topo, outro.topo),
      direita: Math.max(um.direita, outro.direita),
      base: Math.max(um.base, outro.base),
      preso: um.preso,
    };
  }
}

/**
 * Até onde a rede está desenhada, em px da página. Na abertura ela enche a tela; depois anda pouco à frente de quem
 * rola, e recolhe ao subir; no fim da página, ela se completa.
 */
export function ponta(y: number, { altura, ultima }: { altura: number; ultima: number }): number {
  const fim = suave(ultima - 0.7 * altura, ultima - 0.05 * altura, y);
  return y + altura * (1.2 - 0.32 * suave(0, 0.5 * altura, y) + 0.9 * fim);
}

/**
 * O quanto os fios correram e ondularam. Vem só da posição da página: parada, a rede não gasta nada, e ao subir ela
 * volta pelo mesmo caminho.
 */
export const fluxo = (y: number) => ({ corre: 0.56 + y * 0.0002, onda: 8 + y * 0.002 });

/**
 * O texto no lugar em que ele está com a página naquela posição: o de uma cena presa desce junto com a rolagem. Já no
 * lugar, ele não é mais de cena nenhuma, e pode dividir a proteção com qualquer vizinho.
 */
export function naRolagem(texto: Texto, rolagem: number): Texto {
  const desce = entre(0, texto.preso.folga, rolagem - texto.preso.inicio);
  return { ...texto, topo: texto.topo + desce, base: texto.base + desce, preso: { inicio: 0, folga: 0 } };
}

/** Do desenho inteiro ao mais leve: pixels desenhados por px da tela, no máximo, e quantos fios. */
export const NIVEIS = [
  { nitidez: 1.5, fios: { computador: 560, celular: 300 } },
  { nitidez: 1, fios: { computador: 260, celular: 260 } },
  { nitidez: 0.7, fios: { computador: 120, celular: 120 } },
] as const;

/** O nível de agora, há quantos ms de movimento ele vale e que parte dos últimos quadros atrasou, de 0 a 1. */
export type Folego = { nivel: number; tempo: number; atraso: number };
export const FOLEGO_CHEIO: Folego = { nivel: 0, tempo: 0, atraso: 0 };

/** Um quadro novo, que levou `ms`. Se a maioria dos últimos atrasou, a rede desce um nível e começa a contar de novo. */
export function respirar({ nivel, tempo, atraso }: Folego, ms: number): Folego {
  const novo = { nivel, tempo: tempo + ms, atraso: atraso * 0.95 + (ms > 22 ? 0.05 : 0) };
  // Conta tempo, e não quadros: num aparelho muito lento, 90 quadros seriam mais de dez segundos travando.
  if (novo.tempo <= 1500 || novo.atraso <= 0.6 || nivel === NIVEIS.length - 1) return novo;
  return { ...FOLEGO_CHEIO, nivel: nivel + 1 };
}
