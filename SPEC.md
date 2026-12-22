# Spec: Site da Floway, V1

**Situação:** proposta. Vale quando a pessoa aprovar.

O que cada parte faz e diz está nos requisitos (`processo/requisitos.md`, R-01 a R-17) e nas telas (`processo/telas/`). Esta spec diz como construir e como provar que ficou pronto. Onde as três divergirem no comportamento, vale o requisito; no desenho, vale a tela.

## Objetivo

Uma página que mostra a donos e gestores de clínicas de estética e odontologia o que a Floway faz, e os leva a chamar no WhatsApp com a mensagem já escrita.

Dá certo quando a clínica chega ao fim da conversa do site e abre o WhatsApp. Não há medição nesta versão: o sinal são as mensagens que chegam começando com "Oi, vim pelo site da Floway."

## Premissas

1. É uma página só, estática, em português, sem servidor, banco, login, cookies nem medição.
2. O MVP aprovado é a referência de comportamento. O código é reescrito com testes, e não copiado.
3. Atende às versões atuais de Chrome, Edge, Safari e Firefox, no computador e no celular. Sem WebGL2 ou sem `backdrop-filter`, o efeito sai e o conteúdo fica.
4. O número do WhatsApp fica público no site, mas não no repositório: entra na hora de gerar a versão publicada.
5. A conversa é só interface. A lógica fica separada da tela para um chatbot poder entrar depois.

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
| Hospedagem | Cloudflare Workers, só arquivos estáticos ([ADR 002](processo/decisoes/002-hospedagem-na-cloudflare.md)) | plano grátis |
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
| Gerar a versão para publicar, com o número real | `npm run build:publicar` |

O CI já chama os três do meio. O que cada um cobra está no [`CONSTRAINTS.md`](CONSTRAINTS.md).

## Estrutura

```
index.html              todo o texto da página, legível sem JavaScript
public/_headers         cabeçalhos de segurança
public/                 fontes, logo, ícone e imagem de compartilhamento
src/principal.ts        liga as partes
src/config.ts           número do WhatsApp
src/estilo/             tokens.css, base.css, secoes.css, conversa.css
src/movimento/          rolagem.ts, anel.ts, rede.ts, bot.ts
src/conversa/           roteiro.ts, estado.ts, datas.ts, mensagem.ts, vista.ts
src/**/*.test.ts        teste de lógica ao lado do arquivo
e2e/                    testes no navegador
scripts/                piso de qualidade
```

- **O texto mora no HTML.** O JavaScript anima e conduz a conversa, mas não escreve o conteúdo da página.
- **`src/conversa/`:** `roteiro`, `estado`, `datas` e `mensagem` não conhecem a página. Só `vista.ts` toca na tela.
- **`src/movimento/rolagem.ts`** é o único que ouve a rolagem e agenda quadros. As outras partes recebem dele a posição.
- **`tokens.css`** repete os valores de `processo/telas/tokens.json`, e um teste confere que são iguais.

## Estilo do código

Nomes em português, como no resto do projeto, e em inglês só o que é da plataforma. Funções pequenas, sem efeito escondido. Comentário só para o porquê.

```ts
// src/conversa/estado.ts
export const LIMITE = 300;

export type Passo = 'dor' | 'tipo' | 'clinica' | 'nome' | 'dia';
export type Respostas = Partial<Record<Passo, string>>;
export type Resultado =
  | { ok: true; respostas: Respostas }
  | { ok: false; erro: 'vazia' | 'longa'; tamanho: number };

/** Guarda a resposta de um passo sem mexer nas outras. */
export function responder(atual: Respostas, passo: Passo, texto: string): Resultado {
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
- As respostas ficam na memória da página. Nada vai para rede, cookie, armazenamento, endereço ou histórico.
- O texto digitado entra na tela só como texto, nunca como HTML.
- O WhatsApp abre por `https://wa.me/<número>?text=<mensagem codificada>`, com o número em formato internacional e só dígitos ([regra oficial](https://faq.whatsapp.com/5913398998672934)), e só com o toque da pessoa.
- Sem JavaScript, no lugar da conversa aparece um link direto para o WhatsApp.
- As datas usam o fuso de quem visita.

