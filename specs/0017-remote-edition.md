# 0017 Edição Remote para Debian e Ubuntu

Status: done

## Goal

O primeiro percurso de uso definido em 30/11/2026 é instalar o executável numa VPS Debian ou Ubuntu, preparar a máquina e programar nela por SSH. A edição Remote entrega esse ambiente de desenvolvimento headless, com o acesso pela tailnet.

## Behavior

`setupvibe remote init` prepara o Debian ou o Ubuntu com conta de trabalho, acesso por chave, Git, Zsh, mise, Starship, OpenSSH, Tailscale e o diagnóstico da instalação. A execução seguinte confere os pacotes e preserva as credenciais da conta.

`tailscale status` mostra o estado do daemon e do pareamento, `tailscale login` abre o pareamento com URL e QR no terminal, `tailscale netcheck` confere a conectividade e `tailscale serve list`, `serve add` e `serve remove` cuidam das rotas privadas do Tailscale Serve. `serve add` exige `--port` e `serve remove` exige `--path`. O `doctor` reconhece ferramentas instaladas pelo gerenciador nativo.

## Design

`shared/commands/remote-init.ts` e `shared/init/remote-account.ts`, `remote-environment.ts` e `remote-network.ts` montam o preparo. `shared/commands/remote-tailscale.ts` traz os commands de Tailscale e `shared/ops/remote-doctor.ts` os achados da edição. Os manuais ficam em `remote/docs/`. O roteiro está em `docs/primeira-instalacao-edicoes.md` e o plano das cinco edições em `docs/edicoes.md`.

## Surface

- Adiciona a edição `remote` ao registro, com o `init` próprio.
- Adiciona os commands `tailscale status`, `tailscale netcheck`, `tailscale login`, `tailscale serve list`, `tailscale serve add` (`--path`, `--http`, `--port`, `--dry-run`) e `tailscale serve remove` (`--path`, `--http`, `--dry-run`).

## Tasks

- [x] `remote init` com conta, chave, Git, Zsh, mise, Starship, OpenSSH e Tailscale `#termfy-cli`
- [x] Commands `tailscale status`, `tailscale netcheck` e `tailscale login` `#termfy-cli`
- [x] Commands `tailscale serve list`, `tailscale serve add` e `tailscale serve remove` `#termfy-cli`
- [x] Achados da Remote no `doctor` `#termfy-cli`
- [x] Manual da Remote em português e inglês `#termfy-docs`

## Tests

- [x] Matriz da Remote antes da pré-release: Debian 12, Debian 13 e Ubuntu 24.04, em x64 e ARM64 (dev.35)
- [x] `bun test shared/tests/docs-cli-reference.test.ts`: cada command da Remote com seção nos dois idiomas

## Notes

- 2026-11-30: entregue em v2.0.0-dev.35 e v2.0.0-dev.39.
- 2026-11-30: a Remote saiu como pré-release beta na dev.35.
- 2026-12-05: as descrições dos commands `tailscale` estão em português no registry, contra a regra de texto de CLI em inglês. Fica para uma spec de correção.
- 2026-12-05: spec escrita de forma retroativa a partir do `CHANGELOG.md`, do código e das tarefas do ClickUp. Os testes de unidade foram conferidos com `bun run validate` nessa data (527 aprovados); os itens de contêiner, de macOS, de Windows e de CI foram marcados pelo registro de validação do `CHANGELOG.md`, sem nova execução.
