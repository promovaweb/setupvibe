# CLI

O binário `{{bin}}` tem uma TUI, um CLI e um servidor MCP no mesmo executável. Este
manual cobre o CLI: as convenções, as options globais, o formato de saída e
cada comando com argumentos, options, efeitos, permissões, recusas e exemplos.
A referência gerada do registry, que acompanha `--skill cli`, repete a mesma
árvore de forma resumida.

## Convenções

Execute `setupvibe <edition> <command>` para escolher a edição naquela
execução. Sem o prefixo, o CLI usa a edição salva e a informa em stderr.
Sem preferência salva, o CLI usa `windows` no Windows e `macos` no macOS. No Linux, um comando que exige edição retorna 15 (`EDITION_REQUIRED`) até que você indique o prefixo ou salve a preferência. Rode `setupvibe edition set <edition>` para gravar a
escolha. Na TUI, use `E` para abrir o menu de edições.

- `{{bin}} <command> [subcommand] [arguments] [options]`.
- Options aceitam `--key value` e `--key=value`. Não há agrupamento de flags
  curtas (`-abc`).
- `--` encerra a leitura de options; o que vem depois é argument. Use `--`
  antes de argumentos que o `skills` ou outro programa precisa receber.
- Options globais valem em qualquer posição, antes ou depois do command.
- Sem argumentos, em terminal interativo, o binário abre a TUI. Sem TTY,
  imprime o help e sai com exit code 2.
- Toda saída destinada a um consumidor vai para stdout. Avisos, progresso e erros em modo
  texto vão para stderr.
- Nomes de commands, subcommands, options, arguments, keys e campos de saída
  são em inglês. Mensagens do binário também.
- Os comandos que instalam ou removem itens, criam usuários, aplicam segurança,
  escrevem a configuração do shell, migram a máquina ou configuram agentes
  aceitam `--dry-run`. O plano mostra cada etapa e cada comando sem executar
  nada.
- O valor de uma credencial nunca entra por argumento: `credentials set` lê do
  stdin ou do terminal. Tokens de `auto` têm option por compatibilidade, mas a
  forma recomendada é a variável de ambiente, que o run log mascara.

## Options globais

| Option | Efeito |
| --- | --- |
| `-h`, `--help` | Help do command atual. Exit code 0. |
| `-V`, `--version` | Imprime `setupvibe <version>`. Exit code 0. |
| `--json` | Saída em JSON com envelope estável. Erros também saem em JSON, em stdout. |
| `--skill [topic]` | Documentação embutida. Topics: `cli`, `tui`, `mcp`, `config`, `exit-codes`, `troubleshooting`, `migration`, `inventory`, `reference`. |
| `--opencli` | Descrição OpenCLI 0.1 da árvore de commands em JSON. |
| `--no-color` | Desliga cores ANSI. `NO_COLOR=1` tem o mesmo efeito. |

O comando `docs` aceita os mesmos topics de `--skill` e mais `inventory`, e
tem `--lang` para escolher a língua.

## Saída em texto e em JSON

Texto é o padrão quando `output.format` em settings.json é `text`. Com
`--json`, ou com `output.format = json`, a saída segue este envelope:

```json
{
  "ok": true,
  "command": "setupvibe config get",
  "data": { "key": "tui.theme", "value": "night" }
}
```

Em erro:

```json
{
  "ok": false,
  "command": "setupvibe credentials get",
  "error": {
    "code": 4,
    "name": "CREDENTIALS",
    "message": "Credential \"x\" not found.",
    "details": { "name": "x" }
  }
}
```

O exit code do processo é sempre o mesmo de `error.code`. Leia os dois: o
envelope para a mensagem, o code para a classe da falha. A tabela completa
está em [exit-codes.md](exit-codes.md).

O comando `auto --json` acrescenta uma linha JSON por evento do run log antes
do envelope final. Consumidores desse comando leem a última linha com `ok`
como resultado e tratam as anteriores como progresso.

## Como ler as seções de comando

Cada comando tem a mesma ordem de informação: finalidade, sintaxe, tabela de
argumentos e options, saída em texto e o `data` do envelope `--json`, efeitos
persistentes, permissões, recusas com exit codes, limites e cinco exemplos.
A tabela usa `-` para o que não se aplica e `flag` para option sem valor.

Os comandos que só agrupam subcommands (`config`, `credentials`, `shell`,
`self`, `ssh`, `user` e `security`) imprimem o help e saem com 0
quando chamados sem subcommand. As seções deles mostram a finalidade do grupo
e exemplos que combinam os subcommands.

## Commands

### `setupvibe edition`

Mostra a edição salva pelo usuário atual.

#### Sintaxe

```bash
setupvibe edition
```

#### Argumentos e options

Aceita as opções globais.

#### Saída

Mostra a edição salva em texto e em `data.edition` ao usar `--json`. A
ausência de uma escolha aparece como `null` em JSON.

#### Efeitos persistentes

Lê `~/.setupvibe/edition.json`.

#### Permissões

Exige acesso de leitura ao estado do usuário.

#### Recusas e exit codes

Sai com 0 quando o estado pode ser lido, mesmo sem edição salva.

#### Limites

O campo `edition` em `config.json` registra a última inicialização. A
preferência de uso fica em `edition.json`.

#### Exemplos

```bash
setupvibe edition
```

```bash
setupvibe edition --json
```

```bash
setupvibe edition --help
```

```bash
setupvibe edition --no-color
```

```bash
setupvibe edition --json --no-color
```

### `setupvibe edition set`

Mostra a edição anterior e o inventário que a TUI e os comandos sem edição
passarão a usar. Depois grava a nova preferência.

#### Sintaxe

```bash
setupvibe edition set <edition>
```

#### Argumentos e options

Aceita `remote`, `macos`, `windows`, `wsl`, `omarchy`, `desktop` ou `server`. A escolha precisa ser compatível com o host.

#### Saída

A mudança prevista aparece em stderr. Em JSON, `data.previous` e
`data.edition` mostram a escolha anterior e a nova.

#### Efeitos persistentes

Grava `~/.setupvibe/edition.json` para o usuário atual.

#### Permissões

Exige acesso de escrita ao estado. A conta root pode escolher Server em Linux.

#### Recusas e exit codes

Edição inválida sai com 2. Edição incompatível com o sistema sai com 11.
Desktop e Omarchy recusam root com código 12.

#### Limites

Os itens já instalados e as configurações do sistema permanecem instalados.

#### Exemplos

```bash
setupvibe edition set desktop
```

```bash
setupvibe edition set server
```

```bash
setupvibe edition set omarchy
```

```bash
setupvibe edition set desktop --json
```

```bash
setupvibe edition set server --json
```

### `{{bin}} tui`

Abre a interface de terminal no Início, com um cartão por módulo: Inventory,
User, Doctor, Logs, Tailscale, Machine e About.

#### Sintaxe

```bash
{{bin}} tui [--tab <tab>]
```

#### Argumentos e options

| Nome | Tipo | Obrigatório | Padrão | Valores |
| --- | --- | --- | --- | --- |
| `--tab` | enum | não | `tui.initialTab`, ou `overview` | `overview`, `inventory`, `user`, `doctor`, `logs`, `tailscale`, `machine`, `about`, `qemu` |

#### Saída

Texto: a interface. Ao fechar, nada é impresso. Com `--json`, o
envelope final traz `data = { "closed": true }`.

#### Efeitos persistentes

A primeira escolha de edição grava `edition.json`. Os módulos
podem gravar `settings.json` e os arquivos de estado quando você altera uma
preferência ou executa uma ação nelas.

#### Permissões

Exige TTY em stdin e stdout. Não exige sudo.

#### Recusas e exit codes

Sem TTY: `NO_TTY` (8), com a mensagem para usar
`--help`.

#### Limites

É o mesmo modo aberto por `{{bin}}` sem argumentos. `--tab`
sobrepõe a preferência apenas nesta execução.

#### Exemplos

```bash
{{bin}} tui   # abre no módulo configurado em tui.initialTab
```

```bash
{{bin}} tui --tab inventory   # começa no módulo Inventory, com a lista de itens e versões fixadas
```

```bash
{{bin}} tui --tab machine   # começa no módulo Machine, com CPU, memória, discos e rede
```

```bash
{{bin}} tui --tab doctor   # começa no módulo Doctor, com o diagnóstico da máquina
```

```bash
{{bin}} tui --tab about   # começa no módulo About, com versão, runtime e credits
```

### `{{bin}} system`

Mostra o sistema detectado, a variante da máquina, o estado da atualização e
os restos do SetupVibe 1.

#### Sintaxe

```bash
{{bin}} system [--no-update-check] [--json]
```

#### Argumentos e options

| Nome | Tipo | Obrigatório | Padrão | Valores |
| --- | --- | --- | --- | --- |
| `--no-update-check` | flag | não | ausente | presente ou ausente |

#### Saída

Texto: tabelas `System` e `Update`. `data` traz `edition`,
`system`, `id`, `name`, `version`, `arch`, `wsl`, `headless`, `publicIp`,
`variant`, `distro` quando houver, `unsupportedReason` quando houver,
`update` quando a consulta roda e `setupvibe1`. `update` traz `current`, `latest`, `minimum`, `changelog`,
`updateAvailable`, `updateRequired`, `checkedAt` e `source` (`network`,
`cache` ou `offline`).

#### Efeitos persistentes

A consulta de atualização grava o cache de seis
horas em `~/.setupvibe/state/update-check.json`. Nada mais é alterado.

#### Permissões

Rode como usuário comum.

#### Recusas e exit codes

Sistema sem suporte: `UNSUPPORTED_SYSTEM` (11), com
o motivo no texto e em `unsupportedReason`.

#### Limites

A consulta de rede tem timeout curto e nunca interrompe o
comando. Sem rede, `source` é `offline` e `latest` fica ausente.

#### Exemplos

```bash
{{bin}} system   # leitura rápida do sistema, da variante e da atualização
```

```bash
{{bin}} system --no-update-check   # máquina offline: não consulta a rede
```

```bash
{{bin}} system --json   # resultado completo para um agente ou script
```

```bash
{{bin}} system | grep SetupVibe   # confere se há restos do SetupVibe 1
```

```bash
{{bin}} system --json | jq '.data.update.updateAvailable'   # só o estado da atualização
```

### `{{bin}} init`

Confere os requisitos e instala os pré-requisitos: dependências de build e
mise. Também registra o init e a primeira seleção.

#### Sintaxe

```bash
{{bin}} init [--dry-run] [--verbose] [--cache-dir <dir>] [--ca-file <file>]
```

#### Argumentos e options

| Nome | Tipo | Obrigatório | Padrão | Valores |
| --- | --- | --- | --- | --- |
| `--dry-run` | flag | não | ausente | presente ou ausente |
| `--verbose` | flag | não | ausente | presente ou ausente |
| `--cache-dir` | caminho | não | `SETUPVIBE_CACHE_DIR`, depois `config.json` | pasta existente ou criada |
| `--ca-file` | caminho | não | `SETUPVIBE_CA_FILE`, depois `config.json` | arquivo PEM |

#### Saída

Texto: requisitos com ✓, ! ou ✗ e o plano executado. `data` traz
`system` e `checks`; no plano, `dryRun` e `steps`; na execução, `log` e
`results`. Cada
resultado tem `id`, `status`, `durationMs` e `message` quando houver.

#### Efeitos persistentes

Instala os itens `initOnly` e o mise. Grava
`config.json` com `edition`, `system`, `init` e, em terminal, a identidade do
Git. Cria `selection.json`, quando ainda não há seleção, com os itens que já passam
na verificação, marcados `adopted`. Cria `~/.setupvibe/` com modo 0700 e um run log em `logs/`.

#### Permissões

Recusa root. Usa sudo para pacotes do sistema. Não exige TTY,
mas só pergunta o nome e o e-mail do Git quando há terminal.

#### Recusas e exit codes

Root: `ROOT` (12). Sistema sem suporte:
`UNSUPPORTED_SYSTEM` (11). Menos de 10 GB livres no desktop ou 5 GB no
server: `DISK_SPACE` (14). Falha de rede, locale ou relógio:
`NETWORK_OR_API` (5). Etapa com falha: `PARTIAL` (10). Sudo com senha sem
terminal: `SUDO_PASSWORD` (13).

#### Limites

Depois do init, `install`, `update` e as ações da TUI que instalam
itens funcionam. Rode o init de novo quando o `doctor` apontar pré-requisito
novo. A option `--skip-network-check` existe para testes, não aparece no
`--help` e não substitui uma rede quebrada em uso real.

#### Exemplos

```bash
{{bin}} init --dry-run   # mostra requisitos e comandos sem instalar nada
```

```bash
{{bin}} init   # instala dependências de build e mise e registra o init
```

```bash
{{bin}} init --json   # resultado completo para um log de provisionamento
```

```bash
{{bin}} init --ca-file /etc/ssl/corp/ca.pem   # rede corporativa com CA própria
```

```bash
{{bin}} init --cache-dir /var/cache/setupvibe   # reaproveita downloads entre execuções
```

### `{{bin}} auto`

Instala tudo sem perguntar, para máquinas sem interface, provisionamento e
agentes. As respostas vêm de options, de variáveis `SETUPVIBE_*` ou de um
arquivo `--config`.

#### Sintaxe

```bash
{{bin}} auto [options]
```

#### Argumentos e options

| Nome | Tipo | Obrigatório | Padrão | Valores |
| --- | --- | --- | --- | --- |
| `--user` | texto | não (Server) | `SETUPVIBE_USER` | nome de usuário |
| `--ssh-key` | texto ou caminho | não | `SETUPVIBE_SSH_KEY` | chave pública ou arquivo |
| `--git-name` | texto | não | `SETUPVIBE_GIT_NAME` | nome livre |
| `--git-email` | texto | não | `SETUPVIBE_GIT_EMAIL` | e-mail |
| `--profile` | texto | não | inventory completo | nome de profile do inventory, ou `none` |
| `--only` | texto | não | `SETUPVIBE_ONLY` | ids separados por vírgula |
| `--exclude` | texto | não | `SETUPVIBE_EXCLUDE` | ids separados por vírgula |
| `--tailscale-authkey` | texto | não | `TAILSCALE_AUTHKEY` | auth key do Tailscale |
| `--manager` | flag | não | `SETUPVIBE_SWARM_MANAGER=1` | server: inicia o Swarm como manager |
| `--join` | texto | não | `SETUPVIBE_SWARM_TOKEN` | server: token de entrada no Swarm |
| `--advertise-addr` | texto | não | `SETUPVIBE_SWARM_ADVERTISE_ADDR` | endereço, como `10.0.0.1:2377` |
| `--timezone` | texto | não | `SETUPVIBE_TIMEZONE` | zona IANA, como `America/Sao_Paulo` |
| `--reboot` | flag | não | `SETUPVIBE_REBOOT=1` | presente ou ausente |
| `--keep-nopasswd` | flag | não | `SETUPVIBE_KEEP_NOPASSWD=1` | presente ou ausente |
| `--encrypted-network` | flag | não | `SETUPVIBE_SWARM_ENCRYPTED=1` | server: rede overlay cifrada |
| `--pm2-autostart` | flag | não | `SETUPVIBE_PM2_AUTOSTART=1` | presente ou ausente |
| `--tailscale-ssh` | flag | não | `SETUPVIBE_TAILSCALE_SSH=1` | presente ou ausente |
| `--config` | caminho | não | - | arquivo no formato de `config export` |
| `--plan` | caminho | não | - | arquivo JSON de saída do plano |
| `--dry-run` | flag | não | ausente | presente ou ausente |
| `--verbose` | flag | não | ausente | presente ou ausente |
| `--cache-dir` | caminho | não | `SETUPVIBE_CACHE_DIR` | pasta de cache |
| `--ca-file` | caminho | não | `SETUPVIBE_CA_FILE` | arquivo PEM |

