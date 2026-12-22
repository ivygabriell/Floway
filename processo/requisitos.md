# Requisitos

Site oficial da Floway, versão 1. Escritos pela Lead com o guia do Product, a partir do entendimento confirmado na `processo/memoria-do-projeto.md`. Em 2026-12-22 a pessoa escolheu a estrutura **A, por problema**: abertura, rotina, serviços, cases, conversa e rodapé, nessa ordem.

**Situação:** proposta, à espera da aprovação da pessoa. O que é proposta da Lead, e não pedido dela, está marcado como **(proposto)**.

**Quem usa:** donos e gestores de clínicas odontológicas e de estética, com prioridade para Anápolis e Goiânia. Nas fichas, "gestor(a)" é essa pessoa.

**Objetivo → sinal → métrica:** a clínica se reconhece e chama a Floway → ela chega ao fim da conversa e abre o WhatsApp → mensagens que chegam começando com a frase do site (R-08). Sem ferramenta de medição nesta versão.

| ID | Requisito | Valor | Esforço | Risco | Prioridade proposta |
|---|---|---|---|---|---|
| R-01 | Abertura que diz o que a Floway faz | alto | P | baixo | 1 |
| R-02 | A rotina da clínica | alto | M | baixo | 2 |
| R-03 | Os seis serviços | alto | M | baixo | 3 |
| R-06 | Conversa: as perguntas | alto | M | médio | 4 |
| R-08 | Conversa: conferir e abrir o WhatsApp | alto | M | médio | 5 |
| R-10 | Uma seção vira a outra | alto | G | alto | 6 |
| R-09 | Contato sempre à mão | alto | P | baixo | 7 |
| R-04 | Os três cases na página | alto | M | médio | 8 |
| R-05 | A página de cada case (proposto) | médio | G | médio | 9 |
| R-07 | Conversa: o dia preferido | médio | M | médio | 10 |
| R-11 | O bot ao longo da página | médio | M | médio | 11 |
| R-12 | Rodapé | baixo | P | baixo | 12 |
| R-13 | O mesmo site para todo mundo | alto | M | médio | em todos |
| R-14 | Ser encontrado e compartilhado (proposto) | médio | P | baixo | 13 |

## Regras que valem para todos

- Nada inventado: nenhum cliente, depoimento, número, prêmio ou resultado.
- A voz, as cores e os componentes são os de `processo/telas/design-system.md`.
- Tamanhos de conferência: 390 × 844 e 1440 × 900, e sem quebra em 320, 768 e 1024 px.

## R-01 · Abertura que diz o que a Floway faz

- **Necessidade:** "preciso entender em segundos se isso serve para a minha clínica". Hipótese; confirmar mostrando a abertura a uma pessoa gestora e perguntando o que a empresa faz.
- **História:** como gestor(a), quero ver logo o que a Floway faz por clínicas, para decidir se continuo.
- **Regras de negócio:**
  - Diz que a Floway faz tecnologia para clínicas de estética e odontologia.
  - Tem um chamado só, "Fale com a Floway", que leva à conversa (R-06).
- **Casos de erro:** se o movimento de entrada falhar, o título e o chamado aparecem prontos.
- **Critérios de sucesso:**
  - [ ] Título, frase de apoio e chamado aparecem inteiros na primeira tela, nos dois tamanhos, sem rolar.
  - [ ] O título fica legível em até 1 s depois de a página chegar ao navegador.
  - [ ] Com o JavaScript bloqueado, título, apoio e chamado continuam visíveis.
- **Dependências:** nenhuma.
- **Telas:** Abertura (a desenhar).
- **Peso:** valor alto, porque decide se a pessoa fica; esforço P; risco baixo.
- **Premissas:** o título de trabalho é "Sua clínica, em fluxo."; confirmar nas telas.
- **Fora do escopo:** vídeo institucional e outro idioma.

## R-02 · A rotina da clínica

- **Necessidade:** "preciso sentir que eles conhecem o meu dia". Hipótese; confirmar com duas ou três clínicas.
- **História:** como gestor(a), quero ver os problemas do meu dia a dia, para me reconhecer antes de ouvir sobre tecnologia.
- **Regras de negócio:**
  - Três situações: confirmar consultas, responder mensagens e organizar a agenda.
  - Cada uma mostra o antes e o que muda, sem citar tecnologia e sem número.
