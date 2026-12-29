# Configuração e credenciais

Tudo que o `{{bin}}` persiste fica em `~/.setupvibe/`, na conta da sessão do macOS. A pasta é criada com modo 0700 e os arquivos de dados com 0600. As edições compartilham a pasta e o prefixo `SETUPVIBE_`; num Mac que já usou outra edição, o estado continua válido.

## Arquivos em `~/.setupvibe/`

| Caminho | O que guarda | Quem escreve |
| --- | --- | --- |
| `settings.json` | preferências em texto claro, com chaves em notação de ponto | `config set`, `config unset` e a TUI ao trocar idioma, modo ou tema de cores |
| `credentials.json` | envelope AES-256-GCM com os segredos | `credentials set`, `remove`, `clear` e `rotate-key` |
| `master.key` | 32 bytes em hexadecimal, criados na primeira gravação do cofre | `credentials set` e `credentials rotate-key` |
| `edition.json` | edição salva para a conta | `setupvibe edition set macos` e o menu de edições da TUI |
| `config.json` | edição, sistema, conta, registro do `init`, achados de `nativeHost`, identidade do Git, canal e `network` | `init`, `doctor --fix`, `auto` e `migrate` |
| `selection.json` | itens escolhidos, versão instalada, status e origem (instalado ou adotado) | `init`, `install`, `remove`, `update`, `auto`, `check` e `doctor` |
| `external.json` | ferramentas do mise fora do inventário | `install --external` e `remove --external` |
| `last-run.json` | resultado do último `auto`, passo a passo | `auto` |
| `run.lock` | PID da execução que está alterando a máquina | `init`, `doctor --fix`, `auto` e `skill` |
| `logs/` | um evento NDJSON por linha, com segredos mascarados | todo command que executa um plano |
| `backups/` | cópia de um arquivo seu antes da primeira mudança | `shell apply`, `migrate` e `edition set` |
| `state/update-check.json` | cache de seis horas da consulta de versão | `system`, `upgrade` e o aviso de versão |
| `shell/` | `aliases.sh`, `aliases-agents.sh`, `tmux.conf` e `starship.toml` carregados pelo `~/.zshrc` | `shell apply` |

Fora de `~/.setupvibe/`, o `init` escreve blocos marcados em `~/.zshenv` e `~/.zshrc` (ou em `$ZDOTDIR`), cria `~/.local/bin/mise` e, com `--allow-elevation`, deixa o Homebrew em `/opt/homebrew` (Apple Silicon) ou `/usr/local` (Intel).

### `config.json`

| Campo | Conteúdo |
| --- | --- |
| `edition` | `macos` depois do `init` desta edição |
| `system` | `macos` |
| `user` | a conta da sessão |
| `init` | `done`, `at`, `version`, `system` e `prerequisites` |
| `nativeHost` | `target` (host, conta, arquitetura e home) e os `findings` do último `init` ou `doctor --fix` |
| `git` | `name` e `email` gravados quando o Git global estava vazio |
| `channel` | canal lido pelo `upgrade`: `stable` ou `beta`; só muda editando o arquivo |
| `network` | `caFile` e `cacheDir` fixos desta máquina |
| `migratedFromV1` | data e edição de origem gravadas pelo `migrate` |

```json
{ "network": { "caFile": "/Library/Certificates/corp.pem", "cacheDir": "/Users/Shared/setupvibe-cache" } }
```

## `settings.json`

Uma chave fora do schema é aceita como texto.

