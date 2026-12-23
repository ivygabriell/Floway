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

test('o número com mais de 15 dígitos é recusado', () => {
  expect(() => lerWhatsapp('5500000000000000')).toThrow('VITE_WHATSAPP');
});

test('o número sem o código do país é recusado', () => {
  expect(() => lerWhatsapp('000000000')).toThrow('VITE_WHATSAPP');
});

// O valor entra num endereço dentro do HTML: nada além de dígitos pode passar.
test('um valor que mudaria o endereço é recusado', () => {
  expect(() => lerWhatsapp('5500000000000?text=oi')).toThrow('VITE_WHATSAPP');
});

test('a mensagem de erro não repete o valor recusado', () => {
  expect(() => lerWhatsapp('+5500000000000')).toThrow(/^(?!.*\+55).*$/);
});
