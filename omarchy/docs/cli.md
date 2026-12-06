# CLI

O binário `{{bin}}` tem uma TUI, um CLI e um servidor MCP no mesmo executável. Este
manual cobre o CLI: as convenções, as options globais, o formato de saída e
cada comando com argumentos, options, efeitos, permissões, recusas e exemplos.
A referência gerada do registry, que acompanha `--skill cli`, repete a mesma
árvore de forma resumida.

## Convenções

Execute `setupvibe <edition> <command>` para escolher a edição naquela
execução. Sem o prefixo, o CLI usa a edição salva e a informa em stderr.
Sem edição explícita ou salva, os comandos da edição saem com código 15
(`EDITION_REQUIRED`). Sem edição salva, o Windows usa a edição `windows` e o macOS usa a `macos`. Rode `setupvibe edition set <edition>` para gravar a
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
  são em inglês. As mensagens podem aparecer em português ou inglês.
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

O comando `docs` aceita os mesmos topics de `--skill` e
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
`self`, `ssh`, `user` e `security`) imprimem o help e saem com 2
quando chamados sem subcommand. As seções deles mostram a finalidade do grupo
e exemplos que combinam os subcommands.

Nas tabelas de parâmetros, a coluna Edições lista as edições que aceitam o parâmetro: R indica Remote, M indica macOS, W indica Windows, WS indica WSL, O indica Omarchy, L indica Linux e S indica Server. A coluna de padrão¹ mostra o valor ou a fonte consultada.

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
ausência de uma escolha aparece como `null` em JSON. Um `edition.json` com um
valor fora das sete edições, como o `desktop` de uma versão anterior do
SetupVibe 2, conta como nenhuma edição salva.

#### Efeitos persistentes

Lê `~/.setupvibe/edition.json`.

#### Permissões

Exige acesso de leitura ao estado do usuário.

#### Recusas e exit codes

Sai com 0 quando o estado pode ser lido, mesmo sem edição salva.

`~/.setupvibe/edition.json` ilegível ou com JSON inválido: `CONFIG` (3).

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

Mostra a edição anterior e a lista de itens que a TUI e os comandos sem edição
passarão a usar. Depois grava a nova preferência.

#### Sintaxe

```bash
setupvibe edition set <edition>
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `edition` | – | `remote`, `macos`, `windows`, `wsl`, `omarchy`, `linux`, `server` | – | sim | R, M, W, WS, O, L, S | Edição usada pela TUI e pelos comandos sem prefixo. |

#### Saída

A mudança prevista aparece em stderr. Em JSON, `data.previous` e
`data.edition` mostram a escolha anterior e a nova.

#### Efeitos persistentes

Grava `~/.setupvibe/edition.json` para o usuário atual.

#### Permissões

Grava o arquivo na conta atual. Apenas a edição Server aceita salvar a escolha como root.

#### Recusas e exit codes

Edição inválida: `USAGE` (2). Edição incompatível com o sistema:
`UNSUPPORTED_SYSTEM` (11). Como root, só a edição `server` pode ser salva;
as outras saem com `ROOT` (12).

#### Limites

Os itens já instalados e as configurações do sistema permanecem instalados.

#### Exemplos

```bash
setupvibe edition set linux
```

```bash
setupvibe edition set server
```

```bash
setupvibe edition set omarchy
```

```bash
setupvibe edition set linux --json
```

```bash
setupvibe edition set server --json
```

### `{{bin}} tui`

Abre a interface de terminal no Início, com um cartão por módulo: Inventory,
User, Doctor, Logs, Tailscale, Machine, About e QEMU.

#### Sintaxe

```bash
{{bin}} tui [--tab <tab>]
```

#### Argumentos e options

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--tab` `<tab>` | – | `overview`, `inventory`, `user`, `doctor`, `logs`, `tailscale`, `machine`, `about`, `qemu` | `tui.initialTab` / `overview` | não | R, M, W, WS, O, L, S | Abre a TUI no módulo escolhido. |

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

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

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

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--no-update-check` | – | flag | `false` | não | R, M, W, WS, O, L, S | Pula a consulta de atualização. |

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

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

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

##### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--dry-run` | – | flag | `false` | não | R, M, W, WS, O, L, S | Mostra o plano antes da execução. |
| `--verbose` | – | flag | `SETUPVIBE_VERBOSE` | não | O, L, S | Exibe a saída completa das etapas. |
| `--cache-dir` `<dir>` | – | texto | `SETUPVIBE_CACHE_DIR` / `network.cacheDir` | não | O, L, S | Reutiliza downloads do diretório indicado. |
| `--ca-file` `<file>` | – | texto | `SETUPVIBE_CA_FILE` / `network.caFile` | não | O, L, S | Carrega o arquivo PEM de certificados adicionais. |
| `--skip-network-check` | – | flag | `false` | não | O, L, S | Uso interno. Pula a verificação de rede e relógio. |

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
`UNSUPPORTED_SYSTEM` (11). Menos de 10 GB livres (5 GB na
Server): `DISK_SPACE` (14). Falha de rede, locale ou relógio:
`NETWORK_OR_API` (5). Etapa com falha: `PARTIAL` (10). Sudo com senha sem
terminal: `SUDO_PASSWORD` (13).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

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

##### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--user` `<name>` | – | texto | `SETUPVIBE_USER` | não | R, M, O, L, S (efeito em S) | Escolhe a conta de trabalho para a fase iniciada por root. |
| `--password-stdin` | – | flag | `false` | não | R, M, O, L, S (efeito em S) | Lê do pipe uma linha com a senha local da nova conta. |
| `--ssh-key` `<key-or-file>` | – | texto | `SETUPVIBE_SSH_KEY` | não | R, M, O, L, S (efeito em S) | Lê a chave pública OpenSSH como texto ou de um arquivo. |
| `--git-name` `<name>` | – | texto | `SETUPVIBE_GIT_NAME` | não | R, M, O, L, S | Define o nome na identidade Git. |
| `--git-email` `<email>` | – | texto | `SETUPVIBE_GIT_EMAIL` | não | R, M, O, L, S | Define o e-mail na identidade Git. |
| `--profile` `<name>` | – | texto | `SETUPVIBE_PROFILE` / lista completa | não | R, M, W, O, L, S | Seleciona um perfil da lista de itens. |
| `--only` `<ids>` | – | texto | `SETUPVIBE_ONLY` / `[]` | não | R, M, W, O, L, S | Adiciona os IDs indicados, separados por vírgulas. |
| `--exclude` `<ids>` | – | texto | `SETUPVIBE_EXCLUDE` / `[]` | não | R, M, W, O, L, S | Retira os IDs indicados, separados por vírgulas. |
| `--tailscale-authkey` `<key>` | – | texto | `TAILSCALE_AUTHKEY` | não | R, M, O, L, S | Usa a chave de ingresso da máquina na tailnet. Prefira fornecê-la pelo ambiente. |
| `--manager` | – | flag | `SETUPVIBE_SWARM_MANAGER` | não | R, M, O, L, S (efeito em S) | Inicia o Swarm como manager na edição Server. |
| `--join` `<token>` | – | texto | `SETUPVIBE_SWARM_TOKEN` | não | R, M, O, L, S (efeito em S) | Usa o token de ingresso no Swarm na edição Server. |
| `--advertise-addr` `<address>` | – | texto | `SETUPVIBE_SWARM_ADVERTISE_ADDR` | com `--join` no Server | R, M, O, L, S (efeito em S) | Define o endereço anunciado pelo Swarm ou o endereço do manager para ingresso. |
| `--timezone` `<zone>` | – | texto | `SETUPVIBE_TIMEZONE` | não | R, M, O, L, S | Define o fuso horário, como `America/Sao_Paulo`. |
| `--reboot` | – | flag | `SETUPVIBE_REBOOT` | não | R, M, O, L, S | Reinicia quando necessário e agenda a retomada. |
| `--keep-nopasswd` | – | flag | `SETUPVIBE_KEEP_NOPASSWD` | não | R, M, O, L, S (efeito em S) | Mantém a regra de sudo sem senha criada na fase de preparação da conta. |
| `--encrypted-network` | – | flag | `SETUPVIBE_SWARM_ENCRYPTED` | não | R, M, O, L, S (efeito em S) | Ativa a cifragem de tráfego da rede overlay do Swarm. |
| `--pm2-autostart` | – | flag | `SETUPVIBE_PM2_AUTOSTART` | não | R, M, O, L, S | Inicia o PM2 e as aplicações salvas durante o boot. |
| `--tailscale-ssh` | – | flag | `SETUPVIBE_TAILSCALE_SSH` | não | R, M, O, L, S | Ativa o Tailscale SSH após conectar à tailnet. |
| `--config` `<file>` | – | texto | – | não | R, M, W, O, L, S | Lê as respostas do arquivo JSON sem segredos. |
| `--plan` `<file>` | – | texto | – | não | R, M, W, O, L, S | Grava o plano em JSON no arquivo indicado e encerra antes da instalação. |
| `--dry-run` | – | flag | `false` | não | R, M, W, O, L, S | Mostra o plano antes da execução. |
| `--confirm-security` | – | flag | `false` | não | R, M, O, L, S (efeito em S) | Confirma as alterações de firewall e SSH do Server quando há sessão gráfica. |
| `--verbose` | – | flag | `SETUPVIBE_VERBOSE` | não | R, M, O, L, S | Exibe a saída completa das etapas. |
| `--cache-dir` `<dir>` | – | texto | `SETUPVIBE_CACHE_DIR` / `network.cacheDir` | não | R, M, O, L, S | Reutiliza downloads do diretório indicado. |
| `--ca-file` `<file>` | – | texto | `SETUPVIBE_CA_FILE` / `network.caFile` | não | R, M, O, L, S | Carrega o arquivo PEM de certificados adicionais. |
| `--skip-network-check` | – | flag | `false` | não | R, M, O, L, S | Pula a checagem de rede e relógio, para espelhos e caches offline; os downloads ainda precisam das fontes. |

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

Linux e Omarchy exigem um usuário comum.
Como usuário comum, exige sudo sem senha. Funciona sem TTY em máquinas sem sessão gráfica. No Windows, exige PowerShell elevado.

#### Recusas e exit codes

Root na Linux ou na Omarchy: `ROOT` (12). Sudo com senha:
`SUDO_PASSWORD` (13). Sistema sem suporte: `UNSUPPORTED_SYSTEM` (11). Disco
insuficiente: `DISK_SPACE` (14). Rede ou relógio fora do esperado:
`NETWORK_OR_API` (5). Itens com falha: `PARTIAL` (10). Reinício pendente:
`REBOOT_PENDING` (20). Outra execução em andamento: `LOCKED` (30). Arquivo
`--config` inválido: `USAGE` (2).

Entrada cancelada ou Ctrl+C: `INTERRUPTED` (130).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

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
{{bin}} auto --plan /tmp/plan.json    # grava o plano em JSON e encerra sem mudanças
```

### `{{bin}} list`

Mostra o inventory com o status de cada item nesta máquina.

#### Sintaxe

```bash
{{bin}} list [--category <id>] [--check] [--json]
```

#### Argumentos e options

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--category` `<id>` | – | texto | todas | não | R, M, W, O, L, S | Filtra a lista por categoria. |
| `--check` | – | flag | `false` | não | R, M, O, L, S | Executa as verificações dos itens selecionados. |

#### Saída

Texto: uma seção por categoria, com marcador, id, versão e status.
`data` traz `system` e `items`, e cada item traz `id`, `name`, `category`,
`version`, `default`, `status`, `elsewhere` quando a cópia veio de outro
gerenciador e `check` com `--check`.

Com `--category promovaweb`, a lista mostra os CLIs oficiais da Promovaweb e o texto termina com a linha dos projetos distribuídos só como skills e o aviso `Private distributions are excluded from the public catalog.`. `data` ganha `projects` (`ids`, `kind`, `reason`), `distributions` (`id`, `version`, `package`, `source`, `license`, `owner`, `nativeWindows`) e `notice`.

#### Efeitos persistentes

Nenhum. `--check` executa os comandos de verificação
dos itens selecionados, sem instalar nem remover.

#### Permissões

Nenhuma. Não exige init.

#### Recusas e exit codes

Sistema sem suporte: `UNSUPPORTED_SYSTEM` (11).

`--category promovaweb` numa edição ou sistema sem suporte ao catálogo: `UNSUPPORTED_SYSTEM` (11), antes de ler o inventory.

O contrato declara também `CONFIG` (3) e `NOT_FOUND` (6), herdados do catálogo compartilhado com `install`. O `list` não devolve esses códigos nos caminhos atuais.

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

O status `other` indica uma cópia fora das pastas do mise; o
caminho aparece ao lado. `gui` marca item gráfico pulado em máquina sem
interface. `--check` verifica só itens já selecionados.

A categoria `promovaweb` traz `clickupfy` 1.2.0, `designfy` 0.2.5, `discordfy` 0.1.5, `inboundfy` 1.0.0, `pagespeedfy` 1.0.3, `specsfy` 0.41.4, `astrofy` 0.14.8, `ebookfy` 0.6.0, `mvpfy` 0.7.6, `stacksfy` 0.2.5, cada um pelo mise como `npm:@promovaweb/<id>@<versão>` e com o item `node` como dependência. `brandfy`, `companify`, `termfy` e `herdrfy` saem pelo `skill install`.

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

