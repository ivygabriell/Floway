// As contas do anel da abertura (R-01, R-10), nas medidas do MVP aprovado.
import { describe, expect, it } from 'vitest';
import {
  andamentoDaEntrada,
  encaixe,
  fatiasDaFrente,
  fatiasDeTras,
  opacidadeDoAnel,
  poseDaLinha,
  poseDoAnel,
  poseDoSolto,
} from './contas-do-anel';

const SERVICO = { angulo: 10, arco: 50, meio: 50, altura: 84 };

describe('as fatias de um cartão curvo', () => {
  it('dividem o arco do cartão em pedaços de até 4,4 graus', () => {
    expect(fatiasDaFrente(SERVICO)).toHaveLength(12);
  });

  it('ficam lado a lado, centradas no ângulo do cartão', () => {
    const angulos = fatiasDaFrente(SERVICO).map((f) => f.angulo);

    expect(angulos[0]).toBeCloseTo(10 - 25 + 50 / 24);
    expect(angulos[11]).toBeCloseTo(10 + 25 - 50 / 24);
  });

  it('se sobrepõem um pouco, para não abrir fresta entre elas', () => {
    const [fatia] = fatiasDaFrente(SERVICO);

    expect(fatia.largura * 12).toBeGreaterThan(fatia.larguraDoCartao);
  });

  it('mostram cada uma o seu pedaço do cartão, da esquerda para a direita', () => {
    const fatias = fatiasDaFrente(SERVICO);
    const passo = fatias[0].larguraDoCartao / 12;

    expect(fatias[0].recuo - fatias[1].recuo).toBeCloseTo(passo);
    expect(fatias[0].recuo - fatias[11].recuo).toBeCloseTo(passo * 11);
  });

  it('por trás, ficam no mesmo lugar, viradas para dentro e espelhadas', () => {
    const [frente] = fatiasDaFrente(SERVICO);
    const [tras] = fatiasDeTras(SERVICO);

    expect(tras.angulo).toBeCloseTo(frente.angulo + 180);
    expect(tras.profundidade).toBeCloseTo(-frente.profundidade);
    expect(tras.recuo).toBeCloseTo(fatiasDaFrente(SERVICO)[11].recuo);
  });
});

describe('o giro de entrada', () => {
  it('termina em menos de 5 segundos, o limite do WCAG 2.2.2', () => {
    expect(andamentoDaEntrada(0)).toBe(0);
    expect(andamentoDaEntrada(4999)).toBe(1);
  });

  it('desacelera: a primeira metade do tempo leva quase todo o giro', () => {
    const meio = andamentoDaEntrada(2000);

    expect(meio).toBeGreaterThan(0.8);
    expect(meio).toBeLessThan(1);
  });

  it('depois do fim, não anda mais', () => {
    expect(andamentoDaEntrada(60_000)).toBe(1);
  });
});

describe('a pose do anel', () => {
  it('no começo da entrada, está 24 graus antes de onde vai parar', () => {
    expect(poseDoAnel(0, 0)).toContain('rotateY(-11deg)');
  });

  it('parado no topo da página, é a da tela aprovada', () => {
    expect(poseDoAnel(0, 1)).toBe('translateY(0px) rotateX(12deg) rotateZ(-3deg) scale(1) rotateY(-35deg)');
  });

  it('anda com a rolagem: 100 graus em toda a abertura', () => {
    expect(poseDoAnel(0.5, 1)).toContain('rotateY(-85deg)');
  });

  it('sobe, endireita e cresce de leve enquanto a abertura sai', () => {
    expect(poseDoAnel(1, 1)).toBe(
      'translateY(-40px) rotateX(0deg) rotateZ(-3deg) scale(1.06) rotateY(-135deg)',
    );
  });
});

describe('a saída com a rolagem', () => {
  it('o anel fica inteiro até perto do fim da abertura', () => {
    expect(opacidadeDoAnel(0.6)).toBe('1');
  });

  it('o anel termina de sumir quando a abertura sai da tela', () => {
    expect(opacidadeDoAnel(1)).toBe('0');
  });

  it('no topo, os cartões soltos estão inteiros e no lugar da tela aprovada', () => {
    expect(poseDoSolto('esquerdo', 0)).toBe('translate(0px, 0px) rotate(-4deg)');
    expect(poseDoSolto('direito', 0)).toBe('translate(0px, 0px) rotate(4deg)');
  });

  it('rolando, cada cartão solto se afasta para o seu lado', () => {
    expect(poseDoSolto('esquerdo', 0.5)).toBe('translate(-45px, -35px) rotate(-4deg)');
    expect(poseDoSolto('direito', 0.5)).toBe('translate(45px, -55px) rotate(4deg)');
  });
});

describe('as linhas dos cartões soltos', () => {
  /** Onde a linha leva um ponto do desenho. */
  const levar = (pose: string, x: number, y: number) => {
    const [a, , , d, e, f] = (pose.match(/-?[\d.]+/g) ?? []).map(Number);
    return [a * x + e, d * y + f];
  };

  it('com o anel do tamanho da tela aprovada, são as do desenho', () => {
    expect(poseDaLinha('esquerdo', 1)).toBe('matrix(1, 0, 0, 1, 0, 0)');
    expect(poseDaLinha('direito', 1)).toBe('matrix(1, 0, 0, 1, 0, 0)');
  });

  it('com o anel na metade, saem do mesmo ponto do cartão e chegam ao anel encolhido', () => {
    const esquerda = poseDaLinha('esquerdo', 0.5);
    const direita = poseDaLinha('direito', 0.5);

    // O anel encolhe para o meio do fim da abertura, que fica em (0, 820) no desenho.
    expect(levar(esquerda, -505, 432)).toEqual([expect.closeTo(-505, 0), expect.closeTo(432, 0)]);
    expect(levar(esquerda, -322, 588)).toEqual([expect.closeTo(-161, 0), expect.closeTo(704, 0)]);
    expect(levar(direita, 508, 500)).toEqual([expect.closeTo(508, 0), expect.closeTo(500, 0)]);
    expect(levar(direita, 322, 640)).toEqual([expect.closeTo(161, 0), expect.closeTo(730, 0)]);
  });
});

describe('o encaixe entre o texto e o fim da abertura', () => {
  it('com espaço, tem o tamanho e o lugar da tela aprovada no computador', () => {
    expect(encaixe({ altura: 820, fimDoTexto: 366, escala: 0.92, base: 186 })).toEqual({
      centro: 634,
      escala: 0.92,
      reducao: 1,
    });
  });

  it('com espaço, tem o tamanho e o lugar da tela aprovada no celular', () => {
    expect(encaixe({ altura: 820, fimDoTexto: 333, escala: 0.62, base: 170 })).toEqual({
      centro: 650,
      escala: 0.62,
      reducao: 1,
    });
  });

  it('numa tela baixa, encolhe até o topo dele caber abaixo dos botões', () => {
    const lugar = encaixe({ altura: 650, fimDoTexto: 314, escala: 0.92, base: 186 });

    expect(lugar?.escala).toBeLessThan(0.92);
    expect((lugar?.centro ?? 0) - 224 * (lugar?.escala ?? 0)).toBeCloseTo(330);
  });

  it('sem espaço para ele, não aparece', () => {
    expect(encaixe({ altura: 600, fimDoTexto: 480, escala: 0.92, base: 186 })).toBeNull();
  });

  it('com o tamanho zerado pelo estilo, não aparece', () => {
    expect(encaixe({ altura: 820, fimDoTexto: 366, escala: 0, base: 186 })).toBeNull();
  });
});
