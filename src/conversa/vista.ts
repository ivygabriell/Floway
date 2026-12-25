// A tela da conversa (R-06, R-07 e R-08): mostra uma pergunta por vez e as respostas dadas e, no fim, a mensagem para
// conferir, no lugar do link direto que vem no HTML. É a única parte da conversa que toca na página. O que a
// pessoa escreve entra só como texto (append, textContent e value) e fica nas variáveis daqui. Fechar ou
// recarregar a página apaga tudo. Sair dela, não: o navegador pode guardá-la inteira, e quem apaga é a volta, no
// pageshow. As respostas só saem daqui pelo toque em "Abrir no WhatsApp" ou em "Copiar mensagem".
import { moverFoco, mudarMes, ondeComeca, semanasDoMes } from './calendario';
import { type Dia, diaPorExtenso, hojeNoAparelho, mesEAno, podeEscolher } from './datas';
import { type PassoDeTexto, type Preferencia, type Recusa, type Respostas, responder } from './estado';
import { enderecoDoWhatsapp, montarMensagem, respostaEmTexto } from './mensagem';
import {
  avisoDoErro,
  DIA_VENCIDO,
  type Passo,
  type PassoDoDia,
  type PassoEscrito,
  PERIODOS,
  passoDe,
  proximoPasso,
  ROTEIRO,
  SO_PREFERENCIA,
} from './roteiro';

/** A altura do campo: de uma a cinco linhas, com 20 px de espaço interno. */
const ESPACO_DO_CAMPO = 20;
const LINHAS_DO_CAMPO = 5;
/** Onde a pergunta para quando a página precisa rolar até ela, abaixo do cabeçalho fixo. */
const ALTO_DA_PERGUNTA = 120;
/** Um toque duplo: o segundo vem até este tempo depois do primeiro, em ms, e até esta distância dele, em px. */
const TEMPO_DO_TOQUE_DUPLO = 350;
const DISTANCIA_DO_TOQUE_DUPLO = 24;
/** Quanto o recado da cópia fica vazio antes de voltar, em ms: alguns quadros, para a mudança ser percebida. */
const TEMPO_DO_RECADO_VAZIO = 100;
const SEM_ESCOLHA: Preferencia = { dia: null, periodo: null };
const DIAS_DA_SEMANA = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];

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

const PARA_CIMA = 'M12 19V5M6 11l6-6 6 6';
const PARA_A_DIREITA = 'M5 12h14M13 6l6 6-6 6';
const PARA_A_ESQUERDA = 'M19 12H5M11 6l-6 6 6 6';

function seta(desenho: string) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('class', 'seta');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  const traco = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  traco.setAttribute('d', desenho);
  svg.append(traco);
  return svg;
}

/** A página pode ficar aberta de um dia para o outro: o dia de hoje é lido a cada toque. */
const hojeAgora = () => hojeNoAparelho(new Date());
const venceu = (p: Preferencia | undefined) => Boolean(p?.dia && !podeEscolher(p.dia, hojeAgora()));

