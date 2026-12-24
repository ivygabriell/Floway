// O que a página ainda não usa: pedir um quadro com a rolagem parada, para o olhar do bot (R-11, issue #18). O
// resto do rolagem.ts se prova no navegador, em e2e/rolagem.spec.ts.
import { afterEach, expect, test, vi } from 'vitest';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetModules();
});

/** Liga uma parte num navegador de mentira, em que os quadros só passam quando o teste manda. */
async function ligarParte(reduzido: boolean) {
  const quadros: ((agora: number) => void)[] = [];
  vi.stubGlobal('requestAnimationFrame', (f: (agora: number) => void) => quadros.push(f));
  vi.stubGlobal('matchMedia', () => ({ matches: reduzido, addEventListener() {} }));
  vi.stubGlobal('visualViewport', { scale: 1, addEventListener() {} });
  vi.stubGlobal('addEventListener', () => {});
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
    },
  );
  vi.stubGlobal('document', { documentElement: { clientWidth: 390, clientHeight: 844, offsetHeight: 4000 } });
  vi.stubGlobal('innerHeight', 844);
  vi.stubGlobal('scrollY', 0);
  const { acompanhar } = await import('./rolagem');
  const parte = { medir: vi.fn(), desenhar: vi.fn(() => false), soltar: vi.fn() };
  const pedirQuadro = acompanhar(parte);
  const passarQuadros = () => {
    for (const f of quadros.splice(0)) f(0);
  };
  passarQuadros();
  return { parte, pedirQuadro, passarQuadros, quadros };
}

test('R-11: com a página parada, a parte pede um quadro, e só um', async () => {
  const { parte, pedirQuadro, passarQuadros, quadros } = await ligarParte(false);
  expect(quadros).toHaveLength(0);

  pedirQuadro();
  pedirQuadro();
  expect(quadros).toHaveLength(1);
  passarQuadros();

  expect(parte.desenhar).toHaveBeenCalledTimes(2);
  expect(parte.medir).toHaveBeenCalledTimes(1);
  expect(quadros).toHaveLength(0);
});

test('R-11: com movimento reduzido, pedir um quadro não desenha', async () => {
  const { parte, pedirQuadro, passarQuadros } = await ligarParte(true);

  pedirQuadro();
  passarQuadros();

  expect(parte.desenhar).not.toHaveBeenCalled();
  expect(parte.soltar).toHaveBeenCalled();
});