- **Casos de erro:** se uma ilustração não carregar, o texto da situação continua completo.
- **Critérios de sucesso:**
  - [ ] As três situações aparecem, cada uma com o problema e o que muda.
  - [ ] Nenhuma usa palavra da lista "Evitamos" do design system.
  - [ ] Cada situação é entendida só pelo texto, sem a ilustração.
- **Dependências:** R-01.
- **Telas:** Rotina (a desenhar).
- **Peso:** valor alto, porque é o que define a estrutura escolhida; esforço M, pelas três cenas; risco baixo.
- **Premissas:** estas são as três dores mais comuns; a pessoa confirma ou troca.
- **Fora do escopo:** calculadora de tempo ou de economia.

## R-03 · Os seis serviços

- **Necessidade:** "preciso ver o que eles fazem na prática". Veio da pessoa, na lista de serviços.
- **História:** como gestor(a), quero ver cada serviço num exemplo de clínica, para saber qual resolve o meu problema.
- **Regras de negócio:**
  - São seis, com o mesmo peso: IA, Automações, Sistemas Web, Apps mobile, SaaS e Sites.
  - Cada um tem nome, uma frase do que resolve e um exemplo de clínica odontológica ou de estética.
  - "SaaS" leva uma explicação em palavras simples.
  - Telas mostradas como exemplo levam a etiqueta "Exemplo".
- **Casos de erro:** se o exemplo visual não carregar, nome e frase continuam visíveis.
- **Critérios de sucesso:**
  - [ ] Os seis aparecem com nome, frase e exemplo.
  - [ ] Há pelo menos dois exemplos de odontologia e dois de estética.
  - [ ] Nenhum serviço depende de passar o mouse para ser lido.
- **Dependências:** R-02.
- **Telas:** Serviços (a desenhar).
- **Peso:** valor alto, porque é o que se vende; esforço M; risco baixo.
- **Premissas:** os seis continuam sendo os serviços oferecidos; a pessoa confirma.
- **Fora do escopo:** preços e página própria por serviço.

## R-04 · Os três cases na página

- **Necessidade:** "quero ver o nível do trabalho antes de chamar". Veio da pessoa: o site é a vitrine.
- **História:** como gestor(a), quero ver projetos da Floway, para imaginar um na minha clínica.
- **Regras de negócio:**
  - São três, todos conceituais: odontologia, estética e automação para clínicas (temas propostos).
  - Cada cartão mostra a etiqueta "Conceito" e a frase "Projeto conceitual, criado pela Floway. Não é de um cliente."
  - As clínicas dos cases têm nomes fictícios que não existem em Goiás.
- **Casos de erro:** se a imagem não carregar, o texto alternativo e o cartão continuam legíveis e clicáveis.
- **Critérios de sucesso:**
  - [ ] Os três cartões aparecem com a etiqueta e a frase visíveis, sem passar o mouse.
  - [ ] Cada cartão abre a página do seu case (R-05).
  - [ ] Os nomes foram pesquisados e não são de clínica existente em Goiás; o registro fica no PR.
- **Dependências:** R-03 e R-05.
- **Telas:** Cases (a desenhar).
- **Peso:** valor alto, porque é a vitrine; esforço M; risco médio, porque um conceito mal rotulado engana.
- **Premissas:** conceito bem feito convence sem cliente real.
- **Fora do escopo:** filtro, lista com mais de três e depoimentos.

## R-05 · A página de cada case (proposto)

- **Necessidade:** "gostei deste, quero ver mais". O cartão aprovado é um link, então precisa de destino.
- **História:** como gestor(a), quero abrir um case, para ver as telas e o raciocínio.
- **Regras de negócio:**
  - Uma página por case: o problema, a ideia, as telas e o que mudaria no dia da clínica.
  - "Conceito" e a frase de explicação ficam no topo.
  - No fim, o chamado para a conversa e o próximo case.
- **Casos de erro:** um endereço que não existe mostra uma página simples, com o caminho para o início.
- **Critérios de sucesso:**
  - [ ] Os três cases têm página própria, com pelo menos três telas cada.
  - [ ] O que mudaria está no condicional, sem número de resultado.
  - [ ] Ao voltar, a página inicial abre na altura dos cases.
