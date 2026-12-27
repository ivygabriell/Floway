// A rede de luz (R-10): fios azuis finos sobre uma seda, num desenho só, que atravessa a página atrás do conteúdo.
// Inspirada no ui-hub-footer de Jainil (21st.dev, licença MIT), e escrita para este projeto a partir do MVP aprovado.
//
// O desenho é função da posição da página e do cursor: fora a entrada, nada corre pelo relógio. Com os dois parados,
// nada é desenhado, e a última imagem fica na tela sem custo. As contas ficam em contas-da-rede.ts.
import {
  escalaDaRede,
  FOLEGO_CHEIO,
  fluxo,
  juntarTextos,
  NIVEIS,
  naRolagem,
  percurso,
  ponta,
  respirar,
  type Secao,
  type Texto,
} from './contas-da-rede';
import { acompanhar, type Parte, type Quadro } from './rolagem';

/** A malha da seda: colunas de um lado ao outro e linhas do alto ao pé da tela. */
const COLUNAS = 36;
const LINHAS = 90;
/** Em quantos pedaços retos cada fio se curva. */
const PEDACOS = 18;
/** Quanto a rede leva para se desenhar ao abrir a página, em ms. */
const ENTRADA = 1500;
/** Uma ponta além de qualquer página, em px. Maior do que isso, a placa de vídeo já não separa a ponta do fio. */
const INTEIRA = 1e6;
/** Quantos textos à vista enfraquecem a rede ao mesmo tempo, quanto, e em que margem em volta deles. */
const VEUS = 12;
const FORCA_DO_VEU = 0.95;
const MARGEM_DO_VEU = 90;
/** Numa cena presa, o nome que acende anda e cresce, em px: a proteção já cobre o lugar dele aceso. */
const CRESCE_NA_CENA = 28;

// O que as duas partes do desenho têm em comum: a curva, lida da textura do percurso, e os véus.
const COMUM = `#version 300 es
precision highp float;
precision highp int;
uniform sampler2D uPercurso;
uniform float uPontos, uPasso, uLargura, uOnda, uFluxo, uPonta;
uniform vec2 uJanela;
uniform vec3 uCursor;
uniform vec4 uVeus[${VEUS}];
uniform int uQuantosVeus;
vec4 lido(int i) { return texelFetch(uPercurso, ivec2(clamp(i, 0, int(uPontos) - 1), 0), 0); }
float impacto(float y) { return lido(int(y / uPasso)).w; }
vec3 curva(float y) {
  float k = clamp(y / uPasso, 0., uPontos - 2.);
  int i = int(k);
  float f = k - float(i);
  vec3 a = lido(i - 1).xyz, b = lido(i).xyz, c = lido(i + 1).xyz, d = lido(i + 2).xyz;
  return .5 * (2. * b + (c - a) * f + (2. * a - 5. * b + 4. * c - d) * f * f + (3. * b - 3. * c + d - a) * f * f * f);
}
vec2 ponto(float t, float lado, float y) {
  vec3 k = curva(y);
  float onda = sin(y * .0042 - uOnda * .35 + t * 1.7) * .035 + sin(y * .0017 + uOnda * .22) * .03;
  float fundo = lado * sqrt(max(0., 1. - t * t)) * .42;
  vec2 p = vec2(k.x + k.y * ((t + onda) * cos(k.z) + fundo * sin(k.z)), y);
  // O cursor afasta os fios em volta dele.
  vec2 d = p - uCursor.xy;
  p.x += d.x / (abs(d.x) + 45.) * exp(-dot(d, d) / 30000.) * 46. * uCursor.z;
  return p;
}
vec4 naTela(vec2 p) {
  return vec4(p.x / uLargura * 2. - 1., 1. - (p.y - uJanela.x) / uJanela.y * 2., 0., 1.);
}
float aperto(float raio) { return pow(120. / (120. + max(raio - 60., 0.)), .95); }
// A força num ponto: some onde a rede ainda não chegou, com a ponta desfiada, e enfraquece atrás dos textos.
float forca(vec2 p, float t) {
  float v = 1. - smoothstep(uPonta - 300., uPonta, p.y + sin(t * 23.) * 46. + sin(t * 7. + 1.) * 70.);
  for (int i = 0; i < uQuantosVeus; i++) {
    vec2 longe = max(max(uVeus[i].xy - p, p - uVeus[i].zw), 0.);
    v *= 1. - ${FORCA_DO_VEU} * (1. - smoothstep(0., ${MARGEM_DO_VEU}., length(longe)));
  }
  return v;
}
`;

