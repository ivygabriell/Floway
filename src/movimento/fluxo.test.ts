import { expect, test } from 'vitest';
import { progresso } from './contas';
import { jeitoDoFluxo, trechoDoFim } from './fluxo';

// A palavra começa 216 px antes do fim da página, e a rolagem acaba em 4000 px.
const trecho = trechoDoFim(216, 4000);

test('R-12: ao entrar na tela, a palavra ainda não começou a se completar', () => {
  expect(progresso(trecho, 4000 - 216)).toBe(0);
});

test('R-12: no fim da rolagem, a palavra está completa, mesmo que ela pare numa fração de px', () => {
  expect(progresso(trecho, 3998.5)).toBe(1);
});

test('R-12: no meio do caminho, a palavra está pela metade', () => {
  expect(progresso(trecho, (4000 - 216 + 3998) / 2)).toBe(0.5);
});

test('R-12: numa página que nem rola, a palavra já está completa', () => {
  expect(progresso(trechoDoFim(216, 0), 0)).toBe(1);
});

test('R-12: no começo, a parte cheia está recolhida para cima, e as letras miúdas, apagadas', () => {
  expect(jeitoDoFluxo(0)).toEqual({
    cheia: { transform: 'translateY(-0.73em)' },
    palavra: { transform: 'translateY(0.73em)' },
    letras: { opacity: '0', transform: 'translateY(0.12em)' },
  });
});

test('R-12: a palavra não sai do lugar enquanto a parte cheia desce', () => {
  const { cheia, palavra } = jeitoDoFluxo(0.337);
  const em = (jeito: { transform: string }) => Number.parseFloat(jeito.transform.replace('translateY(', ''));

  expect(em(cheia)).toBeLessThan(0);
  expect(em(cheia) + em(palavra)).toBe(0);
});

test('R-12: completa, nada fica deslocado nem transparente', () => {
  expect(jeitoDoFluxo(1)).toEqual({
    cheia: { transform: 'none' },
    palavra: { transform: 'none' },
    letras: { opacity: '1', transform: 'none' },
  });
});