- **Dependências:** a criação dos três cases, que é desenho.
- **Telas:** Página do case e Página não encontrada (a desenhar).
- **Peso:** valor médio; esforço G, porque cada case é um produto a desenhar; risco médio, pelo tempo.
- **Premissas:** quem se interessa quer ver mais. Se for demais agora, o cartão deixa de ser link e esta ficha sai.
- **Fora do escopo:** protótipo que funciona de verdade.

## R-06 · Conversa: as perguntas

- **Necessidade:** "quero dizer o que preciso sem preencher um formulário chato". O formato de chat veio da pessoa.
- **História:** como gestor(a), quero responder tocando ou escrevendo, para contar o que a clínica precisa.
- **Regras de negócio:**
  - Uma pergunta por vez, nesta ordem (proposta):
    1. O que mais toma tempo da recepção hoje? Confirmar consultas, Responder mensagens, Organizar a agenda, Outra coisa, ou escrever.
    2. A clínica é de quê? Odontologia, Estética, As duas, Outra.
    3. Qual é o nome da clínica?
    4. Como você se chama?
  - Não pede telefone nem e-mail: o WhatsApp já identifica quem chama.
  - Cada resposta pode ser mudada sem perder as outras.
  - A conversa não diz nem sugere que há uma IA ou uma pessoa respondendo ao vivo.
  - As respostas ficam só na página aberta: nada é guardado nem enviado a servidor.
- **Casos de erro:**
  - Enviar vazio: "Escreva uma resposta ou toque numa opção."
  - Texto acima de 300 caracteres: o campo avisa o limite e não corta o que foi escrito.
  - JavaScript bloqueado: no lugar da conversa, um link direto para o WhatsApp.
- **Critérios de sucesso:**
  - [ ] As quatro perguntas podem ser respondidas só com o teclado e só com o toque.
  - [ ] Mudar a primeira resposta mantém as outras três.
  - [ ] Durante a conversa, o navegador não envia nem grava nenhuma resposta (rede, cookies e armazenamento conferidos).
  - [ ] Cada caso de erro mostra a mensagem descrita, lida pelo leitor de tela.
- **Dependências:** nenhuma.
- **Telas:** Conversa: início, pergunta, resposta escrita e erro (a desenhar).
- **Peso:** valor alto, porque é o caminho do contato; esforço M; risco médio, por tratar nome e texto livre.
- **Premissas:** quatro perguntas não cansam; confirmar com o primeiro teste de uso.
- **Fora do escopo:** IA, respostas automáticas e retomar a conversa em outro dia.

## R-07 · Conversa: o dia preferido

- **Necessidade:** "quero já dizer quando posso falar". O calendário veio da pessoa.
- **História:** como gestor(a), quero indicar dia e período, para a Floway me chamar numa hora boa.
- **Regras de negócio:**
  - É a última pergunta, e é opcional.
  - É preferência, não reserva: a tela diz "É só a sua preferência. A gente combina o horário no WhatsApp."
  - Dias de segunda a sexta, do próximo dia útil até 60 dias à frente (proposto). Período: Manhã, Tarde ou Tanto faz.
- **Casos de erro:**
  - Dia indisponível: aparece riscado e não pode ser escolhido.
  - Período sem dia: vale, e a mensagem leva só o período.
- **Critérios de sucesso:**
  - [ ] Dias passados, fins de semana e depois de 60 dias não podem ser escolhidos.
  - [ ] Dá para seguir sem escolher nada.
  - [ ] O calendário inteiro funciona pelo teclado, como no design system.
- **Dependências:** R-06.
- **Telas:** Conversa: calendário (a desenhar).
- **Peso:** valor médio; esforço M; risco médio, porque pode parecer agendamento confirmado.
- **Premissas:** a Floway atende de segunda a sexta; a pessoa confirma.
- **Fora do escopo:** agenda real, horário exato e feriados.

## R-08 · Conversa: conferir e abrir o WhatsApp

- **Necessidade:** "quero ver o que vai ser enviado antes de mandar".
- **História:** como gestor(a), quero conferir e abrir o WhatsApp com a mensagem pronta, para só apertar enviar.
- **Regras de negócio:**
  - O resumo mostra cada resposta, com "Mudar" ao lado.
  - O WhatsApp abre no número da Floway com a mensagem escrita. Quem envia é a pessoa.
  - A mensagem começa com "Oi, vim pelo site da Floway." (proposto), para dar para contar os contatos do site.
  - Nenhuma tela diz que a mensagem foi enviada: o site não tem como saber.
