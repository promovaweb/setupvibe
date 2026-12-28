# Edição Linux

A edição `linux` prepara uma estação de desenvolvimento Linux com sessão gráfica, gerenciando linguagens pelo `mise`, shell Zsh, ferramentas de terminal, módulo opcional de segurança, Tailscale e serviço web.

## Para quem é e sistemas aceitos

- Quem desenvolve localmente no próprio computador com Linux e interface gráfica.
- Sistemas aceitos: Ubuntu 24.04+ e Debian 12+ (x64 ou arm64); LMDE 6+, Linux Mint 22+ e Zorin 18+; família Arch com `pacman` (Arch, CachyOS, EndeavourOS, Manjaro, BigLinux, Garuda) e Universal Blue com Homebrew (Bluefin, Aurora, Bazzite) em x64.

## O que ela instala e administra

O catálogo da edição Linux reúne 85 itens organizados em 12 kits:

- **Base e shell:** [mise](../../itens/system/mise.md), [Git](../../itens/system/git.md), [Zsh](../../itens/shell/zsh.md), [Starship](../../itens/shell/starship.md), [tmux](../../itens/shell/tmux.md) e [kit Base](../../kits/base.md).
- **Linguagens e frameworks:** [Node.js](../../itens/languages/node.md), [PHP](../../itens/languages/php.md), [Composer](../../itens/languages/composer.md), [Laravel CLI](../../itens/languages/laravel-installer.md), [Python](../../itens/languages/python.md), [Go](../../itens/languages/go.md), [Rust](../../itens/languages/rust.md), [Ruby](../../itens/languages/ruby.md) e os kits [Laravel PHP](../../kits/laravel-php.md), [Laravel Go](../../kits/laravel-go.md), [Laravel Rust](../../kits/laravel-rust.md), [JavaScript](../../kits/javascript.md), [Python](../../kits/python.md), [Go](../../kits/go.md), [Rust](../../kits/rust.md) e [Ruby](../../kits/ruby.md).
- **Agentes, segurança e operação:** [Docker](../../itens/devops/docker.md), [Tailscale](../../itens/network/tailscale.md), [UFW](../../itens/security/ufw.md), [Fail2ban](../../itens/security/fail2ban.md), [Claude Code](../../itens/ai/claude-code.md), [Codex](../../itens/ai/codex.md), [OpenCode](../../itens/ai/opencode.md) e os kits [IA](../../kits/ai.md), [DevOps](../../kits/devops.md), [Rede](../../kits/network.md), [Segurança](../../kits/security.md) e [Documentos](../../kits/documents.md).
- **Administração da máquina:** contas Linux (`user`), segurança reversível (`security`), Tailscale (`tailscale`), servidores [Proxmox VE](../../conceitos/proxmox.md) (`proxmox`), projetos [Ansible](../../conceitos/ansible.md) (`ansible`), serviço HTTP com painel web e MCP (`service`, `mcp`, `skill`).

## O que ela recusa

- macOS, Windows, WSL, Omarchy e Linux sem sessão gráfica (exit code 11, `UNSUPPORTED_SYSTEM`), indicando a edição correta para o ambiente: [macOS](../macos/README.md), [Windows](../windows/README.md), [Remote](../remote/README.md) (para VPS ou dentro do WSL), [Omarchy](../omarchy/README.md) ou [Server](../server/README.md).
- Execução como root (exit code 12, `ROOT`). Use sua conta comum.
- Execução sem edição definida ou salva (exit code 15, `EDITION_REQUIRED`).

## Páginas desta pasta

| Página | O que cobre |
| --- | --- |
| [Instalação](instalacao.md) | Passo a passo numerado em estações Debian/Ubuntu, Arch e Universal Blue. |
| [Configuração](configuracao.md) | `settings.json`, todas as chaves da edição, variáveis `SETUPVIBE_*`, serviço web e MCP. |
| [Uso diário](uso-diario.md) | Atualização, verificação, remoção, backup, migração do SetupVibe 1 e problemas comuns. |

## Referência completa

Os oito tópicos de referência embutidos no binário (`setupvibe linux --skill`) ficam em [linux/docs/README.md](../../../linux/docs/README.md).

Voltar para [Guias por edição](../README.md) ou para a [documentação principal](../../README.md).
