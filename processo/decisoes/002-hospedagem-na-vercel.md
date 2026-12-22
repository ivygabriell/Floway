# ADR 002: Hospedagem na Vercel, só com arquivos estáticos

## Status

Escolhida pela pessoa em 2026-12-22. Passa a aceito com a aprovação da spec. O plano pago, a conta e cada publicação pedem uma aprovação própria.

## Data

2026-12-22

## Contexto

O site são arquivos prontos. A hospedagem precisa permitir o site de uma empresa e aceitar cabeçalhos de segurança próprios (`processo/seguranca.md`). A Lead propôs a Cloudflare, e a pessoa preferiu a Vercel. A primeira publicação é uma demonstração, com dados fictícios, para o time dela aprovar.

## Decisão

Vercel, sem função de servidor, publicada pela linha de comando.

- Os cabeçalhos ficam no `vercel.json` ([documentação](https://vercel.com/docs/project-configuration/vercel-json#headers)).
- A publicação automática pelo Git fica desligada, com `git.deploymentEnabled: false` ([documentação](https://vercel.com/docs/project-configuration/git-configuration)). Integrar um PR não publica nada, e o `merge_publica` continua `false`.
- O site é construído no computador, conferido e só então enviado pronto (`vercel build` e `vercel deploy --prebuilt`, [documentação](https://vercel.com/docs/cli/deploy)). O que sobe é o que foi testado.
- Toda publicação usa `--prod`. Sem ele, só a primeira iria para o endereço principal.
- O repositório não é ligado à Vercel. Assim, nem um erro no `vercel.json` publica sozinho.
- A ferramenta da Vercel fica em `ferramentas/vercel/`, com versão e `package-lock.json` próprios. Ela traz falhas conhecidas nas dependências dela, e separada não afrouxa a checagem do site. A exceção está no `CONSTRAINTS.md`, com prazo.

**Plano:** os [termos](https://vercel.com/legal/terms) reservam o plano grátis (Hobby) a uso pessoal ou não comercial. O site de uma empresa fica fora disso, e o plano que cabe é o Pro, a [US$ 20 por mês](https://vercel.com/pricing) na consulta de 2026-12-22. É custo, e por isso a pessoa decide antes da primeira publicação.

**Quem abre:** o endereço principal do projeto é público. Os de prévia pedem uma conta da Vercel com acesso ([documentação](https://vercel.com/docs/deployments/environments)). A demonstração usa o endereço principal, para o time abrir sem conta, e sai com `noindex`.

## Alternativas consideradas

### Cloudflare Workers
- A favor: arquivos estáticos grátis e sem limite de pedidos ([cobrança](https://developers.cloudflare.com/workers/static-assets/billing-and-limitations/)), com cabeçalhos próprios.
- Contra: não é a ferramenta que a pessoa escolheu.
- Fica como segunda opção, se o custo do Pro pesar.

### GitHub Pages
- A favor: o código já está no GitHub.
- Contra: a [página de limites](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits) exclui negócio on-line e não menciona cabeçalhos próprios.
- Recusada.

## Consequências

- Custo mensal do Pro, além do domínio.
- O `vite preview` não lê o `vercel.json`. A configuração do Vite carrega os cabeçalhos de lá para os testes, e a conferência depois de publicar confirma que a Vercel os aplica.
- Mudar de hospedagem é barato: os arquivos são os mesmos, e só os cabeçalhos mudam de formato.
