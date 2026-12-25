// O único que ouve a rolagem e agenda quadros (SPEC.md, "Estrutura"). Cada parte que se move entra com
// acompanhar() e recebe daqui a posição. Em cada quadro, todas medem primeiro e só depois escrevem.
//
// Nada fica escondido por engano: o estado de espera só existe no estilo que uma parte escreve no próprio
// elemento. Sem JavaScript ele nunca é escrito. Com movimento reduzido, na impressão ou se uma parte falhar,
// soltar() o tira.
import {
  alturasDoCartao,
  amaciar,
  aparelho,
  cartao,
  ehModoDeCartao,
  type Jeito,
  palavra,
  progresso,
  type Trecho,
  trecho,
} from './contas';

export type Quadro = {
  /** A posição do desenho, em px: segue a rolagem com um pequeno atraso, e as duas param juntas. */
  y: number;
  /** A posição da rolagem de verdade, em px, para o que precisa andar colado à página. */
  rolagem: number;
  /** O tamanho da tela, em px. */
  altura: number;
  largura: number;
  /** A maior posição que a rolagem alcança, em px. */
  ultima: number;
  /** O relógio do quadro, em ms. */
  agora: number;
};

export type Parte = {
  /** Lê da página o que precisa, sem escrever. Roda no começo e quando o tamanho da tela ou da página muda. */
  medir(quadro: Quadro): void;
  /** Escreve na página, sem medir. Devolve true para pedir mais um quadro, mesmo com a rolagem parada. */
  desenhar(quadro: Quadro): boolean;
  /** Deixa tudo pronto e parado, como sem JavaScript. Com movimento reduzido, roda no lugar do desenhar. */
  soltar(quadro: Quadro): void;
};

const partes = new Set<Parte>();
const quadro: Quadro = { y: 0, rolagem: 0, altura: 0, largura: 0, ultima: 0, agora: 0 };
/** Sem movimento: a pessoa pediu menos, ou a página vai para a impressão, onde não há rolagem. */
let semMovimento: MediaQueryList | null = null;
let agendado = false;
let medidasVelhas = true;
/** Falso no primeiro quadro depois de uma pausa: o relógio do quadro anterior já não diz quanto tempo passou. */
let emSequencia = false;
/** A maior altura de tela vista nesta largura: a do celular depois que a barra do navegador some. */
let maiorAltura = 0;

/**
 * Com o zoom de pinça, a pessoa vê um pedaço da tela, e a rolagem só anda quando esse pedaço chega à borda: um
 * título sairia de vista antes de completar. Enquanto houver zoom, tudo fica pronto.
 */
const parado = () => semMovimento?.matches || (visualViewport?.scale ?? 1) > 1.01;

function pedirQuadro() {
  if (agendado) return;
  agendado = true;
  requestAnimationFrame(passar);
}

function medirDeNovo() {
  medidasVelhas = true;
  pedirQuadro();
}

/** Uma parte que falha sai do movimento e fica pronta. As outras seguem, e o erro aparece no console. */
function tentar(parte: Parte, acao: () => unknown): boolean {
  try {
    return acao() === true;
  } catch (erro) {
    reportError(erro);
    // Se ela falhar também ao soltar, o tentar de fora só a tira da lista.
    if (partes.delete(parte)) tentar(parte, () => parte.soltar(quadro));
    return false;
  }
}

function soltarTudo() {
  for (const parte of partes) tentar(parte, () => parte.soltar(quadro));
}

function medir() {
  const raiz = document.documentElement;
  if (quadro.largura !== raiz.clientWidth) maiorAltura = 0;
  maiorAltura = Math.max(maiorAltura, innerHeight);
  quadro.largura = raiz.clientWidth;
  // O clientHeight não muda quando a barra do navegador do celular some, e os elementos não pulam. Já a rolagem
  // acaba antes com a barra escondida: a conta usa a maior tela.
  quadro.altura = raiz.clientHeight;
  quadro.ultima = raiz.offsetHeight - maiorAltura;
  for (const parte of partes) tentar(parte, () => parte.medir(quadro));
}