Cada resposta segue a precedência option, variável de ambiente, arquivo
`--config`. Tokens entram apenas por variável de ambiente.

#### Saída

Texto: cada etapa com ✓, - ou ✗, o resumo, as partes puladas e o
caminho do log. `data` no plano traz `dryRun`, `system`, `items`, `skipped`,
`security` e `steps`. Na execução, traz `version`, `finishedAt`, `log`,
`system`, `items`, `skipped`, `security`, `results` e `checks`. Com `--json`,
cada evento do run log sai como uma linha JSON antes do envelope.

#### Efeitos persistentes

Instala itens e pré-requisitos, configura o shell, o
prompt e o tmux, aplica o módulo de segurança quando cabe, configura Git,
Tailscale e Swarm, grava `selection.json`, `last-run.json`, `config.json`,
`~/.config/mise/mise.lock` e os logs, e cria ou remove a regra de sudo sem
senha. Com `--reboot`, agenda a retomada em uma unit systemd ou em uma tarefa
do Windows.

#### Permissões

Em Linux com sessão gráfica, o módulo de segurança do Server pede
confirmação. Em automação ou modo JSON, use `--confirm-security` após revisar
o plano. Uma recusa no prompt sai com código 130.

Desktop e Omarchy exigem um usuário comum.
Como usuário comum, exige sudo sem senha. Funciona sem TTY em máquinas sem sessão gráfica. No Windows, exige PowerShell elevado.

#### Recusas e exit codes

Root no Desktop ou Omarchy: `ROOT` (12). Sudo com senha:
`SUDO_PASSWORD` (13). Sistema sem suporte: `UNSUPPORTED_SYSTEM` (11). Disco
insuficiente: `DISK_SPACE` (14). Rede ou relógio fora do esperado:
`NETWORK_OR_API` (5). Itens com falha: `PARTIAL` (10). Reinício pendente:
`REBOOT_PENDING` (20). Outra execução em andamento: `LOCKED` (30). Arquivo
`--config` inválido: `USAGE` (2).

#### Limites

Uma etapa com falha não interrompe as seguintes; o fechamento
lista o que falhou e o que foi pulado, inclusive partes de segurança. Itens
gráficos ficam de fora em máquina sem interface. `--plan` grava o plano e
sai sem alterar nada. `--only` e `--exclude` não substituem dependências:
elas entram mesmo quando não foram citadas. No arquivo `--config`,
`profile: "none"`, o valor gravado por `config export`, vale como base vazia:
entram os itens de `only` e os requisitos deles. Sem o campo `profile`, entra o
inventory inteiro.

#### Exemplos

```bash
{{bin}} auto --dry-run   # plano completo sem alterar a máquina
```

```bash
{{bin}} auto --profile essencial --dry-run
```

```bash
{{bin}} auto --profile essencial --exclude docker --json   # recorte do inventory com saída para automação
```

```bash
{{bin}} auto --config setupvibe.json --reboot   # repete a seleção de outra máquina e retoma após reiniciar
```

```bash
{{bin}} auto --plan /tmp/plano.json   # grava o plano em JSON e encerra sem mudanças
```

### `{{bin}} list`

Use `{{bin}} list --category promovaweb --json` para consultar os CLIs do catálogo. O campo `distributions` traz as versões e origens. O campo `projects` identifica projetos restritos, templates, coleções de skills e outros projetos com distribuição separada.

Mostra o inventory com o status de cada item nesta máquina.

#### Sintaxe

```bash
{{bin}} list [--category <id>] [--check] [--json]
```

#### Argumentos e options

| Nome | Tipo | Obrigatório | Padrão | Valores |
| --- | --- | --- | --- | --- |
| `--category` | texto | não | todas | id de categoria do inventory |
| `--check` | flag | não | ausente | presente ou ausente |

#### Saída

Texto: uma seção por categoria, com marcador, id, versão e status.
`data` traz `system` e `items`, e cada item traz `id`, `name`, `category`,
`version`, `default`, `status`, `elsewhere` quando a cópia veio de outro
gerenciador e `check` com `--check`.

#### Efeitos persistentes

Nenhum. `--check` executa os comandos de verificação
dos itens selecionados, sem instalar nem remover.

#### Permissões

Nenhuma. Não exige init.

#### Recusas e exit codes

Sistema sem suporte: `UNSUPPORTED_SYSTEM` (11).

#### Limites

O status `other` indica uma cópia fora das pastas do mise; o
caminho aparece ao lado. `gui` marca item gráfico pulado em máquina sem
interface. `--check` verifica só itens já selecionados.

#### Exemplos

```bash
{{bin}} list   # inventory completo com o status de cada item
```

```bash
{{bin}} list --category ai   # só a categoria de ferramentas de IA
```

```bash
{{bin}} list --check   # status e verificação dos itens selecionados
```

```bash
{{bin}} list --json   # resultado completo para um painel ou agente
```

```bash
{{bin}} list | grep outdated   # itens cuja versão fixada mudou
```

### `{{bin}} install`

Para instalar um CLI do catálogo, confira `{{bin}} list --category promovaweb`, revise `{{bin}} install clickupfy --dry-run` e execute `{{bin}} install clickupfy` para aplicar. O instalador resolve a versão e as dependências pelo inventário da edição.

Instala itens do inventory e as dependências, ou um app fora do inventory com
`--external`.

#### Sintaxe

```bash
{{bin}} install <items>... [options]
{{bin}} install --external <tool[@version]> [options]
```

#### Argumentos e options

| Nome | Tipo | Obrigatório | Padrão | Valores |
| --- | --- | --- | --- | --- |
| `items` | texto, variádico | sim | - | ids do inventory, ou uma ferramenta com `--external` |
| `--external` | flag | não | ausente | presente ou ausente |
| `--force` | flag | não | ausente | reinstala o que já passa na verificação |
| `--dry-run` | flag | não | ausente | presente ou ausente |
| `--verbose` | flag | não | ausente | presente ou ausente |
| `--cache-dir` | caminho | não | `SETUPVIBE_CACHE_DIR` | pasta de cache |
| `--ca-file` | caminho | não | `SETUPVIBE_CA_FILE` | arquivo PEM |

#### Saída

Texto: cada etapa e, na execução, o caminho do log. `data` traz `dryRun`, `items` e
`skipped` no plano; `log` e `results` na execução, com `checks` quando alguma
verificação falha. Com
`--external`, traz `tool` e `version`.

#### Efeitos persistentes

Instala pelo método do inventory (APT, pacman,
Homebrew, mise, Git, arquivo verificado, installer oficial, Composer ou gem).
Atualiza `selection.json` com a versão e o status. Com `--external`, grava o
app em `external.json` e fixa a versão resolvida.

#### Permissões

Em Linux com sessão gráfica, o módulo de segurança do Server pede
confirmação. Em automação ou modo JSON, use `--confirm-security` após revisar
o plano. Uma recusa no prompt sai com código 130.

Usa sudo quando o método exige. Exige init concluído. Não
exige TTY.

#### Recusas e exit codes

Sem init: `CONFIG` (3). Item desconhecido ou
`--external` com mais de uma ferramenta: `USAGE` (2). Ferramenta que o mise
não conhece: `NOT_FOUND` (6). Sistema sem suporte: `UNSUPPORTED_SYSTEM` (11).
Etapa com falha ou verificação com falha: `PARTIAL` (10). Sudo com senha:
`SUDO_PASSWORD` (13).

#### Limites

O item aprovado na verificação é pulado, salvo `--force`.
Dependências entram mesmo quando não foram citadas. Uma cópia instalada por
outro gerenciador é preservada e o aviso mostra o caminho. `--external` aceita
uma ferramenta por execução.

#### Exemplos

```bash
{{bin}} install docker   # instala o Docker e as dependências
```

```bash
{{bin}} install php rust --dry-run   # mostra as etapas sem instalar
```

```bash
{{bin}} install --external terraform@1.13.4   # fixa uma ferramenta fora do inventory
```

```bash
{{bin}} install docker --force   # reinstala mesmo com a verificação atual aprovada
```

```bash
{{bin}} install node --cache-dir /var/cache/setupvibe --json   # reaproveita downloads e entrega o resultado em JSON
```

### `{{bin}} remove`

Remove itens do inventory, ou um app instalado com `install --external`.

#### Sintaxe

```bash
{{bin}} remove <items>... [options]
{{bin}} remove --external <tool> [options]
```

#### Argumentos e options

| Nome | Tipo | Obrigatório | Padrão | Valores |
| --- | --- | --- | --- | --- |
| `items` | texto, variádico | sim | - | ids do inventory, ou uma ferramenta com `--external` |
| `--external` | flag | não | ausente | presente ou ausente |
| `--include-native` | flag | não | ausente | remove pacotes do gerenciador do sistema |
| `--force` | flag | não | ausente | remove dependente ou item adotado |
| `--yes` | flag | não | ausente | não pede confirmação (`-y`) |
| `--dry-run` | flag | não | ausente | presente ou ausente |

#### Saída

Texto: cada etapa e os itens recusados com o motivo. `data` traz
`dryRun` e `refused` no plano; `log` e `results` na execução.

#### Efeitos persistentes

Remove o que foi instalado no espaço do usuário e
atualiza `selection.json`. Com `--external`, remove de `external.json`.
Pacotes nativos só saem com `--include-native`.

#### Permissões

Usa sudo para pacotes do sistema. Pede confirmação em
terminal; sem terminal, exige `--yes`.

#### Recusas e exit codes

Sem `--yes` e sem terminal: `USAGE` (2). Resposta
negativa ou Ctrl+C: `INTERRUPTED` (130). Item desconhecido ou dependente
selecionado sem `--force`: `USAGE` (2). Ferramenta externa desconhecida:
`NOT_FOUND` (6). Etapa com falha: `PARTIAL` (10). Sistema sem suporte:
`UNSUPPORTED_SYSTEM` (11).

#### Limites

Item adotado pelo init fica na máquina salvo `--force`. Um item exigido
por outro item selecionado não sai sem `--force`. Item instalado pelo init
ou pelo sistema não é removido; o motivo aparece no texto. `--dry-run` mostra
o plano e não pede confirmação.

#### Exemplos

```bash
{{bin}} remove php --yes   # remove o Go instalado pelo SetupVibe
```

```bash
{{bin}} remove docker --include-native --dry-run   # mostra o que sairia, inclusive o pacote do sistema
```

```bash
{{bin}} remove --external terraform --yes   # remove um app instalado com install --external
```

```bash
{{bin}} remove node --force --yes   # remove mesmo com outro item dependendo dele
```

```bash
{{bin}} remove php rust --yes --json   # remove dois itens e entrega o resultado em JSON
```

### `{{bin}} update`

Atualiza os itens selecionados cuja versão fixada mudou no inventory desta
versão do SetupVibe.

#### Sintaxe

```bash
{{bin}} update [--dry-run] [--verbose] [--cache-dir <dir>] [--ca-file <file>]
```

#### Argumentos e options

| Nome | Tipo | Obrigatório | Padrão | Valores |
| --- | --- | --- | --- | --- |
| `--dry-run` | flag | não | ausente | presente ou ausente |
| `--verbose` | flag | não | ausente | presente ou ausente |
| `--cache-dir` | caminho | não | `SETUPVIBE_CACHE_DIR` | pasta de cache |
| `--ca-file` | caminho | não | `SETUPVIBE_CA_FILE` | arquivo PEM |

#### Saída

Texto: cada item alterado, de qual versão para qual, e as etapas.
`data` traz `outdated`, com `id`, `from` e `to`, e, na execução, `log` e `results`,
com `checks` quando houver falha.

#### Efeitos persistentes

Reinstala os itens desatualizados e atualiza
`selection.json`. Grava um run log.

#### Permissões

Em Linux com sessão gráfica, o módulo de segurança do Server pede
confirmação. Em automação ou modo JSON, use `--confirm-security` após revisar
o plano. Uma recusa no prompt sai com código 130.

Exige init concluído. Usa sudo quando o método exige.

#### Recusas e exit codes

Sem init: `CONFIG` (3). Sistema sem suporte:
`UNSUPPORTED_SYSTEM` (11). Etapa ou verificação com falha: `PARTIAL` (10).
Sudo com senha: `SUDO_PASSWORD` (13).

#### Limites

Não consulta versões novas na internet: compara a seleção com o
inventory embutido no binário. Para atualizar o binário, use `upgrade`. Item
fora do inventory não entra no `update`.

#### Exemplos

```bash
{{bin}} update --dry-run   # mostra quais itens mudariam de versão
```

```bash
{{bin}} update   # reinstala os itens cuja versão fixada mudou
```

```bash
{{bin}} update --json   # lista `from` e `to` e o resultado de cada etapa
```

```bash
{{bin}} update --cache-dir /var/cache/setupvibe   # reaproveita downloads
```

```bash
{{bin}} update --dry-run | grep '↑'   # só os itens que seriam trocados
```

### `{{bin}} check`

Verifica se os itens selecionados estão instalados nas versões fixadas.

#### Sintaxe

```bash
{{bin}} check [items]... [--json]
```

#### Argumentos e options

| Nome | Tipo | Obrigatório | Padrão | Valores |
| --- | --- | --- | --- | --- |
| `items` | texto, variádico | não | `selection.json`, ou o profile `essencial` | ids do inventory |

#### Saída

Texto: uma linha por item, com ✓ ou ✗, a saída da verificação e a
versão esperada. `data` traz `system` e `results`, e cada resultado traz `id`,
`status`, `output` e `expected`.

#### Efeitos persistentes

Nenhum. Só executa os comandos de verificação.

#### Permissões

Nenhuma além do que o próprio item exige.

#### Recusas e exit codes

Item desconhecido: `USAGE` (2). Item fora da versão
ou ausente: `PARTIAL` (10). Sistema sem suporte: `UNSUPPORTED_SYSTEM` (11).

#### Limites

Sem argumentos, usa a seleção; sem seleção, usa o profile
`essencial`. Itens `initOnly`, do módulo de segurança e não instaláveis no
sistema não entram na verificação.

#### Exemplos

```bash
{{bin}} check   # verifica toda a seleção atual
```

```bash
{{bin}} check node php --json   # verifica dois itens e entrega o resultado em JSON
```

```bash
{{bin}} check docker   # confere só o Docker e a versão fixada
```

```bash
{{bin}} check --json | jq '.data.results[] | select(.status=="fail")'   # só o que falhou
```

```bash
{{bin}} check node || echo "rode: {{bin}} install node"   # trata a falha em um script
```

### `{{bin}} shell`

Agrupa a configuração do ambiente do terminal. `apply` escreve os blocos e
`remove` tira os blocos do SetupVibe.

