# Configuração da edição WSL

Este guia mostra onde ficam `settings.json` e o estado da edição WSL, a precedência, todas as chaves da edição, as variáveis `SETUPVIBE_*` mais usadas e como configurar o servidor MCP no host Windows.

## Onde fica o `settings.json` e a precedência

As preferências compartilhadas ficam em `%USERPROFILE%\.setupvibe\settings.json` (ou em `$env:SETUPVIBE_HOME\settings.json`). A edição `wsl` guarda seu estado próprio de distros em `%USERPROFILE%\.setupvibe\editions\wsl\`, separado das demais edições.

Precedência, da maior para a menor:

1. Option passada na linha de comando (`--json`, `--no-color`).
2. Variável de ambiente `SETUPVIBE_*` (ou `NO_COLOR=1`).
3. Chave gravada em `%USERPROFILE%\.setupvibe\settings.json`.
4. Valor padrão do esquema (`SETTINGS_SCHEMA`).

Referência: [arquivos em `~/.setupvibe/`](../../../platforms/wsl/docs/configuration.md#arquivos-em-setupvibe).

## Usar `config list`, `get`, `set` e `unset`

```powershell
setupvibe wsl config path
setupvibe wsl config list
setupvibe wsl config get tui.initialTab
setupvibe wsl config set tui.initialTab wsl
setupvibe wsl config set tui.theme terminal
setupvibe wsl config unset tui.theme
```

Referência: [`config list`](../../../platforms/wsl/docs/cli.md#bin-config-list), [`config get`](../../../platforms/wsl/docs/cli.md#bin-config-get), [`config set`](../../../platforms/wsl/docs/cli.md#bin-config-set), [`config unset`](../../../platforms/wsl/docs/cli.md#bin-config-unset).

## Chaves de `settings.json`

| Chave | Padrão | O que muda na prática | Referência |
| --- | --- | --- | --- |
| `output.format` | `text` | Define a saída padrão do CLI entre `text` e `json`. | [`settings.json`](../../../platforms/wsl/docs/configuration.md#settingsjson) |
| `output.colors` | `true` | Liga ou desliga cores ANSI no PowerShell (`NO_COLOR=1` sempre desativa). | [`settings.json`](../../../platforms/wsl/docs/configuration.md#settingsjson) |
| `tui.initialTab` | `overview` | Define a aba aberta ao iniciar `setupvibe wsl tui` (na `wsl`, aceita `overview`, `logs`, `tailscale`, `machine`, `about`, `wsl` e `ansible`). | [`settings.json`](../../../platforms/wsl/docs/configuration.md#settingsjson) |
| `tui.language` | `pt-BR` | Troca o idioma da TUI entre `pt-BR` e `en` (tecla `L`). | [`settings.json`](../../../platforms/wsl/docs/configuration.md#settingsjson) |
| `tui.icons` | `true` | Usa ícones Nerd Font na TUI (`false` troca por símbolos simples). | [`settings.json`](../../../platforms/wsl/docs/configuration.md#settingsjson) |
| `tui.mouse` | `true` | Ativa ou desativa cliques e rolagem do mouse na TUI. | [`settings.json`](../../../platforms/wsl/docs/configuration.md#settingsjson) |
| `tui.theme` | `night` | Alterna entre `night`, `day` e `terminal`. | [`settings.json`](../../../platforms/wsl/docs/configuration.md#settingsjson) |
| `tui.palette` | `marinho` | Seleciona uma das 21 paletas de cor da TUI. | [`settings.json`](../../../platforms/wsl/docs/configuration.md#settingsjson) |
| `shell.agentAliases` | `true` | Chave do esquema compartilhado; configure os aliases dentro da distro com `setupvibe remote`. | [`settings.json`](../../../platforms/wsl/docs/configuration.md#settingsjson) |
| `omarchy.exposePhp` | `true` | Chave do esquema compartilhado; só tem efeito na edição Omarchy. | [`settings.json`](../../../platforms/wsl/docs/configuration.md#settingsjson) |
| `service.host` | `0.0.0.0` | Chave do esquema compartilhado; a edição `wsl` não possui o grupo `service`. | [`settings.json`](../../../platforms/wsl/docs/configuration.md#settingsjson) |
| `service.port` | `7373` | Chave do esquema compartilhado; a edição `wsl` não possui o grupo `service`. | [`settings.json`](../../../platforms/wsl/docs/configuration.md#settingsjson) |
| `service.directories` | `""` | Chave do esquema compartilhado; a edição `wsl` não possui o grupo `service`. | [`settings.json`](../../../platforms/wsl/docs/configuration.md#settingsjson) |
| `telemetry.enabled` | `false` | Campo reservado; o SetupVibe não envia telemetria. | [`settings.json`](../../../platforms/wsl/docs/configuration.md#settingsjson) |

## Variáveis `SETUPVIBE_*` mais usadas

| Variável | Efeito na edição WSL |
| --- | --- |
| `SETUPVIBE_HOME` | Troca `%USERPROFILE%\.setupvibe\` por outra pasta de estado. |
| `SETUPVIBE_EDITION` | Define a edição no instalador (`wsl`). |
| `SETUPVIBE_CHANNEL` | Define o canal (`stable` ou `beta`) do instalador e do `upgrade`. |
| `SETUPVIBE_VERSION` | Fixa a versão exata no instalador (sem o prefixo `v`). |
| `SETUPVIBE_INSTALL_DRY_RUN` | Com `1`, faz `install.ps1` mostrar o plano sem gravar o binário. |
| `SETUPVIBE_LANG` | Idioma da documentação embutida (`pt-BR` ou `en`). |
| `SETUPVIBE_CACHE_DIR` | Cache local de downloads verificados por SHA-256. |
| `SETUPVIBE_CA_FILE` | Certificado CA corporativo para downloads atrás de proxy. |
| `SETUPVIBE_ICONS` | Sobrescreve o uso de ícones Nerd Font na TUI. |
| `SETUPVIBE_MASTER_KEY` | Chave mestra do cofre cifrado de credenciais. |

A lista completa das 15 variáveis está em [variáveis de ambiente](../../../platforms/wsl/docs/configuration.md#variáveis-de-ambiente).

## Serviço web e servidor MCP

A edição `wsl` não possui o modo serviço (`service`). Para expor o serviço web do ambiente Linux, configure-o dentro da distro Debian pela [configuração da Remote](../remote/configuracao.md). No host Windows, conecte agentes de IA pelo servidor MCP por stdio:

```powershell
setupvibe wsl mcp install --dry-run
setupvibe wsl mcp install
setupvibe wsl mcp --list
```

Referência: [`mcp`](../../../platforms/wsl/docs/cli.md#bin-mcp), [`mcp install`](../../../platforms/wsl/docs/cli.md#bin-mcp-install), [tools do MCP](../../../platforms/wsl/docs/mcp.md).

## Tarefas comuns de configuração

### Abrir a TUI diretamente na lista de distros

1. Defina `tui.initialTab` como `wsl`:

   ```powershell
   setupvibe wsl config set tui.initialTab wsl
   ```

2. Rode `setupvibe wsl tui` para ir direto ao painel de distros.

### Trocar o canal de atualizações do binário

1. Confira a versão no canal `beta`:

   ```powershell
   setupvibe wsl upgrade --channel beta --check
   ```

2. Para instalar ou atualizar pelo canal `beta`, defina `$env:SETUPVIBE_CHANNEL = 'beta'` ou passe `--channel beta` no `upgrade`.

### Ajustar tema e idioma da TUI

1. Troque o idioma ou o brilho pelo `config set`:

   ```powershell
   setupvibe wsl config set tui.language en
   setupvibe wsl config set tui.theme day
   ```

2. Reabra `setupvibe wsl tui` (ou pressione `L` dentro da TUI para alternar o idioma).

Voltar para [Edição WSL](README.md) ou para a [documentação principal](../../README.md).
