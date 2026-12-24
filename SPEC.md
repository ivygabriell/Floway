# Spec: Site da Floway, V1

**Situação:** proposta. Vale quando a pessoa aprovar.

O que cada parte faz e diz está nos requisitos (`processo/requisitos.md`, R-01 a R-17) e nas telas (`processo/telas/`). Esta spec diz como construir e como provar que ficou pronto. Onde as três divergirem no comportamento, vale o requisito; no desenho, vale a tela. O MVP aprovado vem depois das três.

## Objetivo

Uma página que mostra a donos e gestores de clínicas de estética e odontologia o que a Floway faz, e os leva a chamar no WhatsApp com a mensagem já escrita.

Dá certo quando a clínica chega ao fim da conversa do site e abre o WhatsApp. Não há medição nesta versão: o sinal são as mensagens que chegam começando com "Oi, vim pelo site da Floway."

## Premissas

1. É uma página só, estática, em português, sem servidor, banco, login, cookies nem medição.
2. O MVP aprovado é a referência para o que os requisitos e as telas não dizem, como o ritmo de um movimento. Ele fica fora do repositório, em `mvp/index.html`, na pasta `Floway` do FigCraft (versão de 2026-12-22, SHA-256 `c98d8289…`, dos cinco arquivos juntos). O código é reescrito com testes, e não copiado.
3. Atende às versões atuais de Chrome, Edge, Safari e Firefox, no computador e no celular. Sem WebGL2 ou sem `backdrop-filter`, o efeito sai e o conteúdo fica.
4. O número do WhatsApp fica público no site, mas não no repositório: entra na hora de gerar a versão publicada.
5. A conversa é só interface. A lógica fica separada da tela, o que reduz o trabalho de trocá-la por um chatbot. O contrato do chatbot fica para a spec dele.

## Tecnologia

| Peça | Escolha | Versão conferida em 2026-12-22 |
|---|---|---|
| Página | HTML, CSS e TypeScript, sem framework ([ADR 001](processo/decisoes/001-site-estatico-com-vite-e-typescript.md)) | TypeScript 7.1 |
| Construção | Vite | 8.4 |
| Rede de luz | WebGL2 direto, sem biblioteca 3D | do navegador |
| Teste de lógica | Vitest, com cobertura v8 | 5.1 |
| Teste no navegador | Playwright com axe | 1.66 e 4.14 |
| Estilo e formato do código | Biome | 2.6 |
| Desempenho e peso | Lighthouse CI e size-limit | 0.18 e 14.3 |
| Hospedagem | Vercel, só arquivos estáticos ([ADR 002](processo/decisoes/002-hospedagem-na-vercel.md)) | plano Pro, a decidir |
| Publicação | Vercel CLI, em pasta e `package-lock.json` próprios | 69.7 |
| Node | 24, o mesmo do CI | 24 |

O site publicado não leva nenhuma dependência: todas acima são de desenvolvimento. Versões fixas no `package-lock.json`.

## Comandos

| Para quê | Comando |
|---|---|
| Servidor local | `npm run dev` |
| Testes de lógica, com cobertura | `npm test` |
| Tipos, estilo e piso de qualidade | `npm run check` |
| Construir e testar no navegador | `npm run test:build` |
| Medir a fluidez, no computador de quem constrói | `npm run fluidez` |
| Publicar a demonstração, com dados fictícios | `npm run publicar -- --demonstracao` |
| Publicar o site final, com os dados reais | `npm run publicar -- --site-final` |

O que cada um cobra está no [`CONSTRAINTS.md`](CONSTRAINTS.md).

## Estrutura

```
index.html              todo o texto da página, legível sem JavaScript
public/                 fontes já reduzidas ao português, logo, ícone e imagem de compartilhamento
vercel.json             cabeçalhos de segurança e publicação automática desligada
src/principal.ts        liga as partes
src/config.ts           lê e confere as variáveis de construção
src/estilo/             tokens.css, base.css, secoes.css, conversa.css
src/movimento/          contas.ts, rolagem.ts, anel.ts, rede.ts, bot.ts
src/conversa/           roteiro.ts, estado.ts, datas.ts, mensagem.ts, vista.ts
src/**/*.test.ts        teste de lógica ao lado do arquivo
e2e/                    testes no navegador
scripts/                piso de qualidade e versão para publicar
ferramentas/vercel/     a Vercel CLI, separada do resto do projeto
```

**Variáveis de construção**, que entram no HTML e no código publicados. Nenhuma é segredo.

