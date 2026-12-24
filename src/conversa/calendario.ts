// O calendário da conversa (R-07): a grade do mês e para onde o foco vai com cada tecla. Só contas.
// O teclado é o do Date Picker do APG:
// https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/examples/datepicker-dialog/#kbd_label
import { type Dia, diaDaSemana, limites, somarDias } from './datas';

const mesDe = (dia: Dia) => dia.slice(0, 7);

/** As semanas do mês do dia, de domingo a sábado. Os dias de outro mês vêm nulos. */
export function semanasDoMes(dia: Dia): (Dia | null)[][] {
  const mes = mesDe(dia);
  const primeiro = `${mes}-01`;
  const semanas: (Dia | null)[][] = [];
  let domingo = somarDias(primeiro, -diaDaSemana(primeiro));
  while (domingo <= primeiro || mesDe(domingo) === mes) {
    const inicio = domingo;
    semanas.push(
      [0, 1, 2, 3, 4, 5, 6].map((n) => somarDias(inicio, n)).map((d) => (mesDe(d) === mes ? d : null)),
    );
    domingo = somarDias(domingo, 7);
  }
  return semanas;
}

function dentroDosLimites(dia: Dia, hoje: Dia): Dia {
  const { primeiro, ultimo } = limites(hoje);
  if (dia < primeiro) return primeiro;
  return dia > ultimo ? ultimo : dia;
}

/** O dia que recebe o foco quando o calendário aparece: o de antes, se ainda vale, ou o primeiro permitido. */
export const ondeComeca = (dia: Dia | null, hoje: Dia): Dia => dentroDosLimites(dia ?? hoje, hoje);

/** O mesmo dia em outro mês, ou o mais perto dele. Nulo se aquele mês não tem dia permitido. */
export function mudarMes(foco: Dia, passo: 1 | -1, hoje: Dia): Dia | null {
  const primeiroDoMes = `${mesDe(foco)}-01`;
  // Um dia antes do mês é do anterior, e 31 dias depois do começo é sempre do seguinte.
  const mes = mesDe(somarDias(primeiroDoMes, passo === 1 ? 31 : -1));
  const { primeiro, ultimo } = limites(hoje);
  if (mes < mesDe(primeiro) || mes > mesDe(ultimo)) return null;
  let alvo = somarDias(`${mes}-01`, Number(foco.slice(8)) - 1);
  while (mesDe(alvo) !== mes) alvo = somarDias(alvo, -1);
  return dentroDosLimites(alvo, hoje);
}

/** Para onde o foco vai com a tecla. Nulo se ela não é do calendário. */
export function moverFoco(foco: Dia, tecla: string, hoje: Dia): Dia | null {
  if (tecla === 'PageUp') return mudarMes(foco, -1, hoje) ?? foco;
  if (tecla === 'PageDown') return mudarMes(foco, 1, hoje) ?? foco;
  const dias = new Map([
    ['ArrowLeft', -1],
    ['ArrowRight', 1],
    ['ArrowUp', -7],
    ['ArrowDown', 7],
    ['Home', -diaDaSemana(foco)],
    ['End', 6 - diaDaSemana(foco)],
  ]).get(tecla);
  return dias === undefined ? null : dentroDosLimites(somarDias(foco, dias), hoje);
}
