// A cena dos seis serviços (R-03, R-10): presa na tela, os nomes acendem um por vez conforme a rolagem, e o
// painel troca. Quem prende é o position: sticky do cena.css; a rolagem é sempre da pessoa.
//
// O arranjo só existe com o atributo data-cena, que este arquivo põe na seção. Sem JavaScript, com movimento
// reduzido, na impressão ou onde ela não cabe, fica a grade do secoes.css, com os seis juntos.
import type { Jeito } from './contas';
import { acompanhar, type Parte, type Quadro } from './rolagem';

const ULTIMO = 5;
/** Quanto da altura da tela cada serviço dura. O cena.css reserva seis destes: os dois números mudam juntos. */
const DURA = 0.21;
/** O tempo da troca entre vizinhos, em segundos. */
const TROCA = 0.35;

const entre = (minimo: number, maximo: number, valor: number) => Math.min(maximo, Math.max(minimo, valor));
const curto = (valor: number) => Math.round(valor * 1000) / 1000;

/** O serviço que a posição da rolagem escolhe, de 0 a 5. O topo é o da seção na página, em px. */
export function servicoNaRolagem(rolagem: number, topo: number, tela: number): number {
  return entre(0, ULTIMO, Math.floor((rolagem - topo) / (tela * DURA)));
}

/**
 * Um passo da troca. A rolagem só escolhe o serviço; a troca termina sozinha, e por isso a página parada nunca
 * mostra dois pela metade. Quem rola vários de uma vez os vê passar mais depressa.
 */
export function avancar(atual: number, alvo: number, segundos: number): number {
  const falta = alvo - atual;
  const anda = (Math.max(1, Math.abs(falta)) * segundos) / TROCA;
  return Math.abs(falta) <= anda ? alvo : atual + Math.sign(falta) * anda;
}

/** Entre dois serviços, o movimento começa e termina suave. */
function suavizar(posicao: number): number {
  const x = posicao % 1;
  return Math.floor(posicao) + x * x * (3 - 2 * x);
}

/** O jeito de um nome. A distância é a dele até o serviço aceso: 0 é o escolhido, 1 é o vizinho de baixo. */
export function nome(distancia: number): Jeito {
  const aceso = 1 - Math.min(1, Math.abs(distancia));
  return {
    opacity: String(curto(0.62 + 0.38 * aceso)),
    transform: `translateX(${curto(14 * aceso)}px) scale(${curto(0.94 + 0.06 * aceso)})`,
  };
}

/**
 * O jeito de um painel: gira em torno de um eixo 190 px atrás dele, com uma inclinação de 9° que some no
 * último quarto da troca: o escolhido assenta reto. Os outros ficam transparentes, e não escondidos: o leitor de tela
 * continua lendo os seis.
 */
export function painel(distancia: number): Jeito & { zIndex: string } {
  const d = entre(-1, 1, distancia);
  const longe = Math.abs(d);
  const giro = `rotateY(${curto(-9 * Math.min(1, longe * 4))}deg) translateZ(-190px) rotateX(${curto(-40 * d)}deg) translateZ(190px)`;
  return {
    opacity: String(curto(entre(0, 1, 1.5 - 2.6 * longe))),
    transform: longe === 0 ? 'none' : giro,
    zIndex: longe < 0.5 ? '1' : '0',
  };
}

/** O espaço em cima e embaixo do cabeçalho rolado, em px, como no secoes.css. */
const ESPACO_DO_CABECALHO = 8;

/** Uma caixa na tela, com a cena presa, em px. */
export type Caixa = { cima: number; baixo: number; esquerda: number; direita: number };
/** A tela, em px. O que fica atrás do cabeçalho não conta como visto. */
type Tela = { largura: number; altura: number; cabecalho: number };

/** Se tudo fica dentro da tela, abaixo do cabeçalho, e nenhum painel cobre um texto da lista. */
export function cabe(textos: Caixa[], paineis: Caixa[], tela: Tela): boolean {
  const dentro = (c: Caixa) =>
    c.cima >= tela.cabecalho && c.baixo <= tela.altura && c.esquerda >= 0 && c.direita <= tela.largura;
  const separados = (texto: Caixa, painel: Caixa) =>
    texto.baixo <= painel.cima || texto.direita <= painel.esquerda;
  return [...textos, ...paineis].every(dentro) && textos.every((t) => paineis.every((p) => separados(t, p)));
}

/**
 * Onde a cena pode existir. As medidas em em seguem a fonte do navegador: com ela grande, a tela conta como
 * menor. Lado a lado cabe em menos altura do que um embaixo do outro.
 */
const ESPACO = '(min-height: 40em), (min-width: 48em) and (min-height: 32.5em)';

