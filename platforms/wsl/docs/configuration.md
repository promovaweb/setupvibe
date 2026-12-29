# Configuração e credenciais

A edição WSL guarda o que persiste em `~/.setupvibe/`, que no Windows é `%USERPROFILE%\.setupvibe`. A pasta é criada com 0700 e os arquivos de dados são gravados com 0600. As edições compartilham a pasta de dados e o prefixo `SETUPVIBE_`; no mesmo usuário, a edição Windows e a WSL leem o mesmo `settings.json`.

## Arquivos em `~/.setupvibe/`

| Caminho | O que guarda | Quem escreve |
| --- | --- | --- |
| `settings.json` | preferências em texto claro, com chaves em notação de ponto | `config set`, `config unset` e a TUI quando você troca idioma, modo, tema de cores, mouse ou ícones |
| `credentials.json` | envelope AES-256-GCM com os segredos | `credentials set`, `credentials remove`, `credentials clear` e `credentials rotate-key` |
| `master.key` | 32 bytes em hexadecimal, criados na primeira gravação do cofre | `credentials set` e `credentials rotate-key` |
| `edition.json` | edição salva para o usuário atual | `setupvibe edition set` e o menu de edições da TUI |
| `virtualization/wsl/<GUID>.json` | recibo de cada distro administrada: `distro`, `distroVersion`, `user`, `version`, `arch`, `sha256`, `signature`, `binary`, `provisionedAt` e `imported` | `init`, `distro install`, `distro provision` e `distro import`; `distro remove` apaga |
| `virtualization/wsl/lock.sqlite` | trava exclusiva das operações que mudam o WSL | `init` e os subcommands de `distro` que escrevem |
| `logs/<data>-<command>.log` | um evento NDJSON por linha, com segredos mascarados | `mcp install` |
| `state/update-check.json` | cache de seis horas da consulta de versão | `system` e `upgrade` |

O `<GUID>` do recibo é o identificador do registro da distro em `HKCU:\Software\Microsoft\Windows\CurrentVersion\Lxss`. Os arquivos da distro (o disco virtual) ficam com o WSL, não nesta pasta.

## `settings.json`

| Chave | Tipo | Padrão | Valores aceitos | Efeito na WSL |
| --- | --- | --- | --- | --- |
| `output.format` | `enum` | `text` | `text`, `json` | formato padrão de saída; `json` equivale a `--json` em todo command |
| `output.colors` | `boolean` | `true` | `true`, `false` | cores ANSI na saída de texto |
| `tui.initialTab` | `enum` | `overview` | `overview`, `logs`, `tailscale`, `machine`, `about`, `wsl`, `ansible` | módulo aberto pela TUI; nesta edição, `config set` recusa `inventory`, `user`, `doctor`, `qemu`, `proxmox`, `machines`, `docker` e `service` com `CONFIG` (3) |
| `tui.language` | `enum` | `pt-BR` | `pt-BR`, `en` | idioma da TUI, quando `SETUPVIBE_LANG` não está definida |
| `tui.icons` | `boolean` | `true` | `true`, `false` | ícones Nerd Font na TUI |
| `tui.mouse` | `boolean` | `true` | `true`, `false` | clique e rolagem do mouse na TUI |
| `shell.agentAliases` | `boolean` | `true` | `true`, `false` | sem efeito no host: a edição WSL não escreve configuração de shell; vale para a Remote dentro da distro |
| `omarchy.exposePhp` | `boolean` | `true` | `true`, `false` | só age na edição Omarchy, onde liga os links de `php`, `composer` e `laravel` em `~/.local/bin`; sem efeito nesta edição |
| `tui.theme` | `enum` | `night` | `night`, `day`, `terminal` | modo de brilho da TUI, independente de `tui.palette` |
| `tui.palette` | `enum` | `marinho` | `marinho`, `petroleo`, `marca`, `monocromo`, `ambar`, `fosforo`, `floresta`, `oceano`, `ameixa`, `vinho`, `cobre`, `promovaweb`, `tokyonight`, `indigo`, `ametista`, `carmim`, `brasa`, `farol`, `fucsia`, `jade`, `linho` | tema de cores da máquina em truecolor na TUI, independente de `tui.theme`; `marinho` é o padrão e `petroleo` preserva o tema anterior |
| `service.host` | `string` | `0.0.0.0` | endereço IP ou nome de host | endereço de `service run`; `127.0.0.1` deixa o serviço só local, sem TLS próprio. Só as edições Remote, Omarchy, Linux e Server usam. |
| `service.port` | `number` | `7373` | de 1 a 65535 | porta TCP de `service run`; valor fora da faixa sai com `CONFIG` (3). Só as edições Remote, Omarchy, Linux e Server usam. |
| `service.directories` | `string` | `""` (vazio) | caminhos absolutos separados por vírgula | pastas cujo tamanho o serviço mede a cada 10 minutos; caminho relativo sai com `CONFIG` (3). Só as edições Remote, Omarchy, Linux e Server usam. |
| `service.docker_logs_max_mb` | `number` | `500` | inteiro a partir de 1 | espaço total em disco, em MB, do histórico guardado dos logs do Docker de todas as fontes; passou dele, os dias mais antigos saem primeiro; valor abaixo de 1 sai com `CONFIG` (3). Só as edições Remote, Omarchy, Linux e Server usam. |
| `docker.stackSearchPaths` | `string` | `~/stacks*,~/stacks-internos,/opt/stacks,/srv,~` | caminhos absolutos ou iniciados por `~`, separados por vírgula | pastas ou padrões `~/` varridos (até 3 níveis) por `docker stack candidates`; caminho relativo sai com `CONFIG` (3). Só as edições Remote, Omarchy, Linux e Server usam. |
| `telemetry.enabled` | `boolean` | `false` | `true`, `false` | guardado para uso futuro; nenhum dado é enviado |

