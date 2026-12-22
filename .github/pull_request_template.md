**Sua aprovação:** <!-- "precisa" ou "não precisa", com o motivo. Precisa: segurança, pagamentos, dados, contrato da API, publicação em produção, o que não se desfaz com git revert, as regras. Ponha a etiqueta igual: precisa-da-sua-aprovacao ou lead-integra. -->

## O que mudou
<!-- Em uma ou duas frases, o que esta branch entrega. -->

## Por quê
<!-- O pedido ou o problema que originou a mudança. "Closes #N" quando houver issue. -->

Requisitos atendidos: <!-- R-xx de `processo/requisitos.md`, quando aplicável. -->

Impacto e motivo: <!-- Básico, Padrão ou Profundo, com a razão. -->

Papel: <!-- lead, product, architect, designer ou builder: o harness de quem fez o trabalho. -->

Cenários: <!-- Builder e Lead: os nomes do mapa de cenários de processo/agentes/builder.md, separados por vírgula. -->

## Aceite e evidências
<!-- Básico: anote o aceite curto e a verificação focada. Quando houver mudança visual, inclua o antes e depois e cite a tela registrada em `processo/telas/`. -->
<!-- Padrão: indique testes, regressões exploradas e revisão independente. -->
<!-- Profundo: registre também os riscos, a contenção ou recuperação e os sinais a acompanhar se publicar. Use canal privado para evidência sensível. -->

- [ ] CI obrigatório verde.

## Skills usadas
<!-- Cole a saída de `node processo/scripts/skills-carregadas.mjs --pr N`: o registro do hook, não a lista de memória. -->

## Validação da Lead

Commit verificado: <!-- SHA do PR com evidência e revisão correspondentes. -->

Gatilhos de aprovação: <!-- Nenhum pendente ou indique o gatilho, a ação e o registro da autorização. Se o merge publicar, confira a autorização de publicação. -->

- [ ] Escopo, arquivos permitidos e efeito do merge conferidos.
- [ ] Verificações da trilha e CI esperado verdes no commit verificado.
- [ ] Revisão aplicável registrada, com achados bloqueantes resolvidos.

Decisão de integração: <!-- Integração direta, aguarda aprovação ou bloqueada. Registre o motivo e a evidência. -->
