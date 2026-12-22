# Metas de qualidade

Última revisão: 2026-12-22, pela Lead. **Situação:** proposta. Vale quando a pessoa aprovar.

Leia antes de escrever código. Ninguém enfraquece este arquivo para uma mudança passar: apertar uma meta é livre, e afrouxar pede a aprovação da pessoa.

## Piso, sempre

- Sem comentário que cala uma checagem (`@ts-ignore`, `@ts-expect-error`, `biome-ignore`, `v8 ignore`, `gitleaks:allow`).
- Sem código pela metade: função que só lança erro, `catch` vazio ou `TODO` no lugar da implementação.
- Sem teste pulado, apagado ou esvaziado sem o motivo no commit.
- Sem segredo, telefone ou e-mail pessoal no repositório.
- Sem linha nova na tabela de exceções fora de um PR próprio.

Conferido por `node scripts/piso.mjs`, que compara a branch com a `main`, dentro de `npm run check`. Telefone e e-mail também são conferidos na revisão.

## Metas com número

| Assunto | Meta | Por que esse número | Comando | Onde roda |
|---|---|---|---|---|
| Tipos | zero erro | erro de tipo é defeito conhecido | `tsc --noEmit` | `npm run check`, CI |
| Estilo do código | zero erro | regra que só avisa ninguém lê | `biome ci .` | `npm run check`, CI |
| Cobertura | 80% das linhas e dos desvios de `src/`; 95% em `src/conversa/`, menos `vista.ts` | a conversa é o caminho do contato e é lógica pura; 80% deixa passar o que só se prova no navegador | `vitest run --coverage` | `npm test`, CI |
| Dependências | nenhuma falha alta ou crítica conhecida | abaixo disso é quase só ruído | `npm audit --audit-level=high` | CI |
| Segredos | nenhum achado | segredo publicado é segredo perdido | `gitleaks dir . --redact --no-banner` | CI |
| Acessibilidade | nenhuma violação crítica ou séria, com a página parada | é o critério do R-13 | `playwright test` com axe | `npm run test:build`, CI |
| Privacidade | zero requisição para fora do site e nada gravado, na conversa inteira | é a promessa escrita no rodapé | `playwright test` | `npm run test:build`, CI |
| Conteúdo principal visível (LCP) | até 2,0 s, no celular simulado | o limite "bom" é 2,5 s; o MVP fez 1,0 s | `lhci autorun`, mediana de 3 | `npm run test:build`, CI |
| Salto de layout (CLS) | até 0,05 | o limite "bom" é 0,1; o MVP fez 0 | `lhci autorun` | `npm run test:build`, CI |
| Tempo travado ao abrir (TBT) | até 200 ms | o MVP fez perto de 50 ms | `lhci autorun` | `npm run test:build`, CI |
| Peso do JavaScript | até 30 KB comprimido | o MVP tem 14 KB; o dobro cobre o que falta sem caber um framework | `size-limit` | `npm run test:build`, CI |
| Peso do CSS | até 12 KB comprimido | o MVP tem 6 KB | `size-limit` | `npm run test:build`, CI |
| Peso das fontes | até 80 KB | as três fontes, só com as letras do português, somam 63 KB | `size-limit` | `npm run test:build`, CI |
| Fluidez no computador | nenhum quadro acima de 34 ms, em 1440 × 900 retina | é o critério do R-10; o MVP teve pior quadro de 33 ms | `npm run fluidez` | no computador de quem constrói |
| Fluidez no celular simulado | 50 quadros por segundo ou mais em cada trecho, em 390 × 844 com processador 4 vezes mais lento | é o critério do R-10; o MVP fez 60 | `npm run fluidez` | no computador de quem constrói |

**A fluidez não roda no CI**, porque a máquina dele não tem placa de vídeo e o número sairia errado. Todo PR que mexe em `src/movimento/`, em `src/estilo/` ou no `index.html` traz a medida, e a Lead repete antes de integrar. Mede-se um navegador por vez.

## Quando passa a valer

O repositório ainda não tem código. As metas do CI entram no primeiro PR da construção. As que dependem da página pronta entram no PR que cria a parte que elas medem. Uma meta só conta como ligada depois de falhar com uma violação de propósito e passar com o código limpo, com o registro no PR.

## Exceções

| ID | Meta | Onde | Motivo | Responsável | Vence em |
|---|---|---|---|---|---|
| | | | nenhuma | | |

Uma exceção dura no máximo 90 dias.
