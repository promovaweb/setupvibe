# Configuração da edição Remote

Este guia mostra onde ficam as preferências da edição Remote, como usar o grupo `config`, o efeito de cada chave de `settings.json`, as variáveis `SETUPVIBE_*` mais usadas e como configurar o serviço web e o servidor MCP.

## Onde fica o `settings.json` e a precedência

O SetupVibe guarda as preferências em `~/.setupvibe/settings.json` (ou em `$SETUPVIBE_HOME/settings.json` quando `SETUPVIBE_HOME` está definida). A edição padrão salva fica em `~/.setupvibe/edition.json` e os segredos cifrados em `~/.setupvibe/credentials.enc`.

Quando o mesmo ajuste existe em mais de um lugar, vale esta precedência, da maior para a menor:

1. Option passada na linha de comando (por exemplo `--json` ou `--port`).
2. Variável de ambiente `SETUPVIBE_*` (por exemplo `SETUPVIBE_HOME` ou `NO_COLOR=1`).
3. Chave gravada em `~/.setupvibe/settings.json`.
4. Valor padrão do esquema (`SETTINGS_SCHEMA`).

Referência: [arquivos em `~/.setupvibe/`](../../../remote/docs/configuration.md#arquivos-em-setupvibe).

## Usar `config list`, `get`, `set` e `unset`

```bash
setupvibe remote config path
setupvibe remote config list
setupvibe remote config get tui.theme
setupvibe remote config set tui.theme terminal
setupvibe remote config set service.host 127.0.0.1
setupvibe remote config unset service.host
```

`config list` imprime todas as chaves com o valor efetivo; `config unset` remove a chave do arquivo e volta ao padrão. Referência: [`config list`](../../../remote/docs/cli.md#config-list), [`config get`](../../../remote/docs/cli.md#config-get), [`config set`](../../../remote/docs/cli.md#config-set), [`config unset`](../../../remote/docs/cli.md#config-unset).

## Chaves de `settings.json`

| Chave | Padrão | O que muda na prática | Referência |
| --- | --- | --- | --- |
| `output.format` | `text` | Define se os commands imprimem texto (`text`) ou JSON (`json`) sem passar `--json`. | [`settings.json`](../../../remote/docs/configuration.md#settingsjson) |
| `output.colors` | `true` | Liga ou desliga cores ANSI na saída de texto (`NO_COLOR=1` sempre desativa). | [`settings.json`](../../../remote/docs/configuration.md#settingsjson) |
| `tui.initialTab` | `overview` | Escolhe a aba aberta ao iniciar `setupvibe remote tui` (`overview`, `inventory`, `users`, `doctor`, `logs`, `tailscale`, `machine`, `about`, `ansible`). | [`settings.json`](../../../remote/docs/configuration.md#settingsjson) |
| `tui.language` | `pt-BR` | Troca o idioma da TUI entre `pt-BR` e `en` (também alternável pela tecla `L`). | [`settings.json`](../../../remote/docs/configuration.md#settingsjson) |
| `tui.icons` | `true` | Usa ícones Nerd Font na TUI; com `false`, usa símbolos simples compatíveis com qualquer terminal SSH. | [`settings.json`](../../../remote/docs/configuration.md#settingsjson) |
| `tui.mouse` | `true` | Ativa ou desativa cliques e rolagem do mouse na TUI. | [`settings.json`](../../../remote/docs/configuration.md#settingsjson) |
| `tui.theme` | `night` | Alterna o brilho da TUI entre `night`, `day` e `terminal` (cores nativas do terminal). | [`settings.json`](../../../remote/docs/configuration.md#settingsjson) |
| `tui.palette` | `marinho` | Seleciona uma das 21 paletas de cor compartilhadas entre a TUI e a interface web. | [`settings.json`](../../../remote/docs/configuration.md#settingsjson) |
| `shell.agentAliases` | `true` | Controla se `shell apply` grava os aliases de agentes (`cco`, `cxo`, `oco`, `cx`, `oc`). | [`settings.json`](../../../remote/docs/configuration.md#settingsjson) |
| `omarchy.exposePhp` | `true` | Chave do esquema compartilhado; só tem efeito na edição Omarchy. | [`settings.json`](../../../remote/docs/configuration.md#settingsjson) |
| `service.host` | `0.0.0.0` | Endereço de escuta do servidor HTTP em `service run`. Use `127.0.0.1` quando expor só pelo Tailscale ou proxy. | [`settings.json`](../../../remote/docs/configuration.md#settingsjson) |
| `service.port` | `7373` | Porta TCP usada por `service run` e `service install` (1 a 65535). | [`settings.json`](../../../remote/docs/configuration.md#settingsjson) |
| `service.directories` | `""` | Lista de caminhos absolutos separados por vírgula cujo tamanho em disco o serviço mede a cada 10 minutos. | [`settings.json`](../../../remote/docs/configuration.md#settingsjson) |
| `telemetry.enabled` | `false` | Campo reservado; o SetupVibe não envia telemetria. | [`settings.json`](../../../remote/docs/configuration.md#settingsjson) |

## Variáveis `SETUPVIBE_*` mais usadas

| Variável | Efeito na edição Remote |
| --- | --- |
| `SETUPVIBE_HOME` | Troca `~/.setupvibe/` por outro diretório de estado e configuração. |
| `SETUPVIBE_CHANNEL` | Define o canal (`stable` ou `beta`) usado pelos instaladores e por `upgrade`. |
| `SETUPVIBE_VERSION` | Fixa a versão exata no instalador (sem o prefixo `v`). |
| `SETUPVIBE_LANG` | Escolhe `pt-BR` ou `en` na documentação embutida (`--skill` e `docs`). |
| `SETUPVIBE_USER` | Nome da conta de trabalho criada ou reutilizada por `init` e `auto`. |
| `SETUPVIBE_SSH_KEY` | Caminho da chave pública autorizada na conta de trabalho. |
| `SETUPVIBE_PROFILE` | Perfil usado por `auto` (`essencial`, `remoto`, `none`). |
| `SETUPVIBE_CACHE_DIR` | Diretório local de cache de downloads já verificados por SHA-256. |
| `SETUPVIBE_CA_FILE` | Certificado CA corporativo para downloads HTTPS atrás de proxy. |
| `SETUPVIBE_MASTER_KEY` | Chave mestra do cofre cifrado de credenciais. |

A lista completa das 31 variáveis está em [variáveis de ambiente](../../../remote/docs/configuration.md#variáveis-de-ambiente).

## Serviço web e servidor MCP

A edição Remote inclui o serviço HTTP (painel web, API e MCP por HTTP) e o servidor MCP por stdio.

- **Instalar e iniciar o serviço:** `service install` grava a unidade systemd `/etc/systemd/system/setupvibe.service`. Na primeira subida, o log imprime um código de setup único para definir o PIN de 6 dígitos na interface web.
- **Publicar na tailnet:** `tailscale panel on` publica o painel pelo nome da máquina no Tailscale, com HTTPS gerenciado pela tailnet e sem abrir porta pública.
- **MCP por stdio:** rode `setupvibe remote mcp` localmente ou via SSH sem TTY (`ssh -T dev@vps /usr/local/bin/setupvibe remote mcp`), ou registre automaticamente nos agentes com `setupvibe remote mcp install`.

```bash
setupvibe remote service install --dry-run
setupvibe remote service status
setupvibe remote service url
setupvibe remote tailscale panel on --dry-run
setupvibe remote mcp install --dry-run
```

Referência: [`service install`](../../../remote/docs/cli.md#service-install), [`tailscale panel on`](../../../remote/docs/cli.md#tailscale-panel-on), [`mcp install`](../../../remote/docs/cli.md#mcp-install), [conta e permissões do serviço](../../../remote/docs/configuration.md#conta-e-permissões-do-serviço), [tools do MCP](../../../remote/docs/mcp.md).

## Tarefas comuns de configuração

### Trocar o canal de atualizações

1. Consulte a versão disponível no canal desejado sem alterar o binário:

   ```bash
   setupvibe remote upgrade --channel beta --check
   ```

2. Para manter o canal nas próximas execuções do instalador ou do `upgrade`, exporte `SETUPVIBE_CHANNEL=beta` no shell ou passe `--channel beta` ao rodar `upgrade`.

### Mudar o tema e os ícones da TUI para terminal SSH simples

1. Ajuste o tema para usar as cores do terminal e desligue ícones Nerd Font se a sua fonte local não tiver glifos extras:

   ```bash
   setupvibe remote config set tui.theme terminal
   setupvibe remote config set tui.icons false
   ```

2. Abra `setupvibe remote tui` para conferir a renderização.

### Configurar o serviço web com acesso restrito ao Tailscale

1. Restrinja a escuta ao loopback e escolha a porta:

   ```bash
   setupvibe remote config set service.host 127.0.0.1
   setupvibe remote config set service.port 7373
   ```

2. Instale o serviço e confira o endereço e o código inicial de setup do PIN:

   ```bash
   setupvibe remote service install --dry-run
   setupvibe remote service install
   setupvibe remote service status
   ```

3. Publique o painel na tailnet com `setupvibe remote tailscale panel on` e conclua a criação do PIN de 6 dígitos na interface web. Para trocar o PIN depois, rode `setupvibe remote service reset-pin`.

Voltar para [Edição Remote](README.md) ou para a [documentação principal](../../README.md).
