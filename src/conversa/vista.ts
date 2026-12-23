// A tela da conversa (R-06): mostra uma pergunta por vez e as respostas dadas, no lugar do link direto que vem
// no HTML. É a única parte da conversa que toca na página. O que a pessoa escreve entra só como texto (append,
// textContent e value) e fica nas variáveis daqui: fechar, recarregar ou sair da página apaga tudo.
import { type PassoDeTexto, type Recusa, type Respostas, responder } from './estado';
import { avisoDoErro, type Passo, passoDe, proximoPasso, ROTEIRO } from './roteiro';

/** A altura do campo: de uma a cinco linhas de 24 px, com 20 px de espaço interno. */
const ALTURA_DE_UMA_LINHA = 44;
const ALTURA_DE_CINCO_LINHAS = 140;
/** Onde a pergunta para quando a página precisa rolar até ela, abaixo do cabeçalho fixo. */
const ALTO_DA_PERGUNTA = 120;
/** Um toque duplo: o segundo vem até este tempo depois do primeiro, em ms, e até esta distância dele, em px. */
const TEMPO_DO_TOQUE_DUPLO = 350;
const DISTANCIA_DO_TOQUE_DUPLO = 24;

function novo<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  atributos: Record<string, string>,
  ...filhos: (Node | string)[]
): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  for (const [nome, valor] of Object.entries(atributos)) el.setAttribute(nome, valor);
  el.append(...filhos);
  return el;
}

function setaParaCima() {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('class', 'seta');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  const traco = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  traco.setAttribute('d', 'M12 19V5M6 11l6-6 6 6');
  svg.append(traco);
  return svg;
}

