// "em fluxo.", no rodapé (R-12): com a rolagem, a parte cheia da palavra desce e as letras miúdas aparecem, até a
// palavra se completar no fim da página. O desenho pronto é o do rodape.css: sem JavaScript, com movimento reduzido
// e na impressão, é ele que aparece.
import { progresso, type Trecho } from './contas';
import type { Parte } from './rolagem';

/** Quanto a parte cheia desce, em em: a volta inteira, da palavra só começada à completa. */
const DESCE = 0.73;
/** Quanto as letras miúdas sobem. Cabe no respiro embaixo delas: a página não cresce. */
const SOBE = 0.12;
/** A rolagem pode parar numa fração de px. */
const FOLGA = 2;

const emY = (valor: number) => {
  const curto = Math.round(valor * 1000) / 1000;
  return curto === 0 ? 'none' : `translateY(${curto}em)`;
};

/**
 * Do instante em que a palavra entra por baixo da tela até a rolagem acabar. `resto` é a distância do alto dela ao
 * fim da página, em px, e `ultima`, a maior posição da rolagem.
 */
export const trechoDoFim = (resto: number, ultima: number): Trecho => ({
  inicio: ultima - resto,
  fim: ultima - FOLGA,
});

/** A parte cheia é uma janela que desce; a palavra dentro dela anda o mesmo tanto ao contrário e não sai do lugar. */
export function jeitoDoFluxo(p: number) {
  const falta = 1 - p;
  return {
    cheia: { transform: emY(-DESCE * falta) },
    palavra: { transform: emY(DESCE * falta) },
    letras: { opacity: String(Math.round(p * 1000) / 1000), transform: emY(SOBE * falta) },
  };
}

/** A palavra do rodapé como parte do movimento. Ela anda com o acompanhar(), do rolagem.ts. */
export function fluxo(el: HTMLElement): Parte {
  const [cheia, palavra, letras] = ['.rodape-cheia', '.rodape-cheia > span', '.rodape-letras'].map(
    (seletor) => {
      const parte = el.querySelector<HTMLElement>(seletor);
      if (!parte) throw new Error(`"em fluxo." está sem ${seletor}. Veja o rodapé do index.html.`);
      return parte;
    },
  );
  let trecho: Trecho = { inicio: 0, fim: 0 };
  let feito: number | null = null;
  return {
    medir({ ultima }) {
      const fimDaPagina = document.documentElement.getBoundingClientRect().bottom;
      trecho = trechoDoFim(fimDaPagina - el.getBoundingClientRect().top, ultima);
    },
    desenhar({ y }) {
      const p = progresso(trecho, y);
      // Longe do fim da página, o progresso não muda e nada é escrito.
      if (p === feito) return false;
      feito = p;
      const jeito = jeitoDoFluxo(p);
      Object.assign(cheia.style, jeito.cheia);
      Object.assign(palavra.style, jeito.palavra);
      Object.assign(letras.style, jeito.letras);
      return false;
    },
    soltar() {
      if (feito === null) return;
      for (const parte of [cheia, palavra, letras])
        Object.assign(parte.style, { opacity: '', transform: '' });
      feito = null;
    },
  };
}
