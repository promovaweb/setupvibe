# 0016 Binário único com edições e inventário próprio da Omarchy

Status: done

## Goal

Havia dois binários, `setupvibe` e `setupvibe-server`, e a Omarchy dividia o inventário do desktop. Um binário só simplifica a instalação, a atualização e a documentação, e a Omarchy precisa de um inventário que respeite o que a distribuição já entrega.

## Behavior

Um executável `setupvibe` traz as edições. `setupvibe <edição> <command>` escolhe a edição daquela execução; `setupvibe edition set <edição>` salva o padrão em `~/.setupvibe/edition.json`, e `setupvibe edition` mostra o salvo. Um command que precisa de edição e não tem nenhuma sai com 15 (`EDITION_REQUIRED`). Na primeira abertura num terminal, a TUI sugere a edição: Omarchy pelo marcador de instalação, Desktop com sessão gráfica, Server nos demais sistemas headless. `E` troca a edição na TUI. As tools MCP aceitam `edition`.

A Omarchy tem inventário aditivo próprio, e o Arch sem Omarchy deixa de ser suportado. O Server pede confirmação antes de mexer em UFW, fail2ban e SSH numa máquina com sessão gráfica; em script, `--confirm-security` confirma depois da leitura do plano. `install-server.sh` cria o link `setupvibe-server`; chamado por esse nome, o binário escolhe o Server.

## Design

`main.ts` é a entrada única e `{desktop,server,omarchy}/src/edition.ts` definem cada edição. `shared/core/app/edition.ts` embute o registro e resolve a edição ativa para CLI, TUI e MCP. O schema de `edition.json` fica em `shared/state/schemas.ts`. Os assets da release mantêm os nomes `setupvibe-server-linux-*` para que binários antigos se atualizem.

## Surface

- Adiciona os commands `edition` e `edition set` (`<edition>`).
- Adiciona o exit code 15 (`EDITION_REQUIRED`).
- Altera os commands `auto`, `install` e `security apply`: acrescenta `--confirm-security`.
- Altera todas as tools do SetupVibe: aceitam `edition`.

## Tasks

- [x] Entrada única em `main.ts` com o registro de edições `#termfy-cli`
- [x] Commands `edition` e `edition set`, e o exit code 15 `#termfy-cli`
- [x] Sugestão de edição na primeira abertura da TUI e a tecla `E` `#termfy-tui`
- [x] Inventário aditivo da Omarchy e fim do suporte ao Arch puro `#termfy-cli`
- [x] Confirmação do módulo de segurança em máquina com sessão gráfica, com `--confirm-security` `#termfy-cli`
- [x] Campo `edition` nas tools `#termfy-mcp`
- [x] Link `setupvibe-server` criado pelo `install-server.sh` `#termfy-release`

## Tests

- [x] `bun test desktop/tests server/tests`: entrada, nome do binário, documentação e inventário de cada edição
- [x] `bun run scripts/tui-smoke.ts`: salva uma edição, troca e confere que a abertura seguinte a restaura
- [x] `install.ps1 ... auto` numa máquina nova usa a Desktop e não termina mais com 15 (dev.34)

## Notes

- 2026-11-23: entregue em v2.0.0-dev.30 e v2.0.0-dev.34.
- 2026-11-21: entrega registrada na dev.30, sem tarefa numerada própria no ClickUp.
- 2026-12-05: spec escrita de forma retroativa a partir do `CHANGELOG.md`, do código e das tarefas do ClickUp. Os testes de unidade foram conferidos com `bun run validate` nessa data (527 aprovados); os itens de contêiner, de macOS, de Windows e de CI foram marcados pelo registro de validação do `CHANGELOG.md`, sem nova execução.
