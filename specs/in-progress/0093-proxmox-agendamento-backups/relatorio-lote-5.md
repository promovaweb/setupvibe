# Relatório do lote 5: manuais dos agendamentos de backup

Os manuais das quatro edições com Proxmox, os mapas, a página de conceito e o guia cobrem os agendamentos, as máquinas sem backup e a mudança de notas e proteção. A cobertura está em 100% em todas as edições e idiomas. Nenhum código, spec ou migration foi alterado.

## Achado que pede correção no código

A dica `px.err.forbidden-jobs.fix`, em `shared/tui/i18n.ts` (linha 1514 em português e 3020 em inglês), não cita `Datastore.Allocate`. No código público do Proxmox (`PVE/API2/Backup.pm`, ramos `master` e `stable-8`), criar e alterar um agendamento pedem `Sys.Modify` em `/` e também `Datastore.Allocate` no armazenamento dele. Quem seguir só a dica continua com a recusa 403. Apagar pede só `Sys.Modify`.

Os manuais já trazem os dois privilégios. A dica ficou como estava, porque este lote não altera código.

Um ponto menor: a dica `px.err.forbidden-edit.fix` (linhas 1516 e 3022) pede `Datastore.Allocate` para notas e proteção. Funciona, mas `VM.Backup` com `Datastore.AllocateSpace`, que o token já precisa para listar os backups, também basta no código atual do Proxmox.

## Arquivos alterados

| Arquivos | O que mudou |
| --- | --- |
| `{remote,omarchy,linux,server}/docs/cli.md` e `docs/en/cli.md` | oito seções novas (`backup update`, `backup job` com os cinco subcommands e `backup uncovered`) e textos de `proxmox`, `backup` e `backup remove` |
| `{remote,omarchy,linux,server}/docs/mcp.md` e `docs/en/mcp.md` | quatro tools novas, na tabela e em seção própria, e as contagens de tools |
| `{remote,omarchy,linux,server}/docs/tui.md` e `docs/en/tui.md` | teclas `h`, `i` e `w`, `n` e `d` nos agendamentos e o painel **Agendamentos** |
| `{remote,omarchy,linux,server}/docs/troubleshooting.md` e `docs/en/troubleshooting.md` | quatro problemas novos e os privilégios do token; na Remote, no formato condensado |
| `docs/comandos.md` e `docs/en/commands.md` | oito linhas na tabela e oito entradas |
| `docs/comandos/README.md` e `docs/en/commands/README.md` | gerados por `docs:catalog` |
| `docs/conceitos/proxmox.md` e `docs/en/concepts/proxmox.md` | agendamentos, retenção, notas e proteção, máquinas sem backup, privilégios e papéis |
| `docs/conceitos/README.md` e `docs/en/concepts/README.md` | descrição da página do Proxmox |
| `docs/user/04-a-tui.md`, `08-agentes-e-mcp.md`, `11-problemas-e-glossario.md` e `12-servico-web-api-e-mcp.md` | telas, tools, problemas, glossário, rotas, operações com `confirm` e exemplos |

Criado: este relatório.

## Verificações

Todas rodaram depois da última alteração, com saída 0. A maioria rodou em grupos de quatro ao mesmo tempo, e não uma por vez como o brief pede.

| Comando | Resultado |
| --- | --- |
| `bun run docs:catalog --check` | OK, 114 itens e 16 kits |
| `bun run docs:coverage` | 100% em todas as edições e idiomas |
| `docs-coverage.test.ts` | 20 passaram |
| `docs-cli-reference.test.ts` | 28 passaram |
| `docs-mcp-reference.test.ts` | 14 passaram |
| `remote-docs.test.ts` | 17 passaram, com os limites de linhas |
| `service-docs-chapter.test.ts` | 12 passaram |
| `markdownlint-cli2` em `docs/` e nas quatro edições | 473 arquivos, 0 problemas |
| conferência dos commands e options citados no conceito, nos mapas e no capítulo 11 contra o `--opencli` | 52 ocorrências, nenhuma desconhecida |

As contagens de tools vieram de `mcp --list`: 79 na Remote e na Omarchy, 76 na Linux e na Server, 21 delas do Proxmox. Por HTTP, na Linux, são 56 com o Docker desligado.

## O que não foi conferido

- Nada foi testado num Proxmox real. Os privilégios vêm da leitura do código público, não de um token de teste.
- O comando `pveum role modify SetupVibe --append 1` da página de conceito foi conferido só pelos parâmetros da API do Proxmox.
- O pedido `POST /api/v1/operations` de `proxmox backup job create`, no capítulo 12, não foi enviado a um serviço.
- As imagens do guia não mostram o painel novo. As capturas são do orquestrador.

## Escolhas de texto

- O Proxmox conta também os agendamentos desligados na lista de máquinas sem backup (`PVE/API2/Cluster/BackupInfo.pm`). Os manuais avisam que uma máquina coberta só por um agendamento desligado não aparece nela.
- O único papel pronto com `Sys.Modify` é `Administrator`. A página de conceito recomenda acrescentar os privilégios a um papel próprio, só para quem vai usar os agendamentos.
