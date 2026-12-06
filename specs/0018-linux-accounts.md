# 0018 Gestão de contas Linux no CLI e na TUI

Status: done

## Goal

Numa VPS, criar a conta de trabalho e dar sudo a ela é o primeiro passo, e hoje exige `adduser`, `usermod` e um arquivo em `sudoers.d`. O SetupVibe passa a listar as contas, criar usuários e conceder sudo, com a mesma operação no CLI e na TUI.

## Behavior

`user list` enumera todas as contas, inclusive root e contas de serviço, e `user list <nome>` mostra a ficha com UID, GID, grupos, home, shell, regras de sudo e estado da senha. `user create <nome>` cria uma conta comum; `--sudo` concede sudo e `--nopasswd` concede sudo sem senha. A senha local é obrigatória, digitada de modo oculto ou lida por `--password-stdin`, e uma senha recusada pelo Linux desfaz a criação antes de qualquer permissão. `user sudo <nome> [--nopasswd]` concede ou troca o modo de sudo de uma conta existente e preserva arquivos, senha e grupos.

O `auto --user` distingue criação de adoção e remove a regra temporária ao terminar, salvo com `--keep-nopasswd`. Na TUI, o módulo Usuários ganha o painel de contas com ficha (`Enter` ou duplo clique), o formulário de criação com chave pública opcional, o progresso e a nova tentativa.

## Design

As operações ficam em `shared/users/` e o command em `shared/commands/user.ts`; a TUI chama as mesmas funções. A mesma entrega atualizou o Bun para 1.4.5 e o OpenTUI para 0.9.9. O roteiro de teste numa VPS ou num contêiner está em `docs/teste-gestao-usuarios.md`.

## Surface

- Adiciona o command `user list`: `[name]`; `data` `{ users[] }` ou `{ account }`.
- Adiciona o command `user sudo`: `<name>`, `--nopasswd`, `--dry-run`.
- Altera o command `user create`: acrescenta `--sudo`, `--nopasswd`, `--password-stdin` e `--ssh-key`.
- Altera a screen `user`: painel de contas, ficha e formulário de criação; teclas `↑` `↓`, `n`, `s`, `u`.

## Tasks

- [x] Command `user list` com a ficha da conta `#termfy-cli`
- [x] Command `user create` com senha obrigatória e desfazimento `#termfy-cli`
- [x] Command `user sudo` para conta existente `#termfy-cli`
- [x] `auto --user` distinguindo criação de adoção, com `--keep-nopasswd` `#termfy-cli`
- [x] Screen `user` com painel de contas e formulário `#termfy-tui`

## Tests

- [x] `bun run validate` com 515 testes e cobertura de 91,51% das linhas (dev.36)
- [x] `bun test shared/tests/tui-matrix.test.ts`: o painel de contas de 80×24 a 200×60
- [x] Roteiro de `docs/teste-gestao-usuarios.md` numa VPS ou num contêiner

## Notes

- 2026-12-01: entregue em v2.0.0-dev.36.
- 2026-12-05: ClickUp: [Discutir o escopo da gestão de usuários no SetupVibe](https://app.clickup.com/t/17tr6jhd3g7) e [Atualizar Bun para 1.4.5 e OpenTUI para 0.9.9](https://app.clickup.com/t/17tr6jhd3fa).
- 2026-12-05: spec escrita de forma retroativa a partir do `CHANGELOG.md`, do código e das tarefas do ClickUp. Os testes de unidade foram conferidos com `bun run validate` nessa data (527 aprovados); os itens de contêiner, de macOS, de Windows e de CI foram marcados pelo registro de validação do `CHANGELOG.md`, sem nova execução.