#### Sintaxe

```bash
{{bin}} shell <apply|remove> [--dry-run]
```

#### Argumentos e options

| Nome | Tipo | Obrigatório | Padrão | Valores |
| --- | --- | --- | --- | --- |
| (nenhum) | - | - | - | - |

Sem subcommand, imprime o help e sai com 0; com `--json`, o help vem em `data.help`.

#### Saída

Depende do subcommand. Consulte as seções `shell apply` e
`shell remove`.

#### Efeitos persistentes

Altera `~/.zshrc`, `~/.bashrc` no Omarchy e
`~/.tmux.conf`, além dos arquivos em `~/.setupvibe/shell/`.

#### Permissões

A troca do shell de login usa sudo quando necessário.

#### Recusas e exit codes

Subcommand inválido: `USAGE` (2). Falha em etapa:
`PARTIAL` (10).

#### Limites

O conteúdo fora dos marcadores não é alterado. Uma cópia do
arquivo original fica em `~/.setupvibe/backups/` antes da primeira mudança.

#### Exemplos

```bash
{{bin}} shell apply --dry-run   # mostra os arquivos e blocos que seriam escritos
```

```bash
{{bin}} shell apply   # escreve o bloco, os aliases, o preset e o tmux
```

```bash
{{bin}} shell remove   # tira somente os blocos do SetupVibe
```

```bash
{{bin}} shell apply --json   # plano e resultado em JSON
```

```bash
{{bin}} shell remove --dry-run   # confere o que sairia antes de remover
```

### `{{bin}} shell apply`

Acrescenta o bloco do SetupVibe ao Bash e permite escolher um preset do Starship.

#### Sintaxe

```bash
{{bin}} shell apply [--preset <name>] [--dry-run]
```

#### Argumentos e options

| Nome | Tipo | Obrigatório | Padrão | Valores |
| --- | --- | --- | --- | --- |
| `--dry-run` | flag | não | ausente | presente ou ausente |
| `--preset` | texto | não | ausente | nome listado por `starship preset --list` |

#### Saída

Texto: cada etapa com o resultado e o caminho do log. `data` traz
`dryRun` e `steps` no plano; `log` e `results` na execução.

#### Efeitos persistentes

Grava o bloco em `~/.bashrc`, os aliases e o arquivo local do Bash. Preserva o shell de login e o tmux da distribuição. O preset escolhido vai para `~/.setupvibe/shell/starship.toml`. O Bash usa esse arquivo quando `STARSHIP_CONFIG` está ausente ou vazia.

#### Permissões

Executa como o usuário atual.

#### Recusas e exit codes

Sistema sem suporte retorna 11. Uma etapa com falha retorna 10.

#### Limites

Guarde ajustes pessoais do Bash em `~/.bashrc.local`.

#### Exemplos

```bash
{{bin}} shell apply --dry-run   # plano dos blocos e arquivos
```

```bash
{{bin}} shell apply   # aplica o ambiente e os aliases
```

```bash
{{bin}} config set shell.agentAliases false && {{bin}} shell apply   # deixa os aliases de agente de fora
```

```bash
{{bin}} shell apply --json   # resultado em JSON para um agente
```

```bash
{{bin}} shell apply && exec "$SHELL" -l   # aplica e recarrega o shell na sessão atual
```

### `{{bin}} shell remove`

Remove os blocos do SetupVibe de `~/.zshrc`, `~/.bashrc` e `~/.tmux.conf`,
mantendo o restante dos arquivos.

#### Sintaxe

```bash
{{bin}} shell remove [--dry-run]
```

#### Argumentos e options

| Nome | Tipo | Obrigatório | Padrão | Valores |
| --- | --- | --- | --- | --- |
| `--dry-run` | flag | não | ausente | presente ou ausente |

#### Saída

Texto: cada etapa e, na execução, o caminho do log. `data` traz `dryRun` e `steps` no plano; `log`
e `results` na execução.

#### Efeitos persistentes

Apaga apenas o conteúdo entre os marcadores. Os
arquivos `.local`, os backups e os itens instalados ficam.

#### Permissões

Nenhuma além da escrita nos arquivos do seu home.

#### Recusas e exit codes

Etapa com falha: `PARTIAL` (10).

#### Limites

Não desinstala pacotes, não apaga `~/.setupvibe/` e não desfaz a
troca do shell de login. Para isso, use `self uninstall`.

#### Exemplos

```bash
{{bin}} shell remove --dry-run   # mostra o que sairia dos arquivos
```

```bash
{{bin}} shell remove   # tira os blocos e mantém o resto
```

```bash
{{bin}} shell remove && exec $SHELL -l   # tira os blocos e recarrega o shell
```

```bash
{{bin}} shell remove --json   # resultado em JSON
```

```bash
{{bin}} shell remove && {{bin}} shell apply   # reescreve o bloco do zero
```

### `{{bin}} upgrade`

Substitui o binário pela release mais nova do canal, conferida pelo
`SHA256SUMS` e, quando o cosign está instalado, pela assinatura Sigstore.

#### Sintaxe

```bash
{{bin}} upgrade [--check] [--channel <channel>]
```

#### Argumentos e options

| Nome | Tipo | Obrigatório | Padrão | Valores |
| --- | --- | --- | --- | --- |
| `--check` | flag | não | ausente | só informa se há versão nova |
| `--channel` | enum | não | `stable` | `stable`, `beta` |

#### Saída

Texto: a versão atual, a nova e o resultado da verificação. `data`
traz `current`, `latest`, `minimum`, `changelog`, `updateAvailable`,
`updateRequired`, `checkedAt`, `source` e, quando troca, `upgraded`, `path` e
`signature` (`verified`, `skipped` ou `invalid`).

#### Efeitos persistentes

Baixa o binário da release, confere o SHA-256 e
substitui o executável no próprio caminho. Grava o cache da consulta de versão
em `~/.setupvibe/state/update-check.json`.

#### Permissões

Precisa de permissão de escrita no diretório do binário. Não
usa sudo por conta própria.

#### Recusas e exit codes

Falha de rede ou resposta inesperada:
`NETWORK_OR_API` (5). Sem permissão para trocar o arquivo: `PERMISSION` (7).
Execução a partir do código-fonte: `USAGE` (2). Plataforma sem binário na
release: `UNSUPPORTED_SYSTEM` (11). Assinatura Sigstore inválida:
`NETWORK_OR_API` (5).

#### Limites

Só troca binários compilados. A release precisa listar o arquivo
da plataforma no `SHA256SUMS`. Sem cosign, a conferência fica no SHA-256 e o
texto informa isso. O canal também pode vir de `config.json`.

#### Exemplos

```bash
{{bin}} upgrade --check   # só informa se existe versão nova
```

```bash
{{bin}} upgrade   # baixa, confere e substitui o binário
```

```bash
{{bin}} upgrade --channel beta   # acompanha o canal beta
```

```bash
{{bin}} upgrade --check --json   # estado da atualização para um script
```

```bash
sudo {{bin}} upgrade   # quando o binário está em /usr/local/bin
```

### `{{bin}} skill`

Gerencie as skills do catálogo por agente e escopo.

#### Sintaxe

```bash
{{bin}} skill <list|install|update|remove>
```

#### Argumentos e options

Escolha um subcomando para o catálogo. `skill -- ARGS` encaminha os argumentos ao CLI Vercel Skills.

#### Saída

As operações do catálogo mostram o ID, estado e destino por skill.

#### Efeitos persistentes

`list` consulta os destinos. As alterações dependem da ação e do escopo.

#### Permissões

Acesso de leitura ao ambiente do usuário do Omarchy.

#### Recusas e exit codes

Um ID de skill desconhecido retorna 6. Uma operação em grupo com itens em falha retorna 10.

#### Limites

As revisões das skills do catálogo são fixadas pelo SetupVibe. A chamada após `--` segue o contrato do Vercel Skills.

#### Exemplos

```bash
{{bin}} skill --help
```

```bash
{{bin}} skill list
```

```bash
{{bin}} skill install promovaweb --dry-run
```

```bash
{{bin}} skill update --agent claude-code --scope user --dry-run
```

```bash
{{bin}} skill -- --help
```

### `{{bin}} report`

Gera um relatório Markdown da máquina para anexar em uma issue do GitHub, sem
segredos.

#### Sintaxe

```bash
{{bin}} report [--output <file>]
```

#### Argumentos e options

| Nome | Tipo | Obrigatório | Padrão | Valores |
| --- | --- | --- | --- | --- |
| `--output` | caminho | não | stdout | arquivo de saída |

#### Saída

Texto: o Markdown. `data` traz `markdown`. Com `--output`, o texto
é uma confirmação e o arquivo recebe o relatório.

#### Efeitos persistentes

Cria o arquivo indicado. Não altera o estado do
SetupVibe.

#### Permissões

Rode como usuário comum. Não exige TTY.

#### Recusas e exit codes

Falha de escrita no arquivo: `PERMISSION` (7).
Nenhuma outra recusa prevista.

#### Limites

O relatório inclui sistema, achados do doctor, itens, apps
externos, último run e as últimas linhas do log, com valores de variáveis
sensíveis mascarados. Ele não substitui o log completo quando o problema
depende de detalhe.

#### Exemplos

```bash
{{bin}} report   # imprime o relatório para copiar na issue
```

```bash
{{bin}} report --output report.md   # grava o relatório em arquivo
```

```bash
{{bin}} report --json   # entrega o Markdown no campo data
```

```bash
{{bin}} report --output report.md && gh issue create --body-file report.md   # abre a issue com o relatório
```

```bash
{{bin}} report | head -40   # lê só o começo, com sistema e versão
```

### `{{bin}} self`

Agrupa os comandos que gerenciam a própria instalação do SetupVibe.

#### Sintaxe

```bash
{{bin}} self <uninstall> [options]
```

#### Argumentos e options

| Nome | Tipo | Obrigatório | Padrão | Valores |
| --- | --- | --- | --- | --- |
| (nenhum) | - | - | - | - |

Sem subcommand, imprime o help e sai com 0; com `--json`, o help vem em `data.help`.

#### Saída

Depende do subcommand. Consulte `self uninstall`.

#### Efeitos persistentes

O subcommand remove arquivos e configurações da
máquina.

#### Permissões

Usa sudo para a regra em `/etc/sudoers.d/`.

#### Recusas e exit codes

Subcommand inválido: `USAGE` (2).

#### Limites

O grupo não tem ação própria. Use `self uninstall` com
`--dry-run` antes de remover.

#### Exemplos

```bash
{{bin}} self uninstall --dry-run   # plano de remoção sem alterar nada
```

```bash
{{bin}} self uninstall --yes   # remove o SetupVibe e mantém backups
```

```bash
{{bin}} self uninstall --yes --keep-data   # remove o binário e mantém ~/.setupvibe
```

```bash
{{bin}} self uninstall --items --yes   # remove também os itens do espaço do usuário
```

```bash
{{bin}} self --help   # lista o subcommand disponível
```

### `{{bin}} self uninstall`

Remove o SetupVibe: blocos do shell, regra de sudo, binário e estado. Backups
e volumes do Portainer ficam.

#### Sintaxe

```bash
{{bin}} self uninstall [--items] [--keep-data] [--yes] [--dry-run]
```

#### Argumentos e options

| Nome | Tipo | Obrigatório | Padrão | Valores |
| --- | --- | --- | --- | --- |
| `--items` | flag | não | ausente | remove também os itens do espaço do usuário |
| `--keep-data` | flag | não | ausente | mantém `~/.setupvibe/` |
| `--yes` | flag | não | ausente | não pede confirmação (`-y`) |
| `--dry-run` | flag | não | ausente | presente ou ausente |

#### Saída

Texto: cada etapa e o resumo. `data` traz `dryRun` e `steps` no plano; `log` e
`results` na execução.

#### Efeitos persistentes

Remove os blocos do shell, a regra
`/etc/sudoers.d/90-setupvibe-<user>`, os binários encontrados e, sem
`--keep-data`, `~/.setupvibe/`. Com `--items`, remove também os itens
selecionados no espaço do usuário.

#### Permissões

Usa sudo para a regra de sudo e para pacotes. Sem terminal,
exige `--yes`.

#### Recusas e exit codes

Sem `--yes` e sem terminal: `USAGE` (2). Resposta
negativa: `INTERRUPTED` (130). Etapa com falha: `PARTIAL` (10). Sudo com
senha: `SUDO_PASSWORD` (13).

#### Limites

Backups dos seus arquivos, volumes do Portainer e restos do
SetupVibe 1 ficam. `--keep-data` preserva estado, logs e backups. Os itens do
espaço do usuário só saem com `--items`.

#### Exemplos

```bash
{{bin}} self uninstall --dry-run   # mostra tudo o que seria removido
```

```bash
{{bin}} self uninstall --yes   # remove o SetupVibe e mantém backups e Portainer
```

```bash
{{bin}} self uninstall --yes --keep-data   # mantém o estado e os logs em ~/.setupvibe
```

```bash
{{bin}} self uninstall --items --yes   # remove também os itens instalados no espaço do usuário
```

```bash
{{bin}} self uninstall --yes --json   # resultado da remoção em JSON
```

### `{{bin}} ssh`

Agrupa os utilitários de SSH.

#### Sintaxe

```bash
{{bin}} ssh <copy-id> [options]
```

#### Argumentos e options

| Nome | Tipo | Obrigatório | Padrão | Valores |
| --- | --- | --- | --- | --- |
| (nenhum) | - | - | - | - |

Sem subcommand, imprime o help e sai com 0; com `--json`, o help vem em `data.help`.

#### Saída

Depende do subcommand. Consulte `ssh copy-id`.

#### Efeitos persistentes

O subcommand altera o `authorized_keys` do servidor
remoto.

#### Permissões

As da sessão SSH de destino.

#### Recusas e exit codes

Subcommand inválido: `USAGE` (2).

#### Limites

O grupo não tem ação própria. A chave privada nunca sai da
máquina.

#### Exemplos

```bash
{{bin}} ssh copy-id deploy@203.0.113.10   # autoriza a chave padrão no servidor
```

```bash
{{bin}} ssh copy-id deploy@host --port 2222   # usa uma porta SSH diferente
```

```bash
printf %s "$PASS" | {{bin}} ssh copy-id root@host --password-stdin   # responde a senha pelo stdin
```

```bash
{{bin}} ssh copy-id deploy@host --key ~/.ssh/id_ed25519.pub   # escolhe a chave pública
```

```bash
{{bin}} ssh copy-id deploy@host --json   # resultado da cópia em JSON
```

### `{{bin}} ssh copy-id`

Instala a sua chave pública no servidor remoto uma vez, com modos de arquivo
seguros.

#### Sintaxe

```bash
{{bin}} ssh copy-id <target> [--port <port>] [--key <file>] [--password-stdin]
```

#### Argumentos e options

| Nome | Tipo | Obrigatório | Padrão | Valores |
| --- | --- | --- | --- | --- |
| `target` | texto | sim | - | `user@host` ou `host` |
| `--port` | inteiro | não | `22` | 1 a 65535 |
| `--key` | caminho | não | primeira de `~/.ssh/id_ed25519.pub`, `id_ecdsa.pub`, `id_rsa.pub` | chave pública |
| `--password-stdin` | flag | não | ausente | lê a senha do stdin e usa `sshpass` |