// A seda: duas folhas largas, a de trás e a da frente, com brilhos que acompanham os fios.
const SEDA = {
  vertice: `${COMUM}
uniform float uLado;
out vec2 vLugar;
out float vRaio, vImpacto, vForca;
void main() {
  int coluna = gl_VertexID % ${COLUNAS + 1}, linha = gl_VertexID / ${COLUNAS + 1};
  float t = -cos(3.14159265 * float(coluna) / ${COLUNAS}.);
  float y = uJanela.x - 20. + (uJanela.y + 40.) * float(linha) / ${LINHAS}.;
  vec2 p = ponto(t, uLado, y);
  vLugar = vec2(t, y);
  vRaio = max(abs(curva(y).y), 1.);
  vImpacto = impacto(y);
  vForca = aperto(vRaio) * forca(p, t);
  gl_Position = naTela(p);
}`,
  cor: `#version 300 es
precision highp float;
in vec2 vLugar;
in float vRaio, vImpacto, vForca;
uniform float uLado, uFluxo, uNitidez;
out vec4 cor;
float acaso(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
float ruido(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3. - 2. * f);
  return mix(mix(acaso(i), acaso(i + vec2(1, 0)), f.x), mix(acaso(i + vec2(0, 1)), acaso(i + vec2(1, 1)), f.x), f.y);
}
void main() {
  float t = vLugar.x, y = vLugar.y, s = uLado * 37., px = vRaio * uNitidez;
  float larga = ruido(vec2(t * 4. + s, y / 760. - uFluxo * .5));
  float media = ruido(vec2(t * 17. + s, y / 620. - uFluxo));
  float fina = ruido(vec2(t * 58. + s, y / 520. - uFluxo * 1.4));
  float mini = ruido(vec2(t * 170. + s, y / 480. - uFluxo * 1.9));
  float cabeFina = smoothstep(40., 130., px);
  float cabeMini = smoothstep(120., 330., px) * (1. - .55 * smoothstep(500., 900., px));
  float seda = .34 * larga + .61 * media * media + mix(.13, .61 * fina * fina, cabeFina)
    + mix(.08, .49 * mini * mini, cabeMini);
  float borda = smoothstep(1., .9 - .25 * smoothstep(150., 700., vRaio), abs(t));
  float aro = pow(abs(t), 14.) * .2 * (1. - smoothstep(120., 320., vRaio));
  float q = seda * seda, tom = q * mix(1.5, 2.1, vForca);
  float brilho = smoothstep(.55, .95, media) * smoothstep(.35, .9, mix(media, fina, cabeFina));
  vec3 c = mix(vec3(.66, .73, .90), vec3(.35, .48, .80), smoothstep(.06, .3, tom));
  c = mix(c, vec3(0., .184, .655), smoothstep(.25, .65, tom));
  c = mix(c, vec3(0., .13, .5), smoothstep(.85, 1.4, tom) * .5);
  c = mix(c, vec3(.969, .969, .961), brilho * .45);
  float a = clamp((q * 2.7 + aro + brilho * .25) * vForca * mix(.5, .92, vImpacto), 0., .8) * borda;
  a *= uLado > 0. ? 1. : .55;
  cor = vec4(c * a, a);
}`,
};

