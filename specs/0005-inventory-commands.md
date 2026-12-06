# 0005 Commands do inventário: install, remove, update e check

Status: done

## Goal

Depois da primeira instalação, a pessoa precisa acrescentar um item, tirar outro, acompanhar as versões que o inventário passou a fixar e conferir que a máquina continua igual ao declarado.

## Behavior

`install <itens>` instala os itens e as dependências; item que já passa na conferência é pulado, e `--force` reinstala. `install --external <tool[@version]>` fixa em `external.json` uma ferramenta do mise fora do inventário. `remove` cobre o que o SetupVibe instala no espaço do usuário, remove pacote do sistema só com `--include-native`, recusa item do qual outro selecionado depende, salvo com `--force`, e pede confirmação ou `--yes`. `update` atualiza os itens selecionados cuja versão fixada mudou. `check` roda a conferência de cada item e mostra a saída e o esperado.

Uma cópia instalada por outro gerenciador é preservada, e o aviso mostra o caminho. Um passo ou uma conferência que falha termina com 10 (`PARTIAL`); ferramenta desconhecida do mise termina com 6.

## Design

`shared/ops/` guarda seleção, remoção, atualização e apps externos. `shared/install/methods.ts` traduz cada método do inventário (APT, pacman, Homebrew, mise, Git, arquivo conferido, instalador oficial, Composer e gem) em passos. `shared/ops/other-manager.ts` detecta a cópia fora das pastas do mise. Os commands ficam em `shared/commands/inventory.ts` e `check.ts`.

## Surface

- Adiciona o command `install`: `<items>...`, `--external`, `--force`, `--dry-run`, `--confirm-security`, `--verbose`, `--cache-dir <dir>`, `--ca-file <file>`.
- Adiciona o command `remove`, com `--include-native`, `--force`, `--yes`, `--external` e `--dry-run`.
- Adiciona os commands `update` e `check`.

## Tasks

- [x] Command `install`, idempotente, com `--force` e `--external` `#termfy-cli`
- [x] Command `remove` com recusa por dependente e confirmação `#termfy-cli`
- [x] Command `update` para versão fixada que mudou `#termfy-cli`
- [x] Command `check` com saída e valor esperado `#termfy-cli`

## Tests

- [x] `bun test shared/tests/inventory-ops.test.ts`: list, install, remove e update, com seleção e dependentes
- [x] `bun test shared/tests/commands.test.ts`: `run` de cada command em contexto simulado
- [x] Contêiner Debian 13: `install go`, `check go`, `update`, `install --external hyperfine`, `remove --external hyperfine` e `remove go` (dev.4)

## Notes

- 2026-11-13: entregue em v2.0.0-dev.2, dev.4, dev.14 e dev.25.
- 2026-12-05: ClickUp: [07 · Comandos list, install, remove e update](https://app.clickup.com/t/17tr6jh9f9z).
- 2026-12-05: spec escrita de forma retroativa a partir do `CHANGELOG.md`, do código e das tarefas do ClickUp. Os testes de unidade foram conferidos com `bun run validate` nessa data (527 aprovados); os itens de contêiner, de macOS, de Windows e de CI foram marcados pelo registro de validação do `CHANGELOG.md`, sem nova execução.
