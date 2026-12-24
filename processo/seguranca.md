# Mapa de riscos de segurança

Site da Floway, V1. Escrito pela Lead em 2026-12-22, antes do código. Muda quando mudar o que o site expõe.

## O que existe para proteger

| O quê | Tipo | Onde fica | Por quanto tempo |
|---|---|---|---|
| Nome da pessoa, nome da clínica e o que ela escreve | dado pessoal | memória da página aberta | até fechar ou recarregar |
| A mensagem pronta | dado pessoal | endereço do WhatsApp, só depois do toque da pessoa | no WhatsApp, pelas regras de lá e pelo que a Floway decidir guardar. O endereço também pode ficar no histórico do navegador de quem tocou |
| O número do WhatsApp da Floway | público no site, fora do repositório | versão publicada | enquanto o site estiver no ar |
| A confiança no site: texto, links e número | integridade | repositório e hospedagem | sempre |
| Contas do GitHub, da hospedagem e do domínio | acesso | com a pessoa | sempre |

Não há servidor, banco, login, cookie nem medição. A hospedagem recebe o endereço de rede de quem visita, como em qualquer site, mas nunca o que a pessoa escreve.

## Fronteiras e controles

| Fronteira | O que pode dar errado | Controle | Como se prova |
|---|---|---|---|
| Texto digitado → página | Virar HTML ou script | Entra só como texto; a política de conteúdo proíbe script embutido e exige tipos confiáveis | Teste com HTML e script digitados em cada campo |
| Texto digitado → endereço do WhatsApp | Mudar o destino ou cortar a mensagem | Destino fixo; mensagem com `encodeURIComponent`; limite de 300 caracteres por resposta | Teste com `&`, `#`, `?`, acento, emoji e quebra de linha |
| Página → rede | O que foi escrito sair do site sem a pessoa saber | `connect-src 'none'` e `form-action 'none'`; nada em cookie, armazenamento ou endereço do site | Teste da conversa inteira contando requisições, navegações e gravações |
| Página → WhatsApp | A página aberta controlar a nossa, ou receber de onde a pessoa veio | `rel="noopener noreferrer"` | Teste do link |
| Outro site → nossa página | Abrir o site dentro de uma moldura para enganar | `frame-ancestors 'none'`, no cabeçalho: não funciona em `<meta>` | Teste do cabeçalho, no `vite preview` e, depois de publicar, na Vercel |
| Pacotes de desenvolvimento → versão publicada | Pacote malicioso mudar o site | Nenhuma dependência no site publicado; versões fixas; `.npmrc` com `ignore-scripts=true`; auditoria no CI | `npm ci` com esse arquivo e `npm audit` no CI |
| Repositório público | Telefone, e-mail ou chave publicados | Número só na hora de publicar; `.env*` fora do Git; busca no CI | `gitleaks git` em todo o histórico, para segredo; `scripts/piso.mjs`, para telefone e e-mail |
| Computador de quem publica → hospedagem | Publicar algo que ninguém revisou, ou rodar uma ferramenta desconhecida com a conta da pessoa | Vercel CLI com versão fixa, em pasta separada (exceção E1 do `CONSTRAINTS.md`); repositório não ligado à Vercel; `npm run publicar` confere, constrói e publica num passo só, e só aceita commit da `origin/main`, sem mudança solta; o modo é sempre escrito, e cada um tem o seu projeto na Vercel | Teste do script |
| Contas | Alguém trocar o site ou o número | Verificação em duas etapas nas três contas | A pessoa confirma antes de publicar |

## Cabeçalhos

No `vercel.json`, para todas as páginas:

- `Content-Security-Policy`: `default-src 'none'; script-src 'self'; style-src 'self'; font-src 'self'; img-src 'self' data:; connect-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'; require-trusted-types-for 'script'; trusted-types 'none'`
- `Strict-Transport-Security`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer` e `Permissions-Policy` com câmera, microfone e localização desligados.

Com `style-src 'self'`, o navegador bloqueia o atributo `style` no HTML e aceita o estilo mudado pelo JavaScript, propriedade por propriedade ([MDN](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Content-Security-Policy/style-src)). O MVP monta ícones e cartões com `innerHTML`, que esta política recusa: o código novo cria os elementos um a um. Pelo mesmo motivo, nada de `<style>` dentro de `<noscript>`.

## Casos de abuso que viram teste

1. Escrever `<img src=x onerror=...>` em cada campo: aparece como texto e nada executa.
2. Escrever `&text=outra` ou `#` no nome: a mensagem chega inteira e o destino não muda.
3. Colar 10 mil caracteres: o campo avisa o limite, não corta e não envia.
4. Publicar o site final sem o número, com o número de teste ou de um commit fora da `origin/main`: o comando falha antes de construir.
   Publicar a demonstração com e-mail, CNPJ ou telefone real, ou com o mesmo projeto ligado aos dois modos: o comando falha antes de enviar. Ele só compara as ligações desta pasta. Numa cópia nova, sem a do site final, não percebe a demonstração ligada ao projeto errado, e quem liga precisa conferir o nome.
5. Abrir o site dentro de outro: o navegador recusa.

## Riscos aceitos

- **A demonstração é pública para quem tiver o endereço.** Ela não tem dado real, e o comando recusa se achar um; sai com `noindex` e usa um número que não existe. Quem testa é avisado para usar nomes inventados.
- **O WhatsApp é da Meta, e recebe o texto no toque, não no envio.** Quem toca em "Abrir no WhatsApp" e desiste já mandou nome, clínica e respostas no endereço. A tela mostra o texto antes, e a frase de privacidade passa a dizer isso (`SPEC.md`, "Textos que mudam com esta spec").
- **A pessoa pode escrever dado de saúde de um paciente.** O site não pede, não guarda e não envia. As perguntas falam da rotina da clínica, nunca de pacientes.
- **O número publicado pode receber mensagem indesejada**, como qualquer contato público.

## Dados pessoais depois do site

As mensagens que chegam ficam com a Floway, que responde por elas segundo a lei de proteção de dados (LGPD). O site ajuda dizendo para que a mensagem serve, por onde pedir para apagar e quem é a empresa. Por quanto tempo guardar as conversas é decisão da Floway, fora do site. Isto não substitui a orientação de quem cuida do jurídico.

## Auditoria

A `security-audit` roda uma vez, antes da primeira publicação, como pede o `processo/DESENVOLVIMENTO.md`.
