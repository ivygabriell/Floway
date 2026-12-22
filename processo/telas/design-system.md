# Design System da Floway

O catálogo da identidade e dos componentes que a pessoa aprovou em 2026-12-21, como estavam no FigCraft. É a fonte do desenho para o código:
- os valores estão em [`tokens.json`](tokens.json), no formato DTCG;
- as capturas estão nesta pasta, e os arquivos do logo, em [`marca/`](marca/);
- o original é `Floway · Identidade e Design System v2.figcraft`, na pasta `Floway` da área do FigCraft.

As telas da página ainda não existem: vêm depois dos requisitos.

| Captura | Página do FigCraft |
|---|---|
| `identidade-01-fundamentos.png` | 01 · Fundamentos |
| `identidade-02-cor.png` | 02 · Cor |
| `identidade-03-tipografia.png` | 03 · Tipografia |
| `identidade-04-vidro.png` | 04 · Vidro |
| `identidade-05-logo.png`, `identidade-05-icones-e-voz.png` | 05 · Marca e voz |
| `identidade-06-movimento.png` | 06 · Movimento |
| `identidade-07-bots.png` | 07 · Bots |
| `ds-08-componentes.png` | 08 · Componentes |
| `ds-09-conversa-e-cases.png` | 09 · Conversa e cases |

## Fundamentos

### Cor

Cinco cores na interface, nenhuma a mais.

| Token | Valor | Uso |
|---|---|---|
| `cor/papel` | #F7F7F5 | Fundo principal e texto sobre escuro |
| `cor/nevoa` | #DCDCD8 | Fundo de apoio; texto sobre grafite e azul |
| `cor/cinza` | #787878 | Só texto de 24 px ou mais, bordas de controle e desativado |
| `cor/grafite` | #121212 | Texto principal e fundo escuro |
| `cor/azul` | #002FA7 | Ação, acento, conversão e fundo de seção |

