# Requisitos

Site oficial da Floway, versão 1. Escritos pela Lead com o guia do Product, a partir do entendimento confirmado na `processo/memoria-do-projeto.md`. Em 2026-12-22 a pessoa escolheu a estrutura **A, por problema**, e depois aprovou a página inicial no MVP, com esta ordem: abertura, rotina, serviços, para a sua clínica, cases, como trabalhamos, perguntas, conversa e rodapé.

**Situação:** aprovados pela pessoa em 2026-12-22, na sessão da Lead: a lista, os pesos e a ordem. As telas também estão aprovadas. Mudança daqui em diante passa por ela.

**Quem usa:** donos e gestores de clínicas odontológicas e de estética, com prioridade para Anápolis e Goiânia. Nas fichas, "gestor(a)" é essa pessoa.

**Objetivo → sinal → métrica:** a clínica se reconhece e chama a Floway → ela chega ao fim da conversa e abre o WhatsApp → mensagens que chegam começando com a frase do site (R-08). Sem ferramenta de medição nesta versão.

| ID | Requisito | Valor | Esforço | Risco | Prioridade |
|---|---|---|---|---|---|
| R-01 | Abertura que diz o que a Floway faz | alto | P | baixo | 1 |
| R-02 | A rotina da clínica | alto | M | baixo | 2 |
| R-03 | Os seis serviços | alto | M | baixo | 3 |
| R-06 | Conversa: as perguntas | alto | M | médio | 4 |
| R-08 | Conversa: conferir e abrir o WhatsApp | alto | M | médio | 5 |
| R-10 | Uma página só, que se anima com a rolagem | alto | G | alto | 6 |
| R-09 | Contato sempre à mão | alto | P | baixo | 7 |
| R-04 | Os três cases na página | alto | M | médio | 8 |
| R-15 | Para a sua clínica: odontologia e estética | médio | P | baixo | 9 |
| R-16 | Como trabalhamos | médio | P | baixo | 9 |
| R-17 | Perguntas | médio | P | baixo | 9 |
| R-05 | A página de cada case | médio | G | médio | próxima versão |
| R-07 | Conversa: o dia preferido | médio | M | médio | 10 |
| R-11 | O bot ao longo da página | médio | M | médio | 11 |
| R-12 | Rodapé | baixo | P | baixo | 12 |
| R-13 | O mesmo site para todo mundo | alto | M | médio | em todos |
| R-14 | Ser encontrado e compartilhado | médio | P | baixo | 13 |

## Regras que valem para todos

- Nada inventado: nenhum cliente, depoimento, número, prêmio ou resultado.
- A voz, as cores e os componentes são os de `processo/telas/design-system.md`.
- Os efeitos são discretos: um movimento principal por seção, curto, e nada disputa com o texto. Pedido da pessoa em 2026-12-22, porque o site já chama atenção.
- Tamanhos de conferência: 390 × 844 e 1440 × 900, e sem quebra em 320, 768 e 1024 px.

## R-01 · Abertura que diz o que a Floway faz

- **Necessidade:** "preciso entender em segundos se isso serve para a minha clínica". Hipótese; confirmar mostrando a abertura a uma pessoa gestora e perguntando o que a empresa faz.
- **História:** como gestor(a), quero ver logo o que a Floway faz por clínicas, para decidir se continuo.
- **Regras de negócio:**
  - Diz que a Floway faz tecnologia para clínicas de estética e odontologia.
  - O chamado principal é "Fale com a Floway", que leva à conversa (R-06). Ao lado, "Ver os cases", sem o mesmo destaque.
  - Os serviços giram em volta da rede de luz, em cartões curvos. O anel é enfeite: tudo o que ele diz aparece de novo nos serviços (R-03).
