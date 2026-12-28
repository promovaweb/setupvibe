# Configuração da edição Server

Este guia mostra onde fica o `settings.json` na edição Server, a precedência, todas as chaves da edição, as variáveis `SETUPVIBE_*` mais usadas (incluindo automação de Swarm) e como configurar o serviço web e o MCP.

## Onde fica o `settings.json` e a precedência

As preferências ficam em `~/.setupvibe/settings.json` da conta que executa o binário (ou em `$SETUPVIBE_HOME/settings.json`). A edição salva fica em `~/.setupvibe/edition.json` e o cofre cifrado em `~/.setupvibe/credentials.enc`.

Precedência, da maior para a menor:

1. Option na linha de comando (`--json`, `--port`).
2. Variável de ambiente `SETUPVIBE_*` (ou `NO_COLOR=1`).
3. Chave em `~/.setupvibe/settings.json`.
4. Valor padrão do esquema (`SETTINGS_SCHEMA`).

Referência: [arquivos em `~/.setupvibe/`](../../../server/docs/configuration.md#arquivos-em-setupvibe).

## Usar `config list`, `get`, `set` e `unset`

```bash
setupvibe server config path
setupvibe server config list
setupvibe server config get service.port
setupvibe server config set service.host 127.0.0.1
setupvibe server config set service.directories /var/lib/docker,/srv/apps
setupvibe server config unset service.directories
```

Referência: [`config list`](../../../server/docs/cli.md#bin-config-list), [`config get`](../../../server/docs/cli.md#bin-config-get), [`config set`](../../../server/docs/cli.md#bin-config-set), [`config unset`](../../../server/docs/cli.md#bin-config-unset).

## Chaves de `settings.json`

| Chave | Padrão | O que muda na prática | Referência |
| --- | --- | --- | --- |
| `output.format` | `text` | Define a saída padrão do CLI entre `text` e `json`. | [`settings.json`](../../../server/docs/configuration.md#settingsjson) |
| `output.colors` | `true` | Liga ou desliga cores ANSI na saída (`NO_COLOR=1` sempre desativa). | [`settings.json`](../../../server/docs/configuration.md#settingsjson) |
| `tui.initialTab` | `overview` | Define a aba aberta ao iniciar `setupvibe server tui` (`overview`, `inventory`, `users`, `doctor`, `logs`, `tailscale`, `machine`, `about`, `ansible`). | [`settings.json`](../../../server/docs/configuration.md#settingsjson) |
| `tui.language` | `pt-BR` | Troca o idioma da TUI entre `pt-BR` e `en` (tecla `L`). | [`settings.json`](../../../server/docs/configuration.md#settingsjson) |
| `tui.icons` | `true` | Usa ícones Nerd Font na TUI (`false` troca por símbolos simples para sessões SSH básicas). | [`settings.json`](../../../server/docs/configuration.md#settingsjson) |
| `tui.mouse` | `true` | Ativa ou desativa cliques e rolagem do mouse na TUI. | [`settings.json`](../../../server/docs/configuration.md#settingsjson) |
| `tui.theme` | `night` | Alterna entre `night`, `day` e `terminal`. | [`settings.json`](../../../server/docs/configuration.md#settingsjson) |
| `tui.palette` | `marinho` | Seleciona uma das 21 paletas compartilhadas entre a TUI e a interface web. | [`settings.json`](../../../server/docs/configuration.md#settingsjson) |
| `shell.agentAliases` | `true` | Controla se `shell apply` grava os aliases de agentes (`cco`, `cxo`, `oco`, `cx`, `oc`). | [`settings.json`](../../../server/docs/configuration.md#settingsjson) |
| `omarchy.exposePhp` | `true` | Chave do esquema compartilhado; só tem efeito na edição Omarchy. | [`settings.json`](../../../server/docs/configuration.md#settingsjson) |
| `service.host` | `0.0.0.0` | Endereço de escuta de `service run`. Em servidores expostos na internet, prefira `127.0.0.1` com Tailscale ou proxy reverso. | [`settings.json`](../../../server/docs/configuration.md#settingsjson) |
| `service.port` | `7373` | Porta TCP usada pelo serviço HTTP (1 a 65535). | [`settings.json`](../../../server/docs/configuration.md#settingsjson) |
| `service.directories` | `""` | Diretórios absolutos separados por vírgula medidos pelo serviço a cada 10 minutos (por exemplo `/var/lib/docker,/srv`). | [`settings.json`](../../../server/docs/configuration.md#settingsjson) |
| `telemetry.enabled` | `false` | Campo reservado; o SetupVibe não envia telemetria. | [`settings.json`](../../../server/docs/configuration.md#settingsjson) |

## Variáveis `SETUPVIBE_*` mais usadas

| Variável | Efeito na edição Server |
| --- | --- |
| `SETUPVIBE_HOME` | Substitui `~/.setupvibe/` por outro diretório de estado. |
| `SETUPVIBE_CHANNEL` | Define o canal (`stable` ou `beta`) do instalador e do `upgrade`. |
| `SETUPVIBE_USER` | Nome da conta de trabalho criada por `auto` ao rodar como root. |
| `SETUPVIBE_SSH_KEY` | Chave pública SSH autorizada na conta de trabalho. |
| `SETUPVIBE_TIMEZONE` | Fuso horário aplicado por `security apply` (por exemplo `America/Sao_Paulo`). |
| `SETUPVIBE_REBOOT` | Com `1`, permite que `auto` reinicie e retome quando há reinício pendente. |
| `SETUPVIBE_SWARM_MANAGER` | Inicia o nó como manager do Docker Swarm no `auto`. |
| `SETUPVIBE_SWARM_TOKEN` | Token de ingresso para worker Swarm sem expor o valor na linha de comando. |
| `SETUPVIBE_SWARM_ADVERTISE_ADDR` | Endereço e porta do manager (`IP:2377`) para o Swarm. |
| `SETUPVIBE_SWARM_ENCRYPTED` | Habilita rede overlay cifrada no Swarm. |

A lista completa das 31 variáveis está em [variáveis de ambiente](../../../server/docs/configuration.md#variáveis-de-ambiente).

## Serviço web e servidor MCP

A edição Server inclui o serviço HTTP (painel web, API, métricas do sistema e Docker, e MCP por HTTP) e o servidor MCP por stdio.

```bash
setupvibe server service install --dry-run
setupvibe server service status
setupvibe server tailscale panel on --dry-run
setupvibe server mcp install --dry-run
```

Referência: [`service install`](../../../server/docs/cli.md#bin-service-install), [`tailscale panel on`](../../../server/docs/cli.md#bin-tailscale-panel-on), [`mcp install`](../../../server/docs/cli.md#bin-mcp-install), [conta e permissões do serviço](../../../server/docs/configuration.md#conta-e-permissões-do-serviço), [tools do MCP](../../../server/docs/mcp.md).

## Tarefas comuns de configuração

### Configurar o serviço web sem abrir porta pública na VPS

1. Restrinja o servidor HTTP ao loopback e defina diretórios monitorados:

   ```bash
   setupvibe server config set service.host 127.0.0.1
   setupvibe server config set service.port 7373
   setupvibe server config set service.directories /var/lib/docker
   ```

2. Instale a unidade systemd e verifique o código inicial de setup do PIN:

   ```bash
   setupvibe server service install --dry-run
   setupvibe server service install
   setupvibe server service status
   ```

3. Publique o painel na tailnet com `setupvibe server tailscale panel on`, conclua a criação do PIN de 6 dígitos na interface web e habilite a API e o acesso ao Docker no painel apenas se precisar deles.

### Trocar o canal de atualizações

1. Consulte o canal `beta` sem modificar o binário:

   ```bash
   setupvibe server upgrade --channel beta --check
   ```

2. Use `SETUPVIBE_CHANNEL=beta` ou `--channel beta` ao rodar `upgrade`.

### Ajustar a TUI para terminal SSH sem Nerd Font

1. Desative os ícones Nerd Font e use o tema do terminal:

   ```bash
   setupvibe server config set tui.icons false
   setupvibe server config set tui.theme terminal
   ```

2. Abra `setupvibe server tui` para conferir.

Voltar para [Edição Server](README.md) ou para a [documentação principal](../../README.md).
