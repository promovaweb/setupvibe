# Relatório do lote 5: manuais de criar e configurar no Proxmox

Resultado: a documentação está completa em português e inglês nas edições
`remote`, `omarchy`, `linux` e `server`. A cobertura está em 100% em todas as
edições e idiomas. Só arquivos `.md` foram alterados. Não houve Git nem ClickUp.

## Arquivos alterados

- `{remote,omarchy,linux,server}/docs/cli.md` e `docs/en/cli.md`: nove seções
  novas (`guest set`, `guest resize`, `vm`, `vm create`, `ct`, `ct create`,
  `image`, `image list` e `bridges`) e ajustes em `proxmox`, `proxmox guest` e
  `guest clone`.
- `{remote,omarchy,linux,server}/docs/mcp.md` e `docs/en/mcp.md`: as quatro
  tools novas, a tabela e a contagem, que passou de 21 para 25.
- `{remote,omarchy,linux,server}/docs/tui.md` e `docs/en/tui.md`: tecla `M`,
  novos usos de `i` e `r`, formulários e avisos.
- `{remote,omarchy,linux,server}/docs/troubleshooting.md` e
  `docs/en/troubleshooting.md`: oito problemas novos e os privilégios.
- `docs/comandos.md` e `docs/en/commands.md`: nove entradas no mapa.
- `docs/comandos/README.md` e `docs/en/commands/README.md`: gerados por
  `docs:catalog`.
- `docs/conceitos/proxmox.md` e `docs/en/concepts/proxmox.md`: criar VM, criar
  contêiner, recursos e disco, privilégios e o que fica para depois.
- `docs/conceitos/README.md` e `docs/en/concepts/README.md`: descrição da página.
- `docs/user/`: capítulos `04`, `08`, `11` e `12`.
- Este relatório, o único arquivo criado.

`apoio/evid94.mjs` aparece modificado no `git status`, mas não foi alterado por
este lote.

## Verificações

| Comando | Resultado |
| --- | --- |
| `bun run docs:catalog --check` | OK, 114 itens e 16 kits |
| `bun run docs:coverage` | 100% em todas as edições e idiomas |
| `docs-coverage.test.ts` | 20 passaram |
| `docs-cli-reference.test.ts` | 28 passaram |
| `docs-mcp-reference.test.ts` | 14 passaram |
| `remote-docs.test.ts` | 17 passaram, depois de uma correção |
| `service-docs-chapter.test.ts` | 12 passaram |
| `markdownlint-cli2` em `docs/` e nos manuais das quatro edições | 473 arquivos, 0 problemas |

Rodei também `docs-reference` (7), `docs-github` (15), `docs-bundles` (2),
`docs-item-info` (1), `bento-stats-docs` (3), `tailscale-panel-docs` (1) e
`color-themes-docs` (3). Todos passaram.

Na primeira rodada, `remote-docs.test.ts` recusou dois exemplos meus:

- `guests --type ct` estava errado: o valor aceito é `lxc`.
- `--description ''` funciona no programa, mas o leitor de exemplos do teste
  descarta as aspas. Os manuais usam `--description=`, que vale nos dois.

## Achados para o orquestrador

Os privilégios foram conferidos na documentação e nos fontes públicos atuais do
Proxmox (`qemu-server`, `pve-container`, `pve-access-control` e `pve-manager`).

1. **`VM.Config.HWType` falta no brief e na spec.** O pedido de `vm create`
   envia `scsihw` e, com UEFI, `machine`. O Proxmox exige esse privilégio para
   os dois. Um papel próprio feito pela lista da spec (`spec.md:1610`) teria a
   criação de VM recusada. Os manuais já o incluem; a spec não foi editada. O
   papel pronto `PVEVMAdmin` já o tem.
2. **Dica incompleta na web.** `web/src/i18n/web-messages.ts:1224` (en, `2960`)
   cita `PVEVMAdmin`, `PVEDatastoreUser` e `PVESDNUser` para snapshots, clone,
   backups e migração, mas não para criar, editar e aumentar disco. Os papéis são
   os certos; faltam as ações novas no texto.
3. **Contêiner privilegiado por token.** O Proxmox exige `Sys.Modify` em `/`, que
   `PVEVMAdmin` não tem. A dica da TUI (`shared/tui/i18n.ts:1639`, en `3270`) não
   cobre esse caso.
4. **Privilegiado com aninhamento.** O Proxmox recusa essa combinação para
   qualquer token: só o próprio `root@pam` pode. A TUI, a web, a CLI e o MCP
   deixam escolher as duas opções, e a recusa vem do servidor. Vale avisar no
   plano ou no formulário.
5. **Descrição da ação Editar na web.** `web-messages.ts:1669` (en, `3405`) fala
   em núcleos, memória, nome e descrição. O formulário também muda swap e início
   automático.

## O que não foi conferido

- Nada rodou contra um Proxmox real. As saídas descritas vêm do código e dos
  formatos dos testes. Os privilégios vêm da leitura dos fontes, sem um token de
  teste.
- `bun run screenshots`, `screenshots-fresh` e `bun run validate` não foram
  rodados.

## Desvios do brief

- Usei um laço de shell para ler a ajuda dos subcommands e outros em leituras e
  comparações, e juntei comandos numa mesma chamada. O brief pede um comando
  simples por vez.
- Rodei a última rodada de testes com quatro arquivos em paralelo, cada um com
  `timeout 300` e `< /dev/null`.
- Usei a rede para baixar a documentação e cinco fontes públicos do Proxmox em
  `~/.cache/tmp/sv94-l5/`. Os geradores dos manuais também estão nessa pasta, que
  pode ser apagada.
