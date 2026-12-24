// As contas e as decisões da cena dos seis serviços (R-03, R-10): qual serviço acende, onde ela cabe, quando prende
// e quando solta. O que ela mostra na tela se prova no navegador, em e2e/cena.spec.ts e e2e/cena-grade.spec.ts.
import { afterEach, describe, expect, test, vi } from 'vitest';
import { avancar, cabe, cena, nome, painel, servicoNaRolagem } from './cena';
import type { Quadro } from './rolagem';

// Uma tela de 1000 px: cada serviço ocupa 210 px de rolagem, a partir do topo da seção, em 2000 px.
test('R-03: antes de a cena prender, o primeiro serviço está aceso', () => {
  expect(servicoNaRolagem(0, 2000, 1000)).toBe(0);
});

test('R-03: cada serviço vale por 21% da altura da tela', () => {
  expect(servicoNaRolagem(2209, 2000, 1000)).toBe(0);
  expect(servicoNaRolagem(2211, 2000, 1000)).toBe(1);
  expect(servicoNaRolagem(3049, 2000, 1000)).toBe(4);
  expect(servicoNaRolagem(3051, 2000, 1000)).toBe(5);
});

test('R-03: depois de a cena soltar, o último serviço continua aceso', () => {
  expect(servicoNaRolagem(9000, 2000, 1000)).toBe(5);
});

test('R-03: a troca de um serviço para o vizinho leva 0,35 s, para baixo e para cima', () => {
  expect(avancar(1, 2, 0.175)).toBeCloseTo(1.5);
  expect(avancar(1.5, 2, 0.2)).toBe(2);
  expect(avancar(2, 1, 0.175)).toBeCloseTo(1.5);
  expect(avancar(1.5, 1, 0.2)).toBe(1);
});

test('R-03: quem rola depressa não espera: de longe, a troca anda mais rápido', () => {
  expect(avancar(0, 4, 0.175)).toBeCloseTo(2);
});

test('R-03: parado no serviço certo, nada avança', () => {
  expect(avancar(3, 3, 0.05)).toBe(3);
});

test('R-03: o nome escolhido fica cheio, no tamanho todo e 14 px à frente', () => {
  expect(nome(0)).toEqual({ opacity: '1', transform: 'translateX(14px) scale(1)' });
});

test('R-03: os outros nomes ficam a 62%, um pouco menores e no lugar', () => {
  expect(nome(1)).toEqual({ opacity: '0.62', transform: 'translateX(0px) scale(0.94)' });
  expect(nome(-4)).toEqual(nome(1));
});

test('R-03: o painel do serviço escolhido fica inteiro e reto, à frente dos outros', () => {
  expect(painel(0)).toEqual({ opacity: '1', transform: 'none', zIndex: '1' });
});

test('R-03: o painel dos outros serviços não aparece e fica atrás', () => {
  expect(painel(1)).toMatchObject({ opacity: '0', zIndex: '0' });
  expect(painel(-3)).toMatchObject({ opacity: '0', zIndex: '0' });
});

test('R-10: o giro da troca vai até 40 graus, para um lado ao entrar e para o outro ao sair', () => {
  expect(painel(1).transform).toContain('rotateX(-40deg)');
  expect(painel(5).transform).toContain('rotateX(-40deg)');
  expect(painel(-1).transform).toContain('rotateX(40deg)');
});

test('R-03: no meio da troca, os dois painéis estão quase apagados, e nenhum cobre o outro', () => {
  expect(Number(painel(0.5).opacity)).toBeCloseTo(0.2);
  expect(Number(painel(-0.5).opacity)).toBeCloseTo(0.2);
});

