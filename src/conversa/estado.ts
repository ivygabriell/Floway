// As respostas da conversa (R-06). Não conhece a página: recebe e devolve valores, sem guardar nada.

/** O máximo de caracteres de uma resposta. */
export const LIMITE = 300;

export type PassoDeTexto = 'dor' | 'tipo' | 'clinica' | 'nome';
export type Respostas = Partial<Record<PassoDeTexto, string>>;
export type Recusa = { erro: 'vazia' | 'longa'; tamanho: number };
export type Resultado = { ok: true; respostas: Respostas } | ({ ok: false } & Recusa);

/** Espaços e caracteres que não aparecem na tela, como o U+200B, que o trim não tira. */
const NADA_VISIVEL = /^[\s\p{Default_Ignorable_Code_Point}]*$/u;

/** Guarda a resposta de um passo sem mexer nas outras. */
export function responder(atual: Respostas, passo: PassoDeTexto, texto: string): Resultado {
  const valor = texto.trim();
  if (NADA_VISIVEL.test(valor)) return { ok: false, erro: 'vazia', tamanho: 0 };
  if (valor.length > LIMITE) return { ok: false, erro: 'longa', tamanho: valor.length };
  return { ok: true, respostas: { ...atual, [passo]: valor } };
}
