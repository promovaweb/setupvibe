# Configuração e credenciais

Tudo que o `{{bin}}` persiste fica em `~/.setupvibe/`. A pasta é criada com
0700 e os arquivos de dados são gravados com 0600.
As edições compartilham a pasta de dados e o prefixo `SETUPVIBE_`.

## Arquivos em `~/.setupvibe/`

| Caminho | O que guarda | Quem escreve |
| --- | --- | --- |
| `settings.json` | preferências em texto claro; keys em notação de ponto | `config set`, `config unset`, a TUI (idioma, modo, tema de cores, mouse ou ícones) e `PATCH /api/v1/settings` (`tui.palette`) |
| `credentials.json` | envelope AES-256-GCM com os segredos | `credentials set`, `credentials remove`, `credentials clear`, `credentials rotate-key` |
| `master.key` | 32 bytes em hexadecimal, criados na primeira gravação do cofre | `credentials set` e `credentials rotate-key` |
| `edition.json` | edição salva para o usuário atual | `setupvibe edition set`, menu de edições da TUI |
| `config.json` | usuário, sistema detectado, registro do `init`, identidade do Git, canal de release, `network` e `migratedFromV1` | `init`, `auto`, `user create`, `user sudo`, `user nopasswd`, `migrate`; o `self uninstall` apaga |
| `selection.json` | itens escolhidos, versão instalada e status do último check | `install`, `remove`, `update`, `auto`, `init`, `check` e `doctor` |
| `external.json` | apps instalados pelo mise fora do inventário | `install --external`, `remove --external` |
| `last-run.json` | resultado completo do último `auto`, passo por passo | `auto` |
| `run.lock` | PID da execução que está alterando a máquina | `auto` |
| `logs/<data>-<command>.log` | um evento NDJSON por linha, com segredos mascarados | todo command que executa um plano |
| `backups/` | cópia de um arquivo do usuário antes da primeira mudança e antes de cada migração de schema | `shell apply`, `migrate`, `readState` |
| `state/update-check.json` | cache de seis horas da checagem de versão | toda execução que anuncia versão nova |
| `state/service-runtime.json` | PID, versão, executável e edição do serviço em execução, para o aviso de reinício do módulo Serviço da TUI | `service run` ao subir |
| `state/security.json` | estado de UFW, fail2ban e dos arquivos antes do módulo de segurança | `security apply` |
| `shell/aliases.sh`, `shell/aliases-agents.sh`, `shell/tmux.conf` | arquivos carregados por `~/.zshrc`, `~/.bashrc` e `~/.tmux.conf` | `shell apply` |
| `tmp/` | instalador ou script baixado durante a execução | métodos `installer` e `archive` |

Restos do SetupVibe 1 também aparecem nessa pasta e não são apagados sem
confirmação: `bin/ssh_copy_id`, `portainer-compose.yml` e, no Windows,
`windows-utilities.json`. O `{{bin}} migrate` trata os dois primeiros; o
`{{bin}} doctor` lista todos.

### `config.json`

O arquivo é estado, não preferência. Use os commands; o campo `channel` é a
exceção e hoje só muda editando o arquivo.

