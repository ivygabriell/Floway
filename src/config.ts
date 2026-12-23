// As variáveis de construção (SPEC.md, "Estrutura"). Nenhuma é segredo: elas saem no HTML publicado.
// Quem chama é o vite.config.ts, ao construir: um valor errado para a construção, e não chega ao site.

/** O número dos testes e da demonstração. Não existe: nenhuma mensagem chega a um desconhecido. */
export const WHATSAPP_DE_TESTE = '5500000000000';

/**
 * O número do WhatsApp em formato internacional, só com dígitos, como o wa.me pede
 * (https://faq.whatsapp.com/5913398998672934). A Floway atende no Brasil: 55, o DDD e 8 ou 9 dígitos. Sem o 55,
 * um número de Goiânia (DDD 62) levaria a conversa a um desconhecido na Indonésia. Sem a variável, vale o de teste.
 */
export function lerWhatsapp(valor: string | undefined): string {
  if (valor === undefined) return WHATSAPP_DE_TESTE;
  if (!/^55\d{10,11}$/.test(valor))
    throw new Error('VITE_WHATSAPP: use só dígitos, com o 55, o DDD e o número (12 ou 13 dígitos).');
  return valor;
}