// Os fios: cada um é uma fita fina que segue a curva. O número dele sorteia o lugar, o comprimento e a cor.
const FIO = {
  vertice: `${COMUM}
out vec3 vFio;
out float vForca, vBrilho;
flat out vec3 vCor;
uint mexer(uint x) {
  x ^= x >> 16; x *= 0x7feb352du;
  x ^= x >> 15; x *= 0x846ca68bu;
  return x ^ (x >> 16);
}
vec4 sorteio(uint x) {
  uint a = mexer(x), b = mexer(a ^ 0x9e3779b9u), c = mexer(b ^ 0x85ebca6bu), d = mexer(c ^ 0xc2b2ae35u);
  return vec4(a >> 8u, b >> 8u, c >> 8u, d >> 8u) / 16777216.;
}
void main() {
  gl_Position = vec4(2., 2., 2., 1.);
  uint numero = uint(gl_InstanceID);
  vec4 fixo = sorteio(numero * 0x27d4eb2du + 7u);
  // O fio desce com o fluxo e volta por cima, sempre perto da janela: os mesmos fios servem à página inteira.
  float ciclo = uJanela.y + 900.;
  float partida = fixo.x * ciclo + uFluxo * 620. * (.55 + .9 * fixo.y);
  float volta = ceil((uJanela.x - 450. - partida) / ciclo);
  float meio = partida + volta * ciclo;
  vec4 h = sorteio(numero * 0x165667b1u + uint(int(volta) + 65536) * 0x61c88647u);
  float t = h.x * 2. - 1.;
  t = sign(t) * pow(abs(t) * .985, .8);
  float raio = abs(curva(meio).y), forte = impacto(meio);
  float gordo = h.y * h.y * h.y, aberto = smoothstep(200., 800., raio);
  float comprimento = (110. + 420. * h.z) * (1. + gordo) * (1. + .8 * aberto);
  bool fora = meio + comprimento * .5 < uJanela.x || meio - comprimento * .5 > min(uJanela.x + uJanela.y, uPonta + 116.);
  if (fora || meio < -300. || h.w > mix(.42, 1., forte)) return;

  float passo = float(gl_VertexID / 2) / ${PEDACOS}., margem = gl_VertexID % 2 == 1 ? 1. : -1.;
  float y = meio + (passo - .5) * comprimento, lado = fixo.z < .62 ? 1. : -1.;
  float pedaco = comprimento / ${PEDACOS}.;
  vec2 p = ponto(t, lado, y);
  vec2 chega = normalize(p - ponto(t, lado, y - pedaco)), sai = normalize(ponto(t, lado, y + pedaco) - p);
  vec2 rumo = normalize(chega + sai);
  // Numa dobra fechada, a fita se cruzaria e viraria uma ponta: ali o fio se apaga.
  float reto = smoothstep(.4, .9, dot(chega, sai));
  float forma = pow(max(sin(3.14159265 * passo), 0.), 1.6);
  float desfoque = aberto * (1.5 + 9. * fixo.w * fixo.w);
  float corpo = mix(.55, 1. + gordo * raio * .035, forma);
  float sigma = sqrt(corpo * corpo + desfoque * desfoque), meiaLargura = 3. * sigma + 1.;
  gl_Position = naTela(p + vec2(-rumo.y, rumo.x) * margem * meiaLargura);
  vFio = vec3(margem * meiaLargura, sigma, sqrt(.36 + desfoque * desfoque));
  vForca = forma * mix(.35, .65, forte) * (.3 + .7 * fixo.y) * pow(corpo / sigma, .62)
    * (.75 + .25 * sin(uOnda * (.6 + h.z) + h.x * 40.)) * (.10 + .75 * aperto(raio)) * forca(p, t) * reto;
  vBrilho = step(.7, fixo.w) * (1. - aberto * .5);
  vCor = h.z < .6 ? vec3(0., .184, .655) : h.z < .86 ? vec3(.30, .43, .78) : vec3(.02, .10, .36);
}`,
  cor: `#version 300 es
precision highp float;
in vec3 vFio;
in float vForca, vBrilho;
flat in vec3 vCor;
out vec4 cor;
void main() {
  float x2 = vFio.x * vFio.x;
  float corpo = exp(-x2 / (2. * vFio.y * vFio.y)), nucleo = exp(-x2 / (vFio.z * vFio.z));
  vec3 c = mix(vCor, vec3(.969, .969, .961), vBrilho * nucleo * .9);
  float a = clamp(corpo * vForca * .8, 0., 1.);
  cor = vec4(c * a, a);
}`,
};

