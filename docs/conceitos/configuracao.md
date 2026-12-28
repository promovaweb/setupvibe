# Configuração

Todas as sete edições compartilham o diretório `~/.setupvibe/` (redirecionável com `SETUPVIBE_HOME`), o arquivo `settings.json`, o cofre de credenciais cifrado e o prefixo `SETUPVIBE_` nas variáveis de ambiente.

## Arquivos em `~/.setupvibe/`

| Caminho | Conteúdo |
| --- | --- |
| `~/.setupvibe/edition.json` | Edição padrão salva por `setupvibe edition set <edição>`. |
| `~/.setupvibe/settings.json` | Preferências em texto puro, validadas contra `SETTINGS_SCHEMA`. |
| `~/.setupvibe/selection.json` | Itens selecionados para a máquina. |
| `~/.setupvibe/credentials.enc` | Cofre cifrado de segredos gerenciado pelo grupo `credentials`. |
| `~/.setupvibe/service.db` | Banco SQLite do modo serviço (coleta por minuto e autenticação). |
| `~/.setupvibe/logs/` | Logs de execução e `service.log`. |
| `~/.setupvibe/backups/` | Cópias originais dos arquivos de shell antes da primeira alteração. |
| `~/.setupvibe/shell/` | Aliases, `tmux.conf` e preset do Starship gerenciados. |

## Chaves de `settings.json`

Use `config list`, `config get <chave>`, `config set <chave> <valor>`, `config unset <chave>`, `config path` e `config schema` para inspecionar e alterar preferências.

| Chave | Tipo | Padrão | Uso |
| --- | --- | --- | --- |
| `output.format` | `enum` (`text`, `json`) | `text` | Formato padrão do CLI quando `--json` não é passado. |
| `output.colors` | `boolean` | `true` | Cores ANSI na saída de texto (`NO_COLOR=1` sempre desativa). |
| `tui.initialTab` | `enum` | `overview` | Aba aberta ao iniciar a TUI (na `wsl`, aceita apenas `overview`, `logs`, `tailscale`, `machine`, `about`, `wsl` e `ansible`). |
| `tui.language` | `enum` (`pt-BR`, `en`) | `pt-BR` | Idioma da TUI (tecla `L`). |
| `tui.icons` | `boolean` | `true` | Ícones Nerd Font na TUI (`false` troca por símbolos simples). |
| `tui.mouse` | `boolean` | `true` | Suporte a mouse na TUI. |
| `tui.theme` | `enum` (`night`, `day`, `terminal`) | `night` | Modo de brilho da TUI, independente da paleta. |
| `tui.palette` | `enum` (21 paletas) | `marinho` | Paleta de cores compartilhada pela TUI e pela interface web. |
| `shell.agentAliases` | `boolean` | `true` | Grava os aliases de agentes (`cco`, `cxo`, `oco`, `cx`, `oc`); reaplique com `shell apply`. |
| `omarchy.exposePhp` | `boolean` | `true` | Cria links de `php`, `composer` e `laravel` em `~/.local/bin` na Omarchy. |
| `service.host` | `string` | `0.0.0.0` | Endereço de escuta de `service run`. |
| `service.port` | `number` (1 a 65535) | `7373` | Porta TCP de `service run`. |
| `service.directories` | `string` | `""` | Diretórios absolutos separados por vírgula medidos a cada 10 minutos pelo serviço. |
| `telemetry.enabled` | `boolean` | `false` | Reservado; o SetupVibe não envia telemetria. |

```bash
setupvibe linux config list
setupvibe linux config set tui.theme terminal
setupvibe linux config set service.host 127.0.0.1
setupvibe linux config export > backup-config.json
```

## Variáveis `SETUPVIBE_*` principais

| Variável | O que controla |
| --- | --- |
| `SETUPVIBE_HOME` | Substitui o diretório de dados `~/.setupvibe/`. |
| `SETUPVIBE_EDITION` | Define a edição para os instaladores quando não passada na linha de comando. |
| `SETUPVIBE_LANG` | Idioma da documentação embutida (`pt-BR` ou `en`). |
| `SETUPVIBE_CHANNEL` | Canal dos instaladores e do `upgrade` (`stable` ou `beta`). |
| `SETUPVIBE_VERSION` | Versão exata para os instaladores (sem o prefixo `v`). |
| `SETUPVIBE_INSTALL_DIR` | Diretório de destino do binário em `install.sh`. |
| `SETUPVIBE_INSTALL_DRY_RUN` | Com `1`, os instaladores imprimem URLs, checksums e destino sem gravar. |
| `SETUPVIBE_CACHE_DIR` | Diretório de cache local de downloads já verificados por SHA-256. |
| `SETUPVIBE_CA_FILE` | Certificado CA corporativo usado nos downloads. |
| `SETUPVIBE_ICONS` | Sobrescreve o uso de ícones Nerd Font na TUI. |
| `SETUPVIBE_MASTER_KEY` | Chave mestra para o cofre de credenciais cifrado. |
| `SETUPVIBE_VERBOSE` | Ativa saída detalhada nos comandos. |

Variáveis específicas de `auto` e `init` (como `SETUPVIBE_PROFILE`, `SETUPVIBE_ONLY`, `SETUPVIBE_EXCLUDE`, `SETUPVIBE_USER`, `SETUPVIBE_SSH_KEY`, `SETUPVIBE_GIT_NAME`, `SETUPVIBE_GIT_EMAIL`, `SETUPVIBE_TIMEZONE` e `SETUPVIBE_SWARM_*`) são listadas na íntegra no tópico `configuration.md` da referência de cada edição.

## Onde continuar

- Consulte a lista completa de variáveis e valores aceitos em `configuration.md` da sua edição, por exemplo [linux/docs/configuration.md](../../linux/docs/configuration.md) ou [remote/docs/configuration.md](../../remote/docs/configuration.md).
- Veja os commands `config` e `credentials` no [índice de commands](../comandos/README.md#config).

Voltar para [Conceitos](README.md) ou para a [documentação principal](../README.md).
