# Telas aprovadas

O registro das telas aprovadas pela pessoa (decisões 015 e 023 do método). É a fonte do desenho: o código segue só o que está aqui. A cada aprovação, o Designer acrescenta, num PR: uma captura por tela e estado (`R-NN-nome-estado.png`), a data e onde está o original, e atualiza `tokens.json` e o catálogo `design-system.md`. Toda mudança de tela começa no desenho e neste registro, antes do código. Projeto sem interface: escreva "sem interface" nesta linha e deixe a pasta assim.

| Tela | Requisitos | Estados | Aprovada em | Onde está o original |
|---|---|---|---|---|
| Identidade e Design System: fundamentos, cor, tipografia, vidro, logo, ícones e voz, movimento, o bot Quadro, os componentes base e os da conversa e dos cases. Catálogo em [`design-system.md`](design-system.md), valores em [`tokens.json`](tokens.json), logo em [`marca/`](marca/). | Ainda sem R-xx: os requisitos são a próxima etapa | Os estados de cada componente estão no catálogo | 2026-12-21, pela pessoa, como estava no FigCraft | FigCraft, `Floway · Identidade e Design System v2.figcraft`, na pasta `Floway`. Capturas `identidade-01` a `identidade-07`, `ds-08` e `ds-09` |
| Página inicial inteira: `R-10-pagina-inteira-desktop.png`, na metade do tamanho | R-10 | Pronta | 2026-12-22, pela pessoa, no MVP | FigCraft, páginas 10 e 11, no mesmo arquivo. O movimento está no MVP, `mvp/index.html`, na pasta `Floway` |
| Abertura: `R-01-abertura-inicio` | R-01 | Início | 2026-12-22 | Página 10 |
| Rotina: `R-02-rotina-padrao` | R-02 | Padrão | 2026-12-22 | Página 10 |
| Serviços: `R-03-servicos-escolhido`, `R-03-servicos-rolando` | R-03 | Escolhido; no meio da rolagem | 2026-12-22 | Página 10; o segundo, do MVP |
| Serviços sem animação: `R-13-servicos-movimento-reduzido` | R-03, R-13 | Movimento reduzido | 2026-12-22 | MVP |
| Para a sua clínica: `R-15-clinicas-padrao` | R-15 | Padrão | 2026-12-22 | Página 10 |
| Cases: `R-04-cases-padrao` | R-04 | Padrão | 2026-12-22 | Página 10 |
| Como trabalhamos: `R-16-como-padrao` | R-16 | Padrão | 2026-12-22 | Página 10 |
| Perguntas: `R-17-perguntas-aberta` | R-17 | A primeira aberta | 2026-12-22 | Página 10 |
| Conversa: `R-06-conversa-inicio`, `R-06-conversa-pergunta`, `R-06-conversa-erro` | R-06 | Início; depois de responder; erro | 2026-12-22 | Páginas 10 e 11 |
| Conversa, calendário: `R-07-conversa-calendario` | R-07 | Dia e período escolhidos | 2026-12-22 | Página 11 |
| Conversa, resumo: `R-08-conversa-resumo` | R-08 | Pronto para enviar | 2026-12-22 | Página 11 |
| Cabeçalho rolado: `R-09-cabecalho-rolado-desktop.png` | R-09 | Rolado | 2026-12-22 | MVP |
| Rodapé: `R-12-rodape-completo` | R-12 | "em fluxo." completo | 2026-12-22 | Página 10 |

Cada captura da página tem duas versões, `-desktop.png` (1440 px) e `-celular.png` (390 px), salvo quando o nome já traz uma. Os R-xx são os de `processo/requisitos.md`.

Depois da aprovação, a pessoa pediu efeitos mais discretos, e eles já estão nestas capturas: menos cartões no anel, giros menores, rede mais leve e o bot sem pular. No celular, o cartão "Organizar a agenda" ganhou espaço entre a lista e o título.

## O que ficou de fora

- **Demonstração de movimento no navegador** (a página contínua com o cartão das 14h): a pessoa não gostou, em 2026-12-21. Não é referência para telas nem para código. O movimento aprovado é o da captura `identidade-06-movimento.png`.
