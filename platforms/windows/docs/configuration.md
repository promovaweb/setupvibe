# Configuração e credenciais

A edição Windows guarda preferências, estado e cofre em
`%USERPROFILE%\.setupvibe`, que os manuais escrevem como `~/.setupvibe/`.
`SETUPVIBE_HOME` troca essa pasta. `{{bin}} config path` mostra os caminhos
efetivos.

## Arquivos em `~/.setupvibe/`

| Arquivo | Conteúdo | Quem grava |
| --- | --- | --- |
| `settings.json` | preferências em texto claro, chaves em notação de ponto | `config set`, `config unset` e a TUI quando você troca idioma, modo, tema de cores, mouse ou ícones |
| `credentials.json` | envelope AES-256-GCM com os segredos | `credentials set`, `credentials remove`, `credentials clear`, `credentials rotate-key` |
| `master.key` | 32 bytes em hexadecimal, criados na primeira gravação do cofre | `credentials set` e `credentials rotate-key` |
| `edition.json` | edição salva para o usuário atual | `edition set` e o menu de edições da TUI |
| `config.json` | edição, sistema, usuário, registro do `init`, `nativeHost`, canal e `migratedFromV1` | `init`, `auto`, `install`, `doctor --fix`, `migrate` |
| `selection.json` | itens escolhidos, com `adopted` para o que já existia | `init`, `auto`, `install`, `check` e `doctor --fix` |
| `run.lock` | PID da execução que está reparando o kit | `init`, `auto`, `install`, `doctor --fix` |
| `logs/` | um arquivo por execução, com segredos mascarados | todo command que executa um plano |
| `backups/` | cópias dos arquivos anteriores a uma mudança | `migrate` |
| `ecosystem/skills/` | recibos das skills instaladas | `skill install`, `skill update`, `skill remove` |
| `state/update-check.json` | cache de seis horas da checagem de versão | toda execução que anuncia versão nova |

### `config.json`

| Campo | Conteúdo |
| --- | --- |
| `edition` | edição que rodou o `init`, aqui `windows` |
| `system` | sistema detectado, aqui `windows` |
| `user` | conta do Windows que rodou o kit |
| `init` | `done`, `at`, `version`, `system` e `prerequisites` |
| `nativeHost` | alvo (`host`, `user`, `arch`, `home`) e os achados da última reconciliação |
| `channel` | canal lido pelo `upgrade`: `stable` ou `beta` |
| `migratedFromV1` | data e origem gravadas pelo `migrate` |

## `settings.json`

As chaves são as mesmas nas sete edições. Algumas aceitam valores que só
servem noutra edição; a coluna Efeito diz o que vale no Windows.

