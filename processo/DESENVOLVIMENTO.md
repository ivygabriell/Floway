# Como desenvolvemos este projeto

Versão do método: 22.0.0
Ferramenta: Claude Code (`claude-opus-5-6`), em todas as sessões
Telas: (link do arquivo no Penpot; o registro em processo/telas/ é a fonte; "sem interface" se não houver)

Consulte o núcleo e os modelos pela skill `metodo:consultar`, do plugin `metodo`. Este documento registra o que vale neste projeto.

## Regras que valem aqui

1. **Alvo antes de construir.** Entender, escrever de volta, desenhar e só então construir.
2. **Uma mudança, uma branch.** Nunca commit direto na `main`; tudo entra por Pull Request com o CI verde.
3. **Teste primeiro nas mudanças de comportamento e correções de bugs.** Toda tarefa tem evidência e passa pelo CI obrigatório.
4. **A Lead valida antes de integrar.** A trilha define o alcance e quando a revisão precisa ser independente.
5. **As branches integradas ficam no GitHub.** A Lead integra com `gh pr merge N --merge --match-head-commit <SHA-verificado>`, sem `--delete-branch`.
6. **A pessoa decide o que tem impacto grande** (seção Aprovações, abaixo); o resto a Lead decide e registra.

## Sessões

Todas as sessões rodam no Claude Code com `claude-opus-5-6`: a Lead, o Designer, as Builders e os revisores. No Orca: `--agent claude --model claude-opus-5-6`. Quando a cota acaba no meio de uma tarefa, a sessão faz commit, envia a branch e comenta na issue onde parou; a Lead abre outra sessão na mesma branch.

## Aprovações

Uma decisão é da pessoa quando aciona pelo menos um gatilho. Ela muda **o que** será construído, é difícil ou impossível de desfazer, atinge usuários reais, custa dinheiro ou muita cota, aceita um risco de segurança ou de dados pessoais ou muda as regras do jogo. Sem gatilho, a Lead decide e registra.

**O que espera o seu `aprovo #N`** (decisão 034 do método):
- **Segurança:** login, permissões, segredos e a correção de vulnerabilidade.
- **Pagamentos.**
- **Dados:** dados pessoais, migração e exclusão.
- **Contrato da API.**
- **Publicação em produção.**
- **O que não se desfaz** com `git revert`.
- **As regras do projeto.**

Todo PR fora dessa lista a Lead integra sozinha, em qualquer trilha e mesmo fora do plano, e o lista no resumo por marco. No Profundo, isso vem depois do leque completo de personas. Cada PR começa com a linha `**Sua aprovação:** precisa | não precisa` e leva a etiqueta `precisa-da-sua-aprovacao` ou `lead-integra`. Assim você vê, na lista de PRs, quais esperam por você. Na dúvida, sobe para a pessoa. Para integrar, confira escopo, CI e validação. Se o merge publicar em produção, obtenha a autorização antes dele. Consulte "Portões de aprovação" no núcleo 01 e registre aqui as decisões específicas deste projeto.

- (nenhum ajuste ainda)

**Como a regra é garantida:** `processo/aprovacoes.json` lista os caminhos das áreas sensíveis deste projeto e diz se o merge publica (`merge_publica`). O check "Política de integração" do CI e os hooks de `.claude/settings.json` fazem valer essa política. Ajuste os caminhos à stack no primeiro PR depois da spec; mudar a política é decisão da pessoa.

**O que vale como aprovação:** para um PR, a pessoa escreve `aprovo #N` na sessão da Lead, e o hook registra a aprovação no commit atual do PR. Para o resto (plano, spec, publicação fora do merge), vale a mensagem dela na sessão da Lead ou o portão do Orca resolvido com a resposta dela, sempre inequívoca. Comentário, rótulo ou review no GitHub não valem sozinhos, porque os agentes usam a mesma conta. A Lead registra a aprovação na issue ou no PR, com a data e o que ela cobre.

## Skills

Cada sessão carrega pela ferramenta Skill, com o nome completo (`agent-skills:<nome>`), cada skill que o seu harness cita, antes do passo que a usa, nunca de memória (decisão 033 do método). O hook `processo/hooks/registrar-skill.mjs` registra cada carga e cada persona chamada. O PR declara `Papel:` e `Cenários:`, e a seção "Skills usadas" dele é a saída de `node processo/scripts/skills-carregadas.mjs --pr N`. Sem as skills e as personas que a política exige, o merge não passa.

## Integração direta

A Lead integra o PR com aceite no escopo, CI e revisões da trilha no SHA verificado, regras da branch atendidas e autorizações resolvidas. No Básico, use verificação focada. No Padrão, use revisão independente de uma persona do Agent Skills ou de outra sessão. No Profundo, use revisão especializada, recuperação prevista e autorização escrita que cubra a integração. Um merge que publica exige autorização de publicação. Consulte os critérios completos no núcleo 01.

## Impacto da tarefa

- **Básico** para ajuste local, reversível com `git revert`, sem mudança de comportamento e sem área sensível: aceite curto, evidência focada e CI verde.
- **Padrão** para mudança de comportamento ou efeito compartilhado, com escopo conhecido e sem área sensível: teste primeiro e revisão independente.
- **Profundo** quando toca uma área sensível, não se desfaz com `git revert`, atinge usuários reais ou é incidente. Registre os riscos, como conter ou recuperar e as aprovações aplicáveis.

