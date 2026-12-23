// A mensagem do WhatsApp (R-08): o texto que a pessoa confere e o endereço que o abre. Não conhece a página.
import type { Respostas } from './estado';
import { ROTEIRO } from './roteiro';

/** O começo é fixo: é por ele que a Floway conta os contatos que vêm do site. */
const COMECO = 'Oi, vim pelo site da Floway.';

/**
 * Metade de um emoji, que não é um caractere. Colada numa resposta, faria o encodeURIComponent falhar.
 * Fonte: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/encodeURIComponent#encoding_a_lone_surrogate_throws
 */
const METADE_DE_EMOJI = /\p{Surrogate}/gu;

/** O começo, uma linha em branco e "Rótulo: resposta" para cada resposta dada, na ordem do roteiro. */
export function montarMensagem(respostas: Respostas): string {
  const linhas = ROTEIRO.filter((p) => respostas[p.id] !== undefined).map(
    (p) => `${p.rotulo}: ${respostas[p.id]}`,
  );
  return [COMECO, '', ...linhas].join('\n').replace(METADE_DE_EMOJI, '\ufffd');
}

/**
 * O endereço que abre o WhatsApp com a mensagem escrita. O destino é fixo: tudo o que a pessoa escreveu vai
 * codificado no text. Fonte: https://faq.whatsapp.com/5913398998672934
 */
export const enderecoDoWhatsapp = (numero: string, mensagem: string): string =>
  `https://wa.me/${numero}?text=${encodeURIComponent(mensagem)}`;