| Key | Tipo | Padrão | Valores aceitos | Efeito |
| --- | --- | --- | --- | --- |
| `output.format` | enum | `text` | `text`, `json` | formato padrão da saída quando `--json` não é passado |
| `output.colors` | boolean | `true` | `true`, `false` | cores ANSI no texto; `NO_COLOR` sempre desliga |
| `tui.initialTab` | enum | `overview` | `overview`, `inventory`, `user`, `doctor`, `logs`, `tailscale`, `machine`, `about`, `wsl`, `qemu`, `proxmox`, `ansible`, `machines`, `docker`, `service` | módulo aberto ao iniciar a TUI; `wsl`, `qemu`, `proxmox`, `machines`, `docker` e `service` abrem o Início no macOS; `--tab` tem prioridade |
| `tui.language` | enum | `pt-BR` | `pt-BR`, `en` | idioma da TUI; `L` e o seletor `PT · EN` gravam aqui |
| `tui.icons` | boolean | `true` | `true`, `false` | ícones da Nerd Font; `false` troca por símbolos comuns |
| `tui.mouse` | boolean | `true` | `true`, `false` | clique e roda do mouse na TUI |
| `tui.theme` | enum | `night` | `night`, `day`, `terminal` | modo de brilho da TUI, independente de `tui.palette`; `T` grava aqui |
| `tui.palette` | enum | `marinho` | `marinho`, `petroleo`, `marca`, `monocromo`, `ambar`, `fosforo`, `floresta`, `oceano`, `ameixa`, `vinho`, `cobre`, `promovaweb`, `tokyonight`, `indigo`, `ametista`, `carmim`, `brasa`, `farol`, `fucsia`, `jade`, `linho` | tema de cores da máquina em truecolor na TUI, independente de `tui.theme`; `marinho` é o padrão e `petroleo` preserva o tema anterior |
| `shell.agentAliases` | boolean | `true` | `true`, `false` | escreve `cco`, `cxo`, `oco`, `cx` e `oc`, que abrem os agentes sem confirmação; rode `{{bin}} shell apply` depois |
| `omarchy.exposePhp` | boolean | `true` | `true`, `false` | só age na edição Omarchy, onde liga os links de `php`, `composer` e `laravel` em `~/.local/bin`; sem efeito nesta edição |
| `service.host` | string | `0.0.0.0` | endereço IP ou nome de host | endereço de `service run`; `127.0.0.1` deixa o serviço só local, sem TLS próprio. Só as edições Remote, Omarchy, Linux e Server usam. |
| `service.port` | number | `7373` | de 1 a 65535 | porta TCP de `service run`; valor fora da faixa sai com `CONFIG` (3). Só as edições Remote, Omarchy, Linux e Server usam. |
| `service.directories` | string | `""` (vazio) | caminhos absolutos separados por vírgula | pastas cujo tamanho o serviço mede a cada 10 minutos; caminho relativo sai com `CONFIG` (3). Só as edições Remote, Omarchy, Linux e Server usam. |
| `service.docker_logs_max_mb` | number | `500` | inteiro a partir de 1 | espaço total em disco, em MB, do histórico guardado dos logs do Docker de todas as fontes; passou dele, os dias mais antigos saem primeiro; valor abaixo de 1 sai com `CONFIG` (3). Só as edições Remote, Omarchy, Linux e Server usam. |
| `docker.stackSearchPaths` | string | `~/stacks*,~/stacks-internos,/opt/stacks,/srv,~` | caminhos absolutos ou iniciados por `~`, separados por vírgula | pastas ou padrões `~/` varridos (até 3 níveis) por `docker stack candidates`; caminho relativo sai com `CONFIG` (3). Só as edições Remote, Omarchy, Linux e Server usam. |
| `telemetry.enabled` | boolean | `false` | `true`, `false` | reservado; o binário não envia nada |

Para boolean, o `config set` aceita `true`/`false`, `yes`/`no`, `1`/`0` e `on`/`off`. Para enum, só um valor da lista. Qualquer outro texto sai com `CONFIG` (3).

### Exemplos de `config set`

```bash
{{bin}} config set output.format json        # scripts que já leem JSON
{{bin}} config set tui.theme day             # terminal com fundo claro
{{bin}} config set tui.palette petroleo      # escolhe um dos 21 temas de cor da máquina
{{bin}} config set tui.mouse false           # só teclado
{{bin}} config set shell.agentAliases false  # sem aliases que pulam confirmação
{{bin}} config set output.colors off         # saída sem ANSI num pipe
```

### Exemplos de `config get`

