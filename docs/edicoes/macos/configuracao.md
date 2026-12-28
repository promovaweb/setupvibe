# Configuração da edição macOS

Este guia explica onde fica o `settings.json` no macOS, a ordem de precedência, todas as chaves da edição, as variáveis `SETUPVIBE_*` mais usadas e como configurar o servidor MCP.

## Onde fica o `settings.json` e a precedência

As preferências ficam em `~/.setupvibe/settings.json` (ou em `$SETUPVIBE_HOME/settings.json`). A edição padrão fica em `~/.setupvibe/edition.json` e o cofre cifrado em `~/.setupvibe/credentials.enc`.

Precedência das configurações, da maior para a menor:

1. Option na linha de comando (`--json`, `--no-color`).
2. Variável de ambiente `SETUPVIBE_*` (ou `NO_COLOR=1`).
3. Chave em `~/.setupvibe/settings.json`.
4. Valor padrão do esquema (`SETTINGS_SCHEMA`).

Referência: [arquivos em `~/.setupvibe/`](../../../platforms/macos/docs/configuration.md#arquivos-em-setupvibe).

## Usar `config list`, `get`, `set` e `unset`

```bash
setupvibe macos config path
setupvibe macos config list
setupvibe macos config get tui.palette
setupvibe macos config set tui.theme day
setupvibe macos config set shell.agentAliases false
setupvibe macos config unset tui.theme
```

`config unset` remove a chave do arquivo e restaura o padrão. Referência: [`config list`](../../../platforms/macos/docs/cli.md#bin-config-list), [`config get`](../../../platforms/macos/docs/cli.md#bin-config-get), [`config set`](../../../platforms/macos/docs/cli.md#bin-config-set), [`config unset`](../../../platforms/macos/docs/cli.md#bin-config-unset).

## Chaves de `settings.json`

| Chave | Padrão | O que muda na prática | Referência |
| --- | --- | --- | --- |
| `output.format` | `text` | Define o formato padrão do CLI entre `text` e `json`. | [`settings.json`](../../../platforms/macos/docs/configuration.md#settingsjson) |
| `output.colors` | `true` | Liga ou desliga cores ANSI no terminal (`NO_COLOR=1` sempre desativa). | [`settings.json`](../../../platforms/macos/docs/configuration.md#settingsjson) |
| `tui.initialTab` | `overview` | Define a aba aberta ao iniciar `setupvibe macos tui` (`overview`, `inventory`, `doctor`, `logs`, `tailscale`, `machine`, `about`, `ansible`). | [`settings.json`](../../../platforms/macos/docs/configuration.md#settingsjson) |
| `tui.language` | `pt-BR` | Troca o idioma da TUI entre `pt-BR` e `en` (tecla `L`). | [`settings.json`](../../../platforms/macos/docs/configuration.md#settingsjson) |
| `tui.icons` | `true` | Usa ícones Nerd Font na TUI (`false` troca por símbolos simples). | [`settings.json`](../../../platforms/macos/docs/configuration.md#settingsjson) |
| `tui.mouse` | `true` | Ativa ou desativa mouse na TUI. | [`settings.json`](../../../platforms/macos/docs/configuration.md#settingsjson) |
| `tui.theme` | `night` | Alterna entre `night`, `day` e `terminal`. | [`settings.json`](../../../platforms/macos/docs/configuration.md#settingsjson) |
| `tui.palette` | `marinho` | Seleciona uma das 21 paletas de cor da TUI. | [`settings.json`](../../../platforms/macos/docs/configuration.md#settingsjson) |
| `shell.agentAliases` | `true` | Controla se `shell apply` grava os aliases de agentes (`cco`, `cxo`, `oco`, `cx`, `oc`). | [`settings.json`](../../../platforms/macos/docs/configuration.md#settingsjson) |
| `omarchy.exposePhp` | `true` | Chave do esquema compartilhado; só tem efeito na edição Omarchy. | [`settings.json`](../../../platforms/macos/docs/configuration.md#settingsjson) |
| `service.host` | `0.0.0.0` | Chave do esquema compartilhado; a edição macOS não possui o grupo `service`. | [`settings.json`](../../../platforms/macos/docs/configuration.md#settingsjson) |
| `service.port` | `7373` | Chave do esquema compartilhado; a edição macOS não possui o grupo `service`. | [`settings.json`](../../../platforms/macos/docs/configuration.md#settingsjson) |
| `service.directories` | `""` | Chave do esquema compartilhado; a edição macOS não possui o grupo `service`. | [`settings.json`](../../../platforms/macos/docs/configuration.md#settingsjson) |
| `telemetry.enabled` | `false` | Campo reservado; o SetupVibe não envia telemetria. | [`settings.json`](../../../platforms/macos/docs/configuration.md#settingsjson) |

## Variáveis `SETUPVIBE_*` mais usadas

| Variável | Efeito na edição macOS |
| --- | --- |
| `SETUPVIBE_HOME` | Substitui `~/.setupvibe/` por outro diretório de estado. |
| `SETUPVIBE_CHANNEL` | Define o canal (`stable` ou `beta`) do instalador e do `upgrade`. |
| `SETUPVIBE_VERSION` | Fixa a versão exata no instalador (sem o prefixo `v`). |
| `SETUPVIBE_LANG` | Idioma da documentação embutida (`pt-BR` ou `en`). |
| `SETUPVIBE_PROFILE` | Perfil usado por `auto` (`essencial`, `none`). |
| `SETUPVIBE_ONLY` | Lista de itens separados por vírgula incluídos pelo `auto`. |
| `SETUPVIBE_EXCLUDE` | Lista de itens separados por vírgula excluídos pelo `auto`. |
| `SETUPVIBE_CACHE_DIR` | Cache local de downloads verificados por SHA-256. |
| `SETUPVIBE_CA_FILE` | Certificado CA corporativo para downloads atrás de proxy. |
| `SETUPVIBE_MASTER_KEY` | Chave mestra do cofre cifrado de credenciais. |

A lista completa das 31 variáveis está em [variáveis de ambiente](../../../platforms/macos/docs/configuration.md#variáveis-de-ambiente).

## Serviço web e servidor MCP

A edição macOS não possui o modo serviço (`service`). Para integrar agentes de IA (Claude Code, Codex ou OpenCode) no Mac, use o servidor MCP por stdio:

```bash
setupvibe macos mcp install --dry-run
setupvibe macos mcp install
setupvibe macos mcp --list
```

Referência: [`mcp`](../../../platforms/macos/docs/cli.md#bin-mcp), [`mcp install`](../../../platforms/macos/docs/cli.md#bin-mcp-install), [tools do MCP](../../../platforms/macos/docs/mcp.md).

## Tarefas comuns de configuração

### Trocar o canal de atualizações

1. Confira a versão publicada no canal `beta` sem alterar o binário:

   ```bash
   setupvibe macos upgrade --channel beta --check
   ```

2. Para usar o canal por padrão nas próximas execuções, exporte `SETUPVIBE_CHANNEL=beta` no `~/.zshrc` ou passe `--channel beta` no `upgrade`.

### Ajustar a TUI para tema claro no Mac

1. Defina `tui.theme` como `day` e escolha uma paleta:

   ```bash
   setupvibe macos config set tui.theme day
   setupvibe macos config set tui.palette marinho
   ```

2. Abra `setupvibe macos tui` para conferir o contraste.

### Desativar os aliases de agentes no shell

1. Desligue a chave `shell.agentAliases` e reaplique o bloco gerenciado:

   ```bash
   setupvibe macos config set shell.agentAliases false
   setupvibe macos shell apply --dry-run
   setupvibe macos shell apply
   ```

2. Abra uma nova aba do Terminal para confirmar que os aliases não são mais carregados.

Voltar para [Edição macOS](README.md) ou para a [documentação principal](../../README.md).