| Variável | O que é | Em teste |
|---|---|---|
| `VITE_WHATSAPP` | número da Floway, em formato internacional, só dígitos | `5500000000000`, que não existe |
| `VITE_SITE` | endereço do site, para o título e a imagem de compartilhamento | `https://exemplo.invalid` |
| `SITE_DEMONSTRACAO` | endereço que a Vercel deu à demonstração, `https://<nome>.vercel.app`. Opcional, e só a demonstração a usa: vira o `VITE_SITE` dela | sem ela, `https://exemplo.invalid` |

O `VITE_EMAIL` é opcional: sem ele, o rodapé não mostra e-mail.

O `npm run publicar` é o único caminho para publicar. O modo é sempre escrito, com `-- --demonstracao` ou `-- --site-final`: sem ele, com outro ou com os dois, o comando recusa. Ele recusa também mudança sem commit, commit que não está na `origin/main` e o próprio comando diferente do que está no commit. Constrói do zero e só então envia. Um modo não aceita os dados do outro:

- **Site final:** recusa variável obrigatória vazia ou com o valor de teste, e endereço `.vercel.app` ou de exemplo (`example.com`, `.net` e `.org`). Recusa também uma página com `noindex` ou um `robots.txt` que feche o site inteiro.
- **Demonstração:** usa sempre o número de teste, com o endereço que a Vercel der, e acrescenta `noindex`, para o Google não guardar uma página provisória. O teste do script confere também que o site final sai sem ele. Recusa a página que tiver e-mail, CNPJ, outro telefone ou um valor real do computador de quem publica.

Cada modo tem o seu projeto na Vercel, ligado uma vez em `.vercel/demonstracao` e `.vercel/site-final`, que o Git ignora. O comando recusa se faltar o do modo pedido ou se os dois forem o mesmo. Isso evita que uma demonstração tome o lugar do site final, mas o comando só compara as ligações desta pasta. Numa cópia nova do projeto, sem a ligação do site final, ele não percebe se a demonstração for ligada ao projeto errado: quem liga precisa conferir o nome do projeto.

- **O texto mora no HTML.** O JavaScript anima e conduz a conversa, mas não escreve o conteúdo da página.
- **`src/conversa/`:** `roteiro`, `estado`, `datas` e `mensagem` não conhecem a página. Só `vista.ts` toca na tela.
- **`src/movimento/contas.ts`** tem só as contas da rolagem, sem tocar na página.
- **`src/movimento/rolagem.ts`** é o único que ouve a rolagem e agenda quadros. As outras partes recebem dele a posição.
- **`tokens.css`** repete os valores de `processo/telas/tokens.json`, e um teste confere que são iguais.

### A demonstração

Por decisão da pessoa, em 2026-12-22, a primeira versão no ar é para o time dela aprovar, com dados fictícios. Depois ela troca o que quiser, e o site final sai com os dados reais.

- Fictício é o contato e o conteúdo dos cases, que já levam a etiqueta "Conceito". Continua proibido inventar cliente, depoimento, número de resultado ou prêmio.
- O número de teste não existe, para nenhuma mensagem chegar a um desconhecido. O WhatsApp avisa que ele é inválido, e isso é o esperado.
- Quem testa a conversa usa nome e clínica inventados: ao tocar em "Abrir no WhatsApp", o texto chega à Meta mesmo com um número que não existe. A Lead avisa isso junto com o endereço.
- CNPJ, e-mail e Instagram não aparecem na demonstração: um dado falso ali poderia ser de outra pessoa.

## Estilo do código

Nomes em português, como no resto do projeto, e em inglês só o que é da plataforma. Funções pequenas, sem efeito escondido. Comentário só para o porquê.

```ts
// src/conversa/estado.ts
export const LIMITE = 300;

export type PassoDeTexto = 'dor' | 'tipo' | 'clinica' | 'nome';
export type Periodo = 'manha' | 'tarde' | 'tanto-faz';
/** Os dois nulos: a pessoa seguiu sem escolher. */
export type Preferencia = { dia: Date | null; periodo: Periodo | null };
export type Respostas = Partial<Record<PassoDeTexto, string>> & { preferencia?: Preferencia };
export type Resultado =
  | { ok: true; respostas: Respostas }
  | { ok: false; erro: 'vazia' | 'longa'; tamanho: number };

/** Guarda a resposta de um passo sem mexer nas outras. */
export function responder(atual: Respostas, passo: PassoDeTexto, texto: string): Resultado {
  const valor = texto.trim();
  if (valor === '') return { ok: false, erro: 'vazia', tamanho: 0 };
  if (valor.length > LIMITE) return { ok: false, erro: 'longa', tamanho: valor.length };
  return { ok: true, respostas: { ...atual, [passo]: valor } };
}
```