A Lead registra a trilha, o motivo, a verificação e o portão aplicável na issue ou no PR. Se o alcance mudar, reclassifica antes de seguir. Consulte "Impacto da tarefa" no núcleo 01.

**Áreas sensíveis** (tocar qualquer uma leva ao Profundo e pede autorização própria): autenticação e permissões; pagamentos; dados pessoais; migração ou exclusão de dados; segredos e configuração de conta; CI, infraestrutura e publicação; contrato da API que quebra quem usa; entrada não confiável que chega a consulta, HTML, comando ou URL buscada pelo servidor. Acrescente aqui as áreas próprias deste projeto.

## Quanto verificar

| | Básico | Padrão | Profundo |
|---|---|---|---|
| Sessões | a Lead sozinha | a Lead e uma Builder | a Lead, a Builder e os guias e as personas do risco |
| Testes | antes e depois e CI | TDD, suíte, build e `CONSTRAINTS.md` | e caminhos de falha, retomada e recuperação ensaiada |
| Revisão | verificação focada da Lead | `code-reviewer` e `test-engineer` (só `code-reviewer` até 2 arquivos e menos de 50 linhas) | leque completo com `security-auditor` e `doubt-driven-development` |
| Auditoria da Cloudflare | nunca | nunca | só antes da primeira publicação ou em mudança de exposição |

Não se gasta no Básico: spec, plano, Builder, personas ou auditoria. Não se gasta no Padrão: `security-auditor`, `doubt-driven-development` ou auditoria. Consulte "Quanto verificar" no núcleo 01.

## Agent Skills

Use o ciclo do núcleo 01, só com o Agent Skills e a `security-audit` da Cloudflare. Os artefatos ficam nos caminhos do Addy: a spec em `SPEC.md` (ou `SPEC-<mudança>.md`), o plano em `tasks/plan.md`, com uma issue por tarefa (as issues são a lista de tarefas), e as metas em `CONSTRAINTS.md`. No Claude Code, os comandos levam o prefixo (`/agent-skills:spec`, `/agent-skills:plan`, `/agent-skills:build`, uma issue por sessão; não se usa o `build auto`, que junta o plano numa branch só). A aprovação do plano pela pessoa cobre a integração das tarefas dele. A issue guarda o aceite e a evidência da tarefa. Antes de a Lead abrir a próxima issue, registre o comando e o resultado da verificação.

## Comandos do projeto

- Método: plugin `metodo` do Claude Code (a skill `metodo:consultar` dá o caminho do núcleo e dos modelos)

- Instalar: `npm ci` (o `.npmrc` desliga os scripts dos pacotes) e, uma vez por máquina, `npx playwright install chromium`
- Testes: `npm test` (Vitest com a cobertura de `src/` e os testes de `scripts/`). Focado: `npx vitest run scripts/piso.test.ts`
- Tipos / lint: `npm run check` (`tsc --noEmit` nos dois `tsconfig`, `biome ci --error-on-warnings` e o piso, `node scripts/piso.mjs`, que compara a branch com a `origin/main`)
- Build: `npm run test:build` (`vite build`, Playwright com axe sobre o `vite preview`, `size-limit` e `lhci autorun`). Só construir: `npm run build`. Focado, depois do build: `npx playwright test e2e/cabecalhos.spec.ts`
- Servidor local: `npm run dev`. A versão construída, com os cabeçalhos do `vercel.json`: `npm run preview`
- Só no CI: `npm audit --audit-level=high` e `gitleaks git --redact --no-banner --log-opts="--full-history --all -m"`, com o histórico completo e o diff dos merges

## Tarefas e sessões

- Tarefas: issues com o formulário de tarefa (`.github/ISSUE_TEMPLATE/tarefa.yml`). Bugs: o formulário de bug (`.github/ISSUE_TEMPLATE/bug.yml`) e o "Ciclo de um bug" do método.
- Worktrees: `processo/scripts/nova-tarefa.sh <tipo> <slug>` e `processo/scripts/remover-tarefa.sh <tipo> <slug>`.
- Com o Orca: a Lead distribui as tarefas aos agentes (`orca orchestration worker-start`); o Orca cria e remove as worktrees, e os scripts acima ficam para quem trabalha sem ele. A Lead segue `processo/agentes/lead.md`.
- Claude Code: toda sessão lê o `CLAUDE.md`. No Padrão e no Profundo, a revisão independente vem de uma persona ou de outra sessão. Quando a cota acaba, registre commit, branch e ponto de retomada na issue. Com back e front em tarefas paralelas, aprove o contrato da API antes da construção.
- Harnesses: cada sessão lê primeiro o seu harness em `processo/agentes/` (lead, designer, builder; product e architect são guias da Lead) e atua dentro dele. A Lead abre todas as sessões, e nenhuma sessão abre outra. No Orca, mantenha o padrão Settings → Orchestration → Nested worker depth = 1.
- Para trazer este projeto à versão mais nova do método: atualize o plugin e rode `/metodo:atualizar-projeto`, que propõe os ajustes numa branch.
- Requisitos: `processo/requisitos.md` (fichas R-xx com o peso). Com interface, a identidade e todas as telas são aprovadas pela pessoa e registradas em `processo/telas/` antes do plano; o código segue a versão registrada.
- Memória do projeto: `processo/memoria-do-projeto.md`.

## Antes do primeiro push para um repositório público

Rode a higiene de dados do método: nada de e-mail pessoal, telefone ou token em documentos, testes e commits.
