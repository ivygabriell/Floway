---
name: floway-site
description: Estado, decisões e pendências do site da Floway, para a próxima sessão não recomeçar do zero
type: project
---

# Memória do projeto

Guarde aqui o que não dá para descobrir lendo o código ou o histórico. Nunca e-mail, telefone, token, chave ou senha: o repositório é público.

**Estado (2026-12-24):** projeto no método 22.0.0. Prontas 9 das 17 tarefas do plano (`tasks/plan.md`): #5 a #10, #16, #17 e #21, mais os bugs #24, #25, #27, #32, #33, #34 e a #38. Em PR: #43 (rolagem, da #11), com as três revisões aprovadas, espera a fluidez medida na tomada e a aprovação da pessoa; #50 (cases, da #15) espera a segunda passada do código e a fluidez. Depois: #12, #13, #14, conferência B, #18, #19, #20, #49. Nada publicado.

## Entendimento confirmado pela pessoa

- **O que é:** o site oficial da Floway, a vitrine dela.
- **Para quem:** donos e gestores de clínicas de estética e odontológicas, com prioridade para Anápolis e Goiânia.
- **Sucesso:** a clínica termina a conversa do site e chama no WhatsApp.
- **Contato:** uma conversa no formato de um chat de IA, com uma pergunta por vez, respostas de tocar, campo de escrever e calendário de preferência no fim. Nesta fase é só a interface; no futuro vira chatbot. O site não guarda dados e não finge ter IA.
- **Cases:** três, criados do zero e sempre com a etiqueta "Conceito". Nenhum existe ainda.
- **Limites:** nada inventado (clientes, depoimentos, números, prêmios). Sem prazo.
- **Fora desta fase:** IA real, agenda integrada, servidor, banco, login, preços, blog e anúncios.

## Decisões da pessoa