type Programa = { programa: WebGLProgram; lugar: (nome: string) => WebGLUniformLocation | null };

/** Pede a compilação e não espera por ela: na primeira visita, ela prenderia a página. */
function compilar(gl: WebGL2RenderingContext, { vertice, cor }: typeof SEDA): WebGLProgram {
  const programa = gl.createProgram();
  for (const [tipo, codigo] of [
    [gl.VERTEX_SHADER, vertice],
    [gl.FRAGMENT_SHADER, cor],
  ] as const) {
    const parte = gl.createShader(tipo);
    if (!parte) continue;
    gl.shaderSource(parte, codigo);
    gl.compileShader(parte);
    gl.attachShader(programa, parte);
  }
  gl.linkProgram(programa);
  return programa;
}

function conferir(gl: WebGL2RenderingContext, programa: WebGLProgram): Programa {
  // Com o contexto perdido, nada compila, e não é defeito do código: ao recuperar, tudo se monta de novo.
  if (!gl.getProgramParameter(programa, gl.LINK_STATUS) && !gl.isContextLost())
    throw new Error(`a rede de luz não compilou: ${gl.getProgramInfoLog(programa)}`);
  const lugares = new Map<string, WebGLUniformLocation | null>();
  return {
    programa,
    lugar: (nome) => {
      if (!lugares.has(nome)) lugares.set(nome, gl.getUniformLocation(programa, nome));
      return lugares.get(nome) ?? null;
    },
  };
}

/** Os triângulos da seda, por índice: cada ponto da malha é calculado uma vez, e não uma por triângulo. */
function malha(): Uint16Array {
  const indices: number[] = [];
  for (let linha = 0; linha < LINHAS; linha++)
    for (let coluna = 0; coluna < COLUNAS; coluna++) {
      const a = linha * (COLUNAS + 1) + coluna;
      const b = a + COLUNAS + 1;
      indices.push(a, a + 1, b, b, a + 1, b + 1);
    }
  return new Uint16Array(indices);
}

/** Monta a rede na placa. Devolve null se, durante a espera, esta montagem deixou de valer: o contexto caiu. */
async function montar(gl: WebGL2RenderingContext, vale: () => boolean) {
  const [seda, fio] = [compilar(gl, SEDA), compilar(gl, FIO)];
  // Onde o navegador não sabe dizer se terminou, a primeira pergunta espera a compilação, como sempre foi.
  const paralela = gl.getExtension('KHR_parallel_shader_compile');
  const compilando = (programa: WebGLProgram) =>
    paralela !== null && vale() && !gl.getProgramParameter(programa, paralela.COMPLETION_STATUS_KHR);
  while (compilando(seda) || compilando(fio)) await new Promise((pronto) => setTimeout(pronto, 16));
  if (!vale()) return null;

  gl.bindVertexArray(gl.createVertexArray());
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, malha(), gl.STATIC_DRAW);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  return { seda: conferir(gl, seda), fio: conferir(gl, fio) };
}

/** As seções que existem, com o nome da classe: a rede passa por elas, na ordem em que estiverem. */
function lerSecoes(): Secao[] {
  return [...document.querySelectorAll<HTMLElement>('main > section, body > footer')].flatMap((el) => {
    const { top, height } = el.getBoundingClientRect();
    return [...el.classList].map((nome) => ({ nome, topo: top + scrollY, altura: height }));
  });
}

/** A cena presa em que o elemento está, se houver: desde que posição ela prende e por quantos px. */
function lerCenaPresa(el: Element): Texto['preso'] {
  for (let e: Element | null = el; e?.parentElement && e !== document.body; e = e.parentElement) {
    const { position, top } = getComputedStyle(e);
    if (position !== 'sticky') continue;
    const fora = e.parentElement.getBoundingClientRect();
    return {
      inicio: fora.top + scrollY - (Number.parseFloat(top) || 0),
      folga: Math.max(0, fora.height - e.getBoundingClientRect().height),
    };
  }
  return { inicio: 0, folga: 0 };
}