Para boolean, `config set` aceita `true`/`false`, `yes`/`no`, `1`/`0` e `on`/`off`. Uma chave fora da tabela é gravada como texto, com aviso.

### Exemplos de `config set`

```powershell
{{bin}} config set tui.initialTab wsl   # a TUI abre nas distros
{{bin}} config set output.format json   # JSON como saída padrão
{{bin}} config set tui.theme terminal   # cores do Windows Terminal
{{bin}} config set tui.palette petroleo   # escolhe um dos 21 temas de cor
{{bin}} config set tui.language en   # TUI em inglês
{{bin}} config set tui.icons off   # símbolos simples no lugar dos ícones
```

### Exemplos de `config get`

```powershell
{{bin}} config get tui.initialTab   # módulo inicial
{{bin}} config get output.format   # formato de saída
{{bin}} config get tui.theme   # paleta
{{bin}} config get tui.language --json   # idioma em JSON
{{bin}} config get output.colors   # cores ligadas ou não
```

### Exemplos de `config unset`

```powershell
{{bin}} config unset tui.initialTab   # volta ao Início
{{bin}} config unset output.format   # volta a text
{{bin}} config unset tui.theme   # volta a night
{{bin}} config unset tui.language   # volta a pt-BR
{{bin}} config unset tui.mouse --json   # removed em JSON
```

### Os outros subcommands

`config list` mostra o valor efetivo de cada chave, `config path` mostra a pasta e os arquivos e `config schema` lista as chaves com tipo e padrão. Nesta edição não há `config import` nem `config export`, e não existe `config.json` próprio do host: o `upgrade` lê o canal de `config.json` quando o arquivo existe.

## `credentials.json`

O cofre usa AES-256-GCM com uma chave mestra de 32 bytes. A chave vem de `SETUPVIBE_MASTER_KEY` (64 hexadecimais) ou de `master.key`. Nenhum command da edição WSL lê credenciais hoje; o cofre fica disponível para scripts e para o MCP, que nunca devolve valores.

```powershell
{{bin}} credentials set github.token   # pede o valor sem eco
{{bin}} credentials status   # arquivo, origem da chave e quantidade
{{bin}} credentials rotate-key   # chave nova aleatória
```

