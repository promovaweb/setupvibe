# Modo conferir

## Divergência entre os dois arquivos

`specsfy changelog check` sai com código 10 quando o `CHANGELOG.md` não bate
com o `.specsfy/changelog.json`. Causas e saída de cada uma:

| O que aconteceu | Como resolver |
| --- | --- |
| alguém editou o Markdown entre os marcadores | leve a mudança para o JSON com `changelog add` ou `changelog remove` e rode `changelog build` |
| o JSON mudou por fora do binário | rode `changelog build` e confira o resultado com a pessoa |
| o Markdown foi apagado | `changelog build` recria o arquivo |
| faltam os marcadores | `changelog import` recoloca os marcadores e preserva o texto de fora |

Antes de regravar, mostre à pessoa a diferença. Texto escrito por ela entre
os marcadores não é descartado em silêncio: vira item ou vai para fora dos
marcadores.

## Projeto que já tinha changelog

```bash
specsfy changelog import --project <raiz>
```

- O command lê as seções de versão, monta o JSON e regrava o Markdown com
  os marcadores. Introdução e links de rodapé ficam como estavam.
- Seção de tipo desconhecido entra como `changed`. Revise com a pessoa os
  itens que ficaram com tipo trocado.
- Versões importadas não têm spec. O `trace map` aponta isso como
  `release.no_spec`; é esperado para o histórico anterior ao Specsfy.
- Com `changelog.json` já existente, o command recusa. `--force` substitui e
  só entra com o aceite da pessoa.

## Vínculos

`specsfy trace map --check` aponta, entre outros:

| Aviso | O que fazer |
| --- | --- |
| `spec.no_release` | spec entregue sem versão: registre os itens e feche a versão, ou confirme que ela entra na próxima |
| `spec.no_milestone` | ligue a spec a uma milestone com `specsfy-milestones` no modo `sync` |
| `mvp.no_spec` | funcionalidade do MVP sem spec: volte ao `specsfy-00-mvp` ou ao backlog |
| `release.no_spec` | versão sem spec: aceitável só no histórico importado |

Relate os avisos agrupados e proponha a ação de cada grupo. Não altere
vínculo sem confirmação.