```bash
{{bin}} list --category promovaweb   # CLIs oficiais da Promovaweb
```

### `{{bin}} install`

Instale os itens do inventário e suas dependências.

#### Sintaxe

```bash
{{bin}} install <items>... [options]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `items` | – | texto (repetível) | – | sim | R, M, W, O, L, S | IDs dos itens do inventário. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--force` | – | flag | `false` | não | R, M, O, L, S | Reinstala itens que já passaram na verificação. |
| `--dry-run` | – | flag | `false` | não | R, M, W, O, L, S | Mostra o plano antes da execução. |
| `--confirm-security` | – | flag | `false` | não | R, M, O, L, S (efeito em S) | Confirma as alterações de firewall e SSH do Server quando há sessão gráfica. |
| `--verbose` | – | flag | `SETUPVIBE_VERBOSE` | não | R, M, O, L, S | Exibe a saída completa das etapas. |
| `--cache-dir` `<dir>` | – | texto | `SETUPVIBE_CACHE_DIR` / `network.cacheDir` | não | R, M, O, L, S | Reutiliza downloads do diretório indicado. |
| `--ca-file` `<file>` | – | texto | `SETUPVIBE_CA_FILE` / `network.caFile` | não | R, M, O, L, S | Carrega o arquivo PEM de certificados adicionais. |

#### Saída

Texto: cada etapa e, na execução, o caminho do log. `data` traz `dryRun`, `items` e
`skipped` no plano; `log` e `results` na execução, com `checks` quando alguma
verificação falha.

Os itens da categoria `promovaweb` seguem a mesma saída dos demais itens.

#### Efeitos persistentes

Instala pelo método do inventory (APT, pacman,
Homebrew, mise, Git, arquivo verificado, installer oficial, Composer ou gem).
Atualiza `selection.json` com a versão e o status.

#### Permissões

Usa sudo quando o método exige. Exige init concluído. Não
exige TTY.

#### Recusas e exit codes

Sem init: `CONFIG` (3). Um ID desconhecido retorna `USAGE` (2). Sistema sem suporte: `UNSUPPORTED_SYSTEM` (11).
Etapa com falha ou verificação com falha: `PARTIAL` (10). Sudo com senha:
`SUDO_PASSWORD` (13).

Na categoria `promovaweb`: `brandfy`, `companify`, `termfy` ou `herdrfy` saem com `NOT_FOUND` (6) e a orientação de usar o catálogo de skills; edição, sistema ou método sem suporte saem com `UNSUPPORTED_SYSTEM` (11); item do catálogo ausente do inventory sai com `CONFIG` (3).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

O item aprovado na verificação é pulado, salvo `--force`.
Dependências entram mesmo quando não foram citadas. Uma cópia instalada por
outro gerenciador é preservada e o aviso mostra o caminho. Para instalar ferramentas fora do inventário, use o mise da distribuição.

Os CLIs da categoria `promovaweb` têm versão exata e são instalados pelo mise, com o item `node` como dependência. As conferências do catálogo não valem com `--external`.

#### Exemplos

```bash
{{bin}} install docker   # instala o Docker e as dependências
```

```bash
{{bin}} install php rust --dry-run   # mostra as etapas sem instalar
```

```bash
{{bin}} install node --dry-run --json
```

```bash
{{bin}} install docker --force   # reinstala mesmo com a verificação atual aprovada
```

```bash
{{bin}} install node --cache-dir /var/cache/setupvibe --json   # reaproveita downloads e entrega o resultado em JSON
```

```bash
{{bin}} install clickupfy specsfy --dry-run   # dois CLIs do catálogo
```

### `{{bin}} remove`

Remova os itens selecionados do inventário.

#### Sintaxe

```bash
{{bin}} remove <items>... [options]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `items` | – | texto (repetível) | – | sim | R, M, W, O, L, S | IDs dos itens do inventário. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--include-native` | – | flag | `false` | não | R, M, W, O, L, S | Inclui os pacotes instalados pelo gerenciador do sistema na remoção. |
| `--force` | – | flag | `false` | não | R, M, W, O, L, S | Permite remover um item adotado ou exigido por outro item selecionado. |
| `--yes` | `-y` | flag | `false` | sem confirmação interativa ao aplicar | R, M, W, O, L, S | Confirma a operação sem perguntar. |
| `--dry-run` | – | flag | `false` | não | R, M, W, O, L, S | Mostra o plano antes da execução. |

#### Saída

Texto: cada etapa e os itens recusados com o motivo. `data` traz
`dryRun` e `refused` no plano; `log` e `results` na execução.

#### Efeitos persistentes

Remove o que foi instalado no espaço do usuário e
atualiza `selection.json`.
Pacotes nativos só saem com `--include-native`.

#### Permissões

Usa sudo para pacotes do sistema. Pede confirmação em
terminal; sem terminal, exige `--yes`.

#### Recusas e exit codes

Se o sudo exigir senha e não conseguir obtê-la, o comando retorna 13.

Sem `--yes` e sem terminal: `USAGE` (2). Resposta
negativa ou Ctrl+C: `INTERRUPTED` (130). Item desconhecido ou dependente
selecionado sem `--force`: `USAGE` (2). Etapa com falha: `PARTIAL` (10). Sistema sem suporte:
`UNSUPPORTED_SYSTEM` (11).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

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
{{bin}} remove node --dry-run --json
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

##### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--dry-run` | – | flag | `false` | não | R, M, W, O, L, S | Mostra o plano antes da execução. |
| `--confirm-security` | – | flag | `false` | não | R, M, W, O, L, S (efeito em S) | Confirma as alterações de firewall e SSH do Server quando há sessão gráfica. |
| `--verbose` | – | flag | `SETUPVIBE_VERBOSE` | não | R, M, W, O, L, S | Exibe a saída completa das etapas. |
| `--cache-dir` `<dir>` | – | texto | `SETUPVIBE_CACHE_DIR` / `network.cacheDir` | não | R, M, W, O, L, S | Reutiliza downloads do diretório indicado. |
| `--ca-file` `<file>` | – | texto | `SETUPVIBE_CA_FILE` / `network.caFile` | não | R, M, W, O, L, S | Carrega o arquivo PEM de certificados adicionais. |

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

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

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

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `items` | – | texto (repetível) | seleção / `essencial` | não | R, M, W, O, L, S | IDs dos itens cujas versões você quer conferir. |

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

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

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
{{bin}} check node || echo "run: {{bin}} install node"    # trata a falha em um script
```

### `{{bin}} shell`

Agrupa a configuração do ambiente do terminal. `apply` escreve os blocos e
`remove` tira os blocos do SetupVibe.

#### Sintaxe

```bash
{{bin}} shell <apply|remove> [--dry-run]
```

#### Argumentos e options

Aceita somente as opções globais.

Sem subcomando, a ajuda sai com código 2. Com `--json`, o help vem em `data.help`.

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

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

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

Aplique o bloco do SetupVibe no Bash do Omarchy.

#### Sintaxe

```bash
{{bin}} shell apply [--preset <name>] [--dry-run]
```

#### Argumentos e options

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--dry-run` | – | flag | `false` | não | R, M, O, L, S | Mostra o plano antes da execução. |
| `--preset` `<name>` | – | texto | configuração existente ou padrão da edição | não | R, M, O, L, S | Aplica um preset disponível em `starship preset --list`. |

#### Saída

Texto: cada etapa com o resultado e o caminho do log. `data` traz
`dryRun` e `steps` no plano; `log` e `results` na execução.

#### Efeitos persistentes

Grava o bloco em `~/.bashrc` e os aliases do SetupVibe. Preserva o tmux, o shell de login e o tema da distribuição. `--preset` grava o preset em `~/.setupvibe/shell/starship.toml`.

#### Permissões

Executa como o usuário atual.

#### Recusas e exit codes

Sistema sem suporte retorna 11. Uma etapa com falha retorna 10.

O sudo pede senha em execução não interativa: `SUDO_PASSWORD` (13).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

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

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--dry-run` | – | flag | `false` | não | R, M, O, L, S | Mostra o plano antes da execução. |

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

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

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

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--check` | – | flag | `false` | não | R, M, W, WS, O, L, S | Consulta a versão disponível e encerra antes de substituir o binário. |
| `--channel` `<channel>` | – | `stable`, `beta` | `config.json` / `stable` | não | R, M, W, WS, O, L, S | Seleciona o canal de releases consultado. |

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
executa sudo automaticamente.

#### Recusas e exit codes

Falha de rede ou resposta inesperada:
`NETWORK_OR_API` (5). Sem permissão para trocar o arquivo: `PERMISSION` (7).
Execução a partir do código-fonte: `USAGE` (2). Plataforma sem binário na
release: `UNSUPPORTED_SYSTEM` (11). Assinatura Sigstore inválida:
`NETWORK_OR_API` (5).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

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

Gerencie as skills do catálogo por agente e escopo, ou repasse argumentos ao CLI de skills da Vercel depois de `--`.

#### Sintaxe

```bash
{{bin}} skill <subcommand> [options]
{{bin}} skill -- <args>...
```

#### Argumentos e options

Sem argumentos nem options próprios. As options globais continuam valendo.

#### Saída

Sem subcomando, mostra a ajuda do grupo. Os subcomandos `list`, `install`, `update` e `remove` descrevem a própria saída; `skill -- <args>` devolve a saída do CLI de skills.

#### Efeitos persistentes

Nenhum no grupo. Cada subcomando descreve o que grava.

#### Permissões

Nenhuma no grupo.

#### Recusas e exit codes

Sem subcomando nem `--`: `USAGE` (2). Com `--help`: 0. Códigos de saída `0`, `1`, `2`. Consulte a [tabela de códigos](exit-codes.md).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

O repasse vale quando `skill` é a única palavra antes de `--`; options globais como `--json` podem vir antes. `skill list -- ...` continua no subcomando estruturado. A skill de operação do SetupVibe fica em `docs` e `--skill`.

#### Exemplos

```bash
{{bin}} skill --help   # subcomandos e options
```

```bash
{{bin}} skill list   # estado das skills do catálogo para o Codex
```

```bash
{{bin}} skill install promovaweb --dry-run   # plano do grupo promovaweb
```

```bash
{{bin}} skill -- list   # repasse ao CLI de skills
```

```bash
{{bin}} skill -- find   # busca interativa do CLI de skills
```

### `{{bin}} skill list`

Liste as skills do catálogo com revisão, estado e destino para um agente e um escopo.

#### Sintaxe

```bash
{{bin}} skill list [id] [options]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | – | texto | todo o catálogo | não | R, M, W, O | ID de uma skill do catálogo ou dos grupos `promovaweb` e `recommended`. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--agent` `<agent>` | – | `codex`, `claude-code`, `opencode`, `antigravity-cli` | `codex` | não | R, M, W, O | Agente que lê a skill. |
| `--scope` `<scope>` | – | `project`, `user` | `project` | não | R, M, W, O | Projeto da pasta atual ou conta da sessão. |

#### Saída

Texto: uma linha por skill com id, estado e destino. `data` traz `edition`, `scope`, `agent`, `action`, `dryRun` e `results`, e cada resultado traz `id`, `group`, `source`, `revision`, `manifestHash`, `target`, `status` e `owners`. `status` vale `available` (ausente), `installed`, `outdated` (revisão anterior à do catálogo), `modified` (cópia alterada depois da instalação), `external` (cópia que o SetupVibe não criou) ou `failed`, com `error` e `code`.

#### Efeitos persistentes

Nenhum. Lê o destino e o recibo de cada skill.

#### Permissões

Nenhuma. Pode rodar como root e não exige init.

#### Recusas e exit codes

Edição ou sistema sem suporte ao catálogo: `UNSUPPORTED_SYSTEM` (11). ID fora do catálogo: `NOT_FOUND` (6). Pasta do destino que é arquivo ou link, ou recibo ilegível: a skill sai como `failed`, com `CONFIG` (3) quando é a única. Várias skills e alguma falha: `PARTIAL` (10). Códigos de saída `0`, `1`, `2`, `3`, `6`, `7`, `10`, `11`. Consulte a [tabela de códigos](exit-codes.md).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

O catálogo traz 12 skills dos projetos Promovaweb, no grupo `promovaweb`, e `better-accessibility`, no grupo `recommended`, cada uma com commit e SHA-256 fixados. Destinos: `claude-code` usa `.claude/skills/<id>` no projeto e, no escopo `user`, `$CLAUDE_CONFIG_DIR/skills/<id>` quando a variável existe ou `~/.claude/skills/<id>`. Codex, OpenCode e Antigravity CLI compartilham `.agents/skills/<id>` no projeto ou em `~`, e o estado segue o destino físico.

#### Exemplos

```bash
{{bin}} skill list   # catálogo inteiro para o Codex no projeto
```

```bash
{{bin}} skill list --agent claude-code   # destinos do Claude Code
```

```bash
{{bin}} skill list promovaweb --scope user   # grupo promovaweb na conta
```