```bash
{{bin}} config get tui.language              # pt-BR
{{bin}} config get tui.initialTab --json     # chave e valor em JSON
{{bin}} config get output.format             # text quando nunca foi gravado
{{bin}} config get shell.agentAliases        # true
{{bin}} config get editor.preferred          # sai com 3 quando a chave não existe
```

### Exemplos de `config unset`

```bash
{{bin}} config unset output.format           # volta a text
{{bin}} config unset tui.theme               # volta a night
{{bin}} config unset telemetry.enabled       # volta a false
{{bin}} config unset shell.agentAliases      # os aliases voltam ligados
{{bin}} config unset editor.preferred --json # removed: false, sai com 0
```

### Os outros subcommands

| Subcommand | O que faz |
| --- | --- |
| `config list` | lista cada chave com o valor efetivo |
| `config path` | mostra a pasta de dados e os arquivos |
| `config schema` | lista as chaves com tipo, padrão e descrição |
| `config export [file]` | grava a seleção e a identidade do Git como arquivo de respostas |
| `config import <file>` | instala os itens e a identidade de um arquivo exportado |

O MCP expõe `config_list` e `config_get` para leitura; nenhuma tool grava `settings.json`.

## `credentials.json`

O arquivo guarda o envelope `{ version, algorithm, iv, tag, data }`, com `data` cifrado. Nomes seguem `[a-z0-9][a-z0-9_.-]{0,63}`, como `tailscale.authkey`. A chave mestra vem de `SETUPVIBE_MASTER_KEY` (64 caracteres hexadecimais) ou, sem ela, de `master.key`. O Keychain do macOS não é usado.

```bash
{{bin}} credentials set tailscale.authkey             # pede o valor sem eco
{{bin}} credentials get tailscale.authkey             # valor mascarado
{{bin}} credentials status --json                     # arquivo, origem da chave e nomes
```

A cifra protege contra leitura casual e cópia em backup, como o Time Machine. Quem usa a mesma conta lê `master.key`. Para um nível acima, injete `SETUPVIBE_MASTER_KEY` de um gerenciador de segredos e não grave `master.key`.

## Variáveis de ambiente

### Dados, idioma e interface

| Variável | Efeito |
| --- | --- |
| `SETUPVIBE_HOME` | troca `~/.setupvibe/` por outra pasta |
| `SETUPVIBE_LANG` | fixa o idioma em `pt-BR` ou `en` na TUI e no `--skill` |
| `SETUPVIBE_ICONS` | `0` troca os ícones da Nerd Font por símbolos comuns |
| `NO_COLOR` | qualquer valor desliga as cores |

### Rede e cache

| Variável | Efeito |
| --- | --- |
| `SETUPVIBE_CA_FILE` | bundle PEM de CA corporativa, exportado para `NODE_EXTRA_CA_CERTS`, `SSL_CERT_FILE`, `CURL_CA_BUNDLE` e `GIT_SSL_CAINFO` |
| `SETUPVIBE_CACHE_DIR` | pasta única de downloads, exportada para `MISE_CACHE_DIR`, `npm_config_cache`, `UV_CACHE_DIR` e `HOMEBREW_CACHE` |
| `SETUPVIBE_VERBOSE` | `1` mostra a saída completa de cada comando, igual a `--verbose` |
| `SETUPVIBE_SUDO_FD` | uso interno do serviço web das edições `remote`, `linux` e `omarchy` (spec 0036): número do descritor herdado que traz a senha do sudo digitada na web; o binário lê o descritor uma vez, fecha e apaga a variável, que nunca carrega a senha; aceita só 3 ou mais; não defina à mão |
| `SETUPVIBE_OPERATION_ACTOR` | uso interno do serviço web e do MCP para gravar o autor das execuções do Ansible no histórico (`session`, `key:<prefix>` ou `mcp`; padrão `cli` fora do serviço); não defina à mão |

### Cofre de credenciais

| Variável | Efeito |
| --- | --- |
| `SETUPVIBE_MASTER_KEY` | chave mestra do cofre; quando definida, `master.key` é ignorado e `credentials rotate-key --from-env` a usa como chave nova |

