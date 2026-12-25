// As contas do movimento (R-10), sem tocar na página: de uma posição da rolagem para o jeito de cada elemento.
// Os valores são os do design system ("Movimento"), e o ritmo é o do MVP aprovado. Quem escreve na tela é o
// rolagem.ts.

/** As posições da rolagem, em px, em que um elemento começa e termina de chegar. */
export type Trecho = { inicio: number; fim: number };
/** O que se escreve num elemento. Só transform e opacity mudam a cada quadro. */
export type Jeito = { opacity: string; transform: string };

/** Quanto antes de uma parada a chegada termina, em px: a rolagem pode parar numa fração de px. */
const FOLGA = 2;
/** O giro em que os cartões lado a lado assentam, em graus. */
const ASSENTA = 3;

const entre = (minimo: number, maximo: number, valor: number) => Math.min(maximo, Math.max(minimo, valor));
/** Três casas bastam para o olho, e o mesmo valor não é escrito duas vezes. */
const curto = (valor: number) => String(Math.round(valor * 1000) / 1000);

/**
 * O trecho em que o topo do elemento vai de uma fração da altura da tela a outra. As paradas são as posições em
 * que a página para sozinha: ao abrir, no destino de um link e no fim. O que já começou a aparecer numa delas
 * termina de chegar ali, e nada fica pela metade com a rolagem parada. Para isso o trecho encolhe até a metade
 * e, se não bastar, começa antes.
 */
export function trecho(topo: number, de: number, ate: number, tela: number, paradas: number[]): Trecho {
  let inicio = topo - de * tela;
  let fim = topo - ate * tela;
  // Da última à primeira: adiantar para caber numa parada pode fazer o elemento aparecer na anterior.
  for (const parada of [...paradas].sort((a, b) => b - a)) {
    if (inicio >= parada || fim <= parada - FOLGA) continue;
    fim = parada - FOLGA;
    inicio = Math.min(inicio, fim - ((de - ate) * tela) / 2);
  }
  return { inicio, fim };
}

/**
 * De 0, antes do trecho, a 1, depois dele, com começo e fim suaves. No iPhone, a página puxada para baixo passa
 * do topo, e a posição fica negativa: vale como o topo, para o que abriu pronto não se mexer.
 */
export function progresso({ inicio, fim }: Trecho, y: number): number {
  const x = entre(0, 1, (Math.max(0, y) - inicio) / (fim - inicio));
  return x * x * (3 - 2 * x);
}

/** Cada palavra sobe 0,3 em e aparece, meia palavra depois da anterior. */
export function palavra(p: number, indice: number, total: number): Jeito {
  const k = entre(0, 1, (p * (total + 2) - indice) / 2);
  return { opacity: curto(k), transform: k === 1 ? 'none' : `translateY(${curto((1 - k) * 0.3)}em)` };
}

/**
 * Os gestos dos cartões. `de` e `ate`: a altura da tela, em fração, em que o topo do cartão começa e termina de
 * chegar. `lados`: para onde giram os que ficam lado a lado, em leque ou todos para o mesmo lado. Sem ele, o
 * cartão só inclina. `espera`: quanto cada um chega depois do vizinho.
 */
const GESTOS = {
  cartoes: { de: 0.96, ate: 0.42, sobe: 56, giro: 18, lados: 'leque', espera: 0, distancia: 1100 },
  livro: { de: 0.95, ate: 0.4, sobe: 60, giro: 24, lados: 'leque', espera: 0, distancia: 1400 },
  escada: { de: 0.95, ate: 0.35, sobe: 56, giro: 14, lados: 'mesmo', espera: 0.5, distancia: 1200 },
  inclina: { de: 0.95, ate: 0.45, sobe: 50, giro: 12, lados: null, espera: 0, distancia: 1200 },
} as const;

export type ModoDeCartao = keyof typeof GESTOS;

export const ehModoDeCartao = (valor: string): valor is ModoDeCartao => Object.hasOwn(GESTOS, valor);

export const alturasDoCartao = (modo: ModoDeCartao): { de: number; ate: number } => GESTOS[modo];

/** O jeito de um cartão entre os vizinhos. Um embaixo do outro, todos só inclinam. */
export function cartao(modo: ModoDeCartao, p: number, indice: number, total: number, empilhados: boolean) {
  const { lados, espera, distancia } = GESTOS[modo];
  const inclina = empilhados || lados === null;
  const { sobe, giro } = inclina ? GESTOS.inclina : GESTOS[modo];
  const k = inclina ? p : entre(0, 1, p * (1 + (total - 1) * espera) - indice * espera);
  const falta = 1 - k;

  let lado = 0;
  if (lados === 'mesmo') lado = -1;
  else if (indice === 0) lado = 1;
  else if (indice === total - 1) lado = -1;

  const angulo = inclina ? -giro * falta : lado * (ASSENTA + falta * giro);
  const partes: string[] = [];
  if (falta > 0) partes.push(`translateY(${curto(falta * sobe)}px)`);
  if (angulo !== 0) partes.push(`${inclina ? 'rotateX' : 'rotateY'}(${curto(angulo)}deg)`);

  let transformOrigin = '50% 50%';
  if (inclina) transformOrigin = '50% 0%';
  else if (lados === 'leque' && lado !== 0) transformOrigin = lado > 0 ? '100% 50%' : '0% 50%';

  return {
    opacity: curto(entre(0, 1, k * 6)),
    transform: partes.length > 0 ? `perspective(${distancia}px) ${partes.join(' ')}` : 'none',
    transformOrigin,
  };
}

/**
 * O celular do case em destaque: sobe 70 px girado 24 graus e assenta reto, do mesmo jeito em qualquer largura. O
 * cartão dele não chega: o aparelho fica sempre à vista, para o cartão não aparecer vazio.
 */
export function aparelho(p: number): Jeito {
  const falta = 1 - p;
  return {
    opacity: '1',
    transform:
      falta > 0
        ? `perspective(1300px) translateY(${curto(falta * 70)}px) rotateY(${curto(falta * -24)}deg)`
        : 'none',
  };
}

/**
 * A posição do desenho no próximo quadro. A rolagem é da pessoa; só o desenho amacia, para o degrau da roda do
 * mouse não virar um pulo das palavras. Num salto de mais de duas telas, vai direto.
 */
export function amaciar(atual: number, alvo: number, segundos: number, tela: number): number {
  if (Math.abs(alvo - atual) > tela * 2) return alvo;
  const novo = alvo + (atual - alvo) * Math.exp(-segundos * 11);
  return Math.abs(alvo - novo) < 0.5 ? alvo : novo;
}
