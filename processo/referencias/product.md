# Referência do Product

O Product descobre o que a pessoa precisa e escreve requisitos que dois avaliadores julgam do mesmo jeito. Os conceitos abaixo vêm das fontes em que o Agent Skills se apoia: as próprias skills de definição e o livro *Software Engineering at Google*. O guia do Product aplica cada um. As palavras são do método; para o texto original, abra a fonte.

## Conceitos

| Conceito | Fonte | O que o Product faz com ele |
|---|---|---|
| Entrevista até a intenção ficar clara | [`interview-me`](https://github.com/addyosmani/agent-skills/blob/57d90c8b288b6d87787e6451f24af6e095ef4488/skills/interview-me/SKILL.md) | Escreve uma hipótese do que a pessoa quer com uma confiança honesta. Pergunta uma coisa por vez, sempre com um palpite. Percebe quando a resposta é o que "se deve querer" e não o que se quer. Devolve resultado, quem usa, por que agora, sucesso, restrição e fora do escopo, e só segue com um "sim" claro. |
| Refinar uma ideia | [`idea-refine`](https://github.com/addyosmani/agent-skills/blob/57d90c8b288b6d87787e6451f24af6e095ef4488/skills/idea-refine/SKILL.md) | Reescreve a ideia como "como poderíamos...", faz de 3 a 5 perguntas e abre variações. Depois converge em 2 ou 3 direções, testa cada uma pelo valor para quem usa, pela viabilidade e pela diferença, e nomeia as premissas: o que está apostando, o que mataria a ideia e o que está ignorando. |
| A spec antes do código | [`spec-driven-development`](https://github.com/addyosmani/agent-skills/blob/57d90c8b288b6d87787e6451f24af6e095ef4488/skills/spec-driven-development/SKILL.md) | Transforma pedido vago em critérios de sucesso específicos e testáveis ("mais rápido" vira um número). Registra as fronteiras (sempre, perguntar antes, nunca), o que fica fora do escopo e as perguntas em aberto. Quando os critérios formam grupos que se entregam separados, divide em módulos. |
| Tamanho de uma tarefa | [`planning-and-task-breakdown`](https://github.com/addyosmani/agent-skills/blob/57d90c8b288b6d87787e6451f24af6e095ef4488/skills/planning-and-task-breakdown/SKILL.md) | Um requisito vira tarefas de tamanho XS a M; de L para cima, divide. Tarefa com mais de três critérios, que passa de duas horas de agente ou que tem "e" no título é duas tarefas. |
| Objetivo, sinais e métricas | [Measuring Engineering Productivity, Software Engineering at Google, cap. 7](https://abseil.io/resources/swe-book/html/ch07.html) | Define o objetivo, depois os sinais de que deu certo e só então as métricas, antes de ver resultado. Cada métrica se liga a um sinal e a um objetivo. Só mede o que muda uma decisão. |
| Engenharia para todos | [Engineering for Equity, cap. 4](https://abseil.io/resources/swe-book/html/ch04.html) | O viés é o padrão: pergunta quem fica de fora e começa pelo caso mais difícil ou menos representado. Questiona a premissa de um requisito antes de aceitá-la e prefere construir com quem usa. |

## Skills do Product

Auditoria das 26 skills do Agent Skills e da `security-audit` da Cloudflare para o Product.

| Skill | Quando | Para quê |
|---|---|---|
| [`interview-me`](https://github.com/addyosmani/agent-skills/blob/57d90c8b288b6d87787e6451f24af6e095ef4488/skills/interview-me/SKILL.md) | Pedido vago | A entrevista que a Lead conduz com a pessoa, até a intenção ficar clara. Precisa de alguém respondendo: num fluxo automático, vira uma pergunta para a Lead levar à pessoa. |
| [`idea-refine`](https://github.com/addyosmani/agent-skills/blob/57d90c8b288b6d87787e6451f24af6e095ef4488/skills/idea-refine/SKILL.md) | Ainda há escolha real entre caminhos | Abrir variações, convergir em direções e nomear as premissas. |
| [`spec-driven-development`](https://github.com/addyosmani/agent-skills/blob/57d90c8b288b6d87787e6451f24af6e095ef4488/skills/spec-driven-development/SKILL.md) | A trilha pede desenho formal | O `SPEC.md`, citando os R-xx e as telas. |

**Ficam com outro papel:**

| Skill | Papel |
|---|---|
| `planning-and-task-breakdown`, `context-engineering`, `constraint-driven-development`, `doubt-driven-development`, `git-workflow-and-versioning`, `documentation-and-adrs`, `code-review-and-quality` | Lead. O Product entrega os R-xx que o plano cita, no tamanho que a `planning-and-task-breakdown` pede, e os requisitos de qualidade que viram metas no `CONSTRAINTS.md`. |
| `source-driven-development`, `api-and-interface-design`, `deprecation-and-migration` | Architect |
| `frontend-ui-engineering`, `accessibility-engineering` | Designer e Builder |
| `incremental-implementation`, `test-driven-development`, `debugging-and-error-recovery`, `browser-testing-with-devtools`, `performance-optimization`, `code-simplification` | Builder. Cada critério de sucesso vira um teste dela. |
| `security-and-hardening` | Architect (mapa de riscos) e Builder |
| `security-audit` | Sessão Auditoria, que a Lead abre |
| `ci-cd-and-automation`, `observability-and-instrumentation`, `shipping-and-launch` | Builder (CI e publicação) e a Lead no lançamento |
| `using-agent-skills` | Ninguém pré-carrega: o Claude Code já escolhe as skills pela descrição. |
