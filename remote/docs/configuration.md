# Configuração e credenciais da Remote

Tudo que o `{{bin}}` persiste fica em `~/.setupvibe/`. A pasta é criada com
0700 e os arquivos de dados com 0600. A edição Remote compartilha a pasta e o
prefixo `SETUPVIBE_` com o núcleo.

## Arquivos em `~/.setupvibe/`

| Caminho | O que guarda | Quem escreve |
| --- | --- | --- |
| `settings.json` | preferências em texto claro | `config set`, `config unset`, a TUI e `PATCH /api/v1/settings` (`tui.palette`) |
| `credentials.json` | envelope AES-256-GCM com os segredos | `credentials set` e os demais subcommands |
| `master.key` | 32 bytes em hexadecimal | `credentials set`, `credentials rotate-key` |
| `edition.json` | edição salva para o usuário atual | `setupvibe edition set remote`, menu da TUI |
| `config.json` | usuário, sistema, registro do `init`, Git e `network` | `init`, `auto`, `user create`, `user sudo`, `user nopasswd`, `migrate` |
| `selection.json` | itens escolhidos, versão instalada e status do check | `init`, `auto`, `install`, `remove`, `update`, `check` e `doctor` |
| `external.json` | apps do mise fora do inventário | `install --external` |
| `last-run.json` | resultado completo do último `auto` | `auto` |
| `run.lock` | PID da execução que altera a máquina | `auto` e a fase de usuário do `init` |
| `logs/<data>-<command>.log` | um evento NDJSON por linha, com segredos mascarados | todo comando que executa um plano |
| `backups/` | cópia de um arquivo antes da primeira mudança | `shell apply`, `migrate` |
| `state/update-check.json` | cache de seis horas da checagem de versão | execução que anuncia versão nova |
| `state/service-runtime.json` | PID, versão, executável e edição do serviço em execução, para o aviso de reinício do módulo Serviço da TUI | `service run` ao subir |
| `shell/` | aliases, `aliases-agents.sh` e `tmux.conf` carregados pelo shell | `shell apply` |
| `tmp/` | download temporário de um método de instalação | métodos `installer` e `archive` |

O `doctor` lista os restos do SetupVibe 1 nessa pasta, como
`bin/ssh_copy_id` e `portainer-compose.yml`. O `migrate` trata os dois.

## `config.json`

O arquivo é estado, não preferência. Use os comandos; o campo `channel` é a
exceção e hoje só muda editando o arquivo.

| Campo | Conteúdo |
| --- | --- |
| `schemaVersion` | versão do formato; um binário antigo recusa um arquivo mais novo |
| `user` | conta de trabalho criada ou adotada |
| `edition` | `remote` depois do `init` |
| `system` | `debian`, `ubuntu` ou `wsl` |
| `init` | `done`, `at`, a versão que concluiu e os pré-requisitos |
| `git` | `name` e `email` usados quando o Git global estava vazio |
| `channel` | canal lido pelo `upgrade`: `stable` ou `beta` |
| `network` | `caFile` e `cacheDir` fixos da máquina |
| `migratedFromV1` | data e edição de origem gravadas pelo `migrate` |
| `nopasswd` | sudo sem senha registrado para a conta de trabalho. Administrar outra conta preserva esse valor |

O bloco `network` evita repetir opção em toda execução. Grave-o no
`~/.setupvibe/config.json`; não há comando que escreva esse campo.

```json
{ "network": { "caFile": "/etc/ssl/certs/corp.pem", "cacheDir": "/srv/setupvibe-cache" } }
```

## `settings.json`

