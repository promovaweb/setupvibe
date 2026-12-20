# Kits

Um kit (`bundle`) é um conjunto nomeado de itens do catálogo voltado para uma tarefa ou pilha de trabalho, como Laravel, Python, Docker e DevOps ou agentes de IA. Os 13 kits ficam definidos em `shared/bundles.json` e existem nas edições `linux`, `remote`, `macos`, `omarchy` e `server` (cada kit declara em quais edições está disponível).

## Diferença entre kit, perfil e categoria

| Conceito | Para que serve | Onde você usa |
| --- | --- | --- |
| **Categoria** | Agrupa os itens do inventário por assunto (`system`, `languages`, `shell`, `terminal`, `ai`, `devops`, `network`, `security`, `remote`, `promovaweb`). | Filtro no `list`, na TUI e na pasta `docs/itens/`. |
| **Perfil** | Define um conjunto base para preparar a máquina de uma vez (`essencial`, `remoto`). | `auto --profile <nome>`. |
| **Kit (`bundle`)** | Reúne os itens de uma pilha específica, na ordem correta de dependência, para instalar a qualquer momento. | `bundle list`, `bundle show`, `bundle install`, TUI e web. |

## Ordem de instalação

Os itens de um kit são instalados na ordem declarada em `shared/bundles.json`, respeitando também as dependências (`requires`) do inventário da edição. Por exemplo, o kit `laravel` instala primeiro `php-build-deps`, depois `php`, `composer`, `laravel-installer` (Laravel CLI), `node` e `pnpm`. Itens já instalados e válidos na máquina são pulados automaticamente, e itens que não pertencem ao catálogo da edição ativa são ignorados no plano daquela edição.

## Commands `bundle`

```bash
setupvibe linux bundle list
setupvibe linux bundle show laravel
setupvibe linux bundle install laravel --dry-run
setupvibe linux bundle install laravel --exclude pnpm
setupvibe linux bundle install laravel --yes
```

- `bundle list`: lista os kits disponíveis na edição ativa, com a quantidade de itens.
- `bundle show <kit>`: mostra a descrição, o que o kit faz, os itens incluídos na ordem e os primeiros passos.
- `bundle install <kit>`: monta o plano e instala os itens do kit. Use `--dry-run` para revisar sem alterar nada, `--exclude <item>` (repetível ou separado por vírgula) para deixar itens de fora e `--yes` para aplicar sem confirmação interativa.

A referência completa de opções e exit codes do grupo `bundle` está no [índice de commands](../comandos/README.md#bundle).

## Kits na TUI e na web

Na TUI, abra o módulo **Inventário** e alterne para a visão de pacotes (kits) para ver os 15 kits disponíveis na edição, conferir os detalhes de cada um, desmarcar itens individuais e aplicar com plano, confirmação e progresso ao vivo.

Na interface web (nas edições `remote`, `linux`, `omarchy` e `server`), a seção **Inventário** oferece a mesma lista de kits, o painel lateral de detalhes e a execução pelo mesmo motor de comandos da TUI.

## Os 15 kits

| Kit | Edições | Itens | O que entrega |
| --- | --- | --- | --- |
| [Base](../kits/base.md) | `linux`, `remote`, `macos`, `omarchy`, `server` | 20 | Terminal produtivo com Zsh, Starship, tmux, Neovim, lazygit, mise e utilitários de busca. |
| [Laravel PHP](../kits/laravel-php.md) | `linux`, `remote`, `macos`, `omarchy` | 6 | Stack PHP e Laravel com Composer, Laravel CLI oficial pelo mise, Node.js e pnpm. O nome antigo `laravel` resolve para este kit. |
| [Laravel Go](../kits/laravel-go.md) | `linux`, `remote`, `macos` | 5 | Stack Laravel for Go com Go 1.27, `build-deps`, Laravel CLI oficial (`laravel new --go`), Node.js e pnpm. |
| [Laravel Rust](../kits/laravel-rust.md) | `linux`, `remote`, `macos` | 5 | Stack Laravel for Rust com Rust, `build-deps`, Laravel CLI oficial (`laravel new --rust`), Node.js e pnpm. |
| [Node e JavaScript](../kits/javascript.md) | `linux`, `remote`, `macos`, `omarchy`, `server` | 4 | Node.js LTS, Bun, pnpm e PM2. |
| [Python](../kits/python.md) | `linux`, `remote`, `macos`, `server` | 2 | Python pelo mise e uv para pacotes e ambientes virtuais. |
| [Go](../kits/go.md) | `linux`, `remote`, `macos` | 2 | Toolchain Go pelo mise e dependências de compilação para cgo. |
| [Rust](../kits/rust.md) | `linux`, `remote`, `macos` | 2 | Toolchain Rust pelo mise (`rustc` e `cargo`) e dependências de compilação nativa. |
| [Ruby e Rails](../kits/ruby.md) | `linux`, `remote`, `macos`, `omarchy` | 3 | Ruby compilado pelo mise, Bundler e Ruby on Rails. |
| [IA](../kits/ai.md) | `linux`, `remote`, `macos`, `omarchy`, `server` | 11 | Agentes de código no terminal (Claude Code, Codex, OpenCode, Copilot, Kimi, Antigravity, Hermes), Skills CLI, Herdr, Agentlytics e Spec Kit. |
| [Docker e DevOps](../kits/devops.md) | `linux`, `remote`, `macos`, `omarchy`, `server` | 6 | Docker, lazydocker, ctop, Portainer, Ansible e GitHub CLI. |
| [Rede](../kits/network.md) | `linux`, `remote`, `macos`, `omarchy`, `server` | 8 | Tailscale, OpenSSH Server, mosh, `network-tools`, gping, bandwhich, trippy e rustscan. |
| [Segurança](../kits/security.md) | `linux`, `server` | 4 | Firewall UFW, fail2ban, atualizações automáticas e sincronização de relógio (`time-sync`). |
| [Documentos](../kits/documents.md) | `linux`, `remote`, `macos`, `omarchy`, `server` | 8 | Pandoc, WeasyPrint, Poppler, `xmllint`, Fontconfig, Calibre, ImageMagick e Playwright Chromium. |
| [Ecossistema Promovaweb](../kits/promovaweb.md) | `remote`, `macos`, `omarchy` | 10 | CLIs da Promovaweb (`specsfy`, `clickupfy`, `designfy`, `discordfy`, `inboundfy`, `pagespeedfy`, `astrofy`, `ebookfy`, `mvpfy`, `stacksfy`). |

Voltar para [Conceitos](README.md) ou para a [documentação principal](../README.md).
