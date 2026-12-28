# Edição macOS

A edição `macos` prepara um Mac com Intel ou Apple Silicon para desenvolvimento local, adotando Command Line Tools e Homebrew e gerenciando linguagens pelo `mise`, shell Zsh, chaves SSH e ferramentas de terminal na conta da sessão.

## Para quem é e sistemas aceitos

- Quem desenvolve diretamente no próprio Mac.
- Sistemas aceitos: macOS 12 (Monterey) ou mais recente, em arquiteturas Intel (`x64`) e Apple Silicon (`arm64`).

## O que ela instala e administra

O catálogo do macOS reúne 86 itens organizados em 12 kits:

- **Base e shell:** [mise](../../itens/system/mise.md), [Git](../../itens/system/git.md), [Zsh](../../itens/shell/zsh.md), [Starship](../../itens/shell/starship.md), [tmux](../../itens/shell/tmux.md) e [kit Base](../../kits/base.md).
- **Linguagens e frameworks:** [Node.js](../../itens/languages/node.md), [PHP](../../itens/languages/php.md), [Composer](../../itens/languages/composer.md), [Laravel CLI](../../itens/languages/laravel-installer.md), [Python](../../itens/languages/python.md), [Go](../../itens/languages/go.md), [Rust](../../itens/languages/rust.md), [Ruby](../../itens/languages/ruby.md) e os kits [Laravel PHP](../../kits/laravel-php.md), [Laravel Go](../../kits/laravel-go.md), [Laravel Rust](../../kits/laravel-rust.md), [JavaScript](../../kits/javascript.md), [Python](../../kits/python.md), [Go](../../kits/go.md), [Rust](../../kits/rust.md) e [Ruby](../../kits/ruby.md).
- **Agentes, rede e utilitários:** [Tailscale](../../itens/network/tailscale.md), [Claude Code](../../itens/ai/claude-code.md), [Codex](../../itens/ai/codex.md), [OpenCode](../../itens/ai/opencode.md) e os kits [IA](../../kits/ai.md), [DevOps](../../kits/devops.md), [Rede](../../kits/network.md), [Documentos](../../kits/documents.md) e [Promovaweb](../../kits/promovaweb.md).
- **Acesso a servidores:** projetos [Ansible](../../conceitos/ansible.md) (`ansible`), geração e teste de chaves SSH (`ssh key create`, `ssh copy-id`, `ssh test`) e integração MCP por stdio (`mcp`, `skill`).

## O que ela recusa

- Qualquer sistema fora do macOS 12+ (exit code 11, `UNSUPPORTED_SYSTEM`). No Linux com tela, use a [edição Linux](../linux/README.md); em VPS Linux, a [edição Remote](../remote/README.md); no Windows, a [edição Windows](../windows/README.md).
- Execução como root (exit code 12, `ROOT`). Use a conta comum da sessão.
- Etapas que exigem elevação sem `--allow-elevation` (exit code 13).
- A edição macOS não tem serviço web (`service`) nem criação de contas Linux (`user`).

## Páginas desta pasta

| Página | O que cobre |
| --- | --- |
| [Instalação](instalacao.md) | Passo a passo numerado com Command Line Tools, Homebrew, `mise` e shell no Mac. |
| [Configuração](configuracao.md) | `settings.json`, todas as chaves da edição, variáveis `SETUPVIBE_*` e servidor MCP. |
| [Uso diário](uso-diario.md) | Atualização, verificação, remoção, backup, migração e problemas comuns. |

## Referência completa

Os oito tópicos de referência embutidos no binário (`setupvibe macos --skill`) ficam em [platforms/macos/docs/README.md](../../../platforms/macos/docs/README.md).

Voltar para [Guias por edição](../README.md) ou para a [documentação principal](../../README.md).