/** Onde o texto não precisa de véu: o vidro já desfoca o fundo, e o enfeite não se lê. */
const SEM_VEU = '.vidro, .painel, .cabecalho, [aria-hidden]';

/** Os textos que ficam direto sobre a rede. */
function lerTextos(): Texto[] {
  const blocos = new Set<Element>();
  const caminho = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (caminho.nextNode()) {
    const texto = caminho.currentNode as Text;
    const pai = texto.parentElement;
    if (!pai || texto.data.trim() === '' || pai.closest(SEM_VEU)) continue;
    blocos.add(pai.closest('h1, h2, h3, h4, p, li, dt, dd, a, button') ?? pai);
  }
  return [...blocos].flatMap((bloco) => {
    const intervalo = document.createRange();
    intervalo.selectNodeContents(bloco);
    const { left, right, top, bottom, width } = intervalo.getBoundingClientRect();
    if (width === 0) return [];
    const preso = lerCenaPresa(bloco);
    const cresce = preso.folga > 0 ? CRESCE_NA_CENA : 0;
    const medido = {
      esquerda: left,
      direita: right + cresce,
      topo: top + scrollY,
      base: bottom + scrollY,
      preso,
    };
    // A medida já traz o que a cena desceu: o lugar guardado é o de antes de ela prender.
    const desceu = naRolagem(medido, scrollY).topo - medido.topo;
    return [{ ...medido, topo: medido.topo - desceu, base: medido.base - desceu }];
  });
}

type Montagem = NonNullable<Awaited<ReturnType<typeof montar>>>;