#### Saída

Texto: confirmação com o arquivo da chave e o destino. `data` traz
`target`, `key` e `exitCode`.

#### Efeitos persistentes

Acrescenta a chave ao `authorized_keys` do servidor
remoto. Na máquina local, nada muda.

#### Permissões

Precisa de acesso SSH ao destino. Com `--password-stdin`,
exige `sshpass` instalado. A chave viaja pelo stdin, nunca pela linha de
comando.

#### Recusas e exit codes

Destino inválido: `USAGE` (2). Chave pública ausente
ou `sshpass` não instalado: `NOT_FOUND` (6). SSH recusou a conexão ou o
comando: `GENERIC_ERROR` (1).

#### Limites

Instala uma chave por execução. Não cria chave nova; use
`ssh-keygen -t ed25519`. Não altera a configuração do servidor além do
`authorized_keys`.

#### Exemplos

```bash
{{bin}} ssh copy-id deploy@203.0.113.10   # autoriza a chave padrão no destino
```

```bash
printf %s "$PASS" | {{bin}} ssh copy-id root@host --password-stdin   # usa sshpass com a senha vinda do stdin
```

```bash
{{bin}} ssh copy-id deploy@host --port 2222   # servidor com SSH em outra porta
```

```bash
{{bin}} ssh copy-id deploy@host --key ~/.ssh/id_ed25519.pub   # escolhe a chave pública
```

```bash
{{bin}} ssh copy-id deploy@host --json   # confirmação e exit code em JSON
```

### `{{bin}} user`

Cria o usuário de trabalho e gerencia a regra de sudo dele.

#### Sintaxe

```bash
{{bin}} user <create|nopasswd> [options]
```

#### Argumentos e options

| Nome | Tipo | Obrigatório | Padrão | Valores |
| --- | --- | --- | --- | --- |
| (nenhum) | - | - | - | - |

Sem subcommand, imprime o help e sai com 0; com `--json`, o help vem em `data.help`.

#### Saída

Depende do subcommand. Consulte `user create` e `user nopasswd`.

#### Efeitos persistentes

Cria usuário, home, grupo de sudo e regra em
`/etc/sudoers.d/`.

#### Permissões

Roda como root.

#### Recusas e exit codes

Subcommand inválido: `USAGE` (2).

#### Limites

O grupo não tem ação própria. Use `user create` antes do init na
máquina nova.

#### Exemplos

```bash
{{bin}} user create deploy --ssh-key ~/.ssh/id_ed25519.pub   # cria o usuário com a chave
```

```bash
{{bin}} user create deploy --nopasswd   # cria com sudo sem senha para automação
```

```bash
{{bin}} user nopasswd deploy   # acrescenta a regra de sudo sem senha
```

```bash
{{bin}} user nopasswd deploy --remove   # tira a regra
```

```bash
{{bin}} user create deploy --dry-run   # mostra as etapas sem criar o usuário
```

### `{{bin}} user create`

Cria o usuário de trabalho com sudo, uma chave SSH e, opcionalmente, a regra
de sudo sem senha.

#### Sintaxe

```bash
{{bin}} user create [name] [--ssh-key <key-or-file>] [--nopasswd] [--dry-run]
```

#### Argumentos e options

| Nome | Tipo | Obrigatório | Padrão | Valores |
| --- | --- | --- | --- | --- |
| `name` | texto | não | pergunta no terminal | letras minúsculas, dígitos, `-` e `_` |
| `--ssh-key` | texto ou caminho | não | - | chave pública ou arquivo |
| `--nopasswd` | flag | não | ausente | presente ou ausente |
| `--dry-run` | flag | não | ausente | presente ou ausente |

#### Saída

Texto: cada etapa e o próximo passo, que é entrar como o usuário e
rodar `init`. `data` traz `user`; no plano, `dryRun` e `steps`; na execução, `log`,
`results` e `next`.

#### Efeitos persistentes

Cria o usuário, o home, o grupo de sudo (`wheel` no
Omarchy), o `authorized_keys` com a chave e, com `--nopasswd`, a
regra `/etc/sudoers.d/90-setupvibe-<name>` validada com `visudo -cf`. Grava
`user` e `nopasswd` em `config.json`.

#### Permissões

Exige root. Sem nome e com terminal, pergunta o nome. Não usa
sudo: já roda como root.

#### Recusas e exit codes

Nome ausente sem terminal: `USAGE` (2). Nome
inválido: `USAGE` (2). Sistema sem suporte: `UNSUPPORTED_SYSTEM` (11). Etapa
com falha: `PARTIAL` (10).

#### Limites

Cria um usuário por execução. A chave pode ser o texto da chave
pública ou um arquivo; só a primeira linha do arquivo é usada. Depois de
criar, o `init` roda como o usuário novo, não como root.

#### Exemplos

```bash
{{bin}} user create deploy --ssh-key ~/.ssh/id_ed25519.pub   # cria com a chave do arquivo
```

```bash
{{bin}} user create deploy --ssh-key "ssh-ed25519 AAAA..."   # cria com a chave no próprio argumento
```

```bash
{{bin}} user create deploy --nopasswd   # cria com sudo sem senha para automação
```

```bash
{{bin}} user create deploy --dry-run   # plano completo sem criar nada
```

```bash
{{bin}} user create deploy --json   # resultado e próximo passo em JSON
```

### `{{bin}} user nopasswd`

Acrescenta ou remove a regra de sudo sem senha do SetupVibe para um usuário.

#### Sintaxe

```bash
{{bin}} user nopasswd <name> [--remove] [--dry-run]
```

#### Argumentos e options

| Nome | Tipo | Obrigatório | Padrão | Valores |
| --- | --- | --- | --- | --- |
| `name` | texto | sim | - | nome de usuário existente |
| `--remove` | flag | não | ausente | remove a regra |
| `--dry-run` | flag | não | ausente | presente ou ausente |

#### Saída

Texto: cada etapa e, na execução, o caminho do log. `data` traz `user`; no plano,
`dryRun` e `steps`; na execução, `log` e `results`.

#### Efeitos persistentes

Cria ou apaga
`/etc/sudoers.d/90-setupvibe-<name>`. A regra é validada com `visudo -cf`
antes de entrar no lugar.

#### Permissões

Exige root ou sudo.

#### Recusas e exit codes

Etapa com falha: `PARTIAL` (10). Sudo com senha:
`SUDO_PASSWORD` (13).

#### Limites

Não cria usuário. Só mexe na regra do SetupVibe; outras regras em
`/etc/sudoers.d/` ficam intactas.

#### Exemplos

```bash
{{bin}} user nopasswd deploy   # acrescenta a regra sem senha
```

```bash
{{bin}} user nopasswd deploy --remove   # remove a regra sem senha
```

```bash
{{bin}} user nopasswd deploy --dry-run   # mostra a regra sem gravar
```

```bash
{{bin}} user nopasswd deploy --remove --dry-run   # mostra a remoção sem gravar
```

```bash
{{bin}} user nopasswd deploy --json   # resultado da regra em JSON
```

### `{{bin}} about`

Mostra versão, executável, runtime, plataforma e credits.

#### Sintaxe

```bash
{{bin}} about [--json]
```

#### Argumentos e options

| Nome | Tipo | Obrigatório | Padrão | Valores |
| --- | --- | --- | --- | --- |
| (nenhum) | - | - | - | - |

#### Saída

Texto: título, descrição e as tabelas `Binary`, `Project` e
`Credits`. `data` traz `bin`, `title`, `version`, `description`, `author`,
`site`, `repository`, `license`, `executable`, `runtime`, `platform`,
`system`, `pid`, `dataDir` e `credits`.

#### Efeitos persistentes

Nenhum.

#### Permissões

Rode como usuário comum.

#### Recusas e exit codes

Nenhuma recusa prevista. Retorna 0.

#### Limites

`system` é um resumo de uma linha; para os detalhes, use
`system`. O `pid` muda a cada execução.

#### Exemplos

```bash
{{bin}} about   # versão, executável, runtime, plataforma e credits
```

```bash
{{bin}} about --json   # identidade completa para um agente
```

```bash
{{bin}} about | grep -i credit -A 10   # só a lista de credits
```

```bash
{{bin}} about --json | jq -r '.data.executable'   # caminho do binário em uso
```

```bash
{{bin}} about --json | jq -r '.data.version'   # versão para comparar com a release
```

### `{{bin}} config`

Lê e grava preferências em `~/.setupvibe/settings.json`.

#### Sintaxe

```bash
{{bin}} config <subcommand> [options]
```

#### Argumentos e options

| Nome | Tipo | Obrigatório | Padrão | Valores |
| --- | --- | --- | --- | --- |
| (nenhum) | - | - | - | - |

Sem subcommand, imprime o help e sai com 0; com `--json`, o help vem em `data.help`.

#### Saída

Depende do subcommand. Consulte as seções de cada um.

#### Efeitos persistentes

`set`, `unset` e `import` gravam `settings.json` com
modo 0600. `export` grava um arquivo de respostas quando recebe um caminho.

#### Permissões

Nenhuma. Chaves desconhecidas são aceitas como texto, para
extensões de projeto.

#### Recusas e exit codes

JSON inválido no arquivo: `CONFIG` (3). Falha de
leitura ou escrita: `PERMISSION` (7). Chave inexistente em `get`: `CONFIG`
(3). Subcommand inválido: `USAGE` (2).

#### Limites

Segredos não entram em `settings.json`; use `credentials`. Keys
usam notação de ponto.

#### Exemplos

```bash
{{bin}} config list   # todas as chaves com o valor efetivo
```

```bash
{{bin}} config get output.format   # valor de uma chave
```

```bash
{{bin}} config set output.format json   # grava uma preferência
```

```bash
{{bin}} config export setupvibe.json   # grava a seleção para outra máquina
```

```bash
{{bin}} config import setupvibe.json --dry-run   # confere o arquivo antes de instalar
```

### `{{bin}} config list`

Lista cada chave com o valor efetivo, juntando o arquivo com os padrões.

#### Sintaxe

```bash
{{bin}} config list [--json]
```

#### Argumentos e options

| Nome | Tipo | Obrigatório | Padrão | Valores |
| --- | --- | --- | --- | --- |
| (nenhum) | - | - | - | - |

O alias `ls` tem o mesmo efeito.

#### Saída

Texto: o caminho do arquivo e uma tabela `chave valor`. `data` traz
`file`, `exists` e `values`, com um objeto de chave para valor.

#### Efeitos persistentes

Nenhum. O arquivo não é criado.

#### Permissões

Nenhuma.

#### Recusas e exit codes

JSON inválido: `CONFIG` (3). Arquivo ilegível:
`PERMISSION` (7).

#### Limites

O valor é o efetivo, não só o que está no arquivo. `exists`
informa se o arquivo já foi criado.

#### Exemplos

```bash
{{bin}} config list   # todas as chaves efetivas
```

```bash
{{bin}} config list --json   # objeto values para um script
```

```bash
{{bin}} config list | grep tui   # só as preferências da TUI
```

```bash
{{bin}} config list --json | jq -r '.data.values["output.format"]'   # formato de saída efetivo
```

```bash
{{bin}} config list --json | jq '.data.exists'   # confere se settings.json já existe
```

### `{{bin}} config get`

Mostra o valor de uma chave.

#### Sintaxe

```bash
{{bin}} config get <key> [--json]
```

#### Argumentos e options

| Nome | Tipo | Obrigatório | Padrão | Valores |
| --- | --- | --- | --- | --- |
| `key` | texto | sim | - | chave em notação de ponto, como `output.format` |

#### Saída

Texto: o valor. Strings saem sem aspas; números, booleanos e
objetos saem em JSON. `data` traz `key` e `value`.

#### Efeitos persistentes

Nenhum.

#### Permissões

Nenhuma.

#### Recusas e exit codes

Chave inexistente: `CONFIG` (3), com a sugestão de
`config schema`. JSON inválido: `CONFIG` (3). Arquivo ilegível: `PERMISSION`
(7).

#### Limites

Devolve o valor efetivo, inclusive padrão. Não distingue valor
gravado de valor padrão; para isso, leia o arquivo ou use `list --json` com
`exists`.

#### Exemplos

```bash
{{bin}} config get output.format   # formato de saída efetivo
```

```bash
{{bin}} config get tui.theme   # paleta da TUI
```

```bash
{{bin}} config get tui.initialTab --json   # chave e valor em JSON
```

```bash
{{bin}} config get chave.inexistente; echo "exit=$?"   # confirma o exit code 3
```

```bash
{{bin}} config get shell.agentAliases   # confere se os aliases de agente estão ligados
```

### `{{bin}} config set`

Grava um valor em `settings.json`, convertendo o tipo conforme o schema.

#### Sintaxe

```bash
{{bin}} config set <key> <value> [--json]
```

#### Argumentos e options

| Nome | Tipo | Obrigatório | Padrão | Valores |
| --- | --- | --- | --- | --- |
| `key` | texto | sim | - | chave em notação de ponto |
| `value` | texto | sim | - | texto; booleanos aceitam `true`, `false`, `yes`, `no`, `1`, `0`, `on`, `off` |

#### Saída

Texto: confirmação com o valor convertido e um aviso quando a chave
está fora do schema. `data` traz `key`, `value`, `file` e `unknownKey`.

#### Efeitos persistentes

Cria ou atualiza `settings.json`, com modo 0600 e
indentação de dois espaços. Chave fora do schema é gravada como texto.

#### Permissões

Nenhuma.

#### Recusas e exit codes

Valor fora do tipo ou da lista aceita: `CONFIG` (3).
Falha de escrita: `PERMISSION` (7).

#### Limites

Não valida o efeito da preferência em outros arquivos. Depois de
mudar `shell.agentAliases`, rode `shell apply`. `output.format = json` muda o
formato padrão de todos os comandos.

#### Exemplos

```bash
{{bin}} config set output.format json   # passa a usar JSON por padrão
```

```bash
{{bin}} config set output.colors false   # desliga cores no texto
```

```bash
{{bin}} config set shell.agentAliases false   # deixa os aliases de agente de fora no próximo shell apply
```

```bash
{{bin}} config set tui.theme day   # troca a paleta da TUI
```

```bash
{{bin}} config set minha.chave valor --json   # chave fora do schema, gravada como texto
```

### `{{bin}} config unset`

Remove uma chave do arquivo. A chave volta ao padrão, quando existe.

#### Sintaxe

```bash
{{bin}} config unset <key> [--json]
```

#### Argumentos e options

| Nome | Tipo | Obrigatório | Padrão | Valores |
| --- | --- | --- | --- | --- |
| `key` | texto | sim | - | chave em notação de ponto |

O alias `rm` tem o mesmo efeito.

#### Saída

Texto: confirmação ou aviso de que a chave não estava gravada.
`data` traz `key` e `removed`.

#### Efeitos persistentes

Reescreve `settings.json` só quando algo foi
removido.

#### Permissões

Nenhuma.

#### Recusas e exit codes

JSON inválido: `CONFIG` (3). Falha de escrita:
`PERMISSION` (7).

#### Limites

Chave ausente não é erro: retorna 0 com `removed = false`. Para
voltar ao padrão, remova a chave em vez de gravar o valor padrão.