## Regras de construção

**Movimento, para não travar** (R-10)
- A cada quadro, só `transform` e `opacity`, escritos direto no elemento que se move. Nunca uma variável CSS herdada na página: foi o que travou o MVP.
- Primeiro lê todas as medidas, depois escreve. Nada mede a página no meio da escrita.
- O que está fora da tela não anima nem é desenhado. A rede fica mais leve sozinha quando os quadros atrasam.
- O estado de espera da animação só existe depois que o JavaScript liga. Se ele falhar, tudo aparece pronto.
- Com movimento reduzido, nada se move sozinho e os seis serviços ficam em grade.
- Um movimento principal por seção. Efeito que não está na tela aprovada não entra.

**Conversa** (R-06, R-07, R-08)
- As respostas ficam na memória da página. Nada vai para rede, cookie, armazenamento ou endereço do site antes de a pessoa tocar em "Abrir no WhatsApp".
- O texto digitado entra na tela só como texto, nunca como HTML.
- O WhatsApp abre por `https://wa.me/<número>?text=<mensagem codificada>`, com o número em formato internacional e só dígitos ([regra oficial](https://faq.whatsapp.com/5913398998672934)), e só com o toque da pessoa.
- O link direto para o WhatsApp é o conteúdo inicial da conversa no HTML, e o JavaScript o troca pela conversa. Assim ele aparece com o JavaScript bloqueado e também quando o código falha.
- As datas usam o fuso de quem visita.

**Segurança**
- Os cabeçalhos ficam no `vercel.json`. A política de conteúdo começa fechada e libera só o próprio site, sem estilo nem script embutido no HTML, e com `connect-src 'none'`: o navegador recusa as conexões que o código abrir em segundo plano. Abrir outra página não é barrado por ela, e por isso o teste de privacidade também vigia a navegação.
- Os testes no navegador e o Lighthouse rodam sobre o `vite preview`, com os cabeçalhos carregados do `vercel.json` pela configuração do Vite. Depois de publicar, confere-se que a Vercel aplica os mesmos.
- O mapa completo está em [`processo/seguranca.md`](processo/seguranca.md).

## Testes

| Nível | O que prova | Onde |
|---|---|---|
| Lógica (Vitest) | Roteiro, limites, mudar resposta, dias que podem ser escolhidos, mensagem do WhatsApp, contas da rolagem | `src/**/*.test.ts` |
| Scripts (Vitest) | `publicar` recusa o que deve recusar, sem chegar a publicar; o piso acha cada violação | `scripts/*.test.ts` |
| Navegador (Playwright) | Cada critério dos requisitos, em 390 × 844 e 1440 × 900, no Chromium; o caminho principal também em WebKit e Firefox; sem quebra nem rolagem lateral em 320, 768 e 1024 px e com zoom de 200% | `e2e/` |
| Acessibilidade (axe) | A página parada em cada seção e cada estado da conversa | `e2e/` |
| Contraste | O axe não decide o contraste sobre a rede, o degradê e o vidro. Ali o teste captura o fundo real de cada texto e faz a conta por pixel | `e2e/` |
| Fluidez | As metas do R-10, com placa de vídeo real | `npm run fluidez` |
| À mão | Comparação com as capturas; as situações da rotina entendidas só pelo texto (R-02); celular de verdade; leitor de tela; a mensagem mais longa abrindo no WhatsApp | no PR da parte, e antes de publicar |
| Depois de publicar | Os cabeçalhos de verdade e a prévia do link no WhatsApp (R-14), que só existem com o site no ar | logo após publicar |

O teste vem antes do código. Cada teste de requisito leva o R-xx no nome. A data de hoje é passada para a função. No navegador, o relógio e o fuso são fixados pelo teste (`America/Sao_Paulo`), com um caso às 23 h, para o dia não virar no fuso do CI.

## Primeiro PR da construção

O CI de hoje só chama `npm test`, `npm run check` e `npm run test:build`. Antes de qualquer seção da página, o primeiro PR deixa os portões de pé:

- `package.json`, `package-lock.json`, `.gitignore` com `.env*` e `.vercel/`, e `.npmrc` com `ignore-scripts=true`;
- no CI: histórico completo do Git, navegadores do Playwright, `npm audit` e `gitleaks`;
- o Biome limitado a `src/`, `e2e/`, `scripts/` e `index.html`, para não mexer nas pastas do processo;
- os comandos no `processo/DESENVOLVIMENTO.md` e os caminhos sensíveis em `processo/aprovacoes.json`, com o `vercel.json` entre as regras, porque ele guarda os cabeçalhos de segurança. São regras do projeto, e por isso esse PR pede o aprovo da pessoa.

## Limites

- **Sempre:** teste primeiro; `npm test`, `npm run check` e `npm run test:build` verdes antes do PR; texto e desenho iguais aos aprovados; seguir o `CONSTRAINTS.md`.
- **Pedir antes, à Lead:** dependência nova; mudança de texto, tela ou requisito; qualquer chamada para fora do site; mudança nos cabeçalhos ou no CI. O que for da lista do aprovo a Lead leva à pessoa.
- **Nunca:** inventar cliente, número ou depoimento; mostrar case sem a etiqueta "Conceito"; dizer que a mensagem foi enviada ou que há IA respondendo; guardar o que a pessoa escreveu; pôr telefone, e-mail ou chave no repositório; mudar a geometria do logo; afrouxar uma meta para passar.

## Pronto quando

- [ ] Os critérios de R-01 a R-04 e de R-06 a R-17 têm teste verde, ou registro da conferência à mão. A prévia do link (R-14) fica para depois de publicar.
- [ ] As metas do `CONSTRAINTS.md` passam no CI, e a fluidez foi medida no commit que será publicado.
- [ ] A página confere com as capturas de `processo/telas/`, no celular e no computador.
- [ ] Um celular de verdade e um leitor de tela percorreram a página inteira e a conversa.
- [ ] A versão para publicar tem o número real, e a mensagem mais longa abre inteira no WhatsApp.

Publicar é outro passo e tem a aprovação própria da pessoa, na demonstração e no site final.

## Textos que mudam com esta spec

A revisão de segurança mostrou que a frase de privacidade aprovada não é exata: ao tocar em "Abrir no WhatsApp", o texto já chega ao WhatsApp, mesmo que a pessoa não envie. Aprovar esta spec aprova também estes textos. Os requisitos, o FigCraft e as capturas mudam antes de o rodapé e as perguntas serem construídos.

| Onde | Hoje | Passa a ser |
|---|---|---|
| Rodapé (R-12) | O que você escreve aqui não fica guardado no site. Vai só na mensagem que você envia. | O que você escreve não fica guardado neste site. Só vai para o WhatsApp quando você toca em "Abrir no WhatsApp". |
| Perguntas, "O site guarda o que eu escrevo?" (R-17) | Não. O que você escreve vai só na mensagem que você envia pelo WhatsApp. | Não. O texto só vai para o WhatsApp quando você toca em "Abrir no WhatsApp". A Floway usa a sua mensagem para responder, e você pode pedir para apagar por lá mesmo. |

## Fora desta versão

| O quê | Por quê |
|---|---|
| Página própria de cada case (R-05) | Decisão de 2026-12-22: os cases ainda serão criados |
| Chatbot com IA | A conversa é só interface agora; terá spec própria |
| Agenda integrada, servidor, banco e login | Fora desde o entendimento inicial |
| Preços, blog, anúncios e medição de visitas | Fora desde o entendimento inicial |

## Em aberto

| O quê | Quem | Até quando |
|---|---|---|
| Número do WhatsApp | a pessoa | antes de publicar |
| Nome da empresa ou CNPJ no rodapé. Obrigatório no site final: quem escreve precisa saber quem recebe os dados dela, e a lei de proteção de dados pede isso | a pessoa | antes de publicar o site final |
| Instagram e e-mail, se quiser mostrar | a pessoa | antes de publicar |
| Plano da Vercel: os termos do grátis não cobrem site de empresa ([ADR 002](processo/decisoes/002-hospedagem-na-vercel.md)) | a pessoa | antes da demonstração |
| Conta na Vercel | a pessoa | antes da demonstração |
| Domínio | a pessoa | antes de publicar o site final |
| Nomes fictícios dos três cases, pesquisados para não coincidir com clínica de Goiás | a Lead escolhe para a demonstração, e a pessoa troca se quiser | antes de construir os cases |
| Imagem de compartilhamento (R-14), que ainda não tem desenho | a Lead desenha para a demonstração, e a pessoa ajusta se quiser | antes de construir o R-14 |
| Tamanho máximo de mensagem que o WhatsApp abre: a página oficial não informa | teste em celular real | antes de publicar |
