---
name: specsfy-changelog
description: Mantém o changelog e as versões do sistema em três modos. Modo registrar, escreve no bloco Não lançado os itens de uma spec entregue, em linguagem de quem usa o sistema, a partir dos critérios de aceite cumpridos. Modo lancar, mostra o que está acumulado, confere a versão sugerida pelo SemVer e fecha a versão com data, arquivo de versão e vínculo nas specs. Modo conferir, acusa divergência entre o CHANGELOG.md da raiz e o .specsfy/changelog.json, importa um changelog que já existia e aponta spec entregue sem item ou sem versão. Use ao fim de cada entrega (a specsfy-06-implement chama esta skill), quando a pessoa pedir para fechar ou planejar uma versão, ou quando o painel acusar changelog fora de sincronia. Não use para fazer push, publicar pacote, criar release em serviço externo ou fazer deploy, nem para alterar item de versão já lançada.
---

# Changelog e versões

O Specsfy guarda as versões do sistema em dois arquivos que mudam juntos:
`.specsfy/changelog.json`, que o painel lê, e o `CHANGELOG.md` da raiz, que
as pessoas leem. Esta skill escreve nos dois pelo binário e liga cada item à
spec, à milestone e à funcionalidade do MVP de onde ele veio.

## Preparação obrigatória

Antes de executar esta skill, carregue obrigatoriamente a skill `specsfy-setup` na
raiz do projeto. Em handoff automático, carregue-o de novo antes desta etapa.
Reutilize a raiz confirmada na conversa e não prossiga se o setup apontar uma
pendência.

## Modo de interação

Modo de interação: `perguntas`.
Antes de formular qualquer pergunta, leia e aplique o
`Contrato de perguntas numeradas` de `.specsfy/Spec.md`.
No modo `registrar` chamado por outra skill, não pergunte: escreva os itens
e mostre o que foi gravado.

## Escolher o modo

| Modo | Quando o pedido indica | Leia e siga |
| --- | --- | --- |
| `registrar` | uma spec passou no gate de entrega, ou a pessoa quer anotar uma mudança | [references/itens.md](references/itens.md) |
| `lancar` | fechar a versão, ver o que entra nela ou marcar uma versão futura | [references/versoes.md](references/versoes.md) |
| `conferir` | changelog fora de sincronia, projeto que já tinha `CHANGELOG.md`, spec entregue sem versão | [references/conferencia.md](references/conferencia.md) |

## Commands

| Ação | Command | Tool MCP |
| --- | --- | --- |
| ver o changelog | `specsfy changelog show [--version <v>\|unreleased]` | `changelog_show` |
| acrescentar um item | `specsfy changelog add --type <tipo> --text <texto> [--spec <id>] [--breaking]` | `changelog_add` |
| retirar um item não lançado | `specsfy changelog remove <id>` | só CLI |
| conferir os dois arquivos | `specsfy changelog check` | `changelog_check` |
| importar um `CHANGELOG.md` antigo | `specsfy changelog import` | só CLI |
| regravar o Markdown | `specsfy changelog build` | só CLI |
| ver o que entra na versão | `specsfy release plan` | `release_plan` |
| fechar a versão | `specsfy release cut [<versão>] [--tag] [--summary <texto>]` | `release_cut` |
| listar as versões | `specsfy release list`, `specsfy release show <versão>` | `release_list` |
| marcar versão futura | `specsfy release target <versão> --milestone <M> [--date <dia>]` | só CLI |
| ver a linha do tempo | `specsfy timeline` | `timeline` |
| conferir os vínculos | `specsfy trace map --check` | `trace_map` |

Todos aceitam `--project <raiz>`. Não edite `changelog.json` à mão. No
`CHANGELOG.md`, só o texto fora dos marcadores
`<!-- specsfy:changelog:start -->` e `<!-- specsfy:changelog:end -->` é da
pessoa; o que fica entre eles é regravado.

## Limites

- Item de versão lançada é histórico: não se altera nem se remove. Correção
  entra como item novo.
- O Specsfy cria a tag local quando a pessoa pede (`--tag`). Push,
  publicação de pacote, release em serviço externo e deploy não pertencem a
  esta skill.
- Não invente data para versão futura. Sem alvo definido pela pessoa, a
  versão fica sem data.
- Não registre item de spec que não passou no gate de entrega.