```bash
{{bin}} skill list herdrfy --agent opencode --json   # uma skill em JSON
```

```bash
{{bin}} skill list recommended --agent antigravity-cli   # skills recomendadas de terceiros
```

### `{{bin}} skill install`

Instale uma skill do catálogo ou um grupo para um agente e um escopo.

#### Sintaxe

```bash
{{bin}} skill install <id> [options]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | – | texto | – | sim | R, M, W, O | ID de uma skill do catálogo ou dos grupos `promovaweb` e `recommended`. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--agent` `<agent>` | – | `codex`, `claude-code`, `opencode`, `antigravity-cli` | `codex` | não | R, M, W, O | Agente que lê a skill depois da instalação. |
| `--scope` `<scope>` | – | `project`, `user` | `project` | não | R, M, W, O | Projeto da pasta atual ou conta da sessão. |
| `--dry-run` | – | flag | `false` | não | R, M, W, O | Mostra o plano sem gravar nada. |

#### Saída

Texto: uma linha por skill com id, estado e destino; com `--dry-run`, a linha termina com `→` e o comando de busca ou o efeito planejado. `data` traz `edition`, `scope`, `agent`, `action`, `dryRun` e `results`, e cada resultado traz `id`, `group`, `source`, `revision`, `manifestHash`, `target`, `status`, `owners`, `changes`, `effect` e `argv`. `effect` vale `publish revision` ou `register agent in receipt`. `status` vale `available` (ausente), `installed`, `outdated` (revisão anterior à do catálogo), `modified` (cópia alterada depois da instalação), `external` (cópia que o SetupVibe não criou) ou `failed`, com `error` e `code`.

#### Efeitos persistentes

Busca a revisão fixada com o CLI de skills da Vercel na versão do item `skills`, por `mise exec node@<versão> -- npx`, numa pasta temporária e com telemetria desligada. Confere o SHA-256 do `SKILL.md`, grava a geração em `~/.setupvibe/ecosystem/skills/<hash>/rev-*/`, com `payload` e `receipt.json` (0600), e cria no destino um link para o `payload`. Se outro agente já instalou a mesma revisão no mesmo destino, só acrescenta o agente ao recibo.

#### Permissões

Rode na conta de trabalho: como root, sem `--dry-run`, a operação é recusada. A busca exige o mise da edição e o item `node` (`init` e `install node`), além de acesso a registry.npmjs.org e github.com.

#### Recusas e exit codes

Edição ou sistema sem suporte ao catálogo (WSL, Server, arquitetura recusada): `UNSUPPORTED_SYSTEM` (11). ID fora do catálogo ou mise, Node e npx ausentes: `NOT_FOUND` (6). Cópia `modified` ou `external` no destino, SHA-256 do `SKILL.md` diferente do catálogo ou `CLAUDE_CONFIG_DIR` relativo: `CONFIG` (3), com a cópia preservada. Falha ou tempo esgotado da busca: `NETWORK_OR_API` (5). Root sem `--dry-run`: `ROOT` (12). Outra execução reservou o destino: `LOCKED` (30), com o PID no arquivo `lock`. Num grupo, uma skill com falha e as demais concluídas: `PARTIAL` (10). Códigos de saída `0`, `1`, `2`, `3`, `5`, `6`, `7`, `10`, `11`, `12`, `14`, `30`. Consulte a [tabela de códigos](exit-codes.md).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

A revisão é sempre o commit do catálogo. Uma cópia que o SetupVibe não criou nunca é sobrescrita. A busca tem limite de 120 segundos. Destinos: `claude-code` usa `.claude/skills/<id>` no projeto e, no escopo `user`, `$CLAUDE_CONFIG_DIR/skills/<id>` quando a variável existe ou `~/.claude/skills/<id>`. Codex, OpenCode e Antigravity CLI compartilham `.agents/skills/<id>` no projeto ou em `~`, e o estado segue o destino físico.

#### Exemplos

```bash
{{bin}} skill install herdrfy   # uma skill para o Codex no projeto
```

```bash
{{bin}} skill install promovaweb --dry-run   # plano do grupo sem gravar
```

```bash
{{bin}} skill install specsfy-setup --agent claude-code --scope user   # na conta, para o Claude Code
```

```bash
{{bin}} skill install better-accessibility --agent opencode   # skill recomendada para o OpenCode
```

```bash
{{bin}} skill install designfy --agent antigravity-cli --dry-run --json   # plano em JSON
```

### `{{bin}} skill update`

Atualize para a revisão do catálogo as skills que o agente mantém no escopo.

#### Sintaxe

```bash
{{bin}} skill update [id] [options]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | – | texto | todo o catálogo | não | R, M, W, O | ID de uma skill do catálogo ou dos grupos `promovaweb` e `recommended`. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--agent` `<agent>` | – | `codex`, `claude-code`, `opencode`, `antigravity-cli` | `codex` | não | R, M, W, O | Agente que lê a skill. |
| `--scope` `<scope>` | – | `project`, `user` | `project` | não | R, M, W, O | Projeto da pasta atual ou conta da sessão. |
| `--dry-run` | – | flag | `false` | não | R, M, W, O | Mostra o plano sem gravar nada. |

#### Saída

Texto: uma linha por skill com id, estado e destino; com `--dry-run`, a linha termina com `→` e o comando de busca ou o efeito planejado. `data` traz `edition`, `scope`, `agent`, `action`, `dryRun` e `results`, e cada resultado traz `id`, `group`, `source`, `revision`, `manifestHash`, `target`, `status`, `owners`, `changes`, `effect` e `argv`. `effect` vale `publish revision` quando a skill está `outdated`. `status` vale `available` (ausente), `installed`, `outdated` (revisão anterior à do catálogo), `modified` (cópia alterada depois da instalação), `external` (cópia que o SetupVibe não criou) ou `failed`, com `error` e `code`.

#### Efeitos persistentes

Para cada skill `outdated` do agente, busca e confere a nova revisão como no `install`, troca o link do destino por renomeação atômica e apaga a geração anterior. Skills já na revisão do catálogo ficam como estão.

#### Permissões

Rode na conta de trabalho: como root, sem `--dry-run`, a operação é recusada. A busca exige o mise da edição e o item `node` (`init` e `install node`), além de acesso a registry.npmjs.org e github.com.

#### Recusas e exit codes

Edição ou sistema sem suporte ao catálogo (WSL, Server, arquitetura recusada): `UNSUPPORTED_SYSTEM` (11). ID fora do catálogo ou mise, Node e npx ausentes: `NOT_FOUND` (6). Cópia `modified` ou `external` no destino, SHA-256 do `SKILL.md` diferente do catálogo ou `CLAUDE_CONFIG_DIR` relativo: `CONFIG` (3), com a cópia preservada. Falha ou tempo esgotado da busca: `NETWORK_OR_API` (5). Root sem `--dry-run`: `ROOT` (12). Outra execução reservou o destino: `LOCKED` (30), com o PID no arquivo `lock`. Skill citada pelo ID que o agente ainda não instalou: `NOT_FOUND` (6). Num grupo, uma skill com falha e as demais concluídas: `PARTIAL` (10). Códigos de saída `0`, `1`, `2`, `3`, `5`, `6`, `7`, `10`, `11`, `12`, `14`, `30`. Consulte a [tabela de códigos](exit-codes.md).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Sem `id`, considera só as skills cujo recibo cita o agente; uma cópia `modified` no escopo aparece como falha. Destinos: `claude-code` usa `.claude/skills/<id>` no projeto e, no escopo `user`, `$CLAUDE_CONFIG_DIR/skills/<id>` quando a variável existe ou `~/.claude/skills/<id>`. Codex, OpenCode e Antigravity CLI compartilham `.agents/skills/<id>` no projeto ou em `~`, e o estado segue o destino físico.

#### Exemplos

```bash
{{bin}} skill update   # skills do Codex no projeto
```

```bash
{{bin}} skill update --dry-run   # revisões que mudariam
```

```bash
{{bin}} skill update herdrfy --agent claude-code   # uma skill do Claude Code
```

```bash
{{bin}} skill update promovaweb --scope user   # grupo promovaweb na conta
```

```bash
{{bin}} skill update --agent opencode --json   # resultado em JSON
```

### `{{bin}} skill remove`

Remova do agente a skill ou o grupo gerenciado pelo SetupVibe.

#### Sintaxe

```bash
{{bin}} skill remove <id> [options]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | – | texto | – | sim | R, M, W, O | ID de uma skill do catálogo ou dos grupos `promovaweb` e `recommended`. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--agent` `<agent>` | – | `codex`, `claude-code`, `opencode`, `antigravity-cli` | `codex` | não | R, M, W, O | Agente que lê a skill. |
| `--scope` `<scope>` | – | `project`, `user` | `project` | não | R, M, W, O | Projeto da pasta atual ou conta da sessão. |
| `--dry-run` | – | flag | `false` | não | R, M, W, O | Mostra o plano sem gravar nada. |

#### Saída

Texto: uma linha por skill com id, estado e destino; com `--dry-run`, a linha termina com `→` e o comando de busca ou o efeito planejado. `data` traz `edition`, `scope`, `agent`, `action`, `dryRun` e `results`, e cada resultado traz `id`, `group`, `source`, `revision`, `manifestHash`, `target`, `status`, `owners`, `changes`, `effect` e `argv`. `effect` vale `remove agent from receipt` ou `remove link and generation`. `status` vale `available` (ausente), `installed`, `outdated` (revisão anterior à do catálogo), `modified` (cópia alterada depois da instalação), `external` (cópia que o SetupVibe não criou) ou `failed`, com `error` e `code`.

#### Efeitos persistentes

Quando o agente é o único dono, apaga o link do destino e a geração em `~/.setupvibe/ecosystem/skills/`. Quando o destino é compartilhado com outro agente, só tira o agente do recibo.

#### Permissões

Rode na conta de trabalho: como root, sem `--dry-run`, a operação é recusada. Não usa rede.

#### Recusas e exit codes

Edição ou sistema sem suporte ao catálogo (WSL, Server, arquitetura recusada): `UNSUPPORTED_SYSTEM` (11). ID fora do catálogo ou mise, Node e npx ausentes: `NOT_FOUND` (6). Cópia `modified` ou `external` no destino, SHA-256 do `SKILL.md` diferente do catálogo ou `CLAUDE_CONFIG_DIR` relativo: `CONFIG` (3), com a cópia preservada. Falha ou tempo esgotado da busca: `NETWORK_OR_API` (5). Root sem `--dry-run`: `ROOT` (12). Outra execução reservou o destino: `LOCKED` (30), com o PID no arquivo `lock`. Num grupo, uma skill com falha e as demais concluídas: `PARTIAL` (10). Códigos de saída `0`, `1`, `2`, `3`, `5`, `6`, `7`, `10`, `11`, `12`, `14`, `30`. Consulte a [tabela de códigos](exit-codes.md).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Skill que o agente não mantém não muda e sai com 0. Cópia `modified` ou `external` fica no lugar. Destinos: `claude-code` usa `.claude/skills/<id>` no projeto e, no escopo `user`, `$CLAUDE_CONFIG_DIR/skills/<id>` quando a variável existe ou `~/.claude/skills/<id>`. Codex, OpenCode e Antigravity CLI compartilham `.agents/skills/<id>` no projeto ou em `~`, e o estado segue o destino físico.

#### Exemplos

```bash
{{bin}} skill remove herdrfy   # tira a skill do Codex
```

```bash
{{bin}} skill remove herdrfy --dry-run   # efeito planejado
```

```bash
{{bin}} skill remove promovaweb --agent claude-code   # grupo do Claude Code
```

```bash
{{bin}} skill remove better-accessibility --scope user   # na conta
```

```bash
{{bin}} skill remove designfy --agent antigravity-cli --json   # resultado em JSON
```

### `{{bin}} skill vercel`

Forma interna de `skill -- <args>`: executa o CLI de skills da Vercel com os argumentos depois de `--`. Não aparece na ajuda.

#### Sintaxe

```bash
{{bin}} skill -- <args>...
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `args` | – | texto (repetível) | – | não | R, M, W, O | Argumentos do CLI de skills, depois de `--`. |

#### Saída

Texto: a saída do próprio CLI de skills. `data` traz `command`, `exitCode` e, com `--json`, `output` com o texto capturado.

#### Efeitos persistentes

Dependem do comando repassado. Instalação e remoção gravam nos diretórios do agente escolhido, sem recibo do SetupVibe.

#### Permissões

As do CLI de skills e do diretório de destino. Não exige root.

#### Recusas e exit codes

Edição ou sistema sem suporte ao catálogo: `UNSUPPORTED_SYSTEM` (11). Falha do CLI de skills: `GENERIC_ERROR` (1). Argumento inválido para o binário: `USAGE` (2). Códigos de saída `0`, `1`, `2`, `11`. Consulte a [tabela de códigos](exit-codes.md).

#### Limites

Usa o item `skills` quando ele está instalado; sem ele, roda `npx skills@<versão fixada>`, que exige rede. Skills instaladas assim não passam pela conferência de commit e SHA-256 do catálogo.

#### Exemplos

```bash
{{bin}} skill -- list   # skills instaladas segundo o CLI
```

```bash
{{bin}} skill -- --help   # ajuda do CLI de skills
```

```bash
{{bin}} skill -- list -g   # skills globais
```

```bash
{{bin}} skill -- find   # busca interativa
```

```bash
{{bin}} skill -- list --help   # ajuda do subcomando list do CLI
```

### `{{bin}} report`

Gera um relatório Markdown da máquina para anexar em uma issue do GitHub, sem
segredos.

#### Sintaxe

```bash
{{bin}} report [--output <file>]
```

#### Argumentos e options

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--output` `<file>` | – | texto | stdout | não | R, M, W, WS, O, L, S | Grava o relatório no arquivo indicado. |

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

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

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