| Key | Tipo | Padrão | Valores aceitos | Efeito |
| --- | --- | --- | --- | --- |
| `output.format` | enum | `text` | `text`, `json` | formato padrão quando `--json` não é passado |
| `output.colors` | boolean | `true` | `true`, `false` | cores ANSI na saída de texto |
| `tui.initialTab` | enum | `overview` | `overview`, `inventory`, `user`, `doctor`, `logs`, `tailscale`, `machine`, `about`, `wsl`, `qemu`, `proxmox`, `ansible`, `machines`, `docker`, `service` | módulo aberto quando a TUI inicia; na Remote, `wsl` e `qemu` abrem o Início |
| `tui.language` | enum | `pt-BR` | `pt-BR`, `en` | idioma da TUI e da documentação |
| `tui.icons` | boolean | `true` | `true`, `false` | ícones da Nerd Font |
| `tui.mouse` | boolean | `true` | `true`, `false` | clique e roda na TUI |
| `tui.theme` | enum | `night` | `night`, `day`, `terminal` | modo de brilho da TUI, independente de `tui.palette`; `T` e o ícone do cabeçalho gravam aqui |
| `tui.palette` | enum | `marinho` | `marinho`, `petroleo`, `marca`, `monocromo`, `ambar`, `fosforo`, `floresta`, `oceano`, `ameixa`, `vinho`, `cobre`, `promovaweb`, `tokyonight`, `indigo`, `ametista`, `carmim`, `brasa`, `farol`, `fucsia`, `jade`, `linho` | tema de cores da máquina compartilhado entre a TUI e a web (`GET`/`PATCH /api/v1/settings`, `GET /api/v1/system`), independente de `tui.theme`; `marinho` é o padrão e `petroleo` preserva o tema anterior |
| `shell.agentAliases` | boolean | `true` | `true`, `false` | aliases `cco`, `cxo`, `oco`, `cx` e `oc`; rode `shell apply` depois |
| `omarchy.exposePhp` | boolean | `true` | `true`, `false` | só age na edição Omarchy, onde liga os links de `php`, `composer` e `laravel` em `~/.local/bin`; sem efeito nesta edição |
| `service.host` | string | `0.0.0.0` | endereço IP ou nome de host | endereço de `service run`; `127.0.0.1` deixa o serviço só local, sem TLS próprio. |
| `service.port` | number | `7373` | de 1 a 65535 | porta TCP de `service run`; valor fora da faixa sai com `CONFIG` (3). |
| `service.directories` | string | `""` (vazio) | caminhos absolutos separados por vírgula | pastas cujo tamanho o serviço mede a cada 10 minutos; caminho relativo sai com `CONFIG` (3). |
| `service.docker_logs_max_mb` | number | `500` | inteiro a partir de 1 | espaço total em disco, em MB, do histórico guardado dos logs do Docker de todas as fontes; passou dele, os dias mais antigos saem primeiro; valor abaixo de 1 sai com `CONFIG` (3). |
| `docker.stackSearchPaths` | string | `~/stacks*,~/stacks-internos,/opt/stacks,/srv,~` | caminhos absolutos ou iniciados por `~`, separados por vírgula | pastas ou padrões `~/` varridos (até 3 níveis) por `docker stack candidates` na busca de arquivos fonte de stacks Swarm; caminho relativo sai com `CONFIG` (3). |
| `telemetry.enabled` | boolean | `false` | `true`, `false` | reservado; o binário não envia nada |

Para boolean, o `config set` aceita `true`/`false`, `yes`/`no`, `1`/`0` e
`on`/`off`. Para enum, aceita só um valor da coluna de valores. Qualquer outro
texto devolve exit code 3 (`CONFIG`). Uma key fora do schema é gravada como
texto e a saída avisa.

### `config set`

```bash
{{bin}} config set output.format json                 # scripts que já leem --json
{{bin}} config set tui.theme day                      # terminal com fundo claro
{{bin}} config set tui.palette petroleo               # escolhe um dos 21 temas de cor da máquina
{{bin}} config set tui.initialTab inventory           # abre direto no Inventário
{{bin}} config set shell.agentAliases false           # sem aliases que pulam confirmação
{{bin}} config set output.colors off                  # saída sem ANSI em um pipe
```

### `config get`

```bash
{{bin}} config get tui.language                       # pt-BR
{{bin}} config get tui.initialTab --json              # {"key":"tui.initialTab","value":"overview"}
{{bin}} config get output.format                      # text, quando nunca foi gravado
{{bin}} config get shell.agentAliases                 # true
{{bin}} config get editor.preferred                   # exit 3 quando a key não existe
```

### `config unset`

```bash
{{bin}} config unset output.format                    # remove o json gravado
{{bin}} config unset tui.theme                        # volta a night
{{bin}} config unset telemetry.enabled                # remove a key reservada
{{bin}} config unset shell.agentAliases               # os aliases voltam ligados
{{bin}} config unset editor.preferred                 # exit 0, avisa que não estava gravada
```

`config export` grava a seleção e o Git em um arquivo de respostas;
`config import` repete a seleção em outra máquina. O arquivo não carrega
segredo.

```bash
{{bin}} config export /tmp/selecao.json
{{bin}} config import /tmp/selecao.json --dry-run
```

## Credenciais

O cofre cifra o arquivo com AES-256-GCM e usa uma master key de 32 bytes, vinda
de `SETUPVIBE_MASTER_KEY` (64 caracteres hexadecimais) ou de `master.key`. Gere
uma chave com `openssl rand -hex 32`. O valor nunca entra por argumento: o
`credentials set` lê do stdin ou do terminal.

```bash
{{bin}} credentials set github.token
{{bin}} credentials get github.token
{{bin}} credentials status --json
{{bin}} credentials rotate-key
```

Um name inexistente, cofre ilegível ou chave ausente devolve 4. Nenhuma tool
MCP devolve valor de credencial.

## Variáveis de ambiente

