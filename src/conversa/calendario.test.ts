import { expect, test } from 'vitest';
import { moverFoco, mudarMes, ondeComeca, semanasDoMes } from './calendario';

// Uma terça: os dias vão de quarta, 23 de dezembro de 2026, a sexta, 19 de fevereiro de 2027.
const HOJE = '2026-12-22';

test('R-07: dezembro de 2026 tem cinco semanas, de domingo a sábado, com os dias de fora vazios', () => {
  const semanas = semanasDoMes('2026-12-28');

  expect(semanas).toHaveLength(5);
  expect(semanas[0]).toEqual([
    null,
    null,
    '2026-12-01',
    '2026-12-02',
    '2026-12-03',
    '2026-12-04',
    '2026-12-05',
  ]);
  expect(semanas[4]).toEqual([
    '2026-12-27',
    '2026-12-28',
    '2026-12-29',
    '2026-12-30',
    '2026-12-31',
    null,
    null,
  ]);
});

test('R-07: um mês que começa na sexta e tem 31 dias ocupa seis semanas', () => {
  const semanas = semanasDoMes('2027-01-15');

  expect(semanas).toHaveLength(6);
  expect(semanas[5]).toEqual(['2027-01-31', null, null, null, null, null, null]);
});

test('R-07: fevereiro de ano bissexto termina no dia 29', () => {
  expect(semanasDoMes('2028-02-10').flat().filter(Boolean).at(-1)).toBe('2028-02-29');
});

test('R-07: fevereiro de ano comum termina no dia 28', () => {
  expect(semanasDoMes('2027-02-10').flat().filter(Boolean).at(-1)).toBe('2027-02-28');
});

test('R-07: sem escolha, o calendário começa no primeiro dia permitido', () => {
  expect(ondeComeca(null, HOJE)).toBe('2026-12-23');
});

test('R-07: na sexta, 18, o calendário começa na segunda, 21', () => {
  expect(ondeComeca(null, '2026-12-18')).toBe('2026-12-21');
});

test('R-07: na quinta, 31 de dezembro, o calendário já começa em janeiro', () => {
  expect(ondeComeca(null, '2026-12-31')).toBe('2027-01-01');
});

test('R-07: com um dia escolhido, o calendário começa nele', () => {
  expect(ondeComeca('2027-01-14', HOJE)).toBe('2027-01-14');
});

test('R-07: se o dia em foco ficou para trás, o calendário começa no primeiro permitido', () => {
  expect(ondeComeca('2026-12-21', HOJE)).toBe('2026-12-23');
});

test('R-07: a seta para a direita vai ao dia seguinte', () => {
  expect(moverFoco('2026-12-28', 'ArrowRight', HOJE)).toBe('2026-12-29');
});

test('R-07: a seta para a esquerda volta um dia', () => {
  expect(moverFoco('2026-12-29', 'ArrowLeft', HOJE)).toBe('2026-12-28');
});

test('R-07: a seta para baixo vai à semana seguinte, mesmo que seja outro ano', () => {
  expect(moverFoco('2026-12-28', 'ArrowDown', HOJE)).toBe('2027-01-04');
});

test('R-07: a seta para cima vai à semana anterior', () => {
  expect(moverFoco('2027-01-04', 'ArrowUp', HOJE)).toBe('2026-12-28');
});

test('R-07: as setas passam pelo fim de semana, para o leitor de tela dizer que ele não pode', () => {
  expect(moverFoco('2027-01-08', 'ArrowRight', HOJE)).toBe('2027-01-09');
});

test('R-07: antes do primeiro dia permitido, as setas param nele', () => {
  expect(moverFoco('2026-12-23', 'ArrowLeft', HOJE)).toBe('2026-12-23');
  expect(moverFoco('2026-12-28', 'ArrowUp', HOJE)).toBe('2026-12-23');
});

test('R-07: depois do último dia permitido, as setas param nele', () => {
  expect(moverFoco('2027-02-19', 'ArrowRight', HOJE)).toBe('2027-02-19');
  expect(moverFoco('2027-02-17', 'ArrowDown', HOJE)).toBe('2027-02-19');
});

test('R-07: Home vai ao domingo da semana, e End, ao sábado', () => {
  expect(moverFoco('2027-01-06', 'Home', HOJE)).toBe('2027-01-03');
  expect(moverFoco('2027-01-06', 'End', HOJE)).toBe('2027-01-09');
});

test('R-07: Page Down vai ao mesmo dia do mês seguinte', () => {
  expect(moverFoco('2026-12-28', 'PageDown', HOJE)).toBe('2027-01-28');
});

test('R-07: Page Up vai ao mesmo dia do mês anterior', () => {
  expect(moverFoco('2027-01-28', 'PageUp', HOJE)).toBe('2026-12-28');
});

test('R-07: sem mês permitido naquela direção, Page Up e Page Down não saem do lugar', () => {
  expect(moverFoco('2026-12-28', 'PageUp', HOJE)).toBe('2026-12-28');
  expect(moverFoco('2027-02-10', 'PageDown', HOJE)).toBe('2027-02-10');
});

test('R-07: outra tecla não é do calendário', () => {
  expect(moverFoco('2026-12-28', 'a', HOJE)).toBeNull();
  expect(moverFoco('2026-12-28', 'Tab', HOJE)).toBeNull();
});

test('R-07: se o mês seguinte não tem o dia, vale o último dele', () => {
  expect(mudarMes('2028-01-31', 1, '2028-01-10')).toBe('2028-02-29');
});

test('R-07: ao mudar de mês, o foco não passa do último dia permitido', () => {
  expect(mudarMes('2027-01-28', 1, HOJE)).toBe('2027-02-19');
});

test('R-07: ao voltar um mês, o foco não fica antes do primeiro dia permitido', () => {
  expect(mudarMes('2027-01-04', -1, HOJE)).toBe('2026-12-23');
});

test('R-07: não há mês antes do primeiro dia permitido nem depois do último', () => {
  expect(mudarMes('2026-12-28', -1, HOJE)).toBeNull();
  expect(mudarMes('2027-02-10', 1, HOJE)).toBeNull();
});