Aceita somente as opções globais.

Sem subcomando, a ajuda sai com código 2. Com `--json`, o help vem em `data.help`.

#### Saída

Depende do subcommand. Consulte `self uninstall`.

#### Efeitos persistentes

O subcommand remove arquivos e configurações da
máquina.

#### Permissões

Usa sudo para a regra em `/etc/sudoers.d/`.

#### Recusas e exit codes

Subcommand inválido: `USAGE` (2).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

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

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--items` | – | flag | `false` | não | R, M, W, O, L, S | Inclui os itens selecionados do espaço do usuário na remoção. |
| `--keep-data` | – | flag | `false` | não | R, M, W, O, L, S | Preserva o diretório de estado, os logs e os backups. |
| `--yes` | `-y` | flag | `false` | sem confirmação interativa ao aplicar | R, M, W, O, L, S | Confirma a operação sem perguntar. |
| `--dry-run` | – | flag | `false` | não | R, M, W, O, L, S | Mostra o plano antes da execução. |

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

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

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

Aceita somente as opções globais.

Sem subcomando, a ajuda sai com código 2. Com `--json`, o help vem em `data.help`.

#### Saída

Depende do subcommand. Consulte `ssh copy-id`.

#### Efeitos persistentes

O subcommand altera o `authorized_keys` do servidor
remoto.

#### Permissões

As da sessão SSH de destino.

#### Recusas e exit codes

Subcommand inválido: `USAGE` (2).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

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

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `target` | – | texto | – | sim | R, M, W, O, L, S | Conta e host no formato `user@host` ou apenas o host. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--port` `<port>` | – | texto | `22` | não | R, M, W, O, L, S | Define a porta SSH no destino. |
| `--key` `<file>` | – | texto | `~/.ssh/id_ed25519.pub` / `~/.ssh/id_ecdsa.pub` / `~/.ssh/id_rsa.pub` | não | R, M, W, O, L, S | Seleciona o arquivo da chave pública SSH. |
| `--password-stdin` | – | flag | `false` | não | R, O, L, S | Lê a senha remota de stdin para usar com o sshpass. |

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

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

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

### `{{bin}} qemu`

Crie e opere máquinas virtuais Debian com KVM na Omarchy.

#### Sintaxe

```bash
{{bin}} qemu <subcommand> [options]
```

#### Argumentos e options

Sem argumentos nem options próprios. As options globais continuam valendo.

#### Saída

Sem subcomando, mostra a ajuda do grupo.

#### Efeitos persistentes

Nenhum no grupo. O estado das VMs fica em `~/.setupvibe/virtualization/qemu/`.

#### Permissões

Nenhuma no grupo.

#### Recusas e exit codes

Sem subcomando: `USAGE` (2). Com `--help`: 0. Códigos de saída `0`, `1`, `2`. Consulte a [tabela de códigos](exit-codes.md).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Só existe na Omarchy x64. O fluxo é `doctor`, `init`, `iso fetch debian`, `vm create`, `vm start`, instalação pelo `vm console`, `vm eject`, novo `vm start` e `vm provision`.

#### Exemplos

```bash
{{bin}} qemu --help   # subcomandos
```

```bash
{{bin}} qemu doctor   # KVM, programas e recursos
```

```bash
{{bin}} qemu init --dry-run   # pacotes que faltam
```

```bash
{{bin}} qemu iso fetch debian --dry-run   # plano do download
```

```bash
{{bin}} qemu vm list   # VMs definidas
```

### `{{bin}} qemu doctor`

Confira KVM, os programas exigidos, a memória e o disco.

#### Sintaxe

```bash
{{bin}} qemu doctor
```

#### Argumentos e options

Sem argumentos nem options próprios. As options globais continuam valendo.

#### Saída

Texto: o resultado em JSON formatado. `data` traz `system`, `arch`, `kvm`, `cpus`, `memoryMiB` (memória livre), `diskGiB` (disco livre na pasta das VMs), `missing` e `ready`.

#### Efeitos persistentes

Nenhum.

#### Permissões

Nenhuma. `kvm` é verdadeiro quando a conta lê e grava `/dev/kvm`.

#### Recusas e exit codes

Fora da Omarchy x64: `UNSUPPORTED_SYSTEM` (11). Dados do host ilegíveis: `CONFIG` (3). Códigos de saída `0`, `1`, `2`, `3`, `11`. Consulte a [tabela de códigos](exit-codes.md).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Os programas conferidos são `qemu-system-x86_64`, `qemu-img`, `gpg`, `curl`, `ssh` e `vncviewer`. `ready` exige KVM e nenhum programa ausente.

#### Exemplos

```bash
{{bin}} qemu doctor   # diagnóstico
```

```bash
{{bin}} qemu doctor --json   # resultado no envelope
```

```bash
{{bin}} --json qemu doctor   # option global antes do comando
```

```bash
{{bin}} qemu doctor | grep missing   # programas ausentes
```

```bash
{{bin}} qemu doctor --json | jq .data.ready   # só a prontidão
```

### `{{bin}} qemu init`

Instale os programas de virtualização e confira o KVM.

#### Sintaxe

```bash
{{bin}} qemu init [--dry-run]
```

#### Argumentos e options

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--dry-run` | – | flag | `false` | não | O | Mostra o plano sem gravar nada. |

#### Saída

Com `--dry-run`, o texto mostra o plano numerado (`Plan for ... (dry run, nothing changed)`) e `data` traz `dryRun`, `provider`, `action`, `target` e `steps`, cada passo com `id`, `description` e `argv` quando há comando. Na execução, o texto é o JSON do `doctor` repetido depois da instalação.

#### Efeitos persistentes

Quando falta algum programa, roda `sudo -n pacman -S --needed --noconfirm qemu-desktop qemu-img tigervnc openssh gnupg curl`. Cria `~/.setupvibe/virtualization/qemu/` com a trava `lock.sqlite`.

#### Permissões

sudo sem senha para o pacman quando há pacotes a instalar. O acesso a `/dev/kvm` depende do firmware e do grupo da conta.

#### Recusas e exit codes

Fora da Omarchy x64: `UNSUPPORTED_SYSTEM` (11). sudo ausente: `NOT_FOUND` (6). Falha do pacman ou sudo que pede senha: `CONFIG` (3). Programas ainda ausentes ou KVM inacessível: `PARTIAL` (10). Outra operação de virtualização em andamento: `LOCKED` (30). Códigos de saída `0`, `1`, `2`, `3`, `6`, `10`, `11`, `30`. Consulte a [tabela de códigos](exit-codes.md).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Com tudo instalado, não chama o pacman. Não muda firmware nem grupos.

#### Exemplos

```bash
{{bin}} qemu init --dry-run   # pacotes que seriam instalados
```

```bash
{{bin}} qemu init   # instala e confere
```

```bash
{{bin}} qemu init --dry-run --json   # plano em JSON
```

```bash
{{bin}} --json qemu init   # resultado no envelope
```

```bash
{{bin}} qemu init && {{bin}} qemu doctor   # instala e repete o diagnóstico
```

### `{{bin}} qemu iso`

Consulte e baixe as mídias de instalação Debian para o QEMU.

#### Sintaxe

```bash
{{bin}} qemu iso <subcommand>
```

#### Argumentos e options

Sem argumentos nem options próprios. As options globais continuam valendo.

#### Saída

Sem subcomando, mostra a ajuda do grupo.

#### Efeitos persistentes

Nenhum no grupo. O cache fica em `~/.setupvibe/virtualization/qemu/iso/`.

#### Permissões

Nenhuma no grupo.

#### Recusas e exit codes

Sem subcomando: `USAGE` (2). Com `--help`: 0. Códigos de saída `0`, `1`, `2`. Consulte a [tabela de códigos](exit-codes.md).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

O catálogo oferece a mídia `debian`, a imagem netinst amd64 estável (Debian 12 ou 13).

#### Exemplos

```bash
{{bin}} qemu iso --help   # subcomandos
```

```bash
{{bin}} qemu iso list   # mídias no cache
```

```bash
{{bin}} qemu iso list --json   # cache em JSON
```

```bash
{{bin}} qemu iso fetch debian   # baixa e confere
```

```bash
{{bin}} qemu iso fetch debian --dry-run   # plano do download
```

### `{{bin}} qemu iso list`

Liste as mídias Debian no cache.

#### Sintaxe

```bash
{{bin}} qemu iso list
```

#### Argumentos e options

Sem argumentos nem options próprios. As options globais continuam valendo.

#### Saída

Texto: o resultado em JSON formatado. `data.items` traz `name` e `bytes` de cada imagem, da mais nova para a mais antiga.

#### Efeitos persistentes

Nenhum.

#### Permissões

Nenhuma.

#### Recusas e exit codes

Fora da Omarchy x64: `UNSUPPORTED_SYSTEM` (11). Pasta do cache ou arquivo de tipo inesperado: `CONFIG` (3). Códigos de saída `0`, `1`, `2`, `3`, `11`. Consulte a [tabela de códigos](exit-codes.md).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Só lista imagens com o SHA-256 registrado ao lado (`<name>.sha256`). Não recalcula o hash; `vm create` e `vm start` recalculam.

#### Exemplos

```bash
{{bin}} qemu iso list   # mídias disponíveis
```

```bash
{{bin}} qemu iso list --json   # lista no envelope
```

```bash
{{bin}} --json qemu iso list   # option global antes
```

```bash
{{bin}} qemu iso list | grep netinst   # nomes das imagens
```

```bash
{{bin}} qemu iso list --json | jq '.data.items[0].name'   # mídia mais nova
```

### `{{bin}} qemu iso fetch`

Baixe a imagem netinst do Debian e confira a assinatura e o SHA-256.

#### Sintaxe

```bash
{{bin}} qemu iso fetch debian [--dry-run]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `medium` | – | `debian` | – | sim | O | Mídia do catálogo. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--dry-run` | – | flag | `false` | não | O | Mostra o plano sem gravar nada. |

#### Saída

Com `--dry-run`, o texto mostra o plano numerado (`Plan for ... (dry run, nothing changed)`) e `data` traz `dryRun`, `provider`, `action`, `target` e `steps`, cada passo com `id`, `description` e `argv` quando há comando. O plano traz também `cached` e `origin`. Na execução, `data` traz `name`, `path`, `sha256` e `cached`.

#### Efeitos persistentes

Baixa `SHA256SUMS` e `SHA256SUMS.sign` de cdimage.debian.org e a chave do Debian CD num keyring temporário. Aceita só a assinatura da chave `DF9B9C49EAA9298432589D76DA87E80D6294BE9B`. Baixa a imagem quando o cache não tem o mesmo SHA-256 e grava `<name>.iso` e `<name>.sha256` em `~/.setupvibe/virtualization/qemu/iso/`.

#### Permissões

Nenhuma especial. Usa HTTPS, inclusive nos redirecionamentos.

#### Recusas e exit codes

Fora da Omarchy x64: `UNSUPPORTED_SYSTEM` (11). Mídia diferente de `debian`: `USAGE` (2). `curl` ou `gpg` ausentes: `NOT_FOUND` (6). Download com falha, assinatura de outra chave, manifesto com mais de uma imagem ou SHA-256 diferente: `CONFIG` (3). Menos de 1 GiB livre: `DISK_SPACE` (14). Outra operação de virtualização em andamento: `LOCKED` (30). Códigos de saída `0`, `1`, `2`, `3`, `6`, `11`, `14`, `30`. Consulte a [tabela de códigos](exit-codes.md).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Baixa sempre a versão `current` publicada pelo Debian. A falha de rede sai como `CONFIG` (3), com o diagnóstico do `curl` em `details`.

#### Exemplos

```bash
{{bin}} qemu iso fetch debian --dry-run   # passos sem baixar
```

```bash
{{bin}} qemu iso fetch debian   # baixa e confere
```

```bash
{{bin}} qemu iso fetch debian --json   # resultado no envelope
```

```bash
{{bin}} qemu iso fetch debian --dry-run --json   # plano em JSON
```

```bash
{{bin}} qemu iso fetch debian && {{bin}} qemu iso list   # baixa e lista o cache
```

### `{{bin}} qemu vm`

Gerencie as máquinas virtuais Debian com KVM.

#### Sintaxe

```bash
{{bin}} qemu vm <subcommand> [options]
```

#### Argumentos e options

Sem argumentos nem options próprios. As options globais continuam valendo.

#### Saída

Sem subcomando, mostra a ajuda do grupo.

#### Efeitos persistentes

Nenhum no grupo. Cada VM fica em `~/.setupvibe/virtualization/qemu/vms/<name>/`.

#### Permissões

Nenhuma no grupo.

#### Recusas e exit codes

Sem subcomando: `USAGE` (2). Com `--help`: 0. Códigos de saída `0`, `1`, `2`. Consulte a [tabela de códigos](exit-codes.md).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

A rede da VM é privada; só o SSH do convidado é encaminhado, em `127.0.0.1`. Console e monitor usam sockets Unix na pasta da VM.

#### Exemplos

```bash
{{bin}} qemu vm --help   # subcomandos
```

```bash
{{bin}} qemu vm list   # VMs e estados
```

```bash
{{bin}} qemu vm create dev --dry-run   # plano de uma VM nova
```

```bash
{{bin}} qemu vm start dev   # liga a VM
```

```bash
{{bin}} qemu vm status dev   # estado de uma VM
```

### `{{bin}} qemu vm list`

Liste as definições ativas e o estado de cada VM.

#### Sintaxe

```bash
{{bin}} qemu vm list
```

#### Argumentos e options

Sem argumentos nem options próprios. As options globais continuam valendo.

#### Saída

Texto: o resultado em JSON formatado. `data.items` traz o estado de cada VM. O estado de uma VM traz `name`, `uuid`, `iso`, `attached`, `retired`, `cpus`, `memoryMiB`, `diskGiB`, `port`, `remote` depois do provisionamento, `pid`, `state` (`running` ou `stopped`), `phase` (`installer`, `disk-boot`, `provisioned` ou `disk-preserved`) e `disk`.

#### Efeitos persistentes

Nenhum.

#### Permissões

Nenhuma.

#### Recusas e exit codes

Fora da Omarchy x64: `UNSUPPORTED_SYSTEM` (11). Definição inválida: `CONFIG` (3). Pasta de VM sem definição: `NOT_FOUND` (6). Códigos de saída `0`, `1`, `2`, `3`, `6`, `11`. Consulte a [tabela de códigos](exit-codes.md).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Definições removidas com o disco preservado não aparecem. O processo é reconhecido pelo binário, pelo UUID e pelo pidfile, nunca só pelo pidfile.

#### Exemplos

```bash
{{bin}} qemu vm list   # todas as VMs
```

```bash
{{bin}} qemu vm list --json   # lista no envelope
```

```bash
{{bin}} --json qemu vm list   # option global antes
```

```bash
{{bin}} qemu vm list | grep running   # VMs ligadas
```

```bash
{{bin}} qemu vm list --json | jq '.data.items[].name'   # só os nomes
```

### `{{bin}} qemu vm status`

Mostre o processo, a mídia, a porta SSH e o disco de uma VM.

#### Sintaxe

```bash
{{bin}} qemu vm status <name>
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | texto | – | sim | O | Nome da VM: até 40 letras, dígitos, hífens ou sublinhados. |

