# Edição WSL

A edição `wsl` roda no host Windows 11 pelo PowerShell para habilitar o WSL 2, criar ou adotar distros Debian, gerenciar o ciclo de vida delas e provisionar a [edição Remote](../remote/README.md) dentro da distro.

## Para quem é e sistemas aceitos

- Quem trabalha no Windows 11 e quer um ambiente Linux completo dentro de uma distro Debian no WSL 2.
- Sistemas aceitos: Windows 11 cliente x64, build 22621 ou mais recente, com virtualização habilitada no firmware.

## O que ela instala e administra

O catálogo da edição `wsl` tem 1 item no host Windows ([WSL](../../itens/system/wsl.md)) e nenhum kit de stack Linux (os 12 kits Linux entram dentro do Debian pela [edição Remote](../remote/README.md)):

- **Base WSL 2:** habilita os recursos do Windows e cria ou adota a distro `Debian` (`init`).
- **Ciclo de vida de distros:** listar, criar, iniciar, parar, abrir shell, exportar para `.tar`, importar e remover distros (`distro list`, `distro install`, `distro start`, `distro stop`, `distro shell`, `distro export`, `distro import`, `distro remove`).
- **Provisionamento da Remote:** `distro provision` confere que o convidado é Debian 12 ou 13, instala `/usr/local/bin/setupvibe` na mesma versão do host e roda `setupvibe remote init`.
- **Diagnóstico e agentes:** `doctor`, `check`, TUI de 6 módulos (Logs, Tailscale, Sistema, Sobre, WSL e Ansible) e servidor MCP por stdio (`mcp`).

## O que ela recusa

- Windows Server, Windows 32 bits, Windows on ARM, builds anteriores à 22621, Linux e macOS (exit code 11, `UNSUPPORTED_SYSTEM`).
- Commands do stack Linux (`auto`, `install`, `update`, `remove`, `skill`, `shell`, `user`): saem com exit code 2 (`USAGE`) e indicam o `setupvibe remote <command>` correspondente dentro da distro.
- `distro provision` em distros que não sejam Debian 12 ou 13 em x64 ou arm64 (exit code 11).
- A edição `wsl` não possui o modo serviço (`service`). Para o kit nativo do Windows (Git, Node.js, PowerShell), use a [edição Windows](../windows/README.md).

## Páginas desta pasta

| Página | O que cobre |
| --- | --- |
| [Instalação](instalacao.md) | Passo a passo numerado para habilitar o WSL 2, criar o Debian, provisionar a Remote e conferir o ambiente. |
| [Configuração](configuracao.md) | `settings.json`, estado em `~/.setupvibe/editions/wsl/`, todas as chaves da edição, variáveis `SETUPVIBE_*` e MCP. |
| [Uso diário](uso-diario.md) | Atualização do binário, gestão de distros, exportação/importação e problemas comuns. |

## Referência completa

Os oito tópicos de referência embutidos no binário (`setupvibe wsl --skill`) ficam em [platforms/wsl/docs/README.md](../../../platforms/wsl/docs/README.md).

Voltar para [Guias por edição](../README.md) ou para a [documentação principal](../../README.md).
