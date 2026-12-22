---
name: floway-site
description: Estado, decisões e pendências do site da Floway, para a próxima sessão não recomeçar do zero
type: project
---

# Memória do projeto

Guarde aqui o que não dá para descobrir lendo o código ou o histórico. Nunca e-mail, telefone, token, chave ou senha: o repositório é público.

**Estado (2026-12-22):** projeto preparado com o método 22.0.0. Identidade, telas, MVP, requisitos, spec, metas e riscos aprovados. O plano está em vigor (`tasks/plan.md`, issues #5 a #21), e a construção começa pela #5. Ainda não há código no repositório.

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
- Preferência: um site impactante, em que cada parte se conecta à seguinte ao rolar. Antes de propor movimento novo, pergunte o que não agradou.

## Como a pessoa trabalha

- Responde em mensagens curtas e decide uma coisa por vez, reagindo a uma proposta.
- O desenho mora no FigCraft, e não no Penpot que o método cita.
- A trava só reconhece a frase de aprovação com espaço antes do `#`. Ao pedir, diga isso.

## Pendências

- MVP aprovado: `mvp/index.html`, na pasta `Floway` do FigCraft. É a referência de comportamento; o código entra no repositório depois da spec e do plano. A fluidez foi medida só no computador, com um celular simulado: falta um celular de verdade e o leitor de tela.
- Trocar Penpot por FigCraft na linha `Telas:` do `processo/DESENVOLVIMENTO.md` e nos harnesses. É regra do projeto: pede a aprovação da pessoa.
- A decidir com a pessoa antes da demonstração: o plano da Vercel (os termos do grátis não cobrem site de empresa), o custo da auditoria de segurança e o celular da conferência B.
- Da Lead: trocar os textos de privacidade nos requisitos, no FigCraft e nas capturas, antes das issues #16 e #19.

## Tarefas

| Tarefa | Trilha | Sessão | Retrabalho |
|---|---|---|---|
| Spec, metas e riscos | Profundo, porque o `CONSTRAINTS.md` é regra | Lead | Duas voltas: os portões passavam sem provar a meta, e a hospedagem mudou para a Vercel |
| Registro dos requisitos | Básico | Lead | Nenhum |
| MVP da página inicial | Protótipo, fora do repositório | Lead | Aprovado depois de duas voltas: tamanho e abertura. Travava no celular simulado por recalcular o estilo da página inteira a cada quadro |
| Registro das telas | Básico | Lead | Nenhum |
| Registro da identidade | Básico | Lead | A demonstração de movimento foi feita e recusada |
