// Liga as partes da página. Marca que o JavaScript rodou: só então os estados que dependem da rolagem
// existem, e sem ele tudo aparece pronto. As seções que se animam entram nas próximas tarefas do plano.
document.documentElement.dataset.js = 'ligado';

const cabecalho = document.querySelector<HTMLElement>('.cabecalho');
const marco = document.querySelector('.abertura-marco');
const acoesDaAbertura = document.querySelector('.abertura-acoes');
const conversa = document.querySelector('#conversa');
const tituloDaConversa = document.querySelector<HTMLElement>('#t-conversa');

// O cabeçalho rolado tem 60 px: o que fica atrás dele não conta como visto.
const ATRAS_DO_CABECALHO = '-60px 0px 0px 0px';

if (cabecalho && marco && acoesDaAbertura && conversa) {
  // R-09: rolou mais de 24 px, o marco do topo sai da tela e o cabeçalho vira vidro.
  new IntersectionObserver(([marcador]) => {
    cabecalho.dataset.rolado = marcador.isIntersecting ? 'nao' : 'sim';
  }).observe(marco);

  // R-09: o chamado do cabeçalho some enquanto os da abertura estão à vista e enquanto a pessoa está na
  // conversa: o título dela à vista, ou ela ocupando a metade de cima da tela, quando o título já passou.
  const visto = new Map<Element, boolean>();
  const mostrarChamado = (entradas: IntersectionObserverEntry[]) => {
    for (const e of entradas) visto.set(e.target, e.isIntersecting);
    const escondido = [...visto.values()].some(Boolean);
    cabecalho.dataset.chamado = escondido ? 'escondido' : 'visivel';
  };
  const naTela = new IntersectionObserver(mostrarChamado, { rootMargin: ATRAS_DO_CABECALHO });
  naTela.observe(acoesDaAbertura);
  if (tituloDaConversa) naTela.observe(tituloDaConversa);
  new IntersectionObserver(mostrarChamado, { rootMargin: '-60px 0px -50% 0px' }).observe(conversa);
}

// R-09: chegar à conversa por qualquer chamado leva o foco do teclado ao título dela. O link navega até a
// seção, e o navegador tira o foco de quem não é o destino: por isso o foco vem logo depois, numa tarefa
// própria, e sem rolar, para a rolagem suave do link seguir.
if (tituloDaConversa) {
  for (const chamado of document.querySelectorAll('a[href="#conversa"]'))
    chamado.addEventListener('click', () => {
      setTimeout(() => tituloDaConversa.focus({ preventScroll: true }));
    });
}
