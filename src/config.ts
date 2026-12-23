// As variáveis de construção (SPEC.md, "Estrutura"). Nenhuma é segredo: elas saem no HTML publicado.
// Quem chama é o vite.config.ts, ao construir: um valor errado para a construção, e não chega ao site.

/** O número dos testes e da demonstração. Não existe: nenhuma mensagem chega a um desconhecido. */
export const WHATSAPP_DE_TESTE = '5500000000000';

/**
 * O número do WhatsApp em formato internacional, só com dígitos, como o wa.me pede: código do país, sem zero
 * na frente, até 15 dígitos (https://faq.whatsapp.com/5913398998672934). Sem a variável, vale o de teste.
 */
export function lerWhatsapp(valor: string | undefined): string {
  if (valor === undefined) return WHATSAPP_DE_TESTE;
  if (!/^[1-9]\d{9,14}$/.test(valor))
    throw new Error('VITE_WHATSAPP: use o formato internacional, só com dígitos (de 10 a 15).');
  return valor;
}
