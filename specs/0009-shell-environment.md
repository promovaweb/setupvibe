# 0009 Configuração do ambiente: shell, aliases, Starship e tmux

Status: done

## Goal

Instalar as ferramentas não basta: o terminal precisa carregá-las, com prompt, atalhos e tmux configurados, sem apagar o que a pessoa já escreveu nos próprios arquivos.

## Behavior

`shell apply` grava um bloco gerenciado em `~/.zshrc` (ou `~/.bashrc` na Omarchy) e em `~/.tmux.conf`, com cópia de segurança antes da primeira mudança, os aliases em `~/.setupvibe/shell/`, o preset do Starship, as configurações do tmux e o ZSH como shell de login. `--preset <nome>` escolhe o preset do Starship e preserva o arquivo pessoal. `shell remove` tira só o bloco. O `auto` aplica a configuração.

Nenhum alias encobre o que a pessoa já tem: cada um passa por `_sv_alias`, que pula o nome quando um alias, uma função ou um programa instalado já responde por ele. Os aliases de agente (`cco`, `cxo`, `oco`, `cx`, `oc`) são opcionais pela setting `shell.agentAliases`. O `doctor` lista os aliases pulados.

## Design

`shared/shell/` guarda os blocos gerenciados, os aliases, o Starship e o tmux; `shared/commands/shell.ts` é o command. O bloco entra por arquivo temporário e `rename`. Os plugins de ZSH variam por plataforma e o destaque de sintaxe carrega por último.

## Surface

- Adiciona os commands `shell apply` (`--preset <name>`, `--dry-run`) e `shell remove` (`--dry-run`).
- Adiciona a setting `shell.agentAliases`.

## Tasks

- [x] Commands `shell apply` e `shell remove` com bloco gerenciado e cópia de segurança `#termfy-cli`
- [x] Aliases que não encobrem commands, com `_sv_alias` e os nomes novos (`cco`, `gstat`, `cin`, `tsv`, `dco`, `gofmtw`) `#termfy-cli`
- [x] Setting `shell.agentAliases` lida por todos os commands `#termfy-config`
- [x] Preset do Starship por `shell apply --preset` `#termfy-cli`

## Tests

- [x] `bun test shared/tests/shell.test.ts`: blocos gerenciados, cópias, arquivos `.local` e os passos de shell no plano do auto
- [x] Aliases conferidos em bash e zsh reais: o alias da pessoa mantido, o programa de mesmo nome vence e `df` envolve o próprio comando (dev.19)
- [x] Contêineres Debian 13 e Arch: bloco carregado por um ZSH real, tmux e ZSH como shell de login (dev.6)

## Notes

- 2026-11-23: entregue em v2.0.0-dev.6, dev.19 e dev.33.
- 2026-12-05: ClickUp: [10 · Configuração do ambiente](https://app.clickup.com/t/17tr6jh9fk0) e [17 · Atalhos sem encobrir comandos e cc → cco](https://app.clickup.com/t/17tr6jh9kgn).
- 2026-12-05: spec escrita de forma retroativa a partir do `CHANGELOG.md`, do código e das tarefas do ClickUp. Os testes de unidade foram conferidos com `bun run validate` nessa data (527 aprovados); os itens de contêiner, de macOS, de Windows e de CI foram marcados pelo registro de validação do `CHANGELOG.md`, sem nova execução.