| Variável | Efeito |
| --- | --- |
| `SETUPVIBE_HOME` | troca `~/.setupvibe/`, inclusive os arquivos de estado |
| `SETUPVIBE_LANG` | fixa o idioma em `pt-BR` ou `en` |
| `SETUPVIBE_ICONS` | `0` troca os ícones da TUI por símbolos comuns |
| `NO_COLOR` | desliga as cores na saída de texto |
| `HTTPS_PROXY`, `HTTP_PROXY`, `NO_PROXY`, `ALL_PROXY` | proxy de todo download |
| `SETUPVIBE_CA_FILE` | bundle de CA corporativa |
| `SETUPVIBE_CACHE_DIR` | pasta única de downloads |
| `SETUPVIBE_VERBOSE` | `1` mostra a saída completa de cada comando |
| `SETUPVIBE_SUDO_FD` | uso interno do serviço web das edições `remote`, `linux` e `omarchy` (spec 0036): número do descritor herdado que traz a senha do sudo digitada na web; o binário lê o descritor uma vez, fecha e apaga a variável, que nunca carrega a senha; aceita só 3 ou mais; não defina à mão |
| `SETUPVIBE_OPERATION_ACTOR` | uso interno do serviço web e do MCP para gravar o autor das execuções do Ansible no histórico (`session`, `key:<prefix>` ou `mcp`; padrão `cli` fora do serviço); não defina à mão |
| `SETUPVIBE_USER` | conta de trabalho |
| `SETUPVIBE_SSH_KEY` | chave pública ou arquivo com ela |
| `SETUPVIBE_GIT_NAME`, `SETUPVIBE_GIT_EMAIL` | identidade do Git |
| `SETUPVIBE_PROFILE` | perfil do inventário |
| `SETUPVIBE_ONLY`, `SETUPVIBE_EXCLUDE` | itens a acrescentar ou deixar de fora |
| `SETUPVIBE_TIMEZONE` | fuso horário |
| `SETUPVIBE_REBOOT` | `1` reinicia e retoma o `auto` |
| `SETUPVIBE_KEEP_NOPASSWD` | `1` mantém a regra de sudo criada pelo `auto` |
| `SETUPVIBE_PM2_AUTOSTART` | `1` sobe o PM2 e os apps salvos no boot |
| `SETUPVIBE_TAILSCALE_SSH` | `1` liga o Tailscale SSH depois de entrar na tailnet |
| `TAILSCALE_AUTHKEY` | chave de inscrição do Tailscale, lida e descartada |
| `GH_TOKEN`, `GITHUB_TOKEN` | token herdado por ferramentas que o leem |
| `SSHPASS` | senha usada por `ssh copy-id` quando `--password-stdin` não é passado |
| `SETUPVIBE_AUTO_CREATED_NOPASSWD` | interna: o segundo processo do `auto` sabe que a regra de sudo é temporária |
| `SETUPVIBE_SWARM_MANAGER`, `SETUPVIBE_SWARM_TOKEN`, `SETUPVIBE_SWARM_ADVERTISE_ADDR`, `SETUPVIBE_SWARM_ENCRYPTED` | lidas pelo `auto` de todas as edições, sem efeito na Remote |
| `SETUPVIBE_EDITION` | edição que o instalador grava: `remote`, `macos`, `windows`, `wsl`, `omarchy`, `linux` ou `server`; a edição passada como argumento vence |
| `SETUPVIBE_CHANNEL` | canal do instalador, `stable` (padrão) ou `beta` |
| `SETUPVIBE_VERSION` | versão exata a instalar, no lugar da última do canal |
| `SETUPVIBE_INSTALL_DIR` | pasta do binário; padrão `~/.local/bin`, ou `/usr/local/bin` como root |
| `SETUPVIBE_INSTALL_DRY_RUN` | `1` mostra o que o instalador faria, sem baixar nem gravar |
| `SETUPVIBE_OS_RELEASE` | lida pelo `install.sh`: caminho de outro arquivo `os-release` no lugar de `/etc/os-release`, usado nos testes do instalador; na família Arch (Arch, CachyOS, EndeavourOS, Manjaro, BigLinux, Garuda) e no Bluefin, Aurora e Bazzite o instalador só aceita a edição `linux` |

As respostas valem quando a opção correspondente não foi passada. A ordem é
opção, depois variável, depois arquivo `--config`. Segredos nunca entram em
`argv`; o log substitui o valor por `***`.

## Rede e cache

Proxy, CA e cache valem para todo download e todo comando do plano. Em uma
rede corporativa, aponte o bundle e a pasta de cache uma vez:

```bash
{{bin}} auto --ca-file /etc/ssl/certs/corp.pem --cache-dir /srv/setupvibe-cache
{{bin}} install node --verbose
```

