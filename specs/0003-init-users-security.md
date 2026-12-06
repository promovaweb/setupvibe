# 0003 Preparo da máquina: init, usuário de trabalho e módulo de segurança

Status: done

## Goal

Uma máquina nova precisa de pré-requisitos antes do inventário, e um servidor recém-criado só tem root e SSH aberto. Esta spec entrega a checagem de requisitos, a criação do usuário de trabalho e o endurecimento do servidor, todos com simulação.

## Behavior

`init` confere os requisitos, mostra cada um com ✓, ! ou ✗ e instala as dependências de compilação e o mise, conferido contra os checksums da release. Ele pede a identidade do Git uma vez e adota os itens que já passam na conferência.

`user create <nome>` cria o usuário de trabalho e `user nopasswd` concede sudo sem senha. `security apply` aplica UFW, fail2ban, atualizações automáticas, SSH só por chave validado por `sshd -t` e sincronização de hora; ele grava o estado anterior em `~/.setupvibe/state/security.json`, e `security remove` desfaz só o que o SetupVibe mudou. Todo command que altera a máquina aceita `--dry-run`.

## Design

Cada command que muda a máquina é uma lista de `Step` com argv em array, executada por `shared/exec/runner.ts`; nenhum passo monta string de shell com entrada da pessoa, e segredo vai por `env`. `shared/init/` guarda os requisitos e o plano, `shared/users/` a criação de usuário e `shared/security/` o módulo de segurança. Os commands ficam em `shared/commands/init.ts`, `user.ts` e `security.ts`.

## Surface

- Adiciona o command `init`: `--dry-run`, `--verbose`, `--cache-dir <dir>`, `--ca-file <file>`; `data` com `system`, `checks` e o plano ou o resultado.
- Adiciona os commands `user create` e `user nopasswd`.
- Adiciona os commands `security apply` (`--timezone <zone>`, `--swarm`, `--dry-run`) e `security remove`, nas edições Desktop e Server.

## Tasks

- [x] Command `init` com requisitos, dependências de compilação e mise conferido por checksum `#termfy-cli`
- [x] Commands `user create` e `user nopasswd` `#termfy-cli`
- [x] Command `security apply` com registro do estado anterior `#termfy-cli`
- [x] Command `security remove` `#termfy-cli`

## Tests

- [x] `bun test shared/tests/init-security.test.ts`: requisitos e plano do init, métodos de instalação, user create e módulo de segurança
- [x] Contêiner Ubuntu 24.04 server a partir de root: registro de segurança, `security remove` parando com 13 sem sudo e desfazendo o módulo com ele, e `security apply` de novo (dev.14)

## Notes

- 2026-11-12: entregue em v2.0.0-dev.2 e v2.0.0-dev.14.
- 2026-12-05: ClickUp: [04 · Comandos init, user create e módulo de segurança](https://app.clickup.com/t/17tr6jh9cn1).
- 2026-12-05: spec escrita de forma retroativa a partir do `CHANGELOG.md`, do código e das tarefas do ClickUp. Os testes de unidade foram conferidos com `bun run validate` nessa data (527 aprovados); os itens de contêiner, de macOS, de Windows e de CI foram marcados pelo registro de validação do `CHANGELOG.md`, sem nova execução.