/** Troca o link direto do cartão pela conversa. Se a montagem falhar, o cartão fica como estava. */
export function ligarConversa(cartao: HTMLElement) {
  if (!cartao.querySelector('.direto')) return;

  let respostas: Respostas = {};
  // O que a pessoa escreveu e ainda não enviou, para não se perder quando ela muda outra resposta.
  let rascunhos: Partial<Record<PassoDeTexto, string>> = {};
  // O calendário como a pessoa o deixou, também antes de ela seguir.
  let escolha = SEM_ESCOLHA;

  // O segundo clique de um clique duplo cairia no que acabou de aparecer no mesmo lugar: outra opção, ou o
  // link do WhatsApp. Só o primeiro vale, desde que tenha acionado um botão ou o link: um toque no vão não conta.
  // O iPhone manda os dois com detail 1, e aí contam o tempo e o lugar. O teclado manda detail 0 e passa sempre;
  // escrever entre um clique e outro também libera o segundo. O clique barrado conta como o último: um terceiro,
  // logo depois dele, ainda é da mesma sequência. Na seta do mês, os dois valem: ela fica no lugar, e quem toca
  // duas vezes quer andar dois meses.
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
        const seta = (evento.target as Element).closest('.seta-do-mes');
        const naMesmaSeta = seta?.contains(ultimo.target as Node) ?? false;
        ultimo = evento;
        if (naMesmaSeta) return;
        evento.preventDefault();
        evento.stopPropagation();
        return;
      }
      const acionou = evento.detail > 0 && (evento.target as Element).closest('button, a, [data-dia]');
      ultimo = acionou ? evento : null;
    },
    { capture: true },
  );
  cartao.addEventListener('input', () => {
    ultimo = null;
  });

  // Ao girar o celular, o mesmo texto passa a ocupar outra quantidade de linhas. Só a largura muda isso: quando a
  // barra do navegador some, só a altura muda, e medir de novo encolheria o campo e faria a página saltar.
  let largura = document.documentElement.clientWidth;
  addEventListener('resize', () => {
    if (document.documentElement.clientWidth === largura) return;
    largura = document.documentElement.clientWidth;
    ajustarCampo();
  });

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
    escolha = SEM_ESCOLHA;
    mostrar(proximoPasso(respostas));
    if (focoNoCartao) cartao.querySelector('h3')?.focus({ preventScroll: true });
  }

  /** Monta tudo fora da página e troca de uma vez. Sem pergunta, a conversa acabou: é a hora de conferir. */
  function mostrar(passo: Passo | null, mudando = false) {
    const partes: Node[] = [];
    if (passo) {
      const dadas = ROTEIRO.filter((p) => p !== passo && respostas[p.id] !== undefined);
      if (dadas.length > 0) partes.push(listaDasDadas(dadas));
      partes.push(perguntaDe(passo, mudando));
    } else partes.push(resumo());

    cartao.replaceChildren(...partes);
    ajustarCampo();
  }

  function ajustarCampo() {
    const campo = cartao.querySelector('textarea');
    // Vazio, o campo já tem a altura do CSS: a primeira montagem não depende de medir a página.
    if (campo?.value) ajustarAltura(campo);
  }

  /** Esquece o dia que deixou de valer com a página aberta, e diz se havia um. O período fica. */
  function esquecerDiaVencido() {
    const havia = venceu(respostas.preferencia) || venceu(escolha);
    if (venceu(respostas.preferencia)) delete respostas.preferencia;
    if (venceu(escolha)) escolha = { ...escolha, dia: null };
    return havia;
  }

  /** Guarda o que a pessoa mexeu no calendário. O que ela tinha confirmado deixa de valer até ela seguir de novo. */
  function mexerNaEscolha(mudanca: Partial<Preferencia>) {
    escolha = { ...escolha, ...mudanca };
    delete respostas.preferencia;
  }

  /** A mensagem para conferir. É o único lugar da página em que um link leva respostas. */
  function resumo() {
    const mensagem = montarMensagem(respostas);
    const link = novo(
      'a',
      {
        class: 'botao',
        href: enderecoDoWhatsapp(import.meta.env.VITE_WHATSAPP, mensagem),
        target: '_blank',
        rel: 'noopener noreferrer',
        'aria-describedby': 'conversa-abre',
      },
      'Abrir no WhatsApp',
      seta(PARA_A_DIREITA),
    );
    const copiar = novo('button', { type: 'button', class: 'botao texto' }, 'Copiar mensagem');
    const recado = novo('p', { class: 'ajuda', role: 'status' });
    const reserva = textoParaSelecionar(mensagem);
    const copia = novo('div', { class: 'copia' }, recado);
    let ultimaCopia = 0;
    copiar.addEventListener('click', async () => {
      ultimaCopia += 1;
      const estaCopia = ultimaCopia;
      // O recado fica vazio por um instante, para o leitor de tela ler de novo o mesmo texto na segunda cópia. Ele
      // não sai do lugar: uma região viva que sai da página e volta pode ser lida em dobro ou não ser lida. A
      // altura dele também fica, para o que vem embaixo não pular.
      recado.style.minHeight = `${recado.offsetHeight}px`;
      recado.textContent = '';
      // A cópia começa antes da espera: o navegador só a aceita logo depois do toque.
      const [copiou] = await Promise.all([copiarTexto(mensagem), esperar(TEMPO_DO_RECADO_VAZIO)]);
      // Com duas cópias pendentes, só a última diz o que aconteceu.
      if (estaCopia !== ultimaCopia) return;
      recado.style.minHeight = '';
      if (copiou) {
        recado.textContent = 'Mensagem copiada.';
        reserva.remove();
      } else {
        recado.textContent = 'Não deu para copiar. Selecione o texto abaixo.';
        copia.append(reserva);
        ajustarCampo();
      }
      // O recado nasce embaixo do botão e pode ficar fora da tela, como o aviso de erro do campo.
      copia.scrollIntoView({ block: 'nearest' });
    });

    const acoes = novo('div', { class: 'acoes' }, link, copiar);
    const tela = novo(
      'div',
      { class: 'resumo' },
      novo('p', { class: 'rotulo' }, 'Floway'),
      novo('h3', { tabindex: '-1' }, 'Confira a sua mensagem'),
      novo('dl', {}, ...ROTEIRO.map(linhaDoResumo)),
      acoes,
      novo(
        'p',
        { id: 'conversa-abre', class: 'ajuda' },
        'O WhatsApp abre com a mensagem escrita. Você confere e envia.',
      ),
      copia,
    );

    // Com o dia vencido, a mensagem não sai daqui, e a conversa volta ao calendário. Os botões "Mudar" seguem valendo.
    const segurar = (evento: Event) => {
      if (!venceu(respostas.preferencia)) return;
      evento.preventDefault();
      evento.stopPropagation();
      seguirPara(null);
    };
    // O clique, o Enter e o botão do meio; e o menu, o arraste e a cópia do que está selecionado.
    for (const tipo of ['click', 'auxclick']) acoes.addEventListener(tipo, segurar, { capture: true });
    for (const tipo of ['contextmenu', 'dragstart', 'copy'])
      tela.addEventListener(tipo, segurar, { capture: true });
    return tela;
  }

  function linhaDoResumo(p: Passo) {
    const mudar = novo(
      'button',
      { type: 'button', class: 'botao texto', 'aria-label': `Mudar ${p.rotulo.toLowerCase()}` },
      'Mudar',
    );
    mudar.addEventListener('click', () => seguirPara(p, true));
    return novo(
      'div',
      {},
      novo('dt', {}, p.rotulo),
      novo('dd', {}, respostaEmTexto(respostas, p) ?? ''),
      novo('dd', {}, mudar),
    );
  }

  /** Mostra o próximo passo e leva o foco ao título dele, para o leitor de tela o ler. */
  function seguirPara(pedido: Passo | null, mudando = false) {
    // O dia só é conferido onde ele importa: no calendário e no resumo.
    const olhaODia = pedido === null || pedido.id === 'preferencia';
    const semODia = olhaODia && esquecerDiaVencido();
    const passo = pedido ?? proximoPasso(respostas);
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
    // Entra depois da troca, numa região que já está na página, para o leitor de tela o ouvir.
    const aviso = cartao.querySelector('.aviso');
    if (aviso && semODia && passo?.id === 'preferencia') aviso.textContent = DIA_VENCIDO;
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
        return novo(
          'li',
          {},
          novo('span', { class: 'balao azul' }, respostaEmTexto(respostas, p) ?? ''),
          mudar,
        );
      }),
    );
  }

  function perguntaDe(passo: Passo, mudando: boolean) {
    const partes = [
      novo('p', { class: 'rotulo' }, 'Floway'),
      novo('h3', { id: 'conversa-pergunta', tabindex: '-1' }, passo.pergunta),
    ];
    if (passo.id === 'preferencia')
      return novo('div', { class: 'pergunta' }, ...partes, ...calendarioDe(passo));
    if (passo.opcoes.length > 0) partes.push(opcoesDe(passo, mudando));
    return novo('div', { class: 'pergunta' }, ...partes, campoDe(passo));
  }

  /** O aviso, o calendário, o período e os dois jeitos de seguir (R-07). Escolher é opcional. */
  function calendarioDe(passo: PassoDoDia) {
    const aviso = novo('p', { class: 'aviso', role: 'alert' });
    const mes = novo('p', { id: 'conversa-mes', 'aria-live': 'polite' });
    const corpo = novo('tbody', {});
    let hoje = hojeAgora();
    let foco = ondeComeca(escolha.dia, hoje);

    const celula = (dia: Dia | null) => {
      if (dia === null) return novo('td', {});
      const td = novo(
        'td',
        { 'data-dia': dia, 'aria-label': diaPorExtenso(dia) },
        String(Number(dia.slice(8))),
      );
      if (dia === hoje) td.setAttribute('aria-current', 'date');
      if (!podeEscolher(dia, hoje)) td.setAttribute('aria-disabled', 'true');
      return td;
    };
    // As células só são refeitas quando o mês ou o dia de hoje muda: escolher um dia não tira o leitor de tela do lugar.
    let desenhado = '';
    const pintar = (focar: boolean) => {
      const titulo = mesEAno(foco);
      if (desenhado !== titulo + hoje) {
        desenhado = titulo + hoje;
        if (mes.textContent !== titulo) mes.textContent = titulo;
        corpo.replaceChildren(...semanasDoMes(foco).map((semana) => novo('tr', {}, ...semana.map(celula))));
      }
      for (const td of corpo.querySelectorAll<HTMLElement>('[data-dia]')) {
        td.tabIndex = td.dataset.dia === foco ? 0 : -1;
        if (!td.ariaDisabled) td.ariaSelected = String(td.dataset.dia === escolha.dia);
        if (focar && td.tabIndex === 0) td.focus();
      }
      anterior.setAttribute('aria-disabled', String(mudarMes(foco, -1, hoje) === null));
      proximo.setAttribute('aria-disabled', String(mudarMes(foco, 1, hoje) === null));
    };

    // A seta sem mês para mostrar continua no caminho do Tab: desligada de verdade, ela perderia o foco.
    const setaDoMes = (nome: string, desenho: string, meses: 1 | -1) => {
      const botao = novo(
        'button',
        { type: 'button', class: 'seta-do-mes', 'aria-label': nome },
        seta(desenho),
      );
      botao.addEventListener('click', () => {
        hoje = hojeAgora();
        foco = mudarMes(foco, meses, hoje) ?? ondeComeca(foco, hoje);
        pintar(false);
      });
      return botao;
    };
    const anterior = setaDoMes('Mês anterior', PARA_A_ESQUERDA, -1);
    const proximo = setaDoMes('Próximo mês', PARA_A_DIREITA, 1);

    const escolher = (td: HTMLElement) => {
      const dia = td.dataset.dia;
      if (!dia || td.ariaDisabled) return;
      hoje = hojeAgora();
      const vale = podeEscolher(dia, hoje);
      mexerNaEscolha({ dia: vale && escolha.dia === dia ? null : dia });
      // O dia valia quando a tela foi desenhada, e a página ficou aberta: o calendário volta com o aviso.
      if (!vale) return seguirPara(passo);
      foco = dia;
      aviso.textContent = '';
      pintar(true);
    };

    const tabela = novo(
      'table',
      { role: 'grid', 'aria-labelledby': 'conversa-mes' },
      novo(
        'thead',
        {},
        novo('tr', {}, ...DIAS_DA_SEMANA.map((d) => novo('th', { scope: 'col', abbr: d }, d[0]))),
      ),
      corpo,
    );
    tabela.addEventListener('click', (evento) => {
      const td = (evento.target as Element).closest<HTMLElement>('[data-dia]');
      if (td) escolher(td);
    });
    tabela.addEventListener('keydown', (evento) => {
      if (evento.altKey || evento.ctrlKey || evento.metaKey || evento.shiftKey) return;
      if (evento.key === 'Enter' || evento.key === ' ') {
        evento.preventDefault();
        // Segurar a tecla não escolhe e desfaz sem parar.
        if (!evento.repeat) escolher(evento.target as HTMLElement);
        return;
      }
      hoje = hojeAgora();
      // Parte do dia que está com o foco: o clique num dia riscado o leva até ele, sem escolher.
      const partida = (evento.target as HTMLElement).dataset.dia ?? foco;
      const novoFoco = moverFoco(partida, evento.key, hoje);
      if (novoFoco === null) return;
      evento.preventDefault();
      foco = novoFoco;
      pintar(true);
    });
    pintar(false);

    const seguirCom = (preferencia: Preferencia) => {
      escolha = preferencia;
      respostas = { ...respostas, preferencia };
      seguirPara(proximoPasso(respostas));
    };
    const continuar = novo('button', { type: 'button', class: 'botao' }, 'Continuar', seta(PARA_A_DIREITA));
    continuar.addEventListener('click', () => seguirCom(escolha));
    const semEscolher = novo('button', { type: 'button', class: 'botao texto' }, 'Seguir sem escolher');
    semEscolher.addEventListener('click', () => seguirCom(SEM_ESCOLHA));

    return [
      aviso,
      novo('div', { class: 'calendario' }, novo('div', { class: 'mes' }, anterior, mes, proximo), tabela),
      periodos(),
      novo('p', { class: 'ajuda' }, SO_PREFERENCIA),
      novo('div', { class: 'acoes' }, continuar, semEscolher),
    ];
  }

  function periodos() {
    return novo(
      'fieldset',
      { class: 'periodo' },
      novo('legend', {}, 'Período'),
      novo(
        'div',
        { class: 'chips' },
        ...PERIODOS.map(({ valor, nome }) => {
          // Com "off", o navegador não guarda a escolha com a sessão, como no campo de escrever.
          const radio = novo('input', { type: 'radio', name: 'periodo', value: valor, autocomplete: 'off' });
          radio.checked = escolha.periodo === valor;
          radio.addEventListener('change', () => {
            mexerNaEscolha({ periodo: valor });
          });
          return novo('label', { class: 'chip' }, radio, novo('span', {}, nome));
        }),
      ),
    );
  }

  function opcoesDe(passo: PassoEscrito, mudando: boolean) {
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

  function campoDe(passo: PassoEscrito) {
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
        novo('button', { class: 'enviar', 'aria-label': 'Enviar resposta' }, seta(PARA_CIMA)),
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

/** Copia o texto e diz se deu certo. Sem permissão ou sem área de transferência, não deu. */
async function copiarTexto(texto: string) {
  try {
    await navigator.clipboard.writeText(texto);
    return true;
  } catch {
    return false;
  }
}

const esperar = (ms: number) => new Promise((pronto) => setTimeout(pronto, ms));

/** A mensagem inteira num campo só de leitura: dá para selecionar com o dedo, o mouse ou o teclado. */
function textoParaSelecionar(mensagem: string) {
  const campo = novo('textarea', {
    readonly: '',
    // Pelos mesmos motivos do campo de escrever: nem o corretor nem a sessão guardada levam o texto.
    autocomplete: 'off',
    spellcheck: 'false',
    writingsuggestions: 'false',
    'aria-label': 'Mensagem para copiar',
  });
  campo.value = mensagem;
  return campo;
}

/** O campo de escrever cresce com o texto, até cinco linhas, e depois rola por dentro. O de copiar mostra tudo. */
function ajustarAltura(campo: HTMLTextAreaElement) {
  // A linha tem 24 px, ou mais com a fonte do navegador maior.
  const linha = Number.parseFloat(getComputedStyle(campo).lineHeight);
  const maximo = campo.readOnly ? Number.POSITIVE_INFINITY : LINHAS_DO_CAMPO * linha + ESPACO_DO_CAMPO;
  campo.style.height = `${linha + ESPACO_DO_CAMPO}px`;
  // O scrollHeight não conta a borda, que só existe com cores forçadas.
  const borda = campo.offsetHeight - campo.clientHeight;
  campo.style.height = `${Math.min(maximo, campo.scrollHeight + borda)}px`;
}
