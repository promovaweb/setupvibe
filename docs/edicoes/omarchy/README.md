# Edição Omarchy

A edição `omarchy` adiciona as ferramentas de desenvolvimento do SetupVibe, o pack da Promovaweb e VMs Debian no QEMU sobre uma estação Omarchy, preservando o shell, o prompt, o Tmux, o Docker e o `mise` nativos da distribuição.

## Para quem é e sistemas aceitos

- Quem usa Omarchy sobre Arch Linux x64 e quer uma camada aditiva do SetupVibe sem sobrescrever os padrões da distribuição.
- Sistemas aceitos: Omarchy sobre Arch Linux x64, reconhecido pela presença de `/usr/share/omarchy` e `/etc/os-release` com `ID=omarchy`, `ID=arch` ou `ID_LIKE` contendo `arch`.

## O que ela instala e administra

O catálogo da Omarchy reúne 65 itens organizados em 10 kits:

- **Base e runtimes isolados:** [mise](../../itens/system/mise.md) (pasta isolada `~/.setupvibe/omarchy/mise`), [PHP](../../itens/languages/php.md), [Composer](../../itens/languages/composer.md), [Laravel CLI](../../itens/languages/laravel-installer.md), [Node.js](../../itens/languages/node.md), [pnpm](../../itens/languages/pnpm.md), [Ruby](../../itens/languages/ruby.md) e os kits [Base](../../kits/base.md), [Laravel PHP](../../kits/laravel-php.md), [JavaScript](../../kits/javascript.md) e [Ruby](../../kits/ruby.md).
- **Agentes, rede e utilitários:** [Tailscale](../../itens/network/tailscale.md), [Claude Code](../../itens/ai/claude-code.md), [Codex](../../itens/ai/codex.md), [OpenCode](../../itens/ai/opencode.md) e os kits [IA](../../kits/ai.md), [DevOps](../../kits/devops.md), [Rede](../../kits/network.md), [Documentos](../../kits/documents.md) e [Promovaweb](../../kits/promovaweb.md).
- **Pack Promovaweb (`pack`):** atalhos de menu, tema, wallpaper, plugin da barra e extensão de tmux com backup e restauração.
- **Virtualização (`qemu`):** download verificado de ISO Debian, criação de VMs com disco persistente e provisionamento da [edição Remote](../remote/README.md) dentro da VM.
- **Serviço e administração:** contas (`user`), Tailscale (`tailscale`), servidores [Proxmox VE](../../conceitos/proxmox.md) (`proxmox`), projetos [Ansible](../../conceitos/ansible.md) (`ansible`), serviço HTTP com painel web e MCP (`service`, `mcp`, `skill`).

## O que ela recusa

- Arch Linux sem `/usr/share/omarchy`, sistemas fora da família Arch ou arquiteturas que não sejam x64 (exit code 11, `UNSUPPORTED_SYSTEM`). Para Arch puro ou derivados com pacman, use a [edição Linux](../linux/README.md).
- Execução como root (exit code 12, `ROOT`). Use sua conta comum.
- A edição Omarchy não sobrescreve arquivos comuns já existentes em `~/.local/bin` e não possui `migrate`.

## Páginas desta pasta

| Página | O que cobre |
| --- | --- |
| [Instalação](instalacao.md) | Passo a passo numerado com `mise` isolado, `omarchy.exposePhp`, pack Promovaweb e VMs no QEMU. |
| [Configuração](configuracao.md) | `settings.json`, todas as chaves da edição (incluindo `omarchy.exposePhp`), `SETUPVIBE_*`, serviço web e MCP. |
| [Uso diário](uso-diario.md) | Atualização, verificação, remoção de itens/packs/VMs, backup e problemas comuns. |

## Referência completa

Os oito tópicos de referência embutidos no binário (`setupvibe omarchy --skill`) ficam em [omarchy/docs/README.md](../../../omarchy/docs/README.md).

Voltar para [Guias por edição](../README.md) ou para a [documentação principal](../../README.md).
