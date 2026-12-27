import { describe, expect, test } from 'vitest';
import { amaciar, aparelho, cartao, ehModoDeCartao, palavra, progresso, trecho } from './contas';

const TELA = 1000;

describe('R-10: o trecho da rolagem em que um elemento chega', () => {
  test('vai da posição em que o topo dele entra na tela até a posição em que ele para', () => {
    // Topo a 3000 px: a 90% da tela com a rolagem em 2100, e a 50% com ela em 2500.
    expect(trecho(3000, 0.9, 0.5, TELA, [0, 9000])).toEqual({ inicio: 2100, fim: 2500 });
  });

  test('numa parada no meio do trecho, o elemento termina de chegar antes dela', () => {
    expect(trecho(3000, 0.9, 0.5, TELA, [0, 2400, 9000])).toEqual({ inicio: 2100, fim: 2398 });
  });

  test('uma parada antes de o elemento aparecer, ou depois de ele chegar, não muda o trecho', () => {
    expect(trecho(3000, 0.9, 0.5, TELA, [2100, 2502])).toEqual({ inicio: 2100, fim: 2500 });
  });

  test('o que já aparece ao abrir abre pronto, e continua pronto na rolagem elástica do iPhone', () => {
    const naAbertura = trecho(800, 0.9, 0.5, TELA, [0, 9000]);
    expect(progresso(naAbertura, 0)).toBe(1);
    expect(progresso(naAbertura, -60)).toBe(1);
  });

  test('o que adianta para caber no fim e passa a aparecer ao abrir também abre pronto', () => {
    expect(progresso(trecho(1000, 0.9, 0.5, TELA, [0, 150]), 0)).toBe(1);
  });

  test('perto do fim da página, termina antes de a rolagem acabar, e começa ainda ao entrar na tela', () => {
    expect(trecho(3000, 0.9, 0.5, TELA, [0, 2402])).toEqual({ inicio: 2100, fim: 2400 });
  });

  test('sem rolagem que chegue, começa antes, para a chegada nunca ficar com menos da metade do trecho', () => {
    expect(trecho(3000, 0.9, 0.5, TELA, [0, 2202])).toEqual({ inicio: 2000, fim: 2200 });
  });

  test('numa página que nem rola, o elemento já está pronto', () => {
    expect(progresso(trecho(700, 0.9, 0.5, TELA, [0, 0]), 0)).toBe(1);
  });
});

describe('R-10: o progresso da chegada', () => {
  const chegada = { inicio: 1000, fim: 1400 };

  test('antes do trecho, é zero', () => {
    expect(progresso(chegada, 999)).toBe(0);
  });

  test('no meio do trecho, é a metade', () => {
    expect(progresso(chegada, 1200)).toBe(0.5);
  });

  test('depois do trecho, é um', () => {
    expect(progresso(chegada, 1401)).toBe(1);
  });

  test('começa e assenta devagar: em um quarto do trecho, andou menos de um quarto', () => {
    expect(progresso(chegada, 1100)).toBeCloseTo(0.156, 3);
  });
});

describe('R-10: cada palavra do título sobe 0,3 em e aparece', () => {
  test('antes da chegada, a palavra está embaixo e invisível', () => {
    expect(palavra(0, 0, 4)).toEqual({ opacity: '0', transform: 'translateY(0.3em)' });
  });

  test('no fim, a última palavra está pronta e sem transformação', () => {
    expect(palavra(1, 3, 4)).toEqual({ opacity: '1', transform: 'none' });
  });

  test('as palavras chegam uma depois da outra', () => {
    expect(palavra(0.25, 0, 4)).toEqual({ opacity: '0.75', transform: 'translateY(0.075em)' });
    expect(palavra(0.25, 1, 4)).toEqual({ opacity: '0.25', transform: 'translateY(0.225em)' });
    expect(palavra(0.25, 2, 4)).toEqual({ opacity: '0', transform: 'translateY(0.3em)' });
  });

  test('um título de uma palavra só também se completa', () => {
    expect(palavra(1, 0, 1)).toEqual({ opacity: '1', transform: 'none' });
  });
});