### Instalador

O `install.sh` lê estas variáveis antes de baixar o binário. No Mac, ele recusa a edição macOS em versão anterior ao 12, tira o atributo de quarentena do binário e confere o `SHA256SUMS` (e a assinatura, com o cosign instalado).

| Variável | Efeito |
| --- | --- |
| `SETUPVIBE_EDITION` | edição repassada ao binário; o primeiro argumento vale mais |
| `SETUPVIBE_CHANNEL` | canal: `stable` (padrão) ou `beta` |
| `SETUPVIBE_VERSION` | versão exata a baixar |
| `SETUPVIBE_INSTALL_DIR` | pasta do binário; padrão `~/.local/bin`, ou `/usr/local/bin` como root |
| `SETUPVIBE_INSTALL_DRY_RUN` | `1` imprime versão, URLs e destino e sai sem baixar |
| `SETUPVIBE_OS_RELEASE` | lida pelo `install.sh`: caminho de outro arquivo `os-release` no lugar de `/etc/os-release`, usado nos testes do instalador; na família Arch (Arch, CachyOS, EndeavourOS, Manjaro, BigLinux, Garuda) e no Bluefin, Aurora e Bazzite o instalador só aceita a edição `linux` |

```bash
curl --proto '=https' --tlsv1.2 -fsSL https://raw.githubusercontent.com/promovaweb/setupvibe/v2/install.sh | sh -s -- macos
```

### Respostas do `auto`

Valem quando a option correspondente não foi passada.

| Variável | Resposta | No macOS |
| --- | --- | --- |
| `SETUPVIBE_GIT_NAME`, `SETUPVIBE_GIT_EMAIL` | identidade do Git | aplicada |
| `SETUPVIBE_PROFILE` | perfil do inventário (`essencial` ou `remoto`) | aplicada |
| `SETUPVIBE_ONLY`, `SETUPVIBE_EXCLUDE` | IDs a acrescentar ou tirar, separados por vírgula | aplicada |
| `SETUPVIBE_TAILSCALE_SSH` | `1` liga o Tailscale SSH ao entrar na tailnet | aplicada |
| `SETUPVIBE_REBOOT` | `1` reinicia e retoma | sem efeito: o pedido de reinício não é detectado no Mac |
| `SETUPVIBE_USER`, `SETUPVIBE_SSH_KEY` | conta e chave da fase iniciada por root | sem efeito: root é recusado |
| `SETUPVIBE_KEEP_NOPASSWD` | mantém a regra de sudo da fase de root | sem efeito |
| `SETUPVIBE_TIMEZONE` | fuso do módulo de segurança | sem efeito |
| `SETUPVIBE_PM2_AUTOSTART` | PM2 no boot pelo systemd | sem efeito |
| `SETUPVIBE_SWARM_MANAGER`, `SETUPVIBE_SWARM_TOKEN`, `SETUPVIBE_SWARM_ADVERTISE_ADDR`, `SETUPVIBE_SWARM_ENCRYPTED` | Docker Swarm da edição Server | sem efeito |
| `TAILSCALE_AUTHKEY` | chave de ingresso do Tailscale; o log mascara | aplicada |

### Internas

| Variável | Quem lê |
| --- | --- |
| `SETUPVIBE_AUTO_CREATED_NOPASSWD` | o segundo processo do `auto` iniciado pela fase de root, que não roda no macOS |
| `HOME`, `USER`, `SHELL`, `PATH` | pasta, conta, shell e procura de comandos |
| `ZDOTDIR` | pasta dos arquivos do Zsh usada pelos blocos do `init` |

## Rede e cache

A ordem é a option, depois a variável, depois o bloco `network` do `config.json`.

```bash
{{bin}} auto --ca-file /Library/Certificates/corp.pem --cache-dir /Users/Shared/setupvibe-cache
{{bin}} install node --verbose
```

## Limites

O efeito de proxy e CA nos instaladores gráficos (Command Line Tools pelo `softwareupdate`, cask do Tailscale) depende das configurações de rede do macOS e só se confirma numa máquina real.