- **Casos de erro:** se o movimento de entrada falhar, o título e o chamado aparecem prontos.
- **Critérios de sucesso:**
  - [ ] Título, frase de apoio e chamado aparecem inteiros na primeira tela, nos dois tamanhos, sem rolar.
  - [ ] O título fica legível em até 1 s depois de a página chegar ao navegador.
  - [ ] Com o JavaScript bloqueado, título, apoio e chamado continuam visíveis.
- **Dependências:** nenhuma.
- **Telas:** Abertura, aprovada.
- **Peso:** valor alto, porque decide se a pessoa fica; esforço P; risco baixo.
- **Premissas:** o título é "Sua clínica, em fluxo.", aprovado com a tela.
- **Fora do escopo:** vídeo institucional e outro idioma.

## R-02 · A rotina da clínica

- **Necessidade:** "preciso sentir que eles conhecem o meu dia". Hipótese; confirmar com duas ou três clínicas.
- **História:** como gestor(a), quero ver os problemas do meu dia a dia, para me reconhecer antes de ouvir sobre tecnologia.
- **Regras de negócio:**
  - Três situações: confirmar consultas, responder mensagens e organizar a agenda.
  - Cada uma diz a tarefa e o que muda no dia, sem citar tecnologia e sem número.
- **Casos de erro:** se uma ilustração não carregar, o texto da situação continua completo.
- **Critérios de sucesso:**
  - [ ] As três situações aparecem, cada uma com a tarefa e o que muda.
  - [ ] Nenhuma usa palavra da lista "Evitamos" do design system.
  - [ ] Cada situação é entendida só pelo texto, sem a ilustração.
- **Dependências:** R-01.
- **Telas:** Rotina, aprovada.
- **Peso:** valor alto, porque é o que define a estrutura escolhida; esforço M, pelas três cenas; risco baixo.
- **Premissas:** estas são as três dores mais comuns; a pessoa aprovou a lista em 2026-12-22.
- **Fora do escopo:** calculadora de tempo ou de economia.

## R-03 · Os seis serviços

- **Necessidade:** "preciso ver o que eles fazem na prática". Veio da pessoa, na lista de serviços.
- **História:** como gestor(a), quero ver cada serviço num exemplo de clínica, para saber qual resolve o meu problema.
- **Regras de negócio:**
  - São seis, com o mesmo peso: IA, Automações, Sistemas Web, Apps mobile, SaaS e Sites.
  - Cada um tem nome, uma frase do que resolve e um exemplo de clínica odontológica ou de estética.
  - "SaaS" leva uma explicação em palavras simples.
  - Com a animação, aparece um por vez, conforme a rolagem. Sem ela, os seis aparecem juntos.
  - Telas mostradas como exemplo levam a etiqueta "Exemplo".
- **Casos de erro:** se o exemplo visual não carregar, nome e frase continuam visíveis.
- **Critérios de sucesso:**
  - [ ] Os seis aparecem com nome, frase e exemplo.
  - [ ] Há pelo menos dois exemplos de odontologia e dois de estética.
  - [ ] Nenhum serviço depende de passar o mouse para ser lido.
- **Dependências:** R-02.
- **Telas:** Serviços, aprovada.
- **Peso:** valor alto, porque é o que se vende; esforço M; risco baixo.
- **Premissas:** os seis são os serviços oferecidos; confirmado pela pessoa em 2026-12-22.
- **Fora do escopo:** preços e página própria por serviço.

## R-04 · Os três cases na página

- **Necessidade:** "quero ver o nível do trabalho antes de chamar". Veio da pessoa: o site é a vitrine.
- **História:** como gestor(a), quero ver projetos da Floway, para imaginar um na minha clínica.
- **Regras de negócio:**
  - São três, todos conceituais: odontologia, estética e automação para clínicas.
  - Cada cartão mostra a etiqueta "Conceito" e a frase "Projeto conceitual, criado pela Floway. Não é de um cliente."
  - As clínicas dos cases têm nomes fictícios que não existem em Goiás.
