# Relatório do lote 5: manuais e guias

Os manuais das quatro edições, o mapa, o conceito e o guia cobrem imagens, discos e placas de rede. `docs:coverage` saiu de falha para 100% em todas as edições e idiomas. Nenhum código, spec, Git ou ClickUp foi tocado.

## Arquivos

Criado: este relatório. Alterados, 44 arquivos `.md`:

- `{remote,omarchy,linux,server}/docs/` e `docs/en/`: `cli.md` (10 commands novos), `mcp.md` (4 tools novas), `tui.md` (teclas `y`, `b`, `w`, `n`, `d` e o painel **Imagens**) e `troubleshooting.md` (9 problemas novos).
- `docs/comandos.md` e `docs/en/commands.md`: 10 blocos novos no mapa.
- `docs/comandos/README.md` e `docs/en/commands/README.md`: gerados por `bun run docs:catalog`.
- `docs/conceitos/proxmox.md` e `docs/en/concepts/proxmox.md`: seções de imagens, discos e placas, privilégios, papéis prontos e o que fica para depois. Os `README.md` das duas pastas receberam a descrição nova.
- `docs/user/`: capítulos 04, 08, 11 e 12, com a rota `GET /api/v1/proxmox/:connection/image-catalog`.

`apoio/evid95.mjs` aparece sem rastreio no submódulo. Não é deste lote e ficou como estava.

## Verificações

| Comando | Resultado |
| --- | --- |
| `bun run docs:catalog` | 2 arquivos atualizados |
| `bun run docs:catalog --check` | OK, 114 itens e 16 kits |
| `bun run docs:coverage` | 100% em todas as edições e idiomas |
| `docs-coverage.test.ts` | 20 passaram, 0 falhas |
| `docs-cli-reference.test.ts` | 28 passaram, 0 falhas |
| `docs-mcp-reference.test.ts` | 14 passaram, 0 falhas |
| `remote-docs.test.ts` | 17 passaram, 0 falhas |
| `service-docs-chapter.test.ts` | 12 passaram, 0 falhas |
| Extras: bento-stats, color-themes, docs-bundles, docs-github, docs-item-info, docs-reference, docs-web-pages, tailscale-panel | 34 passaram, 0 falhas |
| `markdownlint-cli2` em `docs/` e nos manuais das quatro edições | 0 problemas em 473 arquivos |

Depois dos testes, só as quebras de linha de um parágrafo do capítulo 08 mudaram. Repeti então a cobertura, o `docs:catalog --check`, o `docs-coverage.test.ts` e o markdownlint de `docs/`, todos sem falha.

As contagens do capítulo 12 foram conferidas com `linux mcp --list --http --json`: 90 tools, 26 delas do Docker. Sem o Docker ficam 64, sendo 58 da edição (29 do Proxmox) e 6 do serviço.

## Achados

1. **Apagar imagem pede `Datastore.Allocate`.** O brief e a spec (perto das linhas 1026 e 1657) não citam esse privilégio. Conferi no fonte público do Proxmox. Os manuais trazem o privilégio certo; a spec precisa do ajuste.
2. **`Sys.AccessNetwork` só existe no papel pronto `Administrator`.** Baixar por endereço pede um papel próprio, ou `Sys.Audit` e `Sys.Modify` em `/`. O conceito mostra o comando.
3. **Apagar o volume de um disco de VM pede também `Datastore.AllocateSpace`.** Está nos manuais.
4. **Dica de permissão incompleta na web**: `web/src/i18n/web-messages.ts:1224` e `:3076` (`pve.err.forbidden.fix`) não citam imagens (`PVEDatastoreAdmin` e `Sys.AccessNetwork`) nem discos e placas.
5. **Dicas da TUI**: `shared/tui/i18n.ts:1773` e `:3536` (`px.err.forbidden-image.fix`) estão certas, mas poderiam dizer que `Sys.AccessNetwork` pede papel próprio. `:1771` e `:3534` (`px.err.forbidden-hardware.fix`) estão certas.
6. **`proxmox guest show` em texto não mostra os discos sem uso** (`guestText` em `shared/commands/proxmox.ts`). Eles só aparecem com `--json`, e por isso os manuais usam `jq`. Uma linha no texto resolveria.
7. **Máquina com proteção ligada, ou volume preso a um snapshot**: o Proxmox recusa a remoção. A proteção tem entrada nos problemas; o caso do snapshot não tem.

## Não conferido

- Nada foi testado num Proxmox real. Privilégios e recusas vêm da leitura dos fontes do Proxmox, no ramo principal, e não de uma versão instalada.
- `bun run validate`, `screenshots` e `screenshots-fresh` não rodaram. As telas ficam com o orquestrador.
- Os exemplos com `curl` do capítulo 12 não foram enviados a um serviço no ar.

## Desvios do brief

- Usei um laço de shell uma vez, para ler ajudas do binário. Refiz a leitura sem laço.
- A sessão ficou em `setupvibe/` algumas vezes por `cd` fora de subshell. Voltei à raiz.
- Os oito testes extras rodaram num só comando.
- Baixei arquivos-fonte públicos do Proxmox para conferir privilégios. Eles e os geradores ficaram em `~/.cache/tmp/sv95-l5/`; `~/.cache/tmp/cov5.json` e `cov.mjs` também são meus.

## Dúvidas

Nenhuma que impeça o aceite. Fica a escolha de corrigir os achados 1, 4 e 6 nesta spec ou em outra.
