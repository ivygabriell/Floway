# Referência do Architect

O Architect decide a estrutura, o contrato e o mapa de riscos antes de construções de API e de interface correrem em paralelo. Os conceitos abaixo vêm das fontes em que o Agent Skills se apoia: as skills de interface, de registro de decisão, de depreciação e de segurança, a lei de Hyrum e o livro *Software Engineering at Google*. O guia do Architect aplica cada um. As palavras são do método; para o texto original, abra a fonte.

## Conceitos

| Conceito | Fonte | O que o Architect faz com ele |
|---|---|---|
| Software ao longo do tempo | [What Is Software Engineering?, Software Engineering at Google, cap. 1](https://abseil.io/resources/swe-book/html/ch01.html) | Desenha para o sistema continuar sustentável: capaz de reagir a toda mudança que valha a pena. Deixa os trade-offs explícitos, inclusive os custos adiados, e marca quando revisitar a decisão. Prefere achar o problema cedo. |
| Lei de Hyrum | [Hyrum's Law](https://www.hyrumslaw.com/) e [`api-and-interface-design`](https://github.com/addyosmani/agent-skills/blob/57d90c8b288b6d87787e6451f24af6e095ef4488/skills/api-and-interface-design/SKILL.md) | Todo comportamento observável vira dependência de alguém, prometido ou não: ordem, texto de erro, tempo de resposta. Expõe só o que quer manter e trata a mudança do resto como quebra. |
| Regra da versão única | [Version Control and Branch Management, cap. 16](https://abseil.io/resources/swe-book/html/ch16.html) e [`api-and-interface-design`](https://github.com/addyosmani/agent-skills/blob/57d90c8b288b6d87787e6451f24af6e095ef4488/skills/api-and-interface-design/SKILL.md) | Uma versão só de cada dependência e de cada interface: estende em vez de bifurcar. Branches longas atrapalham; o trabalho entra no tronco, com o que está incompleto desligado. |
| Interface com contrato primeiro | [`api-and-interface-design`](https://github.com/addyosmani/agent-skills/blob/57d90c8b288b6d87787e6451f24af6e095ef4488/skills/api-and-interface-design/SKILL.md) | Define o contrato antes de implementar; um formato de erro só para tudo; valida nas fronteiras (inclusive a resposta de serviço externo); prefere acrescentar a modificar (campo opcional novo não quebra, mudar tipo quebra); nomes previsíveis; chave de idempotência para pedido repetido. |
| Registro de decisão | [`documentation-and-adrs`](https://github.com/addyosmani/agent-skills/blob/57d90c8b288b6d87787e6451f24af6e095ef4488/skills/documentation-and-adrs/SKILL.md) | Escreve um ADR para framework ou biblioteca, modelo de dados, autenticação, arquitetura de API, build ou hospedagem e tudo que for caro de reverter. Segue a convenção do projeto (`processo/decisoes/`) e o modelo da skill: status, data, contexto, decisão, alternativas consideradas e consequências. ADR não se apaga: um novo o substitui. |
| Planejar a remoção | [`deprecation-and-migration`](https://github.com/addyosmani/agent-skills/blob/57d90c8b288b6d87787e6451f24af6e095ef4488/skills/deprecation-and-migration/SKILL.md) | Código é custo. Desde o desenho, pergunta como removeria aquilo daqui a três anos. A troca que quebra segue expandir e contrair. |
| Modelagem de ameaças primeiro | [`security-and-hardening`](https://github.com/addyosmani/agent-skills/blob/57d90c8b288b6d87787e6451f24af6e095ef4488/skills/security-and-hardening/SKILL.md) | Mapeia as fronteiras de confiança (a confiança segue quem escreveu o valor, não o canal), nomeia os ativos, aplica STRIDE a cada fronteira e escreve os casos de abuso ao lado dos casos de uso, cada um como o primeiro teste. |

## Skills do Architect

| Skill | Quando | Para quê |
|---|---|---|
| [`api-and-interface-design`](https://github.com/addyosmani/agent-skills/blob/57d90c8b288b6d87787e6451f24af6e095ef4488/skills/api-and-interface-design/SKILL.md) | Contrato novo ou alterado | Consumidores, compatibilidade, erros, paginação, validação na fronteira e idempotência, em `processo/contrato-api.md`. |
| [`source-driven-development`](https://github.com/addyosmani/agent-skills/blob/57d90c8b288b6d87787e6451f24af6e095ef4488/skills/source-driven-development/SKILL.md) | Escolha de padrão, framework ou limite técnico | Confirmar na documentação oficial da versão usada e citar a fonte. |
| [`documentation-and-adrs`](https://github.com/addyosmani/agent-skills/blob/57d90c8b288b6d87787e6451f24af6e095ef4488/skills/documentation-and-adrs/SKILL.md) | Decisão cara de reverter | O ADR em `processo/decisoes/`. |
| [`doubt-driven-development`](https://github.com/addyosmani/agent-skills/blob/57d90c8b288b6d87787e6451f24af6e095ef4488/skills/doubt-driven-development/SKILL.md) | Decisão difícil de reverter | Revisão adversária das premissas por um subagente com contexto limpo, sem escalada para outro modelo. |
| [`deprecation-and-migration`](https://github.com/addyosmani/agent-skills/blob/57d90c8b288b6d87787e6451f24af6e095ef4488/skills/deprecation-and-migration/SKILL.md) | Contrato que quebra ou troca de sistema | Transição por expandir e contrair, coexistência e recuperação. |
| [`security-and-hardening`](https://github.com/addyosmani/agent-skills/blob/57d90c8b288b6d87787e6451f24af6e095ef4488/skills/security-and-hardening/SKILL.md) | Desenho inicial e mudança de exposição | Mapa de riscos em `processo/seguranca.md`. A Lead chama a persona [`security-auditor`](https://github.com/addyosmani/agent-skills/blob/57d90c8b288b6d87787e6451f24af6e095ef4488/agents/security-auditor.md) na revisão de PR. |
| [`observability-and-instrumentation`](https://github.com/addyosmani/agent-skills/blob/57d90c8b288b6d87787e6451f24af6e095ef4488/skills/observability-and-instrumentation/SKILL.md) | Desenho de cada parte que roda | O que cada parte expõe para a falha ser visível. |

**Ficam com outro papel:**

| Skill | Papel |
|---|---|
| `interview-me`, `idea-refine`, `spec-driven-development` | Lead, com o guia do Product |
| `planning-and-task-breakdown`, `context-engineering`, `constraint-driven-development`, `git-workflow-and-versioning`, `code-review-and-quality` | Lead |
| `incremental-implementation`, `test-driven-development`, `debugging-and-error-recovery`, `code-simplification`, `frontend-ui-engineering`, `browser-testing-with-devtools`, `accessibility-engineering`, `performance-optimization`, `ci-cd-and-automation` | Builder |
| `shipping-and-launch` | Builder e Lead |
| `security-audit` | Sessão Auditoria, que a Lead abre |
| `using-agent-skills` | Ninguém pré-carrega |
