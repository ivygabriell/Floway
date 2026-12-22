# Telas aprovadas

O registro das telas aprovadas pela pessoa (decisões 015 e 023 do método). É a fonte do desenho: o código segue só o que está aqui. A cada aprovação, o Designer acrescenta, num PR: uma captura por tela e estado (`R-NN-nome-estado.png`), a data e onde está o original, e atualiza `tokens.json` e o catálogo `design-system.md`. Toda mudança de tela começa no desenho e neste registro, antes do código. Projeto sem interface: escreva "sem interface" nesta linha e deixe a pasta assim.

| Tela | Requisitos | Estados | Aprovada em | Onde está o original |
|---|---|---|---|---|
| Identidade e Design System: fundamentos, cor, tipografia, vidro, logo, ícones e voz, movimento, o bot Quadro, os componentes base e os da conversa e dos cases. Catálogo em [`design-system.md`](design-system.md), valores em [`tokens.json`](tokens.json), logo em [`marca/`](marca/). As telas da página vêm depois dos requisitos | Ainda sem R-xx: os requisitos são a próxima etapa | Os estados de cada componente estão no catálogo | 2026-12-21, pela pessoa, como estava no FigCraft | FigCraft, `Floway · Identidade e Design System v2.figcraft`, na pasta `Floway`. Capturas `identidade-01` a `identidade-07`, `ds-08` e `ds-09` |

## O que ficou de fora

- **Demonstração de movimento no navegador** (a página contínua com o cartão das 14h): a pessoa não gostou, em 2026-12-21. Não é referência para telas nem para código. O movimento aprovado é o da captura `identidade-06-movimento.png`.
