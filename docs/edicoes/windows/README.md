# Edição Windows

A edição `windows` prepara o Windows 11 com o kit nativo do SetupVibe para trabalhar no próprio Windows, gerenciar chaves SSH e instalar as CLIs da Promovaweb com suporte nativo.

## Para quem é e sistemas aceitos

- Quem usa Windows 11 no dia a dia e quer um kit nativo enxuto com WinGet e PowerShell.
- Sistemas aceitos: Windows 11 cliente x64, build 22621 ou mais recente.

## O que ela instala e administra

O catálogo nativo do Windows reúne 17 itens (sem kits de stack Linux, que ficam dentro do Debian pela [edição WSL](../wsl/README.md) e pela [edição Remote](../remote/README.md)):

- **Base e terminal nativo:** [Windows Essentials](../../itens/terminal/windows-essentials.md), [PowerShell](../../itens/system/powershell.md), [OpenSSH Client](../../itens/system/openssh-client.md), [Git](../../itens/system/git.md) e [WSL](../../itens/system/wsl.md).
- **Runtime e rede:** [Node.js](../../itens/languages/node.md), [TypeScript](../../itens/languages/typescript.md) e [Tailscale](../../itens/network/tailscale.md).
- **CLIs da Promovaweb:** [ClickUpfy](../../itens/promovaweb/clickupfy.md), [Specsfy](../../itens/promovaweb/specsfy.md), [Astrofy](../../itens/promovaweb/astrofy.md), [Designfy](../../itens/promovaweb/designfy.md), [Discordfy](../../itens/promovaweb/discordfy.md), [Ebookfy](../../itens/promovaweb/ebookfy.md), [Inboundfy](../../itens/promovaweb/inboundfy.md), [MVPFy](../../itens/promovaweb/mvpfy.md) e [Pagespeedfy](../../itens/promovaweb/pagespeedfy.md).
- **Acesso e diagnóstico:** chaves SSH (`ssh`), reparo do Windows com DISM/SFC (`doctor --repair-windows`), tela de distros WSL na TUI e servidor MCP por stdio (`mcp`, `skill`).

## O que ela recusa

- Windows Server, Windows 32 bits, Windows on ARM e builds anteriores à 22621 (exit code 11, `UNSUPPORTED_SYSTEM`).
- Linux e macOS (exit code 11, `UNSUPPORTED_SYSTEM`). Use a [edição Linux](../linux/README.md), a [edição Remote](../remote/README.md) ou a [edição macOS](../macos/README.md).
- Etapas que exigem administrador sem `--allow-elevation` (exit code 13).
- `update` e `remove` ainda não existem no catálogo do Windows (exit code 11, indicando o provedor de onde o item veio: WinGet, Chocolatey, capability do Windows ou npm).
- A edição Windows não possui os grupos `bundle`, `shell`, `service` nem `user`.

## Páginas desta pasta

| Página | O que cobre |
| --- | --- |
| [Instalação](instalacao.md) | Passo a passo numerado no PowerShell com `install.ps1`, WinGet, `--allow-elevation` e `PATH`. |
| [Configuração](configuracao.md) | `settings.json`, todas as chaves da edição, variáveis `SETUPVIBE_*` e servidor MCP. |
| [Uso diário](uso-diario.md) | Atualização do binário, verificação, reparo do Windows, limites de remoção e problemas comuns. |

## Referência completa

Os oito tópicos de referência embutidos no binário (`setupvibe windows --skill`) ficam em [platforms/windows/docs/README.md](../../../platforms/windows/docs/README.md).

Voltar para [Guias por edição](../README.md) ou para a [documentação principal](../../README.md).
