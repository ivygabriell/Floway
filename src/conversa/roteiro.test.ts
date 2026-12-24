import { expect, test } from 'vitest';
import {
  avisoDoErro,
  DIA_VENCIDO,
  PERIODOS,
  passoDe,
  proximoPasso,
  ROTEIRO,
  SO_PREFERENCIA,
} from './roteiro';

test('R-06: as perguntas vêm na ordem do requisito', () => {
  expect(ROTEIRO.map((p) => p.id)).toEqual(['dor', 'tipo', 'clinica', 'nome', 'preferencia']);
});

test('R-06: as perguntas são as das telas aprovadas', () => {
  expect(ROTEIRO.map((p) => p.pergunta)).toEqual([
    'O que mais toma tempo da recepção hoje?',
    'A sua clínica é de quê?',
    'Qual é o nome da clínica?',
    'Como você se chama?',
    'Que dia fica melhor para a gente conversar?',
  ]);
});

test('R-06: as opções da primeira pergunta são as quatro do requisito', () => {
  expect(passoDe('dor').opcoes).toEqual([
    'Confirmar consultas',
    'Responder mensagens',
    'Organizar a agenda',
    'Outra coisa',
  ]);
});

test('R-06: as opções da segunda pergunta são as quatro do requisito', () => {
  expect(passoDe('tipo').opcoes).toEqual(['Odontologia', 'Estética', 'As duas', 'Outra']);
});

test('R-06: o nome da clínica e o da pessoa são só de escrever', () => {
  expect([passoDe('clinica').opcoes, passoDe('nome').opcoes]).toEqual([[], []]);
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

const QUATRO = { dor: 'Outra coisa', tipo: 'Outra', clinica: 'Clínica Exemplo', nome: 'Ana' };

test('R-07: depois das quatro, a última pergunta é o dia preferido', () => {
  expect(proximoPasso(QUATRO)?.id).toBe('preferencia');
});

test('R-07: seguir sem escolher responde à última pergunta, e a conversa acaba', () => {
  expect(proximoPasso({ ...QUATRO, preferencia: { dia: null, periodo: null } })).toBeNull();
});

test('R-07: os períodos são os três do requisito', () => {
  expect(PERIODOS.map((p) => p.nome)).toEqual(['Manhã', 'Tarde', 'Tanto faz']);
});

test('R-07: a linha do resumo tem o nome da tela aprovada', () => {
  expect(passoDe('preferencia').rotulo).toBe('Preferência para conversar');
});

test('R-07: a tela diz que é preferência, e não reserva', () => {
  expect(SO_PREFERENCIA).toBe('É só a sua preferência. A gente combina o horário no WhatsApp.');
});

test('R-07: o aviso do dia que venceu diz o que fazer', () => {
  expect(DIA_VENCIDO).toBe(
    'O dia que você escolheu não está mais disponível. Escolha outro ou siga sem escolher.',
  );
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
