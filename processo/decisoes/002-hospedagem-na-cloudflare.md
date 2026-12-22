# ADR 002: Hospedagem na Cloudflare, só com arquivos estáticos

## Status

Proposto. Passa a aceito com a aprovação da spec. Criar a conta, ligar o domínio e publicar pedem uma aprovação própria.

## Data

2026-12-22

## Contexto

O site são arquivos prontos. A hospedagem precisa permitir o site de uma empresa, aceitar cabeçalhos de segurança próprios (`processo/seguranca.md`) e, de preferência, não custar nada.

## Decisão

Cloudflare Workers com arquivos estáticos, sem código no servidor.

- Pedidos de arquivos estáticos são grátis e sem limite ([cobrança](https://developers.cloudflare.com/workers/static-assets/billing-and-limitations/)).
- Os cabeçalhos ficam num arquivo `_headers` ([documentação](https://developers.cloudflare.com/workers/static-assets/headers/)).
- Para sites novos, a própria Cloudflare indica o Workers em vez do Pages ([página do Pages](https://developers.cloudflare.com/pages/)).
- O plano grátis aceita 20 mil arquivos de até 25 MB ([limites](https://developers.cloudflare.com/workers/platform/limits/)), muito acima do necessário.

O Wrangler, a ferramenta da Cloudflare, fica instalado no projeto com versão fixa. Ele também serve o site nos testes, porque aplica o `_headers`, e o `vite preview` não. A publicação é um comando à parte (`npm run publicar`), que confere, constrói e só então chama o `wrangler deploy`. Integrar um PR não publica nada, e o `merge_publica` continua `false`.

## Alternativas consideradas

### GitHub Pages
- A favor: o código já está no GitHub.
- Contra: a [página de limites](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits) exclui negócio on-line e não menciona cabeçalhos próprios. Sem eles, a proteção contra moldura não funciona.
- Recusada.

### Vercel
- A favor: simples, e com cabeçalhos próprios.
- Contra: o plano grátis tem cota, e o projeto para quando ela acaba ([uso justo](https://vercel.com/docs/limits/fair-use-guidelines)).
- Fica como segunda opção.

### Netlify
- Não avaliada a fundo: a Cloudflare já atende a tudo.

## Consequências

- Custo zero de hospedagem. O domínio é pago à parte, onde a pessoa preferir registrar.
- A pessoa precisa criar uma conta na Cloudflare, com verificação em duas etapas, antes de publicar.
- Mudar de hospedagem é barato: os arquivos são os mesmos, e só o `_headers` muda de formato.
