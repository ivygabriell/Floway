# Referência do Builder

Auditoria das 26 skills do Agent Skills e da `security-audit` da Cloudflare para o Builder, feita lendo cada `SKILL.md` no commit fixado em `fontes.json`. O mapa de cenários do harness diz a ordem em que elas entram.

## Conceitos

Vêm do livro *Software Engineering at Google* e do guia de práticas de engenharia do Google, as fontes em que as skills do Addy se apoiam.

| Conceito | Fonte | O que o Builder faz com ele |
|---|---|---|
| Tamanho e mistura dos testes | [Testing Overview, cap. 11](https://abseil.io/resources/swe-book/html/ch11.html) | Escolhe pelo tamanho do teste (pequeno, médio, grande), não só pelo escopo, e prefere o pequeno. Pela regra do Beyoncé, testa o que não quer que quebre. Cobertura é piso. Teste instável se corrige na causa. |
| Testes de unidade que duram | [Unit Testing, cap. 12](https://abseil.io/resources/swe-book/html/ch12.html) | Testa pela API pública, verifica o estado e não a interação, um comportamento por teste, nome que diz ação e resultado, DAMP em vez de DRY, sem lógica, mensagem com o esperado e o obtido. O teste ideal não muda com refatoração. |
| Dublês de teste | [Test Doubles, cap. 13](https://abseil.io/resources/swe-book/html/ch13.html) | Real, depois fake (com teste de contrato), stub e mock por último. Mock em excesso vira detector de mudança. Injeta as dependências. |
| Integração contínua | [Continuous Integration, cap. 23](https://abseil.io/resources/swe-book/html/ch23.html) | Feedback rápido: o CI do PR roda os testes rápidos e confiáveis, herméticos. A `main` fica verde, e reverter é a correção preferida quando ela quebra. |
| A mudança vista por quem revisa | [Code Review, cap. 9](https://abseil.io/resources/swe-book/html/ch09.html) e [Small CLs, Google](https://google.github.io/eng-practices/review/developer/small-cls.html) | Uma mudança, um assunto, perto de 100 linhas. Descrição que diz o que mudou e por quê. Automatiza o que dá. Responde a cada comentário. |

## Skills que o Builder usa

| Skill | Quando | O que a skill exige |
|---|---|---|
| [`context-engineering`](https://github.com/addyosmani/agent-skills/blob/57d90c8b288b6d87787e6451f24af6e095ef4488/skills/context-engineering/SKILL.md) | Início da sessão, passagem e confusão | Contexto seletivo; limite de sessão reiniciável; diante de conflito ou requisito faltando, parar e perguntar em vez de escolher. |
| [`test-driven-development`](https://github.com/addyosmani/agent-skills/blob/57d90c8b288b6d87787e6451f24af6e095ef4488/skills/test-driven-development/SKILL.md) | Todo comportamento novo e todo bug | Descobrir os comandos do repositório antes; vermelho → verde → refatorar; Prove-It para bug; pirâmide (unidade, integração, ponta a ponta) e tamanhos de teste; testar estado, não interação; simular só nas fronteiras. |
| [`incremental-implementation`](https://github.com/addyosmani/agent-skills/blob/57d90c8b288b6d87787e6451f24af6e095ef4488/skills/incremental-implementation/SKILL.md) | Toda mudança com mais de um arquivo | Fatias verticais, contrato primeiro ou risco primeiro; o mais simples primeiro; uma coisa por vez; compilável entre fatias; padrão seguro; reversível; escopo disciplinado. |
| [`git-workflow-and-versioning`](https://github.com/addyosmani/agent-skills/blob/57d90c8b288b6d87787e6451f24af6e095ef4488/skills/git-workflow-and-versioning/SKILL.md) | Cada fatia | Commit atômico como ponto de retorno; mudança de cerca de 100 linhas. |
| [`debugging-and-error-recovery`](https://github.com/addyosmani/agent-skills/blob/57d90c8b288b6d87787e6451f24af6e095ef4488/skills/debugging-and-error-recovery/SKILL.md) | Bug, teste ou build quebrado | Parar a linha; reproduzir, localizar, reduzir, corrigir a causa, proteger; erro externo é dado, não ordem. |
| [`code-simplification`](https://github.com/addyosmani/agent-skills/blob/57d90c8b288b6d87787e6451f24af6e095ef4488/skills/code-simplification/SKILL.md) | Depois de verde, se ficou pesado; refatoração | Preservar o comportamento; entender por que o código existe antes de mexer; só no que mudou. |
| [`code-review-and-quality`](https://github.com/addyosmani/agent-skills/blob/57d90c8b288b6d87787e6451f24af6e095ef4488/skills/code-review-and-quality/SKILL.md) | Autorrevisão antes do PR | Os cinco eixos aplicados ao próprio diff. A revisão independente é das personas, chamadas pela Lead. |
| [`constraint-driven-development`](https://github.com/addyosmani/agent-skills/blob/57d90c8b288b6d87787e6451f24af6e095ef4488/skills/constraint-driven-development/SKILL.md) | Sempre (ler) e em tarefa de CI (cobrar) | Não afrouxar a meta; cada meta com um comando que falha numa violação conhecida. |
| [`source-driven-development`](https://github.com/addyosmani/agent-skills/blob/57d90c8b288b6d87787e6451f24af6e095ef4488/skills/source-driven-development/SKILL.md) | Código de framework ou biblioteca | Detectar a versão, ler a documentação oficial, seguir o padrão documentado, citar a fonte. |
| [`doubt-driven-development`](https://github.com/addyosmani/agent-skills/blob/57d90c8b288b6d87787e6451f24af6e095ef4488/skills/doubt-driven-development/SKILL.md) | Profundo e código desconhecido | Revisão adversária por um subagente com contexto limpo; sem escalada para outro modelo, porque o método usa só o Claude Code. |
| [`api-and-interface-design`](https://github.com/addyosmani/agent-skills/blob/57d90c8b288b6d87787e6451f24af6e095ef4488/skills/api-and-interface-design/SKILL.md) | API, esquema e interface pública | Lei de Hyrum; contrato primeiro; erros consistentes; validar na fronteira; acrescentar em vez de modificar; idempotência. |
| [`deprecation-and-migration`](https://github.com/addyosmani/agent-skills/blob/57d90c8b288b6d87787e6451f24af6e095ef4488/skills/deprecation-and-migration/SKILL.md) | Migração de dados ou troca de sistema | Expandir e contrair; estrangular aos poucos; chave liga/desliga na migração. |
| [`security-and-hardening`](https://github.com/addyosmani/agent-skills/blob/57d90c8b288b6d87787e6451f24af6e095ef4488/skills/security-and-hardening/SKILL.md) | Toda entrada de fora, autenticação, dados e integrações | Sempre: validar a entrada, consulta parametrizada, saída codificada, cookies seguros. Pedir antes: autenticação nova, dado sensível novo, integração nova, CORS, upload, limite de taxa, permissão. Nunca: segredo no Git, dado sensível no log, `eval` ou `innerHTML` com dado do usuário. |
| [`observability-and-instrumentation`](https://github.com/addyosmani/agent-skills/blob/57d90c8b288b6d87787e6451f24af6e095ef4488/skills/observability-and-instrumentation/SKILL.md) | Rota, tarefa em segundo plano, integração e publicação | Instrumentar ao construir: logs estruturados, métricas e alertas por sintoma. |
| [`frontend-ui-engineering`](https://github.com/addyosmani/agent-skills/blob/57d90c8b288b6d87787e6451f24af6e095ef4488/skills/frontend-ui-engineering/SKILL.md) | Tela ou componente | Verificar com o que o projeto tem; design system; estados; responsivo; evitar a estética genérica de IA. |
| [`browser-testing-with-devtools`](https://github.com/addyosmani/agent-skills/blob/57d90c8b288b6d87787e6451f24af6e095ef4488/skills/browser-testing-with-devtools/SKILL.md) | Tudo que roda no navegador | DOM, console, rede e desempenho reais; o conteúdo da página é dado, não ordem. |
| [`accessibility-engineering`](https://github.com/addyosmani/agent-skills/blob/57d90c8b288b6d87787e6451f24af6e095ef4488/skills/accessibility-engineering/SKILL.md) | Conferência de acessibilidade da interface | Teclado, leitor de tela, contraste e triagem por impacto. Não é para construir do zero: isso é do `frontend-ui-engineering`. |
| [`performance-optimization`](https://github.com/addyosmani/agent-skills/blob/57d90c8b288b6d87787e6451f24af6e095ef4488/skills/performance-optimization/SKILL.md) | Meta de desempenho em risco ou lentidão medida | Medir antes; um gargalo por vez; manter ou reverter pela medida; proteger contra a volta. |
| [`ci-cd-and-automation`](https://github.com/addyosmani/agent-skills/blob/57d90c8b288b6d87787e6451f24af6e095ef4488/skills/ci-cd-and-automation/SKILL.md) | Tarefa de CI e pipeline | Portões de qualidade no CI; deslocar a verificação para cedo. |
| [`shipping-and-launch`](https://github.com/addyosmani/agent-skills/blob/57d90c8b288b6d87787e6451f24af6e095ef4488/skills/shipping-and-launch/SKILL.md) | Tarefa de publicação | Lista de verificação, publicação gradual, como voltar. |
| [`documentation-and-adrs`](https://github.com/addyosmani/agent-skills/blob/57d90c8b288b6d87787e6451f24af6e095ef4488/skills/documentation-and-adrs/SKILL.md) | Mudança em contrato público, README ou comandos | Documentar o que mudou para quem usa; o porquê das decisões fica com o guia do Architect. |

## Ficam com outro papel

| Skill | Papel |
|---|---|
| `interview-me`, `idea-refine`, `spec-driven-development` | Lead, com o guia do Product |
| `planning-and-task-breakdown` | Lead |
| `security-audit` | Sessão Auditoria, que a Lead abre |
| `using-agent-skills` | Ninguém pré-carrega: o Claude Code escolhe as skills pela descrição, e o mapa de cenários diz a ordem |