**Segurança**
- Os cabeçalhos ficam em `public/_headers`. A política de conteúdo começa fechada e libera só o próprio site, sem estilo nem script embutido no HTML, e com `connect-src 'none'`: o navegador bloqueia qualquer envio de dados feito pelo código.
- Os testes no navegador rodam com esses mesmos cabeçalhos.
- O mapa completo está em [`processo/seguranca.md`](processo/seguranca.md).

## Testes

| Nível | O que prova | Onde |
|---|---|---|
| Lógica (Vitest) | Roteiro, limites, mudar resposta, dias que podem ser escolhidos, mensagem do WhatsApp, contas da rolagem | `src/**/*.test.ts` |
| Navegador (Playwright) | Cada critério dos requisitos, em 390 × 844 e 1440 × 900, no Chromium; o caminho principal também em WebKit e Firefox | `e2e/` |
| Acessibilidade (axe) | A página parada em cada seção e cada estado da conversa | `e2e/` |
| Fluidez | As metas do R-10, com placa de vídeo real | `npm run fluidez` |
| À mão | Celular de verdade, leitor de tela e a mensagem mais longa abrindo no WhatsApp | antes de publicar |

O teste vem antes do código. Cada teste de requisito leva o R-xx no nome. A data de hoje é passada para a função, para o teste não depender do dia em que roda.

## Limites

- **Sempre:** teste primeiro; `npm test`, `npm run check` e `npm run test:build` verdes antes do PR; texto e desenho iguais aos aprovados; seguir o `CONSTRAINTS.md`.
- **Pedir antes, à Lead:** dependência nova; mudança de texto, tela ou requisito; qualquer chamada para fora do site; mudança nos cabeçalhos ou no CI. O que for da lista do aprovo a Lead leva à pessoa.
- **Nunca:** inventar cliente, número ou depoimento; mostrar case sem a etiqueta "Conceito"; dizer que a mensagem foi enviada ou que há IA respondendo; guardar o que a pessoa escreveu; pôr telefone, e-mail ou chave no repositório; mudar a geometria do logo; afrouxar uma meta para passar.

## Pronto quando

- [ ] Os critérios de R-01 a R-04 e de R-06 a R-17 têm teste verde, ou registro da conferência à mão.
- [ ] As metas do `CONSTRAINTS.md` passam no CI, e a fluidez foi medida no commit que será publicado.
- [ ] A página confere com as capturas de `processo/telas/`, no celular e no computador.
- [ ] Um celular de verdade e um leitor de tela percorreram a página inteira e a conversa.
- [ ] A versão para publicar tem o número real, e a mensagem mais longa abre inteira no WhatsApp.

Publicar é outro passo e tem a aprovação própria da pessoa.

## Fora desta versão

| O quê | Por quê |
|---|---|
| Página própria de cada case (R-05) | Decisão de 2026-12-22: os cases ainda serão criados |
| Chatbot com IA | A conversa é só interface agora; a lógica separada deixa a porta aberta |
| Agenda integrada, servidor, banco e login | Fora desde o entendimento inicial |
| Preços, blog, anúncios e medição de visitas | Fora desde o entendimento inicial |

## Em aberto

| O quê | Quem | Até quando |
|---|---|---|
| Número do WhatsApp; Instagram, e-mail e CNPJ, se quiser mostrar | a pessoa | antes de publicar |
| Domínio e conta na hospedagem | a pessoa | antes de publicar |
| Nomes fictícios dos três cases, pesquisados para não coincidir com clínica de Goiás | a Lead propõe | antes de construir os cases |
| Imagem de compartilhamento (R-14), que ainda não tem desenho | a Lead propõe, a pessoa aprova | antes de construir o R-14 |
| Tamanho máximo de mensagem que o WhatsApp abre: a página oficial não informa | teste em celular real | antes de publicar |
