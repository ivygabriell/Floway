# Metas de qualidade

Última revisão: 2026-12-22, pela Lead. **Situação:** proposta. Vale quando a pessoa aprovar.

Leia antes de escrever código. Ninguém enfraquece este arquivo para uma mudança passar: apertar uma meta é livre, e afrouxar pede a aprovação da pessoa.

## Piso, sempre

- Sem comentário que cala uma checagem (`@ts-ignore`, `@ts-expect-error`, `biome-ignore`, `v8 ignore`, `gitleaks:allow`).
- Sem código pela metade: função que só lança erro, `catch` vazio ou `TODO` no lugar da implementação.
- Sem teste pulado, apagado ou esvaziado sem o motivo no commit.
- Sem segredo, telefone ou e-mail no repositório. O número de teste do `SPEC.md` é o único aceito.
- Sem linha nova na tabela de exceções fora de um PR próprio.

Conferido por `node scripts/piso.mjs`, que compara a branch com a `main`, dentro de `npm run check`. Se a `main` não estiver no clone, ele falha em vez de passar.

## Metas com número

| Assunto | Meta | Por que esse número | Comando | Onde roda |
|---|---|---|---|---|
| Tipos | zero erro | erro de tipo é defeito conhecido | `tsc --noEmit` | `npm run check`, CI |
| Estilo do código | zero erro e zero aviso | regra que só avisa ninguém lê | `biome ci --error-on-warnings` | `npm run check`, CI |
| Cobertura da lógica | 80% das linhas e dos desvios de `src/`; 95% em `src/conversa/` | a conversa é o caminho do contato e é lógica pura | `vitest run --coverage`, com `coverage.include: ['src/**/*.ts']` | `npm test`, CI |
| Dependências | nenhuma falha alta ou crítica conhecida | abaixo disso é quase só ruído | `npm audit --audit-level=high` | CI |
| Segredos | nenhum achado, em nenhum commit | segredo publicado é segredo perdido, mesmo apagado depois | `gitleaks git --redact --no-banner`, com o histórico completo | CI |
| Acessibilidade | nenhuma violação crítica ou séria, com a página parada | é o critério do R-13. Um contraste que o axe não decide só passa se o texto estiver na medida por pixel | `playwright test` com axe | `npm run test:build`, CI |
| Contraste | 4,5:1, ou 3:1 a partir de 24 px, com a página parada, sobre a rede, o degradê e o vidro | é o critério do R-10 | `playwright test`, medida por pixel | `npm run test:build`, CI |
| Privacidade | zero requisição ou navegação para fora do site antes do toque em "Abrir no WhatsApp", e nada gravado | é a promessa escrita no rodapé | `playwright test` | `npm run test:build`, CI |
| Conteúdo principal visível (LCP) | até 2,0 s, no celular simulado | o limite "bom" é 2,5 s; o MVP fez 1,0 s | `lhci autorun`, 3 medidas | `npm run test:build`, CI |
| Salto de layout (CLS) | até 0,05 | o limite "bom" é 0,1; o MVP fez 0 | `lhci autorun` | `npm run test:build`, CI |
| Peso do JavaScript | até 30 KB em gzip | o MVP tem 14 KB; o dobro cobre o que falta sem caber um framework | `size-limit` | `npm run test:build`, CI |
| Peso do CSS | até 12 KB em gzip | o MVP tem 6 KB | `size-limit` | `npm run test:build`, CI |
| Peso das fontes | até 80 KB no total | as três, em WOFF2 e só com as letras do português, somam 63 KB | `size-limit` | `npm run test:build`, CI |
| Fluidez no computador | nenhum quadro acima de 34 ms, em 1440 × 900 retina | é o critério do R-10; o MVP teve pior quadro de 33 ms | `npm run fluidez` | no computador de quem constrói |
| Fluidez no celular simulado | 50 quadros por segundo ou mais em cada trecho, em 390 × 844 com processador 4 vezes mais lento | é o critério do R-10; o MVP fez 60 | `npm run fluidez` | no computador de quem constrói |

**Fora da cobertura:** `principal.ts`, `conversa/vista.ts` e, em `movimento/`, `rolagem.ts`, `anel.ts`, `rede.ts` e `bot.ts`. Eles só ligam ou desenham, e quem os prova é o Playwright. Arquivo novo entra na conta sozinho; tirar um dela é afrouxar.

**Lighthouse:** as metas valem na mediana (`aggregationMethod: 'median'`). O padrão da ferramenta é a melhor medida, que esconderia uma piora.

**Como medir a fluidez:** Chrome com placa de vídeo, no modo sem janela, sobre a versão construída. Três trechos: abertura parada por 3 s; abertura inteira rolada em 2,5 s; da abertura ao fim em 8 s, sempre em velocidade constante. São três rodadas, um navegador por vez, com o computador sem outra tarefa pesada. Descartam-se os três primeiros quadros de cada trecho, e a meta vale na mediana das rodadas. É assim que se mede o "nenhum quadro" do R-10: uma rodada ruim sozinha costuma ser o computador, e duas são o site.

**A fluidez não roda no CI**, porque a máquina dele não tem placa de vídeo e o número sairia errado. Todo PR que mexe em `src/movimento/`, em `src/estilo/` ou no `index.html` traz a medida, e a Lead repete antes de integrar.

## Medido, ainda não cobrado

| Medida | Hoje | Direção | Quando vira meta |
|---|---|---|---|
| Tempo travado ao abrir (TBT), no celular simulado | perto de 50 ms no MVP, num computador com placa de vídeo | não subir de 200 ms | depois de cinco medidas no CI, que não tem placa de vídeo e pode dar outro número |

## Quando passa a valer

O repositório ainda não tem código. As metas do CI entram no primeiro PR da construção, descrito no `SPEC.md`. As que dependem da página pronta entram no PR que cria a parte que elas medem. Uma meta só conta como ligada depois de falhar com uma violação de propósito e passar com o código limpo, com o registro no PR.

## Exceções

| ID | Meta | Onde | Motivo | Responsável | Vence em |
|---|---|---|---|---|---|
| E1 | Dependências, falha alta ou crítica | `ferramentas/vercel/` | A Vercel CLI 69.7 traz falhas conhecidas nas dependências dela. Ela só roda no computador de quem publica, só com os arquivos públicos do site, e nada dela vai para o site nem para o CI. A cada publicação, procura-se uma versão sem as falhas | Lead | 2027-03-22 |

Uma exceção dura no máximo 90 dias.