| Campo | Conteúdo |
| --- | --- |
| `schemaVersion` | versão do formato; um binário antigo recusa um arquivo mais novo e pede `upgrade` |
| `user` | usuário de trabalho criado ou adotado |
| `edition` | edição que rodou o `init`: `remote`, `macos`, `windows`, `wsl`, `omarchy`, `linux` ou `server` |
| `system` | sistema detectado (`ubuntu`, `debian`, `mint`, `zorin`, `arch`, `omarchy`, `macos`, `windows` ou `wsl`) |
| `init` | `done`, `at` e a versão que concluiu o `init` |
| `git` | `name` e `email` usados quando o Git global estava vazio |
| `channel` | canal lido pelo `upgrade` e pelo aviso de versão: `stable` ou `beta` |
| `network` | `caFile` e `cacheDir` fixos da máquina, ver [Rede e cache](#rede-e-cache) |
| `migratedFromV1` | data e edição de origem gravadas pelo `migrate` |
| `shell` | lugar antigo do interruptor `agentAliases`; o `settings.json` é lido primeiro |
| `nopasswd` | `true` quando o SetupVibe registrou sudo sem senha para o usuário de trabalho |

O bloco `network` evita repetir opção em toda execução. Grave-o no
`~/.setupvibe/config.json`; não há command que escreva esse campo.

```json
{ "network": { "caFile": "/etc/ssl/certs/corp.pem", "cacheDir": "/srv/setupvibe-cache" } }
```

## `settings.json`

O schema vem de `SETTINGS_SCHEMA` em `shared/core/config/settings.ts`. Uma key
fora do schema é aceita como texto, para projetos derivados.

| Key | Tipo | Padrão | Valores aceitos | Efeito |
| --- | --- | --- | --- | --- |
| `output.format` | enum | `text` | `text`, `json` | formato padrão da saída do CLI quando `--json` não é passado |
| `output.colors` | boolean | `true` | `true`, `false` | cores ANSI na saída de texto; `NO_COLOR` sempre desliga |
| `tui.initialTab` | enum | `overview` | `overview` (Início), `inventory`, `user`, `doctor`, `logs`, `tailscale`, `machine`, `about`, `wsl` (Windows e WSL), `qemu` (Omarchy), `proxmox` (Remote, Omarchy, Linux e Server), `ansible` (todas, menos Windows), `machines` (Remote, Omarchy, Linux e Server), `docker` (Remote, Omarchy, Linux e Server), `service` (Remote, Omarchy, Linux e Server) | módulo aberto quando a TUI inicia; `--tab` tem prioridade |
| `tui.language` | enum | `pt-BR` | `pt-BR`, `en` | idioma da TUI; a tecla `L` e o seletor `PT · EN` gravam aqui |
| `tui.icons` | boolean | `true` | `true`, `false` | ícones da Nerd Font; `false` troca por símbolos que toda fonte tem |
| `tui.mouse` | boolean | `true` | `true`, `false` | clique em cartões, itens, botões e teclas, e roda para rolar |
| `tui.theme` | enum | `night` | `night`, `day`, `terminal` | modo de brilho da TUI, independente de `tui.palette`; a tecla `T` e o ícone no cabeçalho trocam e gravam aqui |
| `tui.palette` | enum | `marinho` | `marinho`, `petroleo`, `marca`, `monocromo`, `ambar`, `fosforo`, `floresta`, `oceano`, `ameixa`, `vinho`, `cobre`, `promovaweb`, `tokyonight`, `indigo`, `ametista`, `carmim`, `brasa`, `farol`, `fucsia`, `jade`, `linho` | tema de cores da máquina compartilhado entre a TUI e a web (`GET`/`PATCH /api/v1/settings`, `GET /api/v1/system`), independente de `tui.theme`; `marinho` é o padrão e `petroleo` preserva o tema anterior |
| `shell.agentAliases` | boolean | `true` | `true`, `false` | escreve `cco`, `cxo`, `oco`, `cx` e `oc`, que abrem os agentes sem confirmação; rode `{{bin}} shell apply` depois |
| `omarchy.exposePhp` | boolean | `true` | `true`, `false` | só age na edição Omarchy, onde liga os links de `php`, `composer` e `laravel` em `~/.local/bin`; sem efeito nesta edição |
| `service.host` | string | `0.0.0.0` | endereço IP ou nome de host | endereço de `service run`; `127.0.0.1` deixa o serviço só local, sem TLS próprio. |
| `service.port` | number | `7373` | de 1 a 65535 | porta TCP de `service run`; valor fora da faixa sai com `CONFIG` (3). |
| `service.directories` | string | `""` (vazio) | caminhos absolutos separados por vírgula | pastas cujo tamanho o serviço mede a cada 10 minutos; caminho relativo sai com `CONFIG` (3). |
| `service.docker_logs_max_mb` | number | `500` | inteiro a partir de 1 | espaço total em disco, em MB, do histórico guardado dos logs do Docker de todas as fontes; passou dele, os dias mais antigos saem primeiro; valor abaixo de 1 sai com `CONFIG` (3). |
| `docker.stackSearchPaths` | string | `~/stacks*,~/stacks-internos,/opt/stacks,/srv,~` | caminhos absolutos ou iniciados por `~`, separados por vírgula | pastas ou padrões `~/` varridos (até 3 níveis) por `docker stack candidates` na busca de arquivos fonte de stacks Swarm; caminho relativo sai com `CONFIG` (3). |
| `telemetry.enabled` | boolean | `false` | `true`, `false` | reservado para projetos derivados; o binário não envia nada |

Para boolean, o `config set` aceita `true`/`false`, `yes`/`no`, `1`/`0` e
`on`/`off`. Para enum, aceita só um valor da coluna de valores. Para number,
aceita um número finito. Qualquer outro texto devolve exit code 3 (`CONFIG`).

### Exemplos de `config set`

```bash
{{bin}} config set output.format json                 # scripts que já leem --json
{{bin}} config set tui.theme day                      # terminal com fundo claro
{{bin}} config set tui.palette petroleo               # escolhe um dos 21 temas de cor da máquina
{{bin}} config set tui.mouse false                    # sem mouse, só teclado
{{bin}} config set shell.agentAliases false           # sem aliases que pulam confirmação
{{bin}} config set output.colors off                  # saída sem ANSI em um pipe
```

O resultado é `✓ key = valor`. Uma key fora do schema é gravada como texto e a
saída avisa `(key outside the schema, stored as text)`.

### Exemplos de `config get`

```bash
{{bin}} config get tui.language                       # pt-BR
{{bin}} config get tui.initialTab --json              # {"key":"tui.initialTab","value":"overview"}
{{bin}} config get output.format                      # text, quando nunca foi gravado
{{bin}} config get shell.agentAliases                 # true
{{bin}} config get editor.preferred                   # exit 3 quando a key não existe
```

O `get` lê o arquivo já misturado com os padrões. Por isso um valor aparece
mesmo quando `settings.json` ainda não existe.

### Exemplos de `config unset`

```bash
{{bin}} config unset output.format                    # remove o json gravado; o CLI volta a text
{{bin}} config unset tui.theme                        # remove o day gravado; volta a night
{{bin}} config unset telemetry.enabled                # remove a key reservada; volta ao padrão false
{{bin}} config unset shell.agentAliases               # os aliases voltam ligados
{{bin}} config unset editor.preferred                 # exit 0, avisa que não estava gravada
{{bin}} config unset editor.preferred --json          # {"key":"editor.preferred","removed":false}
```

O `unset` remove só a key gravada no arquivo. A key continua existindo com o
padrão do schema.

### Os outros subcommands

| Subcommand | O que faz | Saída |
| --- | --- | --- |
| `config list` (alias `ls`) | lista cada key com o valor efetivo, do arquivo misturado com os padrões | caminho do arquivo e tabela `key valor` |
| `config path` | mostra a pasta de dados e o caminho de cada arquivo | `Directory`, `settings.json`, `credentials.json`, `master.key` |
| `config schema` | lista as keys conhecidas com tipo, padrão e descrição | tabela gerada de `SETTINGS_SCHEMA` |
| `config export [arquivo]` | grava a seleção e a identidade do Git no formato de respostas; sem arquivo, imprime | JSON com `schemaVersion`, `edition`, `user`, `git`, `profile` e `only` |
| `config import <arquivo>` | instala os itens e a identidade do arquivo exportado | mesmo resultado de `install`, mais o Git global |

```bash
{{bin}} config path
{{bin}} config schema --json
{{bin}} config export selection.json
{{bin}} config import selection.json --dry-run
{{bin}} config list
```

O arquivo de respostas não carrega segredo. O `profile` sai como `none`, que o
`auto --config` lê como base vazia: entram só os itens da lista `only` e os
requisitos deles. A lista fica ordenada, para o diff entre duas máquinas ser
legível. `config import` aplica a mesma seleção no lugar.

Para dar tipo, padrão e descrição a uma key nova, acrescente-a a
`SETTINGS_SCHEMA`. O `config set`, o `config get` e o `config schema` passam a
conhecer a key sem outra mudança.

O servidor MCP expõe `config_list` e `config_get` para leitura; nenhuma tool
grava `settings.json`.

## `credentials.json`

O arquivo guarda um envelope:

```json
{ "version": 1, "algorithm": "aes-256-gcm", "iv": "<base64>", "tag": "<base64>", "data": "<base64>" }
```

`data` é o JSON `{ "name": "value" }` cifrado. Names seguem
`[a-z0-9][a-z0-9_.-]{0,63}`, por exemplo `openai.api_key` ou `github.token`.

A master key tem 32 bytes e vem, nesta ordem:

1. da variável `{{BIN}}_MASTER_KEY` (64 caracteres hexadecimais);
2. do arquivo `master.key`, gerado automaticamente.

Gere uma chave para a variável com `openssl rand -hex 32`. Quando a variável
está definida, `master.key` é ignorado.

| Subcommand | O que faz |
| --- | --- |
| `credentials set <name>` | grava um valor; sem `--stdin`, digita sem eco |
| `credentials get <name>` | mostra o valor mascarado; `--reveal` mostra em claro |
| `credentials list` | lista os names, sem valores |
| `credentials remove <name>` | apaga um name |
| `credentials status` | mostra a origem da chave e quantos names existem |
| `credentials clear --yes` | apaga o cofre inteiro |
| `credentials rotate-key` | gera chave nova, recifra o cofre e grava `master.key` |

```bash
{{bin}} credentials set openai.api_key                # pergunta o valor sem eco
printf '%s' "$TOKEN" | {{bin}} credentials set github.token --stdin
{{bin}} credentials get github.token                  # abc1******et
{{bin}} credentials get openai.api_key --reveal       # valor em claro, para um script
{{bin}} credentials status --json                     # file, masterKeySource, count e names
{{bin}} credentials remove github.token
{{bin}} credentials clear --yes
```

A tool MCP `credentials_status` mostra arquivo, origem da chave e nomes, sem
valor. Um name inexistente, cofre ilegível ou chave ausente devolve exit code 4
(`CREDENTIALS`). Falha de permissão no arquivo devolve 7 (`PERMISSION`) e um
prompt cancelado com Ctrl+C devolve 130 (`INTERRUPTED`). Numa máquina nova,
`credentials status` responde `(not created)` e `Credentials 0`, sem criar
arquivo; o cofre só nasce na primeira gravação.

## O que a cifra protege

A cifra protege o arquivo contra leitura casual, cópia em backup e varredura
do disco por outras ferramentas. Quem tem acesso à mesma conta do sistema
consegue ler `master.key` e decifrar o conteúdo. Para um nível acima, injete a
chave por `{{BIN}}_MASTER_KEY` a partir de um gerenciador de segredos e não
grave `master.key` em disco.

## Rotação da master key

| Command ou option | Efeito |
| --- | --- |
| `credentials rotate-key` | gera chave aleatória, recifra o cofre e grava `master.key` com 0600 |
| `credentials rotate-key --from-env` | lê a chave atual de `master.key` e usa `{{BIN}}_MASTER_KEY` como chave nova |

O `credentials rotate-key` abre o cofre com a chave atual e preserva os valores
ao recifrar. A opção `--from-env` exige a chave atual em disco e uma chave nova
de 64 caracteres hexadecimais na variável. A chave nova também é gravada em
`master.key` com 0600. Sem cofre ou chave atual, o command devolve exit code 4.
Em JSON, devolve `{ rotated, source }`, sem o conteúdo das chaves.

Sem `--from-env`, se a chave anterior veio da variável, remova essa variável do
shell após a rotação: `unset {{BIN}}_MASTER_KEY`. Ela tem prioridade sobre o
arquivo nas próximas execuções. Não execute gravações no cofre durante a
rotação. Os dois arquivos são preparados na pasta `.rotate-*` antes da
substituição; falhas comuns de gravação restauram a chave anterior por
substituição atômica. Se essa restauração também falhar, os arquivos de
recuperação continuam na pasta `.rotate-*` indicada pelo erro, e a cópia
`previous.key` mantém permissão 0600. Uma interrupção do processo entre as duas
substituições também exige restauração por essa cópia.

## Usar uma credencial no código

```ts
import { getCredential } from "../config/credentials.ts";

const token = getCredential("github.token"); // lança AppError(4) quando não existe
```

Nunca escreva o valor em log, em erro, em `data` do `--json` nem em resposta de
tool MCP.

## Variáveis de ambiente

### Dados, idioma e interface

| Variável | Efeito |
| --- | --- |
| `SETUPVIBE_HOME` | troca `~/.setupvibe/` por outra pasta, incluindo os arquivos de estado |
| `SETUPVIBE_LANG` | fixa o idioma em `pt-BR` ou `en`; vale para a TUI e para `--skill` |
| `SETUPVIBE_ICONS` | `0` troca os ícones da Nerd Font da TUI por símbolos comuns |
| `NO_COLOR` | qualquer valor não vazio desliga as cores na saída de texto |
| `LANG`, `LC_ALL`, `LC_MESSAGES` | escolhem o idioma da documentação quando `SETUPVIBE_LANG` não está definida |
| `LC_CTYPE`, `LANG` | o `init` e o `auto` avisam quando o locale não é UTF-8 |

### Rede e cache

| Variável | Efeito |
| --- | --- |
| `HTTPS_PROXY`, `HTTP_PROXY`, `NO_PROXY`, `ALL_PROXY` | proxy lido em maiúsculas e minúsculas, inclusive pelos comandos que rodam com `sudo` |
| `SETUPVIBE_CA_FILE` | bundle de CA corporativa; o binário exporta para `NODE_EXTRA_CA_CERTS`, `SSL_CERT_FILE`, `CURL_CA_BUNDLE`, `REQUESTS_CA_BUNDLE`, `GIT_SSL_CAINFO` e `PIP_CERT` |
| `SETUPVIBE_CACHE_DIR` | pasta única de downloads; o binário exporta `MISE_CACHE_DIR`, `npm_config_cache`, `UV_CACHE_DIR` e `HOMEBREW_CACHE` |
| `SETUPVIBE_VERBOSE` | `1` mostra a saída completa de cada comando, igual a `--verbose` |
| `SETUPVIBE_SUDO_FD` | uso interno do serviço web das edições `remote`, `linux` e `omarchy` (spec 0036): número do descritor herdado que traz a senha do sudo digitada na web; o binário lê o descritor uma vez, fecha e apaga a variável, que nunca carrega a senha; aceita só 3 ou mais; não defina à mão |
| `SETUPVIBE_OPERATION_ACTOR` | uso interno do serviço web e do MCP para gravar o autor das execuções do Ansible no histórico (`session`, `key:<prefix>` ou `mcp`; padrão `cli` fora do serviço); não defina à mão |
| `NODE_EXTRA_CA_CERTS` | definida pelo binário a partir de `SETUPVIBE_CA_FILE`; não precisa preencher |
| `MISE_CACHE_DIR`, `npm_config_cache`, `UV_CACHE_DIR`, `HOMEBREW_CACHE` | definidas pelo binário a partir de `SETUPVIBE_CACHE_DIR` |

### Cofre de credenciais

| Variável | Efeito |
| --- | --- |
| `SETUPVIBE_MASTER_KEY` | master key do cofre, com 64 caracteres hexadecimais; quando definida, `master.key` é ignorado e `credentials rotate-key --from-env` usa o valor como chave nova; o log mascara |

### Instalador

O `install.sh` lê estas variáveis antes de baixar o binário.

| Variável | Efeito |
| --- | --- |
| `SETUPVIBE_EDITION` | edição repassada ao binário instalado: `remote`, `macos`, `windows`, `wsl`, `omarchy`, `linux` ou `server`; uma edição no primeiro argumento vale mais |
| `SETUPVIBE_CHANNEL` | canal lido em `version.json`: `stable` (padrão) ou `beta` |
| `SETUPVIBE_VERSION` | versão exata a baixar, no lugar da versão do canal |
| `SETUPVIBE_INSTALL_DIR` | pasta do binário; o padrão é `~/.local/bin`, ou `/usr/local/bin` como root |
| `SETUPVIBE_INSTALL_DRY_RUN` | `1` imprime a versão, as URLs e o destino e sai sem baixar |
| `SETUPVIBE_OS_RELEASE` | lida pelo `install.sh`: caminho de outro arquivo `os-release` no lugar de `/etc/os-release`, usado nos testes do instalador; na família Arch (Arch, CachyOS, EndeavourOS, Manjaro, BigLinux, Garuda) e no Bluefin, Aurora e Bazzite o instalador só aceita a edição `linux` |

### Respostas do `auto`

| Variável | Resposta |
| --- | --- |
| `SETUPVIBE_USER` | usuário de trabalho |
| `SETUPVIBE_SSH_KEY` | chave pública ou arquivo com ela |
| `SETUPVIBE_GIT_NAME`, `SETUPVIBE_GIT_EMAIL` | identidade do Git |
| `SETUPVIBE_PROFILE` | perfil do inventário |
| `SETUPVIBE_ONLY`, `SETUPVIBE_EXCLUDE` | itens a acrescentar ou deixar de fora, separados por vírgula |
| `SETUPVIBE_TIMEZONE` | fuso horário |
| `SETUPVIBE_REBOOT` | `1` reinicia e retoma o `auto` |
| `SETUPVIBE_KEEP_NOPASSWD` | `1` mantém a regra de sudo criada pelo `auto` |
| `SETUPVIBE_PM2_AUTOSTART` | `1` sobe o PM2 e os apps salvos no boot |
| `SETUPVIBE_TAILSCALE_SSH` | `1` liga o Tailscale SSH depois de entrar na tailnet |
| `TAILSCALE_AUTHKEY` | chave de autenticação do Tailscale |
| `GH_TOKEN`, `GITHUB_TOKEN` | token herdado pelas ferramentas que o leem, como o mise; o log mascara |

As respostas valem quando a opção correspondente não foi passada. Segredos
nunca entram em `argv`: o token do Tailscale e o do Swarm chegam ao comando por
variável e o log substitui o valor por `***`.

### Respostas do Swarm

| Variável | Resposta |
| --- | --- |
| `SETUPVIBE_SWARM_MANAGER` | `1` inicializa o Docker Swarm como manager |
| `SETUPVIBE_SWARM_TOKEN` | token para entrar em um Swarm existente |
| `SETUPVIBE_SWARM_ADVERTISE_ADDR` | endereço anunciado pelo nó, ou o endereço do manager com `--join` |
| `SETUPVIBE_SWARM_ENCRYPTED` | `1` cifra o tráfego da rede overlay |

### Internas e do sistema

| Variável | Quem lê |
| --- | --- |
| `SETUPVIBE_AUTO_CREATED_NOPASSWD` | o segundo processo do `auto`, iniciado com `runuser`, para saber que a regra de sudo é temporária |
| `SSHPASS` | `ssh copy-id` usa como senha do servidor remoto quando `--password-stdin` não é passado |
| `HOME`, `USERPROFILE` | pasta do usuário em Unix e no Windows |
| `USER`, `LOGNAME`, `USERNAME` | nome do usuário quando `id -un` não responde |
| `SHELL`, `ComSpec` | shell mostrado no módulo Sistema |
| `PATH`, `Path` | procura de comandos; o `doctor` e a TUI usam para achar `~/.local/bin` |
| `LOCALAPPDATA` | pasta do mise no Windows |
| `ProgramData`, `PROGRAMDATA` | estado do `desktop.ps1` que o `migrate` reconhece no Windows |
| `WSL_DISTRO_NAME`, `WSL_INTEROP` | detecção de WSL |
| `DEBIAN_FRONTEND`, `NEEDRESTART_MODE`, `NONINTERACTIVE`, `CI` | definidas pelo binário em cada comando do plano, para que instaladores não abram prompt |

## Rede e cache

Proxy, CA corporativa e cache valem para todo download e para todo comando
executado pelo plano. A ordem é a opção, depois a variável, depois o bloco
`network` do `config.json`.

```bash
{{bin}} auto --ca-file /etc/ssl/certs/corp.pem --cache-dir /srv/setupvibe-cache
{{bin}} install node --verbose
{{bin}} update --ca-file /etc/ssl/certs/corp.pem
```

Com o cache quente, um download fixado no inventário instala sem rede. O
`--verbose` mostra cada `argv` e a saída completa, sem mascarar o que o próprio
comando imprime. Para investigar uma falha de rede, comece pelo `doctor`: ele
roda as checagens do runtime e mostra o que está faltando.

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
