# ADR 001: Página estática com Vite e TypeScript, sem framework

## Status

Proposto. Passa a aceito com a aprovação da spec.

## Data

2026-12-22

## Contexto

O site é uma página só, em português, sem servidor nem dados guardados (`SPEC.md`). O que pesa na escolha:

- A pessoa pôs como condição que o site não trave (R-10). O movimento muda estilos a cada quadro.
- O texto precisa aparecer sem JavaScript (R-01).
- Um chatbot pode entrar no lugar da conversa no futuro.
- O MVP, em HTML, CSS e JavaScript puros, já alcançou 60 quadros por segundo, com 14 KB de JavaScript.

## Decisão

HTML, CSS e TypeScript, construídos com o Vite 8, a partir do modelo `vanilla-ts` ([guia oficial](https://vite.dev/guide/)). A rede de luz usa WebGL2 direto. O site publicado não leva nenhuma dependência.

## Alternativas consideradas

### Os arquivos do MVP, sem etapa de construção
- A favor: nada para instalar.
- Contra: sem tipos, sem nome único por versão nos arquivos e sem como colocar o número do WhatsApp só na publicação.
- Recusada: o ganho é pequeno perto da falta de testes e de tipos.

### Astro
- A favor: HTML pronto e componentes; bom para várias páginas.
- Contra: mais uma camada para uma página só.
- Recusada agora. É a primeira opção a rever quando entrarem as páginas dos cases (R-05).

### React ou Next.js
- A favor: muito conhecido; ajudaria num chatbot com muitas telas.
- Contra: o visitante baixa a biblioteca antes de ver movimento, e o controle quadro a quadro passaria por fora dela de qualquer jeito.
- Recusada: custa peso sem resolver nada desta versão.

### Three.js para a rede de luz
- A favor: menos código próprio de WebGL.
- Contra: a rede é um desenho só, já feito no MVP com 4 KB.
- Recusada: peso sem uso.

## Consequências

- O site fica leve, e as metas de peso do `CONSTRAINTS.md` impedem que um framework entre sem decisão.
- A Builder escreve à mão o que um framework daria, como atualizar a tela da conversa. A separação entre lógica e tela mantém isso pequeno e testável.
- As variáveis `VITE_*` vão para o código publicado ([documentação](https://vite.dev/guide/env-and-mode)). Servem para o número do WhatsApp, que é público, e nunca para segredo.
- Trocar de ferramenta depois é possível: HTML, CSS e a lógica da conversa não dependem do Vite.