function passar(agora: number) {
  agendado = false;
  quadro.rolagem = scrollY;
  if (medidasVelhas) {
    medidasVelhas = false;
    medir();
  }

  if (parado()) {
    quadro.y = quadro.rolagem;
    quadro.agora = agora;
    emSequencia = false;
    soltarTudo();
    return;
  }

  const segundos = emSequencia ? Math.min(0.05, (agora - quadro.agora) / 1000) : 1 / 60;
  quadro.agora = agora;
  quadro.y = amaciar(quadro.y, quadro.rolagem, segundos, quadro.altura);
  emSequencia = quadro.y !== quadro.rolagem;
  for (const parte of partes) if (tentar(parte, () => parte.desenhar(quadro))) emSequencia = true;
  if (emSequencia) pedirQuadro();
}

/** Liga a escuta na primeira parte, e não na importação: se faltar algo no navegador, o resto da página segue. */
function ligar() {
  const consulta = matchMedia('print, (prefers-reduced-motion: reduce)');
  // Fonte que chega, conversa que cresce: a altura da página muda, e os topos também.
  new ResizeObserver(medirDeNovo).observe(document.body);
  addEventListener('scroll', pedirQuadro, { passive: true });
  addEventListener('resize', medirDeNovo);
  visualViewport?.addEventListener('resize', pedirQuadro);
  addEventListener('focusin', medirDeNovo);
  // A impressão não espera o próximo quadro: solta na hora. O beforeprint cobre quem não avisa pela consulta.
  consulta.addEventListener('change', () => {
    if (consulta.matches) soltarTudo();
    medirDeNovo();
  });
  addEventListener('beforeprint', soltarTudo);
  addEventListener('afterprint', medirDeNovo);
  quadro.y = scrollY;
  semMovimento = consulta;
}

/** Põe uma parte no movimento. Devolve um jeito de pedir um quadro sem rolagem: o cursor que anda, por exemplo. */
export function acompanhar(parte: Parte): () => void {
  if (!semMovimento) ligar();
  partes.add(parte);
  medirDeNovo();
  return pedirQuadro;
}

/** O topo do elemento na página, em px. O offsetTop não conta as transformações: o movimento não muda a medida. */
function topoNaPagina(el: HTMLElement): number {
  let topo = 0;
  for (let e: Element | null = el; e instanceof HTMLElement; e = e.offsetParent) topo += e.offsetTop;
  return topo;
}

/**
 * Onde a página para quando a pessoa segue um link dela: o topo do destino, abaixo do cabeçalho e dentro do que a
 * rolagem alcança. Cada parada vale para a página inteira: numa janela alta, o link dos cases para com a conversa
 * já à vista. Onde nenhum link leva, como na rotina, cada cartão chega na sua hora.
 */
function destinosDosLinks(ultima: number): number[] {
  const cabecalho = Number.parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;
  const ids = new Set(
    [...document.querySelectorAll('a[href^="#"]')].map((a) => a.getAttribute('href')?.slice(1)),
  );
  return [...ids].flatMap((id) => {
    const destino = document.getElementById(id ?? '');
    return destino ? [Math.min(ultima, Math.max(0, topoNaPagina(destino) - cabecalho))] : [];
  });
}

/** Um elemento que chega. O que decide a hora é o topo do `medido`: numa palavra, o do título inteiro. */
type Item = {
  el: HTMLElement;
  medido: HTMLElement;
  jeito: (p: number, empilhados: boolean) => Jeito & { transformOrigin?: string; display?: string };
};

function chegada(itens: Item[], de: number, ate: number): Parte {
  let trechos: Trecho[] = [];
  let feitos: number[] = [];
  let empilhados = false;
  let solta = true;
  return {
    medir({ y, altura, ultima }) {
      empilhados = itens.every(({ el }) => el.offsetLeft === itens[0].el.offsetLeft);
      const fixas = [0, ...destinosDosLinks(ultima), ultima];
      trechos = itens.map(({ medido }, i) => {
        const paradas = [...fixas];
        // Uma resposta aumenta a conversa, uma pergunta se abre, o Tab entra no cartão: a página muda sem que a
        // pessoa role. O que já assentou, ou tem o foco do teclado, fica inteiro onde está.
        if (feitos[i] === 1 || medido.querySelector(':focus-visible')) paradas.push(y);
        return trecho(topoNaPagina(medido), de, ate, altura, paradas);
      });
      feitos = [];
    },
    desenhar({ y }) {
      solta = false;
      for (const [i, { el, jeito }] of itens.entries()) {
        const p = progresso(trechos[i], y);
        // Fora do trecho da chegada, o progresso não muda e nada é escrito.
        if (p === feitos[i]) continue;
        feitos[i] = p;
        Object.assign(el.style, jeito(p, empilhados));
      }
      return false;
    },
    soltar() {
      if (solta) return;
      feitos = [];
      for (const { el } of itens)
        Object.assign(el.style, { opacity: '', transform: '', transformOrigin: '', display: '' });
      // Só no fim: se algo acima falhar, a segunda tentativa solta o que faltou.
      solta = true;
    },
  };
}

