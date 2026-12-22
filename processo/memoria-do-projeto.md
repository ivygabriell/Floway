---
name: floway-site
description: Estado, decisões e pendências do site da Floway, para a próxima sessão não recomeçar do zero
type: project
---

# Memória do projeto

Guarde aqui o que não dá para descobrir lendo o código ou o histórico. Nunca e-mail, telefone, token, chave ou senha: o repositório é público.

**Estado (2026-12-22):** projeto preparado com o método 22.0.0. Identidade e Design System aprovados e registrados em `processo/telas/`. A página inicial está aprovada no FigCraft, e o MVP dela está em validação. Ainda não há requisitos aprovados, spec nem código no repositório.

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
- 2026-12-22: a abertura segue o `orbit-cards-hero` (floodesign, 21st.dev), sem o avatar: a rede ocupa o centro, e os serviços giram em volta. Proposta no MVP, à espera da reação da pessoa.
- Preferência: um site impactante, em que cada parte se conecta à seguinte ao rolar. Antes de propor movimento novo, pergunte o que não agradou.

## Como a pessoa trabalha

- Responde em mensagens curtas e decide uma coisa por vez, reagindo a uma proposta.
- O desenho mora no FigCraft, e não no Penpot que o método cita.

## Pendências

- MVP para validar as seções: `mvp/index.html`, na pasta `Floway` do FigCraft. É só da página inicial. O código entra no repositório depois da spec e do plano.
- Depois do MVP aprovado: levar a abertura nova e os tamanhos menores ao FigCraft; registrar a tela em `processo/telas/`; e pôr rede, degradê e movimento no Design System, que hoje diz que o impacto não vem de 3D nem de partículas.
- Requisitos a ajustar ao que foi aprovado: o R-10 deixa 3D fora do escopo, e faltam fichas para "Para a sua clínica", "Como trabalhamos" e "Perguntas".
- Requisitos: a proposta está em `processo/requisitos.md`, à espera da aprovação da pessoa.
- Trocar Penpot por FigCraft na linha `Telas:` do `processo/DESENVOLVIMENTO.md` e nos harnesses. É regra do projeto: pede a aprovação da pessoa.
- Altura do cabeçalho rolado no desktop: ver o fim do `processo/telas/design-system.md`.
- A decidir com a pessoa: temas dos cases, quem escreve os textos, rodapé e prazo de resposta prometido.

## Tarefas

| Tarefa | Trilha | Sessão | Retrabalho |
|---|---|---|---|
| MVP da página inicial | Protótipo, fora do repositório | Lead | Em validação |
| Registro da identidade | Básico | Lead | A demonstração de movimento foi feita e recusada |