describe('R-10: os cartões da rotina sobem 56 px, com 18 graus de giro que assentam em 3', () => {
  test('o primeiro espera embaixo, girado para dentro, preso pela borda direita', () => {
    expect(cartao('cartoes', 0, 0, 3, false)).toEqual({
      opacity: '0',
      transform: 'perspective(1100px) translateY(56px) rotateY(21deg)',
      transformOrigin: '100% 50%',
    });
  });

  test('o último gira para o outro lado, preso pela borda esquerda', () => {
    expect(cartao('cartoes', 0, 2, 3, false)).toEqual({
      opacity: '0',
      transform: 'perspective(1100px) translateY(56px) rotateY(-21deg)',
      transformOrigin: '0% 50%',
    });
  });

  test('o do meio só sobe', () => {
    expect(cartao('cartoes', 0, 1, 3, false).transform).toBe('perspective(1100px) translateY(56px)');
  });

  test('no fim, os das pontas assentam em 3 graus', () => {
    expect(cartao('cartoes', 1, 0, 3, false)).toEqual({
      opacity: '1',
      transform: 'perspective(1100px) rotateY(3deg)',
      transformOrigin: '100% 50%',
    });
  });

  test('no fim, o do meio fica sem transformação', () => {
    expect(cartao('cartoes', 1, 1, 3, false).transform).toBe('none');
  });

  test('o texto do cartão já se lê por inteiro num sexto da chegada', () => {
    expect(cartao('cartoes', 1 / 6, 1, 3, false).opacity).toBe('1');
  });

  test('no celular, um embaixo do outro, todos sobem inclinados e assentam retos', () => {
    expect(cartao('cartoes', 0, 0, 3, true)).toEqual({
      opacity: '0',
      transform: 'perspective(1100px) translateY(50px) rotateX(-12deg)',
      transformOrigin: '50% 0%',
    });
    expect(cartao('cartoes', 1, 0, 3, true).transform).toBe('none');
  });
});

describe('R-10: os outros gestos aprovados', () => {
  test('o livro abre com 24 graus de giro que assentam em 3', () => {
    expect(cartao('livro', 0.5, 0, 2, false).transform).toBe(
      'perspective(1400px) translateY(30px) rotateY(15deg)',
    );
    expect(cartao('livro', 1, 1, 2, false).transform).toBe('perspective(1400px) rotateY(-3deg)');
  });

  test('a escada sobe degrau por degrau, com 14 graus, todos para o mesmo lado', () => {
    expect(cartao('escada', 0.25, 0, 3, false).transform).toBe(
      'perspective(1200px) translateY(28px) rotateY(-10deg)',
    );
    expect(cartao('escada', 0.25, 1, 3, false).transform).toBe(
      'perspective(1200px) translateY(56px) rotateY(-17deg)',
    );
    expect(cartao('escada', 1, 2, 3, false).transform).toBe('perspective(1200px) rotateY(-3deg)');
  });

  test('o que inclina sai de 12 graus e assenta reto, no celular e no computador', () => {
    expect(cartao('inclina', 0, 0, 1, false).transform).toBe(
      'perspective(1200px) translateY(50px) rotateX(-12deg)',
    );
    expect(cartao('inclina', 1, 0, 1, false).transform).toBe('none');
    expect(cartao('inclina', 1, 0, 1, true).transform).toBe('none');
  });

  test('uma marcação que não existe não é um gesto', () => {
    expect(ehModoDeCartao('livro')).toBe(true);
    expect(ehModoDeCartao('livros')).toBe(false);
    expect(ehModoDeCartao('toString')).toBe(false);
  });
});

describe('R-10: o celular do case em destaque sobe 70 px, com 24 graus de giro', () => {
  test('antes da chegada, espera embaixo e girado, já à vista', () => {
    expect(aparelho(0)).toEqual({
      opacity: '1',
      transform: 'perspective(1300px) translateY(70px) rotateY(-24deg)',
    });
  });

  test('no meio, falta metade da subida e do giro', () => {
    expect(aparelho(0.5).transform).toBe('perspective(1300px) translateY(35px) rotateY(-12deg)');
  });

  test('no fim, assenta reto, como na tela aprovada', () => {
    expect(aparelho(1)).toEqual({ opacity: '1', transform: 'none' });
  });
});

describe('R-10: o desenho acompanha a rolagem com suavidade', () => {
  test('num quadro, anda parte do caminho até a rolagem', () => {
    const y = amaciar(1000, 1100, 1 / 60, TELA);
    expect(y).toBeGreaterThan(1010);
    expect(y).toBeLessThan(1030);
  });

  test('perto o bastante, chega à posição exata', () => {
    expect(amaciar(1099.7, 1100, 1 / 60, TELA)).toBe(1100);
  });

  test('num salto de mais de duas telas, vai direto', () => {
    expect(amaciar(0, 2001, 1 / 60, TELA)).toBe(2001);
  });

  test('ao subir, acompanha do mesmo jeito', () => {
    expect(amaciar(1100, 1000, 1 / 60, TELA)).toBeCloseTo(2100 - amaciar(1000, 1100, 1 / 60, TELA), 6);
  });
});
