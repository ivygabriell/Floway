# Plano: Site da Floway, V1

Source spec: SPEC.md

**Situação:** em vigor desde 2026-12-22. A pessoa mandou seguir com o MVP depois de ver o resumo destas tarefas, e pediu dados fictícios e a Vercel. A spec foi aprovada e integrada no mesmo dia. Cada tarefa é uma issue do GitHub, com o número ao lado, e é lá que o andamento fica.

## Visão geral

A página nasce legível e completa sem movimento, com o caminho até o WhatsApp funcionando. Depois ganha a rolagem, a rede de luz e as cenas. Assim a parte mais arriscada, o movimento, entra sobre algo que já serve à clínica, e pode sair sem quebrar nada.

A ordem é a dos requisitos aprovados. Há uma Builder por vez, uma issue, uma branch e um PR.

## Decisões que guiam a divisão

- **Primeiro a demonstração.** O plano termina com o site na Vercel, com dados fictícios, para o time da pessoa aprovar. A troca pelos dados reais vem depois.
- **Texto antes do movimento.** O HTML parado é também o que aparece com o JavaScript bloqueado e com movimento reduzido.
- **Portões antes da página.** As metas do `CONSTRAINTS.md` ligam na tarefa 1, cada uma provada com uma violação de propósito.
- **Lógica da conversa antes da tela dela**, dentro da mesma tarefa.
- **O MVP é consulta, e não fonte de cópia.**

## Tarefas

Tamanho: P até 2 arquivos de código, M de 3 a 5. **Aprovo** marca o PR que espera a pessoa; os outros a Lead integra.

