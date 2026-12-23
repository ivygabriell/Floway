// O roteiro da conversa (R-06): as perguntas, na ordem, e o que dizer quando a resposta não serve.
// Não conhece a página. Os textos são os das telas R-06-conversa-*.
import { LIMITE, type PassoDeTexto, type Recusa, type Respostas } from './estado';

export type Passo = {
  id: PassoDeTexto;
  /** O nome curto do passo, para "Mudar resposta: ...". */
  rotulo: string;
  pergunta: string;
  /** As respostas de tocar. Vazio: só de escrever. */
  opcoes: readonly string[];
  /** O dado que o campo pede, para o navegador preencher o que já sabe (WCAG 1.3.5). */
  autocompletar: 'off' | 'organization' | 'given-name';
};

const PASSOS: Record<PassoDeTexto, Passo> = {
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
};

export const ROTEIRO: readonly Passo[] = [PASSOS.dor, PASSOS.tipo, PASSOS.clinica, PASSOS.nome];

export const passoDe = (id: PassoDeTexto): Passo => PASSOS[id];

/** A primeira pergunta sem resposta, ou nenhuma, quando a conversa acabou. */
export const proximoPasso = (respostas: Respostas): Passo | null =>
  ROTEIRO.find((p) => respostas[p.id] === undefined) ?? null;

/** O que dizer quando a resposta não serve. */
export function avisoDoErro(passo: Passo, { erro, tamanho }: Recusa): string {
  if (erro === 'longa') return `São até ${LIMITE} caracteres. Você escreveu ${tamanho}.`;
  return passo.opcoes.length > 0
    ? 'Escreva uma resposta ou toque numa opção.'
    : 'Escreva uma resposta para seguir.';
}
