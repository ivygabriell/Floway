// A cena dos seis serviços (R-03, R-10): presa na tela, os nomes acendem um por vez conforme a rolagem, e o
// painel troca. Quem prende é o position: sticky do cena.css; a rolagem é sempre da pessoa.
//
// O arranjo só existe com o atributo data-cena, que este arquivo põe na seção. Sem JavaScript, com movimento
// reduzido, na impressão ou onde ela não cabe, fica a grade do secoes.css, com os seis juntos.
import type { Jeito } from './contas';
import { acompanhar, medirDeNovo, type Parte, type Quadro } from './rolagem';

const ULTIMO = 5;
/** Quanto da altura da tela cada serviço dura. O cena.css reserva seis destes: os dois números mudam juntos. */
const DURA = 0.21;
/** O trecho em que a cena fica presa, em telas. */
const TRECHO = (ULTIMO + 1) * DURA;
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

/** A seção na página e a tela, em px, num quadro. */
export type Visto = {
  topo: number;
  alto: number;
  presa: boolean;
  rolagem: number;
  altura: number;
  largura: number;
};

/**
 * Quanto rolar para quem está lendo ficar no lugar, quando a altura da seção muda: a cena é mais alta ou mais baixa
 * do que a grade, e acompanha a altura da tela. O navegador pode já ter ancorado a rolagem, no todo ou em parte (o
 * Safari só o faz quando a página cresce): a conta é sobre o que resta. Quando se sabe que ninguém rolou, toda a
 * diferença é do navegador, mesmo com a seção na altura de antes.
 */
export function desvio(antes: Visto, agora: Visto, ninguemRolou = false): number {
  // O Safari arredonda a posição durante a rolagem: menos de 1 px não é mudança, e a rolagem é da pessoa.
  const mudou = Math.abs(agora.alto - antes.alto) >= 1 || Math.abs(agora.topo - antes.topo) >= 1;
  if (!mudou && !ninguemRolou) return 0;
  const passo = (antes.rolagem - antes.topo) / antes.altura;
  if (antes.presa && agora.presa && passo > 0 && passo < TRECHO)
    return agora.topo + passo * agora.altura - agora.rolagem;
  // Com outra largura, a página inteira muda de altura, e não só a seção.
  if (antes.largura !== agora.largura) return 0;
  const fim = ({ topo, alto, rolagem }: Visto) => topo + alto - rolagem;
  return fim(antes) < antes.altura / 2 ? fim(agora) - fim(antes) : 0;
}

/**
 * Onde a cena pode existir. As medidas em em seguem a fonte do navegador: com ela grande, a tela conta como
 * menor. Lado a lado cabe em menos altura do que um embaixo do outro.
 */
const ESPACO = '(min-height: 40em), (min-width: 48em) and (min-height: 32.5em)';

const SEM_MOVIMENTO = 'print, (prefers-reduced-motion: reduce)';

/** A cena, e um jeito de pôr o arranjo dela na página sem medir nada. */
type Cena = Parte & { prender(): void };

