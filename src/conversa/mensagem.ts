// A mensagem do WhatsApp (R-08): o texto que a pessoa confere e o endereço que o abre. Não conhece a página.
import { diaEMes } from './datas';
import type { Periodo, Preferencia, Respostas } from './estado';
import { type Passo, ROTEIRO } from './roteiro';

/** O começo é fixo: é por ele que a Floway conta os contatos que vêm do site. */
const COMECO = 'Oi, vim pelo site da Floway.';

/**
 * Metade de um emoji, que não é um caractere. Colada numa resposta, faria o encodeURIComponent falhar.
 * Fonte: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/encodeURIComponent#encoding_a_lone_surrogate_throws
 */
const METADE_DE_EMOJI = /\p{Surrogate}/gu;

const NO_PERIODO: Record<Periodo, string> = {
  manha: 'de manhã',
  tarde: 'à tarde',
  'tanto-faz': 'qualquer período',
};

/** Só o que a pessoa escolheu: o período sem dia não vira "qualquer dia" (R-07). */
export function textoDaPreferencia({ dia, periodo }: Preferencia): string {
  const quando = periodo && NO_PERIODO[periodo];
  if (dia) return quando ? `${diaEMes(dia)}, ${quando}` : diaEMes(dia);
  return quando && periodo !== 'tanto-faz' ? quando : 'Sem preferência de dia';
}

/** A resposta de um passo como ela aparece na tela e na mensagem, ou nada, se ainda não foi dada. */
export function respostaEmTexto(respostas: Respostas, { id }: Passo): string | undefined {
  if (id !== 'preferencia') return respostas[id];
  return respostas.preferencia && textoDaPreferencia(respostas.preferencia);
}

/** O começo, uma linha em branco e "Rótulo: resposta" para cada resposta dada, na ordem do roteiro. */
export function montarMensagem(respostas: Respostas): string {
  const linhas = ROTEIRO.filter((p) => respostas[p.id] !== undefined).map(
    (p) => `${p.rotulo}: ${respostaEmTexto(respostas, p)}`,
  );
  return [COMECO, '', ...linhas].join('\n').replace(METADE_DE_EMOJI, '\ufffd');
}

/**
 * O endereço que abre o WhatsApp com a mensagem escrita. O destino é fixo: tudo o que a pessoa escreveu vai
 * codificado no text. Fonte: https://faq.whatsapp.com/5913398998672934
 */
export const enderecoDoWhatsapp = (numero: string, mensagem: string): string =>
  `https://wa.me/${numero}?text=${encodeURIComponent(mensagem)}`;
