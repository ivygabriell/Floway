import { expect, test } from 'vitest';
import { lerWhatsapp } from './config';

test('sem a variável, o WhatsApp é o número de teste, que não existe', () => {
  expect(lerWhatsapp(undefined)).toBe('5500000000000');
});

test('o número em formato internacional, só com dígitos, passa como está', () => {
  expect(lerWhatsapp('550000000000')).toBe('550000000000');
});

test('a variável vazia é recusada', () => {
  expect(() => lerWhatsapp('')).toThrow('VITE_WHATSAPP');
});

test('o número com sinal de mais é recusado', () => {
  expect(() => lerWhatsapp('+5500000000000')).toThrow('VITE_WHATSAPP');
});

test('o número com espaço é recusado', () => {
  expect(() => lerWhatsapp('55 00000000000')).toThrow('VITE_WHATSAPP');
});

test('o número com dígitos demais é recusado', () => {
  expect(() => lerWhatsapp('5500000000000000')).toThrow('VITE_WHATSAPP');
});

// Um celular de Goiânia só com o DDD viraria um número da Indonésia, que usa o código 62.
test('o celular só com o DDD, sem o 55, é recusado', () => {
  expect(() => lerWhatsapp('62000000000')).toThrow('VITE_WHATSAPP');
});

test('o fixo só com o DDD, sem o 55, é recusado', () => {
  expect(() => lerWhatsapp('6200000000')).toThrow('VITE_WHATSAPP');
});

test('o celular do DDD 55 sem o código do país é recusado', () => {
  expect(() => lerWhatsapp('55000000000')).toThrow('VITE_WHATSAPP');
});

// O valor entra num endereço dentro do HTML: nada além de dígitos pode passar.
test('um valor que mudaria o endereço é recusado', () => {
  expect(() => lerWhatsapp('5500000000000?text=oi')).toThrow('VITE_WHATSAPP');
});

test('a mensagem de erro não repete o valor recusado', () => {
  expect(() => lerWhatsapp('+5500000000000')).toThrow(/^(?!.*\+55).*$/);
});
