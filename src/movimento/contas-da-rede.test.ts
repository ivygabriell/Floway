// R-10: as contas da rede de luz. O desenho em WebGL é provado no navegador, em e2e/rede.spec.ts.
import { describe, expect, test } from 'vitest';
import {
  escalaDaRede,
  FOLEGO_CHEIO,
  fluxo,
  juntarTextos,
  MAXIMO_DE_PONTOS,
  NIVEIS,
  naRolagem,
  percurso,
  ponta,
  respirar,
  type Secao,
} from './contas-da-rede';

/** As seções da página de hoje, com 1000 px cada uma, na ordem dada. */
const secoes = (...nomes: string[]): Secao[] =>
  nomes.map((nome, i) => ({ nome, topo: i * 1000, altura: 1000 }));
const PAGINA = secoes('abertura', 'rotina', 'servicos', 'clinicas', 'cases', 'como', 'perguntas', 'conversa');

/** O ponto do percurso na altura dada, em px da página. */
function pontoEm(y: number, lista = PAGINA, largura = 1440) {
  const altura = Math.max(...lista.map((s) => s.topo + s.altura));
  const { pontos, passo } = percurso(lista, largura, altura);
  const i = Math.round(y / escalaDaRede(largura) / passo) * 4;
  return { centro: pontos[i], raio: pontos[i + 1], giro: pontos[i + 2], impacto: pontos[i + 3] };
}

describe('R-10: o percurso nasce das seções', () => {
  test('no topo, a rede abre em leque sobre a tela inteira, centrada', () => {
    const topo = pontoEm(0);

    expect(topo.centro).toBeCloseTo(720, 0);
    expect(topo.raio * 2).toBeGreaterThan(1440);
  });

  test('no meio da abertura, ela afunila no centro, onde fica o anel', () => {
    const meio = pontoEm(500);

    expect(meio.centro).toBeCloseTo(720, 0);
    expect(meio.raio).toBeLessThan(160);
  });

  test('ela passa de um lado a outro: à esquerda na rotina, à direita nos cases', () => {
    expect(pontoEm(1330).centro).toBeLessThan(200);
    expect(pontoEm(4500).centro).toBeGreaterThan(1240);
  });

  test('uma seção mais alta leva a curva junto', () => {
    const alta = PAGINA.map((s) => ({ ...s }));
    alta[0].altura = 2000;
    for (const s of alta.slice(1)) s.topo += 1000;

    expect(pontoEm(5500, alta).centro).toBeCloseTo(pontoEm(4500).centro, 0);
  });

  test('sem uma das seções, a rede liga as que existem, sem buraco', () => {
    const { pontos } = percurso(secoes('abertura', 'conversa'), 1440, 2000);

    expect([...pontos].every(Number.isFinite)).toBe(true);
    expect(pontoEm(1500, secoes('abertura', 'conversa')).centro).toBeCloseTo(720, 0);
  });

  test('uma seção que a rede não conhece não muda o caminho das outras', () => {
    const outra = PAGINA.map((s) => (s.nome === 'cases' ? { ...s, nome: 'novidade' } : s));

    expect(pontoEm(1330, outra)).toEqual(pontoEm(1330));
    expect(pontoEm(7500, outra)).toEqual(pontoEm(7500));
  });

  test('sem nenhuma seção conhecida, não há percurso', () => {
    expect(percurso(secoes('novidade'), 1440, 1000).pontos).toHaveLength(0);
  });

  test('sem rodapé, ela termina na conversa, estreita e no centro', () => {
    const fim = pontoEm(7990);

    expect(fim.centro).toBeCloseTo(720, 0);
    expect(fim.raio).toBeLessThan(180);
  });

  test('quando o rodapé existir, ela abre de novo no fim da página', () => {
    const fim = pontoEm(8990, [...PAGINA, { nome: 'rodape', topo: 8000, altura: 1000 }]);

    expect(fim.raio * 2).toBeGreaterThan(1440 * 0.9);
  });

  test('o percurso cobre a página inteira, e um pouco além', () => {
    const { pontos, passo } = percurso(PAGINA, 1440, 8000);

    expect((pontos.length / 4 - 1) * passo).toBeGreaterThan(8000);
  });

  test('numa página muito alta, os pontos se espaçam para caber no que todo WebGL2 aceita', () => {
    const altas = PAGINA.map((s) => ({ ...s, topo: s.topo * 12, altura: 12_000 }));
    const { pontos, passo } = percurso(altas, 320, 96_000);

    expect(pontos.length / 4).toBeLessThanOrEqual(MAXIMO_DE_PONTOS);
    expect((pontos.length / 4 - 1) * passo * escalaDaRede(320)).toBeGreaterThan(96_000);
  });

  test('as seções de impacto são abertura, serviços e conversa; nas de leitura, ela é fraca', () => {
    expect([500, 2500, 7500].map((y) => pontoEm(y).impacto)).toEqual([1, 1, 1]);
    expect([3500, 4500, 5500].map((y) => pontoEm(y).impacto)).toEqual([0, 0, 0]);
  });

  test('no celular, mesmo rente à borda, ela nunca sai inteira da tela', () => {
    const { pontos } = percurso(PAGINA, 390, 8000);
    const foraDaTela = Array.from({ length: pontos.length / 4 }, (_, i) => ({
      esquerda: (pontos[i * 4] - pontos[i * 4 + 1]) * escalaDaRede(390),
      direita: (pontos[i * 4] + pontos[i * 4 + 1]) * escalaDaRede(390),
    })).filter(({ esquerda, direita }) => esquerda > 390 || direita < 0);

    expect(foraDaTela).toEqual([]);
  });
});

