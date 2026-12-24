// O anel da abertura (R-01, R-10): dez cartões curvos em volta da rede de luz, e os dois cartões soltos do
// computador. Ele monta as camadas a partir do <template id="anel"> e entra no acompanhar().
//
// Ao abrir, o anel dá um giro curto e desacelera até parar. Depois, só anda com a rolagem: o que se move sozinho
// por mais de 5 segundos ao lado de texto precisaria de um botão de pausa (WCAG 2.2.2), que a tela aprovada não tem.
//
// Cada cartão é cortado em tiras retas, e cada tira mostra o seu pedaço do cartão. O anel existe duas vezes: na
// camada da frente aparecem as tiras viradas para quem olha, e na de trás, o avesso das que estão do outro lado.
// A rede passa entre as duas. A cada quadro só mudam o transform e a opacity de poucos elementos, nunca os das
// tiras. Fora da tela, as camadas saem com hidden. Parado ou fora da tela, nenhum quadro é pedido.
import {
  andamentoDaEntrada,
  type CartaoCurvo,
  encaixe,
  type Fatia,
  fatiasDaFrente,
  fatiasDeTras,
  opacidadeDoAnel,
  opacidadeDosSoltos,
  poseDoAnel,
  poseDoSolto,
} from './contas-do-anel';
import { acompanhar, type Quadro } from './rolagem';

/** Os serviços são mais largos e baixos; as telas de exemplo, mais estreitas e altas. */
function medidasDo(cartao: HTMLElement): CartaoCurvo {
  const { fila, angulo } = cartao.dataset;
  const servico = cartao.classList.contains('anel-servico');
  return {
    angulo: Number(angulo),
    meio: fila === 'cima' ? -60 : 50,
    arco: servico ? 50 : 34,
    altura: servico ? 84 : 110,
  };
}

function tira(fatia: Fatia, { meio, altura }: CartaoCurvo, conteudo: HTMLElement): HTMLElement {
  const el = document.createElement('div');
  el.className = 'anel-fatia';
  Object.assign(el.style, {
    top: `${meio - altura / 2}px`,
    left: `${-fatia.largura / 2}px`,
    width: `${fatia.largura}px`,
    height: `${altura}px`,
    transform: `rotateY(${fatia.angulo}deg) translateZ(${fatia.profundidade}px)`,
  });
  Object.assign(conteudo.style, { left: `${fatia.recuo}px`, width: `${fatia.larguraDoCartao}px` });
  el.append(conteudo);
  return el;
}

function avesso(): HTMLElement {
  const el = document.createElement('div');
  el.className = 'anel-avesso';
  return el;
}

function preencherDias(mes: HTMLElement) {
  for (let dia = 0; dia < Number(mes.dataset.dias); dia++) {
    const el = document.createElement('i');
    if (dia === Number(mes.dataset.marcado)) el.className = 'anel-dia-marcado';
    mes.append(el);
  }
}

/** Troca os cartões inteiros do modelo pelas tiras, na frente e atrás. */
function montar(desenho: DocumentFragment) {
  for (const mes of desenho.querySelectorAll<HTMLElement>('.anel-dias')) preencherDias(mes);
  const [atras, frente] = desenho.querySelectorAll('.anel-giro');
  for (const cartao of frente.querySelectorAll<HTMLElement>('.anel-cartao')) {
    const medidas = medidasDo(cartao);
    const copia = () => cartao.cloneNode(true) as HTMLElement;
    cartao.replaceWith(...fatiasDaFrente(medidas).map((f) => tira(f, medidas, copia())));
    atras.append(...fatiasDeTras(medidas).map((f) => tira(f, medidas, avesso())));
  }
}

export function ligarAnel() {
  const modelo = document.querySelector<HTMLTemplateElement>('#anel');
  const abertura = modelo?.closest<HTMLElement>('.abertura');
  const texto = abertura?.querySelector<HTMLElement>('.abertura-texto');
  if (!modelo || !abertura || !texto) return;

  const desenho = document.importNode(modelo.content, true);
  montar(desenho);
  const todos = (seletor: string) => [...desenho.querySelectorAll<HTMLElement>(seletor)];
  const camadas = todos('.anel-camada');
  const lugares = todos('.anel-lugar');
  const giros = todos('.anel-giro');
  const [soltos] = todos('.anel-soltos');
  const [esquerdo] = todos('.anel-solto-esquerdo');
  const [direito] = todos('.anel-solto-direito');
  // Até a primeira medida, não se sabe se o anel cabe.
  for (const camada of camadas) camada.hidden = true;
  abertura.append(desenho);

  let altura = 1;
  let lugar: ReturnType<typeof encaixe> = null;
  // A entrada conta pelo relógio desde o primeiro quadro, uma vez por visita: quem sai da aba ou da abertura e volta
  // não a vê recomeçar.
  let comecoDaEntrada: number | null = null;
  let entrada = 0;

  function escrever(saida: number) {
    const some = lugar === null || saida >= 1;
    for (const camada of camadas) if (camada.hidden !== some) camada.hidden = some;
    if (!lugar || some) return;
    const { centro, escala } = lugar;
    for (const el of lugares) {
      el.style.transform = `translateY(${centro}px) scale(${escala})`;
      el.style.opacity = opacidadeDoAnel(saida);
    }
    for (const el of giros) el.style.transform = poseDoAnel(saida, entrada);
    soltos.style.opacity = opacidadeDosSoltos(saida);
    esquerdo.style.transform = poseDoSolto('esquerdo', saida);
    direito.style.transform = poseDoSolto('direito', saida);
  }

  acompanhar({
    medir() {
      const estilo = getComputedStyle(abertura);
      altura = abertura.offsetHeight;
      lugar = encaixe({
        altura,
        fimDoTexto: texto.offsetTop + texto.offsetHeight,
        escala: Number(estilo.getPropertyValue('--anel-escala')),
        base: Number(estilo.getPropertyValue('--anel-base')),
      });
    },
    desenhar({ y, agora }: Quadro) {
      const saida = Math.min(1, Math.max(0, y / altura));
      comecoDaEntrada ??= agora;
      if (entrada < 1) entrada = andamentoDaEntrada(agora - comecoDaEntrada);
      escrever(saida);
      return entrada < 1 && lugar !== null && saida < 1;
    },
    // Na pose da tela aprovada. Quem pediu menos movimento não vê a entrada nem se mudar de ideia depois.
    soltar() {
      entrada = 1;
      escrever(0);
    },
  });
}