#### Exemplos

```bash
{{bin}} config unset telemetry.enabled   # volta ao padrão
```

```bash
{{bin}} config unset output.format   # volta a usar texto por padrão
```

```bash
{{bin}} config unset tui.theme --json   # confirma a remoção em JSON
```

```bash
{{bin}} config unset minha.chave; echo "exit=$?"   # chave ausente também retorna 0
```

```bash
{{bin}} config unset shell.agentAliases && {{bin}} shell apply   # volta aos aliases padrão e reaplica
```

### `{{bin}} config path`

Imprime o diretório de estado e os caminhos dos arquivos.

#### Sintaxe

```bash
{{bin}} config path [--json]
```

#### Argumentos e options

| Nome | Tipo | Obrigatório | Padrão | Valores |
| --- | --- | --- | --- | --- |
| (nenhum) | - | - | - | - |

#### Saída

Texto: tabela com `Directory`, `settings.json`, `credentials.json`
e `master.key`. `data` traz `base`, `settings`, `credentials` e `masterKey`.

#### Efeitos persistentes

Nenhum. Não cria a pasta.

#### Permissões

Nenhuma.

#### Recusas e exit codes

Nenhuma recusa prevista.

#### Limites

Com `SETUPVIBE_HOME`, os caminhos apontam para a pasta
alternativa. As três edições usam `~/.setupvibe/`.

#### Exemplos

```bash
{{bin}} config path   # diretório e arquivos de estado
```

```bash
{{bin}} config path --json   # caminhos para um script
```

```bash
SETUPVIBE_HOME=/tmp/sv {{bin}} config path   # confere o desvio de pasta
```

```bash
{{bin}} config path --json | jq -r '.data.settings'   # caminho do settings.json
```

```bash
{{bin}} config path --json | jq -r '.data.masterKey'   # caminho da chave mestra
```

### `{{bin}} config schema`

Lista as chaves conhecidas com tipo, padrão e descrição.

#### Sintaxe

```bash
{{bin}} config schema [--json]
```

#### Argumentos e options

| Nome | Tipo | Obrigatório | Padrão | Valores |
| --- | --- | --- | --- | --- |
| (nenhum) | - | - | - | - |

#### Saída

Texto: tabela com chave, descrição, tipo e padrão. `data` traz
`keys`, e cada chave traz `key`, `type`, `default`, `description` e `values`
quando for enum.

#### Efeitos persistentes

Nenhum.

#### Permissões

Nenhuma.

#### Recusas e exit codes

Nenhuma recusa prevista.

#### Limites

O schema cobre as chaves do SetupVibe. Projetos derivados podem
ter chaves próprias; essas aparecem em `set` com `unknownKey = true`.

#### Exemplos

```bash
{{bin}} config schema   # todas as chaves conhecidas
```

```bash
{{bin}} config schema --json   # schema completo para validação
```

```bash
{{bin}} config schema | grep -A 1 output.format   # detalhe de uma chave
```

```bash
{{bin}} config schema --json | jq -r '.data.keys[].key'   # só os nomes das chaves
```

```bash
{{bin}} config schema | grep enum   # chaves com lista fechada de valores
```

### `{{bin}} config export`

Grava a seleção e a identidade como arquivo de respostas para `config import`
e `auto --config`.

#### Sintaxe

```bash
{{bin}} config export [file] [--json]
```

#### Argumentos e options

| Nome | Tipo | Obrigatório | Padrão | Valores |
| --- | --- | --- | --- | --- |
| `file` | caminho | não | stdout | arquivo de saída |

#### Saída

Sem arquivo, o JSON do arquivo de respostas. Com arquivo, uma
confirmação com a quantidade de itens. `data` traz `schemaVersion`, `edition`,
`user` quando houver, `git` quando houver, `profile`, `only` e `timezone`
quando houver.

#### Efeitos persistentes

Cria o arquivo indicado. Não altera a máquina.

#### Permissões

Nenhuma.

#### Recusas e exit codes

Falha de escrita: `PERMISSION` (7).

#### Limites

O arquivo não leva segredos. A lista `only` traz os ids da
seleção naquele momento; itens fora do inventory não entram. O campo `profile`
é `none`; no `auto --config`, isso vale como sem profile e a seleção vem de
`only`.

#### Exemplos

```bash
{{bin}} config export   # imprime o arquivo de respostas em stdout
```

```bash
{{bin}} config export setupvibe.json   # grava o arquivo para outra máquina
```

```bash
{{bin}} config export --json   # envelope com o conteúdo em data
```

```bash
{{bin}} config export | jq -r '.only[]'   # lista os ids exportados
```

```bash
{{bin}} config export setupvibe.json && scp setupvibe.json deploy@host:   # leva a seleção para o servidor
```

### `{{bin}} config import`

Instala os itens e a identidade do Git de um arquivo exportado em outra
máquina.

#### Sintaxe

```bash
{{bin}} config import <file> [--dry-run]
```

#### Argumentos e options

| Nome | Tipo | Obrigatório | Padrão | Valores |
| --- | --- | --- | --- | --- |
| `file` | caminho | sim | - | arquivo de `config export` |
| `--dry-run` | flag | não | ausente | presente ou ausente |

#### Saída

Texto: cada etapa e, na execução, o caminho do log. `data` traz `dryRun`, `items` e
`skipped` no plano; `log` e `results` na execução, com `checks` quando houver
falha.

#### Efeitos persistentes

Instala os itens do arquivo, grava a identidade do
Git com `git config --global` e atualiza `selection.json`.

#### Permissões

Em Linux com sessão gráfica, o módulo de segurança do Server pede
confirmação. Em automação ou modo JSON, use `--confirm-security` após revisar
o plano. Uma recusa no prompt sai com código 130.

Exige init concluído. Usa sudo quando o método exige.

#### Recusas e exit codes

JSON inválido ou arquivo com segredo: `USAGE` (2).
Sem init: `CONFIG` (3). Etapa com falha: `PARTIAL` (10). Sudo com senha:
`SUDO_PASSWORD` (13).

#### Limites

O arquivo precisa vir de `config export`; campos com
`tailscaleAuthKey`, `ghToken`, `token` ou `swarmToken` são recusados. Apps
instalados com `--external` não entram na importação.

#### Exemplos

```bash
{{bin}} config import setupvibe.json --dry-run   # mostra o que seria instalado
```

```bash
{{bin}} config import setupvibe.json   # instala os itens e a identidade do Git
```

```bash
{{bin}} config import setupvibe.json --json   # resultado em JSON
```

```bash
{{bin}} config import setupvibe.json 2>/dev/null; echo "exit=$?"   # confere o resultado em um script
```

```bash
{{bin}} config import setupvibe.json && {{bin}} check   # importa e verifica a seleção
```

### `{{bin}} credentials`

Agrupa o cofre de segredos cifrado com AES-256-GCM em
`~/.setupvibe/credentials.json`.

#### Sintaxe

```bash
{{bin}} credentials <subcommand> [options]
```

#### Argumentos e options

| Nome | Tipo | Obrigatório | Padrão | Valores |
| --- | --- | --- | --- | --- |
| (nenhum) | - | - | - | - |

O alias `cred` tem o mesmo efeito. Sem subcommand, imprime o help e sai com 0; com `--json`, o help vem em `data.help`.

#### Saída

Depende do subcommand. Nenhum subcommand devolve o valor completo
sem `--reveal`.

#### Efeitos persistentes

Grava `credentials.json` e `master.key` com modo
0600. `clear` apaga o cofre; `rotate-key` troca a chave.

#### Permissões

Nenhuma além da escrita em `~/.setupvibe/`.

#### Recusas e exit codes

Cofre ilegível ou credencial ausente: `CREDENTIALS`
(4). Falha de escrita: `PERMISSION` (7). Entrada cancelada: `INTERRUPTED`
(130). Nome inválido: `USAGE` (2).

#### Limites

A chave vem de `SETUPVIBE_MASTER_KEY` ou de `master.key`. Os
comandos que chamam API leem com `getCredential(name)` e saem com 4 quando o
valor não existe. Nenhuma tool MCP devolve o valor de uma credencial.

#### Exemplos

```bash
{{bin}} credentials set openai.api_key   # grava sem eco no terminal
```

```bash
{{bin}} credentials get openai.api_key   # mostra o valor mascarado
```

```bash
{{bin}} credentials list   # nomes salvos, sem valores
```

```bash
{{bin}} credentials remove github.token   # apaga uma credencial
```

```bash
{{bin}} credentials status   # arquivo, origem da chave e quantidade
```

### `{{bin}} credentials set`

Grava ou substitui uma credencial. O valor é lido sem eco ou pelo stdin.

#### Sintaxe

```bash
{{bin}} credentials set <name> [--stdin]
```

#### Argumentos e options

| Nome | Tipo | Obrigatório | Padrão | Valores |
| --- | --- | --- | --- | --- |
| `name` | texto | sim | - | letras minúsculas, dígitos, ponto, hífen e `_`, até 64 caracteres |
| `--stdin` | flag | não | ausente | lê a primeira linha do stdin mesmo em terminal |

#### Saída

Texto: confirmação com o caminho do cofre. `data` traz `name`,
`file` e `saved`.

#### Efeitos persistentes

Cria ou atualiza `credentials.json`. Cria
`master.key` com modo 0600 na primeira gravação, quando não há chave no
ambiente.

#### Permissões

Exige terminal para digitar sem eco; sem terminal ou com
`--stdin`, lê a primeira linha do stdin.

#### Recusas e exit codes

Nome inválido: `USAGE` (2). Valor vazio no stdin: `USAGE` (2). Ctrl+C:
`INTERRUPTED` (130). Falha de chave ou de cofre: `CREDENTIALS` (4). Falha de
escrita: `PERMISSION` (7).

#### Limites

Não aceita o valor por argumento, para não deixar o segredo no
histórico e na lista de processos. Uma credencial por execução. O valor é
gravado como texto e cifrado no arquivo.

#### Exemplos

```bash
{{bin}} credentials set openai.api_key   # pede o valor sem eco
```

```bash
printf '%s' "$TOKEN" | {{bin}} credentials set github.token --stdin   # valor vindo de uma variável
```

```bash
{{bin}} credentials set openai.api_key   # repete o nome para substituir o valor
```

```bash
printf '%s\n' "$SECRET" | {{bin}} credentials set api.token --stdin   # primeira linha do stdin
```

```bash
{{bin}} credentials set openai.api_key --json   # confirmação em JSON
```

### `{{bin}} credentials get`

Mostra uma credencial mascarada. Use `--reveal` para o valor completo.

#### Sintaxe

```bash
{{bin}} credentials get <name> [--reveal] [--json]
```

#### Argumentos e options

| Nome | Tipo | Obrigatório | Padrão | Valores |
| --- | --- | --- | --- | --- |
| `name` | texto | sim | - | nome da credencial |
| `--reveal` | flag | não | ausente | imprime o valor completo |

#### Saída

Sem `--reveal`, texto com a máscara e `data` com `name`, `masked` e
`length`. Com `--reveal`, texto com o valor e `data` com `name` e `value`.

#### Efeitos persistentes

Nenhum.

#### Permissões

Nenhuma, mas o valor completo aparece no terminal e no
histórico de saída.

#### Recusas e exit codes

Nome inválido: `USAGE` (2). Credencial ausente:
`CREDENTIALS` (4). Cofre ilegível: `CREDENTIALS` (4).

#### Limites

A máscara mostra poucos caracteres. `--reveal` em um agente
grava o segredo no log da sessão; prefira consumir o valor direto no comando
que precisa dele. Não existe opção para copiar para a área de transferência.

#### Exemplos

```bash
{{bin}} credentials get openai.api_key   # valor mascarado
```

```bash
{{bin}} credentials get openai.api_key --reveal   # valor completo no terminal
```

```bash
{{bin}} credentials get openai.api_key --json   # nome, máscara e tamanho
```

```bash
{{bin}} credentials get credencial.ausente; echo "exit=$?"   # confirma o exit code 4
```

```bash
TOKEN=$({{bin}} credentials get github.token --reveal) && curl -H "Authorization: Bearer $TOKEN" https://api.github.com/user   # usa o valor sem imprimir
```

### `{{bin}} credentials list`

Lista os nomes salvos. Nunca mostra valores.

#### Sintaxe

```bash
{{bin}} credentials list [--json]
```

#### Argumentos e options

| Nome | Tipo | Obrigatório | Padrão | Valores |
| --- | --- | --- | --- | --- |
| (nenhum) | - | - | - | - |

O alias `ls` tem o mesmo efeito.

#### Saída

Texto: um nome por linha, ou o aviso de cofre vazio. `data` traz
`count` e `names`.

#### Efeitos persistentes

Nenhum.

#### Permissões

Nenhuma.

#### Recusas e exit codes

Cofre ilegível: `CREDENTIALS` (4).

#### Limites

Lista apenas nomes. Para saber a origem da chave, use `status`.
Cofre inexistente devolve lista vazia e code 0.

#### Exemplos

```bash
{{bin}} credentials list   # nomes salvos
```

```bash
{{bin}} credentials list --json   # quantidade e nomes em JSON
```

```bash
{{bin}} credentials list | wc -l   # quantas credenciais existem
```

```bash
for name in $({{bin}} credentials list); do echo "$name"; done   # percorre os nomes
```

```bash
{{bin}} credentials list --json | jq -r '.data.names[]'   # nomes para um script
```

### `{{bin}} credentials remove`

Remove uma credencial do cofre.

#### Sintaxe

```bash
{{bin}} credentials remove <name> [--json]
```

#### Argumentos e options

| Nome | Tipo | Obrigatório | Padrão | Valores |
| --- | --- | --- | --- | --- |
| `name` | texto | sim | - | nome da credencial |

O alias `rm` tem o mesmo efeito.

#### Saída

Texto: confirmação ou aviso de que a credencial não existia.
`data` traz `name` e `removed`.

#### Efeitos persistentes

Reescreve `credentials.json` sem a credencial.

#### Permissões

Nenhuma além da escrita no cofre.

#### Recusas e exit codes

Nome inválido: `USAGE` (2). Falha de cofre:
`CREDENTIALS` (4). Falha de escrita: `PERMISSION` (7).

#### Limites

Nome ausente não é erro: retorna 0 com `removed = false`. A
chave mestra não é trocada.

#### Exemplos

```bash
{{bin}} credentials remove github.token   # apaga a credencial
```

```bash
{{bin}} credentials remove github.token --json   # confirma o que saiu
```

```bash
{{bin}} credentials remove antiga.chave; echo "exit=$?"   # nome ausente retorna 0
```

```bash
{{bin}} credentials remove github.token && {{bin}} credentials list   # confere a lista depois
```

```bash
{{bin}} credentials remove github.token 2>/dev/null || true   # remove sem falhar quando já não existe
```

### `{{bin}} credentials status`

Mostra o arquivo, a origem da chave mestra e a quantidade de credenciais.

#### Sintaxe

```bash
{{bin}} credentials status [--json]
```

#### Argumentos e options

| Nome | Tipo | Obrigatório | Padrão | Valores |
| --- | --- | --- | --- | --- |
| (nenhum) | - | - | - | - |

#### Saída

