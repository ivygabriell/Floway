// As contas do anel da abertura (R-01, R-10), sem tocar na página. As medidas são as do MVP aprovado, em px do
// desenho: o anel é uma ilustração, que encolhe inteira para caber. Quem escreve na tela é o anel.ts.

/** Um cartão curvo: o ângulo do meio e o arco que ocupa, em graus; o meio na altura do anel e a altura, em px. */
export type CartaoCurvo = { angulo: number; arco: number; meio: number; altura: number };

/** Uma tira reta do cartão. Lado a lado em volta do anel, as tiras fazem a curva. */
export type Fatia = {
  angulo: number;
  /** A distância até o centro do anel. Negativa na parte de trás, que olha para dentro. */
  profundidade: number;
  largura: number;
  larguraDoCartao: number;
  /** Quanto o cartão recua dentro da tira, para ela mostrar só o seu pedaço. */
  recuo: number;
};

const RAIO = 304;
const ARCO_DA_FATIA = 4.4;
/** Quanto uma tira passa por cima da vizinha, para não abrir fresta. */
const SOBRA = 1.2;
/** O giro em que o anel para: o da tela aprovada, com "Automações" e "Sistemas Web" na frente. */
const GIRO_PARADO = -35;
/** Quantos graus antes de parar a página abre. */
const GRAUS_DA_ENTRADA = 24;
/** O WCAG 2.2.2 pede um jeito de parar o que se move sozinho por mais de 5 segundos: a entrada acaba antes. */
const DURACAO_DA_ENTRADA = 4000;
const GRAUS_NA_ROLAGEM = 100;
/** Do centro ao ponto mais alto que um cartão alcança no giro, já com a perspectiva. */
const ALCANCE = 224;
const RESPIRO = 16;
/** Menor que isto, os cartões viram borrões. */
const MENOR_ESCALA = 0.45;

const curto = (valor: number) => Math.round(valor * 1000) / 1000;
const opacidade = (valor: number) => String(curto(Math.min(1, Math.max(0, valor))));

/** As tiras do lado de fora de um cartão, da esquerda para a direita. */
export function fatiasDaFrente({ angulo, arco }: CartaoCurvo): Fatia[] {
  const total = Math.ceil(arco / ARCO_DA_FATIA);
  const passo = arco / total;
  const meioPasso = ((passo / 2) * Math.PI) / 180;
  const larguraDoCartao = (RAIO * arco * Math.PI) / 180;
  const largura = 2 * RAIO * Math.sin(meioPasso) + SOBRA;
  const pedaco = larguraDoCartao / total;
  return Array.from({ length: total }, (_, i) => ({
    angulo: angulo - arco / 2 + passo * (i + 0.5),
    profundidade: RAIO * Math.cos(meioPasso),
    largura,
    larguraDoCartao,
    recuo: (largura - pedaco) / 2 - i * pedaco,
  }));
}

/** As mesmas tiras vistas por dentro do anel: viradas para o centro, com o cartão espelhado. */
export function fatiasDeTras(cartao: CartaoCurvo): Fatia[] {
  const frente = fatiasDaFrente(cartao);
  return frente.map((fatia, i) => ({
    ...fatia,
    angulo: fatia.angulo + 180,
    profundidade: -fatia.profundidade,
    recuo: frente[frente.length - 1 - i].recuo,
  }));
}

/** Quanto do giro de entrada já foi, de 0 a 1, pelo tempo desde o começo, em ms. Começa mais rápido e desacelera. */
export function andamentoDaEntrada(ms: number): number {
  const falta = 1 - Math.min(1, Math.max(0, ms / DURACAO_DA_ENTRADA));
  return 1 - falta ** 3;
}

/**
 * O anel no quadro. `saida` vai de 0, no topo da página, a 1, com a abertura fora da tela. `entrada` é o andamento
 * do giro de entrada: em 1, o anel só anda com a rolagem.
 */
export function poseDoAnel(saida: number, entrada: number): string {
  const giro = GIRO_PARADO + GRAUS_DA_ENTRADA * (1 - entrada) - saida * GRAUS_NA_ROLAGEM;
  const inclina = 12 - saida * 12;
  return `translateY(${curto(-40 * saida)}px) rotateX(${curto(inclina)}deg) rotateZ(-3deg) scale(${curto(1 + saida * 0.06)}) rotateY(${curto(giro)}deg)`;
}

export const opacidadeDoAnel = (saida: number) => opacidade(2.6 - saida * 2.6);
export const opacidadeDosSoltos = (saida: number) => opacidade(1.6 - saida * 2.4);

/** Os dois cartões soltos do computador se afastam com a rolagem, cada um para o seu lado. */
export function poseDoSolto(lado: 'esquerdo' | 'direito', saida: number): string {
  return lado === 'esquerdo'
    ? `translate(${curto(0 - saida * 90)}px, ${curto(0 - saida * 70)}px) rotate(-4deg)`
    : `translate(${curto(saida * 90)}px, ${curto(0 - saida * 110)}px) rotate(4deg)`;
}

/** O fim da abertura no desenho dos cartões soltos, de 820 px de altura. O meio dela é o zero do x. */
const FIM_DO_DESENHO = 820;
/** As linhas no desenho do index.html: onde saem do cartão e onde chegam ao anel. */
const LINHAS = {
  esquerdo: { de: { x: -505, y: 432 }, ate: { x: -322, y: 588 } },
  direito: { de: { x: 508, y: 500 }, ate: { x: 322, y: 640 } },
};

/**
 * Numa janela baixa, o anel encolhe para o meio do fim da abertura, e os cartões soltos ficam do mesmo tamanho, para
 * não subirem no texto. A linha sai do mesmo ponto do cartão e estica até onde o anel ficou.
 */
export function poseDaLinha(lado: 'esquerdo' | 'direito', reducao: number): string {
  const { de, ate } = LINHAS[lado];
  const x = (ate.x * reducao - de.x) / (ate.x - de.x);
  const y = (FIM_DO_DESENHO - (FIM_DO_DESENHO - ate.y) * reducao - de.y) / (ate.y - de.y);
  return `matrix(${curto(x)}, 0, 0, ${curto(y)}, ${curto(de.x * (1 - x))}, ${curto(de.y * (1 - y))})`;
}

/**
 * Onde o anel fica na abertura e de que tamanho, para nunca passar por trás do título, do apoio ou dos botões.
 * `escala` e `base` (do centro do anel ao fim da abertura) são as da tela aprovada. Sem espaço, encolhe; se nem
 * assim couber, devolve null e ele não aparece. `reducao` é quanto sobrou do tamanho aprovado, de 0 a 1.
 */
export function encaixe(lugar: { altura: number; fimDoTexto: number; escala: number; base: number }) {
  const { altura, fimDoTexto, base } = lugar;
  const livre = altura - fimDoTexto - RESPIRO;
  const reducao = Math.min(1, livre / (ALCANCE * lugar.escala + base));
  const escala = lugar.escala * reducao;
  if (escala < MENOR_ESCALA) return null;
  return { centro: altura - base * reducao, escala, reducao };
}
