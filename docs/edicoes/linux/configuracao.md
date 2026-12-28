# Configuração da edição Linux

Este guia mostra onde fica o `settings.json` na edição Linux, a precedência, todas as chaves da edição, as variáveis `SETUPVIBE_*` mais usadas e como configurar o serviço web e o servidor MCP.

## Onde fica o `settings.json` e a precedência

As preferências ficam em `~/.setupvibe/settings.json` (ou em `$SETUPVIBE_HOME/settings.json`). A edição salva fica em `~/.setupvibe/edition.json` e o cofre cifrado em `~/.setupvibe/credentials.enc`.

Precedência, da maior para a menor:

1. Option na linha de comando (`--json`, `--port`).
2. Variável de ambiente `SETUPVIBE_*` (ou `NO_COLOR=1`).
3. Chave em `~/.setupvibe/settings.json`.
4. Valor padrão do esquema (`SETTINGS_SCHEMA`).

Referência: [arquivos em `~/.setupvibe/`](../../../linux/docs/configuration.md#arquivos-em-setupvibe).

## Usar `config list`, `get`, `set` e `unset`

```bash
setupvibe linux config path
setupvibe linux config list
setupvibe linux config get tui.theme
setupvibe linux config set tui.theme terminal
setupvibe linux config set service.host 127.0.0.1
setupvibe linux config unset service.host
```

Referência: [`config list`](../../../linux/docs/cli.md#bin-config-list), [`config get`](../../../linux/docs/cli.md#bin-config-get), [`config set`](../../../linux/docs/cli.md#bin-config-set), [`config unset`](../../../linux/docs/cli.md#bin-config-unset).

## Chaves de `settings.json`

| Chave | Padrão | O que muda na prática | Referência |
| --- | --- | --- | --- |
| `output.format` | `text` | Define a saída padrão do CLI entre `text` e `json`. | [`settings.json`](../../../linux/docs/configuration.md#settingsjson) |
| `output.colors` | `true` | Liga ou desliga cores ANSI na saída (`NO_COLOR=1` sempre desativa). | [`settings.json`](../../../linux/docs/configuration.md#settingsjson) |
| `tui.initialTab` | `overview` | Define a aba aberta ao iniciar `setupvibe linux tui` (`overview`, `inventory`, `users`, `doctor`, `logs`, `tailscale`, `machine`, `about`, `ansible`). | [`settings.json`](../../../linux/docs/configuration.md#settingsjson) |
| `tui.language` | `pt-BR` | Troca o idioma da TUI entre `pt-BR` e `en` (tecla `L`). | [`settings.json`](../../../linux/docs/configuration.md#settingsjson) |
| `tui.icons` | `true` | Usa ícones Nerd Font na TUI (`false` troca por símbolos simples). | [`settings.json`](../../../linux/docs/configuration.md#settingsjson) |
| `tui.mouse` | `true` | Ativa ou desativa cliques e rolagem do mouse na TUI. | [`settings.json`](../../../linux/docs/configuration.md#settingsjson) |
| `tui.theme` | `night` | Alterna entre `night`, `day` e `terminal`. | [`settings.json`](../../../linux/docs/configuration.md#settingsjson) |
| `tui.palette` | `marinho` | Seleciona uma das 21 paletas compartilhadas entre a TUI e a interface web. | [`settings.json`](../../../linux/docs/configuration.md#settingsjson) |
| `shell.agentAliases` | `true` | Controla se `shell apply` grava os aliases de agentes (`cco`, `cxo`, `oco`, `cx`, `oc`). | [`settings.json`](../../../linux/docs/configuration.md#settingsjson) |
| `omarchy.exposePhp` | `true` | Chave do esquema compartilhado; só tem efeito na edição Omarchy. | [`settings.json`](../../../linux/docs/configuration.md#settingsjson) |
| `service.host` | `0.0.0.0` | Endereço de escuta de `service run`. Use `127.0.0.1` quando expor só localmente ou pelo Tailscale. | [`settings.json`](../../../linux/docs/configuration.md#settingsjson) |
| `service.port` | `7373` | Porta TCP usada pelo serviço HTTP (1 a 65535). | [`settings.json`](../../../linux/docs/configuration.md#settingsjson) |
| `service.directories` | `""` | Diretórios absolutos separados por vírgula medidos pelo serviço a cada 10 minutos. | [`settings.json`](../../../linux/docs/configuration.md#settingsjson) |
| `telemetry.enabled` | `false` | Campo reservado; o SetupVibe não envia telemetria. | [`settings.json`](../../../linux/docs/configuration.md#settingsjson) |

## Variáveis `SETUPVIBE_*` mais usadas

| Variável | Efeito na edição Linux |
| --- | --- |
| `SETUPVIBE_HOME` | Substitui `~/.setupvibe/` por outro diretório de estado. |
| `SETUPVIBE_CHANNEL` | Define o canal (`stable` ou `beta`) do instalador e do `upgrade`. |
| `SETUPVIBE_VERSION` | Fixa a versão exata no instalador (sem o prefixo `v`). |
| `SETUPVIBE_LANG` | Idioma da documentação embutida (`pt-BR` ou `en`). |
| `SETUPVIBE_PROFILE` | Perfil usado por `auto` (`essencial`, `none`). |
| `SETUPVIBE_ONLY` | Itens separados por vírgula incluídos pelo `auto`. |
| `SETUPVIBE_EXCLUDE` | Itens separados por vírgula excluídos pelo `auto`. |
| `SETUPVIBE_CACHE_DIR` | Cache local de downloads verificados por SHA-256. |
| `SETUPVIBE_CA_FILE` | Certificado CA corporativo para downloads HTTPS. |
| `SETUPVIBE_MASTER_KEY` | Chave mestra do cofre cifrado de credenciais. |

A lista completa das 31 variáveis está em [variáveis de ambiente](../../../linux/docs/configuration.md#variáveis-de-ambiente).

## Serviço web e servidor MCP

A edição Linux inclui o modo serviço (`service`) e o servidor MCP por stdio e por HTTP.

```bash
setupvibe linux service install --dry-run
setupvibe linux service status
setupvibe linux tailscale panel on --dry-run
setupvibe linux mcp install --dry-run
```

Referência: [`service install`](../../../linux/docs/cli.md#bin-service-install), [`tailscale panel on`](../../../linux/docs/cli.md#bin-tailscale-panel-on), [`mcp install`](../../../linux/docs/cli.md#bin-mcp-install), [conta e permissões do serviço](../../../linux/docs/configuration.md#conta-e-permissões-do-serviço), [tools do MCP](../../../linux/docs/mcp.md).

## Tarefas comuns de configuração

### Trocar o canal de atualizações

1. Consulte a versão no canal `beta`:

   ```bash
   setupvibe linux upgrade --channel beta --check
   ```

2. Exporte `SETUPVIBE_CHANNEL=beta` no shell ou passe `--channel beta` ao rodar `upgrade`.

### Mudar tema e paleta da TUI

1. Escolha o brilho (`night`, `day` ou `terminal`) e a paleta:

   ```bash
   setupvibe linux config set tui.theme terminal
   setupvibe linux config set tui.palette marinho
   ```

2. Abra `setupvibe linux tui` para conferir.

### Configurar o serviço web apenas em localhost com PIN

1. Restrinja o host ao loopback e instale a unidade systemd:

   ```bash
   setupvibe linux config set service.host 127.0.0.1
   setupvibe linux config set service.port 7373
   setupvibe linux service install --dry-run
   setupvibe linux service install
   ```

2. Consulte o endereço em `setupvibe linux service url`, crie o PIN de 6 dígitos na interface web usando o código de setup exibido na primeira subida e, se quiser acessar de outro dispositivo, publique com `setupvibe linux tailscale panel on`.

Voltar para [Edição Linux](README.md) ou para a [documentação principal](../../README.md).