## Variáveis de ambiente

### Dados, idioma e interface

| Variável | Efeito |
| --- | --- |
| `SETUPVIBE_HOME` | pasta de dados no lugar de `~/.setupvibe`; muda também onde ficam os recibos e a trava do WSL |
| `SETUPVIBE_LANG` | `pt-BR` ou `en`; fixa o idioma da TUI e de `docs`, acima de `tui.language` |
| `SETUPVIBE_ICONS` | `0` troca os ícones Nerd Font por símbolos simples, acima de `tui.icons` |
| `SETUPVIBE_MASTER_KEY` | chave mestra do cofre em 64 hexadecimais; mascarada nos logs |
| `SETUPVIBE_VERBOSE` | `1` mostra a saída completa de cada comando externo e cada conferência do host |
| `SETUPVIBE_SUDO_FD` | uso interno do serviço web das edições `remote`, `linux` e `omarchy` (spec 0036): número do descritor herdado que traz a senha do sudo digitada na web; o binário lê o descritor uma vez, fecha e apaga a variável, que nunca carrega a senha; aceita só 3 ou mais; não defina à mão |
| `SETUPVIBE_OPERATION_ACTOR` | uso interno do serviço web e do MCP para gravar o autor das execuções do Ansible no histórico (`session`, `key:<prefix>` ou `mcp`; padrão `cli` fora do serviço); não defina à mão |
| `NO_COLOR` | qualquer valor desliga as cores, como `--no-color` |

### Rede e cache

| Variável | Efeito |
| --- | --- |
| `SETUPVIBE_CA_FILE` | certificado de uma CA corporativa repassado às ferramentas que instalam itens; nenhum command da WSL instala itens no host |
| `SETUPVIBE_CACHE_DIR` | pasta de cache de downloads das ferramentas que instalam itens; mesma ressalva |

Na WSL, os downloads do host são o `SHA256SUMS` do `distro provision` e o binário do `upgrade`. O binário Linux é baixado dentro da distro pelo `curl` do convidado.

### Respostas do servidor

| Variável | Efeito |
| --- | --- |
| `SETUPVIBE_SWARM_TOKEN` | token do Docker Swarm usado pelo `auto` da Server; na WSL, o binário só o mascara nos logs |

### Instalador

| Variável | Efeito |
| --- | --- |
| `SETUPVIBE_EDITION` | edição passada ao `install.ps1`: `windows` ou `wsl`; o primeiro argumento vale mais |
| `SETUPVIBE_CHANNEL` | canal do `install.ps1`: `stable` (padrão) ou `beta` |
| `SETUPVIBE_VERSION` | versão exata a instalar, no lugar da mais nova do canal |
| `SETUPVIBE_INSTALL_DRY_RUN` | `1` mostra o que o `install.ps1` faria e sai sem baixar |
| `SETUPVIBE_OS_RELEASE` | lida pelo `install.sh`: caminho de outro arquivo `os-release` no lugar de `/etc/os-release`, usado nos testes do instalador; na família Arch (Arch, CachyOS, EndeavourOS, Manjaro, BigLinux, Garuda) e no Bluefin, Aurora e Bazzite o instalador só aceita a edição `linux` |
| `SETUPVIBE_INSTALL_DIR` | pasta de destino do `install.sh`, o instalador de Linux e macOS; com a edição `wsl`, o `install.sh` recusa com 11 e indica o `install.ps1` |

O `install.ps1` exige um Windows cliente x64 com build 22621 ou mais novo, instala em `%LOCALAPPDATA%\Programs\SetupVibe\setupvibe.exe` e acrescenta a pasta ao PATH do usuário.

```powershell
irm https://raw.githubusercontent.com/promovaweb/setupvibe/v2/install.ps1 | iex   # instala a release estável
$env:SETUPVIBE_INSTALL_DRY_RUN = "1"   # o próximo install.ps1 só mostra o plano
& ([scriptblock]::Create((irm https://raw.githubusercontent.com/promovaweb/setupvibe/v2/install.ps1))) --edition wsl   # instala e salva a WSL
```