- 2026-12-21: o projeto recomeça neste repositório. Do anterior ficou só a direção do FigCraft, auditada e corrigida.
- 2026-12-21: o logo é o F oficial, em duas lâminas, e a geometria não muda. As fontes são Funnel Display, Funnel Sans e Geist Mono. O azul pode ser fundo de seção.
- 2026-12-21: identidade e Design System aprovados como estão no FigCraft, inclusive o movimento da folha 06.
- 2026-12-21: a demonstração de movimento no navegador (página contínua com o cartão das 14h) foi recusada, sem o motivo. Não reaproveitar.
- 2026-12-22: estrutura A, por problema: abertura, rotina, serviços, cases, conversa e rodapé. Descartadas: vitrine primeiro, um dia na clínica, conversa primeiro e várias páginas.
- 2026-12-22: a página inicial aprovada é a "G com a rede": uma rede de luz azul atravessa a página inteira e as seções viram uma só, mais branca do que preta, com vidro. As seções de impacto são abertura, serviços, conversa e rodapé; as outras ficam limpas. Fica na página 10 do FigCraft.
- 2026-12-22: no MVP, tudo menor, e a página sempre se anima a partir da rolagem.
- 2026-12-22: a abertura segue o `orbit-cards-hero` (floodesign, 21st.dev), sem o avatar: a rede ocupa o centro, e os serviços giram em volta.
- 2026-12-22: MVP aprovado, com duas condições: não travar, e efeitos limpos e minimalistas, porque o site já é muito chamativo. Vale para todo o código.
- 2026-12-22: a variação com a rede só no final, que a pessoa pediu para comparar, foi descartada por ela. Segue a página aprovada, com a rede inteira.
- 2026-12-22: requisitos aprovados, com os pesos e a ordem de `processo/requisitos.md`. As páginas dos cases ficam para a próxima versão, e o calendário vai de segunda a sexta, até 60 dias à frente.
- 2026-12-22: hospedagem na Vercel, no lugar da Cloudflare que a Lead propôs. A primeira publicação é uma demonstração com dados fictícios, para o time da pessoa aprovar; depois ela troca o que quiser.
- 2026-12-22: spec aprovada no PR #4, com os dois textos novos de privacidade e a exceção da ferramenta da Vercel. O plano segue pelo "vamos seguir" dela, depois de ver o resumo das tarefas.
- 2026-12-23: todas as sessões usam o `claude-opus-5-6`, embora o método instalado cite o 5.5. Uma atualização do método não pode trazer o 5.5 de volta.
- 2026-12-23: regras de proteção novas aceitas no PR #29, sabendo que os caminhos da #32 continuam abertos.
- 2026-12-23: conferência A sem mudanças, e a pessoa pediu o máximo de tarefas ao mesmo tempo.
- 2026-12-24: o comando de publicar pede sempre o modo escrito, e a demonstração e o site final têm projetos separados na Vercel (PR #45, com mudança no `SPEC.md`).
- 2026-12-24: calendário aprovado com o aviso do dia vencido. Os feriados ficam como dias livres, porque a regra fala só de segunda a sexta.
- Preferência: um site impactante, em que cada parte se conecta à seguinte ao rolar. Antes de propor movimento novo, pergunte o que não agradou.

## Como a pessoa trabalha

- Responde em mensagens curtas e decide uma coisa por vez, reagindo a uma proposta.
- O desenho mora no FigCraft, e não no Penpot que o método cita.
- A trava só reconhece a frase de aprovação com espaço antes do `#`, sozinha na mensagem. Se vier junto de um aviso do Orca, ela é recusada: peça de novo. Ela vale só para o commit atual do PR.

## Aprendizados

- Nenhuma sessão nem revisor roda `playwright install`: ele apaga da máquina os navegadores de outros projetos.
- Revisor trabalha num clone próprio. A pasta da pessoa e as worktrees são só leitura para ele.
- Quem muda `processo/hooks/guardar-integracao.mjs` edita e testa uma cópia e troca de uma vez: com o arquivo pela metade, a sessão trava a si mesma.
- Com a bateria até 20%, o Chromium limita tudo a 30 quadros por segundo, até uma página vazia. A fluidez só vale com o computador na tomada.
- O Orca fecha todas as sessões de vez em quando, e um reinício apaga a pasta temporária. Commit e push a cada passo. Para retomar com a memória da sessão: `claude --resume <id>` num terminal novo da mesma worktree. Ao retomar, o número da sessão muda.
- Um estilo novo pode vazar para outra seção por uma classe de mesmo nome (`.destaque`, no PR #50). Confira a página inteira contra a `main`, e não só a seção.
- Toda seção nova é testada com a fonte do navegador em 32 px em 320, 390, 768 e 1024 px (`e2e/fonte-grande.spec.ts`).
- O registro de skills pode creditar a carga de outra sessão da mesma branch: carregue de verdade antes de declarar.
- O método instalado já está na versão 23, que muda a auditoria de segurança. Atualizar o projeto antes da #21.

## Pendências

- MVP aprovado: `mvp/index.html`, na pasta `Floway` do FigCraft. É a referência de comportamento; o código entra no repositório depois da spec e do plano. A fluidez foi medida só no computador, com um celular simulado: falta um celular de verdade e o leitor de tela.
- Trocar Penpot por FigCraft na linha `Telas:` do `processo/DESENVOLVIMENTO.md` e nos harnesses. É regra do projeto: pede a aprovação da pessoa.
- A decidir com a pessoa antes da demonstração: o plano da Vercel (os termos do grátis não cobrem site de empresa), o custo da auditoria de segurança e o celular da conferência B.
- Da Lead: trocar os textos de privacidade no FigCraft e nas capturas, antes das issues #16 e #19. Nos requisitos já estão.
- Bugs abertos: #39 (teste de estilo instável, não reproduzido) e #49 (parte dos textos não cresce com a fonte do navegador, antes da conferência C).
- A decidir com a pessoa: a página diz "São quatro perguntas rápidas", e com o calendário são cinco. Texto proposto: "São cinco perguntas rápidas, e a última é opcional. No fim, o WhatsApp abre com a sua mensagem."
- Da Lead, depois do PR #43: ligar o `data-chega` nas seções da #16 e nos cases, fixar em teste a lentidão de 4 vezes do `scripts/fluidez.mjs` e abrir a tarefa que divide o `src/conversa/vista.ts`.
- Para a conferência com o aparelho: toque longo no iPhone com o dia vencido, leitor de tela em "Automações", "Odontologia" e "Construção", que têm hífen invisível, e o movimento em telas baixas.

## Tarefas

| Tarefa | Trilha | Sessão | Retrabalho |
|---|---|---|---|
| #17 O dia preferido | Profundo | Builder | A mensagem podia levar um dia já trocado ou desmarcado; achado por duas personas |
| #21 Comando de publicar | Profundo | Builder | `npm run publicar -d` publicaria o site final, e a demonstração podia levar dado real |
| #38 WebKit e Firefox no CI | Profundo | Builder | A Lead pediu um cache que não servia no dia lento, e o tirou |
| #32 Guarda de integração | Profundo | Builder | Uma entrada ilegível deixava a ação seguir; os caminhos improváveis ficaram declarados no PR #47 |
| #16 Clínicas, como trabalhamos e perguntas | Padrão | Builder | Rolava de lado com a fonte em 32 px |
| #34 Fonte do navegador em 32 px | Padrão | Builder | Dois testes a mais |
| #33 Teste do piso | Básico | Lead | Nenhum |
| #10 Conferir e abrir o WhatsApp | Profundo | Builder | Salto da página e testes que não viam o defeito |
| #9 Perguntas da conversa | Profundo | Builder | Detalhes no PR |
| #8 Rotina e serviços | Padrão | Builder | Duas voltas: o título do exemplo quebrava em três linhas, e sete testes não viam o que diziam provar |
| #24 e #27 Regras de proteção | Profundo | Builder | Várias voltas: a regra simples pedida pela Lead reabriu um caminho. A Lead parou na terceira passada adversária, e o resto virou a #32 |
| #7 Abertura e cabeçalho | Padrão | Builder | Cabeçalho no estado errado com o quadro lento, e testes que não viam texto invisível |
| #25 Registro falso de aprovação | Profundo | Builder | O hook aceitava a frase escrita por um subagente; achado no PR #23 e corrigido no #26 |
| #6 Fontes, cores e estilo de base | Padrão | Builder | Detalhes no PR #28 |
| #5 Base e portões do CI | Profundo | Builder | Detalhes no PR #23 |
| Spec, metas e riscos | Profundo, porque o `CONSTRAINTS.md` é regra | Lead | Duas voltas: os portões passavam sem provar a meta, e a hospedagem mudou para a Vercel |
| Registro dos requisitos | Básico | Lead | Nenhum |
| MVP da página inicial | Protótipo, fora do repositório | Lead | Aprovado depois de duas voltas: tamanho e abertura. Travava no celular simulado por recalcular o estilo da página inteira a cada quadro |
| Registro das telas | Básico | Lead | Nenhum |
| Registro da identidade | Básico | Lead | A demonstração de movimento foi feita e recusada |
