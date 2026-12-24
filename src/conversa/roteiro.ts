// O roteiro da conversa (R-06 e R-07): as perguntas, na ordem, e o que dizer quando a resposta não serve.
// Não conhece a página. Os textos são os das telas R-06-conversa-* e R-07-conversa-calendario.
import { LIMITE, type PassoDeTexto, type Periodo, type Recusa, type Respostas } from './estado';

export type PassoEscrito = {
  id: PassoDeTexto;
  /** O nome curto do passo, para "Mudar resposta: ...". */
  rotulo: string;
  pergunta: string;
  /** As respostas de tocar. Vazio: só de escrever. */
  opcoes: readonly string[];
  /** O dado que o campo pede, para o navegador preencher o que já sabe (WCAG 1.3.5). */
  autocompletar: 'off' | 'organization' | 'given-name';
};
/** A última pergunta, que se responde no calendário. */
export type PassoDoDia = { id: 'preferencia'; rotulo: string; pergunta: string };
export type Passo = PassoEscrito | PassoDoDia;

type Passos = Record<PassoDeTexto, PassoEscrito> & { preferencia: PassoDoDia };

const PASSOS: Passos = {
  dor: {
    id: 'dor',
    rotulo: 'O que mais toma tempo',
    pergunta: 'O que mais toma tempo da recepção hoje?',
    opcoes: ['Confirmar consultas', 'Responder mensagens', 'Organizar a agenda', 'Outra coisa'],
    autocompletar: 'off',
  },
  tipo: {
    id: 'tipo',
    rotulo: 'Tipo de clínica',
    pergunta: 'A sua clínica é de quê?',
    opcoes: ['Odontologia', 'Estética', 'As duas', 'Outra'],
    autocompletar: 'off',
  },
  clinica: {
    id: 'clinica',
    rotulo: 'Clínica',
    pergunta: 'Qual é o nome da clínica?',
    opcoes: [],
    autocompletar: 'organization',
  },
  nome: {
    id: 'nome',
    rotulo: 'Seu nome',
    pergunta: 'Como você se chama?',
    opcoes: [],
    autocompletar: 'given-name',
  },
  preferencia: {
    id: 'preferencia',
    rotulo: 'Preferência para conversar',
    pergunta: 'Que dia fica melhor para a gente conversar?',
  },
};

export const ROTEIRO: readonly Passo[] = [
  PASSOS.dor,
  PASSOS.tipo,
  PASSOS.clinica,
  PASSOS.nome,
  PASSOS.preferencia,
];

export const passoDe = <Id extends keyof Passos>(id: Id): Passos[Id] => PASSOS[id];

export const PERIODOS: readonly { valor: Periodo; nome: string }[] = [
  { valor: 'manha', nome: 'Manhã' },
  { valor: 'tarde', nome: 'Tarde' },
  { valor: 'tanto-faz', nome: 'Tanto faz' },
];

/** O calendário é preferência, e não reserva: a tela diz isso. */
export const SO_PREFERENCIA = 'É só a sua preferência. A gente combina o horário no WhatsApp.';

/** A página ficou aberta, e o dia escolhido passou. */
export const DIA_VENCIDO =
  'O dia que você escolheu não está mais disponível. Escolha outro ou siga sem escolher.';

/** A primeira pergunta sem resposta, ou nenhuma, quando a conversa acabou. */
export const proximoPasso = (respostas: Respostas): Passo | null =>
  ROTEIRO.find((p) => respostas[p.id] === undefined) ?? null;

/** O que dizer quando a resposta não serve. */
export function avisoDoErro(passo: PassoEscrito, { erro, tamanho }: Recusa): string {
  if (erro === 'longa') return `São até ${LIMITE} caracteres. Você escreveu ${tamanho}.`;
  return passo.opcoes.length > 0
    ? 'Escreva uma resposta ou toque numa opção.'
    : 'Escreva uma resposta para seguir.';
}
