// Liga as partes da página. Marca que o JavaScript rodou: só então os estados que dependem da rolagem
// existem, e sem ele tudo aparece pronto.
import { ligarConversa } from './conversa/vista';
import { ligarAnel } from './movimento/anel';
import { fluxo } from './movimento/fluxo';
import { ligarRede } from './movimento/rede';
import { acompanhar, ligarChegadas } from './movimento/rolagem';

document.documentElement.dataset.js = 'ligado';

const cabecalho = document.querySelector<HTMLElement>('.cabecalho');
const marco = document.querySelector('.abertura-marco');
const acoesDaAbertura = document.querySelector('.abertura-acoes');
const conversa = document.querySelector('#conversa');
const tituloDaConversa = document.querySelector<HTMLElement>('#t-conversa');

/** O cabeçalho rolado com a fonte normal, em px: o conteúdo e 8 px em cima e embaixo, como no secoes.css. */
const CABECALHO_ROLADO = 60;
const ESPACO_DO_CABECALHO_ROLADO = 16;

if (cabecalho && marco && acoesDaAbertura && conversa) {
  // R-09: rolou mais de 24 px, o marco do topo sai da tela e o cabeçalho vira vidro. Com o quadro lento, o
  // aviso pode trazer várias entradas, da mais velha à mais nova: vale a última.
  new IntersectionObserver((entradas) => {
    const atual = entradas[entradas.length - 1];
    cabecalho.dataset.rolado = atual.isIntersecting ? 'nao' : 'sim';
  }).observe(marco);

  // R-09: o chamado do cabeçalho some enquanto os da abertura estão à vista e enquanto a pessoa está na
  // conversa: o título dela à vista, ou ela ocupando a metade de cima da tela, quando o título já passou.
  const visto = new Map<Element, boolean>();
  const mostrarChamado = (entradas: IntersectionObserverEntry[]) => {
    // Da mais velha à mais nova: a última de cada alvo é a que fica.
    for (const e of entradas) visto.set(e.target, e.isIntersecting);
    const escondido = [...visto.values()].some(Boolean);
    cabecalho.dataset.chamado = escondido ? 'escondido' : 'visivel';
  };
  // O que fica atrás do cabeçalho não conta como visto.
  let altura = CABECALHO_ROLADO;
  let observadores: IntersectionObserver[] = [];
  const observar = () => {
    for (const o of observadores) o.disconnect();
    const naTela = new IntersectionObserver(mostrarChamado, { rootMargin: `-${altura}px 0px 0px 0px` });
    naTela.observe(acoesDaAbertura);
    if (tituloDaConversa) naTela.observe(tituloDaConversa);
    const naMetade = new IntersectionObserver(mostrarChamado, { rootMargin: `-${altura}px 0px -50% 0px` });
    naMetade.observe(conversa);
    observadores = [naTela, naMetade];
  };
  observar();
  // R-13: com a fonte do navegador maior, o cabeçalho cresce. A medida é a do conteúdo, que não muda enquanto o
  // espaço em volta dele se anima ao rolar. Com a fonte normal, dá os mesmos 60 px, e nada se refaz.
  if ('ResizeObserver' in window)
    new ResizeObserver(([{ contentRect }]) => {
      const nova = Math.round(contentRect.height) + ESPACO_DO_CABECALHO_ROLADO;
      if (nova === altura) return;
      altura = nova;
      observar();
    }).observe(cabecalho);
}

// R-09: chegar à conversa por qualquer chamado leva o foco do teclado ao título dela. O link navega até a
// seção, e o navegador tira o foco de quem não é o destino: por isso o foco vem logo depois, numa tarefa
// própria, e sem rolar, para a rolagem suave do link seguir. Com Cmd, Ctrl, Shift ou Alt, o clique abre o
// destino em outro lugar (aba, janela ou download), e esta aba fica como está.
if (tituloDaConversa) {
  for (const chamado of document.querySelectorAll<HTMLAnchorElement>('a[href="#conversa"]'))
    chamado.addEventListener('click', (evento) => {
      if (evento.metaKey || evento.ctrlKey || evento.shiftKey || evento.altKey || evento.button !== 0) return;
      setTimeout(() => tituloDaConversa.focus({ preventScroll: true }));
    });
}

// R-06: a conversa entra no lugar do link direto. Se a montagem falhar, o cabeçalho já está ligado, e o link
// direto continua lá.
const cartaoDaConversa = document.querySelector<HTMLElement>('#conversa .chat');
if (cartaoDaConversa) ligarConversa(cartaoDaConversa);

// R-10: o movimento fica por último. Se ele não ligar, a página já funciona inteira, parada e pronta.
ligarChegadas();

// R-12: "em fluxo.", no rodapé, se completa no fim da rolagem.
const palavraDoRodape = document.querySelector<HTMLElement>('.rodape-fluxo');
if (palavraDoRodape) acompanhar(fluxo(palavraDoRodape));

// R-01 e R-10: o anel da abertura.
ligarAnel();

// R-10: a rede de luz, que é enfeite, espera a primeira imagem da página: compilar o desenho não atrasa o título.
const telaDaRede = document.querySelector<HTMLCanvasElement>('.rede-de-luz');
if (telaDaRede) requestAnimationFrame(() => setTimeout(() => ligarRede(telaDaRede)));
