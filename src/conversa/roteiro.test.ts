import { expect, test } from 'vitest';
import { avisoDoErro, passoDe, proximoPasso, ROTEIRO } from './roteiro';

test('R-06: as perguntas vêm na ordem do requisito', () => {
  expect(ROTEIRO.map((p) => p.id)).toEqual(['dor', 'tipo', 'clinica', 'nome']);
});

test('R-06: as perguntas são as das telas aprovadas', () => {
  expect(ROTEIRO.map((p) => p.pergunta)).toEqual([
    'O que mais toma tempo da recepção hoje?',
    'A sua clínica é de quê?',
    'Qual é o nome da clínica?',
    'Como você se chama?',
  ]);
});

test('R-06: as opções da primeira pergunta são as quatro do requisito', () => {
  expect(ROTEIRO[0].opcoes).toEqual([
    'Confirmar consultas',
    'Responder mensagens',
    'Organizar a agenda',
    'Outra coisa',
  ]);
});

test('R-06: as opções da segunda pergunta são as quatro do requisito', () => {
  expect(ROTEIRO[1].opcoes).toEqual(['Odontologia', 'Estética', 'As duas', 'Outra']);
});

test('R-06: o nome da clínica e o da pessoa são só de escrever', () => {
  expect([ROTEIRO[2].opcoes, ROTEIRO[3].opcoes]).toEqual([[], []]);
});

test('R-06: a conversa começa pela primeira pergunta', () => {
  expect(proximoPasso({})?.id).toBe('dor');
});

test('R-06: depois da primeira resposta vem a segunda pergunta', () => {
  expect(proximoPasso({ dor: 'Outra coisa' })?.id).toBe('tipo');
});

test('R-06: a próxima pergunta é a primeira sem resposta, na ordem', () => {
  expect(proximoPasso({ dor: 'Outra coisa', clinica: 'Clínica Exemplo' })?.id).toBe('tipo');
});

test('R-06: com as quatro respondidas, não há próxima pergunta', () => {
  expect(
    proximoPasso({ dor: 'Outra coisa', tipo: 'Outra', clinica: 'Clínica Exemplo', nome: 'Ana' }),
  ).toBeNull();
});

test('R-06: enviar vazio numa pergunta com opções avisa para escrever ou tocar', () => {
  expect(avisoDoErro(passoDe('dor'), { erro: 'vazia', tamanho: 0 })).toBe(
    'Escreva uma resposta ou toque numa opção.',
  );
});

test('R-06: enviar vazio numa pergunta só de escrever não fala em opção', () => {
  expect(avisoDoErro(passoDe('nome'), { erro: 'vazia', tamanho: 0 })).toBe(
    'Escreva uma resposta para seguir.',
  );
});

test('R-06: passar do limite avisa o limite e quanto foi escrito', () => {
  expect(avisoDoErro(passoDe('nome'), { erro: 'longa', tamanho: 301 })).toBe(
    'São até 300 caracteres. Você escreveu 301.',
  );
});

test('R-06: nenhuma pergunta pede telefone nem e-mail', () => {
  expect(ROTEIRO.map((p) => p.pergunta).join(' ')).not.toMatch(/telefone|celular|e-?mail|whatsapp/i);
});

test('R-06: nenhum texto da conversa diz ou sugere IA ou alguém ao vivo', () => {
  expect(JSON.stringify(ROTEIRO)).not.toMatch(
    /\bIA\b|inteligência|assistente|\brobô|\bbot\b|online|ao vivo|digitando|atendente/i,
  );
});