#### Saída

Texto: o resultado em JSON formatado. O estado de uma VM traz `name`, `uuid`, `iso`, `attached`, `retired`, `cpus`, `memoryMiB`, `diskGiB`, `port`, `remote` depois do provisionamento, `pid`, `state` (`running` ou `stopped`), `phase` (`installer`, `disk-boot`, `provisioned` ou `disk-preserved`) e `disk`.

#### Efeitos persistentes

Nenhum.

#### Permissões

Nenhuma.

#### Recusas e exit codes

Fora da Omarchy x64: `UNSUPPORTED_SYSTEM` (11). Nome inválido: `USAGE` (2). VM inexistente: `NOT_FOUND` (6). Definição inválida ou nome diferente da pasta: `CONFIG` (3). Códigos de saída `0`, `1`, `2`, `3`, `6`, `11`. Consulte a [tabela de códigos](exit-codes.md).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Também mostra definições removidas, com `phase` `disk-preserved`.

#### Exemplos

```bash
{{bin}} qemu vm status dev   # estado da VM dev
```

```bash
{{bin}} qemu vm status dev --json   # estado no envelope
```

```bash
{{bin}} --json qemu vm status dev   # option global antes
```

```bash
{{bin}} qemu vm status dev | grep port   # porta SSH
```

```bash
{{bin}} qemu vm status dev --json | jq .data.phase   # fase da VM
```

### `{{bin}} qemu vm create`

Crie a definição de uma VM com disco persistente e a mídia de instalação.

#### Sintaxe

```bash
{{bin}} qemu vm create <name> [options]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | texto | – | sim | O | Nome da VM: até 40 letras, dígitos, hífens ou sublinhados. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--iso` `<iso>` | – | texto | Debian mais novo do cache | não | O | ID da mídia no cache. |
| `--cpus` `<count>` | – | inteiro de 1 a 256 | `2` | não | O | CPUs virtuais. |
| `--memory` `<size>` | – | `M` ou `G`, de 512 MiB a 1 TiB | `4G` | não | O | Memória, como `4G` ou `2048M`. |
| `--disk` `<size>` | – | `G`, de 2 a 65536 | `30G` | não | O | Tamanho do disco qcow2. |
| `--ssh-port` `<port>` | – | inteiro de 1024 a 65535 | primeira livre a partir de 2222 | não | O | Porta de `127.0.0.1` encaminhada ao SSH do convidado. |
| `--dry-run` | – | flag | `false` | não | O | Mostra o plano sem gravar nada. |

#### Saída

Com `--dry-run`, o texto mostra o plano numerado (`Plan for ... (dry run, nothing changed)`) e `data` traz `dryRun`, `provider`, `action`, `target` e `steps`, cada passo com `id`, `description` e `argv` quando há comando. O plano traz também `vm`. Na execução, o texto é o estado da VM. O estado de uma VM traz `name`, `uuid`, `iso`, `attached`, `retired`, `cpus`, `memoryMiB`, `diskGiB`, `port`, `remote` depois do provisionamento, `pid`, `state` (`running` ou `stopped`), `phase` (`installer`, `disk-boot`, `provisioned` ou `disk-preserved`) e `disk`.

#### Efeitos persistentes

Cria `~/.setupvibe/virtualization/qemu/vms/<name>/` com `disk.qcow2` (`qemu-img create`) e `vm.json` (0600), com a mídia conectada. O mesmo nome com os mesmos recursos não muda nada; uma definição removida com os mesmos recursos é restaurada depois da conferência do disco.

#### Permissões

Nenhuma especial. Exige `qemu-img`.

#### Recusas e exit codes

Fora da Omarchy x64: `UNSUPPORTED_SYSTEM` (11). Nome ou valor inválido, ou cache sem mídia: `USAGE` (2). Mídia citada ausente ou `qemu-img` ausente: `NOT_FOUND` (6). Nome já usado com outros recursos, CPUs ou memória acima do livre no host, porta de outra definição ou SHA-256 da mídia diferente: `CONFIG` (3). Disco livre menor que o pedido: `DISK_SPACE` (14). Outra operação de virtualização em andamento: `LOCKED` (30). Códigos de saída `0`, `1`, `2`, `3`, `6`, `11`, `14`, `30`. Consulte a [tabela de códigos](exit-codes.md).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

A memória é comparada com a memória livre no momento. A porta automática evita só as portas de outras definições.

#### Exemplos

```bash
{{bin}} qemu vm create dev --dry-run   # plano com os padrões
```

```bash
{{bin}} qemu vm create dev   # cria com 2 CPUs, 4G e 30G
```

```bash
{{bin}} qemu vm create dev --memory 4G --disk 30G --dry-run   # recursos explícitos
```

```bash
{{bin}} qemu vm create lab --cpus 4 --memory 8G --disk 60G   # VM maior
```

```bash
{{bin}} qemu vm create api --ssh-port 2230 --json   # porta fixa e JSON
```

### `{{bin}} qemu vm start`

Ligue o QEMU com KVM e rede privada.

#### Sintaxe

```bash
{{bin}} qemu vm start <name> [--dry-run]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | texto | – | sim | O | Nome da VM: até 40 letras, dígitos, hífens ou sublinhados. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--dry-run` | – | flag | `false` | não | O | Mostra o plano sem gravar nada. |

#### Saída

Com `--dry-run`, o texto mostra o plano numerado (`Plan for ... (dry run, nothing changed)`) e `data` traz `dryRun`, `provider`, `action`, `target` e `steps`, cada passo com `id`, `description` e `argv` quando há comando. O passo traz o `argv` exato do QEMU. Na execução, o texto é o estado da VM.

#### Efeitos persistentes

Inicia `qemu-system-x86_64` em segundo plano, com KVM, VNC em `vnc.sock`, QMP em `qmp.sock`, SSH em `127.0.0.1:<port>` e `qemu.pid` na pasta da VM. Com a mídia conectada, o primeiro boot sai do CD.

#### Permissões

Leitura e escrita em `/dev/kvm`.

#### Recusas e exit codes

Fora da Omarchy x64: `UNSUPPORTED_SYSTEM` (11). Nome inválido: `USAGE` (2). VM ou mídia ausente: `NOT_FOUND` (6). KVM inacessível: `PERMISSION` (7). Recursos insuficientes, disco que não é qcow2 independente, definição removida, caminho de socket longo demais ou QEMU sem processo identificável: `CONFIG` (3). Outra operação de virtualização em andamento: `LOCKED` (30). Códigos de saída `0`, `1`, `2`, `3`, `6`, `7`, `11`, `30`. Consulte a [tabela de códigos](exit-codes.md).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

VM já ligada não muda. Caminho de socket com 107 bytes ou mais exige um `SETUPVIBE_HOME` mais curto.

#### Exemplos

```bash
{{bin}} qemu vm start dev --dry-run   # argv do QEMU
```

```bash
{{bin}} qemu vm start dev   # liga a VM
```

```bash
{{bin}} qemu vm start dev --json   # estado no envelope
```

```bash
{{bin}} qemu vm start dev --dry-run --json   # plano em JSON
```

```bash
{{bin}} qemu vm start dev && {{bin}} qemu vm console dev   # liga e abre o console
```

### `{{bin}} qemu vm stop`

Peça o desligamento ACPI e confira o fim do processo.

#### Sintaxe

```bash
{{bin}} qemu vm stop <name> [--dry-run]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | texto | – | sim | O | Nome da VM: até 40 letras, dígitos, hífens ou sublinhados. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--dry-run` | – | flag | `false` | não | O | Mostra o plano sem gravar nada. |

#### Saída

Com `--dry-run`, o texto mostra o plano numerado (`Plan for ... (dry run, nothing changed)`) e `data` traz `dryRun`, `provider`, `action`, `target` e `steps`, cada passo com `id`, `description` e `argv` quando há comando. Na execução, o texto é o estado da VM.

#### Efeitos persistentes

Envia o desligamento ACPI pelo QMP depois de conferir o UUID e espera até 30 segundos.

#### Permissões

Nenhuma especial.

#### Recusas e exit codes

Fora da Omarchy x64: `UNSUPPORTED_SYSTEM` (11). Nome inválido: `USAGE` (2). VM inexistente: `NOT_FOUND` (6). Definição removida ou inválida: `CONFIG` (3). Convidado ainda desligando: `PARTIAL` (10). Outra operação de virtualização em andamento: `LOCKED` (30). Códigos de saída `0`, `1`, `2`, `3`, `6`, `10`, `11`, `30`. Consulte a [tabela de códigos](exit-codes.md).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

VM desligada não muda. Não força o fim do processo; com `PARTIAL`, confira o console e o `vm status`.

#### Exemplos

```bash
{{bin}} qemu vm stop dev --dry-run   # plano do desligamento
```

```bash
{{bin}} qemu vm stop dev   # desliga a VM
```

```bash
{{bin}} qemu vm stop dev --json   # estado no envelope
```

```bash
{{bin}} --json qemu vm stop dev   # option global antes
```

```bash
{{bin}} qemu vm stop dev && {{bin}} qemu vm eject dev   # desliga e tira a mídia
```

### `{{bin}} qemu vm eject`

Tire a mídia da definição para o próximo boot sair do disco.

#### Sintaxe

```bash
{{bin}} qemu vm eject <name> [--dry-run]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | texto | – | sim | O | Nome da VM: até 40 letras, dígitos, hífens ou sublinhados. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--dry-run` | – | flag | `false` | não | O | Mostra o plano sem gravar nada. |

#### Saída

Com `--dry-run`, o texto mostra o plano numerado (`Plan for ... (dry run, nothing changed)`) e `data` traz `dryRun`, `provider`, `action`, `target` e `steps`, cada passo com `id`, `description` e `argv` quando há comando. Na execução, o texto é o estado da VM, com `attached` falso.

#### Efeitos persistentes

Grava `attached: false` em `vm.json`.

#### Permissões

Nenhuma especial.

#### Recusas e exit codes

Fora da Omarchy x64: `UNSUPPORTED_SYSTEM` (11). Nome inválido: `USAGE` (2). VM inexistente: `NOT_FOUND` (6). VM ligada ou definição removida: `CONFIG` (3). Outra operação de virtualização em andamento: `LOCKED` (30). Códigos de saída `0`, `1`, `2`, `3`, `6`, `11`, `30`. Consulte a [tabela de códigos](exit-codes.md).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Rode depois de concluir a instalação do Debian; `vm provision` recusa a VM com a mídia conectada.