describe('R-10: os textos que enfraquecem a rede', () => {
  const texto = (esquerda: number, topo: number, direita: number, base: number, inicio = 0, folga = 0) => ({
    esquerda,
    topo,
    direita,
    base,
    preso: { inicio, folga },
  });

  test('palavras e linhas vizinhas viram um retângulo só', () => {
    expect(
      juntarTextos([texto(100, 0, 200, 40), texto(210, 0, 300, 40), texto(100, 50, 180, 90)], 12),
    ).toEqual([texto(100, 0, 300, 90)]);
  });

  test('textos distantes continuam separados, para a rede passar entre eles', () => {
    expect(juntarTextos([texto(0, 0, 100, 40), texto(0, 300, 100, 340)], 12)).toHaveLength(2);
    expect(juntarTextos([texto(0, 0, 100, 40), texto(400, 0, 500, 40)], 12)).toHaveLength(2);
  });

  test('uma junção que alcança um terceiro texto o traz também', () => {
    const esquerda = texto(0, 0, 100, 40);
    const direita = texto(150, 0, 250, 40);
    const ponte = texto(90, 45, 160, 80);

    expect(juntarTextos([esquerda, direita, ponte], 12)).toEqual([texto(0, 0, 250, 80)]);
  });

  test('o texto de uma cena presa não se junta com o que rola', () => {
    expect(juntarTextos([texto(0, 0, 100, 40, 500, 900), texto(0, 50, 100, 90)], 12)).toHaveLength(2);
  });

  test('com mais textos do que cabem, os mais próximos se juntam: nenhum fica sem proteção', () => {
    const lista = [texto(0, 0, 10, 10), texto(0, 500, 10, 510), texto(0, 600, 10, 610)];

    expect(juntarTextos(lista, 2)).toEqual([texto(0, 0, 10, 10), texto(0, 500, 10, 610)]);
  });
});