- **Casos de erro:** se a imagem não carregar, o texto alternativo e o cartão continuam legíveis.
- **Critérios de sucesso:**
  - [ ] Os três cartões aparecem com a etiqueta e a frase visíveis, sem passar o mouse.
  - [ ] Os nomes foram pesquisados e não são de clínica existente em Goiás; o registro fica no PR.
- **Dependências:** R-03.
- **Telas:** Cases, aprovada. O primeiro tem a tela do app; os outros dois, só texto.
- **Peso:** valor alto, porque é a vitrine; esforço M; risco médio, porque um conceito mal rotulado engana.
- **Premissas:** conceito bem feito convence sem cliente real.
- **Fora do escopo:** filtro, lista com mais de três e depoimentos.

## R-05 · A página de cada case (próxima versão)

O MVP aprovado mostra os cases sem link. As páginas ficam para depois: cada uma é um produto inteiro a desenhar, e o site já cumpre o objetivo sem elas.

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
  - Uma pergunta por vez, nesta ordem:
    1. O que mais toma tempo da recepção hoje? Confirmar consultas, Responder mensagens, Organizar a agenda, Outra coisa, ou escrever.
    2. A sua clínica é de quê? Odontologia, Estética, As duas, Outra.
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
- **Telas:** Conversa: início, pergunta e erro, aprovadas com o MVP. A frase de apoio mudou em 2026-12-24, por decisão da pessoa, porque o calendário (R-07) é a quinta pergunta: "São cinco perguntas rápidas, e a última é opcional. No fim, o WhatsApp abre com a sua mensagem." As capturas ainda mostram a anterior.
- **Peso:** valor alto, porque é o caminho do contato; esforço M; risco médio, por tratar nome e texto livre.
- **Premissas:** quatro perguntas não cansam; confirmar com o primeiro teste de uso.
- **Fora do escopo:** IA, respostas automáticas e retomar a conversa em outro dia.

## R-07 · Conversa: o dia preferido

- **Necessidade:** "quero já dizer quando posso falar". O calendário veio da pessoa.
- **História:** como gestor(a), quero indicar dia e período, para a Floway me chamar numa hora boa.
- **Regras de negócio:**
  - É a última pergunta, e é opcional.
  - É preferência, não reserva: a tela diz "É só a sua preferência. A gente combina o horário no WhatsApp."
  - Dias de segunda a sexta, do próximo dia útil até 60 dias à frente. Período: Manhã, Tarde ou Tanto faz.
- **Casos de erro:**
  - Dia indisponível: aparece riscado e não pode ser escolhido.
  - Período sem dia: vale, e a mensagem leva só o período.
- **Critérios de sucesso:**
  - [ ] Dias passados, fins de semana e depois de 60 dias não podem ser escolhidos.
  - [ ] Dá para seguir sem escolher nada.
  - [ ] O calendário inteiro funciona pelo teclado, como no design system.
- **Dependências:** R-06.
- **Telas:** Conversa: calendário, aprovada com o MVP.
- **Peso:** valor médio; esforço M; risco médio, porque pode parecer agendamento confirmado.
- **Premissas:** a Floway atende de segunda a sexta; confirmado pela pessoa em 2026-12-22.
- **Fora do escopo:** agenda real, horário exato e feriados.

## R-08 · Conversa: conferir e abrir o WhatsApp

- **Necessidade:** "quero ver o que vai ser enviado antes de mandar".
- **História:** como gestor(a), quero conferir e abrir o WhatsApp com a mensagem pronta, para só apertar enviar.
- **Regras de negócio:**
  - O resumo mostra cada resposta, com "Mudar" ao lado.
  - O WhatsApp abre no número da Floway com a mensagem escrita. Quem envia é a pessoa.
  - A mensagem começa com "Oi, vim pelo site da Floway.", para dar para contar os contatos do site.
  - Nenhuma tela diz que a mensagem foi enviada: o site não tem como saber.
