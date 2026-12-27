# Relatório do lote 5: manuais dos discos do Proxmox

Lote só de documentação. Nenhum código, CSS, migration ou spec foi alterado, e nada foi feito no Git nem no ClickUp.

## Arquivos

Criado: este relatório.

Alterados, sempre em português e inglês:

- `remote`, `omarchy`, `linux` e `server`, em `docs/` e `docs/en/`:
  - `cli.md`: os dois grupos, os oito commands e o exemplo completo, dos discos livres aos pools;
  - `mcp.md`: `proxmox_disks` e `proxmox_disks_action`, e a contagem de tools (na Remote ela não aparece);
  - `tui.md`: a tecla `'` e as ações da tela;
  - `troubleshooting.md`: nove problemas e os privilégios.
- `docs/comandos.md` e `docs/en/commands.md`: disponibilidade e uma seção por command.
- `docs/comandos/README.md` e `docs/en/commands/README.md`: gerados por `docs:catalog`.
- `docs/conceitos/proxmox.md` e `docs/en/concepts/proxmox.md`: seção nova com termos, escolha do pool, níveis do ZFS, proteções, limpeza, exemplo, privilégios e limites.
- `docs/conceitos/README.md` e `docs/en/concepts/README.md`: a linha do Proxmox.
- `docs/user/04`, `08`, `11` e `12`, que só existem em português: TUI, MCP, problemas, glossário, web e API.
- `platforms/macos/docs/mcp.md` e `docs/en/mcp.md`: só a contagem de tools, de 24 para 30.

O manual da macOS fica fora das quatro edições do lote. Alterei uma linha em cada idioma porque o brief pede para corrigir as contagens defasadas. Se não for para entrar, basta reverter os dois arquivos.

## Contagem de tools

Medida por `mcp --list --json` no binário.

| Edição | Antes no manual | Agora |
| --- | --- | --- |
| `remote` | 104, em `docs/user/08` | 106 |
| `omarchy` | 104 | 106 |
| `linux` | 101 | 103 |
| `server` | 101 | 103 |
| `macos` | 24 | 30 |

Por HTTP, a Linux lista 109, com Docker. Sem Docker, 83, conta feita tirando as 26 de Docker. São 48 tools `proxmox_*`. O brief cita 97 tools, número que não aparece em nenhuma dessas contagens.

## Verificações

| Comando | Resultado |
| --- | --- |
| `bun run docs:catalog --check` | OK, 114 itens e 16 kits |
| `bun run docs:coverage` | 100% em todas as edições e idiomas |
| `docs-coverage.test.ts` | 20 passaram, 0 falhas |
| `docs-cli-reference.test.ts` | 28 passaram, 0 falhas |
| `docs-mcp-reference.test.ts` | 14 passaram, 0 falhas |
| `remote-docs.test.ts` | 17 passaram, 0 falhas |
| `service-docs-chapter.test.ts` | 12 passaram, 0 falhas |
| `docs-github.test.ts` | 15 passaram, 0 falhas |
| `docs-reference.test.ts` | 7 passaram, 0 falhas |
| `docs-web-pages.test.ts` | 2 passaram, 0 falhas |
| `markdownlint-cli2` em `docs/`, nas quatro edições e na macOS | 489 arquivos, 0 problemas |
| links relativos e âncoras dos 46 arquivos alterados, por script próprio | nenhum quebrado |

Na primeira execução, `docs-cli-reference.test.ts` teve 8 falhas, porque `docs/comandos.md` ainda não tinha os commands novos. Passou depois que a página foi escrita.

## O que saiu diferente do brief

- O brief pede um comando simples por vez, sem laços. Em várias leituras usei laços e chamadas agrupadas.
- O brief pede um teste por vez. Depois de uma instrução do sistema da sessão para encurtar comandos lentos, rodei os testes em dois grupos simultâneos, cada um com `timeout 300`, `< /dev/null` e `TMPDIR` fora do `/tmp`.

## O que não foi conferido

- Nada rodou contra um Proxmox real. As saídas dos exemplos vêm dos formatos dos testes.
- Os exemplos de `curl`, os de `pveum` e os das tools não foram executados.
- Os textos da web e da TUI vêm do código e dos relatórios dos lotes anteriores. Não abri as telas.
- `bun run screenshots`, `screenshots-fresh` e `bun run validate` ficaram com o orquestrador.

## Achados no código

1. A TUI orienta a dar `Sys.Audit` e `Sys.Modify` em `/nodes`. A web cita `/nodes` para o `Sys.Audit` e não diz o caminho do `Sys.Modify`. Pela tabela do lote 1, o SMART, os pools e as mudanças pedem os dois em `/`. Quem seguir a tela pode continuar sem permissão. Os manuais dizem `/`.
2. `--kind` e `--device` são necessários em `disk pool create`, mas a ajuda não os marca como obrigatórios: a falta só aparece na execução. No manual, estão descritos como necessários.
3. `disk wipe` e `disk pool remove` aceitam `--yes` e o ignoram, sem mostrar a option na ajuda. O manual diz que ela não substitui o texto digitado.