Com o cache quente, um download fixado no inventário instala sem rede. O
`--verbose` mostra cada `argv` e a saída completa. Para investigar uma falha de
rede, comece pelo `doctor`.

## Conta e permissões do serviço

O serviço (`{{bin}} service run`) tem uma única conta por instalação, guardada
em `~/.setupvibe/service.db`, e não em `settings.json`. Por isso as
permissões não aparecem em `config list` e não mudam com `config set`.

Na primeira subida sem conta, o serviço gera um código de configuração de 10
caracteres em dois grupos (`K7Q2M-9XH4P`) e o mostra uma vez na saída padrão;
`{{bin}} service status` repete o código enquanto a conta não existe. A tela de criação da conta pede esse código, um PIN de exatamente 6 dígitos e as duas permissões; a conta não tem nome de usuário. PIN fraco é recusado: seis dígitos iguais, sequências crescentes ou decrescentes (`123456`, `654321`, `012345`) e PINs comuns (`121212`, `112233`). O código
nunca sai numa resposta HTTP nem no log, e deixa de existir quando a conta é
criada.

| Permissão | Padrão | Onde muda | Efeito |
| --- | --- | --- | --- |
| `apiEnabled` | desligada até a conta ser criada | criação da conta e configurações da web (`PATCH /api/v1/settings`) | ligada, a API aceita `Authorization: Bearer svk_...`; desligada, toda chamada com chave recebe 403 `api_disabled` e a web segue pela sessão. |
| `dockerEnabled` | desligada até a conta ser criada | criação da conta e configurações da web | ligada, o coletor e as rotas do Docker usam o socket a partir do ciclo seguinte; desligada, o socket não recebe nenhuma conexão. |

O que fica no banco: o hash argon2id do PIN, o digest SHA-256 de cada sessão e da chave da API, o prefixo de 8 caracteres da chave e os eventos de acesso (`auth_events`, 30 dias). PIN, token de sessão e chave completa nunca são gravados. A sessão vale 7 dias sem uso e no máximo 30 dias, no cookie `setupvibe_session` (`HttpOnly`, `SameSite=Strict`).

Dois limites protegem o PIN. Cinco erros do mesmo endereço em 15 minutos levam a HTTP 429 `too_many_attempts`. Vinte PINs errados em uma hora, somando todos os endereços, travam a entrada para todos por 15 minutos: o login e a troca de PIN respondem HTTP 423 `login_locked`, com `Retry-After`, e o evento `login_locked` vai para o log e para `auth_events`. Com os dois limites, percorrer o milhão de PINs leva anos. `{{bin}} service status` mostra a trava. PIN esquecido ou entrada travada: `{{bin}} service reset-pin`, no terminal da máquina, define um PIN novo, encerra as sessões e destrava a entrada.

Ao atualizar de uma versão com usuário e senha, a migration 0004 de `service.db` apaga a senha e as sessões e devolve o serviço à primeira execução: um código de configuração novo aparece no terminal e em `{{bin}} service status`, e a tela de criação pede o PIN. A chave da API, a URL do MCP, as permissões e as estatísticas continuam.

## Aviso de atualização na web

Toda tela da web depois do login mostra uma faixa no topo quando há algo a
fazer numa atualização. A faixa nunca aparece na tela de entrada nem na
criação da conta, e sem rede (`source: "offline"`) não aparece nada.

| Momento | O que a faixa mostra | O que fazer |
| --- | --- | --- |
| Versão nova publicada | "Nova versão X disponível", o link do changelog e o instalador | copiar e rodar no terminal: `curl --proto '=https' --tlsv1.2 -fsSL https://raw.githubusercontent.com/promovaweb/setupvibe/v2/install.sh \| sh` |
| Binário novo no disco, serviço na versão antiga | "SetupVibe X instalado; reinicie o serviço para usar a versão nova" e o command de reinício | com a unit, `sudo systemctl restart setupvibe`; sem ela, parar o `{{bin}} service run` (Ctrl+C) e subir de novo |
| Serviço reiniciado, aba antiga | "A interface foi atualizada para X" e o botão Recarregar | recarregar a página quando não houver formulário aberto |

As duas primeiras faixas têm "Dispensar aviso": a escolha fica no navegador,
por versão, e a faixa volta quando sai outra versão. A web nunca reinicia o
serviço nem recarrega a página sozinha.

O serviço lê a versão do próprio executável a cada minuto: confere o arquivo
e só roda `<binário> --version`, com 3 s no máximo, quando ele muda. A API
expõe o resultado em `GET /api/v1/system`, no campo `update.installed`
(`version`, `restartRequired`, `restartCommand` e `restartMode`), ao lado
de `update.changelog` e `update.installCommand`. O módulo Serviço da TUI
mostra o mesmo aviso de reinício, lendo `state/service-runtime.json`.
