// As contas e as decisões da cena dos seis serviços (R-03, R-10): qual serviço acende, onde ela cabe, quando prende
// e quando solta. O que ela mostra na tela se prova no navegador, em e2e/cena.spec.ts e e2e/cena-grade.spec.ts.
import { afterEach, describe, expect, test, vi } from 'vitest';
import { avancar, cabe, cena, desvio, nome, painel, servicoNaRolagem } from './cena';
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

describe('R-10: quem está lendo fica no lugar quando a altura da seção muda', () => {
  // A seção vai de 2000 a 4260 px, e a pessoa está 100 px depois do fim dela.
  const visto = { topo: 2000, alto: 2260, presa: true, rolagem: 4360, altura: 1000, largura: 1000 };

  test('a página encolheu e o navegador não ancorou: compensa a diferença inteira', () => {
    expect(desvio(visto, { ...visto, alto: 1200, presa: false })).toBe(-1060);
  });

  test('a página cresceu e o navegador não ancorou: compensa para o outro lado', () => {
    expect(desvio({ ...visto, alto: 1200, rolagem: 3300 }, { ...visto, rolagem: 3300 })).toBe(1060);
  });

  test('o navegador já ancorou: não compensa de novo', () => {
    expect(desvio(visto, { ...visto, alto: 1200, presa: false, rolagem: 3300 })).toBe(0);
  });

  test('o navegador ficou no meio do caminho: compensa só o que resta', () => {
    expect(desvio(visto, { ...visto, alto: 1200, presa: false, rolagem: 3500 })).toBe(-200);
  });

  test('a altura da seção não mudou: a rolagem é da pessoa', () => {
    expect(desvio(visto, { ...visto, rolagem: 5000 })).toBe(0);
  });

  test('o Safari arredonda a posição no meio da rolagem: menos de 1 px não é mudança de altura', () => {
    // A rolagem suave de um link anda 300 px entre dois quadros, depois da cena e dentro dela.
    for (const rolagem of [4360, 2945])
      expect(
        desvio({ ...visto, rolagem }, { ...visto, topo: 2000.4, alto: 2259.98, rolagem: rolagem + 300 }),
      ).toBe(0);
  });

  test('antes da seção, nada sai do lugar', () => {
    expect(desvio({ ...visto, rolagem: 800 }, { ...visto, rolagem: 800, alto: 1200, presa: false })).toBe(0);
  });

  test('a largura mudou, e a página inteira com ela: fica onde o navegador deixou', () => {
    expect(desvio(visto, { ...visto, alto: 1200, presa: false, largura: 700 })).toBe(0);
  });

  test('girar o aparelho dentro da cena volta ao mesmo ponto do mesmo serviço', () => {
    // No meio do quinto serviço: 4,5 trechos de 210 px. Na tela nova, cada trecho tem 168 px.
    const dentro = { ...visto, rolagem: 2945 };
    const girada = { ...dentro, alto: 1808, altura: 800, largura: 1300 };

    expect(desvio(dentro, girada)).toBeCloseTo(2000 + 4.5 * 168 - 2945);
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
      getBoundingClientRect: () => ({ top: 2000, height: 'cena' in dataset ? 2260 : 1200 }),
    };
    const espaco = { matches: true };
    const papel = { matches: false };
    const semMovimento = { matches: false };
    const zoom = { scale: 1 };
    vi.stubGlobal('matchMedia', (consulta: string) => {
      if (consulta === 'print') return papel;
      return consulta.includes('reduced-motion') ? semMovimento : espaco;
    });
    const avisos = new Map<string, () => void>();
    vi.stubGlobal('addEventListener', (nome: string, acao: () => void) => avisos.set(nome, acao));
    const scrollBy = vi.fn();
    vi.stubGlobal('scrollBy', scrollBy);
    vi.stubGlobal('requestAnimationFrame', vi.fn());
    vi.stubGlobal('visualViewport', zoom);
    let fontesChegaram = () => {};
    const ready = new Promise<void>((pronto) => {
      fontesChegaram = pronto;
    });
    const documento = {
      fonts: { ready },
      readyState: 'complete',
      documentElement: { padding: '0px', fontSize: '16px' },
    };
    vi.stubGlobal('document', documento);
    // No topo da página: 44 px de botão e 14 px de espaço em cima e embaixo.
    const cabecalho = { offsetHeight: 72, padding: '14px' };
    vi.stubGlobal('getComputedStyle', ({ padding, fontSize }: { padding: string; fontSize?: string }) => ({
      paddingTop: padding,
      paddingBottom: padding,
      fontSize,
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
    return {
      parte,
      quadro,
      dataset,
      nomes,
      paineis,
      espaco,
      papel,
      semMovimento,
      avisos,
      zoom,
      acesos,
      fontesChegaram,
      cabecalho,
      documento,
      scrollBy,
    };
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

  test('com o zoom de pinça, a impressão e o movimento reduzido soltam mesmo assim', () => {
    for (const quem of ['papel', 'aviso', 'movimento']) {
      const { parte, quadro, dataset, zoom, papel, semMovimento, avisos } = montar();
      parte.desenhar(quadro(2100));
      zoom.scale = 2;

      if (quem === 'papel') papel.matches = semMovimento.matches = true;
      if (quem === 'movimento') semMovimento.matches = true;
      if (quem === 'aviso') avisos.get('beforeprint')?.();
      parte.soltar(quadro(2700));

      expect(dataset, quem).toEqual({});
    }
  });

  test('depois da impressão, o zoom de pinça volta a manter a cena', () => {
    const { parte, quadro, dataset, zoom, avisos } = montar();
    avisos.get('beforeprint')?.();
    avisos.get('afterprint')?.();
    parte.desenhar(quadro(2100));

    zoom.scale = 2;
    parte.soltar(quadro(2700));

    expect(dataset).toEqual({ cena: '' });
  });

  test('a fonte do navegador voltou ao normal: tenta de novo, sem a pessoa redimensionar', () => {
    const { parte, quadro, dataset, nomes, documento } = montar();
    parte.desenhar(quadro(2100));
    documento.documentElement.fontSize = '34px';
    nomes[5].offsetWidth = 700;
    parte.medir(quadro(0));
    parte.desenhar(quadro(2100, 16));
    expect(dataset).toEqual({});

    documento.documentElement.fontSize = '16px';
    parte.medir(quadro(0));
    parte.desenhar(quadro(2100, 32));

    expect(dataset).toEqual({ cena: '' });
  });

  /** A pessoa lê 100 px depois da cena, e a cena solta. O navegador não ancora a rolagem. */
  function soltarComAPessoaDepois(parte: ReturnType<typeof montar>['parte'], quadro: (y: number) => Quadro) {
    parte.desenhar(quadro(2100));
    parte.medir(quadro(0));
    parte.desenhar(quadro(4360));
    parte.soltar(quadro(4360));
    parte.medir({ ...quadro(0), rolagem: 0 });
    parte.soltar(quadro(4360));
  }

  test('ao soltar, rola uma vez só o que o navegador não ancorou', () => {
    const { parte, quadro, scrollBy } = montar();

    soltarComAPessoaDepois(parte, quadro);

    expect(scrollBy.mock.calls).toEqual([[{ top: -1060, behavior: 'instant' }]]);
  });

  test('enquanto a página carrega, a posição é do navegador', () => {
    const { parte, quadro, scrollBy, documento } = montar();
    documento.readyState = 'interactive';

    soltarComAPessoaDepois(parte, quadro);

    expect(scrollBy).not.toHaveBeenCalled();
  });

  test('no papel, não rola a página', () => {
    const { parte, quadro, scrollBy, papel } = montar();
    parte.desenhar(quadro(2100));
    parte.medir(quadro(0));
    parte.desenhar(quadro(4360));

    papel.matches = true;
    parte.soltar(quadro(4360));
    parte.medir(quadro(0));
    parte.soltar(quadro(4360));

    expect(scrollBy).not.toHaveBeenCalled();
  });

  for (const [onde, rolagem, volta] of [
    ['na cena', 2900, 2900],
    ['depois dela', 4360, 3300],
  ] as const)
    test(`depois da impressão, quem estava ${onde} volta ao mesmo ponto, uma vez só`, () => {
      const { parte, quadro, scrollBy, avisos } = montar();
      parte.desenhar(quadro(2100));
      parte.medir(quadro(0));
      parte.desenhar(quadro(rolagem));

      avisos.get('beforeprint')?.();
      parte.soltar(quadro(rolagem));
      avisos.get('afterprint')?.();
      parte.medir(quadro(0));
      parte.desenhar(quadro(volta));
      parte.medir(quadro(0));
      parte.desenhar(quadro(volta));
      parte.desenhar(quadro(rolagem));

      expect(scrollBy.mock.calls).toEqual(
        rolagem === volta ? [] : [[{ top: rolagem - volta, behavior: 'instant' }]],
      );
    });
});