| Chave | Tipo | Padrão | Valores | Efeito |
| --- | --- | --- | --- | --- |
| `output.format` | `enum` | `text` | `text`, `json` | formato padrão da saída quando `--json` não é passado |
| `output.colors` | `boolean` | `true` | `true`, `false` | cores ANSI na saída de texto; `NO_COLOR` sempre desliga |
| `tui.initialTab` | `enum` | `overview` | `overview`, `inventory`, `user`, `doctor`, `logs`, `tailscale`, `machine`, `about`, `wsl`, `qemu`, `proxmox`, `ansible`, `machines`, `docker`, `service` | módulo aberto ao iniciar a TUI; `qemu` só existe na Omarchy, `proxmox` e `machines`, na Remote, Omarchy, Linux e Server, e `ansible`, em todas menos Windows; aqui, todos eles abrem o Início |
| `tui.language` | `enum` | `pt-BR` | `pt-BR`, `en` | idioma da TUI e do `docs` sem `--lang` |
| `tui.icons` | `boolean` | `true` | `true`, `false` | ícones da Nerd Font; desligue sem uma Nerd Font no terminal |
| `tui.mouse` | `boolean` | `true` | `true`, `false` | clique e roda do mouse na TUI |
| `shell.agentAliases` | `boolean` | `true` | `true`, `false` | aliases de agentes das edições Unix; sem efeito no Windows, que não tem `shell apply` |
| `omarchy.exposePhp` | `boolean` | `true` | `true`, `false` | só age na edição Omarchy, onde liga os links de `php`, `composer` e `laravel` em `~/.local/bin`; sem efeito nesta edição |
| `tui.theme` | `enum` | `night` | `night`, `day`, `terminal` | modo de brilho da TUI, independente de `tui.palette`; a tecla `T` grava aqui |
| `tui.palette` | `enum` | `marinho` | `marinho`, `petroleo`, `marca`, `monocromo`, `ambar`, `fosforo`, `floresta`, `oceano`, `ameixa`, `vinho`, `cobre`, `promovaweb`, `tokyonight`, `indigo`, `ametista`, `carmim`, `brasa`, `farol`, `fucsia`, `jade`, `linho` | tema de cores da máquina em truecolor na TUI, independente de `tui.theme`; `marinho` é o padrão e `petroleo` preserva o tema anterior |
| `service.host` | `string` | `0.0.0.0` | endereço IP ou nome de host | endereço de `service run`; `127.0.0.1` deixa o serviço só local, sem TLS próprio. Só as edições Remote, Omarchy, Linux e Server usam. |
| `service.port` | `number` | `7373` | de 1 a 65535 | porta TCP de `service run`; valor fora da faixa sai com `CONFIG` (3). Só as edições Remote, Omarchy, Linux e Server usam. |
| `service.directories` | `string` | `""` (vazio) | caminhos absolutos separados por vírgula | pastas cujo tamanho o serviço mede a cada 10 minutos; caminho relativo sai com `CONFIG` (3). Só as edições Remote, Omarchy, Linux e Server usam. |
| `service.docker_logs_max_mb` | `number` | `500` | inteiro a partir de 1 | espaço total em disco, em MB, do histórico guardado dos logs do Docker de todas as fontes; passou dele, os dias mais antigos saem primeiro; valor abaixo de 1 sai com `CONFIG` (3). Só as edições Remote, Omarchy, Linux e Server usam. |
| `docker.stackSearchPaths` | `string` | `~/stacks*,~/stacks-internos,/opt/stacks,/srv,~` | caminhos absolutos ou iniciados por `~`, separados por vírgula | pastas ou padrões `~/` varridos (até 3 níveis) por `docker stack candidates`; caminho relativo sai com `CONFIG` (3). Só as edições Remote, Omarchy, Linux e Server usam. |
| `telemetry.enabled` | `boolean` | `false` | `true`, `false` | reservado; o binário não envia nada |

### Exemplos de `config set`

```powershell
{{bin}} config set tui.language en
{{bin}} config set tui.initialTab wsl
{{bin}} config set output.format json
{{bin}} config set tui.icons false
{{bin}} config set tui.theme terminal
{{bin}} config set tui.palette petroleo
```

### Exemplos de `config get`

```powershell
{{bin}} config get tui.language
{{bin}} config get tui.initialTab
{{bin}} config get output.format
{{bin}} config get tui.icons
{{bin}} config get tui.theme
```

### Exemplos de `config unset`

```powershell
{{bin}} config unset tui.language
{{bin}} config unset tui.initialTab
{{bin}} config unset output.format
{{bin}} config unset tui.icons
{{bin}} config unset tui.theme
```

### Os outros subcommands

| Command | O que faz |
| --- | --- |
| `config list` (alias `ls`) | cada chave com o valor efetivo |
| `config path` | a pasta de dados e o caminho de cada arquivo |
| `config schema` | as chaves com tipo, padrão e descrição |
| `config export [arquivo]` | a seleção e a identidade do Git como arquivo de respostas |
| `config import <arquivo>` | instala os itens do arquivo pelo plano comum; no Windows, prefira `auto --config` |

O arquivo de respostas usado por `auto --config` aceita `profile`,
`only`, `exclude` e `git` (`name`, `email`). Um arquivo com credenciais é
recusado com 3.

## `credentials.json`

O cofre guarda segredos cifrados com AES-256-GCM. A chave mestra vem de
`SETUPVIBE_MASTER_KEY`, quando definida, ou de `master.key`. Nenhum command
imprime um valor sem `--reveal`, e nenhuma tool do MCP devolve valores.

| Command | O que faz |
| --- | --- |
| `credentials set <name>` | grava um valor; sem `--stdin`, digita sem eco |
| `credentials get <name>` | mostra o valor mascarado; `--reveal` mostra em claro |
| `credentials list` | lista os nomes, sem valores |
| `credentials remove <name>` | apaga um nome |
| `credentials status` | mostra a origem da chave e quantos nomes existem |
| `credentials clear --yes` | apaga o cofre inteiro |
| `credentials rotate-key` | gera chave nova, recifra o cofre e grava `master.key` |

```powershell
$env:GH_TOKEN | {{bin}} credentials set github.token --stdin
{{bin}} credentials status
```

## Variáveis de ambiente

O binário e o `install.ps1` leem as variáveis abaixo no código que roda na
edição Windows. A coluna Efeito no Windows separa as que mudam esta edição das que o
código comum lê e o kit nativo ignora.