- **Casos de erro:** se o WhatsApp não abrir, a tela oferece "Copiar mensagem" e mostra o número.
- **Critérios de sucesso:**
  - [ ] A mensagem aberta traz todas as respostas dadas, com acentos e quebras de linha certos.
  - [ ] Mudar um item no resumo atualiza a mensagem.
  - [ ] "Copiar mensagem" copia o mesmo texto e confirma na tela.
- **Dependências:** R-06; recebe o dia do R-07 quando ele existir.
- **Telas:** Conversa: resumo, aprovada com o MVP. O aviso com o número, para quando o WhatsApp não abre, entra quando a pessoa informar o número.
- **Peso:** valor alto, porque é o sucesso do site; esforço M; risco médio, por abrir um serviço externo com o que a pessoa escreveu.
- **Premissas:** a Floway tem um número de WhatsApp próprio para o site; a pessoa informa antes da publicação, fora deste repositório público.
- **Fora do escopo:** envio pelo site e resposta automática.

## R-09 · Contato sempre à mão

- **Necessidade:** "quando eu decidir, quero chamar na hora".
- **História:** como gestor(a), quero chegar à conversa de qualquer ponto, para não procurar.
- **Regras de negócio:**
  - O cabeçalho fixo tem o logo e "Fale com a Floway", sem menu.
  - Na abertura e dentro da conversa, o chamado do cabeçalho some: na abertura já há um, e na conversa a pessoa já chegou.
- **Casos de erro:** se a rolagem suave falhar, o link salta direto para a conversa.
- **Critérios de sucesso:**
  - [ ] De qualquer seção, a conversa fica a um toque.
  - [ ] Ao chegar, o foco do teclado vai para o título da conversa.
- **Dependências:** R-06.
- **Telas:** Cabeçalho, no topo e rolado, aprovado com as telas.
- **Peso:** valor alto; esforço P; risco baixo.
- **Premissas:** nenhuma.
- **Fora do escopo:** botão flutuante de WhatsApp.

## R-10 · Uma página só, que se anima com a rolagem

- **Necessidade:** "gosto de sites em que cada parte se conecta a cada parte, e que a pessoa vai desbravando ao rolar". Veio da pessoa, que pediu também que o site não trave.
- **História:** como visitante, quero que cada parte leve à próxima, para ter vontade de continuar.
- **Regras de negócio:**
  - Uma rede de luz azul atravessa a página e se desenha à frente de quem rola. As seções se ligam por ela e por degradês, sem corte entre fundos.
  - Títulos e cartões chegam com a rolagem e voltam ao subir. A rolagem nunca é travada nem acelerada.
  - A rede fica fraca atrás de texto e desfocada atrás do vidro.
  - As seções de impacto são abertura, serviços e conversa com rodapé. As outras são de leitura: só a chegada dos cartões.
  - Em aparelho sem folga, a rede fica mais leve sozinha.
- **Casos de erro:** sem WebGL2, a rede não aparece, e o resto da página funciona igual.
- **Critérios de sucesso:**
  - [ ] Em tela retina de 1440 × 900, rolando a página inteira, nenhum quadro passa de 34 ms.
  - [ ] Em 390 × 844, com o processador 4 vezes mais lento, a média fica em 50 quadros por segundo ou mais, em cada trecho.
  - [ ] Rolando de 100 em 100 px, toda posição tem um título ou texto legível na tela, nos dois tamanhos.
  - [ ] Parado, todo texto tem contraste de 4,5:1, ou 3:1 a partir de 24 px.
  - [ ] Ao subir, cada passagem volta ao estado anterior.
- **Dependências:** R-01 a R-04, R-06 e R-15 a R-17.
- **Telas:** a página inteira, aprovada em 2026-12-22.
- **Peso:** valor alto, porque é o pedido mais repetido pela pessoa; esforço G; risco alto, pelo desempenho em celular comum, que só foi simulado.
- **Premissas:** o celular simulado representa um aparelho comum. Confirmar num celular de verdade antes de publicar.
- **Fora do escopo:** som, rolagem horizontal e vídeo.

