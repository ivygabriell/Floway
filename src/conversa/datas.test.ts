import { afterEach, expect, test, vi } from 'vitest';
import {
  diaDaSemana,
  diaEMes,
  diaPorExtenso,
  hojeNoAparelho,
  limites,
  mesEAno,
  podeEscolher,
  somarDias,
} from './datas';

afterEach(() => vi.unstubAllEnvs());

test('R-07: às 23 h em São Paulo, hoje ainda é hoje, embora já seja amanhã em UTC', () => {
  vi.stubEnv('TZ', 'America/Sao_Paulo');

  expect(hojeNoAparelho(new Date('2026-12-23T02:00:00Z'))).toBe('2026-12-22');
});

test('R-07: à meia-noite em São Paulo, hoje vira', () => {
  vi.stubEnv('TZ', 'America/Sao_Paulo');

  expect(hojeNoAparelho(new Date('2026-12-23T02:59:59Z'))).toBe('2026-12-22');
  expect(hojeNoAparelho(new Date('2026-12-23T03:00:00Z'))).toBe('2026-12-23');
});

test('R-07: num aparelho em Tóquio, hoje é o dia de Tóquio, embora em UTC ainda seja ontem', () => {
  vi.stubEnv('TZ', 'Asia/Tokyo');

  expect(hojeNoAparelho(new Date('2026-12-22T16:00:00Z'))).toBe('2026-12-23');
});

test('R-07: o dia e o mês de um algarismo ganham o zero, para os dias se compararem como texto', () => {
  expect(hojeNoAparelho(new Date(2027, 0, 4, 12))).toBe('2027-01-04');
});

test('R-07: somar um dia atravessa o mês e o ano', () => {
  expect(somarDias('2026-12-31', 1)).toBe('2027-01-01');
});

test('R-07: tirar um dia volta o mês e o ano', () => {
  expect(somarDias('2027-01-01', -1)).toBe('2026-12-31');
});

test('R-07: em ano bissexto, depois de 28 de fevereiro vem 29', () => {
  expect(somarDias('2028-02-28', 1)).toBe('2028-02-29');
});

test('R-07: em ano comum, depois de 28 de fevereiro vem 1º de março', () => {
  expect(somarDias('2027-02-28', 1)).toBe('2027-03-01');
});

test('R-07: o dia da semana vai do domingo, 0, ao sábado, 6', () => {
  expect(diaDaSemana('2026-12-27')).toBe(0);
  expect(diaDaSemana('2026-12-28')).toBe(1);
  expect(diaDaSemana('2026-12-26')).toBe(6);
});

test('R-07: no meio da semana, o primeiro dia é amanhã', () => {
  expect(limites('2026-12-22').primeiro).toBe('2026-12-23');
});

test('R-07: na sexta, o primeiro dia é a segunda', () => {
  expect(limites('2026-12-18').primeiro).toBe('2026-12-21');
});

test('R-07: no sábado, o primeiro dia é a segunda', () => {
  expect(limites('2026-12-19').primeiro).toBe('2026-12-21');
});

test('R-07: no domingo, o primeiro dia é a segunda', () => {
  expect(limites('2026-12-20').primeiro).toBe('2026-12-21');
});

test('R-07: na quinta, 31 de dezembro, o primeiro dia já é do ano seguinte', () => {
  expect(limites('2026-12-31').primeiro).toBe('2027-01-01');
});

test('R-07: em 28 de fevereiro de ano bissexto, dá para escolher o dia 29', () => {
  expect(limites('2028-02-28').primeiro).toBe('2028-02-29');
  expect(podeEscolher('2028-02-29', '2028-02-28')).toBe(true);
});

test('R-07: o último dia é 60 dias à frente quando ele é dia de semana', () => {
  expect(limites('2026-12-22').ultimo).toBe('2027-02-19');
});

test('R-07: quando 60 dias à frente cai no domingo, o último dia é a sexta', () => {
  expect(limites('2026-12-23').ultimo).toBe('2027-02-19');
  expect(limites('2026-12-24').ultimo).toBe('2027-02-22');
});

test('R-07: o último dia permitido pode, e o dia de semana seguinte não', () => {
  expect(podeEscolher('2027-02-22', '2026-12-24')).toBe(true);
  expect(podeEscolher('2027-02-23', '2026-12-24')).toBe(false);
});

test('R-07: ontem e hoje não podem, e amanhã pode', () => {
  expect(podeEscolher('2026-12-21', '2026-12-22')).toBe(false);
  expect(podeEscolher('2026-12-22', '2026-12-22')).toBe(false);
  expect(podeEscolher('2026-12-23', '2026-12-22')).toBe(true);
});

test('R-07: sexta pode, e o sábado e o domingo não', () => {
  expect(podeEscolher('2027-01-08', '2026-12-22')).toBe(true);
  expect(podeEscolher('2027-01-09', '2026-12-22')).toBe(false);
  expect(podeEscolher('2027-01-10', '2026-12-22')).toBe(false);
});

test('R-07: o nome do dia para o leitor de tela é completo, como no design system', () => {
  expect(diaPorExtenso('2027-02-11')).toBe('quinta-feira, 11 de fevereiro de 2027');
});

test('R-07: num fuso atrás de UTC, o nome do dia não volta para a véspera', () => {
  vi.stubEnv('TZ', 'America/Sao_Paulo');

  expect(diaPorExtenso('2027-02-11')).toBe('quinta-feira, 11 de fevereiro de 2027');
  expect(diaEMes('2026-12-28')).toBe('segunda-feira, 28 de dezembro');
});

test('R-07: na mensagem o dia vai sem o ano, como na tela aprovada', () => {
  expect(diaEMes('2026-12-28')).toBe('segunda-feira, 28 de dezembro');
});

test('R-07: o título do mês começa com maiúscula, como na tela aprovada', () => {
  expect(mesEAno('2026-12-28')).toBe('Dezembro de 2026');
});