- **Casos de erro:** se o WhatsApp não abrir, a tela oferece "Copiar mensagem" e mostra o número.
- **Critérios de sucesso:**
  - [ ] A mensagem aberta traz todas as respostas dadas, com acentos e quebras de linha certos.
  - [ ] Mudar um item no resumo atualiza a mensagem.
  - [ ] "Copiar mensagem" copia o mesmo texto e confirma na tela.
- **Dependências:** R-06; recebe o dia do R-07 quando ele existir.
- **Telas:** Conversa: resumo e WhatsApp não abriu (a desenhar).
- **Peso:** valor alto, porque é o sucesso do site; esforço M; risco médio, por abrir um serviço externo com o que a pessoa escreveu.
- **Premissas:** a Floway tem um número de WhatsApp próprio para o site; a pessoa informa antes da publicação, fora deste repositório público.
- **Fora do escopo:** envio pelo site e resposta automática.

## R-09 · Contato sempre à mão

- **Necessidade:** "quando eu decidir, quero chamar na hora".
- **História:** como gestor(a), quero chegar à conversa de qualquer ponto, para não procurar.
- **Regras de negócio:**
  - O cabeçalho fixo tem o logo e "Fale com a Floway", sem menu.
  - Dentro da conversa, o chamado do cabeçalho some, porque a pessoa já chegou (proposto).
- **Casos de erro:** se a rolagem suave falhar, o link salta direto para a conversa.
- **Critérios de sucesso:**
  - [ ] De qualquer seção e das páginas de case, a conversa fica a um toque.
  - [ ] Ao chegar, o foco do teclado vai para o título da conversa.
- **Dependências:** R-06.
- **Telas:** Cabeçalho, em cada tema (a desenhar).
- **Peso:** valor alto; esforço P; risco baixo.
- **Premissas:** nenhuma.
- **Fora do escopo:** botão flutuante de WhatsApp.

## R-10 · Uma seção vira a outra

- **Necessidade:** "gosto de sites em que cada parte se conecta a cada parte, e que a pessoa vai desbravando ao rolar". Veio da pessoa.
- **História:** como visitante, quero que cada parte leve à próxima, para ter vontade de continuar.
- **Regras de negócio:**
  - Usa os dois gestos aprovados: a lâmina, quando o assunto muda, e a linha, dentro do mesmo assunto.
  - Segue a rolagem e volta ao subir. Nunca trava nem acelera a rolagem da pessoa.
  - A demonstração recusada em 2026-12-21 não serve de base.
- **Casos de erro:** se a rolagem parar no meio de uma passagem, a tela continua legível, nunca vazia.
- **Critérios de sucesso:**
  - [ ] Rolando de 100 em 100 px, toda posição tem um título ou texto legível na tela, nos dois tamanhos.
  - [ ] No meio de cada passagem, o texto mantém contraste de 4,5:1, ou 3:1 a partir de 24 px.
  - [ ] Ao subir, cada passagem volta ao estado anterior.
- **Dependências:** R-01 a R-04 e R-06.
- **Telas:** cada passagem, com início, meio e fim (a desenhar).
- **Peso:** valor alto, porque é o pedido mais repetido pela pessoa; esforço G; risco alto, pelo gosto ainda não acertado e pelo desempenho no celular.
- **Premissas:** a lâmina e a linha bastam para o impacto que a pessoa quer. Confirmar cedo, com uma passagem só, antes de fazer todas.
- **Fora do escopo:** 3D, partículas, rolagem horizontal e som.

## R-11 · O bot ao longo da página

- **Necessidade:** "quero vida e ar de inovação". Veio da pessoa.
- **História:** como visitante, quero encontrar o bot pela página, para sentir uma marca viva.
- **Regras de negócio:** as do bot Quadro no design system. É decoração: não fala, não conversa e não é clicável.
- **Casos de erro:** se não houver espaço livre na tela, o bot não aparece.
- **Critérios de sucesso:**
  - [ ] Em nenhuma posição da rolagem o bot cobre texto, link ou botão, nos dois tamanhos.
  - [ ] O olhar segue o cursor com mouse e o último toque no celular.