| Variável | Efeito no Windows |
| --- | --- |
| `SETUPVIBE_HOME` | pasta de dados no lugar de `%USERPROFILE%\.setupvibe` |
| `SETUPVIBE_LANG` | idioma da TUI e do `docs` (`pt-BR` ou `en`) |
| `SETUPVIBE_ICONS` | `0` desliga os ícones da Nerd Font |
| `SETUPVIBE_VERBOSE` | `1` mostra cada sondagem do kit e a saída completa dos passos |
| `SETUPVIBE_SUDO_FD` | uso interno do serviço web das edições `remote`, `linux` e `omarchy` (spec 0036): número do descritor herdado que traz a senha do sudo digitada na web; o binário lê o descritor uma vez, fecha e apaga a variável, que nunca carrega a senha; aceita só 3 ou mais; não defina à mão |
| `SETUPVIBE_OPERATION_ACTOR` | uso interno do serviço web e do MCP para gravar o autor das execuções do Ansible no histórico (`session`, `key:<prefix>` ou `mcp`); sem efeito no Windows |
| `SETUPVIBE_MASTER_KEY` | chave mestra do cofre, 64 caracteres hexadecimais; também a chave nova de `credentials rotate-key --from-env` |
| `SETUPVIBE_PROFILE` | perfil do `auto` (`essencial` ou `none`) |
| `SETUPVIBE_ONLY` | IDs acrescentados pelo `auto`, separados por vírgula |
| `SETUPVIBE_EXCLUDE` | IDs tirados pelo `auto`, separados por vírgula |
| `SETUPVIBE_CA_FILE` | arquivo PEM de autoridades extras para os downloads do binário |
| `SETUPVIBE_CACHE_DIR` | pasta de cache dos downloads do binário |
| `SETUPVIBE_EDITION` | lida pelo `install.ps1`: edição gravada na instalação (`windows` ou `wsl`) |
| `SETUPVIBE_CHANNEL` | lida pelo `install.ps1`: canal (`stable` ou `beta`) |
| `SETUPVIBE_VERSION` | lida pelo `install.ps1`: versão exata a instalar |
| `SETUPVIBE_INSTALL_DRY_RUN` | lida pelo `install.ps1`: `1` mostra o que seria baixado, sem instalar |
| `SETUPVIBE_GIT_NAME` | lida pelo resolvedor comum do `auto`; o kit do Windows usa só o `git.name` do arquivo de `--config` |
| `SETUPVIBE_GIT_EMAIL` | lida pelo resolvedor comum do `auto`; o kit do Windows usa só o `git.email` do arquivo de `--config` |
| `SETUPVIBE_USER` | lida pelo resolvedor comum do `auto`; sem efeito no Windows |
| `SETUPVIBE_SSH_KEY` | lida pelo resolvedor comum do `auto`; sem efeito no Windows |
| `SETUPVIBE_TIMEZONE` | lida pelo resolvedor comum do `auto`; sem efeito no Windows |
| `SETUPVIBE_REBOOT` | lida pelo resolvedor comum do `auto`; sem efeito no Windows, que pede o reinício com 20 |
| `SETUPVIBE_KEEP_NOPASSWD` | lida pelo resolvedor comum do `auto`; sem efeito no Windows |
| `SETUPVIBE_AUTO_CREATED_NOPASSWD` | interna do `auto` como root no Linux; sem efeito no Windows |
| `SETUPVIBE_PM2_AUTOSTART` | lida pelo resolvedor comum do `auto`; sem efeito no Windows |
| `SETUPVIBE_TAILSCALE_SSH` | lida pelo resolvedor comum do `auto`; sem efeito no Windows |
| `SETUPVIBE_SWARM_MANAGER` | Docker Swarm da Server; sem efeito no Windows |
| `SETUPVIBE_SWARM_TOKEN` | Docker Swarm da Server, mascarada nos logs; sem efeito no Windows |
| `SETUPVIBE_SWARM_ADVERTISE_ADDR` | Docker Swarm da Server; sem efeito no Windows |
| `SETUPVIBE_SWARM_ENCRYPTED` | Docker Swarm da Server; sem efeito no Windows |

```powershell
$env:SETUPVIBE_LANG = "en"; {{bin}} docs troubleshooting
$env:SETUPVIBE_ONLY = "specsfy,clickupfy"; {{bin}} auto --dry-run
```

Também valem `NO_COLOR=1`, que desliga as cores, e `CLAUDE_CONFIG_DIR`, que
muda o destino das skills do Claude Code no escopo `user`.
