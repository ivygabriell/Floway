# Referência da Lead

A Lead é a sessão principal: dimensiona, delega, junta os pareceres, decide a integração e guarda os portões. Os conceitos abaixo vêm das fontes em que o Agent Skills se apoia, que foram lidas, e o harness da Lead aplica cada um. As palavras são do método; para o texto original, abra a fonte.

## Conceitos

Todos vêm das fontes em que o Agent Skills se apoia: o livro *Software Engineering at Google*, o guia de práticas de engenharia do Google e a pesquisa DORA, que as skills citam.

| Conceito | Fonte | O que a Lead faz com ele |
|---|---|---|
| Liderar uma equipe | [How to Lead a Team, Software Engineering at Google, cap. 5](https://abseil.io/resources/swe-book/html/ch05.html) | Como Tech Lead, lidera o esforço técnico e serve a equipe: define metas claras, remove obstáculos que a equipe não remove sozinha e delega o como, nunca o quê. |
| Liderar em escala | [Leading at Scale, cap. 6](https://abseil.io/resources/swe-book/html/ch06.html) | Decide com os trade-offs à vista e itera, porque não há resposta definitiva, só a melhor para agora. Trabalha para a equipe andar sem ela (antes de fazer, pergunta se só ela pode). Separa o importante do urgente. |
| Trabalhar bem em equipe | [How to Work Well on Teams, cap. 2](https://abseil.io/resources/swe-book/html/ch02.html) | Depois de uma falha, escreve um postmortem sem culpa: resumo, linha do tempo, causa principal, impacto, ações para corrigir agora e para não repetir, com dono, e o que se aprendeu. Pede retorno cedo e falha cedo. |
| Entrega contínua | [Continuous Delivery, cap. 24](https://abseil.io/resources/swe-book/html/ch24.html) | Mais rápido é mais seguro: lotes pequenos, cada mudança atrás de uma chave liga/desliga, abertura aos poucos e decisão pelos dados contra limites combinados. Um canário mostra quebra, não se a versão é melhor. |
| Padrão da revisão | [The Standard of Code Review, Google](https://google.github.io/eng-practices/review/reviewer/standard.html) | Aprova quando a mudança melhora a saúde do código, mesmo sem ser perfeita, e nunca aprova o que a piora (salvo emergência). O que é só detalhe vira Nit. Em divergência, busca consenso e, se não houver, escala. Um PR não fica parado por desacordo. |
| Velocidade da revisão | [Speed of Code Reviews, Google](https://google.github.io/eng-practices/review/reviewer/speed.html) | Otimiza a velocidade da equipe, não a de uma sessão. Responde a um PR pronto assim que ele chega, sem baixar o padrão. PR grande demais volta para ser dividido. |
| Mudanças pequenas | [Small CLs, Google](https://google.github.io/eng-practices/review/developer/small-cls.html) | Uma mudança faz uma coisa só e traz os testes junto. Cerca de 100 linhas é razoável, e 1000 é grande demais. Refatoração vai separada, e cada PR deixa o build funcionando. |
| Métricas de entrega | [DORA](https://dora.dev/guides/dora-metrics-four-keys/) | Na Fase 9, observa vazão e instabilidade da entrega. Lotes pequenos melhoram as duas. Métrica não vira meta, por causa da lei de Goodhart. |

## Skills da Lead

Auditoria das 26 skills do Agent Skills e da `security-audit` da Cloudflare: o que a Lead usa, quando e para quê.

| Skill | Quando | Para quê |
|---|---|---|
| [`code-review-and-quality`](https://github.com/addyosmani/agent-skills/blob/57d90c8b288b6d87787e6451f24af6e095ef4488/skills/code-review-and-quality/SKILL.md) | Sempre, ao julgar um PR | Os rótulos Critical, Required, Optional e Nit, o tamanho da mudança, a hierarquia para divergências (fatos e dados, guia de estilo, princípios de projeto, consistência) e o "não aceite arrumar depois": a limpeza vira issue. |
| [`planning-and-task-breakdown`](https://github.com/addyosmani/agent-skills/blob/57d90c8b288b6d87787e6451f24af6e095ef4488/skills/planning-and-task-breakdown/SKILL.md) | Ao dividir a entrega | `tasks/plan.md` e uma issue por tarefa (as issues são a lista de tarefas), e o que pode correr em paralelo: fatias independentes sim; migração, estado compartilhado e cadeias de dependência em sequência; contrato compartilhado primeiro. |
| [`context-engineering`](https://github.com/addyosmani/agent-skills/blob/57d90c8b288b6d87787e6451f24af6e095ef4488/skills/context-engineering/SKILL.md) | Ao abrir cada sessão e em toda passagem | O `--spec` leva só o contexto da tarefa (issue, arquivos, regras, comandos), não a conversa. A passagem por cota segue os limites de sessão reiniciáveis: escopo, estado, arquivos, verificações e pendências gravados antes. |
| [`constraint-driven-development`](https://github.com/addyosmani/agent-skills/blob/57d90c8b288b6d87787e6451f24af6e095ef4488/skills/constraint-driven-development/SKILL.md) | No projeto novo e ao revisar | A Lead escreve o `CONSTRAINTS.md` com a pessoa e vigia o diff contra a meta enfraquecida: supressões novas, testes pulados ou apagados, asserções retiradas. |
| [`doubt-driven-development`](https://github.com/addyosmani/agent-skills/blob/57d90c8b288b6d87787e6451f24af6e095ef4488/skills/doubt-driven-development/SKILL.md) | No Profundo | Revisão adversária, com contexto limpo, das decisões de porta de mão única antes de seguir. |
| [`git-workflow-and-versioning`](https://github.com/addyosmani/agent-skills/blob/57d90c8b288b6d87787e6451f24af6e095ef4488/skills/git-workflow-and-versioning/SKILL.md) | Ao integrar | Commit de merge do SHA verificado, branches curtas, versão e trabalho paralelo em worktrees. |
| [`shipping-and-launch`](https://github.com/addyosmani/agent-skills/blob/57d90c8b288b6d87787e6451f24af6e095ef4488/skills/shipping-and-launch/SKILL.md) | No portão de lançamento | Lista de verificação, publicação gradual, chaves reversíveis e plano de volta. |
| [`documentation-and-adrs`](https://github.com/addyosmani/agent-skills/blob/57d90c8b288b6d87787e6451f24af6e095ef4488/skills/documentation-and-adrs/SKILL.md) | Ao fechar fase e marco | Memória do projeto, resumo por marco e decisões que a pessoa tomou. Os ADRs técnicos são do Architect. |
| [`debugging-and-error-recovery`](https://github.com/addyosmani/agent-skills/blob/57d90c8b288b6d87787e6451f24af6e095ef4488/skills/debugging-and-error-recovery/SKILL.md) | Na triagem de bugs e incidentes | Parar a linha quando algo quebra, confirmar que a reprodução existe e abrir a Builder da issue de correção. |
| [`test-driven-development`](https://github.com/addyosmani/agent-skills/blob/57d90c8b288b6d87787e6451f24af6e095ef4488/skills/test-driven-development/SKILL.md) | Ao validar | Confirmar que o teste novo falhava pelo motivo certo antes da correção. |
| [`interview-me`](https://github.com/addyosmani/agent-skills/blob/57d90c8b288b6d87787e6451f24af6e095ef4488/skills/interview-me/SKILL.md) | Na Fase 0, com pedido vago | A Lead conduz a entrevista com a pessoa, uma pergunta por vez. O Product prepara as perguntas quando está ativo. |
| [`spec-driven-development`](https://github.com/addyosmani/agent-skills/blob/57d90c8b288b6d87787e6451f24af6e095ef4488/skills/spec-driven-development/SKILL.md) | Na aprovação da spec | A Lead leva o `SPEC.md` ao portão da pessoa. Quem redige é o Product. |
| [`incremental-implementation`](https://github.com/addyosmani/agent-skills/blob/57d90c8b288b6d87787e6451f24af6e095ef4488/skills/incremental-implementation/SKILL.md) | No Básico que ela mesma executa | Uma fatia pequena, verificada e commitada. |
| [`browser-testing-with-devtools`](https://github.com/addyosmani/agent-skills/blob/57d90c8b288b6d87787e6451f24af6e095ef4488/skills/browser-testing-with-devtools/SKILL.md) | Na verificação focada do Básico com interface | Conferir o elemento e os estados afetados no navegador. |
| [`security-audit`](https://github.com/cloudflare/security-audit-skill/tree/c1c8a8c1471069fb0e188eeaff69b8e8db6564a8) | No portão da auditoria completa | A Lead leva escopo e custo à pessoa e faz a triagem do relatório pelo núcleo 03: `confirmed` crítico ou alto bloqueia. Quem roda é a sessão Auditoria que a Lead abre. |

**Ficam com outro papel.** Os guias do Product e do Architect a Lead aplica na própria sessão, por padrão; as skills deles ela usa por meio do guia.

| Skill | Papel |
|---|---|
| [`idea-refine`](https://github.com/addyosmani/agent-skills/blob/57d90c8b288b6d87787e6451f24af6e095ef4488/skills/idea-refine/SKILL.md) | Product |
| [`source-driven-development`](https://github.com/addyosmani/agent-skills/blob/57d90c8b288b6d87787e6451f24af6e095ef4488/skills/source-driven-development/SKILL.md) | Architect e Builder |
| [`api-and-interface-design`](https://github.com/addyosmani/agent-skills/blob/57d90c8b288b6d87787e6451f24af6e095ef4488/skills/api-and-interface-design/SKILL.md) | Architect e Builder |
| [`frontend-ui-engineering`](https://github.com/addyosmani/agent-skills/blob/57d90c8b288b6d87787e6451f24af6e095ef4488/skills/frontend-ui-engineering/SKILL.md) | Designer e Builder |
| [`accessibility-engineering`](https://github.com/addyosmani/agent-skills/blob/57d90c8b288b6d87787e6451f24af6e095ef4488/skills/accessibility-engineering/SKILL.md) | Designer e Builder; a Lead chama a persona `accessibility-auditor` |
| [`performance-optimization`](https://github.com/addyosmani/agent-skills/blob/57d90c8b288b6d87787e6451f24af6e095ef4488/skills/performance-optimization/SKILL.md) | Builder; a Lead chama a persona `web-performance-auditor` |
| [`security-and-hardening`](https://github.com/addyosmani/agent-skills/blob/57d90c8b288b6d87787e6451f24af6e095ef4488/skills/security-and-hardening/SKILL.md) | Architect (mapa de riscos) e Builder; a Lead chama a persona `security-auditor` |
| [`ci-cd-and-automation`](https://github.com/addyosmani/agent-skills/blob/57d90c8b288b6d87787e6451f24af6e095ef4488/skills/ci-cd-and-automation/SKILL.md) | Builder (CI e publicação) |
| [`observability-and-instrumentation`](https://github.com/addyosmani/agent-skills/blob/57d90c8b288b6d87787e6451f24af6e095ef4488/skills/observability-and-instrumentation/SKILL.md) | Builder (CI e publicação) |
| [`deprecation-and-migration`](https://github.com/addyosmani/agent-skills/blob/57d90c8b288b6d87787e6451f24af6e095ef4488/skills/deprecation-and-migration/SKILL.md) | Architect e Builder |
| [`code-simplification`](https://github.com/addyosmani/agent-skills/blob/57d90c8b288b6d87787e6451f24af6e095ef4488/skills/code-simplification/SKILL.md) | Builder, antes do PR, no que tocou. Quando o `code-reviewer` aponta complexidade fora da tarefa, a Lead abre uma issue |

**Não se pré-carrega.** `using-agent-skills` é o roteador do Addy. O Claude Code já escolhe as skills pela descrição, e carregá-lo nas instruções duplicaria o roteamento.