- **Dependências:** R-10.
- **Telas:** as posições do bot em cada tela (a desenhar).
- **Peso:** valor médio; esforço M; risco médio, por poder distrair.
- **Premissas:** um bot por vez na tela.
- **Fora do escopo:** o bot responder na conversa.

## R-12 · Rodapé

- **Necessidade:** "quero saber que é uma empresa de verdade e como achar".
- **História:** como gestor(a), quero os dados da Floway no fim, para confiar e guardar o contato.
- **Regras de negócio:**
  - Logo, WhatsApp e cidade de atuação. Instagram, e-mail e CNPJ só se a pessoa informar.
  - Uma frase de privacidade: "O que você escreve aqui não fica guardado no site. Vai só na mensagem que você envia." (proposto)
- **Casos de erro:** dado não informado não aparece, nem como espaço vazio.
- **Critérios de sucesso:**
  - [ ] Todo link do rodapé abre o destino certo.
  - [ ] A frase de privacidade aparece e confere com o R-06.
- **Dependências:** os dados que a pessoa informar.
- **Telas:** Rodapé (a desenhar).
- **Peso:** valor baixo; esforço P; risco baixo.
- **Premissas:** o site não usa cookies nem medição; se isso mudar, a frase muda junto.
- **Fora do escopo:** mapa e newsletter.

## R-13 · O mesmo site para todo mundo

- **Necessidade:** "quero ver tudo no meu celular, do jeito que eu uso".
- **História:** como visitante no celular, com teclado, com leitor de tela ou com movimento reduzido, quero o mesmo conteúdo, para decidir igual a qualquer pessoa.
- **Regras de negócio:** WCAG 2.2 AA. Com movimento reduzido, a cor troca sem lâmina, os títulos aparecem prontos e o bot fica parado. As metas com número entram no `CONSTRAINTS.md`.
- **Casos de erro:** em aparelho lento ou sem suporte a um efeito, o efeito sai, e o conteúdo fica.
- **Critérios de sucesso:**
  - [ ] Nenhuma violação crítica ou séria na checagem automática, e o caminho completo feito só com teclado.
  - [ ] Com movimento reduzido, todo o conteúdo aparece, e nada se move sozinho.
  - [ ] Sem rolagem horizontal de 320 a 1440 px e com zoom de 200%.
- **Dependências:** confere-se em cada requisito.
- **Telas:** a versão de celular de cada tela, desenhada primeiro.
- **Peso:** valor alto, porque a maioria deve chegar pelo celular (hipótese); esforço M; risco médio.
- **Premissas:** o público usa celulares comuns, não só os mais novos.
- **Fora do escopo:** aplicativo e uso sem internet.

## R-14 · Ser encontrado e compartilhado (proposto)

- **Necessidade:** "me mandaram o link; quero saber o que é antes de abrir".
- **História:** como gestor(a), quero um título e uma imagem claros no Google e no WhatsApp, para confiar no link.
- **Regras de negócio:** título, descrição e imagem de compartilhamento próprios na página inicial e em cada case. O texto cita Anápolis e Goiânia sem inventar endereço.
- **Casos de erro:** sem a imagem, o link ainda mostra título e descrição.
- **Critérios de sucesso:**
  - [ ] O link enviado no WhatsApp mostra título, descrição e imagem.
  - [ ] As quatro páginas têm título e descrição diferentes.
- **Dependências:** R-05 e o domínio.
- **Telas:** Imagem de compartilhamento (a desenhar).
- **Peso:** valor médio; esforço P; risco baixo.
- **Premissas:** muita indicação chega por link no WhatsApp.
- **Fora do escopo:** anúncios, blog e garantia de posição no Google.

## O que falta a pessoa informar

| O quê | Para quê | Até quando |
|---|---|---|
| As três dores da rotina e os seis serviços estão certos? | R-02, R-03 | aprovação dos requisitos |
| Dias em que a Floway atende | R-07 | telas |
| Número do WhatsApp, Instagram, e-mail e CNPJ, o que quiser mostrar | R-08, R-12 | antes de publicar |
| Quem escreve os textos: a Lead propõe nas telas e a pessoa ajusta (proposto) | todos | telas |