describe('R-13: a cena só vale onde cabe inteira', () => {
  const TELA = { largura: 1000, altura: 800, cabecalho: 60 };
  const texto = { cima: 200, baixo: 260, esquerda: 50, direita: 400 };
  const aoLado = { cima: 180, baixo: 500, esquerda: 600, direita: 970 };

  test('cabe com o painel ao lado dos textos', () => {
    expect(cabe([texto], [aoLado], TELA)).toBe(true);
  });

  test('cabe com o painel embaixo dos textos', () => {
    expect(cabe([texto], [{ cima: 260, baixo: 780, esquerda: 25, direita: 975 }], TELA)).toBe(true);
  });

  test('não cabe se o painel cobre um texto', () => {
    expect(cabe([texto], [{ ...aoLado, esquerda: 399 }], TELA)).toBe(false);
  });

  test('não cabe se um texto fica atrás do cabeçalho', () => {
    expect(cabe([{ ...texto, cima: 59 }], [aoLado], TELA)).toBe(false);
  });

  test('não cabe se o cabeçalho cresce com a fonte do navegador até cobrir um texto', () => {
    expect(cabe([{ ...texto, cima: 100 }], [aoLado], { ...TELA, cabecalho: 104 })).toBe(false);
  });

  test('não cabe se o painel passa do pé da tela', () => {
    expect(cabe([texto], [{ ...aoLado, baixo: 801 }], TELA)).toBe(false);
  });

  test('não cabe se o painel passa da lateral', () => {
    expect(cabe([texto], [{ ...aoLado, direita: 1001 }], TELA)).toBe(false);
  });
});