/**
 * Envolve cada palavra num span, sem mexer nos espaços nem no que já houver dentro do título. O espaço que não
 * separa (&nbsp;) fica dentro da palavra.
 */
function separarPalavras(titulo: HTMLElement): HTMLElement[] {
  const textos: Text[] = [];
  const caminho = document.createTreeWalker(titulo, NodeFilter.SHOW_TEXT);
  while (caminho.nextNode()) textos.push(caminho.currentNode as Text);
  return textos.flatMap((texto) => {
    const pedacos = texto.data.split(/([ \t\r\n]+)/).map((pedaco) => {
      if (pedaco.trim() === '') return pedaco;
      const span = document.createElement('span');
      span.className = 'palavra';
      span.textContent = pedaco;
      return span;
    });
    texto.replaceWith(...pedacos);
    return pedacos.filter((pedaco) => pedaco instanceof HTMLElement);
  });
}

function chegadaDe(el: HTMLElement): Parte {
  const modo = el.dataset.chega ?? '';
  if (modo === 'palavras') {
    const palavras = separarPalavras(el);
    let partidas: boolean[] = [];
    const itens = palavras.map((span, i) => ({
      el: span,
      medido: el,
      // Uma caixa em linha não aceita transform. Quando o título completa, as palavras voltam a ser texto
      // corrido, e a busca na página acha a frase.
      jeito: (p: number) => ({
        ...palavra(p, i, palavras.length),
        display: p === 1 || partidas[i] ? '' : 'inline-block',
      }),
    }));
    const parte = chegada(itens, 0.92, 0.5);
    return {
      ...parte,
      medir(quadro) {
        parte.medir(quadro);
        // Numa tela estreita, a palavra com hífen invisível ocupa duas linhas, e a seguinte continua na segunda.
        // Numa caixa, a seguinte iria para a linha de baixo e pularia no fim: esta só aparece, sem subir.
        const linha = Math.min(...palavras.map((span) => span.offsetHeight));
        partidas = palavras.map((span) => span.offsetHeight > linha * 1.5);
      },
    };
  }
  if (modo === 'aparelho') return chegada([{ el, medido: el, jeito: aparelho }], 0.95, 0.4);
  if (!ehModoDeCartao(modo))
    throw new Error(`data-chega="${modo}" não existe. Veja src/movimento/rolagem.ts.`);
  const cartoes = modo === 'inclina' ? [el] : ([...el.children] as HTMLElement[]);
  const itens = cartoes.map((filho, i) => ({
    el: filho,
    medido: filho,
    jeito: (p: number, empilhados: boolean) => cartao(modo, p, i, cartoes.length, empilhados),
  }));
  const { de, ate } = alturasDoCartao(modo);
  return chegada(itens, de, ate);
}

/**
 * Liga a chegada de tudo o que está marcado no HTML com data-chega:
 * - "palavras", num título: cada palavra sobe e aparece;
 * - "cartoes", "livro" ou "escada", na lista: os filhos dela chegam girando, em leque ou em degraus;
 * - "inclina", num cartão sozinho: ele mesmo sobe inclinado e assenta;
 * - "aparelho", no celular do case em destaque: ele sobe girado e assenta reto.
 */
export function ligarChegadas() {
  for (const el of document.querySelectorAll<HTMLElement>('[data-chega]')) {
    try {
      acompanhar(chegadaDe(el));
    } catch (erro) {
      // Uma marcação errada deixa o elemento parado e pronto, e as outras chegam.
      reportError(erro);
    }
  }
}
