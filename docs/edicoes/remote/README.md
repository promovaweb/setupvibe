# Edição Remote

A edição `remote` prepara uma VPS, uma VM ou um convidado Debian no WSL 2 sem sessão gráfica para desenvolvimento por SSH, com linguagens gerenciadas pelo `mise`, shell configurado, Tailscale e serviço web opcional.

## Para quem é e sistemas aceitos

- Quem desenvolve por SSH em uma VPS (por exemplo, na StayCloud) ou em uma VM local no WSL 2 ou no QEMU.
- Sistemas aceitos: Debian 12 ou mais recente e Ubuntu 24.04 ou mais recente, em x64 ou arm64, sem sessão gráfica.

## O que ela instala e administra

O catálogo da Remote reúne 88 itens (os mesmos do catálogo de desenvolvimento Linux, acrescidos de suporte remoto como `linger` e `swap`), organizados em 12 kits:

- **Base e shell:** [mise](../../itens/system/mise.md), [Git](../../itens/system/git.md), [Zsh](../../itens/shell/zsh.md), [Starship](../../itens/shell/starship.md), [tmux](../../itens/shell/tmux.md) e [kit Base](../../kits/base.md).
- **Linguagens e frameworks:** [Node.js](../../itens/languages/node.md), [PHP](../../itens/languages/php.md), [Composer](../../itens/languages/composer.md), [Laravel CLI](../../itens/languages/laravel-installer.md), [Python](../../itens/languages/python.md), [Go](../../itens/languages/go.md), [Rust](../../itens/languages/rust.md), [Ruby](../../itens/languages/ruby.md) e os kits [Laravel PHP](../../kits/laravel-php.md), [Laravel Go](../../kits/laravel-go.md), [Laravel Rust](../../kits/laravel-rust.md), [JavaScript](../../kits/javascript.md), [Python](../../kits/python.md), [Go](../../kits/go.md), [Rust](../../kits/rust.md) e [Ruby](../../kits/ruby.md).
- **Rede, agentes e operação:** [Tailscale](../../itens/network/tailscale.md), [Docker](../../itens/devops/docker.md), [Claude Code](../../itens/ai/claude-code.md), [Codex](../../itens/ai/codex.md), [OpenCode](../../itens/ai/opencode.md) e os kits [IA](../../kits/ai.md), [DevOps](../../kits/devops.md), [Rede](../../kits/network.md), [Documentos](../../kits/documents.md) e [Promovaweb](../../kits/promovaweb.md).
- **Administração da máquina:** contas Linux (`user`), rede privada e rotas no Tailscale (`tailscale`), servidores [Proxmox VE](../../conceitos/proxmox.md) (`proxmox`), projetos [Ansible](../../conceitos/ansible.md) (`ansible`), serviço HTTP com painel web e MCP (`service`) e agentes (`mcp`, `skill`).

## O que ela recusa

- Sistemas fora de Debian 12+ ou Ubuntu 24.04+, ou máquinas com sessão gráfica (exit code 11, `UNSUPPORTED_SYSTEM`). Para Linux com tela, use a [edição Linux](../linux/README.md); para macOS, a [edição macOS](../macos/README.md); para Windows, a [edição Windows](../windows/README.md); para servidores Docker Swarm, a [edição Server](../server/README.md).
- Execução como root em qualquer command exceto `remote init` (exit code 12, `ROOT`).
- Execução sem edição definida ou salva (exit code 15, `EDITION_REQUIRED`).

## Páginas desta pasta

| Página | O que cobre |
| --- | --- |
| [Instalação](instalacao.md) | Passo a passo numerado da VPS limpa até a máquina pronta por SSH, com conta de trabalho e Tailscale. |
| [Configuração](configuracao.md) | `settings.json`, todas as chaves da edição, variáveis `SETUPVIBE_*`, serviço web e MCP. |
| [Uso diário](uso-diario.md) | Atualização, verificação, remoção, backup, migração e problemas comuns. |

## Referência completa

Os oito tópicos de referência embutidos no binário (`setupvibe remote --skill`) ficam em [remote/docs/README.md](../../../remote/docs/README.md).

Voltar para [Guias por edição](../README.md) ou para a [documentação principal](../../README.md).
