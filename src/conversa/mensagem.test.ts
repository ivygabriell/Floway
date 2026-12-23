import { expect, test } from 'vitest';
import type { Respostas } from './estado';
import { enderecoDoWhatsapp, montarMensagem } from './mensagem';

const NUMERO = '5500000000000';
const RESPOSTAS: Respostas = {
  dor: 'Confirmar consultas',
  tipo: 'Odontologia',
  clinica: 'Clínica Exemplo',
  nome: 'Ana',
};
/** A mensagem que o WhatsApp lê do endereço. */
const textoDe = (endereco: string) => new URL(endereco).searchParams.get('text');

test('R-08: a mensagem traz a frase do site, uma linha em branco e cada resposta com o rótulo dela', () => {
  expect(montarMensagem(RESPOSTAS)).toBe(
    [
      'Oi, vim pelo site da Floway.',
      '',
      'O que mais toma tempo: Confirmar consultas',
      'Tipo de clínica: Odontologia',
      'Clínica: Clínica Exemplo',
      'Seu nome: Ana',
    ].join('\n'),
  );
});

test('R-08: a ordem é a do roteiro, seja qual for a ordem das respostas', () => {
  expect(montarMensagem({ nome: 'Ana', dor: 'Outra coisa' })).toBe(
    'Oi, vim pelo site da Floway.\n\nO que mais toma tempo: Outra coisa\nSeu nome: Ana',
  );
});

test('R-08: a quebra de linha, o acento e o emoji da resposta ficam como a pessoa escreveu', () => {
  expect(montarMensagem({ dor: 'Avaliação\ne manutenção 👩\u200d⚕️ 😀' })).toBe(
    'Oi, vim pelo site da Floway.\n\nO que mais toma tempo: Avaliação\ne manutenção 👩\u200d⚕️ 😀',
  );
});

// Colado de outro programa, um emoji pode vir pela metade, e o encodeURIComponent falha com ele.
test('R-08: um emoji cortado ao meio vira o sinal de caractere inválido, e o resto fica', () => {
  expect(montarMensagem({ nome: 'Ana \ud83d e 😀 \ude00' })).toBe(
    'Oi, vim pelo site da Floway.\n\nSeu nome: Ana \ufffd e 😀 \ufffd',
  );
});

test('R-08: com um emoji cortado ao meio, o endereço é montado e leva a mesma mensagem', () => {
  const mensagem = montarMensagem({ nome: 'Ana \ud83d' });

  expect(textoDe(enderecoDoWhatsapp(NUMERO, mensagem))).toBe(mensagem);
});

test('R-08: o endereço é o do wa.me, com o número e a mensagem codificada', () => {
  expect(enderecoDoWhatsapp(NUMERO, 'Oi, é a Ana.\n\nTudo bem? 😀')).toBe(
    'https://wa.me/5500000000000?text=Oi%2C%20%C3%A9%20a%20Ana.%0A%0ATudo%20bem%3F%20%F0%9F%98%80',
  );
});

test('caso de abuso 2: o que parece parte de um endereço chega inteiro e não muda o destino', () => {
  const mensagem = montarMensagem({ nome: 'Ana&text=outra#fim?phone=1%26+1/../2@outro\\' });

  const endereco = new URL(enderecoDoWhatsapp(NUMERO, mensagem));

  expect(endereco.origin + endereco.pathname).toBe('https://wa.me/5500000000000');
  expect([...endereco.searchParams]).toEqual([['text', mensagem]]);
  expect(endereco.hash).toBe('');
  expect(mensagem).toContain('Seu nome: Ana&text=outra#fim?phone=1%26+1/../2@outro\\');
});

test('caso de abuso 1: HTML na resposta vai na mensagem como texto', () => {
  const mensagem = montarMensagem({ clinica: '<img src=x onerror=alert(1)> "Sorriso" & \'Cia\'' });

  expect(textoDe(enderecoDoWhatsapp(NUMERO, mensagem))).toBe(
    'Oi, vim pelo site da Floway.\n\nClínica: <img src=x onerror=alert(1)> "Sorriso" & \'Cia\'',
  );
});

test('R-08: as quatro respostas com 300 caracteres vão inteiras no endereço', () => {
  const mensagem = montarMensagem({
    dor: 'ã'.repeat(300),
    tipo: '😀'.repeat(150),
    clinica: '€'.repeat(300),
    nome: '\n&'.repeat(150),
  });

  expect(textoDe(enderecoDoWhatsapp(NUMERO, mensagem))).toBe(mensagem);
  expect(mensagem.length).toBeGreaterThan(1200);
});