function moverRede(tela: HTMLCanvasElement, gl: WebGL2RenderingContext, montagem: Montagem) {
  let programas = montagem;
  const veus = new Float32Array(VEUS * 4);
  let caminho = { pontos: new Float32Array(), passo: 1 };
  let textos: Texto[] = [];
  let [escala, largura, altura, fios, densidade] = [1, 0, 0, 0, 0];
  /** O tamanho da tela e da página na última leitura. Vazio quando os textos mudaram: é preciso ler de novo. */
  let lido = '';
  let folego = FOLEGO_CHEIO;
  let perdido = false;
  let parada = false;
  /** O que a última imagem mostra. Se nada mudou, ela serve: outra parte pode pedir quadros com a rede parada. */
  let desenhado = '';
  let inicio: number | null = null;
  let anterior: number | null = null;
  const mouse = { x: 0, y: 0, dentro: false };
  /** Onde o cursor empurra os fios, em px da página, e com que força: segue o mouse com um pequeno atraso. */
  const cursor = { x: 0, y: 0, forca: 0 };

  function enviarCaminho() {
    const { pontos } = caminho;
    if (pontos.length > 0)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, pontos.length / 4, 1, 0, gl.RGBA, gl.FLOAT, pontos);
    desenhado = '';
  }

  function ajustarTela() {
    const { nitidez, fios: quantos } = NIVEIS[folego.nivel];
    fios = largura < 768 ? quantos.celular : quantos.computador;
    densidade = devicePixelRatio;
    const pixels = Math.min(densidade, nitidez);
    const [w, h] = [Math.round(largura * pixels), Math.round(altura * pixels)];
    if (tela.width !== w || tela.height !== h) Object.assign(tela, { width: w, height: h });
    gl.viewport(0, 0, w, h);
    desenhado = '';
  }

  /** `y`: de onde vem o fluxo. `ate`: até onde ela está desenhada. As duas, como a rolagem, em px da página. */
  function pintar(rolagem: number, y: number, ate: number) {
    if (perdido || caminho.pontos.length === 0) return;
    // Uma janela que muda de monitor troca a densidade, e nem sempre o tamanho.
    if (densidade !== devicePixelRatio) ajustarTela();
    const agora = [rolagem, y, ate, cursor.x, cursor.y, cursor.forca].join();
    if (agora === desenhado) return;
    desenhado = agora;

    const aVista = textos
      .map((texto) => naRolagem(texto, rolagem))
      .filter(({ topo, base }) => base > rolagem - MARGEM_DO_VEU && topo < rolagem + altura + MARGEM_DO_VEU);
    // Com mais textos à vista do que véus, os vizinhos dividem um: nenhum fica sem.
    const protegidos = juntarTextos(aVista, VEUS);
    for (const [i, t] of protegidos.entries())
      veus.set([t.esquerda / escala, t.topo / escala, t.direita / escala, t.base / escala], i * 4);

    const { corre, onda } = fluxo(y);
    const { seda, fio } = programas;
    gl.clear(gl.COLOR_BUFFER_BIT);
    for (const { programa, lugar } of [seda, fio]) {
      gl.useProgram(programa);
      gl.uniform1f(lugar('uPontos'), caminho.pontos.length / 4);
      gl.uniform1f(lugar('uPasso'), caminho.passo);
      gl.uniform1f(lugar('uLargura'), largura / escala);
      gl.uniform2f(lugar('uJanela'), rolagem / escala, altura / escala);
      gl.uniform1f(lugar('uOnda'), onda);
      gl.uniform1f(lugar('uFluxo'), corre);
      gl.uniform1f(lugar('uPonta'), ate / escala);
      gl.uniform3f(lugar('uCursor'), cursor.x / escala, cursor.y / escala, cursor.forca);
      gl.uniform1f(lugar('uNitidez'), (tela.width / largura) * escala);
      gl.uniform4fv(lugar('uVeus'), veus);
      gl.uniform1i(lugar('uQuantosVeus'), protegidos.length);
    }
    gl.useProgram(seda.programa);
    for (const lado of [-1, 1]) {
      gl.uniform1f(seda.lugar('uLado'), lado);
      gl.drawElements(gl.TRIANGLES, COLUNAS * LINHAS * 6, gl.UNSIGNED_SHORT, 0);
    }
    gl.useProgram(fio.programa);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, (PEDACOS + 1) * 2, fios);
  }

  /** Leva o cursor até o mouse. Devolve true enquanto ele não chegou. */
  function seguirMouse(rolagem: number, segundos: number): boolean {
    const alvo = { x: mouse.x, y: mouse.y + rolagem, forca: mouse.dentro ? 1 : 0 };
    // Ao entrar na página, a força nasce onde o mouse está; ao sair, ela some onde estava.
    if (cursor.forca === 0) Object.assign(cursor, { x: alvo.x, y: alvo.y });
    const passo = 1 - Math.exp(-segundos * 8);
    if (mouse.dentro) {
      cursor.x += (alvo.x - cursor.x) * passo;
      cursor.y += (alvo.y - cursor.y) * passo;
    }
    cursor.forca += (alvo.forca - cursor.forca) * passo;
    const longe = mouse.dentro ? Math.hypot(alvo.x - cursor.x, alvo.y - cursor.y) : 0;
    if (longe > 0.5 || Math.abs(alvo.forca - cursor.forca) > 0.01) return true;
    if (mouse.dentro) Object.assign(cursor, alvo);
    else cursor.forca = 0;
    return false;
  }

  /** O desenho que falha some: uma imagem velha ficaria parada por cima da página que rola. */
  function ouSome(acao: () => void) {
    try {
      acao();
    } catch (erro) {
      tela.style.visibility = 'hidden';
      throw erro;
    }
  }

  const parte = {
    medir() {
      ouSome(() => {
        largura = tela.clientWidth;
        altura = tela.clientHeight;
        escala = escalaDaRede(largura);
        ajustarTela();
        const alturaDaPagina = document.documentElement.offsetHeight;
        // O aviso de medir vem também a cada campo tocado, e ler todos os textos custa mais do que um quadro.
        const agora = [largura, altura, alturaDaPagina].join();
        if (agora === lido) return;
        lido = agora;
        textos = juntarTextos(lerTextos(), Number.POSITIVE_INFINITY);
        caminho = percurso(lerSecoes(), largura, alturaDaPagina);
        enviarCaminho();
      });
    },
    desenhar({ y, rolagem, ultima, agora }: Quadro) {
      parada = false;
      inicio ??= agora;
      if (anterior !== null) {
        const antes = folego.nivel;
        folego = respirar(folego, agora - anterior);
        if (folego.nivel !== antes) ajustarTela();
      }
      const andando = seguirMouse(
        rolagem,
        anterior === null ? 1 / 60 : Math.min(0.05, (agora - anterior) / 1000),
      );
      const nasce = Math.min(1, (agora - inicio) / ENTRADA);
      ouSome(() => pintar(rolagem, y, ponta(y, { altura, ultima }) * nasce * nasce * (3 - 2 * nasce)));

      const segue = nasce < 1 || andando;
      // Só dois quadros seguidos dizem se o aparelho está atrasado: depois de uma pausa, a conta recomeça.
      anterior = segue || y !== rolagem ? agora : null;
      return segue;
    },
    // Inteira e parada: com movimento reduzido e com o zoom de pinça, ela só acompanha a página.
    soltar({ rolagem }: Quadro) {
      parada = true;
      anterior = null;
      cursor.forca = 0;
      ouSome(() => pintar(rolagem, 0, INTEIRA));
    },
  } satisfies Parte;

  // O texto pode mudar sem mudar a altura da página.
  const relerTextos = () => {
    lido = '';
  };
  // O enfeite e o vidro não têm texto a proteger: o anel se esconde e volta a cada passagem.
  const temTexto = ({ target }: MutationRecord) =>
    !(target instanceof Element ? target : target.parentElement)?.closest(SEM_VEU);
  new MutationObserver((mudancas) => {
    if (mudancas.some(temTexto)) relerTextos();
  }).observe(document.body, {
    subtree: true,
    childList: true,
    characterData: true,
    attributeFilter: ['hidden', 'open'],
  });

  const pedirQuadro = acompanhar(parte);
  // A fonte que chega muda a largura dos textos, e ninguém avisa se a altura da página fica igual.
  document.fonts.addEventListener('loadingdone', () => {
    relerTextos();
    parte.medir();
    pedirQuadro();
  });
  const moverMouse = (dentro: boolean) => (evento: PointerEvent) => {
    if (evento.pointerType === 'touch') return;
    Object.assign(mouse, { x: evento.clientX, y: evento.clientY, dentro });
    if (!parada) pedirQuadro();
  };
  addEventListener('pointermove', moverMouse(true), { passive: true });
  document.documentElement.addEventListener('pointerleave', moverMouse(false));

  return {
    cair() {
      perdido = true;
    },
    voltar(nova: Montagem) {
      programas = nova;
      perdido = false;
      ajustarTela();
      enviarCaminho();
      pedirQuadro();
    },
  };
}

