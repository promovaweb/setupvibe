# Relatório do lote 5: manuais e guias da mídia, boot, mover disco e rodar agendamento

A tarefa T036 está escrita em pt-BR e em inglês. A cobertura da documentação
está em 100% em todas as edições e idiomas. Não houve Git, ClickUp, edição da
spec nem mudança de código.

## Arquivos

Criado: só este relatório. Alterados, 44 arquivos `.md`:

- `docs/cli.md`, `docs/mcp.md`, `docs/tui.md` e `docs/troubleshooting.md` das edições `remote`, `omarchy`, `linux` e `server`, e os mesmos quatro em `docs/en/` (32 arquivos).
- `docs/comandos.md` e `docs/en/commands.md`: mapa dos commands.
- `docs/comandos/README.md` e `docs/en/commands/README.md`: gerados por `bun run docs:catalog`.
- `docs/conceitos/proxmox.md`, `docs/en/concepts/proxmox.md` e o `README.md` das duas pastas.
- `docs/user/04-a-tui.md`, `08-agentes-e-mcp.md`, `11-problemas-e-glossario.md` e `12-servico-web-api-e-mcp.md`. O guia do usuário só existe em português.

## O que entrou

- **CLI:** seções completas de `guest media`, `guest boot`, `guest disk move` e `backup job run`, com cinco exemplos cada. Os grupos, `guest show`, `guest disk remove`, `guest migrate` e `image remove` foram ajustados.
- **MCP:** `proxmox_guest_media` e `proxmox_guest_boot`, a ação `move` em `proxmox_guest_disk`, a ação `run` em `proxmox_backup_job_action` e os campos novos de `proxmox_guest`.
- **TUI, web e API:** teclas `t`, `U`, `b` e `r`, os diálogos da web, quatro exemplos de `curl` e os campos `bootOrder` e `bootDevices`.
- **Problemas:** sete seções novas em cada edição. Os trechos que mandavam tirar a ISO, mudar a ordem de boot ou mover o disco pela interface do Proxmox agora usam os commands.
- **Conceito:** mover disco, mídia de CD, ordem de boot, rodar agendamento, privilégios e o papel `SetupVibe`, que ganhou `VM.Config.CDROM`.

Os totais de tools em `linux/docs/mcp.md`, `server/docs/mcp.md` e
`omarchy/docs/mcp.md` estavam atrasados (76, 76 e 79). O `mcp --list` devolve
86, 86 e 89, e os manuais trazem esses números.

## Verificações

| Comando | Resultado |
| --- | --- |
| `bun run docs:catalog` | 2 arquivos atualizados |
| `bun run docs:catalog --check` | OK, 114 itens e 16 kits |
| `bun run docs:coverage` | 100% em todas as edições e idiomas |
| `docs-coverage.test.ts` | 20 passaram, 0 falharam |
| `docs-cli-reference.test.ts` | 28 passaram, 0 falharam |
| `docs-mcp-reference.test.ts` | 14 passaram, 0 falharam |
| `remote-docs.test.ts` | 17 passaram, 0 falharam |
| `service-docs-chapter.test.ts` | 12 passaram, 0 falharam |
| `docs-github.test.ts` | 15 passaram, 0 falharam |
| `docs-reference.test.ts` | 7 passaram, 0 falharam |
| `docs-bundles.test.ts` | 2 passaram, 0 falharam |
| `docs-web-pages.test.ts` | 2 passaram, 0 falharam |
| `markdownlint-cli2` em `docs/` e nos manuais das quatro edições | 473 arquivos, 0 problemas |
| `git diff --check` | sem avisos |

Os manuais da Remote seguem dentro de 260 linhas: `tui.md` com 258 e 259,
`troubleshooting.md` com 257 nos dois idiomas.

## Achados para o orquestrador

1. **A ordem de boot pede `VM.Config.Disk`, não `VM.Config.Options`.** O brief (linha 79) e a spec (linhas 835 e 1407) citam `VM.Config.Options`. No código do Proxmox, `boot` está em `$diskoptions`, em `src/PVE/API2/Qemu.pm`, tanto no `master` quanto no ramo `stable-bookworm`. Os manuais trazem `VM.Config.Disk`. Falta corrigir a spec.
2. **Dica de permissão na web incompleta.** `web/src/i18n/web-messages.ts:1224` e `:3159` (`pve.err.forbidden.fix`) não citam mídia, ordem de boot, mover disco nem rodar um agendamento com retenção própria, que pede `Datastore.Allocate`.
3. **Dica de permissão na TUI ao rodar agora.** A falha de um nó usa `forbidden-backup` (`shared/tui/proxmox-jobs.ts:201`; texto em `shared/tui/i18n.ts:1374` e `:3213`), que indica `PVEVMAdmin` e `PVEDatastoreUser`. Com retenção própria, falta `Datastore.Allocate`, que está em `PVEDatastoreAdmin`.

## O que não foi conferido

- Nenhum command rodou contra um Proxmox real. Os textos vêm da ajuda, do código e dos testes dos lotes 1 a 4.
- Os privilégios foram lidos no código-fonte público do Proxmox, não medidos com um token restrito. No ramo do Proxmox VE 8 conferi só o privilégio da ordem de boot.
- `bun run screenshots` e `screenshots-fresh` ficaram com o orquestrador. As imagens dos manuais ainda não mostram as ações novas.
- A suíte completa não rodou.

## Desvios do brief

Usei laços de shell e juntei comandos numa mesma chamada em leituras e na
última rodada de testes. Os testes rodaram em sequência, nunca ao mesmo tempo.
Os textos foram inseridos por um script em Node guardado fora do repositório,
em `~/.cache/tmp/sv96-l5/gen/`.