#### Exemplos

```bash
{{bin}} qemu vm eject dev --dry-run   # plano
```

```bash
{{bin}} qemu vm eject dev   # tira a mídia
```

```bash
{{bin}} qemu vm eject dev --json   # estado no envelope
```

```bash
{{bin}} --json qemu vm eject dev   # option global antes
```

```bash
{{bin}} qemu vm eject dev && {{bin}} qemu vm start dev   # tira a mídia e liga pelo disco
```

### `{{bin}} qemu vm console`

Abra o console gráfico da VM pelo socket privado.

#### Sintaxe

```bash
{{bin}} qemu vm console <name>
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | texto | – | sim | O | Nome da VM: até 40 letras, dígitos, hífens ou sublinhados. |

#### Saída

O `vncviewer` ocupa o terminal até fechar; depois, o texto é o estado da VM.

#### Efeitos persistentes

Nenhum.

#### Permissões

Sessão interativa com TTY e interface gráfica.

#### Recusas e exit codes

Fora da Omarchy x64: `UNSUPPORTED_SYSTEM` (11). Nome inválido: `USAGE` (2). VM ou `vncviewer` ausente: `NOT_FOUND` (6). VM desligada: `CONFIG` (3). Com `--json`, pelo MCP ou sem TTY: `NO_TTY` (8). Códigos de saída `0`, `1`, `2`, `3`, `6`, `8`, `11`. Consulte a [tabela de códigos](exit-codes.md).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Use o console para instalar o Debian e ler a chave pública SSH do host que o `vm provision` pede.

#### Exemplos

```bash
{{bin}} qemu vm console dev   # abre o console
```

```bash
{{bin}} qemu vm start dev && {{bin}} qemu vm console dev   # liga e abre
```

```bash
{{bin}} qemu vm console lab   # console de outra VM
```

```bash
{{bin}} qemu vm console dev --help   # ajuda do comando
```

```bash
{{bin}} qemu vm console dev; {{bin}} qemu vm status dev   # estado depois de fechar
```

### `{{bin}} qemu vm provision`

Confira a identidade SSH fixada do convidado e prepare nele a edição Remote.

#### Sintaxe

```bash
{{bin}} qemu vm provision <name> --user <login> [options]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | texto | – | sim | O | Nome da VM: até 40 letras, dígitos, hífens ou sublinhados. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--user` `<login>` | – | texto | – | sim | O | Login Linux pessoal no convidado. |
| `--host-key` `<key-or-file>` | – | texto | chave já fixada | não | O | Chave pública SSH do host lida no console, ou o caminho do arquivo `.pub`. |
| `--identity` `<file>` | – | texto | chaves do agente SSH | não | O | Arquivo de identidade SSH local. |
| `--dry-run` | – | flag | `false` | não | O | Mostra o plano sem gravar nada. |

#### Saída

Com `--dry-run`, o texto mostra o plano numerado (`Plan for ... (dry run, nothing changed)`) e `data` traz `dryRun`, `provider`, `action`, `target` e `steps`, cada passo com `id`, `description` e `argv` quando há comando. Na execução, o texto é o estado da VM, com `remote` (`user`, `version`, `arch`, `provisionedAt`).

#### Efeitos persistentes

Fixa a chave do host em `known_hosts` na pasta da VM. Pelo SSH em `127.0.0.1`, confere Debian 12 ou 13, instala `/usr/local/bin/setupvibe` da mesma versão do host, conferido por SHA-256, quando a versão difere, e roda `setupvibe remote init --user <login> --non-interactive --yes --json`. Grava `remote` em `vm.json`.

#### Permissões

O login precisa entrar por chave SSH e usar `sudo -n` no convidado. A chave do host nunca é aceita no primeiro uso.

#### Recusas e exit codes

Fora da Omarchy x64: `UNSUPPORTED_SYSTEM` (11). Convidado fora do Debian 12 ou 13 também sai com 11. `--user` ausente ou login inválido: `USAGE` (2). VM ou `ssh` ausente: `NOT_FOUND` (6). VM desligada ou com a mídia conectada: `CONFIG` (3). Chave do host ausente ou diferente da fixada, ou login e `sudo -n` recusados: `CREDENTIALS` (4). A edição Remote no convidado pode devolver `ROOT` (12), `SUDO_PASSWORD` (13), `NETWORK_OR_API` (5), `PERMISSION` (7), `PARTIAL` (10) e `INTERRUPTED` (130). Outra operação de virtualização em andamento: `LOCKED` (30). Códigos de saída `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `10`, `11`, `12`, `13`, `30`, `130`. Consulte a [tabela de códigos](exit-codes.md).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Depois da primeira vez, `--host-key` é opcional e precisa repetir a chave fixada. Só argumentos literais passam pelo transporte SSH.

#### Exemplos

```bash
{{bin}} qemu vm provision dev --user ana --host-key ~/dev-host.pub --dry-run   # plano com a chave do host
```

```bash
{{bin}} qemu vm provision dev --user ana --host-key ~/dev-host.pub   # primeira preparação
```

```bash
{{bin}} qemu vm provision dev --user ana   # repete com a chave já fixada
```

```bash
{{bin}} qemu vm provision dev --user ana --identity ~/.ssh/id_ed25519   # identidade local escolhida
```

```bash
{{bin}} qemu vm provision dev --user ana --json   # resultado em JSON
```

### `{{bin}} qemu vm remove`

Remova a definição de uma VM; o disco fica, salvo com `--delete-disk`.

#### Sintaxe

```bash
{{bin}} qemu vm remove <name> --confirm <name> [options]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | texto | – | sim | O | Nome da VM: até 40 letras, dígitos, hífens ou sublinhados. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--confirm` `<name>` | – | texto | – | sim | O | Nome exato da VM. |
| `--delete-disk` | – | flag | `false` | não | O | Apaga também o disco e a pasta da VM. |
| `--dry-run` | – | flag | `false` | não | O | Mostra o plano sem gravar nada. |

#### Saída

Com `--dry-run`, o texto mostra o plano numerado (`Plan for ... (dry run, nothing changed)`) e `data` traz `dryRun`, `provider`, `action`, `target` e `steps`, cada passo com `id`, `description` e `argv` quando há comando. Na execução, `data` traz `name`, `removed`, `diskPreserved` e `disk`.

#### Efeitos persistentes

Marca a definição como removida em `vm.json` e preserva o disco. Com `--delete-disk`, apaga `disk.qcow2`, `known_hosts`, `qemu.pid`, `vnc.sock`, `qmp.sock`, `vm.json` e a pasta.

#### Permissões

Nenhuma especial.

#### Recusas e exit codes

Fora da Omarchy x64: `UNSUPPORTED_SYSTEM` (11). `--confirm` ausente ou diferente do nome: `USAGE` (2). VM inexistente: `NOT_FOUND` (6). VM ligada, disco que não é qcow2 independente ou outros arquivos na pasta com `--delete-disk`: `CONFIG` (3). Outra operação de virtualização em andamento: `LOCKED` (30). Códigos de saída `0`, `1`, `2`, `3`, `6`, `11`, `30`. Consulte a [tabela de códigos](exit-codes.md).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Sem `--delete-disk`, `vm create` com o mesmo nome e os mesmos recursos restaura a definição.

#### Exemplos

```bash
{{bin}} qemu vm remove dev --confirm dev --dry-run   # plano preservando o disco
```

```bash
{{bin}} qemu vm remove dev --confirm dev   # remove e preserva o disco
```

```bash
{{bin}} qemu vm remove dev --confirm dev --delete-disk --dry-run   # plano apagando o disco
```

```bash
{{bin}} qemu vm remove dev --confirm dev --delete-disk   # apaga a VM inteira
```

```bash
{{bin}} qemu vm remove lab --confirm lab --json   # resultado em JSON
```

### `{{bin}} pack`

Consulte e gerencie o pack Promovaweb da Omarchy.

#### Sintaxe

```bash
{{bin}} pack <subcommand> [options]
```

#### Argumentos e options

Sem argumentos nem options próprios. As options globais continuam valendo.

#### Saída

Sem subcomando, mostra a ajuda do grupo.

#### Efeitos persistentes

Nenhum no grupo.

#### Permissões

Nenhuma no grupo.

#### Recusas e exit codes

Sem subcomando: `USAGE` (2). Com `--help`: 0. Códigos de saída `0`, `1`, `2`. Consulte a [tabela de códigos](exit-codes.md).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

O único pack é `promovaweb`, versão 1.1.0, com seis componentes. O pack grava arquivos; ativar tema, papel de parede e plugin fica com você.

#### Exemplos

```bash
{{bin}} pack --help   # subcomandos
```

```bash
{{bin}} pack list   # packs e componentes
```

```bash
{{bin}} pack show promovaweb   # arquivos, autoria e licença
```

```bash
{{bin}} pack install promovaweb --dry-run   # plano da instalação
```

```bash
{{bin}} pack remove promovaweb --dry-run   # plano da remoção
```

### `{{bin}} pack list`

Liste os packs e os componentes de cada um.

#### Sintaxe

```bash
{{bin}} pack list
```

#### Argumentos e options

Sem argumentos nem options próprios. As options globais continuam valendo.

#### Saída

Texto: `promovaweb 1.1.0 · shortcuts, portal, theme, wallpaper, plugin, tmux`. `data` é a lista de packs, com `id`, `version`, `author`, `license` e `components`.

#### Efeitos persistentes

Nenhum.

#### Permissões

Nenhuma.

#### Recusas e exit codes

Não tem recusa própria. Argumento a mais: `USAGE` (2). Códigos de saída `0`, `1`, `2`. Consulte a [tabela de códigos](exit-codes.md).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Lê só o manifesto embutido no binário; não confere o que está instalado. Para isso, use `pack install promovaweb --dry-run`.

#### Exemplos

```bash
{{bin}} pack list   # resumo
```

```bash
{{bin}} pack list --json   # manifesto no envelope
```

```bash
{{bin}} --json pack list   # option global antes
```

```bash
{{bin}} pack list | grep promovaweb   # linha do pack
```

```bash
{{bin}} pack list --json | jq '.data[0].components[].id'   # IDs dos componentes
```

### `{{bin}} pack show`

Consulte arquivos, dependências, autoria e licença de um pack.

#### Sintaxe

