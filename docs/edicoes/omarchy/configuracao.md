# Configuração da edição Omarchy

Este guia explica onde fica o `settings.json` na Omarchy, a precedência, todas as chaves da edição (com destaque para `omarchy.exposePhp`), as variáveis `SETUPVIBE_*` mais usadas e como configurar o serviço web e o MCP.

## Onde fica o `settings.json` e a precedência

As preferências ficam em `~/.setupvibe/settings.json` (ou em `$SETUPVIBE_HOME/settings.json`). O `mise` isolado da edição fica em `~/.setupvibe/omarchy/mise`, sem tocar na configuração do `mise` do Omarchy.

Precedência, da maior para a menor:

1. Option na linha de comando (`--json`, `--port`).
2. Variável de ambiente `SETUPVIBE_*` (ou `NO_COLOR=1`).
3. Chave em `~/.setupvibe/settings.json`.
4. Valor padrão do esquema (`SETTINGS_SCHEMA`).

Referência: [arquivos em `~/.setupvibe/`](../../../omarchy/docs/configuration.md#arquivos-em-setupvibe).

## Usar `config list`, `get`, `set` e `unset`

```bash
setupvibe omarchy config path
setupvibe omarchy config list
setupvibe omarchy config get omarchy.exposePhp
setupvibe omarchy config set omarchy.exposePhp false
setupvibe omarchy config set tui.theme terminal
setupvibe omarchy config unset tui.theme
```

Referência: [`config list`](../../../omarchy/docs/cli.md#bin-config-list), [`config get`](../../../omarchy/docs/cli.md#bin-config-get), [`config set`](../../../omarchy/docs/cli.md#bin-config-set), [`config unset`](../../../omarchy/docs/cli.md#bin-config-unset).

## Chaves de `settings.json`

| Chave | Padrão | O que muda na prática | Referência |
| --- | --- | --- | --- |
| `output.format` | `text` | Define a saída padrão do CLI entre `text` e `json`. | [`settings.json`](../../../omarchy/docs/configuration.md#settingsjson) |
| `output.colors` | `true` | Liga ou desliga cores ANSI na saída (`NO_COLOR=1` sempre desativa). | [`settings.json`](../../../omarchy/docs/configuration.md#settingsjson) |
| `tui.initialTab` | `overview` | Define a aba aberta ao iniciar `setupvibe omarchy tui` (`overview`, `inventory`, `users`, `doctor`, `logs`, `tailscale`, `machine`, `qemu`, `about`, `ansible`). | [`settings.json`](../../../omarchy/docs/configuration.md#settingsjson) |
| `tui.language` | `pt-BR` | Troca o idioma da TUI entre `pt-BR` e `en` (tecla `L`). | [`settings.json`](../../../omarchy/docs/configuration.md#settingsjson) |
| `tui.icons` | `true` | Usa ícones Nerd Font na TUI (`false` troca por símbolos simples). | [`settings.json`](../../../omarchy/docs/configuration.md#settingsjson) |
| `tui.mouse` | `true` | Ativa ou desativa cliques e rolagem do mouse na TUI. | [`settings.json`](../../../omarchy/docs/configuration.md#settingsjson) |
| `tui.theme` | `night` | Alterna entre `night`, `day` e `terminal`. | [`settings.json`](../../../omarchy/docs/configuration.md#settingsjson) |
| `tui.palette` | `marinho` | Seleciona uma das 21 paletas compartilhadas entre a TUI e a interface web. | [`settings.json`](../../../omarchy/docs/configuration.md#settingsjson) |
| `shell.agentAliases` | `true` | Controla se `shell apply` inclui os aliases de agentes (`cco`, `cxo`, `oco`, `cx`, `oc`) no bloco do `~/.bashrc`. | [`settings.json`](../../../omarchy/docs/configuration.md#settingsjson) |
| `omarchy.exposePhp` | `true` | Quando `true`, cria links simbólicos de `php`, `composer` e `laravel` do `mise` isolado em `~/.local/bin`; com `false`, remove esses links para preservar outro PHP no sistema. | [`settings.json`](../../../omarchy/docs/configuration.md#settingsjson) |
| `service.host` | `0.0.0.0` | Endereço de escuta de `service run` (use `127.0.0.1` quando expor só pelo Tailscale). | [`settings.json`](../../../omarchy/docs/configuration.md#settingsjson) |
| `service.port` | `7373` | Porta TCP do serviço HTTP (1 a 65535). | [`settings.json`](../../../omarchy/docs/configuration.md#settingsjson) |
| `service.directories` | `""` | Diretórios absolutos separados por vírgula medidos pelo serviço a cada 10 minutos. | [`settings.json`](../../../omarchy/docs/configuration.md#settingsjson) |
| `telemetry.enabled` | `false` | Campo reservado; o SetupVibe não envia telemetria. | [`settings.json`](../../../omarchy/docs/configuration.md#settingsjson) |

## Variáveis `SETUPVIBE_*` mais usadas

| Variável | Efeito na edição Omarchy |
| --- | --- |
| `SETUPVIBE_HOME` | Substitui `~/.setupvibe/` por outro diretório de estado. |
| `SETUPVIBE_CHANNEL` | Define o canal (`stable` ou `beta`) do instalador e do `upgrade`. |
| `SETUPVIBE_VERSION` | Fixa a versão exata no instalador (sem o prefixo `v`). |
| `SETUPVIBE_LANG` | Idioma da documentação embutida (`pt-BR` ou `en`). |
| `SETUPVIBE_PROFILE` | Perfil usado por `auto` (`essencial`, `remoto`, `none`). |
| `SETUPVIBE_ONLY` | Itens separados por vírgula incluídos pelo `auto`. |
| `SETUPVIBE_EXCLUDE` | Itens separados por vírgula excluídos pelo `auto`. |
| `SETUPVIBE_CACHE_DIR` | Cache local de downloads verificados por SHA-256. |
| `SETUPVIBE_CA_FILE` | Certificado CA corporativo para downloads HTTPS. |
| `SETUPVIBE_MASTER_KEY` | Chave mestra do cofre cifrado de credenciais. |

A lista completa das 31 variáveis está em [variáveis de ambiente](../../../omarchy/docs/configuration.md#variáveis-de-ambiente).

## Serviço web e servidor MCP

A edição Omarchy inclui o modo serviço (`service`) e o servidor MCP por stdio e por HTTP.

```bash
setupvibe omarchy service install --dry-run
setupvibe omarchy service status
setupvibe omarchy tailscale panel on --dry-run
setupvibe omarchy mcp install --dry-run
```

Referência: [`service install`](../../../omarchy/docs/cli.md#bin-service-install), [`tailscale panel on`](../../../omarchy/docs/cli.md#bin-tailscale-panel-on), [`mcp install`](../../../omarchy/docs/cli.md#bin-mcp-install), [conta e permissões do serviço](../../../omarchy/docs/configuration.md#conta-e-permissões-do-serviço), [tools do MCP](../../../omarchy/docs/mcp.md).

## Tarefas comuns de configuração

### Ligar e desligar o PHP do SetupVibe na Omarchy

1. Para desligar a exposição do PHP isolado e manter o PHP do sistema no `PATH`:

   ```bash
   setupvibe omarchy config set omarchy.exposePhp false
   setupvibe omarchy install php
   setupvibe omarchy install laravel-installer
   ```

2. Para voltar a expor `php`, `composer` e `laravel` em `~/.local/bin`:

   ```bash
   setupvibe omarchy config set omarchy.exposePhp true
   setupvibe omarchy install php
   setupvibe omarchy install laravel-installer
   ```

3. Confirme qual binário responde com `which php` e `setupvibe omarchy doctor`.

### Mudar o tema da TUI para acompanhar o terminal do Omarchy

1. Ative o tema `terminal`, que usa as cores do tema ativo no Omarchy:

   ```bash
   setupvibe omarchy config set tui.theme terminal
   ```

2. Abra `setupvibe omarchy tui` para conferir.

### Configurar o serviço web apenas na rede local ou Tailscale

1. Restrinja o host ao loopback e instale o serviço:

   ```bash
   setupvibe omarchy config set service.host 127.0.0.1
   setupvibe omarchy config set service.port 7373
   setupvibe omarchy service install --dry-run
   setupvibe omarchy service install
   ```

2. Abra a URL impressa por `setupvibe omarchy service url` (ou publique com `setupvibe omarchy tailscale panel on`) e cadastre o PIN de 6 dígitos usando o código inicial exibido no log.

Voltar para [Edição Omarchy](README.md) ou para a [documentação principal](../../README.md).