export function cena(secao: HTMLElement, palco: HTMLElement, cabecalho: HTMLElement): Cena {
  const rotulos = secao.querySelectorAll<HTMLElement>('h2');
  const nomes = [...secao.querySelectorAll<HTMLElement>('.servicos-lista h3')];
  const paineis = [...secao.querySelectorAll<HTMLElement>('.painel')];
  const espaco = matchMedia(ESPACO);
  const papel = matchMedia('print');
  const semMovimento = matchMedia(SEM_MOVIMENTO);
  let imprimindo = false;
  let medida = { topo: 0, alto: 0, presa: false };
  let visto: Visto | null = null;
  /** A grade esteve na página só de passagem, entre dois quadros da cena, como na impressão. */
  let passouPelaGrade = false;
  let presa = false;
  /** O serviço que se vê, ou o ponto da troca entre dois. Antes de mostrar o primeiro, -1. */
  let posicao = -1;
  let antes = 0;
  let fonte = '';
  /** O tamanho de tela e de fonte em que a cena foi medida e não coube. */
  let naoCoube = '';

  // Medida com a fonte reserva, a cena pode não caber e, com a do site, caber.
  document.fonts.ready.then(() => {
    naoCoube = '';
  });

  // Antes de o rolagem.ts soltar tudo para a impressão: nem todo navegador avisa pela consulta.
  addEventListener('beforeprint', () => {
    imprimindo = true;
  });
  addEventListener('afterprint', () => {
    imprimindo = false;
  });

  const tamanho = ({ largura, altura }: Quadro) => `${largura}x${altura} ${fonte}`;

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

  /**
   * Põe de volta no lugar quem está lendo, uma vez por mudança de altura, e devolve a rolagem que fica. Até a carga
   * acabar, quem escolhe a posição é o navegador. A grade de passagem não é o que a pessoa lia: espera a cena voltar.
   */
  function acertar({ rolagem, altura, largura }: Quadro, vaiPrender = false): number {
    if (vaiPrender && visto?.presa) passouPelaGrade = true;
    const dePassagem = imprimindo || papel.matches || (vaiPrender && passouPelaGrade);
    if (dePassagem || document.readyState !== 'complete') return rolagem;
    const agora = { ...medida, rolagem, altura, largura };
    const falta = visto ? desvio(visto, agora, passouPelaGrade) : 0;
    passouPelaGrade = false;
    if (Math.abs(falta) >= 1) {
      scrollBy({ top: falta, behavior: 'instant' });
      agora.rolagem += falta;
    }
    visto = agora;
    return agora.rolagem;
  }

  function mostrar(nova: number) {
    posicao = nova;
    const n = suavizar(nova);
    for (const [i, el] of nomes.entries()) Object.assign(el.style, nome(i - n));
    for (const [i, el] of paineis.entries()) Object.assign(el.style, painel(i - n));
  }

  function prender() {
    if (presa || !espaco.matches) return;
    presa = true;
    posicao = -1;
    secao.dataset.cena = '';
    // A última medida é a da grade. Na volta da impressão, a página termina com a altura que tinha, e ninguém avisa.
    medirDeNovo();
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
    prender,
    medir(quadro) {
      const { top, height } = secao.getBoundingClientRect();
      medida = { topo: top + quadro.rolagem, alto: height, presa };
      fonte = getComputedStyle(document.documentElement).fontSize;
      if (!presa) return;
      const tela = { ...quadro, cabecalho: cabecalhoRolado() };
      if (!cabe([...rotulos, ...nomes].map(caixa), paineis.map(caixa), tela)) naoCoube = tamanho(quadro);
    },
    desenhar(quadro) {
      const cabeAqui = espaco.matches && naoCoube !== tamanho(quadro);
      const rolagem = acertar(quadro, cabeAqui && !presa);
      if (!cabeAqui) {
        desmontar();
        return false;
      }
      const { altura, agora } = quadro;
      const { topo } = medida;
      const alvo = servicoNaRolagem(rolagem, topo, altura);
      const segundos = Math.min(0.05, (agora - antes) / 1000);
      antes = agora;
      prender();
      // Fora da tela, a cena já espera no serviço certo, sem gastar quadros.
      const aVista = rolagem > topo - altura && rolagem < topo + altura * (1 + TRECHO);
      const nova = aVista && posicao >= 0 ? avancar(posicao, alvo, segundos) : alvo;
      if (nova !== posicao) mostrar(nova);
      return posicao !== alvo;
    },
    soltar(quadro) {
      const rolagem = acertar(quadro);
      // O zoom de pinça também pede tudo parado, mas trocar a cena pela grade tiraria do lugar o que a pessoa
      // está ampliando: ela fica, sem movimento, no serviço em que a rolagem está.
      const ampliada = (visualViewport?.scale ?? 1) > 1.01 && !imprimindo && !semMovimento.matches;
      if (presa && ampliada) mostrar(servicoNaRolagem(rolagem, medida.topo, quadro.altura));
      else desmontar();
    },
  };
}

/**
 * Prende a cena antes de qualquer medida da página, e antes de a carga acabar. Um endereço que já leva à conversa faz
 * o navegador rolar até ela durante a carga: se a cena mudasse a altura da página depois, ele pararia antes do título.
 */
function prenderJa(parte: Cena) {
  if (matchMedia(SEM_MOVIMENTO).matches) return;
  const raiz = document.documentElement;
  const agora = performance.now();
  try {
    parte.prender();
    const { clientWidth: largura, clientHeight: altura } = raiz;
    const quadro = { y: scrollY, rolagem: scrollY, altura, largura, ultima: 0, agora };
    // Mede já presa, e solta se não couber.
    parte.medir(quadro);
    parte.desenhar(quadro);
  } catch (erro) {
    parte.soltar({ y: scrollY, rolagem: scrollY, altura: 0, largura: 0, ultima: 0, agora });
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