Texto: tabela com `File`, `Cipher`, `Master key` e `Credentials`,
seguida dos nomes. `data` traz `file`, `exists`, `masterKeySource`, `count`,
`names`, `masterKeyVariable` e `algorithm`.

#### Efeitos persistentes

Nenhum.

#### Permissões

Nenhuma.

#### Recusas e exit codes

Nenhuma recusa prevista. Cofre ilegível aparece como
lista vazia no texto, sem apagar nada.

#### Limites

`masterKeySource` é `env`, `file` ou `none`. O status não decifra
os valores, só tenta ler os nomes.

#### Exemplos

```bash
{{bin}} credentials status   # arquivo, cifra, chave e quantidade
```

```bash
{{bin}} credentials status --json   # estado completo para um agente
```

```bash
{{bin}} credentials status | grep Master   # só a origem da chave
```

```bash
{{bin}} credentials status --json | jq -r '.data.masterKeySource'   # env, file ou none
```

```bash
{{bin}} credentials status --json | jq '.data.count'   # quantas credenciais existem
```

### `{{bin}} credentials clear`

Apaga `credentials.json` por inteiro. Mantém `master.key`. Pede confirmação
em terminal.

#### Sintaxe

```bash
{{bin}} credentials clear [--yes]
```

#### Argumentos e options

| Nome | Tipo | Obrigatório | Padrão | Valores |
| --- | --- | --- | --- | --- |
| `--yes` | flag | não | ausente | não pede confirmação (`-y`) |

#### Saída

Texto: confirmação ou aviso de que não havia cofre. `data` traz
`file` e `deleted`.

#### Efeitos persistentes

Apaga o cofre cifrado. A chave mestra e os demais
arquivos ficam.

#### Permissões

Em terminal, pede confirmação. Sem terminal e sem `--yes`,
considera a resposta negativa.

#### Recusas e exit codes

Resposta negativa ou sem `--yes` fora de terminal:
`INTERRUPTED` (130). Falha de escrita: `PERMISSION` (7).

#### Limites

Não apaga `master.key`, então um cofre novo usará a mesma chave.
Para trocar a chave, use `rotate-key`. Não há como recuperar os valores
apagados.

#### Exemplos

```bash
{{bin}} credentials clear   # pergunta antes de apagar
```

```bash
{{bin}} credentials clear --yes   # apaga sem perguntar
```

```bash
{{bin}} credentials clear --yes --json   # confirma o que foi apagado
```

```bash
{{bin}} credentials clear --yes && {{bin}} credentials status   # confere que o cofre sumiu
```

```bash
{{bin}} credentials clear; echo "exit=$?"   # sem terminal e sem --yes, confirma o 130
```

### `{{bin}} credentials rotate-key`

Recifra o cofre com uma chave mestra nova e grava `master.key` com modo 0600.

#### Sintaxe

```bash
{{bin}} credentials rotate-key [--from-env]
```

#### Argumentos e options

| Nome | Tipo | Obrigatório | Padrão | Valores |
| --- | --- | --- | --- | --- |
| `--from-env` | flag | não | ausente | usa `SETUPVIBE_MASTER_KEY` como chave nova |

#### Saída

Texto: confirmação. `data` traz `rotated` e `source` (`env` ou
`file`).

#### Efeitos persistentes

Substitui `master.key` e recifra
`credentials.json`. Com `--from-env`, a chave atual é lida de `master.key` e a
nova vem da variável.

#### Permissões

Nenhuma além da escrita no cofre.

#### Recusas e exit codes

Cofre inexistente: `CREDENTIALS` (4). Variável
ausente ou fora do formato: `CREDENTIALS` (4). Falha de escrita:
`PERMISSION` (7).

#### Limites

A variável precisa ter 64 caracteres hexadecimais. Sem
`--from-env`, a chave nova é aleatória e a variável antiga deve ser removida
do shell. Em caso de falha, o cofre original é preservado.

#### Exemplos

```bash
{{bin}} credentials rotate-key   # gera uma chave nova e recifra o cofre
```

```bash
{{bin}} credentials rotate-key --from-env   # usa a chave da variável
```

```bash
{{bin}} credentials rotate-key && unset SETUPVIBE_MASTER_KEY   # remove a variável antiga da sessão
```

```bash
{{bin}} credentials rotate-key 2>/dev/null; echo "exit=$?"   # sem cofre, confirma o code 4
```

```bash
{{bin}} credentials rotate-key --json   # origem da chave nova em JSON
```

### `{{bin}} mcp`

Inicia o servidor Model Context Protocol via stdio, com tools, resources e
prompts para agentes.

#### Sintaxe

```bash
{{bin}} mcp [--list]
```

#### Argumentos e options

| Nome | Tipo | Obrigatório | Padrão | Valores |
| --- | --- | --- | --- | --- |
| `--list` | flag | não | ausente | só lista o que o servidor registra |

#### Saída

Com `--list`, texto com `Tools`, `Resources` e `Prompts`, e `data`
com `name`, `version`, `tools`, `resources` e `prompts`. Sem `--list`, o
processo fala JSON-RPC em stdin e stdout até o cliente fechar, e o envelope
final traz `data = { "closed": true }`.

#### Efeitos persistentes

Nenhum. O servidor só lê o estado e executa tools
quando o cliente pede.

#### Permissões

As mesmas do binário. Tools que instalam ou removem itens usam
sudo e exigem init, como no CLI.

#### Recusas e exit codes

Falha ao iniciar ou perda do transporte: `MCP` (9).
Tool com falha devolve erro no JSON-RPC, sem derrubar o servidor.

#### Limites

Nada além de JSON-RPC pode ir para stdout; diagnósticos vão para
stderr. O cliente configura `{ "command": "setupvibe", "args": ["mcp"] }`.
Nenhuma tool devolve o valor de uma credencial.

#### Exemplos

```bash
{{bin}} mcp   # inicia o servidor para o cliente MCP
```

```bash
{{bin}} mcp --list   # lista tools, resources e prompts
```

```bash
{{bin}} mcp --list --json   # catálogo completo para um agente
```

```bash
{{bin}} mcp install   # configura o servidor nos agentes instalados
```

```bash
{{bin}} mcp --list | sed -n '/Tools:/,/Resources:/p'   # só as tools
```

### `{{bin}} mcp install`

Configura o servidor MCP do SetupVibe no Claude Code, no Codex e no OpenCode.

#### Sintaxe

```bash
{{bin}} mcp install [--dry-run]
```

#### Argumentos e options

| Nome | Tipo | Obrigatório | Padrão | Valores |
| --- | --- | --- | --- | --- |
| `--dry-run` | flag | não | ausente | presente ou ausente |

#### Saída

Texto: cada agente configurado, os pulados e o caminho do log.
`data` traz `dryRun`, `skipped` e `steps` no plano; `log` e `results` na execução.

#### Efeitos persistentes

No Claude Code, `claude mcp add --scope user`. No
Codex, `codex mcp add`. No OpenCode, o bloco `mcp.setupvibe` em
`~/.config/opencode/opencode.json`, com backup em `.setupvibe.bak` antes da
primeira alteração. O restante do arquivo é preservado.

#### Permissões

Nenhuma além da escrita nos arquivos dos agentes. Não exige
TTY.

#### Recusas e exit codes

Etapa com falha: `PARTIAL` (10).

#### Limites

Agente não instalado é pulado, e o texto informa qual. Rodar de
novo não muda o que já está configurado. Não instala os agentes; use
`install` para isso.

#### Exemplos

```bash
{{bin}} mcp install   # configura nos agentes encontrados
```

```bash
{{bin}} mcp install --dry-run   # mostra os comandos e arquivos
```

```bash
{{bin}} mcp install --json   # agentes pulados e resultados em JSON
```

```bash
{{bin}} mcp install 2>&1 | grep not   # só os agentes que não estão instalados
```

```bash
{{bin}} mcp install && claude mcp get setupvibe   # confere o registro no Claude Code
```

### `{{bin}} docs`

Imprime a documentação embutida, inteira ou por topic. Tem o mesmo efeito de
`--skill`.

#### Sintaxe

```bash
{{bin}} docs [topic] [--lang <language>]
```

#### Argumentos e options

| Nome | Tipo | Obrigatório | Padrão | Valores |
| --- | --- | --- | --- | --- |
| `topic` | enum | não | tudo | `cli`, `tui`, `mcp`, `config`, `exit-codes`, `troubleshooting`, `migration`, `inventory`, `reference` |
| `--lang` | enum | não | `SETUPVIBE_LANG`, depois `LANG` | `pt-BR`, `en` |

#### Saída

Texto: o Markdown. `data` traz `topic` (`all` sem argumento) e
`markdown`.

#### Efeitos persistentes

Nenhum.

#### Permissões

Rode como usuário comum.

#### Recusas e exit codes

Topic inválido: `USAGE` (2). Idioma fora da lista:
`USAGE` (2).

#### Limites

Todos os topics valem em `--skill`, em `docs` e na tool MCP `skill`. `troubleshooting` traz o guia de
diagnóstico e `migration` o guia de migração do SetupVibe 1. `inventory` gera a
lista a partir do inventory embutido. `reference` traz apenas a referência do
registry, com commands, arguments, options e exit codes. O texto embutido
corresponde à versão do binário.

#### Exemplos

```bash
{{bin}} docs   # toda a documentação embutida
```

```bash
{{bin}} docs cli   # só o manual do CLI
```

```bash
{{bin}} docs mcp --json   # uma seção no envelope, para um agente
```

```bash
{{bin}} docs troubleshooting --lang en   # guia de diagnóstico em inglês
```

```bash
{{bin}} docs inventory > inventory.md   # grava a lista de itens e versões
```

### `{{bin}} doctor`

Confere o runtime, o estado do SetupVibe, os pré-requisitos pendentes, os
itens e os restos do SetupVibe 1. Com `--fix`, aplica as correções seguras.

#### Sintaxe

```bash
{{bin}} doctor [--fix] [--repair-windows] [--dry-run]
```

#### Argumentos e options

| Nome | Tipo | Obrigatório | Padrão | Valores |
| --- | --- | --- | --- | --- |
| `--fix` | flag | não | ausente | aplica as correções seguras |
| `--repair-windows` | flag | não | ausente | Windows: DISM `/RestoreHealth` e `sfc /scannow` |
| `--dry-run` | flag | não | ausente | presente ou ausente |

#### Saída

Texto: seções `Runtime`, `SetupVibe` e, com `--fix`, `Applied`. Cada
linha usa ✓, ! ou ✗. `data` traz `ok`, `runtime`, `findings` e, com `--fix`,
`applied`. Cada verificação tem `name`, `status` e `detail`; cada achado tem
`id`, `level`, `text` e `fix` quando houver.

#### Efeitos persistentes

Sem `--fix`, nenhum. Com `--fix`, cria
`~/.local/bin`, ajusta `~/.setupvibe/` para 0700 e escreve o bloco do shell.
Antes de escrever o bloco, converte os arquivos do SetupVibe 1, como `auto` e
`shell apply`. Com `--repair-windows`, executa DISM e `sfc`.

#### Permissões

Rode como usuário comum.
Com `--fix`, pode usar sudo no bloco do shell. `--repair-windows` exige
PowerShell elevado.

#### Recusas e exit codes

Verificação com `fail`: `CONFIG` (3). Reparo no
Windows chamado em outro sistema: `UNSUPPORTED_SYSTEM` (11). Etapa do reparo
com falha: `PARTIAL` (10).

#### Limites

O doctor não cria arquivos nem mostra segredos sem `--fix`. TTY
ausente e arquivos ainda não criados geram `warn`, não `fail`. Ele aponta
containers que publicam porta em todas as interfaces, item resolvido por outro
gerenciador e reinício pendente. Não corrige item com falha; isso é
`install --force`.

#### Exemplos

```bash
{{bin}} doctor   # diagnóstico completo em texto
```

```bash
{{bin}} doctor --fix   # aplica as correções seguras e mostra as que exigem escolha
```

```bash
{{bin}} doctor --json   # verificações e achados em JSON
```

```bash
{{bin}} doctor --repair-windows   # Windows elevado: repara o component store e os arquivos
```

```bash
{{bin}} doctor --json | jq '.data.findings[] | select(.level=="fail")'   # só os achados com falha
```

### `{{bin}} completion`

Imprime um script de completion gerado pelo registry para bash, zsh, fish ou
PowerShell.

#### Sintaxe

```bash
{{bin}} completion <shell> [--json]
```

#### Argumentos e options

| Nome | Tipo | Obrigatório | Padrão | Valores |
| --- | --- | --- | --- | --- |
| `shell` | enum | sim | - | `bash`, `zsh`, `fish`, `powershell` |

#### Saída

Texto: o script. `data` traz `shell` e `script`.

#### Efeitos persistentes

Nenhum. O script só entra no shell quando você o
carrega ou acrescenta a linha ao arquivo de inicialização.

#### Permissões

Rode como usuário comum.

#### Recusas e exit codes

Shell fora da lista: `USAGE` (2), com os valores
aceitos.

#### Limites

O script cobre commands, subcommands, options locais e globais e
valores de enum do registry. Uma pessoa que muda de versão precisa gerar o
script de novo. O Zsh usa `compdef` e `compadd`, sem `bashcompinit`.

#### Exemplos

```bash
eval "$({{bin}} completion bash)"   # completion na sessão Bash atual
```

```bash
eval "$({{bin}} completion zsh)"   # completion na sessão Zsh atual
```

```bash
{{bin}} completion fish | source   # completion na sessão Fish atual
```

```powershell
{{bin}} completion powershell | Out-String | Invoke-Expression   # completion no PowerShell
```

```bash
{{bin}} completion zsh > ~/.zsh/completions/_setupvibe   # arquivo para carregar depois
```

### `{{bin}} qemu`

Administre as VMs Debian no host Omarchy x64.

#### Sintaxe

```bash
{{bin}} qemu <doctor|init|iso|vm>
```

#### Argumentos e options

Escolha `doctor` para inspecionar o host, `init` para prepará-lo, `iso` para a mídia ou `vm` para uma instância.

#### Saída

A ajuda lista as quatro famílias de operações.

#### Efeitos persistentes

O subcomando escolhido determina quais arquivos ou pacotes serão alterados.

#### Permissões

Execute na sessão do usuário do Omarchy, com acesso ao diretório de dados do SetupVibe.

#### Recusas e exit codes

O código 11 indica host incompatível. Consulte a tabela de códigos para as demais falhas comuns.

#### Limites

Use `qemu doctor` antes de reservar recursos para a VM.

#### Exemplos

```bash
{{bin}} qemu --help
```

```bash
{{bin}} qemu doctor
```

```bash
{{bin}} qemu iso list
```

```bash
{{bin}} qemu vm list
```

```bash
{{bin}} qemu vm create --help
```

### `{{bin}} qemu doctor`

Confira se o usuário consegue acessar o KVM e quais programas ainda faltam.

#### Sintaxe

```bash
{{bin}} qemu doctor
```

#### Argumentos e options

Sem argumentos locais.

#### Saída

`data` informa `kvm`, `cpus`, `memoryMiB`, `diskGiB` e `missing`.

#### Efeitos persistentes

Consulta a capacidade disponível no host.

#### Permissões

Execute na sessão do usuário do Omarchy, com acesso ao diretório de dados do SetupVibe.

#### Recusas e exit codes

