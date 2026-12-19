# Configuração da edição Windows

Este guia explica onde fica o `settings.json` no Windows, a ordem de precedência, todas as chaves da edição, as variáveis `SETUPVIBE_*` mais usadas e como configurar o servidor MCP.

## Onde fica o `settings.json` e a precedência

No Windows, as preferências ficam em `%USERPROFILE%\.setupvibe\settings.json` (ou em `$env:SETUPVIBE_HOME\settings.json`). A edição salva fica em `%USERPROFILE%\.setupvibe\edition.json` e o cofre cifrado em `%USERPROFILE%\.setupvibe\credentials.enc`.

Precedência, da maior para a menor:

1. Option na linha de comando (`--json`, `--no-color`).
2. Variável de ambiente `SETUPVIBE_*` (ou `NO_COLOR=1`).
3. Chave em `%USERPROFILE%\.setupvibe\settings.json`.
4. Valor padrão do esquema (`SETTINGS_SCHEMA`).

Referência: [arquivos em `~/.setupvibe/`](../../../platforms/windows/docs/configuration.md#arquivos-em-setupvibe).

## Usar `config list`, `get`, `set` e `unset`

```powershell
setupvibe windows config path
setupvibe windows config list
setupvibe windows config get tui.theme
setupvibe windows config set tui.theme day
setupvibe windows config set tui.icons false
setupvibe windows config unset tui.theme
```

Referência: [`config list`](../../../platforms/windows/docs/cli.md#bin-config-list), [`config get`](../../../platforms/windows/docs/cli.md#bin-config-get), [`config set`](../../../platforms/windows/docs/cli.md#bin-config-set), [`config unset`](../../../platforms/windows/docs/cli.md#bin-config-unset).

## Chaves de `settings.json`

| Chave | Padrão | O que muda na prática | Referência |
| --- | --- | --- | --- |
| `output.format` | `text` | Define a saída padrão do CLI entre `text` e `json`. | [`settings.json`](../../../platforms/windows/docs/configuration.md#settingsjson) |
| `output.colors` | `true` | Liga ou desliga cores ANSI no PowerShell (`NO_COLOR=1` sempre desativa). | [`settings.json`](../../../platforms/windows/docs/configuration.md#settingsjson) |
| `tui.initialTab` | `overview` | Define a aba aberta ao iniciar `setupvibe windows tui` (`overview`, `inventory`, `doctor`, `logs`, `tailscale`, `machine`, `about`, `wsl`). | [`settings.json`](../../../platforms/windows/docs/configuration.md#settingsjson) |
| `tui.language` | `pt-BR` | Troca o idioma da TUI entre `pt-BR` e `en` (tecla `L`). | [`settings.json`](../../../platforms/windows/docs/configuration.md#settingsjson) |
| `tui.icons` | `true` | Usa ícones Nerd Font na TUI (`false` troca por símbolos simples quando a fonte do terminal não tem ícones). | [`settings.json`](../../../platforms/windows/docs/configuration.md#settingsjson) |
| `tui.mouse` | `true` | Ativa ou desativa cliques e rolagem do mouse na TUI. | [`settings.json`](../../../platforms/windows/docs/configuration.md#settingsjson) |
| `tui.theme` | `night` | Alterna entre `night`, `day` e `terminal`. | [`settings.json`](../../../platforms/windows/docs/configuration.md#settingsjson) |
| `tui.palette` | `marinho` | Seleciona uma das 21 paletas de cor da TUI. | [`settings.json`](../../../platforms/windows/docs/configuration.md#settingsjson) |
| `shell.agentAliases` | `true` | Chave do esquema compartilhado; a edição Windows não possui o grupo `shell`. | [`settings.json`](../../../platforms/windows/docs/configuration.md#settingsjson) |
| `omarchy.exposePhp` | `true` | Chave do esquema compartilhado; só tem efeito na edição Omarchy. | [`settings.json`](../../../platforms/windows/docs/configuration.md#settingsjson) |
| `service.host` | `0.0.0.0` | Chave do esquema compartilhado; a edição Windows não possui o grupo `service`. | [`settings.json`](../../../platforms/windows/docs/configuration.md#settingsjson) |
| `service.port` | `7373` | Chave do esquema compartilhado; a edição Windows não possui o grupo `service`. | [`settings.json`](../../../platforms/windows/docs/configuration.md#settingsjson) |
| `service.directories` | `""` | Chave do esquema compartilhado; a edição Windows não possui o grupo `service`. | [`settings.json`](../../../platforms/windows/docs/configuration.md#settingsjson) |
| `telemetry.enabled` | `false` | Campo reservado; o SetupVibe não envia telemetria. | [`settings.json`](../../../platforms/windows/docs/configuration.md#settingsjson) |

## Variáveis `SETUPVIBE_*` mais usadas

| Variável | Efeito na edição Windows |
| --- | --- |
| `SETUPVIBE_HOME` | Troca `%USERPROFILE%\.setupvibe\` por outra pasta de estado. |
| `SETUPVIBE_CHANNEL` | Define o canal (`stable` ou `beta`) do `install.ps1` e do `upgrade`. |
| `SETUPVIBE_VERSION` | Fixa a versão exata no instalador (sem o prefixo `v`). |
| `SETUPVIBE_INSTALL_DRY_RUN` | Com `1`, faz `install.ps1` imprimir o plano sem gravar o executável. |
| `SETUPVIBE_LANG` | Idioma da documentação embutida (`pt-BR` ou `en`). |
| `SETUPVIBE_ONLY` | Lista de itens separados por vírgula incluídos pelo `auto`. |
| `SETUPVIBE_EXCLUDE` | Lista de itens separados por vírgula excluídos pelo `auto`. |
| `SETUPVIBE_CACHE_DIR` | Cache local de downloads verificados por SHA-256. |
| `SETUPVIBE_CA_FILE` | Certificado CA corporativo para downloads atrás de proxy. |
| `SETUPVIBE_MASTER_KEY` | Chave mestra do cofre cifrado de credenciais. |

A lista completa das 29 variáveis está em [variáveis de ambiente](../../../platforms/windows/docs/configuration.md#variáveis-de-ambiente).

## Serviço web e servidor MCP

A edição Windows não possui o modo serviço (`service`). Para conectar agentes de IA (Claude Code, Codex ou OpenCode) no Windows, use o servidor MCP por stdio:

```powershell
setupvibe windows mcp install --dry-run
setupvibe windows mcp install
setupvibe windows mcp --list
```

Referência: [`mcp`](../../../platforms/windows/docs/cli.md#bin-mcp), [`mcp install`](../../../platforms/windows/docs/cli.md#bin-mcp-install), [tools do MCP](../../../platforms/windows/docs/mcp.md).

## Tarefas comuns de configuração

### Trocar o canal de atualizações no PowerShell

1. Confira a versão disponível no canal `beta`:

   ```powershell
   setupvibe windows upgrade --channel beta --check
   ```

2. Para usar o canal no instalador ou em uma sessão do PowerShell, defina `$env:SETUPVIBE_CHANNEL = 'beta'`.

### Abrir a TUI diretamente na tela de distros WSL

1. Defina `tui.initialTab` como `wsl`:

   ```powershell
   setupvibe windows config set tui.initialTab wsl
   ```

2. Abra `setupvibe windows tui` para ir direto à lista de distros.

### Desativar ícones Nerd Font no PowerShell clássico

1. Se os ícones aparecerem como quadrados na fonte atual do terminal, troque para símbolos simples e tema do terminal:

   ```powershell
   setupvibe windows config set tui.icons false
   setupvibe windows config set tui.theme terminal
   ```

2. Reabra `setupvibe windows tui`.

Voltar para [Edição Windows](README.md) ou para a [documentação principal](../../README.md).