```bash
{{bin}} pack show <pack>
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `pack` | – | `promovaweb` | – | sim | O | Identificador do pack. |

#### Saída

Texto: o cabeçalho `promovaweb 1.1.0 · Promovaweb · GPL-3.0`, uma linha por componente com título, tipo, autoria, licença e dependência, os arquivos de origem e destino, a orientação de uso e o lembrete de ativação manual. `data` traz o manifesto, e cada componente traz `id`, `title`, `type`, `dependency`, `author`, `license`, `reference`, `usage`, `source`, `destination`, `sha256` e `files`.

| Componente | Tipo | Destino em `~` | Dependência |
| --- | --- | --- | --- |
| `shortcuts` | atalho de menu | `.local/share/applications/com.promovaweb.Omarchy.atalhos.desktop` | `omarchy-menu-keybindings` |
| `portal` | atalho de menu | `.local/share/applications/com.promovaweb.Omarchy.portal.desktop` | `omarchy-launch-webapp` |
| `theme` | tema Promovaweb Marinho | `.config/omarchy/themes/promovaweb-marinho/colors.toml` | `omarchy-theme-set` |
| `wallpaper` | papel de parede Brasil (MIT) | `.config/omarchy/backgrounds/promovaweb-marinho/brasil.webp` e `LICENSE-Brasil.txt` | `omarchy-theme-set` |
| `plugin` | relógio UTC na barra | `.config/omarchy/plugins/promovaweb.utc/Relogio.qml` e `manifest.json` | `omarchy-shell` |
| `tmux` | extensão do Tmux | `.local/share/setupvibe/tmux/paineis.conf` | `tmux` |

#### Efeitos persistentes

Nenhum.

#### Permissões

Nenhuma.

#### Recusas e exit codes

Pack diferente de `promovaweb`: `NOT_FOUND` (6). Sem o argumento: `USAGE` (2). Códigos de saída `0`, `1`, `2`, `6`. Consulte a [tabela de códigos](exit-codes.md).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

O papel de parede é de Massimo Della Rovere (emkcloud), sob MIT, e leva a licença junto; os demais componentes são da Promovaweb, sob GPL-3.0.

#### Exemplos

```bash
{{bin}} pack show promovaweb   # detalhes do pack
```

```bash
{{bin}} pack show promovaweb --json   # manifesto no envelope
```

```bash
{{bin}} --json pack show promovaweb   # option global antes
```

```bash
{{bin}} pack show promovaweb | grep requires   # dependências
```

```bash
{{bin}} pack show promovaweb --json | jq '.data.components[].destination'   # destinos
```

### `{{bin}} pack install`

Instale os componentes escolhidos do pack.

#### Sintaxe

```bash
{{bin}} pack install <pack> [options]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `pack` | – | `promovaweb` | – | sim | O | Identificador do pack. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--component` `<ids>` | – | texto | todos | não | O | IDs de componentes separados por vírgula: `shortcuts`, `portal`, `theme`, `wallpaper`, `plugin`, `tmux`. |
| `--dry-run` | – | flag | `false` | não | O | Mostra o plano e os conflitos antes de gravar. |
| `--backup-existing` | – | flag | `false` | não | O | Guarda no recibo e substitui um arquivo diferente no destino. |

#### Saída

Texto: uma linha por arquivo com componente, estágio, destino e dependência, a orientação de uso do componente em uso e, quando há bloqueio, `Selection blocked`. `data` traz `pack`, `version`, `action`, `home`, `dryRun`, `blocked` e `steps`, cada passo com `id`, `file`, `destination`, `dependency`, `available`, `stage`, `blocked`, `recover`, `local`, `installed`, `distributed` e `receipt`. `stage` vale `create`, `replace with backup`, `update`, `restore`, `delete`, `already installed`, `identical external file` ou `outside installed selection`; os estágios `collision`, `divergent`, `missing dependency` e `in use` bloqueiam a seleção inteira.

#### Efeitos persistentes

Grava cada arquivo com modo 0644 por arquivo temporário e renomeação atômica, cria pastas com 0700 e mantém um recibo por arquivo em `~/.setupvibe/omarchy/packs/promovaweb/<arquivo>.json` (0600), com a impressão digital do original e a cópia dele quando há `--backup-existing`.

#### Permissões

Só a pasta pessoal da conta, sem sudo. Exige `/usr/bin/flock` (util-linux).

#### Recusas e exit codes

Pack diferente de `promovaweb`: `NOT_FOUND` (6). Componente desconhecido: `USAGE` (2), com a lista dos disponíveis. Seleção bloqueada, recibo inválido, arquivo de tipo, tamanho ou permissão incompatível, componente de caminho que é link ou `flock` ausente: `CONFIG` (3). `XDG_CONFIG_HOME` ou `XDG_DATA_HOME` fora de `~/.config` e `~/.local/share`: `CONFIG` (3). Outra operação do pack nesta pasta pessoal: `LOCKED` (30). Sem permissão de escrita: `PERMISSION` (7). Disco cheio: `DISK_SPACE` (14). Códigos de saída `0`, `1`, `2`, `3`, `6`, `7`, `14`, `30`. Consulte a [tabela de códigos](exit-codes.md).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Qualquer bloqueio impede a seleção inteira, inclusive com `--dry-run`, que também sai com 3. Sem `--backup-existing`, arquivo diferente no destino é `collision`; arquivo idêntico fica como `identical external file`, sem recibo. `missing dependency` indica o programa da Omarchy fora do PATH. `in use` aparece quando o tema Promovaweb Marinho está ativo, quando o papel de parede Brasil está selecionado ou quando `~/.config/omarchy/shell.json` cita o plugin `promovaweb.utc`. Arquivos acima de 1 MiB, com mais de um hard link ou com bits especiais são recusados.

#### Exemplos

```bash
{{bin}} pack install promovaweb --dry-run   # plano e conflitos
```

```bash
{{bin}} pack install promovaweb   # instala os seis componentes
```

```bash
{{bin}} pack install promovaweb --component theme,wallpaper   # só tema e papel de parede
```

```bash
{{bin}} pack install promovaweb --component tmux --dry-run --json   # plano de um componente em JSON
```

```bash
{{bin}} pack install promovaweb --backup-existing   # substitui arquivos existentes com cópia
```

### `{{bin}} pack update`

Atualize os arquivos gerenciados que mantêm o conteúdo instalado.

#### Sintaxe

```bash
{{bin}} pack update <pack> [options]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `pack` | – | `promovaweb` | – | sim | O | Identificador do pack. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--component` `<ids>` | – | texto | todos | não | O | IDs de componentes separados por vírgula: `shortcuts`, `portal`, `theme`, `wallpaper`, `plugin`, `tmux`. |
| `--dry-run` | – | flag | `false` | não | O | Mostra o plano e os conflitos antes de gravar. |

#### Saída

Texto: uma linha por arquivo com componente, estágio, destino e dependência, a orientação de uso do componente em uso e, quando há bloqueio, `Selection blocked`. `data` traz `pack`, `version`, `action`, `home`, `dryRun`, `blocked` e `steps`, cada passo com `id`, `file`, `destination`, `dependency`, `available`, `stage`, `blocked`, `recover`, `local`, `installed`, `distributed` e `receipt`. `stage` vale `create`, `replace with backup`, `update`, `restore`, `delete`, `already installed`, `identical external file` ou `outside installed selection`; os estágios `collision`, `divergent`, `missing dependency` e `in use` bloqueiam a seleção inteira.

#### Efeitos persistentes

Substitui pelo conteúdo da versão do binário os arquivos cujo conteúdo e modo ainda batem com o recibo, e atualiza o recibo em `~/.setupvibe/omarchy/packs/promovaweb/<arquivo>.json`.

#### Permissões

Só a pasta pessoal da conta, sem sudo. Exige `/usr/bin/flock` (util-linux).

#### Recusas e exit codes

Pack diferente de `promovaweb`: `NOT_FOUND` (6). Componente desconhecido: `USAGE` (2), com a lista dos disponíveis. Seleção bloqueada, recibo inválido, arquivo de tipo, tamanho ou permissão incompatível, componente de caminho que é link ou `flock` ausente: `CONFIG` (3). `XDG_CONFIG_HOME` ou `XDG_DATA_HOME` fora de `~/.config` e `~/.local/share`: `CONFIG` (3). Outra operação do pack nesta pasta pessoal: `LOCKED` (30). Sem permissão de escrita: `PERMISSION` (7). Disco cheio: `DISK_SPACE` (14). Códigos de saída `0`, `1`, `2`, `3`, `6`, `7`, `14`, `30`. Consulte a [tabela de códigos](exit-codes.md).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Arquivo editado depois da instalação fica como `divergent` e bloqueia. Arquivo sem recibo fica como `outside installed selection`, sem mudança. `in use` aparece quando o tema Promovaweb Marinho está ativo, quando o papel de parede Brasil está selecionado ou quando `~/.config/omarchy/shell.json` cita o plugin `promovaweb.utc`.

#### Exemplos

```bash
{{bin}} pack update promovaweb --dry-run   # o que mudaria
```

```bash
{{bin}} pack update promovaweb   # atualiza os arquivos instalados
```

```bash
{{bin}} pack update promovaweb --component plugin   # só o plugin
```

```bash
{{bin}} pack update promovaweb --component theme,tmux --dry-run   # dois componentes
```

```bash
{{bin}} pack update promovaweb --json   # resultado em JSON
```

### `{{bin}} pack remove`

Remova os componentes escolhidos e restaure as cópias guardadas.

#### Sintaxe

```bash
{{bin}} pack remove <pack> [options]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `pack` | – | `promovaweb` | – | sim | O | Identificador do pack. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--component` `<ids>` | – | texto | todos | não | O | IDs de componentes separados por vírgula: `shortcuts`, `portal`, `theme`, `wallpaper`, `plugin`, `tmux`. |
| `--dry-run` | – | flag | `false` | não | O | Mostra o plano e os conflitos antes de gravar. |

#### Saída

Texto: uma linha por arquivo com componente, estágio, destino e dependência, a orientação de uso do componente em uso e, quando há bloqueio, `Selection blocked`. `data` traz `pack`, `version`, `action`, `home`, `dryRun`, `blocked` e `steps`, cada passo com `id`, `file`, `destination`, `dependency`, `available`, `stage`, `blocked`, `recover`, `local`, `installed`, `distributed` e `receipt`. `stage` vale `create`, `replace with backup`, `update`, `restore`, `delete`, `already installed`, `identical external file` ou `outside installed selection`; os estágios `collision`, `divergent`, `missing dependency` e `in use` bloqueiam a seleção inteira.

#### Efeitos persistentes

Restaura o original guardado no recibo (`restore`) ou apaga o arquivo (`delete`), em ordem inversa, apaga o recibo e remove a pasta exclusiva que o pack criou quando ela fica vazia.

#### Permissões

Só a pasta pessoal da conta, sem sudo. Exige `/usr/bin/flock` (util-linux).

#### Recusas e exit codes

Pack diferente de `promovaweb`: `NOT_FOUND` (6). Componente desconhecido: `USAGE` (2), com a lista dos disponíveis. Seleção bloqueada, recibo inválido, arquivo de tipo, tamanho ou permissão incompatível, componente de caminho que é link ou `flock` ausente: `CONFIG` (3). Outra operação do pack nesta pasta pessoal: `LOCKED` (30). Sem permissão de escrita: `PERMISSION` (7). Disco cheio: `DISK_SPACE` (14). Códigos de saída `0`, `1`, `2`, `3`, `6`, `7`, `14`, `30`. Consulte a [tabela de códigos](exit-codes.md).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Antes de remover, troque de tema e de papel de parede e rode `omarchy plugin disable promovaweb.utc`. `in use` aparece quando o tema Promovaweb Marinho está ativo, quando o papel de parede Brasil está selecionado ou quando `~/.config/omarchy/shell.json` cita o plugin `promovaweb.utc`. Arquivo editado depois da instalação fica como `divergent` e bloqueia. `XDG_CONFIG_HOME` e `XDG_DATA_HOME` não são conferidos na remoção.

#### Exemplos

```bash
{{bin}} pack remove promovaweb --dry-run   # plano da remoção
```

```bash
{{bin}} pack remove promovaweb   # remove tudo e restaura cópias
```

```bash
{{bin}} pack remove promovaweb --component tmux   # só a extensão do Tmux
```

```bash
{{bin}} pack remove promovaweb --component theme,wallpaper --dry-run   # tema e papel de parede
```

```bash
{{bin}} pack remove promovaweb --json   # resultado em JSON
```

### `{{bin}} user`

Administra usuários Linux nas edições Linux, Server, Omarchy e Remote.

#### Sintaxe

```bash
{{bin}} user <list|create|sudo|nopasswd>
```

#### Argumentos e options

Escolha o subcomando conforme a operação.

#### Saída

Consulte a saída de cada subcomando ou use `--json`.

#### Efeitos persistentes

A criação e a concessão alteram a máquina Linux.

#### Permissões

Qualquer usuário pode consultar a lista. Para criar usuários ou conceder permissões, use
sudo ou, no Server, root.

#### Recusas e exit codes

Um subcomando inválido retorna 2.

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

As operações se aplicam à máquina atual.

#### Exemplos

```bash
{{bin}} user --help
```

```bash
{{bin}} user list
```

```bash
{{bin}} user create ana --dry-run
```

```bash
{{bin}} user sudo ana --dry-run
```

```bash
{{bin}} user nopasswd ana --remove --dry-run
```

### `{{bin}} user list`

Lista os usuários que o Linux enumera, incluindo root, usuários de serviço e usuários
criados fora do SetupVibe.

#### Sintaxe

```bash
{{bin}} user list [name] [--json]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | texto | todas as contas | não | R, O, L, S | Nome da conta Linux. |

#### Saída

Cada linha contém nome, UID, GID, home e shell. O JSON traz `data.users`. Informe o nome exato para consultar uma ficha em `data.account`, com grupos, regras sudo e estado da senha. Campos restritos são omitidos quando indisponíveis.

#### Efeitos persistentes

A consulta é somente leitura.

#### Permissões

Qualquer usuário pode consultar.

#### Recusas e exit codes

Conta ausente retorna 6. Falha na consulta retorna 1. Plataforma incompatível retorna 11.

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

A enumeração segue as fontes NSS configuradas para `getent passwd`.

#### Exemplos

```bash
{{bin}} user list
```

```bash
{{bin}} user list --help
```

```bash
{{bin}} user list --json
```

```bash
{{bin}} user list --json | jq '.data.users | length'
```

```bash
{{bin}} user list ana --json
```

### `{{bin}} user create`

Cria um usuário Linux sem sudo por padrão.

#### Sintaxe

```bash
{{bin}} user create [name] [--sudo] [--nopasswd] [--ssh-key <key-or-file>] [--password-stdin] [--dry-run]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | texto | prompt em TTY | fora do prompt | R, O, L, S | Nome da conta Linux. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--ssh-key` `<key-or-file>` | – | texto | – | não | R, O, L, S | Lê a chave pública OpenSSH como texto ou de um arquivo. |
| `--sudo` | – | flag | `false` | não | R, O, L, S | Concede sudo com senha. |
| `--nopasswd` | – | flag | `false` | não | R, O, L, S | Concede sudo sem senha. |
| `--password-stdin` | – | flag | `false` | não | R, O, L, S | Lê do pipe uma linha com a senha local da nova conta. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano antes da execução. |

#### Saída

O plano mostra os comandos. A execução informa o resultado e o caminho do log.

#### Efeitos persistentes

Cria o usuário e seu diretório pessoal. Com `--ssh-key`, instala a chave pública. As
modalidades administrativas atribuem o grupo `sudo` ou `wheel` no Omarchy. O primeiro
administrador pode ser registrado como usuário de trabalho.

#### Permissões

Qualquer usuário pode consultar a lista. Para criar usuários ou conceder permissões, use
sudo ou, no Server, root.

