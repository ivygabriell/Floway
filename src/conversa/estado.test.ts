import { expect, test } from 'vitest';
import { LIMITE, type Respostas, responder } from './estado';

test('R-06: a resposta entra no passo dela', () => {
  expect(responder({}, 'dor', 'Confirmar consultas')).toEqual({
    ok: true,
    respostas: { dor: 'Confirmar consultas' },
  });
});

test('R-06: mudar a primeira resposta mantém as outras três', () => {
  const antes: Respostas = { dor: 'Outra coisa', tipo: 'Estética', clinica: 'Clínica Exemplo', nome: 'Ana' };

  expect(responder(antes, 'dor', 'Organizar a agenda')).toEqual({
    ok: true,
    respostas: { dor: 'Organizar a agenda', tipo: 'Estética', clinica: 'Clínica Exemplo', nome: 'Ana' },
  });
});

test('R-06: responder não mexe nas respostas recebidas', () => {
  const antes: Respostas = { dor: 'Outra coisa' };

  responder(antes, 'dor', 'Organizar a agenda');

  expect(antes).toEqual({ dor: 'Outra coisa' });
});

test('R-06: a resposta vazia é recusada', () => {
  expect(responder({}, 'nome', '')).toEqual({ ok: false, erro: 'vazia', tamanho: 0 });
});

test('R-06: a resposta só com espaços e quebras de linha é recusada como vazia', () => {
  expect(responder({}, 'nome', ' \n\t ')).toEqual({ ok: false, erro: 'vazia', tamanho: 0 });
});

test('R-06: a resposta só com caracteres invisíveis é recusada como vazia', () => {
  expect(responder({}, 'nome', '\u200b\u2060 \u00a0')).toEqual({ ok: false, erro: 'vazia', tamanho: 0 });
});

test('R-06: o caractere invisível que junta um emoji fica na resposta', () => {
  expect(responder({}, 'nome', 'Ana 👩\u200d⚕️')).toEqual({ ok: true, respostas: { nome: 'Ana 👩\u200d⚕️' } });
});

test('R-06: os espaços das pontas saem, e os do meio e as quebras de linha ficam', () => {
  expect(responder({}, 'dor', '  duas\nlinhas aqui \n')).toEqual({
    ok: true,
    respostas: { dor: 'duas\nlinhas aqui' },
  });
});

test('R-06: 300 caracteres passam inteiros', () => {
  expect(responder({}, 'dor', 'a'.repeat(300))).toEqual({
    ok: true,
    respostas: { dor: 'a'.repeat(300) },
  });
});

test('R-06: 301 caracteres são recusados, com o tamanho', () => {
  expect(responder({}, 'dor', 'a'.repeat(301))).toEqual({ ok: false, erro: 'longa', tamanho: 301 });
});

test('caso de abuso 3: 10 mil caracteres são recusados, com o tamanho', () => {
  expect(responder({}, 'dor', 'a'.repeat(10_000))).toEqual({ ok: false, erro: 'longa', tamanho: 10_000 });
});

test('R-06: os espaços das pontas não contam no limite', () => {
  expect(responder({}, 'dor', `  ${'a'.repeat(LIMITE)}  `).ok).toBe(true);
});

test('caso de abuso 1: HTML e script são guardados como texto, sem mudança', () => {
  const texto = '<img src=x onerror=alert(1)><script>alert(2)</script> 😀';

  expect(responder({}, 'clinica', texto)).toEqual({ ok: true, respostas: { clinica: texto } });
});