O código 11 indica host incompatível. Consulte a tabela de códigos para as demais falhas comuns.

#### Limites

Leia `kvm` e `missing` mesmo se o comando terminar com código zero.

#### Exemplos

```bash
{{bin}} qemu doctor
```

```bash
{{bin}} qemu doctor --help
```

```bash
{{bin}} qemu doctor --json | jq '.data.missing'
```

```bash
{{bin}} qemu doctor --json | jq '.data.kvm'
```

```bash
{{bin}} qemu doctor --json | jq '.data | {cpus,memoryMiB,diskGiB}'
```

### `{{bin}} qemu init`

Prepare as dependências de virtualização no Omarchy.

#### Sintaxe

```bash
{{bin}} qemu init
```

#### Argumentos e options

Sem argumentos locais. `qemu doctor` permite conferir o que falta antes da instalação.

#### Saída

Devolve a capacidade do host e os programas que continuam ausentes.

#### Efeitos persistentes

Quando faltam executáveis, instala pacotes via `sudo -n pacman -S --needed` e verifica novamente o KVM.

#### Permissões

Execute como usuário do Omarchy. A instalação de pacotes ausentes exige sudo não interativo.

#### Recusas e exit codes

O código 11 indica host incompatível. Consulte a tabela de códigos para as demais falhas comuns.

#### Limites

Código 10 se ainda faltarem programas ou acesso a `/dev/kvm`. Confira o firmware e as permissões do dispositivo.

#### Exemplos

```bash
{{bin}} qemu init --help
```

```bash
{{bin}} qemu doctor
{{bin}} qemu init
```

```bash
{{bin}} qemu init --json
```

```bash
{{bin}} qemu init --json | jq '.data.missing'
```

```bash
{{bin}} qemu init
{{bin}} qemu doctor
```

### `{{bin}} qemu iso`

Consulte e obtenha a mídia de instalação Debian.

#### Sintaxe

```bash
{{bin}} qemu iso <list|fetch>
```

#### Argumentos e options

`list` lê o cache. `fetch debian` obtém a imagem netinst amd64.

#### Saída

A ajuda mostra os subcomandos de mídia.

#### Efeitos persistentes

A gravação da ISO ocorre em `fetch`.

#### Permissões

Execute na sessão do usuário do Omarchy, com acesso ao diretório de dados do SetupVibe.

#### Recusas e exit codes

O código 11 indica host incompatível. Consulte a tabela de códigos para as demais falhas comuns.

#### Limites

A imagem é usada depois por `qemu vm create`.

#### Exemplos

```bash
{{bin}} qemu iso --help
```

```bash
{{bin}} qemu iso list
```

```bash
{{bin}} qemu iso list --json
```

```bash
{{bin}} qemu iso fetch --help
```

```bash
{{bin}} qemu iso fetch debian
```

### `{{bin}} qemu iso list`

Liste as imagens disponíveis no cache local.

#### Sintaxe

```bash
{{bin}} qemu iso list
```

#### Argumentos e options

Sem argumentos locais.

#### Saída

`data.items` contém `name` e `bytes` para cada mídia com ISO e arquivo de checksum.

#### Efeitos persistentes

Somente leitura local.

#### Permissões

Execute na sessão do usuário do Omarchy, com acesso ao diretório de dados do SetupVibe.

#### Recusas e exit codes

O código 11 indica host incompatível. Consulte a tabela de códigos para as demais falhas comuns.

#### Limites

Uma lista vazia indica que você pode obter a mídia com `qemu iso fetch debian`.

#### Exemplos

```bash
{{bin}} qemu iso list
```

```bash
{{bin}} qemu iso list --help
```

```bash
{{bin}} qemu iso list --json | jq '.data.items | length'
```

```bash
{{bin}} qemu iso list --json | jq -r '.data.items[].name'
```

```bash
{{bin}} qemu iso list --json | jq '.data.items[] | {name,bytes}'
```

### `{{bin}} qemu iso fetch`

Baixe a netinst amd64 publicada pelo Debian e verifique sua autenticidade.

#### Sintaxe

```bash
{{bin}} qemu iso fetch debian
```

#### Argumentos e options

`debian` é o único identificador de distribuição aceito.

#### Saída

`name`, `path`, `sha256` e `cached` identificam a mídia verificada e informam se o cache foi reutilizado.

#### Efeitos persistentes

Verifica a assinatura do manifesto Debian e o SHA-256 da ISO antes de guardar os arquivos no cache do usuário.

#### Permissões

Execute na sessão do usuário do Omarchy, com acesso ao diretório de dados do SetupVibe.

#### Recusas e exit codes

O código 11 indica host incompatível. Consulte a tabela de códigos para as demais falhas comuns.

#### Limites

Código 14 para espaço insuficiente. Uma assinatura ou um checksum inválido impede a publicação da nova imagem no cache.

#### Exemplos

```bash
{{bin}} qemu iso fetch --help
```

```bash
{{bin}} qemu iso fetch debian
```

```bash
{{bin}} qemu iso fetch debian --json | jq -r '.data.sha256'
```

```bash
{{bin}} qemu iso fetch debian --json | jq '.data.cached'
```

```bash
{{bin}} qemu iso fetch debian
{{bin}} qemu iso list
```

### `{{bin}} qemu vm`

Administre as definições, os discos e os processos QEMU do usuário.

#### Sintaxe

```bash
{{bin}} qemu vm <ação>
```

#### Argumentos e options

Escolha `list`, `status`, `create`, `start`, `stop`, `eject`, `console`, `provision` ou `remove`.

#### Saída

A ajuda lista as operações de instância.

#### Efeitos persistentes

Os arquivos de cada VM ficam em `virtualization/qemu/vms/NOME/` sob o diretório de dados do SetupVibe.

#### Permissões

Execute na sessão do usuário do Omarchy, com acesso ao diretório de dados do SetupVibe.

#### Recusas e exit codes

O código 11 indica host incompatível. Consulte a tabela de códigos para as demais falhas comuns.

#### Limites

Use o nome da definição retornado pela listagem.

#### Exemplos

```bash
{{bin}} qemu vm --help
```

```bash
{{bin}} qemu vm list
```

```bash
{{bin}} qemu vm status dev
```

```bash
{{bin}} qemu vm create --help
```

```bash
{{bin}} qemu vm remove --help
```

### `{{bin}} qemu vm list`

Liste as definições em uso e o estado dos processos.

#### Sintaxe

```bash
{{bin}} qemu vm list
```

#### Argumentos e options

Sem argumentos locais.

#### Saída

`data.items` informa nome, recursos, mídia, disco, fase e estado das VMs cadastradas.

#### Efeitos persistentes

Consulta as definições e os processos locais.

#### Permissões

Execute na sessão do usuário do Omarchy, com acesso ao diretório de dados do SetupVibe.

#### Recusas e exit codes

O código 11 indica host incompatível. Consulte a tabela de códigos para as demais falhas comuns.

#### Limites

Definições retiradas com preservação do disco deixam de aparecer nesta lista.

#### Exemplos

```bash
{{bin}} qemu vm list
```

```bash
{{bin}} qemu vm list --help
```

```bash
{{bin}} qemu vm list --json | jq '.data.items | length'
```

```bash
{{bin}} qemu vm list --json | jq -r '.data.items[].name'
```

```bash
{{bin}} qemu vm list --json | jq '.data.items[] | select(.state == "running")'
```

### `{{bin}} qemu vm status`

Confira se o processo corresponde ao UUID da VM e ao arquivo de PID esperado.

#### Sintaxe

```bash
{{bin}} qemu vm status NOME
```

#### Argumentos e options

Informe o nome cadastrado da VM.

#### Saída

`state`, `phase`, `pid`, `disk`, `iso`, `attached` e `port` mostram o que está em execução e como a VM inicia.

#### Efeitos persistentes

Consulta a definição e o processo.

#### Permissões

Execute na sessão do usuário do Omarchy, com acesso ao diretório de dados do SetupVibe.

#### Recusas e exit codes

O código 11 indica host incompatível. Consulte a tabela de códigos para as demais falhas comuns.

#### Limites

Código 6 se a VM estiver ausente. A fase `disk-boot` indica a configuração de boot, sem atestar uma instalação concluída no convidado.

#### Exemplos

```bash
{{bin}} qemu vm status dev
```

```bash
{{bin}} qemu vm status --help
```

```bash
{{bin}} qemu vm status dev --json | jq '.data.state'
```

```bash
{{bin}} qemu vm status dev --json | jq '.data | {phase,attached,iso}'
```

```bash
{{bin}} qemu vm status dev --json | jq '.data | {pid,port,disk}'
```

### `{{bin}} qemu vm create`

Crie a definição e o disco qcow2 da VM.

#### Sintaxe

```bash
{{bin}} qemu vm create NOME [--iso ID] [--cpus N] [--memory TAMANHO] [--disk TAMANHO] [--ssh-port PORTA]
```

#### Argumentos e options

Nome de até 40 caracteres, iniciado por letra ASCII ou número, com hífen e sublinhado permitidos. `--iso` aceita o ID em cache ou `debian`. Os padrões são 2 vCPUs, 4G de RAM e 30G de disco. `--ssh-port` aceita 1024 a 65535. Sem a opção, a busca começa em 2222.

#### Saída

Retorna a definição, o caminho do disco e a porta SSH reservada na configuração.

#### Efeitos persistentes

Cria `vm.json` e `disk.qcow2`. Uma definição com recursos iguais pode reutilizar o disco preservado.

#### Permissões

Execute na sessão do usuário do Omarchy, com acesso ao diretório de dados do SetupVibe.

#### Recusas e exit codes

O código 11 indica host incompatível. Consulte a tabela de códigos para as demais falhas comuns.

#### Limites

Código 14 quando falta disco. Recursos incompatíveis com a definição existente e portas já reservadas impedem a criação.

#### Exemplos

```bash
{{bin}} qemu vm create --help
```

```bash
{{bin}} qemu vm create dev
```

```bash
{{bin}} qemu vm create build --cpus 4 --memory 8G --disk 60G
```

```bash
{{bin}} qemu vm create teste --iso debian --memory 2048M
```

```bash
{{bin}} qemu vm create ci --ssh-port 2230 --json
```

### `{{bin}} qemu vm start`

Inicie a VM com KVM e encaminhamento SSH no loopback.

#### Sintaxe

```bash
{{bin}} qemu vm start NOME
```

#### Argumentos e options

Informe o nome da definição.

#### Saída

Mostra o estado e o PID do processo identificado pela definição.

#### Efeitos persistentes

Inicia QEMU em segundo plano, com sockets privados de QMP e VNC. Uma VM já ativa conserva o processo.

#### Permissões

Execute na sessão do usuário do Omarchy, com acesso ao diretório de dados do SetupVibe.

#### Recusas e exit codes

O código 11 indica host incompatível. Consulte a tabela de códigos para as demais falhas comuns.

#### Limites

Código 7 quando o usuário não pode usar `/dev/kvm`. Memória, disco ou ISO incompatíveis impedem a partida.

#### Exemplos

```bash
{{bin}} qemu vm start --help
```

```bash
{{bin}} qemu vm start dev
```

```bash
{{bin}} qemu vm start dev --json | jq '.data.pid'
```

```bash
{{bin}} qemu vm start ci --json | jq '.data.port'
```

```bash
{{bin}} qemu vm start dev
{{bin}} qemu vm console dev
```

### `{{bin}} qemu vm stop`

Solicite o desligamento ACPI do convidado pelo monitor QMP.

#### Sintaxe

```bash
{{bin}} qemu vm stop NOME
```

#### Argumentos e options

Informe o nome da VM que deve parar.

#### Saída

Devolve o estado observado após a solicitação.

#### Efeitos persistentes

Aguarda a saída do processo da VM selecionada. O disco permanece disponível.

#### Permissões

Execute na sessão do usuário do Omarchy, com acesso ao diretório de dados do SetupVibe.

#### Recusas e exit codes

O código 11 indica host incompatível. Consulte a tabela de códigos para as demais falhas comuns.

#### Limites

Código 10 se o convidado continuar em execução após a espera. Confira o console e o status antes de repetir.

#### Exemplos

```bash
{{bin}} qemu vm stop --help
```

```bash
{{bin}} qemu vm stop dev
```

```bash
{{bin}} qemu vm stop ci --json
```

```bash
{{bin}} qemu vm stop dev
{{bin}} qemu vm status dev
```

```bash
{{bin}} qemu vm stop dev && {{bin}} qemu vm eject dev
```

### `{{bin}} qemu vm eject`

Retire a ISO da configuração do próximo boot.

#### Sintaxe

```bash
{{bin}} qemu vm eject NOME
```

#### Argumentos e options

Informe o nome de uma VM parada.

#### Saída

O campo `attached` passa a `false`. Confira `phase` e `disk`.

#### Efeitos persistentes

Grava a definição com boot pelo disco. A ISO continua no cache.

#### Permissões

Execute na sessão do usuário do Omarchy, com acesso ao diretório de dados do SetupVibe.

#### Recusas e exit codes

O código 11 indica host incompatível. Consulte a tabela de códigos para as demais falhas comuns.

#### Limites

Código 3 para uma VM em execução. Conclua a instalação do Debian antes de retirar a mídia.

#### Exemplos

```bash
{{bin}} qemu vm eject --help
```

```bash
{{bin}} qemu vm eject dev
```

```bash
{{bin}} qemu vm eject dev --json | jq '.data.attached'
```

```bash
{{bin}} qemu vm stop ci && {{bin}} qemu vm eject ci
```

```bash
{{bin}} qemu vm eject dev && {{bin}} qemu vm start dev
```

### `{{bin}} qemu vm console`

Abra o console gráfico da VM em execução.

#### Sintaxe

```bash
{{bin}} qemu vm console NOME
```

#### Argumentos e options

Informe o nome da VM. Use uma sessão gráfica com TTY e `vncviewer` disponível.

#### Saída

Abre o cliente VNC no socket privado e retorna o status da VM quando ele fecha.

#### Efeitos persistentes

A sessão permite operar o instalador e o sistema convidado.

#### Permissões

Execute na sessão do usuário do Omarchy, com acesso ao diretório de dados do SetupVibe.

#### Recusas e exit codes

O código 11 indica host incompatível. Consulte a tabela de códigos para as demais falhas comuns.

#### Limites

Código 8 em contexto não interativo. Use a CLI em modo texto ou a TUI para abrir o console.

#### Exemplos

```bash
{{bin}} qemu vm console --help
```

```bash
{{bin}} qemu vm console dev
```

```bash
{{bin}} qemu vm status ci
{{bin}} qemu vm console ci
```

```bash
{{bin}} qemu vm start dev && {{bin}} qemu vm console dev
```

```bash
{{bin}} qemu vm console build
{{bin}} qemu vm status build
```

### `{{bin}} qemu vm provision`

Prepare a Remote dentro do Debian pelo transporte SSH da VM.

#### Sintaxe

```bash
{{bin}} qemu vm provision NOME --user LOGIN [--host-key PUBLIC_KEY] [--identity FILE]
```

#### Argumentos e options

`--user` identifica o usuário no convidado. Na primeira conexão, forneça a chave pública de host conferida no console, como texto ou arquivo. `--identity` seleciona o arquivo local de identidade SSH.