## R-11 · O bot ao longo da página

- **Necessidade:** "quero vida e ar de inovação". Veio da pessoa.
- **História:** como visitante, quero encontrar o bot na página, para sentir uma marca viva.
- **Regras de negócio:** as do bot Quadro no design system. Aparece nos serviços e na conversa, sentado no cartão, sem andar nem pular: só pisca e olha. É decoração: não fala, não conversa e não é clicável.
- **Casos de erro:** se não houver espaço livre na tela, o bot não aparece.
- **Critérios de sucesso:**
  - [ ] Em nenhuma posição da rolagem o bot cobre texto, link ou botão, nos dois tamanhos.
  - [ ] O olhar segue o cursor com mouse e o último toque no celular.
- **Dependências:** R-10.
- **Telas:** Serviços e Conversa, aprovadas.
- **Peso:** valor médio; esforço M; risco médio, por poder distrair.
- **Premissas:** um bot por vez na tela.
- **Fora do escopo:** o bot responder na conversa.

## R-12 · Rodapé

- **Necessidade:** "quero saber que é uma empresa de verdade e como achar".
- **História:** como gestor(a), quero os dados da Floway no fim, para confiar e guardar o contato.
- **Regras de negócio:**
  - Logo, WhatsApp e cidade de atuação. Instagram, e-mail e CNPJ só se a pessoa informar.
  - Uma frase de privacidade: "O que você escreve não fica guardado neste site. Só vai para o WhatsApp quando você toca em "Abrir no WhatsApp"."
- **Casos de erro:** dado não informado não aparece, nem como espaço vazio.
- **Critérios de sucesso:**
  - [ ] Todo link do rodapé abre o destino certo.
  - [ ] A frase de privacidade aparece e confere com o R-06.
- **Dependências:** os dados que a pessoa informar.
- **Telas:** Rodapé, aprovado. "em fluxo." é enfeite e se completa no fim da rolagem.
- **Peso:** valor baixo; esforço P; risco baixo.
- **Premissas:** o site não usa cookies nem medição; se isso mudar, a frase muda junto.
- **Fora do escopo:** mapa e newsletter.

## R-13 · O mesmo site para todo mundo

- **Necessidade:** "quero ver tudo no meu celular, do jeito que eu uso".
- **História:** como visitante no celular, com teclado, com leitor de tela ou com movimento reduzido, quero o mesmo conteúdo, para decidir igual a qualquer pessoa.
- **Regras de negócio:** WCAG 2.2 AA. Com movimento reduzido, tudo aparece pronto e parado, e os seis serviços ficam numa grade. As metas com número entram no `CONSTRAINTS.md`.
- **Casos de erro:** em aparelho lento ou sem suporte a um efeito, o efeito sai, e o conteúdo fica.
- **Critérios de sucesso:**
  - [ ] Nenhuma violação crítica ou séria na checagem automática, e o caminho completo feito só com teclado.
  - [ ] Com movimento reduzido, todo o conteúdo aparece, e nada se move sozinho.
  - [ ] Sem rolagem horizontal de 320 a 1440 px e com zoom de 200%.
- **Dependências:** confere-se em cada requisito.
- **Telas:** as de celular, aprovadas com o MVP.
- **Peso:** valor alto, porque a maioria deve chegar pelo celular (hipótese); esforço M; risco médio.
- **Premissas:** o público usa celulares comuns, não só os mais novos.
- **Fora do escopo:** aplicativo e uso sem internet.

## R-14 · Ser encontrado e compartilhado

- **Necessidade:** "me mandaram o link; quero saber o que é antes de abrir".
- **História:** como gestor(a), quero um título e uma imagem claros no Google e no WhatsApp, para confiar no link.
- **Regras de negócio:** título, descrição e imagem de compartilhamento próprios. O texto cita Anápolis e Goiânia sem inventar endereço.
- **Casos de erro:** sem a imagem, o link ainda mostra título e descrição.
- **Critérios de sucesso:**
  - [ ] O link enviado no WhatsApp mostra título, descrição e imagem.