export function cena(secao: HTMLElement, palco: HTMLElement, cabecalho: HTMLElement): Parte {
  const rotulos = secao.querySelectorAll<HTMLElement>('h2');
  const nomes = [...secao.querySelectorAll<HTMLElement>('.servicos-lista h3')];
  const paineis = [...secao.querySelectorAll<HTMLElement>('.painel')];
  const espaco = matchMedia(ESPACO);
  let topo = 0;
  let presa = false;
  let posicao = 0;
  let antes = 0;
  /** O tamanho de tela em que a cena foi medida e não coube. */
  let naoCoube = '';

  // Medida com a fonte reserva, a cena pode não caber e, com a do site, caber.
  document.fonts.ready.then(() => {
    naoCoube = '';
  });

  const tamanho = ({ largura, altura }: Quadro) => `${largura}x${altura}`;

  /** As medidas não contam as transformações: valem para os seis, no meio da troca ou não. */
  const caixa = (el: HTMLElement): Caixa => ({
    cima: el.offsetTop,
    baixo: el.offsetTop + el.offsetHeight,
    esquerda: palco.offsetLeft + el.offsetLeft,
    direita: palco.offsetLeft + el.offsetLeft + el.offsetWidth,
  });

  /**
   * A altura do cabeçalho rolado, que é como ele está na cena. A medida pode acontecer no topo da página ou no meio
   * da transição, com outro espaço interno: vale o conteúdo dele, que cresce com a fonte do navegador.
   */
  function cabecalhoRolado(): number {
    const { paddingTop, paddingBottom } = getComputedStyle(cabecalho);
    const espaco = Number.parseFloat(paddingTop) + Number.parseFloat(paddingBottom);
    return cabecalho.offsetHeight - espaco + 2 * ESPACO_DO_CABECALHO;
  }

  function mostrar(nova: number) {
    posicao = nova;
    const n = suavizar(nova);
    for (const [i, el] of nomes.entries()) Object.assign(el.style, nome(i - n));
    for (const [i, el] of paineis.entries()) Object.assign(el.style, painel(i - n));
  }

  function desmontar() {
    if (!presa) return;
    delete secao.dataset.cena;
    for (const el of [...nomes, ...paineis])
      Object.assign(el.style, { opacity: '', transform: '', zIndex: '' });
    // Só no fim: se algo acima falhar, a segunda tentativa solta o que faltou.
    presa = false;
  }

  return {
    medir(quadro) {
      topo = secao.getBoundingClientRect().top + quadro.rolagem;
      if (!presa) return;
      const tela = { ...quadro, cabecalho: cabecalhoRolado() };
      if (!cabe([...rotulos, ...nomes].map(caixa), paineis.map(caixa), tela)) naoCoube = tamanho(quadro);
    },
    desenhar(quadro) {
      if (!espaco.matches || naoCoube === tamanho(quadro)) {
        desmontar();
        return false;
      }
      const { rolagem, altura, agora } = quadro;
      const alvo = servicoNaRolagem(rolagem, topo, altura);
      const segundos = Math.min(0.05, (agora - antes) / 1000);
      antes = agora;
      if (!presa) {
        presa = true;
        secao.dataset.cena = '';
        mostrar(alvo);
      }
      // Fora da tela, a cena já espera no serviço certo, sem gastar quadros.
      const aVista = rolagem > topo - altura && rolagem < topo + altura * (1 + (ULTIMO + 1) * DURA);
      const nova = aVista ? avancar(posicao, alvo, segundos) : alvo;
      if (nova !== posicao) mostrar(nova);
      return posicao !== alvo;
    },
    soltar({ rolagem, altura }) {
      // O zoom de pinça também pede tudo parado, mas trocar a cena pela grade tiraria do lugar o que a pessoa
      // está ampliando: ela fica, sem movimento, no serviço em que a rolagem está.
      if (presa && (visualViewport?.scale ?? 1) > 1.01) mostrar(servicoNaRolagem(rolagem, topo, altura));
      else desmontar();
    },
  };
}

/**
 * Prende a cena antes do primeiro quadro, que pode vir depois da carga da página. Um endereço que já leva à conversa
 * faz o navegador rolar até ela durante a carga: se a cena crescesse depois, a rolagem pararia antes do título.
 */
function prenderJa(parte: Parte) {
  if (matchMedia('print, (prefers-reduced-motion: reduce)').matches) return;
  const { clientWidth: largura, clientHeight: altura } = document.documentElement;
  const quadro = { y: scrollY, rolagem: scrollY, altura, largura, ultima: 0, agora: performance.now() };
  try {
    // Na primeira volta, prende. Na segunda, mede já presa, e solta se não couber.
    for (let volta = 0; volta < 2; volta++) {
      parte.medir(quadro);
      parte.desenhar(quadro);
    }
  } catch (erro) {
    parte.soltar(quadro);
    throw erro;
  }
}

/** Liga a cena dos serviços. Se não der, fica a grade, e o resto da página segue. */
export function ligarCena() {
  const secao = document.querySelector<HTMLElement>('.servicos');
  const palco = secao?.querySelector<HTMLElement>('.miolo');
  const cabecalho = document.querySelector<HTMLElement>('.cabecalho');
  if (!secao || !palco || !cabecalho) return;
  try {
    const parte = cena(secao, palco, cabecalho);
    // Se falhar aqui, a cena nem entra no movimento.
    prenderJa(parte);
    acompanhar(parte);
  } catch (erro) {
    reportError(erro);
  }
}