#### Saída

Retorna a definição com o recibo `remote` após o provisionamento.

#### Efeitos persistentes

Fixa a chave do host por VM, instala o binário Linux quando necessário e executa `remote init` no convidado.

#### Permissões

Execute na sessão do usuário do Omarchy, com acesso ao diretório de dados do SetupVibe.

#### Recusas e exit codes

O código 11 indica host incompatível. Consulte a tabela de códigos para as demais falhas comuns.

#### Limites

Requer Debian compatível em execução, ISO ejetada, SSH autenticado e `sudo -n` no convidado. Chave divergente impede a conexão (código 4).

#### Exemplos

```bash
{{bin}} qemu vm provision --help
```

```bash
{{bin}} qemu vm provision dev --user dev --host-key ./dev-host.pub
```

```bash
{{bin}} qemu vm provision dev --user dev --identity ~/.ssh/dev
```

```bash
{{bin}} qemu vm provision ci --user deploy --host-key ./ci-host.pub --identity ~/.ssh/ci
```

```bash
{{bin}} qemu vm provision dev --user dev --json | jq '.data.remote'
```

### `{{bin}} qemu vm remove`

Retire a definição da lista de VMs e escolha se deseja apagar o disco.

#### Sintaxe

```bash
{{bin}} qemu vm remove NOME --confirm NAME [--delete-disk]
```

#### Argumentos e options

Repita o nome exato em `--confirm`. Acrescente `--delete-disk` somente se quiser excluir permanentemente os dados do convidado.

#### Saída

`removed`, `diskPreserved` e `disk` informam o resultado e o caminho do disco.

#### Efeitos persistentes

Por padrão, retira a definição de uso e conserva o disco para reutilização. Com exclusão explícita, apaga os arquivos gerenciados da VM.

#### Permissões

Execute na sessão do usuário do Omarchy, com acesso ao diretório de dados do SetupVibe.

#### Recusas e exit codes

O código 11 indica host incompatível. Consulte a tabela de códigos para as demais falhas comuns.

#### Limites

Código 2 para confirmação incorreta. Pare a VM primeiro. Arquivos externos na pasta impedem a exclusão do disco.

#### Exemplos

```bash
{{bin}} qemu vm remove --help
```

```bash
{{bin}} qemu vm remove dev --confirm dev
```

```bash
{{bin}} qemu vm stop ci && {{bin}} qemu vm remove ci --confirm ci
```

```bash
{{bin}} qemu vm remove build --confirm build --json | jq '.data.diskPreserved'
```

```bash
{{bin}} qemu vm remove descartavel --confirm descartavel --delete-disk
```

### `{{bin}} pack`

Consulte o pack Promovaweb e gerencie seus componentes no Omarchy.

#### Sintaxe

```bash
{{bin}} pack <list|show|install|update|remove>
```

#### Argumentos e options

Escolha uma consulta ou uma ação. `show`, `install`, `update` e `remove` recebem o ID `promovaweb`.

#### Saída

A ajuda apresenta os cinco subcomandos.

#### Efeitos persistentes

As mudanças dependem da ação selecionada.

#### Permissões

Acesso de leitura ao ambiente do usuário do Omarchy.

#### Recusas e exit codes

Use um dos cinco subcomandos. Um subcomando desconhecido retorna 2.

#### Limites

O catálogo acompanha o executável.

#### Exemplos

```bash
{{bin}} pack --help
```

```bash
{{bin}} pack list
```

```bash
{{bin}} pack show promovaweb
```

```bash
{{bin}} pack install promovaweb --component tema --dry-run
```

```bash
{{bin}} pack remove promovaweb --component portal --dry-run
```

### `{{bin}} pack list`

Descubra os packs distribuídos nesta versão.

#### Sintaxe

```bash
{{bin}} pack list
```

#### Argumentos e options

Sem argumentos locais.

#### Saída

`data` é uma lista de manifestos com ID, versão e componentes.

#### Efeitos persistentes

Lê o manifesto embutido.

#### Permissões

Acesso de leitura ao ambiente do usuário do Omarchy.

#### Recusas e exit codes

Este comando dispensa o ID do pack. Um argumento posicional retorna 2.

#### Limites

A presença de um componente no catálogo não indica que esteja instalado.

#### Exemplos

```bash
{{bin}} pack list
```

```bash
{{bin}} pack list --help
```

```bash
{{bin}} pack list --json | jq -r '.data[].id'
```

```bash
{{bin}} pack list --json | jq '.data[] | {id,versao}'
```

```bash
{{bin}} pack list --json | jq -r '.data[].componentes[].id'
```

### `{{bin}} pack show`

Veja os arquivos, destinos, dependências, autoria e licença de cada componente.

#### Sintaxe

```bash
{{bin}} pack show promovaweb
```

#### Argumentos e options

O argumento obrigatório é o ID `promovaweb`.

#### Saída

`data.componentes` inclui `tipo`, `dependencia`, `destino`, `arquivos` e instruções de uso.

#### Efeitos persistentes

Lê o manifesto, inclusive os hashes dos arquivos distribuídos.

#### Permissões

Acesso de leitura ao ambiente do usuário do Omarchy.

#### Recusas e exit codes

Sem o ID, o parser retorna 2. Um ID diferente de `promovaweb` retorna 6.

#### Limites

Consulte `uso` antes de ativar um tema ou plugin.

#### Exemplos

```bash
{{bin}} pack show promovaweb
```

```bash
{{bin}} pack show --help
```

```bash
{{bin}} pack show promovaweb --json | jq -r '.data.componentes[].destino'
```

```bash
{{bin}} pack show promovaweb --json | jq '.data.componentes[] | {id,dependencia}'
```

```bash
{{bin}} pack show promovaweb --json | jq '.data.componentes[] | select(.id == "wallpaper") | {autoria,licenca}'
```

### `{{bin}} pack install`

Instale os arquivos dos componentes escolhidos no seu diretório pessoal.

#### Sintaxe

```bash
{{bin}} pack install promovaweb [--component IDS] [--backup-existing] [--dry-run]
```

#### Argumentos e options

`--component` limita a seleção a IDs separados por vírgula. `--backup-existing` autoriza guardar e substituir um arquivo preexistente. `--dry-run` mostra o plano.

#### Saída

`passos` identifica o destino e a etapa de cada arquivo. Confira os conflitos indicados antes de aplicar as mudanças.

#### Efeitos persistentes

Grava os arquivos nos destinos do manifesto e mantém recibos para atualização e remoção.

#### Permissões

O usuário do Omarchy precisa de permissão de escrita no destino escolhido.

#### Recusas e exit codes

Código 11 para host incompatível. Um pack desconhecido retorna 6 quando o ID é obrigatório. Quando um conflito impede a alteração, o comando retorna 3.

#### Limites

Confira os diretórios XDG do usuário e as dependências dos componentes antes de aplicar.

#### Exemplos

```bash
{{bin}} pack install promovaweb --dry-run
```

```bash
{{bin}} pack install promovaweb --component atalhos,portal --dry-run
```

```bash
{{bin}} pack install promovaweb --component tmux
```

```bash
{{bin}} pack install promovaweb --component tema,wallpaper --dry-run --json
```

```bash
{{bin}} pack install promovaweb --component portal --backup-existing --dry-run
```

### `{{bin}} pack update`

Atualize os arquivos gerenciados para a revisão distribuída com o binário.

#### Sintaxe

```bash
{{bin}} pack update promovaweb [--component IDS] [--dry-run]
```

#### Argumentos e options

Selecione os IDs com `--component`. Use `--dry-run` para examinar os hashes e destinos antes da atualização.

#### Saída

Os passos indicam quais arquivos podem ser atualizados e quais já estão instalados.

#### Efeitos persistentes

Atualiza os arquivos da seleção que conservam a versão registrada e os respectivos recibos.

#### Permissões

O usuário do Omarchy precisa de permissão de escrita no destino escolhido.

#### Recusas e exit codes

Código 11 para host incompatível. Um pack desconhecido retorna 6 quando o ID é obrigatório. Quando um conflito impede a alteração, o comando retorna 3.

#### Limites

Divergências locais exigem revisão antes de atualizar a seleção.

#### Exemplos

```bash
{{bin}} pack update promovaweb --dry-run
```

```bash
{{bin}} pack update promovaweb --component portal
```

```bash
{{bin}} pack update promovaweb --component tmux --dry-run --json
```

```bash
{{bin}} pack update promovaweb --component tema,wallpaper --dry-run
```

```bash
{{bin}} pack update promovaweb --component plugin --dry-run
```

### `{{bin}} pack remove`

Remova os componentes selecionados e restaure os arquivos que tinham backup.

#### Sintaxe

```bash
{{bin}} pack remove promovaweb [--component IDS] [--dry-run]
```

#### Argumentos e options

Selecione IDs com `--component`. Sem a opção, o plano considera o pack inteiro. `--dry-run` permite revisar os destinos.

#### Saída

`passos` diferencia restauração, exclusão, arquivos fora da seleção instalada e impedimentos.

#### Efeitos persistentes

Restaura o backup quando há recibo correspondente ou remove a cópia gerenciada.

#### Permissões

O usuário do Omarchy precisa de permissão de escrita no destino escolhido.

#### Recusas e exit codes

Código 11 para host incompatível. Um pack desconhecido retorna 6 quando o ID é obrigatório. Quando um conflito impede a alteração, o comando retorna 3.

#### Limites

Troque o tema ou fundo ativo e desative o plugin antes de remover componentes em uso. Arquivos divergentes são preservados.

#### Exemplos

```bash
{{bin}} pack remove promovaweb --dry-run
```

```bash
{{bin}} pack remove promovaweb --component atalhos --dry-run --json
```

```bash
{{bin}} pack remove promovaweb --component portal
```

```bash
{{bin}} pack remove promovaweb --component tema,wallpaper --dry-run
```

```bash
{{bin}} pack remove promovaweb --component plugin --dry-run
```

### `{{bin}} skill list`

Descubra quais skills estão disponíveis e quais já pertencem ao agente.

#### Sintaxe

```bash
{{bin}} skill list [ID] [--agent AGENT] [--scope SCOPE]
```

#### Argumentos e options

`ID` é opcional. Aceita um ID ou os grupos `promovaweb` e `recomendadas`. `--agent` aceita `codex` (padrão), `claude-code` e `opencode`. `--scope` aceita `project` (padrão) e `user`.

#### Saída

`results` inclui `id`, `source`, `revision`, `target`, `status` e `owners`.

#### Efeitos persistentes

Consulta links e recibos locais.

#### Permissões

Acesso de leitura ao ambiente do usuário do Omarchy.

#### Recusas e exit codes

Um ID de skill desconhecido retorna 6. Uma operação em grupo com itens em falha retorna 10.

#### Limites

Uma cópia externa ou modificada aparece com seu próprio estado.

#### Exemplos

```bash
{{bin}} skill list
```

```bash
{{bin}} skill list promovaweb
```

```bash
{{bin}} skill list recomendadas --agent claude-code
```

```bash
{{bin}} skill list herdrfy --scope user
```

```bash
{{bin}} skill list --agent opencode --scope project --json
```

### `{{bin}} skill install`

Instale uma skill ou um grupo para o agente selecionado.

#### Sintaxe

```bash
{{bin}} skill install ID [--agent AGENT] [--scope SCOPE] [--dry-run]
```

#### Argumentos e options

Informe o ID ou o grupo. `--dry-run` mostra a revisão, o destino e a operação prevista. `--agent` aceita `codex` (padrão), `claude-code` e `opencode`. `--scope` aceita `project` (padrão) e `user`.

#### Saída

`results` inclui a alteração prevista ou aplicada e erros por item.

#### Efeitos persistentes

Obtém a revisão pelo Vercel Skills, verifica o hash de `SKILL.md` e registra a cópia e o vínculo do agente.

#### Permissões

O usuário do Omarchy precisa de permissão de escrita no destino escolhido.

#### Recusas e exit codes

Um ID de skill desconhecido retorna 6. Uma operação em grupo com itens em falha retorna 10.

#### Limites

Prepare Node, npx e mise para obter revisões. Uma cópia externa ou alterada impede a substituição.

#### Exemplos

```bash
{{bin}} skill install brandfy-setup --dry-run
```

```bash
{{bin}} skill install herdrfy --agent codex --scope project
```

```bash
{{bin}} skill install recomendadas --agent claude-code --scope user --dry-run
```

```bash
{{bin}} skill install promovaweb --agent opencode --dry-run --json
```

```bash
{{bin}} skill install termfy-init --scope user --dry-run
```

### `{{bin}} skill update`

Atualize as skills gerenciadas para a revisão do catálogo.

#### Sintaxe

```bash
{{bin}} skill update [ID] [--agent AGENT] [--scope SCOPE] [--dry-run]
```

#### Argumentos e options

Omita o ID para verificar a seleção gerenciada. Um ID ou grupo restringe o pedido. Use `--dry-run` para revisar. `--agent` aceita `codex` (padrão), `claude-code` e `opencode`. `--scope` aceita `project` (padrão) e `user`.

#### Saída

`results` informa o destino, o estado e o efeito por item.

#### Efeitos persistentes

Publica uma nova geração quando a instalada está desatualizada.

#### Permissões

O usuário do Omarchy precisa de permissão de escrita no destino escolhido.

#### Recusas e exit codes

Um ID de skill desconhecido retorna 6. Uma operação em grupo com itens em falha retorna 10.

#### Limites

Confira os itens com erro antes de repetir. A atualização preserva cópias alteradas.

#### Exemplos

```bash
{{bin}} skill update --dry-run
```

```bash
{{bin}} skill update herdrfy --scope user --dry-run
```

```bash
{{bin}} skill update brandfy-setup --agent codex
```

```bash
{{bin}} skill update promovaweb --agent opencode --dry-run
```

```bash
{{bin}} skill update --agent claude-code --scope user --dry-run --json
```

### `{{bin}} skill remove`

Retire o acesso do agente à skill ou ao grupo.

#### Sintaxe

```bash
{{bin}} skill remove ID [--agent AGENT] [--scope SCOPE] [--dry-run]
```

#### Argumentos e options

Informe o ID ou grupo. Selecione o mesmo agente e escopo usados na instalação. Confira o plano com `--dry-run`. `--agent` aceita `codex` (padrão), `claude-code` e `opencode`. `--scope` aceita `project` (padrão) e `user`.

#### Saída

`results` mostra quais vínculos e cópias gerenciadas serão afetados.

#### Efeitos persistentes

Remove o agente do recibo. O último proprietário libera o link e a geração gerenciada.

#### Permissões

O usuário do Omarchy precisa de permissão de escrita no destino escolhido.

#### Recusas e exit codes

Um ID de skill desconhecido retorna 6. Uma operação em grupo com itens em falha retorna 10.

#### Limites

Cópias externas e alterações locais são preservadas.

#### Exemplos

```bash
{{bin}} skill remove herdrfy --dry-run
```

```bash
{{bin}} skill remove brandfy-setup --agent codex --scope project
```

```bash
{{bin}} skill remove recomendadas --agent claude-code --scope user --dry-run
```

```bash
{{bin}} skill remove promovaweb --agent opencode --dry-run --json
```

```bash
{{bin}} skill remove termfy-init --scope user --dry-run
```
