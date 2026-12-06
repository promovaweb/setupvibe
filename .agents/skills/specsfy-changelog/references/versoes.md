# Modo lancar: versões

## Ver o que entra

```bash
specsfy release plan --project <raiz>
```

A saída traz os itens não lançados, as specs e as milestones envolvidas, o
tempo gasto, a última versão, a versão sugerida com o motivo e o arquivo de
versão que será gravado.

## Versão sugerida

| Conteúdo não lançado | Sugestão |
| --- | --- |
| item com `--breaking` ou spec que declara mudança incompatível | major |
| pelo menos um `added` ou `removed` | minor |
| só `changed`, `fixed` ou `security` | patch |

A primeira versão de um projeto sem versão anterior sai como `0.1.0`. A
pessoa pode escolher outra versão ao fechar; a skill diz quando a escolha
foge da regra e segue a escolha dela.

## Antes de fechar

1. `specsfy changelog check` sem divergência.
2. `specsfy trace map --check`: spec entregue sem item no changelog volta ao
   modo `registrar`.
3. Leia os itens com a pessoa. Texto que ela não entende é reescrito agora:
   remova o item (`changelog remove <id>`) e grave de novo.
4. Pergunte se ela quer um resumo de uma linha para a versão e se quer a tag
   local.

## Fechar

```bash
specsfy release cut 0.3.0 --summary "Agenda funcionando de ponta a ponta." --tag --project <raiz>
```

O command move os itens para a versão com a data do dia, grava a versão no
arquivo de versão do projeto (`composer.json`, `package.json`, `Cargo.toml`,
`VERSION` ou o que `release.versionFile` apontar), registra a versão no
`spec.json` das specs que entraram e, com `--tag`, faz o commit
`release: 0.3.0` só com esses arquivos e cria a tag local `v0.3.0` nele, para
a tag carregar a versão e o changelog. Ele não faz push, publicação nem
deploy.

Depois de fechar, diga à pessoa:

- a versão, a data e os arquivos alterados (`CHANGELOG.md`,
  `.specsfy/changelog.json`, o arquivo de versão e os `spec.json`);
- sem `--tag`, que o commit desses arquivos fica com ela; com `--tag`, que
  o commit e a tag já existem e o envio da tag fica com ela ou com a rotina
  de entrega do projeto.

## Versão futura

```bash
specsfy release target 1.0.0 --milestone M02 --date 2027-02-15 --project <raiz>
```

- A versão aparece na linha do tempo em `Pela frente`, com as specs da
  milestone e o que falta.
- `--date` só entra quando a pessoa informou o dia. Sem ele, a versão fica
  em ordem, sem data.
- `--clear` desfaz o alvo.

## Conferir no painel

A tela Versões mostra o bloco Não lançado, as versões planejadas e as
lançadas, com itens, specs, milestones e tempo. A tela Linha do tempo mostra
onde cada versão cai entre o que foi feito e o que vem pela frente.
