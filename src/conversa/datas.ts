// Os dias do calendário da conversa (R-07). Só contas: recebem a data de hoje e não conhecem a página.

/** Um dia do calendário, sem hora nem fuso: "2026-12-28". Nesse formato, os dias se comparam como texto. */
export type Dia = string;

const DIAS_A_FRENTE = 60;
const DOMINGO = 0;
const SABADO = 6;

const dois = (n: number) => String(n).padStart(2, '0');

/** O dia de hoje no fuso do aparelho de quem visita (SPEC.md, "Conversa"). */
export const hojeNoAparelho = (agora: Date): Dia =>
  `${agora.getFullYear()}-${dois(agora.getMonth() + 1)}-${dois(agora.getDate())}`;

// As contas são feitas em UTC, que não tem horário de verão: um dia tem sempre 24 horas, em qualquer aparelho.
const emUTC = (dia: Dia) => new Date(`${dia}T00:00:00Z`);

export function somarDias(dia: Dia, quantos: number): Dia {
  const data = emUTC(dia);
  data.setUTCDate(data.getUTCDate() + quantos);
  return data.toISOString().slice(0, 10);
}

/** Do domingo, 0, ao sábado, 6. */
export const diaDaSemana = (dia: Dia): number => emUTC(dia).getUTCDay();

const fimDeSemana = (dia: Dia) => [DOMINGO, SABADO].includes(diaDaSemana(dia));

/** O primeiro e o último dia que podem ser escolhidos: do próximo dia útil até 60 dias à frente. */
export function limites(hoje: Dia): { primeiro: Dia; ultimo: Dia } {
  let primeiro = somarDias(hoje, 1);
  while (fimDeSemana(primeiro)) primeiro = somarDias(primeiro, 1);
  let ultimo = somarDias(hoje, DIAS_A_FRENTE);
  while (fimDeSemana(ultimo)) ultimo = somarDias(ultimo, -1);
  return { primeiro, ultimo };
}

export function podeEscolher(dia: Dia, hoje: Dia): boolean {
  const { primeiro, ultimo } = limites(hoje);
  return dia >= primeiro && dia <= ultimo && !fimDeSemana(dia);
}

const escrever = (dia: Dia, partes: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat('pt-BR', { ...partes, timeZone: 'UTC' }).format(emUTC(dia));

/** "quinta-feira, 11 de fevereiro de 2027": o nome do dia para o leitor de tela. */
export const diaPorExtenso = (dia: Dia): string =>
  escrever(dia, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

/** "segunda-feira, 28 de dezembro": o dia no resumo e na mensagem. */
export const diaEMes = (dia: Dia): string =>
  escrever(dia, { weekday: 'long', day: 'numeric', month: 'long' });

/** "Dezembro de 2026": o título do mês. */
export function mesEAno(dia: Dia): string {
  const texto = escrever(dia, { month: 'long', year: 'numeric' });
  return texto[0].toUpperCase() + texto.slice(1);
}
