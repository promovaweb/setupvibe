# 0019 Contrato do CLI: options obrigatórias, exit codes declarados e doctor --dry-run sem gravar

Status: done

## Goal

Ao escrever a referência de todos os commands, apareceram diferenças entre o que a ajuda dizia e o que o binário fazia: option que o command exigia sem declarar, exit code devolvido sem constar e uma simulação que gravava estado.

## Behavior

As options declaram `required`. O parser recusa com 2 a execução sem a option obrigatória, e a ajuda, `--skill reference` e `--opencli` marcam a exigência. Os subcommands de `tailscale` declaram todos os exit codes que devolvem, inclusive 5 quando o `netcheck` falha e 6 quando falta o cliente. `init`, `install`, `remove`, `update`, `config import`, `shell apply`, `security`, `self uninstall`, `doctor` e `credentials` passam a declarar os códigos de sudo, permissão, sistema fora da lista e cancelamento.

A Omarchy deixa de registrar `--external` em `install` e `remove`, porque o mise global pertence à distribuição. `doctor --fix --dry-run` só mostra o plano do reparo, em texto ou em `data.steps`, e não grava nada.

## Design

O campo `required` entra na definição de option do registry em `shared/core/cli/`, e o gerador de referência e o OpenCLI leem o mesmo campo. Os exit codes de cada command são declarados ao lado do `run`.

## Surface

- Altera os commands `tailscale serve add` (`--port` obrigatória) e `tailscale serve remove` (`--path` obrigatória).
- Altera os exit codes declarados de `init`, `install`, `remove`, `update`, `config import`, `shell apply`, `security apply`, `security remove`, `self uninstall`, `doctor`, dos commands `credentials` e dos commands `tailscale`.
- Remove a option `--external` de `install` e `remove` na edição Omarchy.
- Altera o command `doctor`: `--fix --dry-run` não grava.

## Tasks

- [x] Campo `required` nas options, com recusa pelo parser `#termfy-cli`
- [x] Exit codes declarados em `init`, `install`, `remove`, `update`, `config import`, `shell apply`, `security apply`, `security remove`, `self uninstall`, `doctor`, `credentials` e `tailscale serve add` e `tailscale serve remove` `#termfy-cli`
- [x] `--external` fora da Omarchy `#termfy-cli`
- [x] `doctor --fix --dry-run` sem gravação `#termfy-cli`
- [x] Manuais `cli.md` e `exit-codes.md` das quatro edições `#termfy-docs`

## Tests

- [x] `bun test shared/tests/core/parser.test.ts`: option obrigatória ausente sai com 2
- [x] `bun run validate` com 529 testes, cobertura de 92,41% das linhas e 91,84% das funções (dev.39)

## Notes

- 2026-12-02: entregue em v2.0.0-dev.39.
- 2026-12-05: ClickUp: [Corrigir divergências de CLI achadas na documentação](https://app.clickup.com/t/17tr6jhe084).
- 2026-12-05: spec escrita de forma retroativa a partir do `CHANGELOG.md`, do código e das tarefas do ClickUp. Os testes de unidade foram conferidos com `bun run validate` nessa data (527 aprovados); os itens de contêiner, de macOS, de Windows e de CI foram marcados pelo registro de validação do `CHANGELOG.md`, sem nova execução.