describe('R-10: quando a cena prende e quando solta', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  /** Uma página de mentira: a seção começa a 2000 px, os nomes ficam à esquerda e os painéis à direita. */
  function montar() {
    const elemento = (offsetLeft: number, offsetTop: number) => ({
      offsetLeft,
      offsetTop,
      offsetWidth: 300,
      offsetHeight: 60,
      style: {} as Record<string, string>,
    });
    const nomes = [0, 1, 2, 3, 4, 5].map((i) => elemento(0, 200 + i * 60));
    const paineis = [0, 1, 2, 3, 4, 5].map(() => elemento(600, 300));
    const dataset: Record<string, string> = {};
    const lista: Record<string, unknown[]> = { h2: [], '.servicos-lista h3': nomes, '.painel': paineis };
    const secao = {
      dataset,
      querySelectorAll: (seletor: string) => lista[seletor],
      getBoundingClientRect: () => ({ top: 2000 }),
    };
    const espaco = { matches: true };
    const zoom = { scale: 1 };
    vi.stubGlobal('matchMedia', () => espaco);
    vi.stubGlobal('visualViewport', zoom);
    let fontesChegaram = () => {};
    const ready = new Promise<void>((pronto) => {
      fontesChegaram = pronto;
    });
    vi.stubGlobal('document', { fonts: { ready } });
    // No topo da página: 44 px de botão e 14 px de espaço em cima e embaixo.
    const cabecalho = { offsetHeight: 72, padding: '14px' };
    vi.stubGlobal('getComputedStyle', ({ padding }: { padding: string }) => ({
      paddingTop: padding,
      paddingBottom: padding,
    }));
    const parte = cena(
      secao as unknown as HTMLElement,
      { offsetLeft: 0 } as HTMLElement,
      cabecalho as unknown as HTMLElement,
    );
    /** Um quadro com a rolagem dada. A seção é medida com a página no topo. */
    const quadro = (rolagem: number, agora = 0): Quadro => ({
      y: rolagem,
      rolagem,
      altura: 1000,
      largura: 1000,
      ultima: 9000,
      agora,
    });
    parte.medir(quadro(0));
    const acesos = () => nomes.flatMap(({ style }, i) => (style.opacity === '1' ? [i] : []));
    return { parte, quadro, dataset, nomes, paineis, espaco, zoom, acesos, fontesChegaram, cabecalho };
  }

  test('no primeiro quadro, prende já no serviço em que a rolagem está, sem animar', () => {
    const { parte, quadro, dataset, acesos } = montar();

    expect(parte.desenhar(quadro(2500))).toBe(false);

    expect(dataset).toEqual({ cena: '' });
    expect(acesos()).toEqual([2]);
  });

  test('com a rolagem já parada, pede quadros até a troca terminar', () => {
    const { parte, quadro, acesos } = montar();
    parte.desenhar(quadro(2100, 0));

    expect(parte.desenhar(quadro(2300, 50))).toBe(true);
    expect(acesos()).toEqual([]);
    for (let agora = 100; agora < 350; agora += 50) parte.desenhar(quadro(2300, agora));

    expect(parte.desenhar(quadro(2300, 350))).toBe(false);
    expect(acesos()).toEqual([1]);
  });

  test('fora da tela, já espera no último serviço, sem gastar quadros', () => {
    const { parte, quadro, acesos } = montar();
    parte.desenhar(quadro(0, 0));

    expect(parte.desenhar(quadro(6000, 16))).toBe(false);

    expect(acesos()).toEqual([5]);
  });

  test('numa janela baixa, solta e não deixa nada escrito', () => {
    const { parte, quadro, dataset, nomes, paineis, espaco } = montar();
    parte.desenhar(quadro(2100));

    espaco.matches = false;
    parte.desenhar(quadro(2100, 16));

    expect(dataset).toEqual({});
    expect([...nomes, ...paineis].map(({ style }) => Object.values(style).join(''))).toEqual(
      Array(12).fill(''),
    );
  });

  test('medida e não cabendo, solta, e não tenta de novo no mesmo tamanho de tela', () => {
    const { parte, quadro, dataset, nomes } = montar();
    parte.desenhar(quadro(2100));
    nomes[5].offsetWidth = 700;

    parte.medir(quadro(0));
    parte.desenhar(quadro(2100, 16));
    expect(dataset).toEqual({});
    parte.medir(quadro(0));
    parte.desenhar(quadro(2100, 32));

    expect(dataset).toEqual({});
  });

  test('medida no topo da página, conta o cabeçalho rolado, que é mais baixo', () => {
    const { parte, quadro, dataset, nomes } = montar();
    parte.desenhar(quadro(2100));
    nomes[0].offsetTop = 62;

    parte.medir(quadro(0));
    parte.desenhar(quadro(2100, 16));

    expect(dataset).toEqual({ cena: '' });
  });

  test('com o cabeçalho mais alto, por causa da fonte do navegador, solta', () => {
    const { parte, quadro, dataset, nomes, cabecalho } = montar();
    parte.desenhar(quadro(2100));
    nomes[0].offsetTop = 62;
    cabecalho.offsetHeight = 116;

    parte.medir(quadro(0));
    parte.desenhar(quadro(2100, 16));

    expect(dataset).toEqual({});
  });

  test('noutro tamanho de tela, tenta de novo', () => {
    const { parte, quadro, dataset, nomes } = montar();
    parte.desenhar(quadro(2100));
    nomes[5].offsetWidth = 700;
    parte.medir(quadro(0));
    parte.desenhar(quadro(2100, 16));

    parte.desenhar({ ...quadro(2100, 32), largura: 1400 });

    expect(dataset).toEqual({ cena: '' });
  });

  test('medida com a fonte reserva e não cabendo, tenta de novo quando a fonte do site chega', async () => {
    const { parte, quadro, dataset, nomes, fontesChegaram } = montar();
    parte.desenhar(quadro(2100));
    nomes[5].offsetWidth = 700;
    parte.medir(quadro(0));
    parte.desenhar(quadro(2100, 16));
    expect(dataset).toEqual({});

    fontesChegaram();
    await Promise.resolve();
    parte.desenhar(quadro(2100, 32));

    expect(dataset).toEqual({ cena: '' });
  });

  test('com movimento reduzido ou na impressão, solta', () => {
    const { parte, quadro, dataset, acesos } = montar();
    parte.desenhar(quadro(2100));

    parte.soltar(quadro(2100));

    expect(dataset).toEqual({});
    expect(acesos()).toEqual([]);
  });

  test('com o zoom de pinça, continua presa e mostra pronto o serviço em que a rolagem está', () => {
    const { parte, quadro, dataset, zoom, acesos } = montar();
    parte.desenhar(quadro(2100));

    zoom.scale = 2;
    parte.soltar(quadro(2700));

    expect(dataset).toEqual({ cena: '' });
    expect(acesos()).toEqual([3]);
  });
});