`marca/azul-no-escuro` (#5B7BFF) existe só no braço do logo sobre grafite, nunca na interface.

**Quatro temas**, um por assunto: Papel, Névoa, Grafite e Azul. O código usa os tokens semânticos (`fundo/*`, `texto/*`, `acento`, `acao/*`, `borda/*`, `foco/anel`, `desativado/*`, `bot/*`, `vidro/*`, `marca/*`), que mudam com o tema. O valor de cada tema fica em `$extensions` no `tokens.json`; o `$value` é o do Papel.

| Contraste | Papel | Névoa | Grafite | Azul |
|---|---|---|---|---|
| Texto | 17,5:1 | 13,6:1 | 17,5:1 | 10,0:1 |
| Apoio | 17,5:1 | 13,6:1 | 13,6:1 | 7,8:1 |
| Suave (só 24 px ou mais) | 4,1:1 | 3,2:1 | 4,2:1 | 7,8:1 |
| Ação | 10,0:1 | 7,8:1 | 17,5:1 | 10,0:1 |
| Borda de controle | 4,1:1 | 3,2:1 | 4,2:1 | 7,8:1 |

**Pares que não entram:** azul com grafite (1,75:1), azul com cinza (2,42:1), cinza em texto menor que 24 px, e papel com névoa (1,28:1) fora de linha decorativa.

### Tipografia

Funnel Display nos títulos, Funnel Sans no texto e Geist Mono nos rótulos e dados. As três são livres (licença OFL). Uma hierarquia só, de h1 a h4, sem pular nível.

| Estilo | Família | Peso | Espaçamento | Celular (tamanho/linha) | Desktop (tamanho/linha) |
|---|---|---|---|---|---|
| Display (h1) | Funnel Display | 600 | −4% | 48/48 | 112/104 |
| Título 2 (h2) | Funnel Display | 600 | −3% | 36/40 | 64/64 |
| Título 3 (h3) | Funnel Display | 600 | −1,5% | 24/30 | 32/38 |
| Título 4 (h4) | Funnel Display | 600 | −1% | 20/26 | 24/30 |
| Corpo grande | Funnel Sans | 400 | 0 | 18/28 | 20/30 |
| Corpo | Funnel Sans | 400 | 0 | 16/24 | 16/24 |
| Pequeno | Funnel Sans | 400 | 0 | 14/20 | 14/20 |
| Rótulo (caixa alta) | Geist Mono | 400 | +6% | 12/16 | 13/18 |
| Botão | Funnel Sans | 600 | 0 | 16/20 | 16/20 |

### Espaço, raio, traço e sombra

- **Espaço:** passos de 4 px, de `espaco/1` (4) a `espaco/48` (192). Margem lateral de 24 px no celular (`espaco/6`) e 96 px no desktop (`espaco/24`).
- **Raio:** `raio/0` nas lâminas de cor e imagens de ponta a ponta; `raio/1` (8) em campos e marcas pequenas; `raio/2` (16) em painéis, cartões, imagem de case e no corpo do bot; `raio/pilula` em botões, chips e rótulos.
- **Traço:** `traco/fino` (1 px) e `traco/medio` (2 px).
- **Sombra:** sempre grafite.
  - `Sombra/Contato`: 0, 12, 24, −8, a 16%. Sob os bots e o que pousa na página.
  - `Sombra/Cabeçalho`: 0, 1, 0, 0, a 8%; e 0, 8, 24, −12, a 6%.
  - `Vidro/Painel`: 0, 24, 48, −16, a 16%; e 0, 2, 4, 0, a 8%; mais o desfoque de 24 px.

### Vidro

Para o que flutua sobre o fluxo: o cabeçalho rolado, os painéis e destaques, e a cabeça do bot.

| Camada | Valor |
|---|---|
| Painel, `vidro/fundo` | Cor do tema a 40%, desfoque de 24 px. Nenhum texto direto nele |
| Base, `vidro/base` | Cor do tema a 68%, desfoque de 12 px. Sempre sobre um painel, atrás do texto |
| Borda de luz, `vidro/borda` | 1 px por dentro. Papel; papel a 64% no Grafite e no Azul |
| Reflexo, `vidro/brilho` | Elipse no topo, 76% da largura, desfocada em 24 px. Papel a 100% (Papel), 90% (Névoa), 40% (Grafite), 48% (Azul) |
| Sólido, `vidro/solido` | Cor do tema cheia, para a alternativa sem transparência |

Contraste no pior caso, com 80% de tinta sob o texto:

| Tema | Texto | Acento ou apoio | Cor por trás |
|---|---|---|---|
| Papel | 11,3:1 | 6,5:1 | grafite |
| Névoa | 9,0:1 | 5,1:1 | grafite |
| Grafite | 9,7:1 | 7,6:1 | papel |
| Azul | 6,2:1 | 4,8:1 | papel |

- Nunca em botão, campo ou chip.
- A luz de trás usa só as cinco cores.
- Com `prefers-reduced-transparency`, ou sem `backdrop-filter` (`@supports`), painel e base viram `vidro/solido`, sem reflexo.
- A lâmina passa por baixo, desfocada. A tinta troca de tema quando a borda dela cruza o meio do painel.

## Marca e voz

### Logo

O F em duas lâminas inclinadas é o desenho oficial, sem alteração. Use sempre os arquivos de [`marca/`](marca/); não redesenhe.

| Arquivo | Uso |
|---|---|
| `floway-simbolo-fundo-claro.svg`, `floway-assinatura-horizontal-fundo-claro.svg` | Papel e Névoa: lâminas grafite, braço azul |
| `floway-simbolo-fundo-escuro.svg`, `floway-assinatura-horizontal-fundo-escuro.svg` | Grafite: lâminas papel, braço #5B7BFF |
| `floway-simbolo-mono-claro.svg` | Azul: tudo em papel |
| `floway-simbolo-mono-preto.svg` | Uma cor só, sobre claro |
| `icon.svg`, `favicon-16.svg` | Favicon: 32 px em três cores e 16 px em uma |

- **Área de proteção:** 0,32 da altura do símbolo; no cabeçalho, metade disso.
- **Tamanho mínimo:** símbolo com 32 px de altura e assinatura com 24 px. Abaixo disso, o favicon.
- **No cabeçalho:** assinatura no desktop, só o símbolo no celular.
- **Nunca:** girar, esticar, mudar o vão, trocar cores, pôr contorno, sombra ou degradê, ou usar sobre o cinza.

### Ícones

Grade de 24 px, traço de 2 px com pontas redondas, na cor do texto principal.
- **Serviços:** IA, Automações, Sistemas Web, Apps mobile, SaaS e Sites.
- **Interface:** Seta direita, Seta esquerda, Seta para baixo, Sucesso, Alerta, Fechar, Menu, Mais e Enviar.

Ícone ao lado de texto é decorativo (`aria-hidden="true"`). Ícone sozinho precisa de nome acessível.

### Voz

- Fala de clínica, não de tecnologia. Mostra o que muda no dia, com um fato concreto.
- Títulos com até doze palavras. Um chamado só, sempre com o mesmo texto: "Fale com a Floway".
- Sem exclamação e sem superlativo.
- **Usamos:** paciente, agenda, consulta, retorno, procedimento, avaliação, recepção, clínica.
- **Evitamos:** lead, cliente final, solução, disruptivo, revolucionário, hack, potencializar.

## Movimento

Dois gestos fazem a página toda:
- **A lâmina:** a cor do assunto novo sobe de baixo, reta, presa à rolagem. Nunca dissolve: cada ponto da tela tem uma cor só.
- **A linha:** o rótulo fica parado, e o título troca no mesmo lugar, palavra a palavra.

| Transição | Duração | Curva | Uso |
|---|---|---|---|
| `entrada` | 500 ms | `curva/entrada` (0.22, 1, 0.36, 1) | Conteúdo que entra, 16 px de baixo para cima, 50 ms entre itens |
| `marca` | 500 ms | `curva/entrada` | O logo, uma vez, ao carregar, inteiro e sem deformar |
| `saida` | 300 ms | `curva/saida` (0.64, 0, 0.78, 0) | Conteúdo que sai |
| `desdobrar` | 900 ms | `curva/entrada` | O que se desdobra e assenta |
| `botao-hover` | 300 ms | `curva/passagem` (0.65, 0, 0.35, 1) | A cor nova entra da esquerda |
| `botao-pressionado` | 100 ms | `curva/saida` | O botão encolhe a 97% |
| `botao-carregando` | 600 ms | `curva/mola` (0.34, 1.56, 0.64, 1) | O indicador vai e volta |
| `cabecalho-rolado` | 300 ms | `curva/entrada` | O cabeçalho encolhe ao virar vidro |
| `olhar` | 180 ms | `curva/olhar` (0.25, 1, 0.5, 1) | Os olhos do bot |

- A lâmina usa `curva/passagem` sem duração: a rolagem é o tempo.
- Tudo o que muda com a rolagem volta ao subir.
- O impacto vem da lâmina, da tipografia grande e do ritmo, não de 3D ou de partículas.
- **Movimento reduzido:** a cor troca no limite da seção, sem lâmina; os títulos aparecem prontos; o hover do botão troca direto; os bots ficam parados.

## Bot Quadro

- **Medida base:** corpo de 72 × 72 px num quadro de 128, raio de 16 e traço de 2 px. Olhos de 8 × 16 px, a 20 px um do outro. No celular, tudo a 0,75 (quadro de 96), menos o traço.
- **Corpo:** o terço de baixo é cheio (`bot/corpo`); o resto é `vidro/base`, com reflexo no topo.
- **Poses:** Parado, Andar com o pé esquerdo, Andar com o pé direito, Pular (agacha), Pular (no ar) e Piscar.
- **Andar:** 200 ms, 200 ms e 100 ms para assentar, `curva/mola`. Cada passo avança 12 px, até 4 passos.
- **Pular:** agacha (120 ms), sobe 28 px (240 ms, `curva/entrada`), desce (200 ms, `curva/saida`), agacha (120 ms).
- **Olhar:** até 6 px na horizontal e 4 px na vertical. Segue o cursor com mouse; no toque, olha para o último ponto e volta à frente depois de 2 s.
- **Piscar:** a cada 4 a 7 s, nunca durante um passo ou pulo.
- **Limites:** anda ou pula só quando visível, no máximo uma vez a cada 8 s, e nunca cobre conteúdo.
- **Tema:** o da seção onde está apoiado; troca quando a lâmina cruza o meio do corpo.
- **Movimento reduzido:** Parado, sem piscar e sem seguir o cursor. **Menos transparência:** `vidro/solido`.
- É decorativo: `aria-hidden="true"`, sem foco e sem clique.

## Componentes base

O foco é o mesmo em todos: anel de 2 px em `foco/anel`, afastado 2 px, com `:focus-visible`.

### Botão

**Tipo** (Primário, Secundário, Texto) × **Estado** (Padrão, Hover, Foco, Pressionado, Desativado, Carregando).

- **Altura:** 52 px; o Texto, 44 px. O Primário aparece uma vez por tela.
- **Cores:** Primário em `acao/fundo`, e `acao/fundo-hover` no hover. Secundário com contorno de 2 px em `texto/principal`, cheio no hover. Texto ganha sublinhado no hover.
- **Carregando:** `aria-busy="true"`, rótulo "Enviando". Um segundo clique não envia de novo.
- **Desativado:** só quando nada pode ser feito.
- **Padrão:** [Button](https://www.w3.org/WAI/ARIA/apg/patterns/button/) do APG. `<button>` quando age, com Enter e Espaço; `<a>` quando leva a outro lugar, com Enter.

### Campo

**Linha** (Padrão, Foco, Preenchido, Erro, Desativado) e **Área** (Padrão, Foco, Preenchido).

- `<label>` visível acima, ligado por `for`/`id`. Sem placeholder: a dica vai na ajuda, por `aria-describedby`.
- **Erro:** borda de 2 px, ícone de alerta e a frase que diz como corrigir, com `aria-invalid="true"`.
- Valida ao sair do campo, nunca a cada tecla. Cada campo usa o `autocomplete` do que pede.
- A área começa com 128 px e cresce com o texto.
- **Padrão:** `<input>` e `<textarea>` nativos.

### Chip

**Estado:** Padrão, Hover, Foco, Selecionado.

- Resposta de tocar. Várias escolhas: checkbox nativo. Uma escolha: radio nativo, com as setas do teclado. Sempre num `<fieldset>` com a pergunta no `<legend>`.
- Selecionado ganha fundo e a marca de conferência.
- 40 px de altura, com 8 px entre os chips.
- **Padrão:** [Checkbox](https://www.w3.org/WAI/ARIA/apg/patterns/checkbox/) e [Radio Group](https://www.w3.org/WAI/ARIA/apg/patterns/radio/), com elementos nativos.

### Cabeçalho

**Tamanho** (Desktop, Celular) × **Estado** (Topo, Rolado).

- `<header>` fixo, com o logo como link para o topo ("Floway, início") e o chamado como link para a conversa. Sem menu.
- Antes do logo, o link "Pular para o conteúdo", que aparece no foco.
- **Rolado:** vira vidro. O logo fica sobre a base, e o chamado é sólido.
- No celular, só o símbolo, com 32 px. Abaixo de 360 px de tela, o chamado perde a seta.
- **Padrão:** landmark `banner`.

## Conversa

O contato é uma conversa guiada, no formato de um chat de IA: uma pergunta por vez, respostas de tocar e um campo para escrever. No fim, as respostas viram uma mensagem pronta no WhatsApp. Nesta versão não há IA por trás, e a conversa não diz que há.

### Mensagem

**Autor:** Floway, Visitante, Preparando.

- A Floway fala em texto aberto. A resposta da pessoa vem num balão à direita, com "Mudar resposta", sem recomeçar.
- Lista `<ol>` dentro de um container com `role="log"`, para o leitor de tela anunciar cada pergunta.
- Preparando: três pontos por até 600 ms, `aria-hidden`. Com movimento reduzido, a pergunta aparece direto.

### Campo da conversa

**Estado:** Vazio, Foco, Preenchido, Erro.

- `<textarea>` com `<label>` visível, de uma a cinco linhas, e o botão "Enviar resposta", de 44 × 44 px, sempre ativo.
- Enter envia e Shift + Enter quebra a linha. No celular, o Enter quebra a linha, o botão envia e a ajuda não aparece.
- Enviar vazio mostra o erro, ligado por `aria-describedby`.

### Calendário e Dia

**Dia:** Padrão, Hover, Foco, Escolhido, Hoje, Indisponível.

- É preferência de dia e período, não reserva, e a tela diz isso. Escolher é opcional.
- Escolhido ganha fundo e peso; hoje, um traço embaixo; indisponível fica riscado.
- O nome acessível do dia é completo: "quinta-feira, 11 de fevereiro de 2027".
- Dias de 44 × 44 px; em telas de 320 px, 34 × 44 px.
- **Padrão:** a grade do [Date Picker](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/examples/datepicker-dialog/) do APG: `role="grid"`, setas entre os dias, Page Up e Page Down trocam o mês, Enter escolhe.

### Resumo e Linha do resumo

- A pessoa confere, muda o que quiser e abre o WhatsApp com a mensagem escrita. Quem envia é ela.
- O chamado é um `<a>`, com aviso de que abre outro aplicativo. O foco vai para o título do resumo quando ele aparece.
- "Mudar" leva no nome acessível o que muda, por exemplo "Mudar clínica".

## Cartão de case

**Estado:** Padrão, Hover, Foco.

- A etiqueta "Conceito" e a frase "Projeto conceitual, criado pela Floway. Não é de um cliente." ficam sempre visíveis, nunca só no hover.
- O título é o link, e o cartão inteiro é clicável. Imagem 4:3, com `alt` que descreve a tela mostrada.
- Os textos e a imagem da captura são só encaixe: os cases ainda serão criados.

## Acessibilidade

**Meta:** WCAG 2.2 AA. Nenhum estado depende só da cor. O texto desativado fica abaixo de 4,5:1 pela isenção do critério 1.4.3, e o texto ao lado explica o motivo.

O desenho não prova o comportamento. Quando houver código, confirme no navegador: teclado e ordem do Tab, foco visível em todos os temas, leitor de tela, movimento e transparência reduzidos, contraste sobre o vidro real e zoom de 200%.

## A conferir ao desenhar as telas

- **Altura do cabeçalho:** a regra diz que ele encolhe 8 px. O desenho do celular vai de 84 para 77 px, e o do desktop, de 92 para 77. Decida a medida do desktop na primeira tela.
- **Tema da captura do cabeçalho:** ela está sobre Névoa, para o vidro aparecer; o componente muda com o tema da seção.
