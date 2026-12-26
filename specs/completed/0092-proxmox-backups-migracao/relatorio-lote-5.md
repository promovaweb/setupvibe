# Relatório do lote 5: manuais de backups, restauração e migração

Os manuais e guias cobrem `proxmox backup list|create|remove|restore` e
`proxmox guest migrate` nas edições `remote`, `omarchy`, `linux` e `server`,
em pt-BR e em inglês. A cobertura está em 100% em todas as edições e idiomas.
Nenhum código, spec, commit ou tarefa do ClickUp foi alterado.

## Achado que pede decisão: dicas de permissão incompletas

Conferi os privilégios no código público do Proxmox (`pve-storage`,
`qemu-server`, `pve-container`, `pve-manager` e `pve-access-control`, branch
`master`). Não mudei o código, como o brief pede. Os manuais já trazem os
privilégios certos.

1. **TUI, `px.err.forbidden-backup.fix`** (`shared/tui/i18n.ts:1374` e `:2748`).
   A dica cita `PVEVMAdmin` e `PVEDatastoreUser`. Falta `PVESDNUser`: a partir
   do Proxmox VE 8, restaurar uma máquina com placa de rede confere `SDN.Use`
   (`check_restore_permissions` em `QemuServer.pm` e `check_bridge_access` em
   `LXC.pm`). Sugestão, no modelo da `px.err.forbidden-write.fix`: "No Proxmox,
   dê ao token os papéis PVEVMAdmin e PVEDatastoreUser e, para restaurar no
   Proxmox VE 8 ou mais novo, o PVESDNUser."
2. **Web, `pve.err.forbidden.fix`** (`web/src/i18n/web-messages.ts:1224` e
   `:2716`). É a única dica de permissão da web e cita `PVEAuditor` e
   `PVEVMUser`. Os dois não têm `Datastore.AllocateSpace`, `VM.Allocate`,
   `VM.Migrate` nem `SDN.Use`, então não bastam para backup, restauração nem
   migração. Não verifiquei em quais ações da web essa dica aparece.
3. **Lista de backups vazia sem erro.** Sem `VM.Backup` e
   `Datastore.AllocateSpace`, o Proxmox tira os backups da resposta e devolve
   200 (`Content.pm`, `next if $@`). Um token com os papéis sugeridos no
   cadastro (`PVEAuditor` e `PVEVMUser`) vê "Nenhum backup ainda" mesmo com
   backups no servidor. Os manuais avisam; CLI, TUI, web, API e MCP não.

## Arquivos

Alterados (44) e um criado, este relatório.

- `{linux,server,omarchy,remote}/docs/{,en/}`: `cli.md`, `mcp.md`, `tui.md` e
  `troubleshooting.md` (32).
- `docs/comandos.md` e `docs/en/commands.md`.
- `docs/comandos/README.md` e `docs/en/commands/README.md`, gerados por
  `docs:catalog`.
- `docs/conceitos/proxmox.md`, `docs/en/concepts/proxmox.md` e o `README.md`
  de cada pasta.
- `docs/user/04-a-tui.md`, `08-agentes-e-mcp.md`,
  `11-problemas-e-glossario.md` e `12-servico-web-api-e-mcp.md`.

Contagens de tools conferidas no binário: Linux e Server 72, Omarchy 75,
17 `proxmox_*` nas três. O manual da Omarchy já estava errado antes deste lote
(dizia 67, eram 71) e foi corrigido.

Na Remote, os textos novos de `tui.md` e `troubleshooting.md` entraram em linhas
que já existiam, por causa do limite de 260 linhas por arquivo.

## Verificações

| Comando | Resultado |
| --- | --- |
| `bun run docs:catalog` | 2 arquivos atualizados |
| `bun run docs:catalog --check` | OK, 114 itens e 16 kits |
| `bun run docs:coverage` | 100% em todas as edições e idiomas (antes, 25 a 149 faltas por linha nas quatro edições e no `github`) |
| `bun test shared/tests/docs-coverage.test.ts` | 20 passaram |
| `bun test shared/tests/docs-cli-reference.test.ts` | 28 passaram |
| `bun test shared/tests/docs-mcp-reference.test.ts` | 14 passaram |
| `bun test shared/tests/remote-docs.test.ts` | 17 passaram |
| `bun test shared/tests/service-docs-chapter.test.ts` | 12 passaram |
| `bun test shared/tests/docs-reference.test.ts` (extra) | 7 passaram |
| `bun test shared/tests/docs-github.test.ts` (extra) | 15 passaram |
| `npx markdownlint-cli2 "docs/**/*.md"` | 0 problemas em 409 arquivos |
| `npx markdownlint-cli2` nos manuais das quatro edições (extra) | 0 problemas em 64 arquivos |

Depois da correção da contagem da Omarchy, repeti a cobertura, o teste do MCP e
o lint dos manuais, com o mesmo resultado.

## O que não foi conferido

- Nenhum comando rodou contra um Proxmox real. Os textos vêm do código, do
  `--help`, dos testes e dos relatórios dos lotes 1 a 4.
- Os privilégios foram lidos no código do Proxmox, sem teste com um token
  restrito.
- As telas da TUI e da web não foram abertas. Os nomes dos botões vieram dos
  arquivos de tradução e dos componentes.
- `bun run validate`, `screenshots` e `screenshots-fresh` ficam com o
  orquestrador.

## Regras do brief

O brief pede um comando simples por vez. No começo, durante a leitura, juntei
alguns comandos numa mesma chamada, inclusive os downloads dos arquivos do
Proxmox, e nas verificações enviei várias chamadas separadas de uma vez. Não
usei laços nem arrays do shell, nem Python.

As seções repetidas foram geradas por scripts Node fora do repositório. O
diretório `~/.cache/tmp/sv92` (home isolada) e os arquivos
`~/.cache/tmp/cov92.json` e `~/.cache/tmp/a` são sobras minhas e podem ser
apagados.

## Revisão do orquestrador

Lote aceito em 26/12/2026. Rodei `docs:coverage` (100%) e os testes de docs
junto dos da aba Proxmox da TUI e das páginas Proxmox da web.

Sobre o achado, mudei o código:

1. `px.err.forbidden-backup.fix` da TUI cita o `PVESDNUser` para restaurar.
2. `pve.err.forbidden.fix` da web cita os papéis que snapshots, clone,
   backups e migração pedem.
3. O estado vazio dos backups, na TUI e na web, avisa que sem o papel
   `PVEDatastoreUser` o Proxmox esconde os backups que existem. Os quadros
   `proxmox-200x60` e `proxmox-snapshots-200x60` foram regravados por isso.
   CLI, API e MCP seguem sem esse aviso.

Depois da mudança: typecheck sem erros e 250 testes passando nos dez
arquivos, 0 falhas.