- **Dependências:** o domínio.
- **Telas:** Imagem de compartilhamento (a desenhar).
- **Peso:** valor médio; esforço P; risco baixo.
- **Premissas:** muita indicação chega por link no WhatsApp.
- **Fora do escopo:** anúncios, blog e garantia de posição no Google.

## R-15 · Para a sua clínica

- **Necessidade:** "isso serve para o meu tipo de clínica?" Hipótese; confirmar com uma clínica de cada tipo.
- **História:** como gestor(a), quero ver o meu tipo de clínica citado, para saber que entendem o meu caminho de atendimento.
- **Regras de negócio:** dois cartões do mesmo tamanho, Odontologia e Estética, cada um com uma frase e três etapas do atendimento.
- **Casos de erro:** nenhum próprio; é texto.
- **Critérios de sucesso:**
  - [ ] Os dois aparecem com frase e três etapas, na mesma ordem no celular.
- **Dependências:** R-03.
- **Telas:** Para a sua clínica, aprovada.
- **Peso:** valor médio; esforço P; risco baixo.
- **Premissas:** as etapas são as reais; confirmado pela pessoa em 2026-12-22.
- **Fora do escopo:** página própria para cada tipo.

## R-16 · Como trabalhamos

- **Necessidade:** "como é contratar vocês?" Hipótese.
- **História:** como gestor(a), quero saber os passos, para chamar sem medo de compromisso.
- **Regras de negócio:** três passos: Conversa, Desenho e Construção. Sem prazo e sem preço.
- **Casos de erro:** nenhum próprio; é texto.
- **Critérios de sucesso:**
  - [ ] Os três passos aparecem numerados e na ordem, inclusive para o leitor de tela.
  - [x] A pessoa confirmou que a Floway trabalha assim (2026-12-22).
- **Dependências:** nenhuma.
- **Telas:** Como trabalhamos, aprovada.
- **Peso:** valor médio; esforço P; risco baixo.
- **Premissas:** os passos partem do método deste projeto; a pessoa aprovou.
- **Fora do escopo:** contrato, prazo e valores.

## R-17 · Perguntas

- **Necessidade:** tirar as dúvidas que seguram o contato. Hipótese; trocar pelas dúvidas reais quando elas chegarem.
- **História:** como gestor(a), quero respostas curtas, para decidir se chamo.
- **Regras de negócio:** três perguntas: se os cases são de clientes, se o site guarda o que se escreve e se precisa marcar horário. A resposta sobre guardar confere com o R-06: "Não. O texto só vai para o WhatsApp quando você toca em "Abrir no WhatsApp". A Floway usa a sua mensagem para responder, e você pode pedir para apagar por lá mesmo." A resposta sobre marcar horário vem do MVP aprovado em 2026-12-22: "Não. Se quiser, diga o dia que prefere, e a gente combina o horário no WhatsApp."
- **Casos de erro:** sem JavaScript, as perguntas abrem igual.
- **Critérios de sucesso:**
  - [ ] Cada pergunta abre e fecha pelo toque e pelo teclado, e o leitor de tela diz se está aberta.
- **Dependências:** R-04 e R-06.
- **Telas:** Perguntas, aprovada.
- **Peso:** valor médio; esforço P; risco baixo.
- **Premissas:** três bastam para começar.
- **Fora do escopo:** busca e central de ajuda.

## O que falta a pessoa informar

| O quê | Para quê | Até quando |
|---|---|---|
| Número do WhatsApp, Instagram, e-mail e CNPJ, o que quiser mostrar | R-08, R-12 | antes de publicar |
| Quem escreve os textos: a Lead propõe nas telas e a pessoa ajusta | todos | antes de publicar |
