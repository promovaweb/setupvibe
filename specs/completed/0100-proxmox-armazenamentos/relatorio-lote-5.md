# Relatório do lote 5: manuais dos armazenamentos do Proxmox

Lote só de documentação, em pt-BR e en. Nenhum código, spec, `.css`, migration
ou captura foi alterado. Não houve Git nem ClickUp.

## Arquivos alterados

- `remote`, `omarchy`, `linux` e `server`, em `docs/` e `docs/en/`:
  - `cli.md`: seções de `proxmox storage list`, `show`, `create`, `set` e
    `remove`, e o encaminhamento em `proxmox storage`.
  - `mcp.md`: tools `proxmox_storage_config` e `proxmox_storage_action` e as
    contagens (Linux e Server, de 91 para 93; Omarchy, de 94 para 96; a Remote
    não cita número).
  - `tui.md`: tecla `=`, painel **Armazenamentos** e "onze painéis".
  - `troubleshooting.md`: nove problemas novos e os privilégios. Na Remote,
    tudo entrou nas linhas existentes, por causa do limite de 260 linhas.
- `docs/comandos.md` e `docs/en/commands.md`: cinco commands.
- `docs/comandos/README.md` e `docs/en/commands/README.md`: gerados por
  `bun run docs:catalog`.
- `docs/conceitos/proxmox.md` e `docs/en/concepts/proxmox.md`: seção
  **Armazenamentos** (tipos, senha, proteções, passo a passo de NAS e de Proxmox
  Backup Server, limites), privilégios e "O que fica para depois".
- `docs/conceitos/README.md` e `docs/en/concepts/README.md`: resumo do módulo.
- `docs/user/04-a-tui.md`, `08-agentes-e-mcp.md`,
  `11-problemas-e-glossario.md` e `12-servico-web-api-e-mcp.md`: TUI, web,
  quatro rotas, três operações, tools, problemas e glossário.

Arquivo criado: este relatório.

## Verificações

| Comando | Resultado |
| --- | --- |
| `bun run docs:catalog` | 2 arquivos atualizados |
| `bun run docs:catalog --check` | OK |
| `bun run docs:coverage` | 100% em toda edição e idioma |
| `bun test shared/tests/docs-coverage.test.ts` | 20 passaram, 0 falhas |
| `bun test shared/tests/docs-cli-reference.test.ts` | 28 passaram, 0 falhas |
| `bun test shared/tests/docs-mcp-reference.test.ts` | 14 passaram, 0 falhas |
| `bun test shared/tests/remote-docs.test.ts` | 17 passaram, 0 falhas |
| `bun test shared/tests/service-docs-chapter.test.ts` | 12 passaram, 0 falhas |
| `markdownlint-cli2` em `docs/` e nas quatro edições | 473 arquivos, 0 erros |
| `mcp --list --json` nas quatro edições e `--http` na Linux | 93, 93, 96 e 96 tools; 99 por HTTP, 26 delas de Docker |
| 40 exemplos de `proxmox storage` no binário, com `SETUPVIBE_HOME` isolado | todos saem com `6`, por falta de conexão; nenhum com `2` |

Depois dessas verificações, mudei só frases das duas páginas de conceito. Repeti
nelas o markdownlint, a cobertura e o teste `docs-coverage`, com o resultado no
fim deste arquivo.

## O que não foi verificado

- Nenhum servidor Proxmox, NAS ou Proxmox Backup Server foi usado. As saídas vêm
  do código e dos testes `shared/tests/proxmox-*.test.ts`.
- Os exemplos não passaram da falta de conexão, então os valores dos campos só
  foram conferidos pela leitura do código. Os `curl` não foram executados.
- `pvesm status`, `proxmox-backup-manager cert info` e o papel `DatastoreBackup`
  vêm do conhecimento dos produtos, sem teste nem consulta à fonte.
- Os privilégios foram lidos no código público do Proxmox (`pve-access-control`,
  `pve-storage` e `pve-manager`, versão atual), não numa instalação.
- Nenhuma captura de tela foi refeita, como o brief pede.

## Achados para o orquestrador

1. **Contagens parciais sem aviso.** Em `shared/proxmox/storage.ts`
   (`countVolumes`), um token só com `Datastore.Audit` recebe menos volumes, sem
   erro, porque o Proxmox esconde os que ele não pode usar. Os manuais avisam; a
   saída do command, não.
2. **Proteção que depende de `VM.Audit`.** Pela leitura do código, um token com
   `Datastore.Allocate` e sem `VM.Audit` não vê as máquinas, e a recusa de
   `remove` e o `--force` de `set` não disparam. Não testei. Vale avisar no
   plano ou recusar quando a lista de máquinas vier vazia por permissão.
3. **Dica de permissão da TUI.** `shared/tui/i18n.ts:2323` e `:4636` não citam
   `Sys.Audit`, que a web cita em
   `web/src/modules/proxmox/storage-messages.ts:16` e `:190`. Nenhuma das duas
   cita `VM.Audit` nem diz que `Datastore.Allocate` em `/storage/<nome>` não basta.
4. **Senha repetida pelo parser.** `--password-stdin <valor>` termina com
   `Too many arguments`, e a mensagem repete o texto digitado
   (`shared/core/cli/parser.ts`). Se for a senha, ela aparece na tela.
5. **Ajuda de `proxmox storage`.** O uso mostra `<subcommand>` como obrigatório,
   mas o command funciona sozinho.
6. **`pbs` sem `--username`.** O código aceita (`storage.ts:100`), embora a
   mensagem fale na senha "of its user". Os manuais mandam informar o usuário.

## Desvios do brief

- Durante a leitura inicial, encadeei comandos, usei um laço para
  `mcp --list` e deixei um `cd` mudar a pasta da sessão. Voltei à raiz do Hub e
  passei a usar subshell.
- Rodei os cinco testes ao mesmo tempo, cada um como um comando próprio, e não
  um depois do outro.
- O script que conferiu os 40 exemplos rodou três por vez.

Sobraram fora do repositório, sem uso: `~/.cache/tmp/pve0100/` e
`~/.cache/tmp/sv100-l5`. `apoio/evid100.mjs` já existia e não foi tocado.

## Verificação final das páginas de conceito

Depois do último ajuste: markdownlint em `docs/` e neste relatório com 0 erros
em 410 arquivos, cobertura de 100% e `docs-coverage.test.ts` com 20 testes
aprovados.