/**
 * Liga a rede no canvas. Sem WebGL2 ela não aparece, e a página segue igual, só com os degradês. Quando o navegador
 * avisa que não há placa de vídeo, também não: ele a desenharia por programa, e a rolagem travaria até no nível mais
 * leve.
 */
export async function ligarRede(tela: HTMLCanvasElement) {
  const gl = tela.getContext('webgl2', {
    alpha: true,
    antialias: false,
    depth: false,
    failIfMajorPerformanceCaveat: true,
  });
  if (!gl) return;

  let rede: ReturnType<typeof moverRede> | null = null;
  /** Cada queda e cada volta do contexto começa outra vez: uma montagem de antes já não vale. */
  let vez = 0;
  async function ligar(gl: WebGL2RenderingContext) {
    const minha = ++vez;
    const montagem = await montar(gl, () => minha === vez && !gl.isContextLost());
    if (!montagem) return;
    if (rede) rede.voltar(montagem);
    else rede = moverRede(tela, gl, montagem);
    tela.style.visibility = '';
  }

  // O navegador pode tomar a placa de vídeo de volta, até durante a montagem: a rede some, e volta quando ele a
  // devolver. Sem o preventDefault ele não a devolve, e a tela ficaria branca por cima da página.
  tela.addEventListener('webglcontextlost', (evento) => {
    evento.preventDefault();
    vez += 1;
    rede?.cair();
    tela.style.visibility = 'hidden';
  });
  tela.addEventListener('webglcontextrestored', () => ligar(gl));
  await ligar(gl);
}