describe('R-10: a ponta acompanha quem rola', () => {
  const tela = { altura: 900, ultima: 7100 };

  test('na abertura, a rede já passa do pé da tela', () => {
    expect(ponta(0, tela)).toBeGreaterThan(900);
  });

  test('no meio da página, ela se desenha à frente de quem rola, sem chegar ao pé da tela', () => {
    const naTela = ponta(3000, tela) - 3000;

    expect(naTela).toBeGreaterThan(900 * 0.75);
    expect(naTela).toBeLessThan(900);
  });

  test('ao descer ela avança, e ao subir recolhe pelo mesmo caminho', () => {
    expect(ponta(3100, tela)).toBeGreaterThan(ponta(3000, tela));
  });

  test('no fim da página, ela se completa, com folga para a ponta desfiada', () => {
    expect(ponta(7100, tela)).toBeGreaterThan(7100 + 900 + 450);
  });

  test('numa página que não rola, ela já nasce inteira', () => {
    expect(ponta(0, { altura: 900, ultima: 0 })).toBeGreaterThan(900 + 450);
  });

  test('os fios correm com a posição da página, e não com o relógio', () => {
    expect(fluxo(500)).not.toEqual(fluxo(0));
    expect(fluxo(500)).toEqual(fluxo(500));
  });
});

describe('R-10: o texto de uma cena presa', () => {
  const nome = { esquerda: 0, topo: 1100, direita: 300, base: 1150, preso: { inicio: 1000, folga: 800 } };

  test('fica no lugar até a cena prender', () => {
    expect(naRolagem(nome, 900).topo).toBe(1100);
  });

  test('desce junto com a rolagem enquanto está preso, e a proteção vai com ele', () => {
    expect(naRolagem(nome, 1500)).toMatchObject({ topo: 1600, base: 1650 });
  });

  test('para no fim da cena', () => {
    expect(naRolagem(nome, 5000).topo).toBe(1900);
  });
});

test('R-10: já no lugar, textos de cenas diferentes cabem todos no limite do desenho', () => {
  const daCena = (topo: number, inicio: number) => ({
    ...{ esquerda: 0, topo, direita: 100, base: topo + 40 },
    preso: { inicio, folga: 100 },
  });
  const aVista = [daCena(0, 0), daCena(300, 10), daCena(600, 20)].map((texto) => naRolagem(texto, 50));

  expect(juntarTextos(aVista, 2)).toHaveLength(2);
});

describe('R-10: a rede alivia sozinha quando os quadros atrasam', () => {
  const depoisDe = (quadros: number, ms: number, folego = FOLEGO_CHEIO) =>
    Array.from({ length: Math.floor(quadros) }).reduce<typeof FOLEGO_CHEIO>((f) => respirar(f, ms), folego);

  test('com os quadros em dia, ela continua inteira', () => {
    expect(depoisDe(1000, 16.7).nivel).toBe(0);
  });

  test('um tropeço de meio segundo não a muda', () => {
    expect(depoisDe(1000, 16.7, depoisDe(15, 33, depoisDe(100, 16.7))).nivel).toBe(0);
  });

  test('com os quadros atrasados, ela desce um nível, e não dois de uma vez', () => {
    expect(depoisDe(44, 33).nivel).toBe(0);
    expect(depoisDe(60, 33).nivel).toBe(1);
  });

  test('quanto mais lento o aparelho, menos quadros ela espera: em 3 segundos já desceu', () => {
    expect(depoisDe(3000 / 140, 140).nivel).toBe(1);
  });

  test('se ainda atrasa, desce até o último nível, e para nele', () => {
    expect(depoisDe(5000, 33).nivel).toBe(NIVEIS.length - 1);
  });

  test('cada nível desenha menos do que o anterior, e nenhum passa do limite', () => {
    expect(NIVEIS[0].fios).toEqual({ computador: 560, celular: 300 });
    expect(NIVEIS.map((n) => n.fios.celular)).toEqual([300, 260, 120]);
    expect(NIVEIS.map((n) => n.nitidez)).toEqual([1.5, 1, 0.7]);
  });
});
