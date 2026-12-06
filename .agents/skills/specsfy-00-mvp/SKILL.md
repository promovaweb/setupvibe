---
name: specsfy-00-mvp
description: Conduz a etapa de MVP do fluxo mockup-first em três modos. Modo conversa, para sistema que começa do zero, usa as skills do MVPfy para definir problema, público, produto, modelo e tecnologia, pergunta só o que direciona a aplicação e adota sozinha os padrões comuns, registrados em Padrões adotados. Modo codigo, para sistema que já existe, lê rotas, modelos, migrations, páginas e testes e preenche o MVP.md com o que o sistema já faz, marcando cada parte como existente. Modo dispensa, quando a pessoa não quer a etapa, grava mvp.mode skipped e segue para a especificação. Nos dois primeiros, numera as funcionalidades (MVP-001), monta o mapa de telas e o mapa de entidades, importa tudo como M01 com backlog e specs em rascunho e passa o projeto para a fase specification. Use logo depois do specsfy-setup em projeto novo, ou quando o projeto está na fase mvp. Não use para refinar um backlog já importado (specsfy-02-backlog), planejar marcos depois do MVP (specsfy-milestones) ou escrever código.
---

# Etapa de MVP

Esta skill abre o projeto no fluxo `mockup-first`. Ela termina com um
`MVP.md` completo, o MVP inteiro mapeado em telas, entidades e
funcionalidades numeradas, a milestone `M01` com backlog e specs em rascunho,
e o projeto na fase `specification`.

## Preparação obrigatória

Antes de executar esta skill, carregue obrigatoriamente a skill `specsfy-setup` na
raiz do projeto. Em handoff automático, carregue-o de novo antes desta etapa.
Reutilize a raiz confirmada na conversa e não prossiga se o setup apontar uma
pendência.

Confira a fase com `specsfy project show --project <raiz>` (tool
`project_show`). Sem `.specsfy/project.json`, o projeto está no fluxo
`classic` e esta skill não se aplica: ofereça `specsfy project init` e siga
só com o aceite da pessoa. Com a fase diferente de `mvp`, diga em que fase o
projeto está e pare.

## Modo de interação

Modo de interação: `perguntas`.
Antes de formular qualquer pergunta, leia e aplique o
`Contrato de perguntas numeradas` de `.specsfy/Spec.md`.

## Escolher o modo

Faça duas perguntas no início, uma por vez, e só quando a resposta não
estiver em `project.json`, em `.specsfy/USER-PROFILE.md` ou na conversa:

1. O sistema começa do zero ou já tem código?
2. Você quer fazer a conversa do MVP agora?

| Modo | Quando | Leia e siga |
| --- | --- | --- |
| `conversa` | sistema novo e a pessoa quer a etapa | [references/conversa.md](references/conversa.md) e [references/padroes-adotados.md](references/padroes-adotados.md) |
| `codigo` | sistema com código e a pessoa quer a etapa | [references/codigo-existente.md](references/codigo-existente.md) |
| `dispensa` | a pessoa não quer a etapa | a seção "Dispensa" abaixo |

Os modos `conversa` e `codigo` terminam com
[references/mapas.md](references/mapas.md), que descreve o mapa de telas, o
mapa de entidades, a numeração das funcionalidades e a importação.

## Fluxo

1. Abra o tempo da etapa: `specsfy time start --scope mvp --project <raiz>`
   (tool `time_start`).
2. Execute o modo escolhido até o `MVP.md` ficar completo. O formato do
   arquivo está em [examples/MVP.md](examples/MVP.md).
3. Mostre à pessoa a seção `Padrões adotados` e pergunte se ela quer trocar
   algum. Cada troca altera o `MVP.md` antes da importação.
4. Monte os mapas e numere as funcionalidades conforme
   [references/mapas.md](references/mapas.md). Cada funcionalidade leva um
   título curto em negrito depois do número
   (`MVP-003 **Cadastro de clientes**: a recepção cadastra...`); ele dá o
   nome da spec importada. Proponha o título quando a pessoa não der um.
5. Importe: `specsfy milestones import-mvp --project <raiz>` (tool
   `milestones_import_mvp`). Confira na saída os vínculos `mvp_links`: cada
   funcionalidade de desenvolvimento precisa de um item de backlog e de uma
   spec em rascunho.
6. Confira a cadeia: `specsfy trace map --check --project <raiz>` (tool
   `trace_map`). Elo solto apontado para item do MVP volta ao passo 4.
7. Feche o tempo: `specsfy time stop --scope mvp --project <raiz>`.
8. Passe a fase: `specsfy project phase specification --project <raiz>`
   (tool `project_phase`). Se o command recusar, leia a condição que faltou
   e resolva; não use `--force` sem a pessoa pedir.
9. Encerre com o resumo: quantas funcionalidades, telas e entidades, quais
   padrões foram adotados e qual é a primeira spec a refinar com
   `specsfy-02-backlog`.

## Dispensa

1. Confirme uma vez que a pessoa quer seguir sem a etapa.
2. Rode `specsfy project init --mvp skipped --project <raiz>` quando o
   `project.json` ainda não existir. Com o arquivo já criado, rode
   `specsfy project phase specification --force --reason "MVP dispensado pela pessoa" --project <raiz>`.
3. Diga que a linha do tempo fica sem o percentual do MVP e que a etapa pode
   ser feita depois com esta mesma skill.

## Commands

| Ação | Command | Tool MCP |
| --- | --- | --- |
| ver fluxo e fase | `specsfy project show` | `project_show` |
| criar o arquivo do projeto | `specsfy project init --flow mockup-first --origin new\|existing --mvp interview\|code\|skipped` | `project_init` |
| ler o código existente | `specsfy context inspect` | `context_inspect` |
| registrar o tempo | `specsfy time start --scope mvp`, `specsfy time stop --scope mvp` | `time_start`, `time_stop` |
| importar o MVP | `specsfy milestones import-mvp` | `milestones_import_mvp` |
| conferir os vínculos | `specsfy trace map --check` | `trace_map` |
| passar de fase | `specsfy project phase specification` | `project_phase` |

Tudo que esta skill grava em `.specsfy/` passa pelo binário. Não edite
`project.json`, `time.json` nem os JSON de apoio à mão.

## Limites

- Pergunte só o que muda a aplicação. O que tem padrão comum é adotado e
  registrado, não perguntado.
- Não invente funcionalidade no modo `codigo`: o que não está no código nem
  na resposta da pessoa não entra como `existente`.
- Não escreva código, não crie tela e não refine spec: a etapa termina na
  importação.
- Não mude um `MVP.md` já aceito sem confirmação explícita.
- As skills do MVPfy (`mvpfy-*`) fazem a conversa de negócio. Quando elas
  não estiverem instaladas, diga isso, ofereça `specsfy update` e, sem o
  aceite, conduza a conversa pelo roteiro de
  [references/conversa.md](references/conversa.md).