| Nº | Tarefa | Requisitos | Depende de | Tamanho | Trilha | Aprovo |
|---|---|---|---|---|---|---|
| 1 (#5) | Base do projeto e portões do CI | R-13 | spec | M | Profundo | sim: regras e CI |
| 2 (#6) | Fontes, cores e estilo de base | R-13 | 1 | M | Padrão | |
| 3 (#7) | Abertura e cabeçalho, parados | R-01, R-09 | 2 | M | Padrão | |
| 4 (#8) | Rotina e serviços, parados | R-02, R-03 | 3 | P | Padrão | |
| 5 (#9) | Conversa: as quatro perguntas | R-06, R-09 | 3 | M | Profundo | sim: dados pessoais |
| 6 (#10) | Conversa: conferir e abrir o WhatsApp | R-08 | 5 | M | Profundo | sim: dados pessoais |
| **A** | **Conferência com a pessoa: o caminho inteiro, sem movimento** | | 4, 6 | | | |
| 7 (#11) | Rolagem, chegada dos títulos e dos cartões | R-10 | A | M | Padrão | |
| 8 (#12) | Rede de luz e degradês | R-10 | 7 | M | Padrão | |
| 9 (#13) | Anel da abertura | R-01, R-10 | 8 | P | Padrão | |
| 10 (#14) | Cena dos seis serviços | R-03, R-10 | 8 | M | Padrão | |
| **B** | **Conferência com a pessoa: o movimento, num celular de verdade** | | 9, 10 | | | |
| 11 (#15) | Os três cases | R-04 | B, L2 | M | Padrão | |
| 12 (#16) | Clínicas, como trabalhamos e perguntas | R-15, R-16, R-17 | B, L1 | M | Padrão | |
| 13 (#17) | Conversa: o dia preferido | R-07 | 6 | M | Profundo | sim: dados pessoais |
| 14 (#18) | O bot | R-11 | 10, 13 | P | Padrão | |
| 15 (#19) | Rodapé | R-12 | 8, L1 | P | Padrão | |
| 16 (#20) | Título, descrição e imagem de compartilhamento | R-14 | 2, L3 | P | Padrão | |
| 17 (#21) | Comando de publicar | todos | 1 | P | Profundo | sim: publicação |
| **C** | **Conferência final: página inteira, celular real e leitor de tela** | R-13 | todas | | | |
| **D** | **Demonstração na Vercel, para o time da pessoa** | todos | C | | Profundo | sim: publicação e custo |

**Da Lead, antes das tarefas que dependem delas:**

| Nº | O quê | Passa pela pessoa |
|---|---|---|
| L1 | Trocar os textos de privacidade nos requisitos, no FigCraft e nas capturas, como no `SPEC.md` | já vem com a spec |
| L2 | Nomes, textos e a tela do app dos três cases, fictícios, com a pesquisa de que nenhuma clínica de Goiás usa o nome | depois, na demonstração |
| L3 | Desenho da imagem de compartilhamento | depois, na demonstração |
| L4 | README e documentação, com `metodo:project-showcase`, depois da primeira entrega | não |

A 13 pode correr ao mesmo tempo que a 12: não têm arquivo em comum. As outras mexem no `index.html` ou nos mesmos estilos, e vão em sequência.

## O que cada tarefa prova

Toda tarefa fecha com `npm test`, `npm run check` e `npm run test:build` verdes. As que mexem em movimento, estilo ou `index.html` trazem também `npm run fluidez`, a partir da tarefa 7, que cria o comando.

### 1 · Base do projeto e portões do CI
- **Aceite:** tudo o que está em "Primeiro PR da construção" do `SPEC.md`; uma página mínima servida pelo `vite preview` com os cabeçalhos de `processo/seguranca.md`, lidos do `vercel.json`; cada meta que já se aplica falha com uma violação de propósito e passa sem ela.
- **Arquivos:** configuração na raiz (inclusive `.gitignore` e `.npmrc`), `index.html` e `src/principal.ts` mínimos, `e2e/`, `.github/workflows/ci.yml`, `scripts/piso.mjs`, `vercel.json`, `processo/DESENVOLVIMENTO.md`, `processo/aprovacoes.json`.
- **Verificação:** as violações de propósito e o resultado de cada uma, no PR.

### 2 · Fontes, cores e estilo de base
- **Aceite:** as três fontes em WOFF2, até 80 KB no total; `tokens.css` igual ao `tokens.json`, conferido por teste; botão, chip, cartão de vidro e foco como no design system.
- **Arquivos:** `public/fontes/`, `src/estilo/tokens.css`, `src/estilo/base.css` e o teste.
- **Verificação:** teste dos tokens e captura dos componentes.

### 3 · Abertura e cabeçalho, parados
- **Aceite:** título, apoio e os dois chamados inteiros na primeira tela, em 390 × 844 e 1440 × 900; tudo visível com o JavaScript bloqueado; o cabeçalho leva à conversa e o foco vai para o título dela.
- **Arquivos:** `index.html`, `src/estilo/secoes.css`, `src/principal.ts`, `e2e/`.
- **Verificação:** Playwright nos dois tamanhos, com e sem JavaScript.

### 4 · Rotina e serviços, parados
- **Aceite:** três situações e seis serviços, com os textos aprovados; "SaaS" explicado em palavras simples; os exemplos com a etiqueta "Exemplo"; os serviços em grade, que é a versão de movimento reduzido.
- **Arquivos:** `index.html`, `src/estilo/secoes.css`, `e2e/`.
- **Verificação:** Playwright; leitura das situações só pelo texto, anotada no PR.

### 5 · Conversa: as quatro perguntas
- **Aceite:** os critérios do R-06, por toque e por teclado; sem JavaScript, o link direto para o WhatsApp; nada sai da página nem fica gravado.
- **Arquivos:** `index.html`, `src/config.ts`, `src/principal.ts`, `src/conversa/roteiro.ts`, `estado.ts`, `vista.ts`, `src/estilo/conversa.css`, `e2e/` e os testes.
- **Verificação:** testes de lógica; os casos de abuso 1 e 3; o teste de privacidade.

### 6 · Conversa: conferir e abrir o WhatsApp
- **Aceite:** os critérios do R-08; "Mudar" altera uma resposta e mantém as outras; "Copiar mensagem" copia o mesmo texto; nenhuma tela diz que a mensagem foi enviada.
- **Arquivos:** `src/conversa/mensagem.ts`, `vista.ts`, `src/estilo/conversa.css` e os testes.
- **Verificação:** o caso de abuso 2, com acento, emoji e quebra de linha; o endereço montado, sem abrir o WhatsApp no teste.

### 7 · Rolagem, chegada dos títulos e dos cartões
- **Aceite:** palavras e cartões chegam com a rolagem e voltam ao subir; em toda posição, de 100 em 100 px, há texto legível; com movimento reduzido, tudo parado e pronto; `npm run fluidez` mede como manda o `CONSTRAINTS.md`.
- **Arquivos:** `index.html`, `src/principal.ts`, `package.json` (o comando `fluidez`), `e2e/`, `src/movimento/contas.ts`, `rolagem.ts`, `src/estilo/secoes.css` e os testes.
- **Verificação:** testes das contas, varredura da página e a fluidez.

### 8 · Rede de luz e degradês
- **Aceite:** a rede atravessa a página, se desenha à frente e se recolhe ao subir; fica fraca atrás de texto; sem WebGL2, o resto funciona igual; contraste medido por pixel dentro da meta; nenhum corte entre seções.
- **Arquivos:** `index.html`, `src/principal.ts`, `src/movimento/rede.ts`, `src/estilo/secoes.css`, `e2e/`.
- **Verificação:** a fluidez, o contraste e a página sem WebGL2.

### 9 · Anel da abertura
- **Aceite:** os dez cartões giram em volta da rede como na tela aprovada; o anel é escondido do leitor de tela; para quando sai da tela.
- **Arquivos:** `index.html`, `src/principal.ts`, `src/movimento/anel.ts`, `src/estilo/secoes.css`, `e2e/`.
- **Verificação:** a fluidez, com a abertura parada e rolando.

### 10 · Cena dos seis serviços
- **Aceite:** os seis acendem um por vez com a rolagem, sem travar nem acelerar a página; ao subir, voltam; com movimento reduzido, continua a grade.
- **Arquivos:** `src/movimento/rolagem.ts`, `src/estilo/secoes.css`, `index.html`, `e2e/`.
- **Verificação:** Playwright em cada passo da cena e a fluidez.

### 11 · Os três cases
- **Aceite:** os três com "Conceito" e a frase aprovada, sempre visíveis; imagem com texto alternativo; o cartão legível se a imagem falhar. Sem página própria nesta versão, o cartão não é link.
- **Arquivos:** `index.html`, `src/estilo/secoes.css`, `public/`, `e2e/`.
- **Verificação:** Playwright, inclusive sem imagem; a pesquisa dos nomes, no PR.

### 12 · Clínicas, como trabalhamos e perguntas
- **Aceite:** os critérios de R-15, R-16 e R-17; as perguntas abrem sem JavaScript; a resposta sobre privacidade é a nova.
- **Arquivos:** `index.html`, `src/estilo/secoes.css`, `e2e/`.
- **Verificação:** Playwright e axe.

### 13 · Conversa: o dia preferido
- **Aceite:** os critérios do R-07; dá para seguir sem escolher; "Mudar" reabre o calendário como estava.
- **Arquivos:** `src/conversa/datas.ts`, `calendario.ts`, `roteiro.ts`, `mensagem.ts`, `src/estilo/conversa.css` e os testes.
- **Verificação:** testes com datas fixas: sexta, virada de mês e de ano, e 23 h no fuso de São Paulo; teclado do calendário.

### 14 · O bot
- **Aceite:** os critérios do R-11; sentado no cartão, só pisca e olha; não aparece se faltar espaço.
- **Arquivos:** `index.html`, `src/principal.ts`, `src/movimento/bot.ts`, `src/estilo/secoes.css`, `e2e/`.
- **Verificação:** varredura da página conferindo que ele não cobre texto nem botão; a fluidez.

### 15 · Rodapé
- **Aceite:** os critérios do R-12, com a frase nova; dado não informado não aparece; "em fluxo." se completa no fim da rolagem e é escondido do leitor de tela.
- **Arquivos:** `index.html`, `src/estilo/secoes.css`, `e2e/`.
- **Verificação:** Playwright, com e sem os dados opcionais.

### 16 · Título, descrição e imagem de compartilhamento
- **Aceite:** título, descrição, imagem e endereço certos na versão construída; sem `noindex`; o texto cita Anápolis e Goiânia sem inventar endereço.
- **Arquivos:** `index.html`, `public/`, `e2e/`.
- **Verificação:** teste das marcações. A prévia real no WhatsApp fica para depois de publicar.

### 17 · Comando de publicar
- **Aceite:** o site final recusa variável vazia ou de teste; a demonstração usa sempre o número de teste e sai com `noindex`; os dois recusam mudança sem commit e commit fora da `origin/main`, e constroem do zero antes de chamar a Vercel.
- **Arquivos:** `scripts/publicar.mjs` e o teste.
- **Verificação:** o caso de abuso 4, com a Vercel CLI trocada por uma de mentira. Nada é publicado nesta tarefa.

## Conferências

- **A, depois da 6:** a pessoa vê o caminho inteiro, da abertura ao WhatsApp, ainda sem movimento. Serve para acertar texto e tamanho cedo.
- **B, depois da 10:** a pessoa vê o movimento no próprio celular. Se travar, para-se aqui e corrige-se antes de seguir.
- **C, no fim:** a página comparada com as capturas, um celular de verdade, um leitor de tela e a mensagem mais longa abrindo no WhatsApp.

- **D, a demonstração:** a Lead publica com o aprovo da pessoa, confere os cabeçalhos no ar e entrega o endereço. Antes dela, a pessoa escolhe o plano da Vercel e entra na conta.

Depois da D, a pessoa e o time dela trocam o que quiserem. O site final tem os dados reais, a auditoria de segurança e uma publicação própria, e cada passo pede a aprovação dela. As regras do projeto pedem a auditoria antes da primeira publicação: a Lead leva o custo à pessoa antes da D, e ela decide se faz ali ou só no site final.

## Riscos

| Risco | Impacto | O que se faz |
|---|---|---|
| Travar num celular comum | alto | Meta de fluidez desde a tarefa 7 e a conferência B num aparelho de verdade; a rede fica mais leve sozinha |
| O código ficar diferente do aprovado | alto | Comparação com as capturas em cada PR de tela, e as conferências A e B |
| Mensagem longa cortada pelo WhatsApp | médio | Teste em celular real. Se cortar, a Lead propõe um limite menor |
| Os cases atrasarem | baixo | São fictícios, e a Lead já pode escrevê-los; as tarefas 12 a 17 não esperam a 11 |
| Metas do CI instáveis | médio | Mediana de três medidas, e a fluidez fora do CI |

**Se algo der errado depois de integrar:** `git revert` do PR. Nada é publicado pelo merge.

## Em aberto

- Um celular de verdade para a conferência B: qual aparelho a pessoa tem à mão.
- O que o `SPEC.md` lista em "Em aberto", tudo só para antes de publicar.