#### Recusas e exit codes

Argumentos inválidos retornam 2, falha de etapa retorna 10, plataforma incompatível
retorna 11 e falha de autenticação do operador retorna 13.

Cancelar a leitura da senha com Ctrl+C retorna 130.

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Scripts que dependiam do sudo
automático precisam passar `--sudo`. Para um usuário existente, use `user sudo`.

Uma conta nova requer um diretório pessoal livre e um nome sem regra sudo anterior do SetupVibe.

#### Exemplos

```bash
{{bin}} user create ana
```

```bash
{{bin}} user create ana --sudo
```

```bash
{{bin}} user create deploy --nopasswd
```

```bash
{{bin}} user create deploy --sudo --ssh-key ~/.ssh/id_ed25519.pub
```

```bash
{{bin}} user create ana --dry-run --json
```

### `{{bin}} user sudo`

Concede sudo a um usuário Linux existente.

#### Sintaxe

```bash
{{bin}} user sudo <name> [--nopasswd] [--dry-run]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | texto | – | sim | R, O, L, S | Nome da conta Linux. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--nopasswd` | – | flag | `false` | não | R, O, L, S | Concede sudo sem senha. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano antes da execução. |

#### Saída

Mostra o plano ou o resultado de cada etapa.

#### Efeitos persistentes

Acrescenta o usuário ao grupo administrativo. O modo comum remove a regra sem senha do
SetupVibe. O modo sem senha instala a regra depois que `visudo` a valida.

#### Permissões

Qualquer usuário pode consultar a lista. Para criar usuários ou conceder permissões, use
sudo ou, no Server, root.

#### Recusas e exit codes

Argumentos inválidos retornam 2, falha de etapa retorna 10, plataforma incompatível
retorna 11 e falha de autenticação do operador retorna 13.

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Abra uma nova sessão para carregar os grupos do usuário. Regras de sudo externas continuam valendo.

#### Exemplos

```bash
{{bin}} user sudo ana
```

```bash
{{bin}} user sudo deploy --nopasswd
```

```bash
{{bin}} user sudo ana --dry-run
```

```bash
{{bin}} user sudo deploy --nopasswd --dry-run
```

```bash
{{bin}} user sudo ana --dry-run --json
```

### `{{bin}} user nopasswd`

Acrescenta ou remove a regra de sudo sem senha do SetupVibe para um usuário.

#### Sintaxe

```bash
{{bin}} user nopasswd <name> [--remove] [--dry-run]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | texto | – | sim | R, O, L, S | Nome da conta Linux. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--remove` | – | flag | `false` | não | R, O, L, S | Retira a regra de sudo sem senha criada pelo SetupVibe. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano antes da execução. |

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

Nome de conta inválido: `USAGE` (2). Sistema fora do Linux suportado: `UNSUPPORTED_SYSTEM` (11).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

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

Aceita somente as opções globais.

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

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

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

Aceita somente as opções globais.

Sem subcomando, a ajuda sai com código 2. Com `--json`, o help vem em `data.help`.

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

Arquivo removido durante o acesso: `NOT_FOUND` (6).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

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

Aceita somente as opções globais.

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

Arquivo removido durante o acesso: `NOT_FOUND` (6).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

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

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `key` | – | texto | – | sim | R, M, W, WS, O, L, S | Chave de preferência em notação de ponto, como `output.format`. |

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

Arquivo removido durante o acesso: `NOT_FOUND` (6).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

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
{{bin}} config get missing.key; echo "exit=$?"         # confirma o exit code 3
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

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `key` | – | texto | – | sim | R, M, W, WS, O, L, S | Chave de preferência em notação de ponto, como `output.format`. |
| `value` | – | texto | – | sim | R, M, W, WS, O, L, S | Valor como texto. Para booleanos, use `true/false`, `yes/no`, `1/0` ou `on/off`. |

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

Arquivo removido durante o acesso: `NOT_FOUND` (6).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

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
{{bin}} config set my.key value --json        # chave fora do schema, gravada como texto
```

### `{{bin}} config unset`

Remove uma chave do arquivo. A chave volta ao padrão, quando existe.

#### Sintaxe

```bash
{{bin}} config unset <key> [--json]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `key` | – | texto | – | sim | R, M, W, WS, O, L, S | Chave de preferência em notação de ponto, como `output.format`. |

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

Arquivo removido durante o acesso: `NOT_FOUND` (6).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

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
{{bin}} config unset my.key; echo "exit=$?"        # chave ausente também retorna 0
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

Aceita somente as opções globais.

#### Saída

Texto: tabela com `Directory`, `settings.json`, `credentials.json`
e `master.key`. `data` traz `base`, `settings`, `credentials` e `masterKey`.

#### Efeitos persistentes

Nenhum. Não cria a pasta.

#### Permissões

Nenhuma.

#### Recusas e exit codes

Nenhuma recusa prevista.

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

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

Aceita somente as opções globais.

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

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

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

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `file` | – | texto | stdout | não | R, M, W, O, L, S | Caminho do arquivo de respostas exportado. |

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

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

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

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `file` | – | texto | – | sim | R, M, W, O, L, S | Caminho do arquivo de respostas exportado. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--dry-run` | – | flag | `false` | não | R, M, W, O, L, S | Mostra o plano antes da execução. |
| `--confirm-security` | – | flag | `false` | não | R, M, W, O, L, S (efeito em S) | Confirma as alterações de firewall e SSH do Server quando há sessão gráfica. |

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

Um sistema sem suporte retorna 11.

JSON inválido ou arquivo com segredo: `USAGE` (2).
Sem init: `CONFIG` (3). Etapa com falha: `PARTIAL` (10). Sudo com senha:
`SUDO_PASSWORD` (13).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

O arquivo precisa vir de `config export`; campos com
`tailscaleAuthKey`, `ghToken`, `token` ou `swarmToken` são recusados.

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

Aceita somente as opções globais.

O alias `cred` tem o mesmo efeito. Sem subcomando, a ajuda sai com código 2. Com `--json`, o help vem em `data.help`.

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

Arquivo removido durante o acesso: `NOT_FOUND` (6).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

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

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | texto | – | sim | R, M, W, WS, O, L, S | Nome da credencial. Use minúsculas, números, ponto, hífen e sublinhado. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--stdin` | – | flag | `false` | não | R, M, W, WS, O, L, S | Lê o valor da primeira linha de stdin, inclusive em um terminal interativo. |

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

Se um arquivo desaparecer durante o acesso, o comando pode retornar 6.Uma falha ao preparar a pasta do cofre pode retornar 3.

Nome inválido: `USAGE` (2). Valor vazio no stdin: `USAGE` (2). Ctrl+C:
`INTERRUPTED` (130). Falha de chave ou de cofre: `CREDENTIALS` (4). Falha de
escrita: `PERMISSION` (7).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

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

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | texto | – | sim | R, M, W, WS, O, L, S | Nome da credencial. Use minúsculas, números, ponto, hífen e sublinhado. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--reveal` | – | flag | `false` | não | R, M, W, WS, O, L, S | Mostra o valor completo. O JSON usa o campo `value`. |

#### Saída

Sem `--reveal`, texto com a máscara e `data` com `name`, `masked` e
`length`. Com `--reveal`, texto com o valor e `data` com `name` e `value`.

#### Efeitos persistentes

Nenhum.

#### Permissões

Nenhuma, mas o valor completo aparece no terminal e no
histórico de saída.

#### Recusas e exit codes

Se um arquivo desaparecer durante o acesso, o comando pode retornar 6.

Nome inválido: `USAGE` (2). Credencial ausente:
`CREDENTIALS` (4). Cofre ilegível: `CREDENTIALS` (4).

Leitura negada no sistema de arquivos: `PERMISSION` (7). Ctrl+C durante a execução: `INTERRUPTED` (130).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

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
{{bin}} credentials get missing.credential; echo "exit=$?"   # confirma o exit code 4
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

Aceita somente as opções globais.

O alias `ls` tem o mesmo efeito.

#### Saída

Texto: um nome por linha, ou o aviso de cofre vazio. `data` traz
`count` e `names`.

#### Efeitos persistentes

Nenhum.

#### Permissões

Nenhuma.

#### Recusas e exit codes

Se um arquivo desaparecer durante o acesso, o comando pode retornar 6.

Cofre ilegível: `CREDENTIALS` (4).

Leitura negada no sistema de arquivos: `PERMISSION` (7). Ctrl+C durante a execução: `INTERRUPTED` (130).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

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

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | texto | – | sim | R, M, W, WS, O, L, S | Nome da credencial. Use minúsculas, números, ponto, hífen e sublinhado. |

O alias `rm` tem o mesmo efeito.

#### Saída

Texto: confirmação ou aviso de que a credencial não existia.
`data` traz `name` e `removed`.

#### Efeitos persistentes

Reescreve `credentials.json` sem a credencial.

#### Permissões

Nenhuma além da escrita no cofre.

#### Recusas e exit codes

Se um arquivo desaparecer durante o acesso, o comando pode retornar 6.Uma falha ao preparar a pasta do cofre pode retornar 3.

Nome inválido: `USAGE` (2). Falha de cofre:
`CREDENTIALS` (4). Falha de escrita: `PERMISSION` (7).

Ctrl+C durante a execução: `INTERRUPTED` (130).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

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
{{bin}} credentials remove old.key; echo "exit=$?"        # nome ausente retorna 0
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

Aceita somente as opções globais.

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

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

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

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--yes` | `-y` | flag | `false` | sem confirmação interativa | R, M, W, WS, O, L, S | Confirma a operação sem perguntar. |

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

Se um arquivo desaparecer durante o acesso, o comando pode retornar 6.

Resposta negativa ou sem `--yes` fora de terminal:
`INTERRUPTED` (130). Falha de escrita: `PERMISSION` (7).

Cofre ilegível: `CREDENTIALS` (4).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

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

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--from-env` | – | flag | `false` | não | R, M, W, WS, O, L, S | Usa os 64 dígitos hexadecimais de `SETUPVIBE_MASTER_KEY` como nova chave e lê a atual de `master.key`. |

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

Se um arquivo desaparecer durante o acesso, o comando pode retornar 6.

Cofre inexistente: `CREDENTIALS` (4). Variável
ausente ou fora do formato: `CREDENTIALS` (4). Falha de escrita:
`PERMISSION` (7).

Ctrl+C durante a execução: `INTERRUPTED` (130).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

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

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--list` | – | flag | `false` | não | R, M, W, WS, O, L, S | Lista as ferramentas, os recursos e os prompts e encerra. |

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

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--dry-run` | – | flag | `false` | não | R, M, W, WS, O, L, S | Mostra o plano antes da execução. |

#### Saída

Texto: cada agente configurado, os pulados e o caminho do log.
`data` traz `dryRun`, `skipped` e `steps` no plano; `log` e `results` na execução.

#### Efeitos persistentes

No Claude Code, `claude mcp add --scope user`. No
Codex, `codex mcp add`. No OpenCode, o bloco `mcp.setupvibe` em
`~/.config/opencode/opencode.json`, com backup em `.setupvibe.bak` antes da
primeira alteração. O restante do arquivo é preservado.

O comando registrado é este executável seguido da edição ativa e de `mcp`, como `setupvibe omarchy mcp`; assim o agente usa esta edição mesmo sem edição salva.

#### Permissões

Nenhuma além da escrita nos arquivos dos agentes. Não exige
TTY.

#### Recusas e exit codes

Etapa com falha: `PARTIAL` (10).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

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

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `topic` | – | `cli`, `tui`, `mcp`, `config`, `exit-codes`, `troubleshooting`, `migration`, `inventory`, `reference` | todos | não | R, M, W, WS, O, L, S | Tópico da documentação embutida. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--lang` `<language>` | – | `pt-BR`, `en` | `SETUPVIBE_LANG` / locale | não | R, M, W, WS, O, L, S | Seleciona o idioma dos manuais. |

Topics: `cli`, `tui`, `mcp`, `config`, `exit-codes`, `troubleshooting`, `migration`, `inventory`, `reference`.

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

##### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--fix` | – | flag | `false` | não | R, M, W, O, L, S | Aplica as correções automáticas e lista os ajustes que exigem intervenção. |
| `--repair-windows` | – | flag | `false` | não | R, W, O, L, S (executa no Windows) | Executa o reparo do Windows em PowerShell elevado. |
| `--dry-run` | – | flag | `false` | não | R, M, W, O, L, S | Mostra as etapas de `--fix` ou `--repair-windows` sem aplicá-las. |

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

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

O doctor não cria arquivos nem mostra segredos sem `--fix`. TTY
ausente e arquivos ainda não criados geram `warn`, não `fail`. Ele aponta
containers que publicam porta em todas as interfaces, item resolvido por outro
gerenciador e reinício pendente. Não corrige item com falha; isso é
`install --force`.

Use `doctor --fix --dry-run` para conferir os reparos. Na saída JSON, `data.steps` lista as ações previstas.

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

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `shell` | – | `bash`, `zsh`, `fish`, `powershell` | – | sim | R, M, W, WS, O, L, S | Shell que vai carregar o script. |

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