/** Troca o link direto do cartão pela conversa. Se a montagem falhar, o cartão fica como estava. */
export function ligarConversa(cartao: HTMLElement) {
  const direto = cartao.querySelector('.direto');
  if (!direto) return;

  let respostas: Respostas = {};
  // O que a pessoa escreveu e ainda não enviou, para não se perder quando ela muda outra resposta.
  let rascunhos: Respostas = {};

  // O segundo clique de um clique duplo cairia no que acabou de aparecer no mesmo lugar: outra opção, ou o
  // link do WhatsApp. Só o primeiro vale, desde que tenha acionado um botão ou o link: um toque no vão não conta.
  // O iPhone manda os dois com detail 1, e aí contam o tempo e o lugar. O teclado manda detail 0 e passa sempre;
  // escrever entre um clique e outro também libera o segundo.
  let ultimo: MouseEvent | null = null;
  cartao.addEventListener(
    'click',
    (evento) => {
      const perto =
        ultimo !== null &&
        evento.timeStamp - ultimo.timeStamp < TEMPO_DO_TOQUE_DUPLO &&
        Math.hypot(evento.clientX - ultimo.clientX, evento.clientY - ultimo.clientY) <
          DISTANCIA_DO_TOQUE_DUPLO;
      if (ultimo && (evento.detail > 1 || (evento.detail === 1 && perto))) {
        evento.preventDefault();
        evento.stopPropagation();
        return;
      }
      const acionou = evento.detail > 0 && (evento.target as Element).closest('button, a');
      ultimo = acionou ? evento : null;
    },
    { capture: true },
  );
  cartao.addEventListener('input', () => {
    ultimo = null;
  });

  // Ao girar o celular, o mesmo texto passa a ocupar outra quantidade de linhas.
  addEventListener('resize', ajustarCampo);

  recomecar();
  cartao.dataset.ligada = '';

  // Ao sair, o navegador pode guardar a página inteira e devolvê-la no Voltar, com as respostas. Num computador
  // compartilhado, elas apareceriam para outra pessoa: na volta, a conversa recomeça vazia.
  // Fonte: https://web.dev/articles/bfcache
  addEventListener('pageshow', (evento) => {
    if (evento.persisted) recomecar();
  });

  /** Apaga tudo e mostra a primeira pergunta. Quem estava com o foco no cartão continua nele. */
  function recomecar() {
    const focoNoCartao = cartao.contains(document.activeElement);
    respostas = {};
    rascunhos = {};
    mostrar(proximoPasso(respostas));
    if (focoNoCartao) cartao.querySelector('h3')?.focus({ preventScroll: true });
  }

  /** Monta tudo fora da página e troca de uma vez. Sem pergunta, a conversa acabou. */
  function mostrar(passo: Passo | null, mudando = false) {
    const partes: Node[] = [];
    const dadas = ROTEIRO.filter((p) => p !== passo && respostas[p.id] !== undefined);
    if (dadas.length > 0) partes.push(listaDasDadas(dadas));
    if (passo) partes.push(perguntaDe(passo, mudando));
    // Provisório: a issue #10 põe aqui a conferência da mensagem. O link não leva nenhuma resposta.
    else if (direto) partes.push(direto);

    cartao.replaceChildren(...partes);
    ajustarCampo();
  }

  function ajustarCampo() {
    const campo = cartao.querySelector('textarea');
    // Vazio, o campo já tem a altura do CSS: a primeira montagem não depende de medir a página.
    if (campo?.value) ajustarAltura(campo);
  }

  /** Mostra o próximo passo e leva o foco ao título dele, para o leitor de tela o ler. */
  function seguirPara(passo: Passo | null, mudando = false) {
    mostrar(passo, mudando);
    const titulo = cartao.querySelector('h3');
    if (!titulo) return;
    titulo.focus({ preventScroll: true });
    // A página só rola se a pergunta ou o fim do cartão ficou fora da tela, e só o que falta. O modo, suave ou
    // direto, é o do CSS da página, que respeita o movimento reduzido.
    const alto = titulo.getBoundingClientRect().top;
    const fim = cartao.getBoundingClientRect().bottom;
    const falta = alto - ALTO_DA_PERGUNTA;
    if (falta < 0) scrollBy({ top: falta });
    else if (fim > innerHeight) scrollBy({ top: Math.min(fim - innerHeight + 24, falta) });
  }

  function guardar(id: PassoDeTexto, novas: Respostas) {
    respostas = novas;
    delete rascunhos[id];
    seguirPara(proximoPasso(respostas));
  }

  function listaDasDadas(dadas: Passo[]) {
    // O role repete o da lista: o Safari o tira de uma lista sem marcador.
    return novo(
      'ol',
      { class: 'dadas', role: 'list', 'aria-label': 'As suas respostas' },
      ...dadas.map((p) => {
        const mudar = novo(
          'button',
          { type: 'button', class: 'botao texto', 'aria-label': `Mudar resposta: ${p.rotulo}` },
          'Mudar resposta',
        );
        mudar.addEventListener('click', () => seguirPara(passoDe(p.id), true));
        return novo('li', {}, novo('span', { class: 'balao azul' }, respostas[p.id] ?? ''), mudar);
      }),
    );
  }

  function perguntaDe(passo: Passo, mudando: boolean) {
    const partes = [
      novo('p', { class: 'rotulo' }, 'Floway'),
      novo('h3', { id: 'conversa-pergunta', tabindex: '-1' }, passo.pergunta),
    ];
    if (passo.opcoes.length > 0) partes.push(opcoesDe(passo, mudando));
    return novo('div', { class: 'pergunta' }, ...partes, campoDe(passo));
  }

  function opcoesDe(passo: Passo, mudando: boolean) {
    return novo(
      'div',
      { class: 'chips', role: 'group', 'aria-labelledby': 'conversa-pergunta' },
      ...passo.opcoes.map((opcao) => {
        const chip = novo('button', { type: 'button', class: 'chip' }, opcao);
        // Só ao mudar: diz qual é a resposta de agora.
        if (mudando) chip.setAttribute('aria-pressed', String(respostas[passo.id] === opcao));
        chip.addEventListener('click', () => guardar(passo.id, { ...respostas, [passo.id]: opcao }));
        return chip;
      }),
    );
  }

  function campoDe(passo: Passo) {
    // No toque, o Enter do teclado quebra a linha, quem envia é o botão, e a ajuda não aparece.
    const toque = matchMedia('(pointer: coarse)').matches;
    const campo = novo('textarea', {
      id: 'conversa-resposta',
      rows: '1',
      // O corretor avançado e as sugestões de alguns navegadores mandam o que se escreve ao fornecedor deles.
      spellcheck: 'false',
      writingsuggestions: 'false',
      'aria-describedby': toque ? 'conversa-aviso' : 'conversa-aviso conversa-ajuda',
    });
    const dada = respostas[passo.id] ?? '';
    campo.value = rascunhos[passo.id] ?? (passo.opcoes.includes(dada) ? '' : dada);
    // Vazio, o campo diz ao navegador que dado ele pode sugerir. Com algo escrito, "off": senão o Firefox
    // guarda o texto em disco, para restaurar a sessão (SessionStoreUtils.cpp, no código dele).
    const autocompletar = () =>
      campo.setAttribute('autocomplete', campo.value === '' ? passo.autocompletar : 'off');

    const aviso = novo('p', { id: 'conversa-aviso', class: 'aviso', role: 'alert' });
    const formulario = novo(
      'form',
      { class: 'campo', novalidate: '' },
      novo('label', { for: 'conversa-resposta' }, 'Escreva a sua resposta'),
      novo(
        'div',
        { class: 'caixa' },
        campo,
        novo('button', { class: 'enviar', 'aria-label': 'Enviar resposta' }, setaParaCima()),
      ),
      aviso,
    );
    if (!toque)
      formulario.append(
        novo('p', { id: 'conversa-ajuda', class: 'ajuda' }, 'Enter envia. Shift + Enter quebra a linha.'),
      );

    let avisado: Recusa['erro'] | null = null;
    const avisar = (recusa: Recusa | null) => {
      // Se o aviso é o mesmo e só a conta muda, a tela atualiza e o leitor não repete a cada tecla.
      aviso.setAttribute('aria-live', recusa !== null && recusa.erro === avisado ? 'off' : 'assertive');
      avisado = recusa?.erro ?? null;
      aviso.textContent = recusa ? avisoDoErro(passo, recusa) : '';
      if (recusa) campo.setAttribute('aria-invalid', 'true');
      else campo.removeAttribute('aria-invalid');
    };

    const conferirTamanho = () => {
      autocompletar();
      const r = responder(respostas, passo.id, campo.value);
      avisar(!r.ok && r.erro === 'longa' ? r : null);
    };
    // Um rascunho que voltou ao campo pode já passar do limite.
    conferirTamanho();

    campo.addEventListener('input', () => {
      ajustarAltura(campo);
      rascunhos[passo.id] = campo.value;
      conferirTamanho();
    });

    campo.addEventListener('keydown', (evento) => {
      // O Enter que confirma um acento ou uma palavra em composição não envia. No Safari ele chega depois do
      // fim da composição, com o código 229 (https://www.w3.org/TR/uievents/#determine-keydown-keyup-keyCode).
      const compondo = evento.isComposing || evento.keyCode === 229;
      if (evento.key !== 'Enter' || evento.shiftKey || compondo || toque) return;
      evento.preventDefault();
      // Segurar o Enter não envia de novo: o aviso seria lido a cada repetição.
      if (!evento.repeat) formulario.requestSubmit();
    });

    formulario.addEventListener('submit', (evento) => {
      evento.preventDefault();
      const r = responder(respostas, passo.id, campo.value);
      if (r.ok) return guardar(passo.id, r.respostas);
      // O aviso é lido uma vez, pelo role="alert": o foco fica onde está, senão o campo o leria de novo, e no
      // celular o teclado abriria por cima das opções.
      avisar(null);
      avisar(r);
      // O aviso pode nascer fora da tela, e o envio pareceria não funcionar. A página rola só o que falta, abaixo
      // do cabeçalho (scroll-padding) e na parte que o teclado deixa à vista. O modo é o do CSS da página.
      aviso.scrollIntoView({ block: 'nearest' });
    });

    return formulario;
  }
}

/** O campo cresce com o texto, até cinco linhas, e depois rola por dentro. */
function ajustarAltura(campo: HTMLTextAreaElement) {
  campo.style.height = `${ALTURA_DE_UMA_LINHA}px`;
  campo.style.height = `${Math.min(ALTURA_DE_CINCO_LINHAS, campo.scrollHeight)}px`;
}
