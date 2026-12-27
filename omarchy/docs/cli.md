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
setupvibe edition set <edition> [options]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `edition` | – | `remote`, `macos`, `windows`, `wsl`, `omarchy`, `linux`, `server` | – | sim | R, M, W, WS, O, L, S | Edição usada pela TUI e pelos comandos sem prefixo. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--dry-run` | – | flag | `false` | não | R, M, W, WS, O, L, S | Mostra o que mudaria sem gravar nada. |

Com `--dry-run`, o comando aplica as mesmas recusas, responde `data.dryRun: true` e não grava o arquivo.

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

```bash
setupvibe edition set server --dry-run --json
```

### `{{bin}} tui`

Abre a interface de terminal no Início, com um cartão por módulo: Inventory,
User, Doctor, Logs, Tailscale, Sistema, About e QEMU.

#### Sintaxe

```bash
{{bin}} tui [--tab <tab>]
```

#### Argumentos e options

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--tab` `<tab>` | – | `overview`, `inventory`, `user`, `doctor`, `logs`, `tailscale`, `machine`, `about`, `qemu`, `proxmox`, `docker`, `service` | `tui.initialTab` / `overview` | não | R, M, W, WS, O, L, S | Abre a TUI no módulo escolhido. |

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
{{bin}} tui --tab machine   # começa no módulo Sistema, com CPU, memória, discos e rede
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
`cache` ou `offline`). A consulta usa o canal de `config set channel`; sem canal gravado, uma versão de pré-lançamento (como `2.0.0-dev.64`) consulta o canal `beta` e uma versão final, o `stable`, para não apontar uma versão mais velha que a instalada (spec 0043).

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

A categoria `promovaweb` traz `clickupfy` 1.2.0, `designfy` 0.2.5, `discordfy` 0.1.5, `inboundfy` 1.0.0, `pagespeedfy` 1.0.3, `specsfy` 0.41.4, `astrofy` 0.14.8, `ebookfy` 0.6.0, `mvpfy` 0.7.6, `stacksfy` 0.2.5, cada um pelo mise como `npm:@promovaweb/<id>[allow_low_downloads=true,trust_policy_excludes=@promovaweb/<id>@<versão>]@<versão>` (mesma especificação com opções em `install`, `update`, `check` e `remove`, evitando o estado `missing` no `mise ls`) e com o item `node` como dependência. `brandfy`, `companify`, `termfy` e `herdrfy` saem pelo `skill install`.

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

### `{{bin}} show`

Mostra a ficha de um item do inventário: descrição longa, versões, data de instalação, método, programa, links, relações e pacotes.

#### Sintaxe

```bash
{{bin}} show <item> [--json]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Tipo | Obrigatório | Descrição |
| --- | --- | --- | --- |
| `<item>` | texto | sim | Id do item no inventário da edição, como em `{{bin}} list`. |

##### Opções

Só as opções globais, como `--json`.

#### Saída

Texto: o nome e a descrição longa, uma tabela com status, versão fixada, versão instalada, data de instalação, método, programa, site e documentação, e as seções Depende de, Usado por, Pacotes e Comando.
`data` traz `system` e `item`, com `id`, `name`, `category`, `categoryName`, `description`, `details`, `homepage`, `docs` quando existe, `status`, `method`, `version`, `versionPolicy`, `installed`, `elsewhere`, `installedAt`, `installedAtSource` (`selection`, `log` ou `null`), `binary`, `requires`, `requiredBy`, `bundles`, `actions` e `command`.

#### Efeitos persistentes

Nenhum. Lê o inventário, `selection.json` e os logs de execução; não instala nem remove.

#### Permissões

Nenhuma. Não exige init.

#### Recusas e exit codes

Item fora do inventário da edição: `NOT_FOUND` (6), com a sugestão de `{{bin}} list`.

Sistema sem suporte: `UNSUPPORTED_SYSTEM` (11).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

A data de instalação vem do registro de `selection.json`; sem ele, do último evento bem-sucedido do item nos logs; sem os dois, aparece como não registrada. `binary` é o caminho do programa no `PATH`, procurado também nas pastas do mise e em `~/.local/bin`; item de configuração ou sem programa próprio devolve `null`. O método aparece com a versão resolvida, como `mise php@8.6.0`; itens `preinstalled`, como o `node` da Omarchy, mostram o programa encontrado no `PATH`.

#### Exemplos

```bash
{{bin}} show docker   # a ficha completa do item
```

```bash
{{bin}} show node --json   # a ficha em JSON para scripts
```

```bash
{{bin}} show jq   # versões, método e caminho do programa
```

```bash
{{bin}} show claude-code   # o que depende do item e os pacotes que o trazem
```

```bash
{{bin}} show neovim --json   # o campo `installedAt` em JSON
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

Na Omarchy, os itens da categoria `promovaweb` e o `pnpm` ganham um link em
`~/.local/bin` apontando para o mise do SetupVibe (`~/.setupvibe/omarchy/mise`)
sempre; com `omarchy.exposePhp` ligada (padrão), `php` e `composer` são
ligados a partir da pasta do PHP do SetupVibe, e `laravel-installer` liga
`laravel` a partir do Laravel CLI no mise isolado do SetupVibe (substituindo
eventual link antigo para o `vendor/bin` do Composer). Um arquivo comum em
`~/.local/bin` nunca é sobrescrito: o passo avisa e mantém o arquivo.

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

Na Omarchy, depois de mudar `omarchy.exposePhp`, rode `{{bin}} install php` e
`{{bin}} install laravel-installer` para refazer ou deixar de criar os links
em `~/.local/bin`.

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

```bash
{{bin}} install composer laravel-installer pnpm --dry-run   # itens do kit Laravel da Omarchy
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
Pacotes nativos só saem com `--include-native`. Na Omarchy, também apaga o
link em `~/.local/bin` que aponta para `~/.setupvibe/omarchy/mise` e o link
`laravel` que aponta para o diretório global do Composer.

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
{{bin}} update [items...] [--dry-run] [--verbose] [--cache-dir <dir>] [--ca-file <file>]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `items` | – | texto, um ou mais | todos os itens desatualizados | não | R, M, W, O, L, S | IDs dos itens a atualizar; sem eles, atualiza todos os selecionados cuja versão fixada mudou. Um ID já em dia ou fora da seleção é informado e ignorado. A TUI e a web usam esta forma com os itens marcados. |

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

Nenhum, além do status em `selection.json`: o item verificado que volta a
passar muda de `fail` para `ok`, e o resto do arquivo fica como está. Fora
isso, só executa os comandos de verificação.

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

### `{{bin}} bundle`

Agrupa os pacotes de instalação: grupos nomeados de itens do inventário, como
`base`, `laravel` ou `ai`, que se instalam juntos. `list` mostra os
pacotes da edição, `show` mostra os itens de um pacote e `install` instala
o que falta.

#### Sintaxe

```bash
{{bin}} bundle <list|show|install> [options]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

Nenhuma.

Sem subcomando, a ajuda sai com código 2. Com `--json`, o help vem em `data.help`.

#### Saída

Depende do subcommand. Consulte as seções `bundle list`, `bundle show` e
`bundle install`.

#### Efeitos persistentes

Só `bundle install` muda a máquina, pelo mesmo caminho de `install`.

#### Permissões

As de `install` quando instala; nenhuma para ler.

#### Recusas e exit codes

Subcommand inválido: `USAGE` (2). Sistema sem suporte: `UNSUPPORTED_SYSTEM` (11).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Os pacotes vêm do catálogo embutido no binário. Cada edição
mostra só os pacotes e os itens que ela instala; Windows e WSL não têm pacotes.

#### Exemplos

```bash
{{bin}} bundle list   # mostra os pacotes e o progresso de cada um
```

```bash
{{bin}} bundle show laravel   # lista os itens do pacote Laravel
```

```bash
{{bin}} bundle install laravel --dry-run   # mostra o plano do que falta
```

```bash
{{bin}} bundle install ai --exclude kimi,hermes   # instala o pacote de IA sem dois itens
```

```bash
{{bin}} bundle list --json | jq -r '.data.bundles[] | select(.state!="complete") | .id'   # pacotes incompletos
```

### `{{bin}} bundle list`

Mostra os pacotes de instalação da edição com o progresso de cada um.

#### Sintaxe

```bash
{{bin}} bundle list [--json]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

Nenhuma.

#### Saída

Texto: uma linha por pacote, com o símbolo do estado, o id, o nome, a
contagem instalados/total, a palavra do estado e o que falta. `data.bundles`
traz, por pacote, `id`, `name`, `description`, `icon`, `total`,
`done`, `missing`, `outdated`, `failed` e `state` (`complete`,
`partial`, `missing`, `attention` ou `unavailable`).

#### Efeitos persistentes

Nenhum. Lê o inventário e a seleção.

#### Permissões

Nenhuma.

#### Recusas e exit codes

Sistema sem suporte: `UNSUPPORTED_SYSTEM` (11).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

A contagem segue o inventário: itens de outro gerenciador ou do sistema contam
como instalados; itens que a edição não instala neste sistema ficam fora do total.

#### Exemplos

```bash
{{bin}} bundle list   # mostra todos os pacotes da edição
```

```bash
{{bin}} bundle list --json   # entrega os pacotes em JSON
```

```bash
{{bin}} bundle list --json | jq '.data.bundles[] | {id, done, total}'   # só o progresso
```

```bash
{{bin}} bundle list --json | jq -r '.data.bundles[] | select(.state=="attention") | .id'   # pacotes com pendência
```

```bash
{{bin}} bundle list | grep -v "✓"   # esconde os pacotes completos
```

### `{{bin}} bundle show`

Mostra os itens de um pacote, na ordem do pacote, com o status de cada um.

#### Sintaxe

```bash
{{bin}} bundle show <id> [--json]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | – | texto | – | sim | R, M, O, L, S | Id do pacote, como `bundle list` mostra. |

##### Opções

Nenhuma.

#### Saída

Texto: o nome, a contagem e o estado, a descrição e uma linha por item com o
status e a versão fixada. `data.bundle` traz os campos de `bundle list` e
`items`, com `id`, `name`, `status`, `version`, `installed` e `method`.

#### Efeitos persistentes

Nenhum.

#### Permissões

Nenhuma.

#### Recusas e exit codes

Pacote desconhecido nesta edição: `NOT_FOUND` (6), com a lista dos pacotes
aceitos em `data.accepted`. Sistema sem suporte: `UNSUPPORTED_SYSTEM` (11).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Mostra só os itens que a edição instala neste sistema. Na Omarchy, o pacote
`laravel` mostra os seis itens: `php-build-deps`, `php`, `composer`,
`laravel-installer`, `node` e `pnpm`. O texto do pacote é o da edição.

#### Exemplos

```bash
{{bin}} bundle show laravel   # itens do pacote Laravel
```

```bash
{{bin}} bundle show ai --json   # o pacote de IA em JSON
```

```bash
{{bin}} bundle show base --json | jq -r '.data.bundle.missing[]'   # o que falta na base
```

```bash
{{bin}} bundle show devops --json | jq '.data.bundle.items[] | {id, status}'   # status por item
```

```bash
{{bin}} bundle show documents   # itens de conversão de documentos
```

### `{{bin}} bundle install`

Instala os itens de um pacote que ainda faltam, pelo `install` do inventário.

#### Sintaxe

```bash
{{bin}} bundle install <id> [--exclude <items>] [options]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | – | texto | – | sim | R, M, O, L, S | Id do pacote, como `bundle list` mostra. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão¹ | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--exclude` `<items>` | – | texto (separado por vírgulas) | – | não | R, M, O, L, S | Itens do pacote que ficam de fora. |
| `--force` | – | flag | `false` | não | R, M, O, L, S | Reinstala itens que já passaram na verificação. |
| `--dry-run` | – | flag | `false` | não | R, M, O, L, S | Mostra o plano antes da execução. |
| `--confirm-security` | – | flag | `false` | não | R, M, O, L, S | Confirma as alterações de firewall e SSH do pacote Segurança. |
| `--verbose` | – | flag | `SETUPVIBE_VERBOSE` | não | R, M, O, L, S | Exibe a saída completa das etapas. |
| `--cache-dir` `<dir>` | – | texto | `SETUPVIBE_CACHE_DIR` / `network.cacheDir` | não | R, M, O, L, S | Reutiliza downloads do diretório indicado. |
| `--ca-file` `<file>` | – | texto | `SETUPVIBE_CA_FILE` / `network.caFile` | não | R, M, O, L, S | Carrega o arquivo PEM de certificados adicionais. |

#### Saída

A mesma de `install`, com `data.bundle`: `id`, `name`, `targets` (os
itens enviados ao install), `excluded` e `state`. Pacote completo responde
`✓ <nome> is complete: nothing to install.` e sai com 0.

#### Efeitos persistentes

Os de `install`: instala pelo método de cada item e atualiza
`selection.json`.

#### Permissões

As de `install`: sudo quando o método exige e confirmação do módulo de
segurança. Exige init concluído.

#### Recusas e exit codes

Sem init: `CONFIG` (3). Item de `--exclude` fora do pacote: `USAGE` (2).
Pacote desconhecido: `NOT_FOUND` (6). Etapa ou verificação com falha:
`PARTIAL` (10). Sistema sem suporte: `UNSUPPORTED_SYSTEM` (11). Sudo com
senha: `SUDO_PASSWORD` (13). Confirmação recusada ou Ctrl+C:
`INTERRUPTED` (130).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Só os itens faltantes vão ao install; os instalados e os desatualizados ficam
para `update`. Dependências de um item entram mesmo quando outro item foi
tirado com `--exclude`. Não colide com `omarchy-pack`, que instala os
pacotes da Omarchy.

#### Exemplos

```bash
{{bin}} bundle install laravel   # instala o pacote Laravel (só o que ainda não está instalado)
```

```bash
{{bin}} bundle install go --dry-run   # mostra o plano sem instalar
```

```bash
{{bin}} bundle install ai --exclude kimi,hermes   # tira dois itens do pacote
```

```bash
{{bin}} bundle install base --force   # reinstala o pacote base inteiro
```

```bash
{{bin}} bundle install devops --dry-run --json | jq '.data.bundle.targets'   # itens que entrariam
```

### `{{bin}} languages`

Escolhe a versão das linguagens que o mise instala (Node.js, Python, Go, Ruby, PHP, Rust, .NET e as demais da categoria de linguagens). `list` mostra a escolha de cada uma, `versions` mostra as linhas que o mise conhece e `set` grava a escolha (spec 0077).

#### Sintaxe

```bash
{{bin}} languages <list|versions|set> [options]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

Nenhuma.

Sem subcomando, a ajuda sai com código 2. Com `--json`, o help vem em `data.help`.

#### Saída

Depende do subcommand. Consulte as seções `languages list`, `languages versions` e `languages set`.

#### Efeitos persistentes

Só `languages set` grava, e só em `settings.json`. Nada é instalado: `install` ou `update` do item traz a versão escolhida.

#### Permissões

Nenhuma.

#### Recusas e exit codes

Subcommand inválido: `USAGE` (2). Sistema sem suporte: `UNSUPPORTED_SYSTEM` (11).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

A escolha vale por edição. Só a escolha `recommended` mantém a versão fixada e testada no inventário; `latest`, uma linha ou uma versão exata instalam uma versão sem hash fixado, e o plano avisa.

#### Exemplos

```bash
{{bin}} languages list   # mostra a escolha de cada linguagem
```

```bash
{{bin}} languages versions node   # linhas estáveis do Node.js que o mise conhece
```

```bash
{{bin}} languages set node line:22   # fica na linha 22 do Node.js
```

```bash
{{bin}} languages set python exact:3.12.7   # fixa uma versão exata do Python
```

```bash
{{bin}} languages set node recommended   # volta à versão fixada no inventário
```

### `{{bin}} languages list`

Mostra cada linguagem instalada pelo mise com a escolha de versão, a versão recomendada do inventário e a versão que esta máquina tem ou vai receber.

#### Sintaxe

```bash
{{bin}} languages list [--json]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

Nenhuma.

#### Saída

Texto: uma linha por linguagem, com o id, a escolha, a versão efetiva, a recomendada e o aviso `no pinned hash` quando a escolha não é `recommended`. `data.languages` traz, por linguagem, `id`, `name`, `tool`, `choice`, `policy`, `value`, `recommended`, `effective`, `installed` e `pinned`.

#### Efeitos persistentes

Nenhum. Lê o inventário, a seleção e o `settings.json`.

#### Permissões

Nenhuma.

#### Recusas e exit codes

Sistema sem suporte: `UNSUPPORTED_SYSTEM` (11).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Não consulta a rede: com `latest` ou uma linha ainda não instalada, `effective` mostra `latest` ou a linha, e a versão aparece depois do `install`.

#### Exemplos

```bash
{{bin}} languages list   # todas as linguagens com a escolha
```

```bash
{{bin}} languages list --json   # as mesmas linhas em JSON
```

```bash
{{bin}} languages list --json | jq -r '.data.languages[] | select(.pinned|not) | .id'   # escolhas sem hash fixado
```

```bash
{{bin}} languages list --json | jq '.data.languages[] | {id, choice, effective}'   # só a escolha e a versão
```

```bash
{{bin}} languages list | grep node   # só o Node.js
```

### `{{bin}} languages versions`

Mostra as linhas estáveis que o mise conhece para uma linguagem, da mais nova para a mais antiga, cada uma com o patch mais novo.

#### Sintaxe

```bash
{{bin}} languages versions <item> [--limit <n>] [--json]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Obrigatório | Descrição |
| --- | --- | --- |
| `item` | sim | Id da linguagem, como `languages list` mostra. |

##### Opções

| Opção | Padrão | Descrição |
| --- | --- | --- |
| `--limit <n>` | 12 | Quantas linhas mostrar. |

#### Saída

Texto: o nome, a ferramenta do mise e a versão recomendada, depois uma linha `line:<linha>` com o patch mais novo. `data` traz `id`, `tool`, `recommended` e `lines`, cada uma com `line` e `latest`.

#### Efeitos persistentes

Nenhum.

#### Permissões

Nenhuma. Roda o `mise ls-remote` do SetupVibe.

#### Recusas e exit codes

Item que não é linguagem instalada pelo mise: `NOT_FOUND` (6). Falha do mise ou da rede: `NETWORK_OR_API` (5). Sistema sem suporte: `UNSUPPORTED_SYSTEM` (11).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Precisa de rede. Versões com letras ou traço (rc, beta, alpha, nightly) ficam fora. O Node.js e o .NET agrupam pela versão maior (`22`, `10`); as outras, por maior.menor (`3.12`).

#### Exemplos

```bash
{{bin}} languages versions node   # linhas do Node.js
```

```bash
{{bin}} languages versions python --limit 5   # as cinco linhas mais novas do Python
```

```bash
{{bin}} languages versions dotnet   # linhas do SDK do .NET
```

```bash
{{bin}} languages versions go --json | jq -r '.data.lines[0].latest'   # o Go mais novo
```

```bash
{{bin}} languages versions ruby --json | jq -r '.data.lines[].line'   # só os nomes das linhas
```

### `{{bin}} languages set`

Grava a escolha de versão de uma linguagem: `recommended`, `latest`, uma linha (`line:22`, `line:3.12`) ou uma versão exata (`exact:3.12.7`). Não instala nada; o resultado diz o `install` ou o `update` que traz a versão.

#### Sintaxe

```bash
{{bin}} languages set <item> <choice> [--json]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Obrigatório | Descrição |
| --- | --- | --- |
| `item` | sim | Id da linguagem, como `languages list` mostra. |
| `choice` | sim | `recommended`, `latest`, `line:<linha>` ou `exact:<versão>`. |

##### Opções

Nenhuma.

#### Saída

Texto: a escolha, a versão que ela resolve e o próximo comando. `data` traz `id`, `choice`, `version`, `recommended`, `pinned`, `settings` (o arquivo gravado), `installed` e `next`.

#### Efeitos persistentes

Grava `languages.<edição>.<item>` em `settings.json`. `recommended` apaga a chave.

#### Permissões

Nenhuma.

#### Recusas e exit codes

Escolha fora das formas aceitas, linha sem versão estável ou versão exata que o mise não lista: `USAGE` (2). Item que não é linguagem instalada pelo mise: `NOT_FOUND` (6). Falha do mise ou da rede: `NETWORK_OR_API` (5). Sistema sem suporte: `UNSUPPORTED_SYSTEM` (11).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

A escolha é conferida com o mise antes de ser gravada, então precisa de rede, menos `recommended`. É a mesma ação da tecla `V` na tela do item da TUI e do painel Versão na página do item da web.

#### Exemplos

```bash
{{bin}} languages set node line:22   # Node.js na linha 22
```

```bash
{{bin}} languages set python exact:3.12.7   # Python numa versão exata
```

```bash
{{bin}} languages set go latest   # Go sempre na versão mais nova
```

```bash
{{bin}} languages set node recommended   # volta à versão fixada
```

```bash
{{bin}} languages set node line:22 && {{bin}} update node   # escolhe e já atualiza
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
{{bin}} upgrade [--check] [--channel <channel>] [--dry-run]
```

#### Argumentos e options

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--check` | – | flag | `false` | não | R, M, W, WS, O, L, S | Consulta a versão disponível e encerra antes de substituir o binário. |
| `--channel` `<channel>` | – | `stable`, `beta` | `config.json` / `stable` | não | R, M, W, WS, O, L, S | Seleciona o canal de releases consultado. |
| `--dry-run` | – | flag | `false` | não | R, M, W, WS, O, L, S | Mostra o plano de atualização (versão do `SEMVER`, asset e verificação `SHA256SUMS`) sem baixar nem alterar o binário. |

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

### `{{bin}} tailscale`

Consulte a conexão e gerencie a máquina na sua tailnet: serviços, Funnel, configurações do nó e sessão.

#### Sintaxe

```bash
{{bin}} tailscale <subcommand> [options]
```

#### Argumentos e options

Aceita somente as opções globais.

#### Saída

Sem subcomando, exibe a ajuda e sai com 2. `--help` sai com 0.

#### Efeitos persistentes

A ajuda apenas lê a árvore de comandos.

#### Permissões

Você pode consultar a ajuda como usuário comum.

#### Recusas e exit codes

Códigos de saída `0`, `1`, `2`. Consulte a [tabela de códigos](exit-codes.md).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Escolha um subcomando (`status`, `netcheck`, `login`, `serve`, `funnel`, `panel`, `prefs`, `set`, `up`, `down`, `logout`).

#### Exemplos

```bash
{{bin}} tailscale --help
```

```bash
{{bin}} tailscale status
```

```bash
{{bin}} tailscale serve list
```

```bash
{{bin}} tailscale funnel list
```

```bash
{{bin}} tailscale prefs --json
```

### `{{bin}} tailscale status`

Confira o dispositivo, o cliente local e as rotas publicadas.

#### Sintaxe

```bash
{{bin}} tailscale status [options]
```

#### Argumentos e options

Aceita somente as opções globais.

#### Saída

Retorna o estado, as informações de integridade e as rotas Serve.

#### Efeitos persistentes

Consulta o cliente local.

#### Permissões

A conta precisa conseguir consultar o cliente Tailscale.

#### Recusas e exit codes

Códigos de saída `0`, `1`, `2`, `3`, `6`. Consulte a [tabela de códigos](exit-codes.md).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Se o cliente estiver ausente, instale-o com `install tailscale`.

#### Exemplos

```bash
{{bin}} tailscale status --json
```

```bash
{{bin}} tailscale status --help
```

```bash
{{bin}} tailscale status
```

```bash
{{bin}} tailscale status --json --no-color
```

```bash
{{bin}} tailscale status --help --json
```

### `{{bin}} tailscale netcheck`

Consulte o diagnóstico de conectividade do cliente Tailscale.

#### Sintaxe

```bash
{{bin}} tailscale netcheck [options]
```

#### Argumentos e options

Aceita somente as opções globais.

#### Saída

Retorna o diagnóstico de conectividade do Tailscale.

#### Efeitos persistentes

Executa a consulta de rede do cliente.

#### Permissões

A conta precisa ter acesso ao cliente local e à rede.

#### Recusas e exit codes

Códigos de saída `0`, `1`, `2`, `5`. Consulte a [tabela de códigos](exit-codes.md).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

O código 5 indica que o cliente não forneceu um diagnóstico.

#### Exemplos

```bash
{{bin}} tailscale netcheck
```

```bash
{{bin}} tailscale netcheck --help
```

```bash
{{bin}} tailscale netcheck --json
```

```bash
{{bin}} tailscale netcheck --no-color
```

```bash
{{bin}} tailscale netcheck --help --json
```

### `{{bin}} tailscale login`

Abra o pareamento com URL e QR no terminal.

#### Sintaxe

```bash
{{bin}} tailscale login [options]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--url-only` | – | flag | `false` | não | R O L S | Abre o pareamento e devolve só a URL de login, sem QR e sem esperar a aprovação. É a forma que a web usa para desenhar o QR. |

#### Saída

Em uma sessão interativa, exibe URL e QR. Em JSON, retorna o estado e a próxima ação. Com `--url-only`, imprime só a URL e `data` traz `auth_url`; com a máquina já conectada, `data` traz `state` sem URL.

#### Efeitos persistentes

Inicia o pareamento quando a máquina ainda precisa entrar na tailnet.

#### Permissões

O pareamento usa um terminal interativo e pode exigir sudo.

#### Recusas e exit codes

Códigos de saída `0`, `1`, `2`, `3`, `5`, `6`, `13`. Com `--url-only`: o Tailscale não imprimiu a URL em 20 s, `NETWORK_OR_API` (5); o sudo pede senha fora de um terminal, `SUDO_PASSWORD` (13); o Tailscale recusou o login, `CONFIG` (3); sem o cliente, `NOT_FOUND` (6). Consulte a [tabela de códigos](exit-codes.md).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

A aprovação do dispositivo depende da política da tailnet. A chave de autenticação nunca aparece no log, no plano ou na tela.

#### Exemplos

```bash
{{bin}} tailscale login
```

```bash
{{bin}} tailscale login --json
```

```bash
{{bin}} tailscale status
```

```bash
{{bin}} tailscale login --url-only --json
```

```bash
{{bin}} tailscale login --help
```

### `{{bin}} tailscale serve`

Gerencie os serviços que esta máquina publica na tailnet com o Serve.

#### Sintaxe

```bash
{{bin}} tailscale serve <subcommand> [options]
```

#### Argumentos e options

Aceita somente as opções globais.

#### Saída

Sem subcomando, exibe a ajuda e sai com 2. `--help` sai com 0.

#### Efeitos persistentes

A ajuda apenas lê a árvore de comandos.

#### Permissões

Você pode consultar a ajuda como usuário comum.

#### Recusas e exit codes

Códigos de saída `0`, `1`, `2`. Consulte a [tabela de códigos](exit-codes.md).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Escolha um subcomando (`list`, `add`, `remove`).

#### Exemplos

```bash
{{bin}} tailscale serve --help
```

```bash
{{bin}} tailscale serve list
```

```bash
{{bin}} tailscale serve add --port 3000 --dry-run
```

```bash
{{bin}} tailscale serve remove --path /app --dry-run
```

```bash
{{bin}} tailscale serve list --json
```

### `{{bin}} tailscale serve list`

Liste os serviços publicados com o Serve.

#### Sintaxe

```bash
{{bin}} tailscale serve list [options]
```

#### Argumentos e options

Aceita somente as opções globais.

#### Saída

`data.services` traz um item por endereço (URL, protocolo, porta, caminho, destino local e se o Funnel o abre na internet) e `data.routes` mantém as rotas no formato anterior.

#### Efeitos persistentes

Lê a configuração do Serve.

#### Permissões

A conta precisa conseguir consultar o cliente.

#### Recusas e exit codes

Códigos de saída `0`, `1`, `2`, `3`. Consulte a [tabela de códigos](exit-codes.md).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Uma lista vazia indica que o cliente não publicou serviços.

#### Exemplos

```bash
{{bin}} tailscale serve list
```

```bash
{{bin}} tailscale serve list --help
```

```bash
{{bin}} tailscale serve list --json
```

```bash
{{bin}} tailscale serve list --no-color
```

```bash
{{bin}} tailscale serve list --help --json
```

### `{{bin}} tailscale serve add`

Publique uma porta local na tailnet, por HTTPS, HTTP ou TCP.

#### Sintaxe

```bash
{{bin}} tailscale serve add --port <port> [options]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--port` `<porta>` | – | texto | – | sim | R O L S | Porta local do serviço em `127.0.0.1`, de 1 a 65535. |
| `--path` `<rota>` | – | texto | `/` | não | R O L S | Caminho do serviço na tailnet, começando com `/`. Não vale com `--tcp`. |
| `--http` | – | flag | `false` | não | R O L S | Usa HTTP (porta 80 da tailnet por padrão) em vez de HTTPS (443). |
| `--tcp` | – | flag | `false` | não | R O L S | Repassa a conexão TCP sem HTTP. Exige `--listen`. |
| `--listen` `<porta>` | – | texto | 443 / 80 | não | R O L S | Porta na tailnet. Vazio usa 443 em HTTPS e 80 em HTTP. |
| `--dry-run` | – | flag | `false` | não | R O L S | Mostra o plano, com o comando `tailscale` que vai rodar, sem alterar nada. |

#### Saída

Retorna a URL publicada, o protocolo, a porta, o caminho e o destino local. Com `--dry-run`, `data.steps` traz o plano e `data.argv` o comando `tailscale serve --bg ...`.

#### Efeitos persistentes

Grava o serviço no Serve com `--bg` e lê a configuração de novo para conferir. Publicar no endereço de um Funnel ativo fecha esse Funnel; o plano avisa.

#### Permissões

Tenta sem sudo primeiro. Quando o `tailscaled` recusa o acesso, repete com sudo; a conta definida como operador (`tailscale set --operator=$USER`) não precisa de sudo. O plano informa `sudoRequired`.

#### Recusas e exit codes

Códigos de saída `0`, `USAGE` (2) para option inválida ou confirmação ausente, `CONFIG` (3) quando o Tailscale recusa a alteração ou o estado lido depois diverge, `NOT_FOUND` (6) sem o cliente `tailscale`, `SUDO_PASSWORD` (13) quando a alteração pede sudo e ele não pode rodar sem terminal; a mensagem sugere `sudo tailscale set --operator=$USER`. Consulte a [tabela de códigos](exit-codes.md).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

O destino fica no loopback (`127.0.0.1`). `--tcp` exige `--listen` e não aceita `--path`.

#### Exemplos

```bash
{{bin}} tailscale serve add --port 3000 --dry-run
```

```bash
{{bin}} tailscale serve add --port 3000 --path /app --dry-run
```

```bash
{{bin}} tailscale serve add --port 8080 --http --dry-run
```

```bash
{{bin}} tailscale serve add --port 5432 --tcp --listen 5432 --dry-run
```

```bash
{{bin}} tailscale serve add --port 3000 --path /app --json
```

### `{{bin}} tailscale serve remove`

Deixe de publicar um endereço do Serve.

#### Sintaxe

```bash
{{bin}} tailscale serve remove [options]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--path` `<rota>` | – | texto | `/` | não | R O L S | Caminho a deixar de publicar. Não vale com `--tcp`. |
| `--http` | – | flag | `false` | não | R O L S | Usa HTTP (porta 80 da tailnet por padrão) em vez de HTTPS (443). |
| `--tcp` | – | flag | `false` | não | R O L S | Repassa a conexão TCP sem HTTP. Exige `--listen`. |
| `--listen` `<porta>` | – | texto | 443 / 80 | não | R O L S | Porta na tailnet. Vazio usa 443 em HTTPS e 80 em HTTP. |
| `--dry-run` | – | flag | `false` | não | R O L S | Mostra o plano, com o comando `tailscale` que vai rodar, sem alterar nada. |

#### Saída

Retorna a URL que deixou de ser publicada e `enabled: false`.

#### Efeitos persistentes

Retira o caminho do listener escolhido e confere a configuração. Se o endereço estava no Funnel, ele deixa de responder na internet.

#### Permissões

Tenta sem sudo primeiro. Quando o `tailscaled` recusa o acesso, repete com sudo; a conta definida como operador (`tailscale set --operator=$USER`) não precisa de sudo. O plano informa `sudoRequired`.

#### Recusas e exit codes

Códigos de saída `0`, `USAGE` (2) para option inválida ou confirmação ausente, `CONFIG` (3) quando o Tailscale recusa a alteração ou o estado lido depois diverge, `NOT_FOUND` (6) sem o cliente `tailscale`, `SUDO_PASSWORD` (13) quando a alteração pede sudo e ele não pode rodar sem terminal; a mensagem sugere `sudo tailscale set --operator=$USER`. Consulte a [tabela de códigos](exit-codes.md).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Informe `--http`, `--tcp` ou `--listen` como no `serve add` que criou o endereço. Serviços `svc:` são geridos no painel do Tailscale.

#### Exemplos

```bash
{{bin}} tailscale serve remove --path /app --dry-run
```

```bash
{{bin}} tailscale serve remove --path / --http --dry-run
```

```bash
{{bin}} tailscale serve remove --tcp --listen 5432 --dry-run
```

```bash
{{bin}} tailscale serve remove --path /app --json
```

```bash
{{bin}} tailscale serve list
```

### `{{bin}} tailscale funnel`

Abra ou feche na internet um endereço HTTPS que o Serve já publica.

#### Sintaxe

```bash
{{bin}} tailscale funnel <subcommand> [options]
```

#### Argumentos e options

Aceita somente as opções globais.

#### Saída

Sem subcomando, exibe a ajuda e sai com 2. `--help` sai com 0.

#### Efeitos persistentes

A ajuda apenas lê a árvore de comandos.

#### Permissões

Você pode consultar a ajuda como usuário comum.

#### Recusas e exit codes

Códigos de saída `0`, `1`, `2`. Consulte a [tabela de códigos](exit-codes.md).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Escolha um subcomando (`list`, `on`, `off`). O Funnel precisa estar habilitado na tailnet (atributo `funnel`).

#### Exemplos

```bash
{{bin}} tailscale funnel --help
```

```bash
{{bin}} tailscale funnel list
```

```bash
{{bin}} tailscale funnel on --listen 443 --dry-run
```

```bash
{{bin}} tailscale funnel off --listen 443 --dry-run
```

```bash
{{bin}} tailscale funnel list --json
```

### `{{bin}} tailscale funnel list`

Veja se a tailnet permite o Funnel e quais endereços estão abertos na internet.

#### Sintaxe

```bash
{{bin}} tailscale funnel list [options]
```

#### Argumentos e options

Aceita somente as opções globais.

#### Saída

`data.available` diz se a tailnet permite o Funnel, `data.ports` lista as portas aceitas (443, 8443 e 10000) e `data.listeners` traz cada endereço HTTPS com `enabled` e os caminhos.

#### Efeitos persistentes

Lê o estado e a configuração do Serve.

#### Permissões

A conta precisa conseguir consultar o cliente.

#### Recusas e exit codes

Códigos de saída `0`, `1`, `2`, `3`. Consulte a [tabela de códigos](exit-codes.md).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Sem o atributo `funnel` na tailnet, `available` é `false` e nenhum endereço abre.

#### Exemplos

```bash
{{bin}} tailscale funnel list
```

```bash
{{bin}} tailscale funnel list --json
```

```bash
{{bin}} tailscale funnel list --help
```

```bash
{{bin}} tailscale funnel list --no-color
```

```bash
{{bin}} tailscale funnel list --help --json
```

### `{{bin}} tailscale funnel on`

Abra na internet um endereço HTTPS desta máquina.

#### Sintaxe

```bash
{{bin}} tailscale funnel on [options]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--listen` `<porta>` | – | texto | `443` | não | R O L S | Porta HTTPS a abrir ou fechar: 443, 8443 ou 10000, as que o Funnel aceita. |
| `--confirm-public` | – | flag | `false` | sem `--dry-run` | R O L S | Confirma que o endereço fica aberto a qualquer pessoa na internet. Sem ela, a execução sai com `USAGE` (2). |
| `--dry-run` | – | flag | `false` | não | R O L S | Mostra o plano, com o comando `tailscale` que vai rodar, sem alterar nada. |

#### Saída

Retorna a URL pública e `public: true`. O plano nomeia a URL e a porta que ficam abertas.

#### Efeitos persistentes

Liga o Funnel no endereço e confere a configuração. O endereço precisa estar publicado no Serve.

#### Permissões

Tenta sem sudo primeiro. Quando o `tailscaled` recusa o acesso, repete com sudo; a conta definida como operador (`tailscale set --operator=$USER`) não precisa de sudo. O plano informa `sudoRequired`.

#### Recusas e exit codes

Códigos de saída `0`, `USAGE` (2) para option inválida ou confirmação ausente, `CONFIG` (3) quando o Tailscale recusa a alteração ou o estado lido depois diverge, `NOT_FOUND` (6) sem o cliente `tailscale`, `SUDO_PASSWORD` (13) quando a alteração pede sudo e ele não pode rodar sem terminal; a mensagem sugere `sudo tailscale set --operator=$USER`. Sem o Funnel na tailnet, a recusa é `CONFIG` (3) com o próximo passo. Consulte a [tabela de códigos](exit-codes.md).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Qualquer pessoa na internet acessa o endereço, sem login na tailnet. Só as portas 443, 8443 e 10000.

#### Exemplos

```bash
{{bin}} tailscale funnel on --dry-run
```

```bash
{{bin}} tailscale funnel on --listen 443 --dry-run
```

```bash
{{bin}} tailscale funnel on --listen 8443 --confirm-public
```

```bash
{{bin}} tailscale funnel on --listen 443 --confirm-public --json
```

```bash
{{bin}} tailscale funnel list
```

### `{{bin}} tailscale funnel off`

Feche para a internet um endereço aberto pelo Funnel.

#### Sintaxe

```bash
{{bin}} tailscale funnel off [options]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--listen` `<porta>` | – | texto | `443` | não | R O L S | Porta HTTPS a abrir ou fechar: 443, 8443 ou 10000, as que o Funnel aceita. |
| `--dry-run` | – | flag | `false` | não | R O L S | Mostra o plano, com o comando `tailscale` que vai rodar, sem alterar nada. |

#### Saída

Retorna a URL e `public: false`.

#### Efeitos persistentes

Desliga o Funnel no endereço. O serviço continua publicado na tailnet.

#### Permissões

Tenta sem sudo primeiro. Quando o `tailscaled` recusa o acesso, repete com sudo; a conta definida como operador (`tailscale set --operator=$USER`) não precisa de sudo. O plano informa `sudoRequired`.

#### Recusas e exit codes

Códigos de saída `0`, `USAGE` (2) para option inválida ou confirmação ausente, `CONFIG` (3) quando o Tailscale recusa a alteração ou o estado lido depois diverge, `NOT_FOUND` (6) sem o cliente `tailscale`, `SUDO_PASSWORD` (13) quando a alteração pede sudo e ele não pode rodar sem terminal; a mensagem sugere `sudo tailscale set --operator=$USER`. Consulte a [tabela de códigos](exit-codes.md).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Não remove o serviço; use `serve remove` para isso.

#### Exemplos

```bash
{{bin}} tailscale funnel off --dry-run
```

```bash
{{bin}} tailscale funnel off --listen 443 --dry-run
```

```bash
{{bin}} tailscale funnel off --listen 8443
```

```bash
{{bin}} tailscale funnel off --listen 443 --json
```

```bash
{{bin}} tailscale funnel list
```

### `{{bin}} tailscale panel`

Publique o painel do SetupVibe pelo nome desta máquina na tailnet, com o Tailscale Serve.

#### Sintaxe

```bash
{{bin}} tailscale panel <subcommand> [options]
```

#### Argumentos e options

Aceita somente as opções globais.

#### Saída

Sem subcomando, exibe a ajuda e sai com 2. `--help` sai com 0.

#### Efeitos persistentes

A ajuda apenas lê a árvore de comandos.

#### Permissões

Você pode consultar a ajuda como usuário comum.

#### Recusas e exit codes

Códigos de saída `0`, `1`, `2`. Consulte a [tabela de códigos](exit-codes.md).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Escolha um subcomando (`status`, `on`, `off`). O painel fica só dentro da tailnet: o Funnel nunca é usado.

#### Exemplos

```bash
{{bin}} tailscale panel --help
```

```bash
{{bin}} tailscale panel status
```

```bash
{{bin}} tailscale panel on --dry-run
```

```bash
{{bin}} tailscale panel off --dry-run
```

```bash
{{bin}} tailscale panel status --json
```

### `{{bin}} tailscale panel status`

Veja se o painel está publicado na tailnet, o endereço, o destino local e o que impede ligar.

#### Sintaxe

```bash
{{bin}} tailscale panel status [options]
```

#### Argumentos e options

Aceita somente as opções globais.

#### Saída

`data.enabled` diz se o Serve publica o painel; `data.url` traz o endereço `https://<máquina>.<tailnet>.ts.net`, `data.target` o destino `http://127.0.0.1:<porta>` e `data.port` a porta do serviço. `data.aligned` é `false` quando o Serve aponta para outra porta, com `data.misaligned`; `data.conflict` nomeia outro destino já publicado em HTTPS 443 `/`. `data.impediments` lista cada impedimento com `code` (`not_installed`, `not_connected`, `https_off`, `service_down`, `funnel_open`, `conflict`), `message` e `next`.

#### Efeitos persistentes

Lê o estado do Tailscale, a configuração do Serve e o registro `~/.setupvibe/state/tailscale-panel.json`.

#### Permissões

A conta precisa conseguir consultar o cliente.

#### Recusas e exit codes

Códigos de saída `0`, `1`, `2`. Consulte a [tabela de códigos](exit-codes.md).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Reconhece o painel pelo registro ou por um destino na porta do serviço. Não muda nada.

#### Exemplos

```bash
{{bin}} tailscale panel status
```

```bash
{{bin}} tailscale panel status --json
```

```bash
{{bin}} tailscale panel status --help
```

```bash
{{bin}} tailscale panel status --no-color
```

```bash
{{bin}} tailscale panel status --help --json
```

### `{{bin}} tailscale panel on`

Publique o painel em HTTPS 443 dentro da tailnet; também corrige o destino quando a porta do serviço mudou.

#### Sintaxe

```bash
{{bin}} tailscale panel on [options]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--replace` | – | flag | `false` | não | R O L S | Substitui outro destino já publicado no endereço (HTTPS 443, caminho `/`). Sem ela, um conflito sai com `USAGE` (2). |
| `--dry-run` | – | flag | `false` | não | R O L S | Mostra o plano, com o comando `tailscale` que vai rodar, sem alterar nada. |

#### Saída

Retorna `url`, `target`, `enabled: true` e `changed`. O plano traz o comando `tailscale serve --bg --https=443 --set-path=/ http://127.0.0.1:<porta>` e, com `--replace`, o destino substituído em `replaces`.

#### Efeitos persistentes

Publica o painel no Serve, confere o destino lido depois e grava o registro `~/.setupvibe/state/tailscale-panel.json` (modo 0600). Com o painel já ligado e alinhado, não escreve nada.

#### Permissões

Tenta sem sudo primeiro. Quando o `tailscaled` recusa o acesso, repete com sudo; a conta definida como operador (`tailscale set --operator=$USER`) não precisa de sudo. O plano informa `sudoRequired`.

#### Recusas e exit codes

Códigos de saída `0`, `USAGE` (2) quando o endereço já atende outro destino e falta `--replace`, `CONFIG` (3) sem conexão, sem HTTPS ou MagicDNS na tailnet, com o serviço parado, com o Funnel aberto no endereço ou quando o destino lido depois diverge, `NOT_FOUND` (6) sem o cliente `tailscale`, `SUDO_PASSWORD` (13) quando a alteração pede sudo e ele não pode rodar sem terminal. Cada recusa traz o próximo passo. Consulte a [tabela de códigos](exit-codes.md).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Só HTTPS 443 no caminho `/`, para as máquinas da tailnet. Nunca liga o Funnel. Mudou a porta do serviço? `status` mostra o desalinhamento e `on` corrige; nada é escrito sozinho.

#### Exemplos

```bash
{{bin}} tailscale panel on --dry-run
```

```bash
{{bin}} tailscale panel on
```

```bash
{{bin}} tailscale panel on --replace --dry-run
```

```bash
{{bin}} tailscale panel on --replace
```

```bash
{{bin}} tailscale panel on --json
```

### `{{bin}} tailscale panel off`

Deixe de publicar o painel e mantenha os outros endereços do Serve.

#### Sintaxe

```bash
{{bin}} tailscale panel off [options]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--dry-run` | – | flag | `false` | não | R O L S | Mostra o plano, com o comando `tailscale` que vai rodar, sem alterar nada. |

#### Saída

Retorna `enabled: false` e `changed`. Sem painel publicado, sai com 0 sem escrever.

#### Efeitos persistentes

Remove só a entrada do painel (HTTPS 443, caminho `/`) e apaga o registro.

#### Permissões

Tenta sem sudo primeiro. Quando o `tailscaled` recusa o acesso, repete com sudo; a conta definida como operador não precisa de sudo. O plano informa `sudoRequired`.

#### Recusas e exit codes

Códigos de saída `0`, `USAGE` (2) para option inválida, `CONFIG` (3) quando o Tailscale recusa a alteração, `NOT_FOUND` (6) sem o cliente `tailscale`, `SUDO_PASSWORD` (13) quando a alteração pede sudo e ele não pode rodar sem terminal. Consulte a [tabela de códigos](exit-codes.md).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Não remove outros serviços nem um destino que não seja o painel.

#### Exemplos

```bash
{{bin}} tailscale panel off --dry-run
```

```bash
{{bin}} tailscale panel off
```

```bash
{{bin}} tailscale panel off --json
```

```bash
{{bin}} tailscale panel off --dry-run --json
```

```bash
{{bin}} tailscale panel status
```

### `{{bin}} tailscale prefs`

Leia as configurações do nó, sem segredos.

#### Sintaxe

```bash
{{bin}} tailscale prefs [options]
```

#### Argumentos e options

Aceita somente as opções globais.

#### Saída

`data.settings` traz as configurações que o `tailscale set` muda, `data.sudoRequired` diz se uma mudança pede sudo e `data.exitNodes` lista as máquinas que oferecem exit node.

#### Efeitos persistentes

Lê `tailscale debug prefs` e o estado. Chaves privadas e de rede ficam de fora da resposta.

#### Permissões

A conta precisa conseguir consultar o cliente.

#### Recusas e exit codes

Códigos de saída `0`, `1`, `2`, `3`. Consulte a [tabela de códigos](exit-codes.md).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Mostra só as configurações que o SetupVibe muda.

#### Exemplos

```bash
{{bin}} tailscale prefs
```

```bash
{{bin}} tailscale prefs --json
```

```bash
{{bin}} tailscale prefs --help
```

```bash
{{bin}} tailscale prefs --no-color
```

```bash
{{bin}} tailscale prefs --help --json
```

### `{{bin}} tailscale set`

Mude as configurações do nó com `tailscale set`.

#### Sintaxe

```bash
{{bin}} tailscale set [options]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--accept-routes` `<on\|off>` | – | on, off | – | não | R O L S | Aceita as rotas de sub-rede que outras máquinas oferecem. |
| `--accept-dns` `<on\|off>` | – | on, off | – | não | R O L S | Usa o MagicDNS e os servidores DNS da tailnet. |
| `--advertise-exit-node` `<on\|off>` | – | on, off | – | não | R O L S | Oferece esta máquina como exit node. Ligar é sensível. |
| `--exit-node` `<nó>` | – | texto | – | não | R O L S | Nome ou IP do exit node a usar, ou `off`. Usar um nó é sensível. |
| `--exit-node-allow-lan` `<on\|off>` | – | on, off | – | não | R O L S | Mantém a rede local acessível enquanto usa um exit node. |
| `--ssh` `<on\|off>` | – | on, off | – | não | R O L S | Servidor Tailscale SSH. Desligar é sensível e derruba as sessões abertas por ele. |
| `--shields-up` `<on\|off>` | – | on, off | – | não | R O L S | Recusa toda conexão de entrada pela tailnet. Ligar é sensível. |
| `--hostname` `<nome>` | – | texto | – | não | R O L S | Nome desta máquina na tailnet. |
| `--advertise-routes` `<cidrs>` | – | texto | – | não | R O L S | Rotas de sub-rede a anunciar, separadas por vírgula, ou `off`. |
| `--auto-update` `<on\|off>` | – | on, off | – | não | R O L S | Atualização automática do cliente. |
| `--confirm-sensitive` | – | flag | `false` | nas mudanças sensíveis | R O L S | Confirma uma mudança sensível: oferecer ou usar exit node, desligar o Tailscale SSH ou ligar shields up. |
| `--dry-run` | – | flag | `false` | não | R O L S | Mostra o plano, com o comando `tailscale` que vai rodar, sem alterar nada. |

#### Saída

`data.changes` traz cada configuração com o valor de antes e o de depois e `data.settings` o estado lido depois da mudança.

#### Efeitos persistentes

Roda `tailscale set` com as options dadas e lê as configurações de novo. Mudar `--advertise-routes` mantém o exit node oferecido; desligar `--ssh` passa `--accept-risk=lose-ssh`.

#### Permissões

Tenta sem sudo primeiro. Quando o `tailscaled` recusa o acesso, repete com sudo; a conta definida como operador (`tailscale set --operator=$USER`) não precisa de sudo. O plano informa `sudoRequired`.

#### Recusas e exit codes

Códigos de saída `0`, `USAGE` (2) para option inválida ou confirmação ausente, `CONFIG` (3) quando o Tailscale recusa a alteração ou o estado lido depois diverge, `NOT_FOUND` (6) sem o cliente `tailscale`, `SUDO_PASSWORD` (13) quando a alteração pede sudo e ele não pode rodar sem terminal; a mensagem sugere `sudo tailscale set --operator=$USER`. Uma mudança sensível sem `--confirm-sensitive` sai com `USAGE` (2). Consulte a [tabela de códigos](exit-codes.md).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Pelo menos uma configuração por chamada. Usar um exit node manda todo o tráfego de internet desta máquina por ele.

#### Exemplos

```bash
{{bin}} tailscale set --accept-routes on --dry-run
```

```bash
{{bin}} tailscale set --accept-dns off
```

```bash
{{bin}} tailscale set --exit-node relay-01 --confirm-sensitive --dry-run
```

```bash
{{bin}} tailscale set --hostname vps-01 --json
```

```bash
{{bin}} tailscale set --advertise-routes 10.0.0.0/24 --dry-run
```

### `{{bin}} tailscale up`

Conecte esta máquina à tailnet de novo.

#### Sintaxe

```bash
{{bin}} tailscale up [options]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--dry-run` | – | flag | `false` | não | R O L S | Mostra o plano, com o comando `tailscale` que vai rodar, sem alterar nada. |

#### Saída

Retorna o estado depois da conexão. Se a máquina precisa de login, aponta `tailscale login`.

#### Efeitos persistentes

Roda `tailscale up` com as configurações salvas do nó.

#### Permissões

Tenta sem sudo primeiro. Quando o `tailscaled` recusa o acesso, repete com sudo; a conta definida como operador (`tailscale set --operator=$USER`) não precisa de sudo. O plano informa `sudoRequired`.

#### Recusas e exit codes

Códigos de saída `0`, `USAGE` (2) para option inválida ou confirmação ausente, `CONFIG` (3) quando o Tailscale recusa a alteração ou o estado lido depois diverge, `NOT_FOUND` (6) sem o cliente `tailscale`, `SUDO_PASSWORD` (13) quando a alteração pede sudo e ele não pode rodar sem terminal; a mensagem sugere `sudo tailscale set --operator=$USER`. Consulte a [tabela de códigos](exit-codes.md).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Não muda configurações; use `tailscale set`.

#### Exemplos

```bash
{{bin}} tailscale up --dry-run
```

```bash
{{bin}} tailscale up
```

```bash
{{bin}} tailscale up --json
```

```bash
{{bin}} tailscale status
```

```bash
{{bin}} tailscale up --help
```

### `{{bin}} tailscale down`

Desconecte esta máquina da tailnet sem sair da conta.

#### Sintaxe

```bash
{{bin}} tailscale down [options]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--confirm-disconnect` | – | flag | `false` | sem `--dry-run` | R O L S | Confirma que o acesso pela tailnet a esta máquina cai. Sem ela, a execução sai com `USAGE` (2). |
| `--after` `<segundos>` | – | texto | – | não | R O L S | Espera de 1 a 60 segundos em segundo plano antes de rodar, para a resposta chegar antes da queda. A web usa 5. |
| `--dry-run` | – | flag | `false` | não | R O L S | Mostra o plano, com o comando `tailscale` que vai rodar, sem alterar nada. |

#### Saída

Retorna o estado depois da desconexão. Com `--after`, retorna `scheduled: true` e o atraso, antes de a conexão cair.

#### Efeitos persistentes

Roda `tailscale down`. Com `--after`, agenda o comando em segundo plano.

#### Permissões

Tenta sem sudo primeiro. Quando o `tailscaled` recusa o acesso, repete com sudo; a conta definida como operador (`tailscale set --operator=$USER`) não precisa de sudo. O plano informa `sudoRequired`.

#### Recusas e exit codes

Códigos de saída `0`, `USAGE` (2) para option inválida ou confirmação ausente, `CONFIG` (3) quando o Tailscale recusa a alteração ou o estado lido depois diverge, `NOT_FOUND` (6) sem o cliente `tailscale`, `SUDO_PASSWORD` (13) quando a alteração pede sudo e ele não pode rodar sem terminal; a mensagem sugere `sudo tailscale set --operator=$USER`. `--after` fora de 1 a 60 sai com `USAGE` (2). Consulte a [tabela de códigos](exit-codes.md).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

O acesso pela tailnet a esta máquina cai: a web, o SSH e os serviços publicados. Quem está conectado pela tailnet precisa de outra rede para voltar.

#### Exemplos

```bash
{{bin}} tailscale down --dry-run
```

```bash
{{bin}} tailscale down --confirm-disconnect
```

```bash
{{bin}} tailscale down --confirm-disconnect --after 5
```

```bash
{{bin}} tailscale down --confirm-disconnect --json
```

```bash
{{bin}} tailscale up
```

### `{{bin}} tailscale logout`

Saia da tailnet; a máquina precisa de um novo login para voltar.

#### Sintaxe

```bash
{{bin}} tailscale logout [options]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--confirm-disconnect` | – | flag | `false` | sem `--dry-run` | R O L S | Confirma que o acesso pela tailnet a esta máquina cai. Sem ela, a execução sai com `USAGE` (2). |
| `--after` `<segundos>` | – | texto | – | não | R O L S | Espera de 1 a 60 segundos em segundo plano antes de rodar, para a resposta chegar antes da queda. A web usa 5. |
| `--dry-run` | – | flag | `false` | não | R O L S | Mostra o plano, com o comando `tailscale` que vai rodar, sem alterar nada. |

#### Saída

Retorna o estado depois da saída. Com `--after`, retorna `scheduled: true` e o atraso.

#### Efeitos persistentes

Roda `tailscale logout`, que encerra a sessão da máquina na tailnet. Com `--after`, agenda o comando em segundo plano.

#### Permissões

Tenta sem sudo primeiro. Quando o `tailscaled` recusa o acesso, repete com sudo; a conta definida como operador (`tailscale set --operator=$USER`) não precisa de sudo. O plano informa `sudoRequired`.

#### Recusas e exit codes

Códigos de saída `0`, `USAGE` (2) para option inválida ou confirmação ausente, `CONFIG` (3) quando o Tailscale recusa a alteração ou o estado lido depois diverge, `NOT_FOUND` (6) sem o cliente `tailscale`, `SUDO_PASSWORD` (13) quando a alteração pede sudo e ele não pode rodar sem terminal; a mensagem sugere `sudo tailscale set --operator=$USER`. `--after` fora de 1 a 60 sai com `USAGE` (2). Consulte a [tabela de códigos](exit-codes.md).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

O acesso pela tailnet cai como no `down`, e voltar exige `tailscale login`.

#### Exemplos

```bash
{{bin}} tailscale logout --dry-run
```

```bash
{{bin}} tailscale logout --confirm-disconnect
```

```bash
{{bin}} tailscale logout --confirm-disconnect --after 5
```

```bash
{{bin}} tailscale logout --confirm-disconnect --json
```

```bash
{{bin}} tailscale login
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

### `{{bin}} qemu vm rekey`

Troque a chave SSH do host fixada para uma VM, depois de ver a impressão digital antiga e a nova (spec 0078).

#### Sintaxe

```bash
{{bin}} qemu vm rekey <name> --host-key <key> --confirm <name> [options]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | texto | – | sim | O | Nome da VM: até 40 letras, dígitos, hífens ou sublinhados. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--host-key` `<key>` | – | texto ou caminho | – | sim | O | Nova chave pública do host, lida no console da VM, ou o caminho do arquivo `.pub`. |
| `--confirm` `<name>` | – | texto | – | sim | O | Nome exato da VM. |
| `--dry-run` | – | flag | `false` | não | O | Mostra o plano sem gravar nada. |

#### Saída

Com `--dry-run`, o texto mostra o plano numerado e `data` traz `dryRun`, `provider`, `action`, `target`, `steps`, `previous` e `next` (cada um com `fingerprint` no formato `SHA256:...` e `type`) e `changed`. Quando a chave nova é igual à fixada, `steps` vem vazio e `changed` é `false`. Na execução, `data` traz `name`, `previous`, `current` e `changed`.

#### Efeitos persistentes

Regrava `known_hosts` da VM com a chave nova, por troca atômica do arquivo. Nada muda quando a chave é a mesma.

#### Permissões

Nenhuma especial.

#### Recusas e exit codes

Fora da Omarchy x64: `UNSUPPORTED_SYSTEM` (11). `--confirm` ausente ou diferente do nome, ou chave pública inválida: `USAGE` (2). VM inexistente: `NOT_FOUND` (6). VM sem chave fixada: `CONFIG` (3); fixe a primeira com `qemu vm provision --host-key`. Outra operação de virtualização em andamento: `LOCKED` (30). Códigos de saída `0`, `1`, `2`, `3`, `6`, `11`, `30`. Consulte a [tabela de códigos](exit-codes.md).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Nada é aceito na primeira conexão: a chave nova vem da pessoa, lida no console da VM (`ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub`). Use depois de reinstalar o convidado, quando o `provision` recusa a chave antiga.

#### Exemplos

```bash
{{bin}} qemu vm rekey dev --host-key /home/ana/dev_host.pub --confirm dev --dry-run   # mostra as duas impressões digitais
```

```bash
{{bin}} qemu vm rekey dev --host-key /home/ana/dev_host.pub --confirm dev   # troca a chave fixada
```

```bash
{{bin}} qemu vm rekey dev --host-key "ssh-ed25519 AAAAC3Nza..." --confirm dev --dry-run   # chave colada do console
```

```bash
{{bin}} qemu vm rekey dev --host-key /home/ana/dev_host.pub --confirm dev --json | jq '.data.current.fingerprint'   # impressão digital fixada
```

```bash
{{bin}} qemu vm rekey dev --host-key /home/ana/dev_host.pub --confirm dev && {{bin}} qemu vm provision dev --user ana   # troca e prepara a Remote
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

### `{{bin}} service`

Agrupa o serviço do SetupVibe: um processo de longa duração com servidor HTTP em `service.host:service.port` (padrão `0.0.0.0:7373`), coleta de estatísticas do sistema a cada minuto (e do Docker quando o acesso estiver ligado), sete dias de histórico em `service.db` e a base da interface web. `run` sobe o serviço em primeiro plano, `install` e `uninstall` cuidam da unit do systemd, `status` e `url` mostram o estado e os endereços, `reset-pin` troca o PIN da conta pelo terminal, `mcp-url` mostra, gera ou revoga a URL do MCP por HTTP, `api-key` gera ou revoga a chave da API e `settings` mostra ou muda as permissões da API e do socket do Docker. O guia do usuário explica o uso completo no capítulo 12 (`docs/user/12-servico-web-api-e-mcp.md`). Só existe nas edições Remote, Server, Linux e Omarchy.

#### Sintaxe

```bash
{{bin}} service <run|install|uninstall|status|url|openapi|reset-pin|mcp-url|api-key|settings> [options]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

Nenhuma.

Sem subcomando, a ajuda sai com código 2. Com `--json`, o help vem em `data.help`.

#### Saída

Depende do subcommand. Consulte `service run`, `service install`, `service uninstall`, `service status`, `service url`, `service openapi`, `service reset-pin`, `service mcp-url`, `service api-key` e `service settings`.

#### Efeitos persistentes

`service run` grava `~/.setupvibe/service.db`, `~/.setupvibe/service.lock` e `~/.setupvibe/logs/service.log`; `service install` grava `/etc/systemd/system/setupvibe.service`.

#### Permissões

`run`, `status` e `url` rodam como o usuário da edição. `install` e `uninstall` mexem no systemd. Os passos de arquivo e de `systemctl` rodam com `sudo -n`. Em execução sem terminal, o sudo precisa funcionar sem senha.

#### Recusas e exit codes

Subcommand inválido: `USAGE` (2).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Sem TLS próprio: use o serviço atrás do Tailscale ou de um proxy, ou grave `service.host` como `127.0.0.1` para acesso só local. macOS, Windows e WSL não têm o serviço. A unit do systemd só é conferida por completo numa máquina real com systemd.

#### Exemplos

```bash
{{bin}} service run --port 8282   # sobe o serviço em primeiro plano numa porta escolhida
```

```bash
{{bin}} service install --dry-run   # mostra a unit e os passos sem gravar
```

```bash
{{bin}} service status --json   # unit, endereço, fontes e banco em JSON
```

```bash
{{bin}} service url   # endereços para abrir no navegador
```

```bash
{{bin}} service uninstall --yes   # para e remove a unit, mantendo o histórico
```

### `{{bin}} service run`

Roda o serviço em primeiro plano: servidor HTTP, coletor de estatísticas e banco. A option global `--service` faz o mesmo (`{{bin}} --service`). É o command que a unit do systemd executa.

#### Sintaxe

```bash
{{bin}} service run [--host <address>] [--port <number>]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--host` `<address>` | – | texto | chave `service.host` (`0.0.0.0`) | não | R, O, L, S | Endereço em que o serviço escuta; vence a chave `service.host`. |
| `--port` `<number>` | – | inteiro de 1 a 65535 | chave `service.port` (`7373`) | não | R, O, L, S | Porta TCP; vence a chave `service.port`. |

#### Saída

Avisa no stderr o endereço em que escuta e grava uma linha JSON por evento no stdout (para o journald) e em `logs/service.log`. `GET /healthz` responde `{"ok":true,"data":{"status":"ok"}}` sem versão, edição, máquina ou caminho; rota não registrada responde 404 com `{"ok":false,"error":{"code":"not_found","message":"Not found."}}`. Ao parar, `data` traz `stopped`, `host` e `port`. A API HTTP fica em `/api/v1/` (spec 0031), toda atrás da sessão ou da chave de API: leitura do sistema (`/system`), dos módulos da TUI da edição (`/modules`, `/inventory`, `/users`, `/doctor`, `/logs`, `/tailscale`, `/machine`, `/qemu` só na Omarchy, `/tailscale/netcheck` e a ficha de uma conta em `/users/:name`), resumo (`/overview`), estatísticas (`/stats/live`, `/stats/history` com `metric`, `period`, `from`, `to` e `step`, `/stats/forecast` para projeção de 48 h, `/stats/items`, `/disks`, `/directories`), Docker (`/docker/info`, `/docker/containers`, `/docker/services`, `/docker/networks`, `/docker/volumes`, `/docker/images`, só com o acesso ao Docker ligado) e operações (`POST /operations` planeja com `--dry-run` e executa com `confirm` e o `plan_id` do plano, `GET /operations`, `GET` e `DELETE /operations/:id`; só os commands com ação na tabela de paridade entre a TUI e a web passam, os demais recebem 403 `command_not_allowed`, e a senha de `user create` vai no campo `stdin_secret`, só com sessão, direto ao stdin do command, sem ser gravada). Cada entrada de `/modules` traz `access`: `session-or-key` quando a chave lê a rota do módulo, `session` quando só a sessão da web lê (o módulo Serviço). As Configurações ficam em `/api/v1/settings`, com a chave da API em `/settings/api-key` e a URL do MCP em `/settings/mcp-url`, só com sessão. Os tópicos `stats`, `docker`, `operations` e `overview` saem pelo WebSocket `/api/v1/live` e pelo SSE `/api/v1/events`. `GET /api/v1/openapi.json` traz o documento OpenAPI 3.1 das rotas da edição. Toda resposta usa o envelope `{"ok":true,"data":...}` ou `{"ok":false,"error":{"code","message","details"}}`.

Senha do sudo pela web (spec 0036): nesta edição o serviço roda como o usuário comum. O plano de uma operação traz `plan.sudo` com `required` (o plano roda algo com sudo; no `--dry-run --json` dos commands, o campo `sudoRequired`) e `passwordless` (o sudo não pede senha, pela mesma checagem `sudo -n true` da TUI). Quando o sudo pede senha, a web pede a senha do sudo no diálogo de confirmação e a envia em `sudo_secret` (1 a 4096 caracteres, uma linha), só com sessão do navegador: com a chave da API ou pelo MCP a resposta é 403 `session_required`. O serviço confere a senha uma vez com `sudo -S -k -p '' true` antes de consumir o plano; senha errada responde 403 `sudo_denied`, sem executar nada e com o plano ainda válido, e cinco erros em 15 minutos da mesma sessão ou do mesmo IP levam a 429 `too_many_attempts` com `Retry-After`, num limite próprio, separado do login, da chave da API e do MCP. A senha certa vai ao processo do command por um descritor herdado (`SETUPVIBE_SUDO_FD`, que carrega só o número), e cada passo com sudo roda `sudo -S -k -p ''` com a senha na primeira linha do stdin; com uma regra `NOPASSWD` a senha é descartada. Ela nunca fica no banco, no log, na resposta, nos eventos, no argv nem no ambiente, não é guardada entre operações e o serviço roda `sudo -k` ao fim de cada operação. Sem `sudo_secret`, a operação termina com o código 13 (`SUDO_PASSWORD`), como antes. Commands que chamam `sudo -n` direto (QEMU e `auto`) seguem exigindo sudo sem senha. O binário não tem TLS: `GET /api/v1/settings` traz `connection` com `secure` e `reason` (`https` por proxy local, `loopback`, `tailnet` ou `plain`), e a web mostra um aviso antes do campo quando a conexão não é segura. Para digitar a senha de outra máquina, acesse pelo Tailscale ou por um proxy com HTTPS. No terminal nada muda: o sudo pede a senha do jeito dele.

#### Efeitos persistentes

Cria `~/.setupvibe/service.db` (SQLite em WAL, modo 0600, migrations em `schema_migrations`), grava uma amostra por minuto em `samples`, `disk_samples` e `net_samples`, os dados do Docker em `docker_samples` e `container_samples` quando o acesso estiver ligado, tamanhos a cada 10 minutos em `size_measurements` (volumes, imagens e cache do Docker e os diretórios de `service.directories`) e as transições das fontes em `collector_events`. As operações pedidas pela API ficam em `operations` e seus eventos em `operation_events` (migration 0003), com o ator (`session`, `key:<prefixo>` ou `mcp`), e cada passo grava `operation_planned`, `operation_started`, `operation_finished` ou `operation_refused` no log, sem argumentos nem credenciais. Apaga sozinho o que passa de 7 dias. Segura `~/.setupvibe/service.lock` enquanto roda e grava `~/.setupvibe/logs/service.log` (0600, gira aos 10 MiB mantendo 3 arquivos).

#### Permissões

Roda como o usuário que rodou o comando. Não pede sudo. O socket do Docker só é aberto com o acesso habilitado.

#### Recusas e exit codes

Chave `service.host`, `service.port` ou `service.directories` inválida, banco de esquema mais novo que o binário ou banco corrompido: `CONFIG` (3). Porta ocupada ou endereço que não existe na máquina: `NETWORK_OR_API` (5), com host e porta na mensagem. Outro serviço vivo segura `service.lock`: `LOCKED` (30), com o PID dono. SIGTERM ou Ctrl+C param o serviço com checkpoint do banco e saída 0.

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

A API só executa os commands do catálogo fechado da edição, um por vez, sempre pelo próprio binário com `--json`; `tui`, `mcp`, `service`, `completion`, `credentials`, `config` e `edition` ficam fora, e `tailscale login`, `qemu vm console`, `proxmox guest console` e `proxmox node console` ficam só no terminal. Atende até 32 clientes ao vivo; plano vale 10 minutos; histórico de 7 dias. Sem TLS próprio. O serviço nunca apaga o banco: para zerar o histórico, pare o serviço e remova `service.db` à mão.

#### Exemplos

```bash
{{bin}} service run   # escuta no endereço das chaves (padrão 0.0.0.0:7373)
```

```bash
{{bin}} service run --host 127.0.0.1 --port 8282   # só local, numa porta escolhida
```

```bash
{{bin}} --service   # mesmo efeito de service run
```

```bash
{{bin}} service run --json   # resultado final em JSON ao parar
```

```bash
{{bin}} service run --host 0.0.0.0 --port 7474   # escuta em todas as interfaces na porta 7474
```

### `{{bin}} service install`

Instala a unit `setupvibe.service` do systemd, habilita no boot e inicia o serviço.

#### Sintaxe

```bash
{{bin}} service install [--dry-run] [--yes]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra a unit e os passos sem gravar nada nem rodar `systemctl`. |
| `--yes` | `-y` | flag | `false` | não | R, O, L, S | Não pede confirmação; obrigatório sem terminal. |

#### Saída

Com `--dry-run`, o conteúdo de `/etc/systemd/system/setupvibe.service` e os passos numerados; `data` traz `dryRun`, `unit` (`path`, `content`), `user`, `address`, `urls` e `steps`. Na execução, cada passo com ✓ ou ✗ e os endereços de `service url`; `data` traz `log` e `results`.

#### Efeitos persistentes

Grava `/etc/systemd/system/setupvibe.service` com modo 0644 (por arquivo temporário e `mv`, sem unit pela metade): `User=` é o usuário que rodou o comando, `Environment=PATH=` traz, sem repetição, `~/.local/bin`, `~/.local/share/mise/shims` e os diretórios do sistema, de `/usr/local/sbin` a `/bin`, `ExecStart=` é o caminho absoluto do binário seguido de `<edição> service run`, `Restart=always`, `RestartSec=5` e `WantedBy=multi-user.target`. Roda `systemctl daemon-reload` e `systemctl enable --now setupvibe.service`. A unit não carrega segredo.

#### Permissões

Os passos de arquivo e de `systemctl` rodam com `sudo -n`. Em execução sem terminal, o sudo precisa funcionar sem senha.

#### Recusas e exit codes

Sistema sem systemd (sem `/run/systemd/system`, como um contêiner ou o WSL 1): `UNSUPPORTED_SYSTEM` (11), com a sugestão de `service run` em primeiro plano. Sudo com senha sem terminal: `SUDO_PASSWORD` (13), antes de gravar qualquer arquivo. Passo com falha: `PARTIAL` (10). Sem `--yes` fora de um terminal: `USAGE` (2).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Uma unit por máquina. Depois de `upgrade` no mesmo caminho, basta reiniciar o serviço (`sudo systemctl restart setupvibe.service`). O teste automático não tem systemd como PID 1: confira a instalação numa máquina real.

#### Exemplos

```bash
{{bin}} service install --dry-run   # mostra a unit e os passos
```

```bash
{{bin}} service install --dry-run --json   # plano no envelope JSON
```

```bash
{{bin}} service install   # pergunta antes de instalar
```

```bash
{{bin}} service install --yes   # instala e inicia sem perguntar
```

```bash
{{bin}} service install --yes && {{bin}} service status   # instala e confere o estado
```

### `{{bin}} service uninstall`

Para e remove a unit do systemd. `service.db`, a conta e as chaves continuam no diretório de estado.

#### Sintaxe

```bash
{{bin}} service uninstall [--dry-run] [--yes]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra os passos sem mudar nada. |
| `--yes` | `-y` | flag | `false` | não | R, O, L, S | Não pede confirmação; obrigatório sem terminal. |

#### Saída

Cada passo com ✓ ou ✗ e o caminho do banco preservado. Sem unit, avisa que não havia o que remover. `data` traz `unit`, `installed` e `database`; na execução, `log` e `results`.

#### Efeitos persistentes

Roda `systemctl disable --now setupvibe.service`, apaga `/etc/systemd/system/setupvibe.service` e roda `systemctl daemon-reload`. Não apaga `~/.setupvibe/service.db` nem os dados da conta.

#### Permissões

Os passos de arquivo e de `systemctl` rodam com `sudo -n`. Em execução sem terminal, o sudo precisa funcionar sem senha.

#### Recusas e exit codes

Sem unit instalada: sai com 0 sem rodar nenhum `systemctl` que muda estado. Sistema sem systemd: `UNSUPPORTED_SYSTEM` (11). Sudo com senha sem terminal: `SUDO_PASSWORD` (13). Passo com falha: `PARTIAL` (10).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Para zerar o histórico, remova `~/.setupvibe/service.db` à mão depois de desinstalar.

#### Exemplos

```bash
{{bin}} service uninstall --dry-run   # mostra o que seria desfeito
```

```bash
{{bin}} service uninstall --yes   # para e remove a unit
```

```bash
{{bin}} service uninstall --yes --json   # resultado em JSON
```

```bash
{{bin}} service uninstall   # pergunta antes de remover
```

```bash
{{bin}} service uninstall --yes && {{bin}} service status   # remove e confere que a unit sumiu
```

### `{{bin}} service status`

Mostra a unit, o endereço, o último ciclo de coleta, o estado de cada fonte e o banco.

#### Sintaxe

```bash
{{bin}} service status
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

Nenhuma.

#### Saída

Texto em seções: serviço, fontes (`✓ ok`, `! unavailable`, `- disabled`, `✗ error`) e banco. `data` traz `unit` (`installed`, `active`, `enabled`, `pid`, `path`), `running` (PID do processo que segura `service.lock`), `address` (`host`, `port`: o endereço em que o serviço em execução escuta, gravado em `service.lock` depois do PID, que um `--host` ou `--port` do `service run` pode ter mudado; sem serviço rodando, o de `service.host` e `service.port`), `addressSource` (`running` ou `settings`; a linha `Address` do texto termina com `(in use)`, `(settings; the service is not running)` ou, com um serviço de versão anterior que não gravou o endereço, `(settings; restart the service to record the address in use)`), `lastCollectionAt`, `schemaVersion`, `sources` (`system`, `docker`, `sizes`, `database`, cada uma com `status` e `message`) e `database` (`path`, `exists`, `sizeBytes`, `tables` com as linhas de cada tabela). Enquanto a conta do serviço não existe, `data` traz também `setupRequired: true` e `setupCode` (o código de configuração em dois grupos); com a conta criada, `setupRequired` vale `false` e `setupCode` some. Com a conta criada, `data` traz também `api.enabled`, `docker.enabled`, `apiKey` (`exists` e o `prefix` de 8 caracteres) e `mcpUrl` (`enabled` e `prefix`); nem a chave nem o hash da URL aparecem. Com a conta criada, `data` traz também `loginLock`: `{ locked: false }` com a entrada aberta, ou `{ locked: true, until, retryAfter }` quando 20 PINs errados em uma hora travaram a entrada por 15 minutos; o texto mostra a linha `Entry` com o fim da trava e o command `service reset-pin`, que destrava. `data.update.installed` traz a versão do executável em disco e o reinício que ela pede (spec 0038): `{ version, restartRequired, restartCommand, restartMode }`, com `restartMode` `systemd` quando a unit existe (`systemctl restart setupvibe`, com `sudo` para o usuário comum) ou `manual` (a linha do `service run`). Com o serviço rodando, `restartRequired` é `true` quando o arquivo em disco é mais novo que a versão em execução; sem serviço rodando, vale `false`. Sem versão conhecida (binário rodando do código-fonte), `installed` é `null`. O texto mostra a linha `Executable`.

#### Efeitos persistentes

Nenhum. Abre `service.db` só para leitura.

#### Permissões

Nenhuma especial; consulta o systemd sem sudo.

#### Recusas e exit codes

Chave `service.host` ou `service.port` inválida, ou banco corrompido: `CONFIG` (3).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

O estado das fontes vem do último evento gravado pelo serviço; com o serviço parado, mostra o que valia quando ele parou.

#### Exemplos

```bash
{{bin}} service status   # resumo em texto
```

```bash
{{bin}} service status --json   # estado completo em JSON
```

```bash
{{bin}} service status --json | jq .data.sources   # só o estado das fontes
```

```bash
{{bin}} service status --no-color   # texto sem cores
```

```bash
{{bin}} service status --json | jq .data.database.sizeBytes   # tamanho do banco
```

### `{{bin}} service url`

Lista os endereços para abrir o serviço: um por interface útil, marcando o do Tailscale.

#### Sintaxe

```bash
{{bin}} service url
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

Nenhuma.

#### Saída

Uma linha por endereço `http://<ip>:<porta>` com o nome da interface e `Tailscale` quando for o caso. Nunca lista `0.0.0.0`, loopback ou interfaces de contêiner (`docker*`, `br-*`, `veth*`). Com um host específico, lista só esse endereço. Host e porta são os do serviço em execução, lidos de `service.lock`, inclusive quando ele subiu com `--host` ou `--port`; sem serviço rodando, são os de `service.host` e `service.port`, e o texto termina com a linha `From the settings (service.host, service.port): the service is not running.` `data` traz `address`, `addressSource` (`running` ou `settings`) e `urls` (`url`, `interface`, `tailscale`). Com um endereço, `data.api` traz `page` (`/api-docs`), `document` (`/api/v1/openapi.json`) e `urls` com os dois no primeiro endereço (o do Tailscale, quando há), e o texto termina com as linhas `API` e `OpenAPI`.

#### Efeitos persistentes

Nenhum.

#### Permissões

Nenhuma especial.

#### Recusas e exit codes

Chave `service.host` ou `service.port` inválida: `CONFIG` (3).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Lista só IPv4. Não confere se o serviço responde: o PID vivo em `service.lock` basta para `addressSource: running`. Use `service status` para o resto.

#### Exemplos

```bash
{{bin}} service url   # endereços em texto
```

```bash
{{bin}} service url --json   # endereços em JSON
```

```bash
{{bin}} service url --json | jq -r '.data.urls[] | select(.tailscale) | .url'   # só o endereço do Tailscale
```

```bash
{{bin}} config set service.port 8080 && {{bin}} service url   # troca a porta e lista de novo
```

```bash
{{bin}} service url --no-color   # texto sem cores
```

### `{{bin}} service openapi`

Imprime o documento OpenAPI 3.1 da API do serviço desta edição, sem o serviço rodando.

#### Sintaxe

```bash
{{bin}} service openapi
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

Nenhuma.

#### Saída

Em texto, o próprio documento JSON, indentado, pronto para um arquivo ou outra ferramenta. Com `--json`, o mesmo documento fica em `data` do envelope. É o documento que o serviço serve em `/api/v1/openapi.json` e que a tela API da web (`/api-docs`) explora: as rotas da edição com parâmetros, corpos, respostas, erros no envelope, `security` por rota e a marca `x-setupvibe-writes` nas rotas que alteram a máquina. Rotas que a edição não tem, como `/api/v1/qemu` fora da Omarchy, não aparecem.

#### Efeitos persistentes

Nenhum. Não abre `service.db` nem lê segredo.

#### Permissões

Nenhuma especial.

#### Recusas e exit codes

Termina sempre com `SUCCESS` (0) depois da verificação de início.

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Descreve as rotas desta versão do binário, não as de um serviço mais antigo que esteja rodando. O WebSocket `/api/v1/live` aparece só na descrição, porque o OpenAPI não descreve WebSocket.

#### Exemplos

```bash
{{bin}} service openapi > openapi.json   # grava o documento num arquivo
```

```bash
{{bin}} service openapi --json | jq '.data.paths | keys'   # lista as rotas
```

```bash
{{bin}} service openapi | jq '.info.version'   # versão da API
```

```bash
{{bin}} service openapi | jq '[.paths[][] | select(.["x-setupvibe-writes"])] | length'   # quantas rotas alteram a máquina
```

```bash
{{bin}} service openapi --no-color | head   # começo do documento
```

### `{{bin}} service reset-pin`

Define um novo PIN de 6 dígitos para a conta do serviço pelo terminal da máquina, encerra todas as sessões abertas na interface web e destrava a entrada quando ela está travada por excesso de PINs errados. É a recuperação de acesso quando o PIN foi esquecido. Substitui o `service reset-password` das versões anteriores, que não existe mais.

#### Sintaxe

```bash
{{bin}} service reset-pin [--pin-stdin]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--pin-stdin` | – | booleano | desligado | não | R, O, L, S | Lê o novo PIN da primeira linha do stdin, em vez de perguntar duas vezes no terminal. |

#### Saída

Num terminal, pergunta o novo PIN duas vezes, sem eco. Ao terminar, mostra quantas sessões foram encerradas e se a entrada foi destravada. `data` traz `sessionsRevoked` e `unlocked`. O PIN nunca aparece na saída, no log nem em `--json`.

#### Efeitos persistentes

Grava o hash argon2id do novo PIN em `~/.setupvibe/service.db` (tabela `account`), apaga todas as linhas de `sessions`, remove a trava global (`login.locked_until`), zera os PINs errados contados em `auth_attempts` e registra `pin_reset_cli` em `auth_events` e em `~/.setupvibe/logs/service.log`. Estatísticas, configurações do serviço, a chave da API e a URL do MCP continuam como estavam.

#### Permissões

Rode como o usuário que roda o serviço, dono de `service.db` (root na edição Server). O terminal da máquina é a prova de posse: não há pergunta pelo PIN antigo.

#### Recusas e exit codes

- Nenhuma conta criada ainda (ou `service.db` ausente): `NOT_FOUND` (6). Suba o serviço e crie a conta com o código de configuração.
- Sem terminal e sem `--pin-stdin`, os dois PINs digitados diferentes, PIN sem exatamente 6 dígitos ou PIN fraco (seis dígitos iguais, sequências como 123456, 654321 ou 012345 e PINs comuns como 121212 e 112233): `USAGE` (2). Nada muda.
- `service.db` sem permissão de escrita para o usuário: `PERMISSION` (7).
- `service.db` com esquema mais novo que o binário ou corrompido: `CONFIG` (3). O arquivo não é alterado.

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Há uma única conta por instalação, sem nome de usuário. Com o serviço rodando, a troca vale na hora (o banco usa WAL) e a próxima requisição de qualquer sessão recebe 401.

#### Exemplos

```bash
{{bin}} service reset-pin   # pede o novo PIN duas vezes, sem eco
```

```bash
printf '%s\n' "$NOVO_PIN" | {{bin}} service reset-pin --pin-stdin   # lê o PIN de uma linha do stdin
```

```bash
printf '%s\n' "$NOVO_PIN" | {{bin}} service reset-pin --pin-stdin --json   # envelope com data.sessionsRevoked e data.unlocked
```

```bash
{{bin}} service reset-pin && {{bin}} service status   # troca o PIN e confere que a entrada está aberta
```

```bash
{{bin}} service reset-pin --help   # options e exit codes
```

### `{{bin}} service mcp-url`

Mostra, gera ou revoga a URL do MCP por HTTP, o endereço `/mcp/<hash>` em que o serviço atende clientes MCP remotos com as mesmas tools do `mcp` por stdio, mais estatísticas e, com o acesso ao Docker ligado, Docker. O hash da URL é a única credencial.

#### Sintaxe

```bash
{{bin}} service mcp-url [--rotate | --revoke]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--rotate` | – | booleano | desligado | não | R, O, L, S | Gera uma URL nova e a mostra uma única vez; a anterior deixa de funcionar na requisição seguinte. |
| `--revoke` | – | booleano | desligado | não | R, O, L, S | Apaga a URL; todo endereço `/mcp/` responde 404 até uma nova ser gerada. |

#### Saída

Sem options, mostra se o MCP por HTTP está ligado, os 8 primeiros caracteres do hash, quando a URL foi gerada e quando foi usada pela última vez. `data` traz `enabled`, `prefix`, `created_at` e `last_used_at`. Com `--rotate`, mostra a URL completa (`http://<endereço>:<porta>/mcp/<hash de 43 caracteres>`, na porta em que o serviço em execução escuta, ou na de `service.port` sem serviço rodando, com o endereço do Tailscale quando houver) e `data.url`. Essa é a única vez que o hash aparece. Com `--revoke`, `data.revoked` diz se havia URL. O digest nunca aparece.

#### Efeitos persistentes

`--rotate` grava em `~/.setupvibe/service.db` (tabela `credentials`, tipo `mcp_url`) o digest SHA-256 de 32 bytes aleatórios, os 8 primeiros caracteres e a data; o hash não é gravado. `--revoke` apaga essa linha. O serviço lê a linha a cada requisição, então a troca e a revogação valem na hora, com o serviço rodando. Sem options, nada muda.

#### Permissões

Rode como o usuário que roda o serviço, dono de `service.db` (root na edição Server). Quem tem a URL tem o controle da máquina pelas tools do MCP: guarde-a como uma senha.

#### Recusas e exit codes

- `--rotate` junto com `--revoke`: `USAGE` (2). Nada muda.
- `service.db` sem permissão de escrita para o usuário: `PERMISSION` (7).
- `service.db` com esquema mais novo que o binário ou corrompido: `CONFIG` (3). O arquivo não é alterado.

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Há uma URL por instalação. O MCP por HTTP só responde enquanto o serviço roda (`service run` ou a unidade do systemd) e só `POST`, sem sessão. Cinco hashes errados do mesmo IP em 15 minutos fazem esse IP receber 429 em `/mcp/`, sem afetar o login da web. Uma tool que instala ou remove algo segue o contrato `dry_run` e `confirm` do stdio e fica registrada como operação com o ator `mcp`. O log de acesso mostra `/mcp/***`.

#### Exemplos

```bash
{{bin}} service mcp-url   # mostra se o MCP por HTTP está ligado e o prefixo da URL
```

```bash
{{bin}} service mcp-url --rotate   # gera a URL e a mostra uma única vez
```

```bash
{{bin}} service mcp-url --rotate --json | jq -r .data.url   # só a URL, para colar no cliente MCP
```

```bash
{{bin}} service mcp-url --revoke   # desliga o MCP por HTTP
```

```bash
{{bin}} service mcp-url --json   # estado em JSON, sem o hash
```

### `{{bin}} service api-key`

Agrupa a chave da API do serviço: `create` gera a chave `svk_...` e a mostra uma única vez, `revoke` a apaga. É o mesmo par de ações das Configurações da TUI e da interface web, pelo terminal da máquina.

#### Sintaxe

```bash
{{bin}} service api-key <create|revoke> [options]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

Nenhuma.

Sem subcomando, a ajuda sai com código 2. Com `--json`, o help vem em `data.help`.

#### Saída

Depende do subcommand. Consulte `service api-key create` e `service api-key revoke`.

#### Efeitos persistentes

Os subcommands gravam a tabela `credentials` de `~/.setupvibe/service.db` e os eventos `api_key_created` e `api_key_revoked` em `auth_events` e em `~/.setupvibe/logs/service.log`.

#### Permissões

Rode como o usuário que roda o serviço, dono de `service.db` (root na edição Server).

#### Recusas e exit codes

Subcommand inválido: `USAGE` (2).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Há uma única chave por instalação. A API só aceita a chave enquanto a permissão da API estiver ligada (`service settings --api on`).

#### Exemplos

```bash
{{bin}} service api-key create   # gera a chave e a mostra uma vez
```

```bash
{{bin}} service api-key create --dry-run   # diz se haveria troca, sem gravar
```

```bash
{{bin}} service api-key revoke   # revoga a chave atual
```

```bash
{{bin}} service api-key create --json | jq -r .data.key   # só a chave, para guardar num cofre
```

```bash
{{bin}} service api-key --help   # lista os subcommands
```

### `{{bin}} service api-key create`

Gera a chave da API do serviço (`svk_` seguido de 32 bytes aleatórios) e a mostra uma única vez. A chave anterior para de funcionar na hora.

#### Sintaxe

```bash
{{bin}} service api-key create [--dry-run]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--dry-run` | – | booleano | desligado | não | R, O, L, S | Mostra se haveria troca de chave e o prefixo da atual, sem gravar. |

#### Saída

Em texto, mostra a chave, o aviso de que ela não aparece de novo e o command para revogá-la. `data` traz `key`, `prefix` (8 caracteres), `createdAt` e `replaced`. Com `--dry-run`, `data` traz `dryRun` e `replaces` (o prefixo da chave atual ou `null`). A chave aparece só nesta saída: nunca no log, em `service status` nem nas Configurações.

#### Efeitos persistentes

Grava em `credentials` de `~/.setupvibe/service.db` só o SHA-256 da chave e os 8 primeiros caracteres, apagando a chave anterior, e registra `api_key_created` com o prefixo em `auth_events` e em `~/.setupvibe/logs/service.log`. `--dry-run` não grava nada.

#### Permissões

Rode como o usuário que roda o serviço, dono de `service.db` (root na edição Server). O terminal da máquina é a prova de posse: não há pergunta pela senha.

#### Recusas e exit codes

- Nenhuma conta criada ainda (ou `service.db` ausente): `NOT_FOUND` (6). Suba o serviço e crie a conta com o código de configuração.
- `service.db` sem permissão de escrita para o usuário: `PERMISSION` (7).
- `service.db` com esquema mais novo que o binário ou corrompido: `CONFIG` (3). O arquivo não é alterado.

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Guarde a chave como uma senha: não há como mostrá-la de novo, só gerar outra. Com o serviço rodando, a troca vale na próxima requisição (o banco usa WAL). Cinco chaves erradas do mesmo IP em 15 minutos levam a 429 `too_many_attempts` por um limite próprio, separado do login.

#### Exemplos

```bash
{{bin}} service api-key create   # gera e mostra a chave
```

```bash
{{bin}} service api-key create --dry-run   # prévia sem gravar
```

```bash
{{bin}} service api-key create --json   # envelope com data.key e data.prefix
```

```bash
{{bin}} service api-key create --json | jq -r .data.key   # só a chave
```

```bash
{{bin}} service api-key create && {{bin}} service settings --api on   # gera a chave e liga a API
```

### `{{bin}} service api-key revoke`

Revoga a chave da API do serviço. Requisições com a chave antiga passam a receber 401 `invalid_key` na hora. Repetir o command não muda nada.

#### Sintaxe

```bash
{{bin}} service api-key revoke [--dry-run]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--dry-run` | – | booleano | desligado | não | R, O, L, S | Mostra se há chave a revogar e o prefixo dela, sem apagar. |

#### Saída

Em texto, confirma a revogação ou avisa que não havia chave. `data` traz `revoked` (`true` quando apagou, `false` quando não havia chave). Com `--dry-run`, `data` traz `dryRun` e `revokes` (o prefixo ou `null`).

#### Efeitos persistentes

Apaga a linha `api_key` de `credentials` em `~/.setupvibe/service.db` e registra `api_key_revoked` em `auth_events` e em `~/.setupvibe/logs/service.log`, só quando havia chave. `--dry-run` não grava nada.

#### Permissões

Rode como o usuário que roda o serviço, dono de `service.db` (root na edição Server). O terminal da máquina é a prova de posse: não há pergunta pela senha.

#### Recusas e exit codes

- Nenhuma conta criada ainda (ou `service.db` ausente): `NOT_FOUND` (6). Suba o serviço e crie a conta com o código de configuração.
- `service.db` sem permissão de escrita para o usuário: `PERMISSION` (7).
- `service.db` com esquema mais novo que o binário ou corrompido: `CONFIG` (3). O arquivo não é alterado.

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Revogar não desliga a permissão da API: a interface web segue pela sessão e uma chave nova volta a funcionar logo depois de criada.

#### Exemplos

```bash
{{bin}} service api-key revoke   # revoga a chave
```

```bash
{{bin}} service api-key revoke --dry-run   # mostra o prefixo que seria revogado
```

```bash
{{bin}} service api-key revoke --json   # envelope com data.revoked
```

```bash
{{bin}} service api-key revoke && {{bin}} service status   # revoga e confere o estado
```

```bash
{{bin}} service api-key revoke --help   # options e exit codes
```

### `{{bin}} service settings`

Mostra ou muda as duas permissões do serviço, as mesmas das Configurações da TUI e da interface web: se a API aceita a chave e se o serviço pode abrir o socket do Docker. Também diz se o socket abre para o usuário do serviço.

#### Sintaxe

```bash
{{bin}} service settings [--api <on|off>] [--docker <on|off>] [--dry-run]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--api` | – | `on`, `off` | mantém o valor atual | não | R, O, L, S | Liga ou desliga a API (requisições com a chave). |
| `--docker` | – | `on`, `off` | mantém o valor atual | não | R, O, L, S | Liga ou desliga o acesso ao socket do Docker. |
| `--dry-run` | – | booleano | desligado | não | R, O, L, S | Mostra o resultado e o que mudaria, sem gravar. |

#### Saída

Em texto, mostra a tabela com API, acesso ao Docker e socket do Docker. `data` traz `apiEnabled`, `dockerEnabled`, `docker.socketAccessible` (com `docker.hint` quando o socket não abre) e `changed`, a lista dos campos alterados. Com `--dry-run`, `data` traz também `dryRun`.

#### Efeitos persistentes

Com `--api` ou `--docker`, grava `api.enabled` e `docker.enabled` em `service_settings` de `~/.setupvibe/service.db` e registra um `settings_changed` por campo em `auth_events` e em `~/.setupvibe/logs/service.log`. Sem essas options ou com `--dry-run`, só lê.

#### Permissões

Rode como o usuário que roda o serviço, dono de `service.db` (root na edição Server). O terminal da máquina é a prova de posse: não há pergunta pela senha.

#### Recusas e exit codes

- Valor de `--api` ou `--docker` diferente de `on` e `off`: `USAGE` (2). Nada muda.
- Nenhuma conta criada ainda (ou `service.db` ausente): `NOT_FOUND` (6). Suba o serviço e crie a conta com o código de configuração.
- `service.db` sem permissão de escrita para o usuário: `PERMISSION` (7).
- `service.db` com esquema mais novo que o binário ou corrompido: `CONFIG` (3). O arquivo não é alterado.

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

O serviço em execução aplica a mudança na próxima requisição; as estatísticas do Docker voltam na próxima coleta. Ligar o Docker sem o socket acessível grava a escolha, e `socketAccessible` fica falso até o usuário do serviço entrar no grupo `docker`.

#### Exemplos

```bash
{{bin}} service settings   # mostra as permissões
```

```bash
{{bin}} service settings --api on --dry-run   # prévia de ligar a API
```

```bash
{{bin}} service settings --api on --docker off   # liga a API e desliga o Docker
```

```bash
{{bin}} service settings --docker on --json   # envelope com data.docker.socketAccessible
```

```bash
{{bin}} service settings --json | jq .data.apiEnabled   # só o estado da API
```

### `{{bin}} docker`

Reúne a leitura e as ações do Docker local pela API da Engine, sem o CLI `docker`: `info`, `containers`, `services`, `networks`, `volumes`, `images` e os grupos `container`, `image`, `volume` e `network`.

#### Sintaxe

```bash
{{bin}} docker <subcommand> [options]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

Nenhuma.

#### Saída

Sem subcommand, a ajuda do grupo com a lista de subcommands.

#### Efeitos persistentes

Nenhum. Cada subcommand descreve o que grava.

#### Permissões

Acesso ao socket do Docker (`/var/run/docker.sock`, ou o caminho de `DOCKER_HOST` com `unix://`): root ou um usuário do grupo `docker`. Com uma conta do serviço neste home, o acesso ao Docker das configurações do serviço precisa estar ligado.

#### Recusas e exit codes

Sem subcommand, imprime a ajuda do grupo e sai com `USAGE` (2).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

O grupo em si não lê a Engine; veja os subcommands.

#### Exemplos

```bash
{{bin}} docker info   # leitura da Engine
```

```bash
{{bin}} docker containers --json   # contêineres em JSON
```

```bash
{{bin}} docker volumes   # volumes e tamanhos
```

```bash
{{bin}} docker container stop web-1 --dry-run   # plano sem parar
```

```bash
{{bin}} docker image remove nginx:1.27 --dry-run   # plano sem remover
```

### `{{bin}} docker info`

Mostra a versão da Engine, as contagens de contêineres, imagens e volumes e o uso de disco medido pelo serviço.

#### Sintaxe

```bash
{{bin}} docker info
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

Nenhuma.

#### Saída

Texto com a versão da Engine e da API negociada, os contêineres por estado (rodando, pausados, parados), as imagens, os volumes e o uso de disco. `data` traz `version`, `api_version`, `containers` (`running`, `paused`, `stopped`), `images`, `volumes` e `disk` com os tamanhos da última medição do serviço.

#### Efeitos persistentes

Nenhum. Lê a Engine pelo socket e, para os tamanhos, o banco do serviço só para leitura.

#### Permissões

Acesso ao socket do Docker (`/var/run/docker.sock`, ou o caminho de `DOCKER_HOST` com `unix://`): root ou um usuário do grupo `docker`. Com uma conta do serviço neste home, o acesso ao Docker das configurações do serviço precisa estar ligado.

#### Recusas e exit codes

Acesso ao Docker desligado nas configurações do serviço: `PERMISSION` (7), sem abrir o socket. Socket sem permissão de leitura: `PERMISSION` (7). Docker ausente (socket inexistente): `NOT_FOUND` (6), com o comando `install docker` da edição. Engine que não responde ou responde com erro: `NETWORK_OR_API` (5).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Os dados valem para o momento da leitura. CPU e memória vêm da última amostra do serviço; sem o serviço rodando, aparecem como `-`.

#### Exemplos

```bash
{{bin}} docker info   # resumo da Engine
```

```bash
{{bin}} docker info --json   # resumo em JSON
```

```bash
{{bin}} docker info --json | jq .data.version   # só a versão
```

```bash
{{bin}} docker info --json | jq .data.containers   # contêineres por estado
```

```bash
{{bin}} docker info --no-color   # texto sem cores
```

### `{{bin}} docker containers`

Lista os contêineres com ID curto, nome, imagem, estado, situação, portas, CPU, memória e criação.

#### Sintaxe

```bash
{{bin}} docker containers
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

Nenhuma.

#### Saída

Tabela com `ID`, `NAME`, `IMAGE`, `STATE`, `STATUS`, `PORTS` (`8080→80/tcp`), `CPU`, `MEMORY` e `CREATED`. `data` é a lista com `id`, `short_id`, `name`, `image`, `state`, `status`, `ports` (`ip`, `private`, `public`, `type`), `cpu_percent`, `mem_bytes` e `created`.

#### Efeitos persistentes

Nenhum. Lê a Engine pelo socket e, para os tamanhos, o banco do serviço só para leitura.

#### Permissões

Acesso ao socket do Docker (`/var/run/docker.sock`, ou o caminho de `DOCKER_HOST` com `unix://`): root ou um usuário do grupo `docker`. Com uma conta do serviço neste home, o acesso ao Docker das configurações do serviço precisa estar ligado.

#### Recusas e exit codes

Acesso ao Docker desligado nas configurações do serviço: `PERMISSION` (7), sem abrir o socket. Socket sem permissão de leitura: `PERMISSION` (7). Docker ausente (socket inexistente): `NOT_FOUND` (6), com o comando `install docker` da edição. Engine que não responde ou responde com erro: `NETWORK_OR_API` (5).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Os dados valem para o momento da leitura. CPU e memória vêm da última amostra do serviço; sem o serviço rodando, aparecem como `-`.

#### Exemplos

```bash
{{bin}} docker containers   # todos os contêineres
```

```bash
{{bin}} docker containers --json   # lista em JSON
```

```bash
{{bin}} docker containers --json | jq -r '.data[] | select(.state == "running") | .name'   # só os que estão rodando
```

```bash
{{bin}} docker containers --json | jq '.data | length'   # quantos contêineres
```

```bash
{{bin}} docker containers --no-color   # tabela sem cores
```

### `{{bin}} docker services`

Lista os serviços do Swarm com modo, réplicas e imagem; fora de um manager do Swarm, a lista sai vazia.

#### Sintaxe

```bash
{{bin}} docker services
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

Nenhuma.

#### Saída

Tabela com `NAME`, `MODE`, `REPLICAS` e `IMAGE`. `data` é a lista com `id`, `name`, `mode` (`replicated` ou `global`), `replicas` (`null` no modo global) e `image`.

#### Efeitos persistentes

Nenhum. Lê a Engine pelo socket e, para os tamanhos, o banco do serviço só para leitura.

#### Permissões

Acesso ao socket do Docker (`/var/run/docker.sock`, ou o caminho de `DOCKER_HOST` com `unix://`): root ou um usuário do grupo `docker`. Com uma conta do serviço neste home, o acesso ao Docker das configurações do serviço precisa estar ligado.

#### Recusas e exit codes

Acesso ao Docker desligado nas configurações do serviço: `PERMISSION` (7), sem abrir o socket. Socket sem permissão de leitura: `PERMISSION` (7). Docker ausente (socket inexistente): `NOT_FOUND` (6), com o comando `install docker` da edição. Engine que não responde ou responde com erro: `NETWORK_OR_API` (5).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Fora de um manager do Swarm a lista sai vazia, sem erro. Os serviços não têm ações por aqui.

#### Exemplos

```bash
{{bin}} docker services   # serviços do Swarm
```

```bash
{{bin}} docker services --json   # lista em JSON
```

```bash
{{bin}} docker services --json | jq -r '.data[] | "\(.name) \(.replicas)"'   # nome e réplicas
```

```bash
{{bin}} docker services --json | jq '[.data[] | select(.mode == "global")]'   # só os globais
```

```bash
{{bin}} docker services --no-color   # tabela sem cores
```

### `{{bin}} docker networks`

Lista as redes com driver, escopo e contêineres ligados.

#### Sintaxe

```bash
{{bin}} docker networks
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

Nenhuma.

#### Saída

Tabela com `ID`, `NAME`, `DRIVER`, `SCOPE` e `CONTAINERS`. `data` é a lista com `id`, `name`, `driver`, `scope` e `containers` (quantidade).

#### Efeitos persistentes

Nenhum. Lê a Engine pelo socket e, para os tamanhos, o banco do serviço só para leitura.

#### Permissões

Acesso ao socket do Docker (`/var/run/docker.sock`, ou o caminho de `DOCKER_HOST` com `unix://`): root ou um usuário do grupo `docker`. Com uma conta do serviço neste home, o acesso ao Docker das configurações do serviço precisa estar ligado.

#### Recusas e exit codes

Acesso ao Docker desligado nas configurações do serviço: `PERMISSION` (7), sem abrir o socket. Socket sem permissão de leitura: `PERMISSION` (7). Docker ausente (socket inexistente): `NOT_FOUND` (6), com o comando `install docker` da edição. Engine que não responde ou responde com erro: `NETWORK_OR_API` (5).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Os dados valem para o momento da leitura. CPU e memória vêm da última amostra do serviço; sem o serviço rodando, aparecem como `-`.

#### Exemplos

```bash
{{bin}} docker networks   # redes da Engine
```

```bash
{{bin}} docker networks --json   # lista em JSON
```

```bash
{{bin}} docker networks --json | jq -r '.data[] | select(.containers == 0) | .name'   # redes sem contêineres
```

```bash
{{bin}} docker networks --json | jq -r '.data[] | select(.driver == "overlay") | .name'   # redes overlay
```

```bash
{{bin}} docker networks --no-color   # tabela sem cores
```

### `{{bin}} docker volumes`

Lista os volumes com driver, ponto de montagem e o tamanho da última medição do serviço.

#### Sintaxe

```bash
{{bin}} docker volumes
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

Nenhuma.

#### Saída

Tabela com `NAME`, `DRIVER`, `MOUNTPOINT`, `SIZE` e `MEASURED`. Sem medição, o tamanho aparece como `measuring`. `data` é a lista com `name`, `driver`, `mountpoint`, `size_bytes` (`null` sem medição) e `size_measured_at`.

#### Efeitos persistentes

Nenhum. Lê a Engine pelo socket e, para os tamanhos, o banco do serviço só para leitura.

#### Permissões

Acesso ao socket do Docker (`/var/run/docker.sock`, ou o caminho de `DOCKER_HOST` com `unix://`): root ou um usuário do grupo `docker`. Com uma conta do serviço neste home, o acesso ao Docker das configurações do serviço precisa estar ligado.

#### Recusas e exit codes

Acesso ao Docker desligado nas configurações do serviço: `PERMISSION` (7), sem abrir o socket. Socket sem permissão de leitura: `PERMISSION` (7). Docker ausente (socket inexistente): `NOT_FOUND` (6), com o comando `install docker` da edição. Engine que não responde ou responde com erro: `NETWORK_OR_API` (5).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

O tamanho vem da medição periódica do serviço (`du` dos volumes); sem o serviço instalado, os tamanhos ficam como `measuring`.

#### Exemplos

```bash
{{bin}} docker volumes   # volumes e tamanhos
```

```bash
{{bin}} docker volumes --json   # lista em JSON
```

```bash
{{bin}} docker volumes --json | jq -r '.data[] | select(.size_bytes == null) | .name'   # volumes ainda sem medição
```

```bash
{{bin}} docker volumes --json | jq '[.data[].size_bytes // 0] | add'   # soma dos tamanhos medidos
```

```bash
{{bin}} docker volumes --no-color   # tabela sem cores
```

### `{{bin}} docker images`

Lista as imagens com tags, tamanho, criação e quantos contêineres usam cada uma.

#### Sintaxe

```bash
{{bin}} docker images
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

Nenhuma.

#### Saída

Tabela com `ID`, `TAGS`, `SIZE`, `CREATED` e `IN USE`. `data` é a lista com `id`, `tags`, `size_bytes`, `created` e `in_use` (contêineres que usam a imagem, parados incluídos).

#### Efeitos persistentes

Nenhum. Lê a Engine pelo socket e, para os tamanhos, o banco do serviço só para leitura.

#### Permissões

Acesso ao socket do Docker (`/var/run/docker.sock`, ou o caminho de `DOCKER_HOST` com `unix://`): root ou um usuário do grupo `docker`. Com uma conta do serviço neste home, o acesso ao Docker das configurações do serviço precisa estar ligado.

#### Recusas e exit codes

Acesso ao Docker desligado nas configurações do serviço: `PERMISSION` (7), sem abrir o socket. Socket sem permissão de leitura: `PERMISSION` (7). Docker ausente (socket inexistente): `NOT_FOUND` (6), com o comando `install docker` da edição. Engine que não responde ou responde com erro: `NETWORK_OR_API` (5).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Os dados valem para o momento da leitura. CPU e memória vêm da última amostra do serviço; sem o serviço rodando, aparecem como `-`.

#### Exemplos

```bash
{{bin}} docker images   # imagens locais
```

```bash
{{bin}} docker images --json   # lista em JSON
```

```bash
{{bin}} docker images --json | jq -r '.data[] | select(.in_use == 0) | .tags[0]'   # imagens sem uso
```

```bash
{{bin}} docker images --json | jq '[.data[].size_bytes] | add'   # espaço total das imagens
```

```bash
{{bin}} docker images --no-color   # tabela sem cores
```

### `{{bin}} docker logs`

Lê ou acompanha ao vivo os logs de um contêiner ou de um serviço do Docker Swarm pela Docker Engine API.

#### Sintaxe

```bash
{{bin}} docker logs <kind> <ref> [--follow] [--tail <lines>] [--since <duration>] [--timestamps]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `kind` | – | `container`, `service` | – | sim | R, O, L, S | Tipo do alvo dos logs. |
| `ref` | – | texto | – | sim | R, O, L, S | ID completo, ID curto ou nome do contêiner ou serviço. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--follow` | `-f` | flag | `false` | não | R, O, L, S | Acompanha novas linhas ao vivo até interrupção. |
| `--tail` `<lines>` | `-n` | inteiro de 1 a 5000 | `200` | não | R, O, L, S | Quantidade de linhas finais a ler antes de encerrar ou seguir o fluxo. |
| `--since` `<duration>` | – | texto | – | não | R, O, L, S | Mostra linhas desde uma duração relativa (`10m`, `1h`), timestamp Unix ou data ISO 8601. |
| `--timestamps` | `-t` | flag | `true` | não | R, O, L, S | Inclui o horário de cada linha na saída. |

#### Saída

Em texto, imprime cada linha com horário (quando ativo), tarefa e nó entre colchetes para serviços do Swarm (`[tarefa@no]`) e `[stderr]` nas linhas de erro. Sem linhas no período, imprime `No log lines in this range.`. Com `--json`, `data` traz `kind`, `ref`, `lines` (objetos com `ts`, `stream`, `line` e, em serviços, `task` e `node`) e `truncated`. Com `--follow --json`, emite uma linha JSON por evento e encerra com `data.streamed`.

#### Efeitos persistentes

Nenhum. O log é lido sempre da Engine e não é gravado em `service.db`.

#### Permissões

Acesso ao socket do Docker (`/var/run/docker.sock`, ou o caminho de `DOCKER_HOST` com `unix://`): root ou um usuário do grupo `docker`. Com uma conta do serviço neste home, o acesso ao Docker das configurações do serviço precisa estar ligado.

#### Recusas e exit codes

Acesso ao Docker desligado nas configurações do serviço: `PERMISSION` (7), sem abrir o socket. Socket sem permissão de leitura: `PERMISSION` (7). Docker ausente (socket inexistente) ou alvo inexistente: `NOT_FOUND` (6). `kind`, `--tail` ou `--since` inválidos: `USAGE` (2). Engine sem resposta, erro da Engine ou Swarm inativo ao ler serviço: `NETWORK_OR_API` (5). Ctrl+C durante `--follow`: `INTERRUPTED` (130).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

`--tail` aceita no máximo 5000 linhas e cada linha é cortada em 16 KiB com marca de corte. Contêineres com TTY vêm com `stream: "tty"`, sem separação entre stdout e stderr.

#### Exemplos

```bash
{{bin}} docker logs container web-1 --tail 200   # últimas 200 linhas do contêiner
```

```bash
{{bin}} docker logs service app_web --since 10m --json   # linhas dos últimos 10 minutos em JSON
```

```bash
{{bin}} docker logs container web-1 --follow --timestamps   # acompanha o log ao vivo com horário
```

```bash
{{bin}} docker logs service app_web -n 50 --no-color   # últimas 50 linhas sem cores ANSI
```

```bash
{{bin}} docker logs service app_web --follow --json   # fluxo contínuo em NDJSON
```

### `{{bin}} docker container`

Reúne as ações sobre um contêiner: `start`, `stop`, `restart` e `remove`.

#### Sintaxe

```bash
{{bin}} docker container <subcommand> [options]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

Nenhuma.

#### Saída

Sem subcommand, a ajuda do grupo com a lista de subcommands.

#### Efeitos persistentes

Nenhum. Cada subcommand descreve o que grava.

#### Permissões

Acesso ao socket do Docker (`/var/run/docker.sock`, ou o caminho de `DOCKER_HOST` com `unix://`): root ou um usuário do grupo `docker`. Com uma conta do serviço neste home, o acesso ao Docker das configurações do serviço precisa estar ligado.

#### Recusas e exit codes

Sem subcommand, imprime a ajuda do grupo e sai com `USAGE` (2).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

O grupo em si não lê a Engine; veja os subcommands.

#### Exemplos

```bash
{{bin}} docker container start web-1   # inicia o contêiner
```

```bash
{{bin}} docker container stop web-1 --dry-run   # plano sem parar
```

```bash
{{bin}} docker container restart web-1 --json   # reinício com resultado em JSON
```

```bash
{{bin}} docker container remove web-1 --yes --dry-run   # plano da remoção
```

```bash
{{bin}} docker containers --json   # contêineres em JSON
```

### `{{bin}} docker container start`

Inicia um contêiner parado.

#### Sintaxe

```bash
{{bin}} docker container start <container> [--dry-run]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `container` | – | texto | – | sim | R, O, L, S | Item da ação: o ID completo, o ID curto ou o nome do contêiner. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano (item, estado atual e passo) sem chamar a Engine para a ação. |

#### Saída

Texto com `✓`, a ação, o nome, o ID curto e o estado depois da ação (`running`). `data` traz `kind`, `action`, `target`, `name`, `state` e `log` (caminho do registro da execução). Com `--dry-run`, `data` traz `dryRun: true` e `steps`.

#### Efeitos persistentes

Grava o registro da execução em `~/.setupvibe/logs/` com os eventos de início e fim, que a aba Logs da TUI e a web mostram. Com `--dry-run`, nada é gravado.

#### Permissões

Acesso ao socket do Docker (`/var/run/docker.sock`, ou o caminho de `DOCKER_HOST` com `unix://`): root ou um usuário do grupo `docker`. Com uma conta do serviço neste home, o acesso ao Docker das configurações do serviço precisa estar ligado.

#### Recusas e exit codes

Acesso ao Docker desligado nas configurações do serviço: `PERMISSION` (7), sem abrir o socket. Socket sem permissão de leitura: `PERMISSION` (7). Docker ausente (socket inexistente): `NOT_FOUND` (6), com o comando `install docker` da edição. Engine que não responde ou responde com erro: `NETWORK_OR_API` (5).

Item inexistente: `NOT_FOUND` (6). A Engine recusou a ação: `NETWORK_OR_API` (5), com a mensagem da Engine. Ctrl+C durante a ação: `INTERRUPTED` (130).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Nunca força: a ação equivale à da Engine sem `force`. O SetupVibe não reinicia o serviço do Docker nem mexe em contêineres que você não nomeou.

#### Exemplos

```bash
{{bin}} docker container start web-1 --dry-run   # plano sem executar
```

```bash
{{bin}} docker container start web-1   # executa a ação
```

```bash
{{bin}} docker container start web-1 --json   # resultado em JSON
```

```bash
{{bin}} docker container start web-1 && {{bin}} docker containers   # acompanha o estado depois
```

```bash
{{bin}} docker container start a1b2c3d4e5f6 --dry-run --json   # pelo ID curto
```

### `{{bin}} docker container stop`

Para um contêiner em execução, com o tempo de parada padrão da Engine.

#### Sintaxe

```bash
{{bin}} docker container stop <container> [--dry-run]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `container` | – | texto | – | sim | R, O, L, S | Item da ação: o ID completo, o ID curto ou o nome do contêiner. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano (item, estado atual e passo) sem chamar a Engine para a ação. |

#### Saída

Texto com `✓`, a ação, o nome, o ID curto e o estado depois da ação (`exited`). `data` traz `kind`, `action`, `target`, `name`, `state` e `log` (caminho do registro da execução). Com `--dry-run`, `data` traz `dryRun: true` e `steps`.

#### Efeitos persistentes

Grava o registro da execução em `~/.setupvibe/logs/` com os eventos de início e fim, que a aba Logs da TUI e a web mostram. Com `--dry-run`, nada é gravado.

#### Permissões

Acesso ao socket do Docker (`/var/run/docker.sock`, ou o caminho de `DOCKER_HOST` com `unix://`): root ou um usuário do grupo `docker`. Com uma conta do serviço neste home, o acesso ao Docker das configurações do serviço precisa estar ligado.

#### Recusas e exit codes

Acesso ao Docker desligado nas configurações do serviço: `PERMISSION` (7), sem abrir o socket. Socket sem permissão de leitura: `PERMISSION` (7). Docker ausente (socket inexistente): `NOT_FOUND` (6), com o comando `install docker` da edição. Engine que não responde ou responde com erro: `NETWORK_OR_API` (5).

Item inexistente: `NOT_FOUND` (6). A Engine recusou a ação: `NETWORK_OR_API` (5), com a mensagem da Engine. Ctrl+C durante a ação: `INTERRUPTED` (130).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Nunca força: a ação equivale à da Engine sem `force`. O SetupVibe não reinicia o serviço do Docker nem mexe em contêineres que você não nomeou. A ação espera a Engine por até 60 s.

#### Exemplos

```bash
{{bin}} docker container stop web-1 --dry-run   # plano sem executar
```

```bash
{{bin}} docker container stop web-1   # executa a ação
```

```bash
{{bin}} docker container stop web-1 --json   # resultado em JSON
```

```bash
{{bin}} docker container stop web-1 && {{bin}} docker containers   # acompanha o estado depois
```

```bash
{{bin}} docker container stop a1b2c3d4e5f6 --dry-run --json   # pelo ID curto
```

### `{{bin}} docker container restart`

Reinicia um contêiner: para e inicia de novo.

#### Sintaxe

```bash
{{bin}} docker container restart <container> [--dry-run]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `container` | – | texto | – | sim | R, O, L, S | Item da ação: o ID completo, o ID curto ou o nome do contêiner. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano (item, estado atual e passo) sem chamar a Engine para a ação. |

#### Saída

Texto com `✓`, a ação, o nome, o ID curto e o estado depois da ação (`running`). `data` traz `kind`, `action`, `target`, `name`, `state` e `log` (caminho do registro da execução). Com `--dry-run`, `data` traz `dryRun: true` e `steps`.

#### Efeitos persistentes

Grava o registro da execução em `~/.setupvibe/logs/` com os eventos de início e fim, que a aba Logs da TUI e a web mostram. Com `--dry-run`, nada é gravado.

#### Permissões

Acesso ao socket do Docker (`/var/run/docker.sock`, ou o caminho de `DOCKER_HOST` com `unix://`): root ou um usuário do grupo `docker`. Com uma conta do serviço neste home, o acesso ao Docker das configurações do serviço precisa estar ligado.

#### Recusas e exit codes

Acesso ao Docker desligado nas configurações do serviço: `PERMISSION` (7), sem abrir o socket. Socket sem permissão de leitura: `PERMISSION` (7). Docker ausente (socket inexistente): `NOT_FOUND` (6), com o comando `install docker` da edição. Engine que não responde ou responde com erro: `NETWORK_OR_API` (5).

Item inexistente: `NOT_FOUND` (6). A Engine recusou a ação: `NETWORK_OR_API` (5), com a mensagem da Engine. Ctrl+C durante a ação: `INTERRUPTED` (130).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Nunca força: a ação equivale à da Engine sem `force`. O SetupVibe não reinicia o serviço do Docker nem mexe em contêineres que você não nomeou. A ação espera a Engine por até 60 s.

#### Exemplos

```bash
{{bin}} docker container restart web-1 --dry-run   # plano sem executar
```

```bash
{{bin}} docker container restart web-1   # executa a ação
```

```bash
{{bin}} docker container restart web-1 --json   # resultado em JSON
```

```bash
{{bin}} docker container restart web-1 && {{bin}} docker containers   # acompanha o estado depois
```

```bash
{{bin}} docker container restart a1b2c3d4e5f6 --dry-run --json   # pelo ID curto
```

### `{{bin}} docker container remove`

Remove um contêiner parado, sem forçar; um contêiner rodando é recusado.

#### Sintaxe

```bash
{{bin}} docker container remove <container> [--yes] [--dry-run]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `container` | – | texto | – | sim | R, O, L, S | Item da ação: o ID completo, o ID curto ou o nome do contêiner. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--yes` | – | flag | `false` | não | R, O, L, S | Confirma a remoção sem perguntar. Obrigatória fora de um terminal interativo. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano (item, estado atual e passo) sem chamar a Engine para a ação. |

#### Saída

Texto com `✓`, a ação, o nome, o ID curto e o estado depois da ação (removido). `data` traz `kind`, `action`, `target`, `name`, `state` e `log` (caminho do registro da execução). Com `--dry-run`, `data` traz `dryRun: true` e `steps`.

#### Efeitos persistentes

Grava o registro da execução em `~/.setupvibe/logs/` com os eventos de início e fim, que a aba Logs da TUI e a web mostram. Com `--dry-run`, nada é gravado.

#### Permissões

Acesso ao socket do Docker (`/var/run/docker.sock`, ou o caminho de `DOCKER_HOST` com `unix://`): root ou um usuário do grupo `docker`. Com uma conta do serviço neste home, o acesso ao Docker das configurações do serviço precisa estar ligado.

#### Recusas e exit codes

Acesso ao Docker desligado nas configurações do serviço: `PERMISSION` (7), sem abrir o socket. Socket sem permissão de leitura: `PERMISSION` (7). Docker ausente (socket inexistente): `NOT_FOUND` (6), com o comando `install docker` da edição. Engine que não responde ou responde com erro: `NETWORK_OR_API` (5).

Item inexistente: `NOT_FOUND` (6). A Engine recusou a ação: `NETWORK_OR_API` (5), com a mensagem da Engine (item em uso, contêiner rodando). Sem `--yes` fora de um terminal interativo: `USAGE` (2). Confirmação recusada ou Ctrl+C na pergunta: `INTERRUPTED` (130).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Nunca força: a ação equivale à da Engine sem `force`. O SetupVibe não reinicia o serviço do Docker nem mexe em contêineres que você não nomeou.

#### Exemplos

```bash
{{bin}} docker container remove web-1 --dry-run   # plano sem executar
```

```bash
{{bin}} docker container remove web-1 --yes   # remove com confirmação
```

```bash
{{bin}} docker container remove web-1 --yes --json   # resultado em JSON
```

```bash
{{bin}} docker container remove web-1   # pergunta antes de remover (terminal interativo)
```

```bash
{{bin}} docker container remove web-1 --yes --dry-run --json   # plano em JSON
```

### `{{bin}} docker service`

Reúne as ações sobre um serviço do Docker Swarm: `scale`, `restart` e `remove`.

#### Sintaxe

```bash
{{bin}} docker service <subcommand> [options]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

Nenhuma.

#### Saída

Sem subcommand, a ajuda do grupo com a lista de subcommands.

#### Efeitos persistentes

Nenhum. Cada subcommand descreve o que grava.

#### Permissões

Acesso ao socket do Docker (`/var/run/docker.sock`, ou o caminho de `DOCKER_HOST` com `unix://`): root ou um usuário do grupo `docker`, em um nó manager do Swarm. Com uma conta do serviço neste home, o acesso ao Docker das configurações do serviço precisa estar ligado.

#### Recusas e exit codes

Sem subcommand, imprime a ajuda do grupo e sai com `USAGE` (2).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

O grupo em si não altera o Swarm; veja os subcommands.

#### Exemplos

```bash
{{bin}} docker service scale app_web 3 --dry-run   # plano de escalar para 3 réplicas
```

```bash
{{bin}} docker service restart worker --dry-run   # plano de reiniciar o serviço
```

```bash
{{bin}} docker service remove worker --yes --dry-run   # plano da remoção de serviço avulso
```

```bash
{{bin}} docker services --json   # lista os serviços do Swarm em JSON
```

```bash
{{bin}} docker logs service app_web --tail 100   # últimos logs do serviço
```

### `{{bin}} docker service scale`

Escala um serviço replicado do Docker Swarm para a quantidade desejada de réplicas.

#### Sintaxe

```bash
{{bin}} docker service scale <service> <replicas> [--service-version <index>] [--dry-run]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `service` | – | texto | – | sim | R, O, L, S | ID ou nome do serviço do Swarm. |
| `replicas` | – | inteiro de 0 a 100 | – | sim | R, O, L, S | Quantidade desejada de réplicas. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--service-version` `<index>` | – | inteiro maior ou igual a 0 | versão atual | não | R, O, L, S | Índice de versão do serviço lido no plano para evitar sobrescrever alteração concorrente. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano (réplicas atuais, destino e versão) sem atualizar o serviço. |

#### Saída

Texto com `✓`, o nome do serviço e a nova contagem de réplicas. `data` traz `kind`, `action`, `target`, `name`, `replicas`, `version` e `log`. Com `--dry-run`, `data` traz `dryRun: true`, `from`, `to`, `version` e `steps`.

#### Efeitos persistentes

Atualiza o número de réplicas no Swarm e grava o registro da execução em `~/.setupvibe/logs/`. Com `--dry-run`, nada é gravado.

#### Permissões

Acesso ao socket do Docker (`/var/run/docker.sock`, ou o caminho de `DOCKER_HOST` com `unix://`): root ou um usuário do grupo `docker`, em um nó manager do Swarm. Com uma conta do serviço neste home, o acesso ao Docker das configurações do serviço precisa estar ligado.

#### Recusas e exit codes

Acesso ao Docker desligado nas configurações do serviço: `PERMISSION` (7), sem abrir o socket. Socket sem permissão de leitura: `PERMISSION` (7). Docker ausente ou serviço inexistente: `NOT_FOUND` (6). Serviço global (sem réplicas), `replicas` fora de `0-100` ou `--service-version` inválido: `USAGE` (2). Máquina fora de um manager do Swarm, conflito de versão (`409` / `out of sequence`) ou erro da Engine: `NETWORK_OR_API` (5). Ctrl+C durante a ação: `INTERRUPTED` (130).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Só escala serviços no modo `replicated`. Serviços `global` são recusados porque rodam uma tarefa por nó.

#### Exemplos

```bash
{{bin}} docker service scale app_web 3 --dry-run   # plano sem alterar o serviço
```

```bash
{{bin}} docker service scale app_web 3   # escala para 3 réplicas
```

```bash
{{bin}} docker service scale app_web 3 --json   # resultado em JSON
```

```bash
{{bin}} docker service scale app_web 2 --service-version 14   # exige a versão 14 do serviço
```

```bash
{{bin}} docker service scale app_web 0 --dry-run --json   # plano para zerar réplicas em JSON
```

### `{{bin}} docker service restart`

Reinicia as tarefas de um serviço do Docker Swarm incrementando `TaskTemplate.ForceUpdate`.

#### Sintaxe

```bash
{{bin}} docker service restart <service> [--service-version <index>] [--dry-run]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `service` | – | texto | – | sim | R, O, L, S | ID ou nome do serviço do Swarm. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--service-version` `<index>` | – | inteiro maior ou igual a 0 | versão atual | não | R, O, L, S | Índice de versão do serviço lido no plano para evitar sobrescrever alteração concorrente. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano (`ForceUpdate` e versão) sem atualizar o serviço. |

#### Saída

Texto com `✓` e o nome do serviço reiniciado. `data` traz `kind`, `action`, `target`, `name`, `forceUpdate`, `version` e `log`. Com `--dry-run`, `data` traz `dryRun: true`, `forceUpdate`, `version` e `steps`.

#### Efeitos persistentes

Incrementa `TaskTemplate.ForceUpdate` no Swarm e grava o registro da execução em `~/.setupvibe/logs/`. Com `--dry-run`, nada é gravado.

#### Permissões

Acesso ao socket do Docker (`/var/run/docker.sock`, ou o caminho de `DOCKER_HOST` com `unix://`): root ou um usuário do grupo `docker`, em um nó manager do Swarm. Com uma conta do serviço neste home, o acesso ao Docker das configurações do serviço precisa estar ligado.

#### Recusas e exit codes

Acesso ao Docker desligado nas configurações do serviço: `PERMISSION` (7), sem abrir o socket. Socket sem permissão de leitura: `PERMISSION` (7). Docker ausente ou serviço inexistente: `NOT_FOUND` (6). `--service-version` inválido: `USAGE` (2). Máquina fora de um manager do Swarm, conflito de versão (`409` / `out of sequence`) ou erro da Engine: `NETWORK_OR_API` (5). Ctrl+C durante a ação: `INTERRUPTED` (130).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

O reinício segue a política de atualização configurada no serviço pelo Swarm. Não altera imagem nem variáveis de ambiente.

#### Exemplos

```bash
{{bin}} docker service restart worker --dry-run   # plano sem reiniciar
```

```bash
{{bin}} docker service restart worker   # reinicia o serviço
```

```bash
{{bin}} docker service restart worker --json   # resultado em JSON
```

```bash
{{bin}} docker service restart worker --service-version 8   # exige a versão 8 do serviço
```

```bash
{{bin}} docker service restart worker --dry-run --json   # plano em JSON
```

### `{{bin}} docker service remove`

Remove um serviço avulso do Docker Swarm; serviços que pertencem a uma stack são recusados.

#### Sintaxe

```bash
{{bin}} docker service remove <service> [--yes] [--dry-run]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `service` | – | texto | – | sim | R, O, L, S | ID ou nome do serviço avulso do Swarm. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--yes` | `-y` | flag | `false` | não | R, O, L, S | Confirma a remoção sem perguntar. Obrigatória fora de um terminal interativo. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano sem remover o serviço. |

#### Saída

Texto com `✓` e o nome do serviço removido. `data` traz `kind`, `action`, `target`, `name` e `log`. Com `--dry-run`, `data` traz `dryRun: true` e `steps`.

#### Efeitos persistentes

Remove o serviço do Swarm e grava o registro da execução em `~/.setupvibe/logs/`. Com `--dry-run`, nada é gravado.

#### Permissões

Acesso ao socket do Docker (`/var/run/docker.sock`, ou o caminho de `DOCKER_HOST` com `unix://`): root ou um usuário do grupo `docker`, em um nó manager do Swarm. Com uma conta do serviço neste home, o acesso ao Docker das configurações do serviço precisa estar ligado.

#### Recusas e exit codes

Acesso ao Docker desligado nas configurações do serviço: `PERMISSION` (7), sem abrir o socket. Socket sem permissão de leitura: `PERMISSION` (7). Docker ausente ou serviço inexistente: `NOT_FOUND` (6). Serviço com o rótulo `com.docker.stack.namespace` (pertence a uma stack) ou ausência de `--yes` fora de terminal interativo: `USAGE` (2). Máquina fora de um manager do Swarm ou erro da Engine: `NETWORK_OR_API` (5). Confirmação recusada ou Ctrl+C: `INTERRUPTED` (130).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Nunca remove sozinho um serviço que pertence a uma stack do Swarm e nunca apaga volumes ou redes associados.

#### Exemplos

```bash
{{bin}} docker service remove worker --dry-run   # plano sem remover
```

```bash
{{bin}} docker service remove worker --yes   # remove com confirmação
```

```bash
{{bin}} docker service remove worker --yes --json   # resultado em JSON
```

```bash
{{bin}} docker service remove worker   # pergunta antes de remover (terminal interativo)
```

```bash
{{bin}} docker service remove worker --yes --dry-run --json   # plano em JSON
```

### `{{bin}} docker stacks`

Lista as stacks do Docker Swarm (em execução e paradas registradas em `managed_stacks`), com serviços, réplicas, origem, caminho do arquivo fonte e data da última atualização.

#### Sintaxe

```bash
{{bin}} docker stacks [options]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

Nenhuma.

#### Saída

Tabela com `NAME`, `STATUS`, `SERVICES`, `REPLICAS`, `ORIGIN` (`adopted`, `setupvibe`, `portainer` ou `none`), `SOURCE` (caminho absoluto do arquivo fonte, `no source file` ou aviso de arquivo ausente) e `UPDATED`. Com `--json`, `data.stacks` traz cada stack com `name`, `services`, `runningReplicas`, `desiredReplicas`, `origin`, `status`, `updatedAt` e `source` (`path`, `sha256`, `origin`, `missing`, `adoptedAt`, `deployedAt`, `deployedSha256` e `drift`).

#### Efeitos persistentes

Nenhum. Na primeira leitura após a migração `0006_managed_stacks`, registra em `managed_stacks` do `service.db` os arquivos já existentes em `~/.setupvibe/stacks/<nome>/stack.yml` e `~/.setupvibe/portainer/stack.yml`.

#### Permissões

Acesso ao socket do Docker (`/var/run/docker.sock`, ou o caminho de `DOCKER_HOST` com `unix://`): root ou um usuário do grupo `docker`, em um nó manager do Swarm. Com uma conta do serviço neste home, o acesso ao Docker das configurações do serviço precisa estar ligado.

#### Recusas e exit codes

Acesso ao Docker desligado nas configurações do serviço: `PERMISSION` (7), sem abrir o socket. Socket sem permissão de leitura: `PERMISSION` (7). Docker ausente: `NOT_FOUND` (6). Máquina fora de um manager do Swarm ou erro da Engine: `NETWORK_OR_API` (5).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Lê apenas stacks do Docker Swarm (rótulo `com.docker.stack.namespace`) e registros de `managed_stacks` no `service.db`. Stacks sem arquivo fonte registrado aparecem em modo somente leitura até serem adotadas com `docker stack adopt`. Não lista projetos de `docker compose` fora do Swarm.

#### Exemplos

```bash
{{bin}} docker stacks   # lista as stacks do Swarm em tabela
```

```bash
{{bin}} docker stacks --json   # lista as stacks e metadados da fonte em JSON
```

```bash
{{bin}} docker stacks --no-color   # tabela sem cores ANSI
```

```bash
{{bin}} docker stacks --help   # ajuda e códigos de saída do command
```

```bash
{{bin}} docker stacks --json | jq '.data.stacks[] | select(.origin == "none")'   # filtra stacks sem arquivo fonte
```

### `{{bin}} docker stack`

Reúne as operações sobre uma stack do Docker Swarm: `show`, `candidates`, `adopt`, `release`, `graph`, `save`, `deploy` e `remove`.

#### Sintaxe

```bash
{{bin}} docker stack <subcommand> [options]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

Nenhuma.

#### Saída

Sem subcommand, a ajuda do grupo com a lista de subcommands.

#### Efeitos persistentes

Nenhum. Cada subcommand descreve o que grava.

#### Permissões

Acesso ao socket do Docker (`/var/run/docker.sock`, ou o caminho de `DOCKER_HOST` com `unix://`): root ou um usuário do grupo `docker`, em um nó manager do Swarm. Salvar, fazer deploy e remover exigem o CLI `docker` 25 ou superior. Com uma conta do serviço neste home, o acesso ao Docker das configurações do serviço precisa estar ligado.

#### Recusas e exit codes

Sem subcommand, imprime a ajuda do grupo e sai com `USAGE` (2).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

O grupo em si não altera o Swarm nem o disco; veja os subcommands. O SetupVibe não reconstrói YAML a partir dos serviços em execução: edição e deploy partem sempre do arquivo fonte registrado em `managed_stacks`.

#### Exemplos

```bash
{{bin}} docker stack show redis   # serviços, recursos e arquivo fonte da stack redis
```

```bash
{{bin}} docker stack candidates redis   # busca arquivos fonte candidatos para a stack redis
```

```bash
{{bin}} docker stack graph redis   # mapa de serviços, recursos e diferenças da stack redis
```

```bash
{{bin}} docker stack adopt redis --file ~/stacks-internos/redis/redis.yaml --dry-run   # plano de adoção do arquivo fonte
```

```bash
{{bin}} docker stack deploy demo --dry-run   # plano de deploy da stack demo
```

### `{{bin}} docker stack show`

Mostra os serviços, redes, configs, segredos e os metadados do arquivo fonte registrado de uma stack do Docker Swarm.

#### Sintaxe

```bash
{{bin}} docker stack show <name> [--yaml]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | texto (`^[a-z0-9][a-z0-9_-]{0,62}$`) | – | sim | R, O, L, S | Nome da stack do Swarm. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--yaml` | – | flag | `false` | não | R, O, L, S | Imprime somente o conteúdo do arquivo fonte registrado. |

#### Saída

Texto com resumo da stack, caminho do arquivo fonte, SHA-256 curto, datas de adoção e último deploy, aviso de alteração desde o último deploy quando houver drift, tabela de serviços (`ID`, `NAME`, `MODE`, `REPLICAS`, `IMAGE`), redes, configs e segredos. Com `--yaml`, imprime apenas o YAML do arquivo fonte. Com `--json`, `data` traz `name`, `status`, `origin`, `source`, `services`, `networks`, `configs`, `secrets` e `file`.

#### Efeitos persistentes

Nenhum.

#### Permissões

Acesso ao socket do Docker (`/var/run/docker.sock`, ou o caminho de `DOCKER_HOST` com `unix://`): root ou um usuário do grupo `docker`, em um nó manager do Swarm. Com uma conta do serviço neste home, o acesso ao Docker das configurações do serviço precisa estar ligado.

#### Recusas e exit codes

Acesso ao Docker desligado nas configurações do serviço: `PERMISSION` (7), sem abrir o socket. Socket sem permissão de leitura: `PERMISSION` (7). Docker ausente, stack inexistente ou `--yaml` em stack sem arquivo fonte registrado (ou com arquivo ausente no disco): `NOT_FOUND` (6). Nome inválido: `USAGE` (2). Máquina fora de um manager do Swarm ou erro da Engine: `NETWORK_OR_API` (5).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Stacks criadas fora do SetupVibe aparecem com `origin: none` e `no source file` (somente leitura) até que o arquivo fonte seja vinculado com `docker stack adopt`.

#### Exemplos

```bash
{{bin}} docker stack show redis   # detalhe completo da stack redis
```

```bash
{{bin}} docker stack show redis --json   # detalhe estruturado com metadados da fonte em JSON
```

```bash
{{bin}} docker stack show portainer --yaml   # imprime apenas o YAML do arquivo fonte do Portainer
```

```bash
{{bin}} docker stack show redis --no-color   # saída sem cores ANSI
```

```bash
{{bin}} docker stack show redis --json | jq '.data.source'   # consulta caminho, sha256 e drift do arquivo fonte
```

### `{{bin}} docker stack candidates`

Varre as pastas configuradas em `docker.stackSearchPaths` atrás de arquivos `*.yml` e `*.yaml` com chave `services:` e ordena os candidatos mais parecidos com os serviços em execução de cada stack do Swarm.

#### Sintaxe

```bash
{{bin}} docker stack candidates [name] [options]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | texto (`^[a-z0-9][a-z0-9_-]{0,62}$`) | – | não | R, O, L, S | Nome opcional de uma stack para filtrar a busca. |

##### Opções

Nenhuma.

#### Saída

Tabela com `STACK`, `STATE` (`managed` ou `unmanaged`), `SCORE`, `COMMON` (serviços em comum) e `PATH`, listando até 5 candidatos por stack ordenados pela pontuação de semelhança (serviços em comum sem o prefixo `<stack>_` e imagens iguais sem digest). Com `--json`, `data` traz `stacks` (cada item com `name`, `managed`, `sourcePath` e `candidates` contendo `path`, `score`, `common`, `missing`, `extraInFile` e `imageMatches`), `searchPaths` e `partial`.

#### Efeitos persistentes

Nenhum.

#### Permissões

Acesso ao socket do Docker (`/var/run/docker.sock`, ou `DOCKER_HOST` com `unix://`) em um nó manager do Swarm e permissão de leitura nas pastas de `docker.stackSearchPaths`. Com uma conta do serviço neste home, o acesso ao Docker das configurações do serviço precisa estar ligado.

#### Recusas e exit codes

Acesso ao Docker desligado nas configurações do serviço: `PERMISSION` (7), sem abrir o socket. Socket sem permissão de leitura: `PERMISSION` (7). Docker ausente ou stack filtrada inexistente: `NOT_FOUND` (6). Nome inválido: `USAGE` (2). Máquina fora de um manager do Swarm ou erro da Engine: `NETWORK_OR_API` (5).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Varre até 3 níveis de profundidade, ignora `node_modules`, `.git` e pastas ocultas, descarta arquivos acima de 512 KiB ou que não são YAML com `services:` e limita a varredura a 5 segundos (sinalizando `partial: true` quando interrompida pelo tempo). Pastas configuradas pelo padrão `~/stacks*,~/stacks-internos,/opt/stacks,/srv,~` podem ser ajustadas em `docker.stackSearchPaths`.

#### Exemplos

```bash
{{bin}} docker stack candidates   # lista candidatos de arquivo fonte para todas as stacks do Swarm
```

```bash
{{bin}} docker stack candidates redis   # lista os até 5 melhores candidatos para a stack redis
```

```bash
{{bin}} docker stack candidates redis --json   # candidatos, pontuação e serviços em comum em JSON
```

```bash
{{bin}} docker stack candidates --no-color   # tabela sem cores ANSI
```

```bash
{{bin}} docker stack candidates --json | jq '.data.stacks[] | {name, top: .candidates[0].path}'   # primeiro candidato de cada stack
```

### `{{bin}} docker stack adopt`

Vincula uma stack do Docker Swarm ao seu arquivo Compose fonte na tabela `managed_stacks` do `service.db`, exibindo antes a comparação entre o arquivo e os serviços em execução.

#### Sintaxe

```bash
{{bin}} docker stack adopt <name> --file <path> [--yes] [--dry-run]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | texto (`^[a-z0-9][a-z0-9_-]{0,62}$`) | – | sim | R, O, L, S | Nome da stack do Swarm. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--file` `<path>` | `-f` | caminho | – | sim | R, O, L, S | Caminho do arquivo Compose fonte em disco. |
| `--yes` | `-y` | flag | `false` | não | R, O, L, S | Confirma a adoção sem perguntar. Obrigatória fora de um terminal interativo. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano com a comparação arquivo × Swarm sem gravar no `service.db`. |

#### Saída

No plano (`--dry-run`), mostra o caminho absoluto resolvido, o SHA-256 atual, os serviços em comum, os que só existem no arquivo e os que só existem no Swarm. Na execução, imprime `✓`, o caminho vinculado e o log. Com `--json`, `data` traz `name`, `path`, `sha256`, `comparison` (`common`, `onlyInFile`, `onlyInSwarm`, `imageMatches`), `steps` e `log`.

#### Efeitos persistentes

Grava ou atualiza a linha da stack na tabela `managed_stacks` de `~/.setupvibe/service.db` com o caminho absoluto real (sem links simbólicos), `source_sha256`, `origin: "adopted"` e `adopted_at`, e escreve o log em `~/.setupvibe/logs/`. Não altera o arquivo fonte nem os serviços do Swarm. Com `--dry-run`, nada é gravado.

#### Permissões

Acesso ao socket do Docker (`/var/run/docker.sock`, ou `DOCKER_HOST` com `unix://`) em um nó manager do Swarm e permissão de leitura no arquivo fonte. Com uma conta do serviço neste home, o acesso ao Docker das configurações do serviço precisa estar ligado.

#### Recusas e exit codes

Acesso ao Docker desligado nas configurações do serviço ou arquivo sem permissão de leitura: `PERMISSION` (7). Arquivo inexistente ou Docker ausente: `NOT_FOUND` (6). Nome inválido, arquivo acima de 512 KiB, YAML sem `services:`, nenhum serviço em comum com uma stack em execução, arquivo já vinculado a outra stack ou ausência de `--yes` fora de terminal interativo: `USAGE` (2). Máquina fora de um manager do Swarm ou erro da Engine: `NETWORK_OR_API` (5). Confirmação recusada ou Ctrl+C: `INTERRUPTED` (130).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Um mesmo arquivo fonte não pode ser adotado por duas stacks ao mesmo tempo. Stacks paradas (sem serviços em execução) podem ser adotadas desde que o arquivo seja um YAML válido com `services:`.

#### Exemplos

```bash
{{bin}} docker stack adopt redis --file ~/stacks-internos/redis/redis.yaml --dry-run   # plano e comparação sem gravar
```

```bash
{{bin}} docker stack adopt redis --file ~/stacks-internos/redis/redis.yaml --yes   # adota o arquivo fonte da stack redis
```

```bash
{{bin}} docker stack adopt redis -f ~/stacks-internos/redis/redis.yaml --yes --json   # adota e devolve JSON
```

```bash
{{bin}} docker stack adopt redis --file ~/stacks-internos/redis/redis.yaml --dry-run --json   # comparação arquivo × Swarm em JSON
```

```bash
{{bin}} docker stack adopt redis --file ~/stacks-internos/redis/redis.yaml --no-color --dry-run   # plano sem cores ANSI
```

### `{{bin}} docker stack release`

Remove o vínculo de uma stack na tabela `managed_stacks` do `service.db` sem tocar no arquivo fonte em disco nem nos serviços do Docker Swarm.

#### Sintaxe

```bash
{{bin}} docker stack release <name> [--yes] [--dry-run]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | texto (`^[a-z0-9][a-z0-9_-]{0,62}$`) | – | sim | R, O, L, S | Nome da stack atualmente gerida. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--yes` | `-y` | flag | `false` | não | R, O, L, S | Confirma a liberação sem perguntar. Obrigatória fora de um terminal interativo. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano sem alterar o `service.db`. |

#### Saída

No plano (`--dry-run`), informa o arquivo fonte vinculado que permanecerá intacto. Na execução, imprime `✓` e o caminho do log. Com `--json`, `data` traz `name`, `released`, `sourcePath`, `steps` e `log`.

#### Efeitos persistentes

Apaga apenas a linha da stack na tabela `managed_stacks` de `~/.setupvibe/service.db` e grava o log em `~/.setupvibe/logs/`. O arquivo fonte, o histórico em `versions/` e os serviços no Swarm continuam intactos. Com `--dry-run`, nada é alterado.

#### Permissões

Acesso ao `~/.setupvibe/service.db` e ao socket do Docker. Com uma conta do serviço neste home, o acesso ao Docker das configurações do serviço precisa estar ligado.

#### Recusas e exit codes

Acesso ao Docker desligado nas configurações do serviço: `PERMISSION` (7). Stack não registrada em `managed_stacks`: `NOT_FOUND` (6). Nome inválido ou ausência de `--yes` fora de terminal interativo: `USAGE` (2). Erro ao acessar a Engine: `NETWORK_OR_API` (5). Confirmação recusada ou Ctrl+C: `INTERRUPTED` (130).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Depois de liberada, a stack continua rodando no Swarm em modo somente leitura até ser adotada novamente.

#### Exemplos

```bash
{{bin}} docker stack release redis --dry-run   # plano de liberação sem alterar o banco
```

```bash
{{bin}} docker stack release redis --yes   # deixa de gerir a stack redis sem apagar o arquivo
```

```bash
{{bin}} docker stack release redis --yes --json   # libera e devolve JSON
```

```bash
{{bin}} docker stack release redis --dry-run --json   # plano em JSON
```

```bash
{{bin}} docker stack release redis --dry-run --no-color   # plano sem cores ANSI
```

### `{{bin}} docker stack graph`

Monta o mapa topológico de uma stack do Docker Swarm (serviços, redes, volumes, segredos, configs e portas publicadas) com ligações e a comparação entre o arquivo fonte e o Swarm.

#### Sintaxe

```bash
{{bin}} docker stack graph <name> [options]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | texto (`^[a-z0-9][a-z0-9_-]{0,62}$`) | – | sim | R, O, L, S | Nome da stack do Swarm. |

##### Opções

Nenhuma.

#### Saída

Tabela com `KIND` (`service`, `network`, `volume`, `secret`, `config` ou `port`), `LABEL`, `REPLICAS`, `STATUS` (`ok`, `so-no-arquivo`, `so-no-swarm`, `diferente`, `external` ou `local`) e `IMAGE`, seguida das diferenças quando houver. Com `--json`, `data` traz `name`, `source`, `nodes`, `edges` e `diff`.

#### Efeitos persistentes

Nenhum.

#### Permissões

Acesso ao socket do Docker (`/var/run/docker.sock`, ou `DOCKER_HOST` com `unix://`) em um nó manager do Swarm e permissão de leitura no arquivo fonte quando a stack é gerida. Com uma conta do serviço neste home, o acesso ao Docker das configurações do serviço precisa estar ligado.

#### Recusas e exit codes

Acesso ao Docker desligado nas configurações do serviço: `PERMISSION` (7), sem abrir o socket. Socket sem permissão de leitura: `PERMISSION` (7). Docker ausente ou stack inexistente no Swarm e em `managed_stacks`: `NOT_FOUND` (6). Nome inválido: `USAGE` (2). Máquina fora de um manager do Swarm ou erro da Engine: `NETWORK_OR_API` (5).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Quando a stack não tem arquivo fonte registrado, o mapa é montado somente a partir do estado do Swarm e avisa que não há arquivo fonte. Chaves de extensão `x-` no YAML são ignoradas na montagem do mapa.

#### Exemplos

```bash
{{bin}} docker stack graph redis   # tabela de nós e estado da stack redis
```

```bash
{{bin}} docker stack graph redis --json   # nós, arestas e diff em JSON
```

```bash
{{bin}} docker stack graph redis --no-color   # saída sem cores ANSI
```

```bash
{{bin}} docker stack graph redis --json | jq '.data.diff'   # lista apenas diferenças entre arquivo e Swarm
```

```bash
{{bin}} docker stack graph redis --json | jq '.data.edges'   # lista as ligações serviço → recurso e porta
```

### `{{bin}} docker stack save`

Valida um YAML de stack com `docker stack config -c -` (na pasta do arquivo fonte para resolver caminhos relativos) e grava no próprio arquivo fonte da stack gerida com trava por SHA-256, guardando até 10 versões anteriores em `~/.setupvibe/stacks/<nome>/versions/`. Para uma stack nova, cria `~/.setupvibe/stacks/<nome>/stack.yml` e a registra em `managed_stacks`.

#### Sintaxe

```bash
{{bin}} docker stack save <name> --file <path> [--base-sha256 <hex>] [--dry-run]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | texto (`^[a-z0-9][a-z0-9_-]{0,62}$`) | – | sim | R, O, L, S | Nome da stack (minúsculas, números, hífen e sublinhado, até 63 caracteres). |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--file` `<path>` | `-f` | caminho ou `-` | – | sim | R, O, L, S | Caminho do arquivo YAML ou `-` para ler da entrada padrão. |
| `--base-sha256` `<hex>` | – | texto hexadecimal | – | não (obrigatório em stacks geridas) | R, O, L, S | SHA-256 esperado do arquivo fonte atual; recusa gravar se o arquivo mudou por fora. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Valida nome, tamanho e sintaxe com `docker stack config` sem gravar em disco. |

#### Saída

Texto com `✓`, caminho do arquivo fonte salvo e versão arquivada quando houve alteração. Com `--json`, `data` traz `name`, `saved`, `dryRun`, `path`, `origin`, `size`, `sha256`, `version` e `log`.

#### Efeitos persistentes

Em uma stack gerida, copia o conteúdo anterior para `~/.setupvibe/stacks/<nome>/versions/<AAAAMMDD-HHMMSS>.yml` (permissão `0600` em pasta `0700`, mantendo no máximo 10 versões), grava o texto exato no próprio arquivo fonte por troca atômica preservando permissões e atualiza `source_sha256` em `managed_stacks`. Em uma stack nova, cria `~/.setupvibe/stacks/<nome>/stack.yml` (`0600`) e insere a linha em `managed_stacks` com `origin: "setupvibe"`. Sempre grava o log em `~/.setupvibe/logs/`. Com `--dry-run`, nada é gravado.

#### Permissões

Acesso ao socket do Docker, CLI `docker` 25 ou superior instalado para rodar `docker stack config` e permissão de escrita no arquivo fonte (ou em `~/.setupvibe/stacks/` para stack nova). Com uma conta do serviço neste home, o acesso ao Docker das configurações do serviço precisa estar ligado.

#### Recusas e exit codes

Acesso ao Docker desligado nas configurações do serviço ou arquivo fonte sem permissão de escrita: `PERMISSION` (7). Arquivo de entrada inexistente, arquivo fonte ausente no disco ou CLI `docker` ausente: `NOT_FOUND` (6). Nome inválido, stack já existente no Swarm mas sem arquivo fonte adotado, `--base-sha256` ausente ou divergente do arquivo atual (conflito), YAML vazio, tamanho acima de 512 KiB ou erro retornado por `docker stack config`: `USAGE` (2), sem alterar o arquivo atual. Erro da Engine ou do CLI: `NETWORK_OR_API` (5). Ctrl+C durante a validação: `INTERRUPTED` (130).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Limite de 512 KiB por arquivo YAML. Salvar o mesmo conteúdo já gravado não cria versão nova em `versions/`. Stacks em execução sem registro em `managed_stacks` são recusadas: adote o arquivo fonte antes com `docker stack adopt`. Não aplica a stack no Swarm: rode `docker stack deploy` em seguida.

#### Exemplos

```bash
{{bin}} docker stack save demo --file ./stack.yml --dry-run   # valida sem gravar
```

```bash
{{bin}} docker stack save demo --file ./stack.yml   # cria e registra uma stack nova em ~/.setupvibe/stacks/demo/stack.yml
```

```bash
{{bin}} docker stack save redis -f ./redis.yml --base-sha256 <hex> --json   # atualiza stack gerida com trava por SHA-256
```

```bash
{{bin}} docker stack save demo --file - --dry-run < ./stack.yml   # valida lendo o YAML da entrada padrão
```

```bash
{{bin}} docker stack save demo --file ./stack.yml --dry-run --json   # resultado da validação em JSON
```

### `{{bin}} docker stack deploy`

Valida o arquivo fonte registrado na pasta dele e faz o deploy da stack no Docker Swarm, com plano prévio, confirmação e registro de `deployed_at` e `deployed_sha256` em `managed_stacks`.

#### Sintaxe

```bash
{{bin}} docker stack deploy <name> [--prune] [--yes] [--dry-run]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | texto (`^[a-z0-9][a-z0-9_-]{0,62}$`) | – | sim | R, O, L, S | Nome da stack com arquivo fonte registrado. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--prune` | – | flag | `false` | não | R, O, L, S | Remove serviços da stack que não estão mais definidos no arquivo fonte. |
| `--yes` | `-y` | flag | `false` | não | R, O, L, S | Confirma o deploy sem perguntar. Obrigatória fora de um terminal interativo. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano (serviços a criar, atualizar e remover com `--prune`) sem alterar o Swarm. |

#### Saída

No plano (`--dry-run`), lista os serviços a criar, atualizar e remover (com `--prune`), além de avisos (como o aviso do Portainer). Na execução, imprime `✓`, a saída do CLI e o caminho do log. Com `--json`, `data` traz `name`, `file`, `origin`, `prune`, `create`, `update`, `remove`, `warnings` e `steps` (ou `log` na execução).

#### Efeitos persistentes

Valida com `docker stack config` e executa `docker stack deploy --detach=true --with-registry-auth -c <arquivo-fonte> <nome>` (com `--prune` quando pedido) usando a pasta do arquivo fonte como pasta de trabalho, grava `deployed_at` e `deployed_sha256` em `managed_stacks` e escreve o log em `~/.setupvibe/logs/`. Com `--dry-run`, nada é alterado.

#### Permissões

Acesso ao socket do Docker (`/var/run/docker.sock`, ou `DOCKER_HOST` com `unix://`), CLI `docker` 25 ou superior instalado e nó manager do Swarm ativo. Com uma conta do serviço neste home, o acesso ao Docker das configurações do serviço precisa estar ligado.

#### Recusas e exit codes

Acesso ao Docker desligado nas configurações do serviço: `PERMISSION` (7), sem abrir o socket. Socket sem permissão de leitura: `PERMISSION` (7). Stack sem arquivo fonte registrado, arquivo fonte ausente em disco ou CLI `docker` ausente: `NOT_FOUND` (6). Nome inválido, arquivo rejeitado por `docker stack config` ou ausência de `--yes` fora de terminal interativo: `USAGE` (2). Máquina fora de um manager do Swarm ou erro do CLI `docker` (timeout de 120 s): `NETWORK_OR_API` (5). Confirmação recusada ou Ctrl+C: `INTERRUPTED` (130).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Exige arquivo fonte registrado em `managed_stacks` antes do deploy (para stacks externas, vincule o arquivo com `docker stack adopt`). O deploy roda com `--detach=true`: acompanhe a convergência das réplicas com `docker stack show`.

#### Exemplos

```bash
{{bin}} docker stack deploy demo --dry-run   # plano de deploy sem alterar o Swarm
```

```bash
{{bin}} docker stack deploy demo --prune --dry-run   # plano incluindo serviços a remover
```

```bash
{{bin}} docker stack deploy demo --yes   # aplica o arquivo fonte no Swarm
```

```bash
{{bin}} docker stack deploy demo --prune --yes --json   # aplica com prune e devolve JSON
```

```bash
{{bin}} docker stack deploy demo --dry-run --json   # plano de deploy em JSON
```

### `{{bin}} docker stack remove`

Remove uma stack do Docker Swarm e, opcionalmente, apaga a pasta gerida pelo SetupVibe e o histórico de versões. Nunca apaga o arquivo fonte de uma stack adotada.

#### Sintaxe

```bash
{{bin}} docker stack remove <name> [--delete-file] [--yes] [--dry-run]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | texto (`^[a-z0-9][a-z0-9_-]{0,62}$`) | – | sim | R, O, L, S | Nome da stack do Swarm. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--delete-file` | – | flag | `false` | não | R, O, L, S | Apaga a pasta em `~/.setupvibe/stacks/<nome>/` e o histórico de versões (`versions/`); nunca apaga arquivo fonte de stack adotada. |
| `--yes` | `-y` | flag | `false` | não | R, O, L, S | Confirma a remoção sem perguntar. Obrigatória fora de um terminal interativo. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano (serviços, redes, configs e segredos a remover) sem alterar o Swarm. |

#### Saída

No plano (`--dry-run`), lista serviços, redes, configs, segredos e avisos. Na execução, imprime `✓` e o caminho do log. Com `--json`, `data` traz `name`, `deleteFile`, `origin`, `services`, `networks`, `configs`, `secrets`, `warnings` e `steps` (ou `log` na execução).

#### Efeitos persistentes

Executa `docker stack rm <nome>` contra o socket do serviço e grava o registro em `~/.setupvibe/logs/`. Quando `--delete-file` está ativo, apaga apenas a pasta de dados da stack em `~/.setupvibe/stacks/<nome>/` e o registro de stacks criadas pelo SetupVibe; em stacks com `origin: "adopted"`, o arquivo fonte em disco é preservado. Sem `--delete-file`, a stack permanece registrada e aparece como parada. Com `--dry-run`, nada é alterado.

#### Permissões

Acesso ao socket do Docker (`/var/run/docker.sock`, ou `DOCKER_HOST` com `unix://`), CLI `docker` 25 ou superior instalado e nó manager do Swarm ativo. Com uma conta do serviço neste home, o acesso ao Docker das configurações do serviço precisa estar ligado.

#### Recusas e exit codes

Acesso ao Docker desligado nas configurações do serviço: `PERMISSION` (7), sem abrir o socket. Socket sem permissão de leitura: `PERMISSION` (7). Stack inexistente ou CLI `docker` ausente: `NOT_FOUND` (6). Nome inválido ou ausência de `--yes` fora de terminal interativo: `USAGE` (2). Máquina fora de um manager do Swarm ou erro do CLI `docker` (timeout de 120 s): `NETWORK_OR_API` (5). Confirmação recusada ou Ctrl+C: `INTERRUPTED` (130).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Volumes externos não são apagados pelo `docker stack rm`. O arquivo fonte de uma stack adotada nunca é removido, mesmo com `--delete-file`. Na stack `portainer`, o plano avisa que ela é gerida pelo item `portainer` do SetupVibe.

#### Exemplos

```bash
{{bin}} docker stack remove demo --dry-run   # plano de remoção sem alterar o Swarm
```

```bash
{{bin}} docker stack remove demo --yes   # remove do Swarm mantendo o arquivo fonte
```

```bash
{{bin}} docker stack remove demo --delete-file --yes   # remove do Swarm e apaga a pasta em ~/.setupvibe/stacks/demo/
```

```bash
{{bin}} docker stack remove demo --delete-file --dry-run --json   # plano com exclusão dos arquivos do SetupVibe em JSON
```

```bash
{{bin}} docker stack remove demo --yes --json   # resultado da remoção em JSON
```

### `{{bin}} docker image`

Reúne a ação sobre uma imagem: `remove`.

#### Sintaxe

```bash
{{bin}} docker image <subcommand> [options]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

Nenhuma.

#### Saída

Sem subcommand, a ajuda do grupo com a lista de subcommands.

#### Efeitos persistentes

Nenhum. Cada subcommand descreve o que grava.

#### Permissões

Acesso ao socket do Docker (`/var/run/docker.sock`, ou o caminho de `DOCKER_HOST` com `unix://`): root ou um usuário do grupo `docker`. Com uma conta do serviço neste home, o acesso ao Docker das configurações do serviço precisa estar ligado.

#### Recusas e exit codes

Sem subcommand, imprime a ajuda do grupo e sai com `USAGE` (2).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

O grupo em si não lê a Engine; veja os subcommands.

#### Exemplos

```bash
{{bin}} docker image remove nginx:1.27 --dry-run   # plano sem remover
```

```bash
{{bin}} docker image remove nginx:1.27 --yes   # remoção confirmada
```

```bash
{{bin}} docker image remove nginx:1.27 --yes --json   # resultado em JSON
```

```bash
{{bin}} docker images   # imagens para conferir
```

```bash
{{bin}} docker images --json   # imagens em JSON
```

### `{{bin}} docker image remove`

Remove uma imagem que nenhum contêiner usa, sem forçar.

#### Sintaxe

```bash
{{bin}} docker image remove <image> [--yes] [--dry-run]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `image` | – | texto | – | sim | R, O, L, S | Item da ação: a referência da imagem (`nginx:1.27`) ou o ID. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--yes` | – | flag | `false` | não | R, O, L, S | Confirma a remoção sem perguntar. Obrigatória fora de um terminal interativo. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano (item, estado atual e passo) sem chamar a Engine para a ação. |

#### Saída

Texto com `✓`, a ação, o nome, o ID curto e o estado depois da ação (removida). `data` traz `kind`, `action`, `target`, `name`, `state` e `log` (caminho do registro da execução). Com `--dry-run`, `data` traz `dryRun: true` e `steps`.

#### Efeitos persistentes

Grava o registro da execução em `~/.setupvibe/logs/` com os eventos de início e fim, que a aba Logs da TUI e a web mostram. Com `--dry-run`, nada é gravado.

#### Permissões

Acesso ao socket do Docker (`/var/run/docker.sock`, ou o caminho de `DOCKER_HOST` com `unix://`): root ou um usuário do grupo `docker`. Com uma conta do serviço neste home, o acesso ao Docker das configurações do serviço precisa estar ligado.

#### Recusas e exit codes

Acesso ao Docker desligado nas configurações do serviço: `PERMISSION` (7), sem abrir o socket. Socket sem permissão de leitura: `PERMISSION` (7). Docker ausente (socket inexistente): `NOT_FOUND` (6), com o comando `install docker` da edição. Engine que não responde ou responde com erro: `NETWORK_OR_API` (5).

Item inexistente: `NOT_FOUND` (6). A Engine recusou a ação: `NETWORK_OR_API` (5), com a mensagem da Engine (item em uso, contêiner rodando). Sem `--yes` fora de um terminal interativo: `USAGE` (2). Confirmação recusada ou Ctrl+C na pergunta: `INTERRUPTED` (130).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Nunca força: a ação equivale à da Engine sem `force`. O SetupVibe não reinicia o serviço do Docker nem mexe em contêineres que você não nomeou.

#### Exemplos

```bash
{{bin}} docker image remove nginx:1.27 --dry-run   # plano sem executar
```

```bash
{{bin}} docker image remove nginx:1.27 --yes   # remove com confirmação
```

```bash
{{bin}} docker image remove nginx:1.27 --yes --json   # resultado em JSON
```

```bash
{{bin}} docker image remove nginx:1.27   # pergunta antes de remover (terminal interativo)
```

```bash
{{bin}} docker image remove nginx:1.27 --yes --dry-run --json   # plano em JSON
```

### `{{bin}} docker volume`

Reúne a ação sobre um volume: `remove`.

#### Sintaxe

```bash
{{bin}} docker volume <subcommand> [options]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

Nenhuma.

#### Saída

Sem subcommand, a ajuda do grupo com a lista de subcommands.

#### Efeitos persistentes

Nenhum. Cada subcommand descreve o que grava.

#### Permissões

Acesso ao socket do Docker (`/var/run/docker.sock`, ou o caminho de `DOCKER_HOST` com `unix://`): root ou um usuário do grupo `docker`. Com uma conta do serviço neste home, o acesso ao Docker das configurações do serviço precisa estar ligado.

#### Recusas e exit codes

Sem subcommand, imprime a ajuda do grupo e sai com `USAGE` (2).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

O grupo em si não lê a Engine; veja os subcommands.

#### Exemplos

```bash
{{bin}} docker volume remove pgdata --dry-run   # plano sem remover
```

```bash
{{bin}} docker volume remove pgdata --yes   # remoção confirmada
```

```bash
{{bin}} docker volume remove pgdata --yes --json   # resultado em JSON
```

```bash
{{bin}} docker volumes   # volumes e tamanhos
```

```bash
{{bin}} docker volumes --json   # volumes em JSON
```

### `{{bin}} docker volume remove`

Remove um volume que nenhum contêiner usa, sem forçar; os dados do volume se perdem.

#### Sintaxe

```bash
{{bin}} docker volume remove <name> [--yes] [--dry-run]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | texto | – | sim | R, O, L, S | Item da ação: o nome do volume. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--yes` | – | flag | `false` | não | R, O, L, S | Confirma a remoção sem perguntar. Obrigatória fora de um terminal interativo. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano (item, estado atual e passo) sem chamar a Engine para a ação. |

#### Saída

Texto com `✓`, a ação, o nome, o ID curto e o estado depois da ação (removido). `data` traz `kind`, `action`, `target`, `name`, `state` e `log` (caminho do registro da execução). Com `--dry-run`, `data` traz `dryRun: true` e `steps`.

#### Efeitos persistentes

Grava o registro da execução em `~/.setupvibe/logs/` com os eventos de início e fim, que a aba Logs da TUI e a web mostram. Com `--dry-run`, nada é gravado.

#### Permissões

Acesso ao socket do Docker (`/var/run/docker.sock`, ou o caminho de `DOCKER_HOST` com `unix://`): root ou um usuário do grupo `docker`. Com uma conta do serviço neste home, o acesso ao Docker das configurações do serviço precisa estar ligado.

#### Recusas e exit codes

Acesso ao Docker desligado nas configurações do serviço: `PERMISSION` (7), sem abrir o socket. Socket sem permissão de leitura: `PERMISSION` (7). Docker ausente (socket inexistente): `NOT_FOUND` (6), com o comando `install docker` da edição. Engine que não responde ou responde com erro: `NETWORK_OR_API` (5).

Item inexistente: `NOT_FOUND` (6). A Engine recusou a ação: `NETWORK_OR_API` (5), com a mensagem da Engine (item em uso, contêiner rodando). Sem `--yes` fora de um terminal interativo: `USAGE` (2). Confirmação recusada ou Ctrl+C na pergunta: `INTERRUPTED` (130).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Nunca força: a ação equivale à da Engine sem `force`. O SetupVibe não reinicia o serviço do Docker nem mexe em contêineres que você não nomeou.

#### Exemplos

```bash
{{bin}} docker volume remove pgdata --dry-run   # plano sem executar
```

```bash
{{bin}} docker volume remove pgdata --yes   # remove com confirmação
```

```bash
{{bin}} docker volume remove pgdata --yes --json   # resultado em JSON
```

```bash
{{bin}} docker volume remove pgdata   # pergunta antes de remover (terminal interativo)
```

```bash
{{bin}} docker volume remove pgdata --yes --dry-run --json   # plano em JSON
```

### `{{bin}} docker network`

Reúne a ação sobre uma rede: `remove`.

#### Sintaxe

```bash
{{bin}} docker network <subcommand> [options]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

Nenhuma.

#### Saída

Sem subcommand, a ajuda do grupo com a lista de subcommands.

#### Efeitos persistentes

Nenhum. Cada subcommand descreve o que grava.

#### Permissões

Acesso ao socket do Docker (`/var/run/docker.sock`, ou o caminho de `DOCKER_HOST` com `unix://`): root ou um usuário do grupo `docker`. Com uma conta do serviço neste home, o acesso ao Docker das configurações do serviço precisa estar ligado.

#### Recusas e exit codes

Sem subcommand, imprime a ajuda do grupo e sai com `USAGE` (2).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

O grupo em si não lê a Engine; veja os subcommands.

#### Exemplos

```bash
{{bin}} docker network remove app-net --dry-run   # plano sem remover
```

```bash
{{bin}} docker network remove app-net --yes   # remoção confirmada
```

```bash
{{bin}} docker network remove app-net --yes --json   # resultado em JSON
```

```bash
{{bin}} docker networks   # redes para conferir
```

```bash
{{bin}} docker networks --json   # redes em JSON
```

### `{{bin}} docker network remove`

Remove uma rede sem contêineres ligados.

#### Sintaxe

```bash
{{bin}} docker network remove <network> [--yes] [--dry-run]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `network` | – | texto | – | sim | R, O, L, S | Item da ação: o ID ou o nome da rede. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--yes` | – | flag | `false` | não | R, O, L, S | Confirma a remoção sem perguntar. Obrigatória fora de um terminal interativo. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano (item, estado atual e passo) sem chamar a Engine para a ação. |

#### Saída

Texto com `✓`, a ação, o nome, o ID curto e o estado depois da ação (removida). `data` traz `kind`, `action`, `target`, `name`, `state` e `log` (caminho do registro da execução). Com `--dry-run`, `data` traz `dryRun: true` e `steps`.

#### Efeitos persistentes

Grava o registro da execução em `~/.setupvibe/logs/` com os eventos de início e fim, que a aba Logs da TUI e a web mostram. Com `--dry-run`, nada é gravado.

#### Permissões

Acesso ao socket do Docker (`/var/run/docker.sock`, ou o caminho de `DOCKER_HOST` com `unix://`): root ou um usuário do grupo `docker`. Com uma conta do serviço neste home, o acesso ao Docker das configurações do serviço precisa estar ligado.

#### Recusas e exit codes

Acesso ao Docker desligado nas configurações do serviço: `PERMISSION` (7), sem abrir o socket. Socket sem permissão de leitura: `PERMISSION` (7). Docker ausente (socket inexistente): `NOT_FOUND` (6), com o comando `install docker` da edição. Engine que não responde ou responde com erro: `NETWORK_OR_API` (5).

Item inexistente: `NOT_FOUND` (6). A Engine recusou a ação: `NETWORK_OR_API` (5), com a mensagem da Engine (item em uso, contêiner rodando). Sem `--yes` fora de um terminal interativo: `USAGE` (2). Confirmação recusada ou Ctrl+C na pergunta: `INTERRUPTED` (130).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Nunca força: a ação equivale à da Engine sem `force`. O SetupVibe não reinicia o serviço do Docker nem mexe em contêineres que você não nomeou.

#### Exemplos

```bash
{{bin}} docker network remove app-net --dry-run   # plano sem executar
```

```bash
{{bin}} docker network remove app-net --yes   # remove com confirmação
```

```bash
{{bin}} docker network remove app-net --yes --json   # resultado em JSON
```

```bash
{{bin}} docker network remove app-net   # pergunta antes de remover (terminal interativo)
```

```bash
{{bin}} docker network remove app-net --yes --dry-run --json   # plano em JSON
```

### `{{bin}} proxmox`

Reúne a leitura e as ações em servidores Proxmox VE: conexões, nós, VMs, contêineres LXC, armazenamento, imagens, bridges, rede dos nós, acesso, firewall, cluster, alta disponibilidade, console, energia, criação, recursos, discos, placas de rede, snapshots, backups, clone, migração e remoção. Cada servidor é uma conexão, pela API com um token ou pelo `pvesh` quando o SetupVibe roda no próprio nó.

#### Sintaxe

```bash
{{bin}} proxmox  <subcommand> [options]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

Nenhuma.

#### Saída

Sem subcommand, a ajuda do grupo com a lista de subcommands.

#### Efeitos persistentes

Nenhum. Cada subcommand descreve o que grava.

#### Permissões

Nenhuma para ver a ajuda. As permissões do token e do `pvesh` estão em cada subcommand.

#### Recusas e exit codes

Sem subcommand, imprime a ajuda do grupo e sai com `USAGE` (2).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Na configuração de uma máquina, muda núcleos, memória, swap, nome, descrição, início automático, discos e placas de rede. Baixa ISOs e templates da internet para o nó, mas não envia arquivos deste computador. Abre no terminal o console de texto de uma máquina e o shell de um nó; o console gráfico fica no navegador. Cria, muda e remove bridges, VLANs e bonds de um nó; Open vSwitch e SDN são só leitura. A entrada em um cluster é feita com o `pvecm add`, no nó: o SetupVibe confere e mostra o command, sem receber a senha.

#### Exemplos

```bash
{{bin}} proxmox connection list   # servidores cadastrados
```

```bash
{{bin}} proxmox nodes   # nós com CPU, memória e disco
```

```bash
{{bin}} proxmox guests --json   # VMs e contêineres em JSON
```

```bash
{{bin}} proxmox storage   # armazenamento de cada nó
```

```bash
{{bin}} proxmox guest shutdown 100 --dry-run   # plano sem desligar
```

### `{{bin}} proxmox connection`

Reúne o cadastro dos servidores Proxmox: `list`, `add`, `test` e `remove`.

#### Sintaxe

```bash
{{bin}} proxmox connection <subcommand> [options]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

Nenhuma.

#### Saída

Sem subcommand, a ajuda do grupo com a lista de subcommands.

#### Efeitos persistentes

Nenhum. Cada subcommand descreve o que grava.

#### Permissões

Nenhuma para ver a ajuda. As permissões do token e do `pvesh` estão em cada subcommand.

#### Recusas e exit codes

Sem subcommand, imprime a ajuda do grupo e sai com `USAGE` (2).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Não há edição de conexão. Para trocar o endereço ou o token, remova e cadastre de novo.

#### Exemplos

```bash
{{bin}} proxmox connection list   # servidores cadastrados
```

```bash
{{bin}} proxmox connection list --json   # os mesmos dados em JSON
```

```bash
{{bin}} proxmox connection test casa   # confere acesso e versão
```

```bash
{{bin}} proxmox connection add pve1 --local --dry-run   # plano para usar o nó atual
```

```bash
{{bin}} proxmox connection remove casa --dry-run   # plano da remoção
```

### `{{bin}} proxmox connection list`

Lista os servidores cadastrados, com endereço, identificador do token, versão e último teste. O segredo nunca aparece.

#### Sintaxe

```bash
{{bin}} proxmox connection list [--json]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

Nenhuma.

#### Saída

Tabela com `NAME`, `MODE`, `ADDRESS`, `TOKEN`, `VERSION`, `TESTED` e `WARNING`. Sem conexões, o texto mostra o comando para cadastrar a primeira. `data.connections` traz `name`, `mode` (`api` ou `local`), `url`, `tokenId`, `tlsVerify`, `createdAt`, `testedAt` e `version`, mais `warning` quando a verificação de TLS está desligada.

#### Efeitos persistentes

Nenhum. Lê o cadastro local.

#### Permissões

Leitura de `~/.setupvibe/service.db` pela conta atual. O comando não chama os servidores nem abre o cofre.

#### Recusas e exit codes

Banco de estado ilegível ou criado por uma versão mais nova: `CONFIG` (3).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

`VERSION` e `TESTED` são do último `connection test`, não do momento da consulta.

#### Exemplos

```bash
{{bin}} proxmox connection list   # tabela das conexões
```

```bash
{{bin}} proxmox connection list --json   # envelope JSON
```

```bash
{{bin}} proxmox connection list --json | jq -r '.data.connections[].name'   # só os nomes
```

```bash
{{bin}} proxmox connection list --json | jq '.data.connections[] | select(.tlsVerify == false)'   # conexões sem verificação de TLS
```

```bash
{{bin}} proxmox connection list --no-color   # saída sem cor
```

### `{{bin}} proxmox connection add`

Cadastra um servidor Proxmox pela API, com endereço e token, ou esta máquina pelo `pvesh` quando ela é um nó. O segredo do token nunca vai como argumento: ele vem de uma variável de ambiente, da entrada padrão ou da credencial `proxmox.<name>` já guardada no cofre.

#### Sintaxe

```bash
{{bin}} proxmox connection add <name> --url <url> --token-id <id> [--token-env <variable> | --token-stdin] [--insecure] [--dry-run]
{{bin}} proxmox connection add <name> --local [--dry-run]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | texto | – | sim | R, O, L, S | Nome da conexão: letras minúsculas, números e hífens, até 32, começando por letra ou número. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--url` `<url>` | – | texto | – | sim, sem `--local` | R, O, L, S | Endereço `https://host[:porta]`, sem caminho nem usuário. Sem porta, vale 8006. Obrigatória sem `--local`. |
| `--token-id` `<id>` | – | texto | – | sim, sem `--local` | R, O, L, S | Identificador do token no formato `user@realm!id`, sem o segredo. Obrigatória sem `--local`. |
| `--token-env` `<variable>` | – | texto | – | não | R, O, L, S | Nome da variável de ambiente que guarda o segredo do token. |
| `--token-stdin` | – | flag | `false` | não | R, O, L, S | Lê o segredo do token pela entrada padrão. Não combina com `--token-env`. |
| `--insecure` | – | flag | `false` | não | R, O, L, S | Não verifica o certificado TLS do servidor. A conexão guarda um aviso. |
| `--local` | – | flag | `false` | não | R, O, L, S | Usa o `pvesh` desta máquina, que precisa ser um nó Proxmox. Não combina com endereço, token ou `--insecure`. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra a conexão e os passos sem gravar nada. |

#### Saída

Texto com `✓`, o nome, o endereço, o identificador do token e o comando de teste. `data` traz `connection` e `log`. Com `--dry-run`, `data` traz `dryRun: true`, `connection` e `steps`. O segredo não aparece em nenhuma saída.

#### Efeitos persistentes

Grava a conexão em `~/.setupvibe/service.db`, o segredo cifrado em `~/.setupvibe/credentials.json` com o nome `proxmox.<name>` e o registro da execução em `~/.setupvibe/logs/`. Com `--dry-run`, nada é gravado.

#### Permissões

Escrita em `~/.setupvibe/` pela conta atual. Nada muda no servidor Proxmox.

#### Recusas e exit codes

Nome já usado, endereço ou identificador inválido, variável de `--token-env` vazia, `--token-env` junto de `--token-stdin`, ou nenhum segredo informado nem guardado no cofre: `USAGE` (2). Cofre que não abre: `CREDENTIALS` (4). `--local` numa máquina sem `pvesh`: `NOT_FOUND` (6). Arquivo de estado sem permissão de escrita: `PERMISSION` (7). Banco de estado ilegível: `CONFIG` (3).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

O cadastro não acessa o servidor. Rode `connection test` em seguida para conferir endereço, certificado e token. Escreva o identificador do token entre aspas simples, porque o `!` tem significado próprio em shells interativos.

#### Exemplos

```bash
{{bin}} proxmox connection add casa --url https://pve.example.com:8006 --token-id 'root@pam!setupvibe' --token-env PVE_TOKEN --dry-run   # plano sem gravar
```

```bash
{{bin}} proxmox connection add casa --url https://pve.example.com:8006 --token-id 'root@pam!setupvibe' --token-env PVE_TOKEN   # segredo numa variável
```

```bash
printf '%s' "$PVE_TOKEN" | {{bin}} proxmox connection add casa --url https://pve.example.com:8006 --token-id 'root@pam!setupvibe' --token-stdin   # segredo pela entrada padrão
```

```bash
{{bin}} proxmox connection add casa --url https://pve.example.com:8006 --token-id 'root@pam!setupvibe' --token-env PVE_TOKEN --insecure   # certificado próprio do Proxmox, em rede de confiança
```

```bash
{{bin}} proxmox connection add pve1 --local --json   # o próprio nó, pelo pvesh
```

### `{{bin}} proxmox connection test`

Lê a versão e os nós de uma conexão para confirmar endereço, certificado e token.

#### Sintaxe

```bash
{{bin}} proxmox connection test <name> [--json]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | texto | – | sim | R, O, L, S | Nome da conexão, como aparece em `connection list`. |

##### Opções

Nenhuma.

#### Saída

Texto com `✓`, o nome da conexão, a versão do Proxmox VE e a quantidade de nós. `data` traz `connection`, `version`, `release`, `nodes` e `testedAt`.

#### Efeitos persistentes

Grava a versão e a data do teste na conexão, em `~/.setupvibe/service.db`. O servidor não muda.

#### Permissões

Na conexão por API, o token precisa de `VM.Audit`, `Datastore.Audit` e `Sys.Audit` para ler. O SetupVibe não usa `sudo` nesse caso. Na conexão local, o `pvesh` roda como root: quem não é root precisa de uma regra de `sudo` sem senha para `/usr/bin/pvesh`.

#### Recusas e exit codes

Conexão inexistente: `NOT_FOUND` (6).

Token recusado, certificado não aceito, servidor inacessível, sem resposta em 10 segundos ou com resposta inesperada: `NETWORK_OR_API` (5). Token ou usuário sem permissão: `PERMISSION` (7). Segredo do token ausente no cofre: `CREDENTIALS` (4). Banco de estado ilegível: `CONFIG` (3).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

O teste confirma a leitura. Ele não verifica se o token também tem os privilégios das ações de energia, dos snapshots, do clone e da remoção.

#### Exemplos

```bash
{{bin}} proxmox connection test casa   # versão e quantidade de nós
```

```bash
{{bin}} proxmox connection test casa --json   # envelope JSON
```

```bash
{{bin}} proxmox connection test casa --json | jq -r .data.version   # só a versão
```

```bash
{{bin}} proxmox connection test casa && {{bin}} proxmox guests -c casa   # lista as máquinas se o teste passar
```

```bash
{{bin}} proxmox connection test pve1   # conexão local, pelo pvesh
```

### `{{bin}} proxmox connection remove`

Esquece um servidor e apaga do cofre o segredo do token. O Proxmox, as VMs e os contêineres ficam como estão.

#### Sintaxe

```bash
{{bin}} proxmox connection remove <name> --confirm <name> [--dry-run]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | texto | – | sim | R, O, L, S | Nome da conexão, como aparece em `connection list`. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--confirm` `<name>` | – | texto | – | sim, salvo com `--dry-run` | R, O, L, S | O nome exato da conexão outra vez. Dispensável só com `--dry-run`. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o que seria apagado, sem apagar. |

#### Saída

Texto com `✓` e o nome removido. `data` traz `name`, `removed` e `log`. Com `--dry-run`, `data` traz `dryRun: true`, `name` e `steps`.

#### Efeitos persistentes

Apaga a conexão de `~/.setupvibe/service.db` e a credencial `proxmox.<name>` do cofre, e grava o registro da execução em `~/.setupvibe/logs/`. Com `--dry-run`, nada muda.

#### Permissões

Escrita em `~/.setupvibe/` pela conta atual. Nenhuma permissão no Proxmox.

#### Recusas e exit codes

Sem `--confirm` com o nome exato: `USAGE` (2), também num terminal interativo. Conexão inexistente: `NOT_FOUND` (6). Cofre que não abre: `CREDENTIALS` (4). Arquivo de estado sem permissão de escrita: `PERMISSION` (7). Banco de estado ilegível: `CONFIG` (3).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

O token continua valendo no Proxmox. Para revogar o acesso, apague o token também em **Datacenter**, **Permissions**, **API Tokens**.

#### Exemplos

```bash
{{bin}} proxmox connection remove casa --dry-run   # plano da remoção
```

```bash
{{bin}} proxmox connection remove casa --confirm casa   # remove com o nome repetido
```

```bash
{{bin}} proxmox connection remove casa --confirm casa --json   # resultado em JSON
```

```bash
{{bin}} proxmox connection remove casa --dry-run --json   # plano em JSON
```

```bash
{{bin}} proxmox connection list   # confere o que restou
```

### `{{bin}} proxmox nodes`

Mostra os nós do servidor com estado, CPU, memória, disco raiz e tempo ligado.

#### Sintaxe

```bash
{{bin}} proxmox nodes [--connection <name>] [--json]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |

#### Saída

Tabela com `NODE`, `STATUS`, `CPU`, `MEMORY`, `DISK` e `UPTIME`. `data` traz `connection` e `nodes`, cada um com `name`, `status` (`online`, `offline` ou `unknown`), `cpu` de 0 a 1, `cores`, `memUsedBytes`, `memTotalBytes`, `diskUsedBytes`, `diskTotalBytes`, `uptimeSeconds` e `console`, com o endereço (`url`) e o command (`command`) do shell do nó e `online`.

#### Efeitos persistentes

Nenhum. O comando só lê o servidor.

#### Permissões

Na conexão por API, o token precisa de `VM.Audit`, `Datastore.Audit` e `Sys.Audit` para ler. O SetupVibe não usa `sudo` nesse caso. Na conexão local, o `pvesh` roda como root: quem não é root precisa de uma regra de `sudo` sem senha para `/usr/bin/pvesh`.

#### Recusas e exit codes

Nenhuma conexão cadastrada ou nome inexistente em `--connection`: `NOT_FOUND` (6). Com mais de uma conexão e sem `--connection`: `USAGE` (2), com os nomes disponíveis.

Token recusado, certificado não aceito, servidor inacessível, sem resposta em 10 segundos ou com resposta inesperada: `NETWORK_OR_API` (5). Token ou usuário sem permissão: `PERMISSION` (7). Segredo do token ausente no cofre: `CREDENTIALS` (4). Banco de estado ilegível: `CONFIG` (3).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Um nó offline aparece sem medidas. Cada chamada consulta uma conexão.

#### Exemplos

```bash
{{bin}} proxmox nodes   # nós da única conexão
```

```bash
{{bin}} proxmox nodes --connection casa   # escolhe a conexão
```

```bash
{{bin}} proxmox nodes -c casa --json   # envelope JSON
```

```bash
{{bin}} proxmox nodes --json | jq -r '.data.nodes[] | select(.status != "online") | .name'   # nós fora do ar
```

```bash
{{bin}} proxmox nodes --no-color   # saída sem cor
```

### `{{bin}} proxmox node`

Reúne o acesso ao shell de um nó: `console`. Para ver o estado dos nós, use `proxmox nodes`.

#### Sintaxe

```bash
{{bin}} proxmox node <subcommand> [options]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

Nenhuma.

#### Saída

Sem subcommand, a ajuda do grupo com a lista de subcommands.

#### Efeitos persistentes

Nenhum.

#### Permissões

Nenhuma para ver a ajuda. As permissões do token estão no subcommand.

#### Recusas e exit codes

Sem subcommand, imprime a ajuda do grupo e sai com `USAGE` (2).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Só abre o shell ou mostra o endereço dele. Não altera a configuração do nó.

#### Exemplos

```bash
{{bin}} proxmox node console pve1   # shell do nó neste terminal
```

```bash
{{bin}} proxmox node console pve1 --link   # endereço do shell
```

```bash
{{bin}} proxmox node console pve1 --link --json   # endereço em JSON
```

```bash
{{bin}} proxmox node console pve2 --connection casa   # nó de outra conexão
```

```bash
{{bin}} proxmox node --help   # ajuda do grupo
```

### `{{bin}} proxmox node console`

Abre o shell de um nó neste terminal ou, com `--link`, mostra o endereço dele na interface do Proxmox.

#### Sintaxe

```bash
{{bin}} proxmox node console <node> [--connection <name>] [--link] [--json]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `node` | – | texto | – | sim | R, O, L, S | Nome do nó, como em `proxmox nodes`. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--link` | – | flag | desligado | não | R, O, L, S | Mostra o endereço na interface do Proxmox em vez de abrir a sessão. Com `--json`, como dados. |

#### Saída

Sem `--link`, o terminal passa a ser o do nó. Antes, uma linha diz como sair: `Ctrl+]`, que fecha a sessão e não chega ao nó. No fim, o terminal volta ao modo normal, e a última linha diz se você saiu ou se a sessão foi fechada pelo outro lado ou pela queda da rede, que chegam iguais. Os dois casos saem com `0`.

Com `--link`, as linhas `Node`, `Address` e `Terminal`, com o nó, o endereço e o command da sessão. `data` traz `connection`, `node` e `console`, com `url`, `command` e `online`. O endereço pede o login do próprio Proxmox e não leva credencial.

#### Efeitos persistentes

Nenhum no SetupVibe: a sessão não grava log nem entra nas operações. O que você faz dentro dela vale no nó.

#### Permissões

Para a sessão, o token precisa de `Sys.Console` em `/nodes/<nó>`, que está nos papéis `PVESysAdmin`, `PVEAdmin` e `Administrator`, e de `Sys.Audit` para ler os nós. `--link` só lê. Com um token, o nó pede usuário e senha de uma conta dele: a entrada direta como root é só do usuário `root@pam`.

A sessão por token pede o Proxmox VE 9 atualizado, com `pve-manager` 9.0.13 e `libpve-access-control` 9.0.4 ou mais novos. As versões anteriores a recusam.

#### Recusas e exit codes

Nó inexistente: `NOT_FOUND` (6), com os nós que existem. Nó offline: `NETWORK_OR_API` (5). Entrada que não é um terminal, ou `--json` sem `--link`: `USAGE` (2). Sessão que não abre em 10 segundos, que o Proxmox não aceita ou que cai com erro: `NETWORK_OR_API` (5).

Numa conexão local, o command avisa que o terminal já está no nó e sai com `0`. O shell de outro nó pede uma conexão pela API: `USAGE` (2).

Nenhuma conexão cadastrada ou nome inexistente em `--connection`: `NOT_FOUND` (6). Com mais de uma conexão e sem `--connection`: `USAGE` (2), com os nomes disponíveis.

Token recusado, certificado não aceito, servidor inacessível, sem resposta em 10 segundos ou com resposta inesperada: `NETWORK_OR_API` (5). Token ou usuário sem permissão: `PERMISSION` (7). Segredo do token ausente no cofre: `CREDENTIALS` (4). Banco de estado ilegível: `CONFIG` (3).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Só uma pessoa num terminal abre a sessão: a web, a API e o MCP mostram o endereço e o command. `--link` funciona em qualquer versão do Proxmox VE aceita pelo módulo. Numa conexão local, o endereço usa o IP que o cluster informa e falta quando ele não informa nenhum.

#### Exemplos

```bash
{{bin}} proxmox node console pve1   # abre o shell; Ctrl+] sai
```

```bash
{{bin}} proxmox node console pve2 --connection casa   # escolhe a conexão
```

```bash
{{bin}} proxmox node console pve1 --link   # endereço para abrir no navegador
```

```bash
{{bin}} proxmox node console pve1 --link --json   # envelope JSON
```

```bash
{{bin}} proxmox node console pve1 --link --json | jq -r '.data.console.url'   # só o endereço
```

### `{{bin}} proxmox guests`

Lista as VMs e os contêineres LXC com nó, estado, CPU, memória, disco, tempo ligado e etiquetas.

#### Sintaxe

```bash
{{bin}} proxmox guests [--connection <name>] [--node <node>] [--type vm|lxc] [--status <status>] [--json]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--node` `<node>` | – | texto | – | não | R, O, L, S | Só as máquinas deste nó. |
| `--type` `<type>` | – | `vm`, `lxc` | – | não | R, O, L, S | Só VMs ou só contêineres. |
| `--status` `<status>` | – | `running`, `stopped`, `paused`, `suspended`, `unknown` | – | não | R, O, L, S | Só as máquinas neste estado. |

#### Saída

Tabela com `VMID`, `NAME`, `TYPE`, `NODE`, `STATUS`, `CPU`, `MEMORY`, `DISK`, `UPTIME` e `TAGS`. `data` traz `connection` e `guests`, cada um com `vmid`, `name`, `type`, `node`, `status`, `cpu`, `cores`, `memUsedBytes`, `memTotalBytes`, `diskUsedBytes`, `diskTotalBytes`, `uptimeSeconds`, `tags` e `template`.

#### Efeitos persistentes

Nenhum. O comando só lê o servidor.

#### Permissões

Na conexão por API, o token precisa de `VM.Audit`, `Datastore.Audit` e `Sys.Audit` para ler. O SetupVibe não usa `sudo` nesse caso. Na conexão local, o `pvesh` roda como root: quem não é root precisa de uma regra de `sudo` sem senha para `/usr/bin/pvesh`.

#### Recusas e exit codes

Valor fora da lista em `--type` ou `--status`: `USAGE` (2).

Nenhuma conexão cadastrada ou nome inexistente em `--connection`: `NOT_FOUND` (6). Com mais de uma conexão e sem `--connection`: `USAGE` (2), com os nomes disponíveis.

Token recusado, certificado não aceito, servidor inacessível, sem resposta em 10 segundos ou com resposta inesperada: `NETWORK_OR_API` (5). Token ou usuário sem permissão: `PERMISSION` (7). Segredo do token ausente no cofre: `CREDENTIALS` (4). Banco de estado ilegível: `CONFIG` (3).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

O Proxmox não mede o uso interno do disco de uma VM, então a tabela mostra só o tamanho. Máquina em nó offline aparece como `unknown`.

#### Exemplos

```bash
{{bin}} proxmox guests   # VMs e contêineres
```

```bash
{{bin}} proxmox guests --type lxc --status stopped   # contêineres parados
```

```bash
{{bin}} proxmox guests --node pve1   # máquinas de um nó
```

```bash
{{bin}} proxmox guests -c casa --json   # envelope JSON
```

```bash
{{bin}} proxmox guests --type vm --status running --json | jq '.data.guests | length'   # quantas VMs estão ligadas
```

### `{{bin}} proxmox guest`

Reúne a consulta de uma VM ou de um contêiner, o console, as ações de energia, os recursos, os discos, a mídia, a ordem de boot, o cloud-init, as placas de rede, o clone, a migração e a remoção: `show`, `console`, `start`, `shutdown`, `stop`, `reboot`, `suspend`, `resume`, `set`, `resize`, `disk`, `media`, `boot`, `cloudinit`, `nic`, `clone`, `migrate` e `remove`.

#### Sintaxe

```bash
{{bin}} proxmox guest <subcommand> [options]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

Nenhuma.

#### Saída

Sem subcommand, a ajuda do grupo com a lista de subcommands.

#### Efeitos persistentes

Nenhum. Cada subcommand descreve o que grava.

#### Permissões

Nenhuma para ver a ajuda. As permissões do token e do `pvesh` estão em cada subcommand.

#### Recusas e exit codes

Sem subcommand, imprime a ajuda do grupo e sai com `USAGE` (2).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

`suspend`, `resume`, `media`, `boot` e `cloudinit` valem só para VMs. Cada chamada age sobre uma máquina. Para criar, use `proxmox vm create` ou `proxmox ct create`.

#### Exemplos

```bash
{{bin}} proxmox guest show 100   # dados de uma VM
```

```bash
{{bin}} proxmox guest show 200 --json   # dados de um contêiner em JSON
```

```bash
{{bin}} proxmox guest start 100 --dry-run   # plano para ligar
```

```bash
{{bin}} proxmox guest shutdown 100 --yes   # desliga com cuidado
```

```bash
{{bin}} proxmox guest stop 100 --dry-run   # plano do corte de energia
```

### `{{bin}} proxmox guest show`

Mostra uma VM ou um contêiner por completo: estado, nó, sistema, CPU, memória, discos, redes, etiquetas e se liga junto com o nó.

#### Sintaxe

```bash
{{bin}} proxmox guest show <vmid> [--connection <name>] [--json]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `vmid` | – | inteiro | – | sim | R, O, L, S | Número da VM ou do contêiner, de 100 para cima. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |

#### Saída

Texto com os dados da máquina, a linha `Boot` com a ordem de boot de uma VM, a linha `Cloud-init` com a unidade, o usuário e o número de chaves, quando há, a linha `Console` com o console que a máquina oferece, e as tabelas de discos (`ID`, `SOURCE`, `SIZE`, `MOUNT`) e redes (`ID`, `MODEL`, `MAC`, `BRIDGE`, `VLAN`, `IP`). `data` traz `connection` e `guest`, com os campos de `guests` mais `os`, `onBoot`, `description`, `disks`, `networks`, `unusedDisks` (os volumes guardados sem uso, com `id` e `volume`), `bootDisk` (o disco de boot da VM), `bootOrder` (a ordem de boot: `null` num contêiner e lista vazia quando vale a padrão do Proxmox), `bootDevices` (os dispositivos que podem entrar nela, com `id`, `kind` e `label`), `cloudInit` (os campos de `proxmox guest cloudinit`, ou `null` num contêiner) e `console` (os campos de `proxmox guest console --link`). Cada rede traz também `firewall` e `gateway`.

#### Efeitos persistentes

Nenhum. O comando só lê o servidor.

#### Permissões

Na conexão por API, o token precisa de `VM.Audit`, `Datastore.Audit` e `Sys.Audit` para ler. O SetupVibe não usa `sudo` nesse caso. Na conexão local, o `pvesh` roda como root: quem não é root precisa de uma regra de `sudo` sem senha para `/usr/bin/pvesh`.

#### Recusas e exit codes

Número inválido: `USAGE` (2). Máquina inexistente: `NOT_FOUND` (6). Máquina num nó offline: `NETWORK_OR_API` (5), com o nome do nó.

Nenhuma conexão cadastrada ou nome inexistente em `--connection`: `NOT_FOUND` (6). Com mais de uma conexão e sem `--connection`: `USAGE` (2), com os nomes disponíveis.

Token recusado, certificado não aceito, servidor inacessível, sem resposta em 10 segundos ou com resposta inesperada: `NETWORK_OR_API` (5). Token ou usuário sem permissão: `PERMISSION` (7). Segredo do token ausente no cofre: `CREDENTIALS` (4). Banco de estado ilegível: `CONFIG` (3).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

O IP vem da configuração do Proxmox. Uma VM que recebe endereço por DHCP não informa o IP aqui.

#### Exemplos

```bash
{{bin}} proxmox guest show 100   # dados da VM
```

```bash
{{bin}} proxmox guest show 200   # dados do contêiner
```

```bash
{{bin}} proxmox guest show 100 --connection casa   # escolhe a conexão
```

```bash
{{bin}} proxmox guest show 100 --json   # envelope JSON
```

```bash
{{bin}} proxmox guest show 100 --json | jq '.data.guest.disks'   # só os discos
```

### `{{bin}} proxmox guest console`

Abre neste terminal o console de texto de um contêiner, ou de uma VM com porta serial. Com `--link`, mostra o endereço do console na interface do Proxmox.

#### Sintaxe

```bash
{{bin}} proxmox guest console <vmid> [--connection <name>] [--link] [--json]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `vmid` | – | inteiro | – | sim | R, O, L, S | Número da VM ou do contêiner, de 100 para cima. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--link` | – | flag | desligado | não | R, O, L, S | Mostra o endereço na interface do Proxmox em vez de abrir a sessão. Com `--json`, como dados. |

#### Saída

O que cada máquina oferece:

| Máquina | Console de texto | Endereço |
| --- | --- | --- |
| Contêiner ligado | sim | console de texto no navegador |
| VM ligada com porta serial | sim | console gráfico no navegador |
| VM ligada sem porta serial | não | console gráfico no navegador |
| Máquina desligada ou pausada, ou modelo | não | aparece, mas só funciona com a máquina ligada |

Sem `--link`, o terminal passa a ser o da máquina. Antes, uma linha diz como sair. No fim, o terminal volta ao modo normal, e a última linha diz se você saiu ou se a sessão foi fechada pelo outro lado ou pela queda da rede, que chegam iguais. Os dois casos saem com `0`.

| Conexão | Como a sessão abre | Tecla de saída |
| --- | --- | --- |
| API | sessão de terminal do Proxmox | `Ctrl+]` |
| Local, VM | `qm terminal` | `Ctrl+O` |
| Local, contêiner | `pct console` | `Ctrl+A` e depois `q`; com `cmode: shell`, `exit` |

Com `--link`, o nome da máquina e as linhas `Console`, `Address` e `Terminal`, com o que ela oferece, o endereço e o command da sessão. `data` traz `connection`, `vmid`, `name`, `node` e `console`, com `kind` (`container`, `serial` ou `graphical`), `mode` (o `cmode` de um contêiner: `tty` e `console` pedem login, `shell` não; `null` numa VM), `text` (se há console de texto agora), `reason` (`stopped`, `template`, `no-serial` ou `null`), `url` e `command`. O endereço pede o login do próprio Proxmox e não leva credencial.

#### Efeitos persistentes

Nenhum no SetupVibe: a sessão não grava log nem entra nas operações. O que você faz dentro dela vale na máquina.

#### Permissões

Para a sessão, o token precisa de `VM.Console` em `/vms/<vmid>`, que está nos papéis `PVEVMUser`, `PVEVMAdmin`, `PVEAdmin` e `Administrator`. Para ler a máquina, e para `--link`, bastam `VM.Audit`, `Datastore.Audit` e `Sys.Audit`. Na conexão local, `qm` e `pct` rodam como root: quem não é root digita a senha do `sudo`, porque a regra do `pvesh` não vale para eles.

A sessão por token pede o Proxmox VE 9 atualizado, com `pve-manager` 9.0.13 e `libpve-access-control` 9.0.4 ou mais novos. As versões anteriores a recusam.

#### Recusas e exit codes

Máquina desligada ou pausada, modelo, VM sem porta serial, entrada que não é um terminal ou `--json` sem `--link`: `USAGE` (2). Numa conexão local, também a máquina que está em outro nó. Máquina inexistente: `NOT_FOUND` (6). Máquina num nó offline: `NETWORK_OR_API` (5).

Sessão que não abre em 10 segundos, que o Proxmox não aceita ou que cai com erro: `NETWORK_OR_API` (5). Na conexão local, uma falha do `qm` ou do `pct` sai com o código do programa.

Nenhuma conexão cadastrada ou nome inexistente em `--connection`: `NOT_FOUND` (6). Com mais de uma conexão e sem `--connection`: `USAGE` (2), com os nomes disponíveis.

Token recusado, certificado não aceito, servidor inacessível, sem resposta em 10 segundos ou com resposta inesperada: `NETWORK_OR_API` (5). Token ou usuário sem permissão: `PERMISSION` (7). Segredo do token ausente no cofre: `CREDENTIALS` (4). Banco de estado ilegível: `CONFIG` (3).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Uma VM só mostra texto quando tem a porta serial, criada no nó com `qm set <vmid> --serial0 socket`, e quando o sistema dela escreve nessa porta, com `console=ttyS0` nos parâmetros do kernel. Depois, desligue e ligue a VM. O console gráfico não abre no terminal.

O console pede o login da máquina. O SetupVibe não define senha: num contêiner novo, crie uma antes, com `pct enter <vmid>` e `passwd` no nó. O command avisa disso antes da sessão e no `--link`. Um contêiner com `cmode: shell` abre direto num shell, sem login e sem o aviso. Só uma pessoa num terminal abre a sessão: a web, a API e o MCP mostram o endereço e o command. Numa conexão local, o endereço usa o IP que o cluster informa e falta quando ele não informa nenhum.

#### Exemplos

```bash
{{bin}} proxmox guest console 200   # console do contêiner; Ctrl+] sai
```

```bash
{{bin}} proxmox guest console 100 --connection casa   # VM com porta serial
```

```bash
{{bin}} proxmox guest console 100 --link   # endereço do console gráfico
```

```bash
{{bin}} proxmox guest console 100 --link --json   # envelope JSON
```

```bash
{{bin}} proxmox guest console 100 --link --json | jq -r '.data.console.url'   # só o endereço
```

### `{{bin}} proxmox guest start`

Liga uma VM ou um contêiner parado. Antes de executar, lê o estado atual e monta o plano; depois acompanha a tarefa do Proxmox e confere o estado novo.

#### Sintaxe

```bash
{{bin}} proxmox guest start <vmid> [--connection <name>] [--timeout <seconds>] [--yes] [--dry-run]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `vmid` | – | inteiro | – | sim | R, O, L, S | Número da VM ou do contêiner, de 100 para cima. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--timeout` `<seconds>` | – | inteiro de 1 a 99999 | `120` | não | R, O, L, S | Segundos de espera pela tarefa do Proxmox. |
| `--yes` | `-y` | flag | `false` | não | R, O, L, S | Confirma a ação sem perguntar. Obrigatória fora de um terminal interativo. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano, com nó, estado e pedido, sem enviar nada. |

#### Saída

Texto com `✓`, a ação, o fim da tarefa, o estado novo e o UPID, o identificador da tarefa no Proxmox. `data` traz `plan`, `changed`, `upid`, `exitStatus`, `status` (`running` quando deu certo) e `log`. Com `--dry-run`, `data` traz `dryRun: true`, `plan` (`connection`, `vmid`, `action`, `node`, `type`, `name`, `status`, `method`, `path` e `noop`) e `steps`.

#### Efeitos persistentes

Muda o estado de energia da máquina no Proxmox e grava o registro da execução em `~/.setupvibe/logs/`. Com `--dry-run`, nada é enviado nem gravado.

#### Permissões

O token precisa de `VM.PowerMgmt` na máquina, além de `VM.Audit` e `Sys.Audit` para ler o estado e acompanhar a tarefa. Na conexão local, o `pvesh` roda como root, direto ou por uma regra de `sudo` sem senha.

#### Recusas e exit codes

VM pausada: `USAGE` (2), com a indicação de usar `resume`. Modelo de VM ou contêiner: `USAGE` (2), porque não tem ação de energia. Máquina inexistente: `NOT_FOUND` (6). Máquina num nó offline: `NETWORK_OR_API` (5), com o nome do nó. Sem `--yes` fora de um terminal interativo: `USAGE` (2). Pergunta recusada: `INTERRUPTED` (130).

Tarefa que termina com erro no Proxmox: `NETWORK_OR_API` (5), com a mensagem e o UPID. Tempo de `--timeout` esgotado: `NETWORK_OR_API` (5), e a tarefa segue no Proxmox.

Nenhuma conexão cadastrada ou nome inexistente em `--connection`: `NOT_FOUND` (6). Com mais de uma conexão e sem `--connection`: `USAGE` (2), com os nomes disponíveis.

Token recusado, certificado não aceito, servidor inacessível, sem resposta em 10 segundos ou com resposta inesperada: `NETWORK_OR_API` (5). Token ou usuário sem permissão: `PERMISSION` (7). Segredo do token ausente no cofre: `CREDENTIALS` (4). Banco de estado ilegível: `CONFIG` (3).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Uma máquina que já está ligada não recebe pedido: o comando sai com 0 e `changed: false`.

#### Exemplos

```bash
{{bin}} proxmox guest start 100 --dry-run   # plano com nó, estado e pedido
```

```bash
{{bin}} proxmox guest start 100 --yes   # executa e acompanha a tarefa
```

```bash
{{bin}} proxmox guest start 100 --connection casa --yes   # escolhe a conexão
```

```bash
{{bin}} proxmox guest start 100 --timeout 300 --yes   # espera até cinco minutos
```

```bash
{{bin}} proxmox guest start 100 --yes --json   # resultado em JSON, com o UPID
```

### `{{bin}} proxmox guest shutdown`

Pede ao sistema da máquina que encerre com cuidado. Antes de executar, lê o estado atual e monta o plano; depois acompanha a tarefa do Proxmox e confere o estado novo.

#### Sintaxe

```bash
{{bin}} proxmox guest shutdown <vmid> [--connection <name>] [--timeout <seconds>] [--yes] [--dry-run]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `vmid` | – | inteiro | – | sim | R, O, L, S | Número da VM ou do contêiner, de 100 para cima. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--timeout` `<seconds>` | – | inteiro de 1 a 99999 | `120` | não | R, O, L, S | Segundos de espera pela tarefa do Proxmox. |
| `--yes` | `-y` | flag | `false` | não | R, O, L, S | Confirma a ação sem perguntar. Obrigatória fora de um terminal interativo. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano, com nó, estado e pedido, sem enviar nada. |

#### Saída

Texto com `✓`, a ação, o fim da tarefa, o estado novo e o UPID, o identificador da tarefa no Proxmox. `data` traz `plan`, `changed`, `upid`, `exitStatus`, `status` (`stopped` quando deu certo) e `log`. Com `--dry-run`, `data` traz `dryRun: true`, `plan` (`connection`, `vmid`, `action`, `node`, `type`, `name`, `status`, `method`, `path` e `noop`) e `steps`.

#### Efeitos persistentes

Muda o estado de energia da máquina no Proxmox e grava o registro da execução em `~/.setupvibe/logs/`. Com `--dry-run`, nada é enviado nem gravado.

#### Permissões

O token precisa de `VM.PowerMgmt` na máquina, além de `VM.Audit` e `Sys.Audit` para ler o estado e acompanhar a tarefa. Na conexão local, o `pvesh` roda como root, direto ou por uma regra de `sudo` sem senha.

#### Recusas e exit codes

Quando o sistema da máquina não atende ao pedido, a tarefa falha ou passa do tempo e o comando sai com `NETWORK_OR_API` (5). Modelo de VM ou contêiner: `USAGE` (2), porque não tem ação de energia. Máquina inexistente: `NOT_FOUND` (6). Máquina num nó offline: `NETWORK_OR_API` (5), com o nome do nó. Sem `--yes` fora de um terminal interativo: `USAGE` (2). Pergunta recusada: `INTERRUPTED` (130).

Tarefa que termina com erro no Proxmox: `NETWORK_OR_API` (5), com a mensagem e o UPID. Tempo de `--timeout` esgotado: `NETWORK_OR_API` (5), e a tarefa segue no Proxmox.

Nenhuma conexão cadastrada ou nome inexistente em `--connection`: `NOT_FOUND` (6). Com mais de uma conexão e sem `--connection`: `USAGE` (2), com os nomes disponíveis.

Token recusado, certificado não aceito, servidor inacessível, sem resposta em 10 segundos ou com resposta inesperada: `NETWORK_OR_API` (5). Token ou usuário sem permissão: `PERMISSION` (7). Segredo do token ausente no cofre: `CREDENTIALS` (4). Banco de estado ilegível: `CONFIG` (3).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

O comando nunca corta a energia por conta própria. Se a máquina não desligar, `guest stop` faz o corte com confirmação separada.

#### Exemplos

```bash
{{bin}} proxmox guest shutdown 100 --dry-run   # plano com nó, estado e pedido
```

```bash
{{bin}} proxmox guest shutdown 100 --yes   # executa e acompanha a tarefa
```

```bash
{{bin}} proxmox guest shutdown 100 --connection casa --yes   # escolhe a conexão
```

```bash
{{bin}} proxmox guest shutdown 100 --timeout 300 --yes   # espera até cinco minutos
```

```bash
{{bin}} proxmox guest shutdown 100 --yes --json   # resultado em JSON, com o UPID
```

### `{{bin}} proxmox guest stop`

Corta a energia de uma VM ou de um contêiner na hora. O que não foi salvo se perde. Antes de executar, lê o estado atual e monta o plano; depois acompanha a tarefa do Proxmox e confere o estado novo.

#### Sintaxe

```bash
{{bin}} proxmox guest stop <vmid> [--connection <name>] [--timeout <seconds>] --confirm <vmid> [--dry-run]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `vmid` | – | inteiro | – | sim | R, O, L, S | Número da VM ou do contêiner, de 100 para cima. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--timeout` `<seconds>` | – | inteiro de 1 a 99999 | `120` | não | R, O, L, S | Segundos de espera pela tarefa do Proxmox. |
| `--confirm` `<vmid>` | – | texto | – | sim, salvo com `--dry-run` | R, O, L, S | O número da máquina outra vez, para confirmar o corte. Dispensável só com `--dry-run`. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano, com nó, estado e pedido, sem enviar nada. |

#### Saída

Texto com `✓`, a ação, o fim da tarefa, o estado novo e o UPID, o identificador da tarefa no Proxmox. `data` traz `plan`, `changed`, `upid`, `exitStatus`, `status` (`stopped` quando deu certo) e `log`. Com `--dry-run`, `data` traz `dryRun: true`, `plan` (`connection`, `vmid`, `action`, `node`, `type`, `name`, `status`, `method`, `path` e `noop`) e `steps`.

#### Efeitos persistentes

Muda o estado de energia da máquina no Proxmox e grava o registro da execução em `~/.setupvibe/logs/`. Com `--dry-run`, nada é enviado nem gravado.

#### Permissões

O token precisa de `VM.PowerMgmt` na máquina, além de `VM.Audit` e `Sys.Audit` para ler o estado e acompanhar a tarefa. Na conexão local, o `pvesh` roda como root, direto ou por uma regra de `sudo` sem senha.

#### Recusas e exit codes

Sem `--confirm` com o mesmo número da máquina: `USAGE` (2), também num terminal interativo. Ctrl+C: `INTERRUPTED` (130). Modelo de VM ou contêiner: `USAGE` (2), porque não tem ação de energia. Máquina inexistente: `NOT_FOUND` (6). Máquina num nó offline: `NETWORK_OR_API` (5), com o nome do nó.

Tarefa que termina com erro no Proxmox: `NETWORK_OR_API` (5), com a mensagem e o UPID. Tempo de `--timeout` esgotado: `NETWORK_OR_API` (5), e a tarefa segue no Proxmox.

Nenhuma conexão cadastrada ou nome inexistente em `--connection`: `NOT_FOUND` (6). Com mais de uma conexão e sem `--connection`: `USAGE` (2), com os nomes disponíveis.

Token recusado, certificado não aceito, servidor inacessível, sem resposta em 10 segundos ou com resposta inesperada: `NETWORK_OR_API` (5). Token ou usuário sem permissão: `PERMISSION` (7). Segredo do token ausente no cofre: `CREDENTIALS` (4). Banco de estado ilegível: `CONFIG` (3).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Prefira `guest shutdown`. O `stop` não aceita `--yes` e não faz pergunta no terminal: só o número repetido em `--confirm` libera o corte.

#### Exemplos

```bash
{{bin}} proxmox guest stop 100 --dry-run   # plano com nó, estado e pedido
```

```bash
{{bin}} proxmox guest stop 100 --confirm 100   # executa e acompanha a tarefa
```

```bash
{{bin}} proxmox guest stop 100 --connection casa --confirm 100   # escolhe a conexão
```

```bash
{{bin}} proxmox guest stop 100 --timeout 300 --confirm 100   # espera até cinco minutos
```

```bash
{{bin}} proxmox guest stop 100 --confirm 100 --json   # resultado em JSON, com o UPID
```

### `{{bin}} proxmox guest reboot`

Reinicia uma VM ou um contêiner ligado, com desligamento limpo. Antes de executar, lê o estado atual e monta o plano; depois acompanha a tarefa do Proxmox e confere o estado novo.

#### Sintaxe

```bash
{{bin}} proxmox guest reboot <vmid> [--connection <name>] [--timeout <seconds>] [--yes] [--dry-run]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `vmid` | – | inteiro | – | sim | R, O, L, S | Número da VM ou do contêiner, de 100 para cima. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--timeout` `<seconds>` | – | inteiro de 1 a 99999 | `120` | não | R, O, L, S | Segundos de espera pela tarefa do Proxmox. |
| `--yes` | `-y` | flag | `false` | não | R, O, L, S | Confirma a ação sem perguntar. Obrigatória fora de um terminal interativo. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano, com nó, estado e pedido, sem enviar nada. |

#### Saída

Texto com `✓`, a ação, o fim da tarefa, o estado novo e o UPID, o identificador da tarefa no Proxmox. `data` traz `plan`, `changed`, `upid`, `exitStatus`, `status` (`running` quando deu certo) e `log`. Com `--dry-run`, `data` traz `dryRun: true`, `plan` (`connection`, `vmid`, `action`, `node`, `type`, `name`, `status`, `method`, `path` e `noop`) e `steps`.

#### Efeitos persistentes

Muda o estado de energia da máquina no Proxmox e grava o registro da execução em `~/.setupvibe/logs/`. Com `--dry-run`, nada é enviado nem gravado.

#### Permissões

O token precisa de `VM.PowerMgmt` na máquina, além de `VM.Audit` e `Sys.Audit` para ler o estado e acompanhar a tarefa. Na conexão local, o `pvesh` roda como root, direto ou por uma regra de `sudo` sem senha.

#### Recusas e exit codes

Máquina parada: `USAGE` (2), com a indicação de usar `start`. Modelo de VM ou contêiner: `USAGE` (2), porque não tem ação de energia. Máquina inexistente: `NOT_FOUND` (6). Máquina num nó offline: `NETWORK_OR_API` (5), com o nome do nó. Sem `--yes` fora de um terminal interativo: `USAGE` (2). Pergunta recusada: `INTERRUPTED` (130).

Tarefa que termina com erro no Proxmox: `NETWORK_OR_API` (5), com a mensagem e o UPID. Tempo de `--timeout` esgotado: `NETWORK_OR_API` (5), e a tarefa segue no Proxmox.

Nenhuma conexão cadastrada ou nome inexistente em `--connection`: `NOT_FOUND` (6). Com mais de uma conexão e sem `--connection`: `USAGE` (2), com os nomes disponíveis.

Token recusado, certificado não aceito, servidor inacessível, sem resposta em 10 segundos ou com resposta inesperada: `NETWORK_OR_API` (5). Token ou usuário sem permissão: `PERMISSION` (7). Segredo do token ausente no cofre: `CREDENTIALS` (4). Banco de estado ilegível: `CONFIG` (3).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

O reinício depende do sistema da máquina. Um sistema travado não responde ao pedido.

#### Exemplos

```bash
{{bin}} proxmox guest reboot 200 --dry-run   # plano com nó, estado e pedido
```

```bash
{{bin}} proxmox guest reboot 200 --yes   # executa e acompanha a tarefa
```

```bash
{{bin}} proxmox guest reboot 200 --connection casa --yes   # escolhe a conexão
```

```bash
{{bin}} proxmox guest reboot 200 --timeout 300 --yes   # espera até cinco minutos
```

```bash
{{bin}} proxmox guest reboot 200 --yes --json   # resultado em JSON, com o UPID
```

### `{{bin}} proxmox guest suspend`

Pausa uma VM na memória até você retomar. Antes de executar, lê o estado atual e monta o plano; depois acompanha a tarefa do Proxmox e confere o estado novo.

#### Sintaxe

```bash
{{bin}} proxmox guest suspend <vmid> [--connection <name>] [--timeout <seconds>] [--yes] [--dry-run]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `vmid` | – | inteiro | – | sim | R, O, L, S | Número da VM ou do contêiner, de 100 para cima. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--timeout` `<seconds>` | – | inteiro de 1 a 99999 | `120` | não | R, O, L, S | Segundos de espera pela tarefa do Proxmox. |
| `--yes` | `-y` | flag | `false` | não | R, O, L, S | Confirma a ação sem perguntar. Obrigatória fora de um terminal interativo. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano, com nó, estado e pedido, sem enviar nada. |

#### Saída

Texto com `✓`, a ação, o fim da tarefa, o estado novo e o UPID, o identificador da tarefa no Proxmox. `data` traz `plan`, `changed`, `upid`, `exitStatus`, `status` (`paused` quando deu certo) e `log`. Com `--dry-run`, `data` traz `dryRun: true`, `plan` (`connection`, `vmid`, `action`, `node`, `type`, `name`, `status`, `method`, `path` e `noop`) e `steps`.

#### Efeitos persistentes

Muda o estado de energia da máquina no Proxmox e grava o registro da execução em `~/.setupvibe/logs/`. Com `--dry-run`, nada é enviado nem gravado.

#### Permissões

O token precisa de `VM.PowerMgmt` na máquina, além de `VM.Audit` e `Sys.Audit` para ler o estado e acompanhar a tarefa. Na conexão local, o `pvesh` roda como root, direto ou por uma regra de `sudo` sem senha.

#### Recusas e exit codes

Contêiner LXC: `USAGE` (2), porque a ação só existe para VMs. VM parada: `USAGE` (2), com a indicação de usar `start`. Modelo de VM ou contêiner: `USAGE` (2), porque não tem ação de energia. Máquina inexistente: `NOT_FOUND` (6). Máquina num nó offline: `NETWORK_OR_API` (5), com o nome do nó. Sem `--yes` fora de um terminal interativo: `USAGE` (2). Pergunta recusada: `INTERRUPTED` (130).

Tarefa que termina com erro no Proxmox: `NETWORK_OR_API` (5), com a mensagem e o UPID. Tempo de `--timeout` esgotado: `NETWORK_OR_API` (5), e a tarefa segue no Proxmox.

Nenhuma conexão cadastrada ou nome inexistente em `--connection`: `NOT_FOUND` (6). Com mais de uma conexão e sem `--connection`: `USAGE` (2), com os nomes disponíveis.

Token recusado, certificado não aceito, servidor inacessível, sem resposta em 10 segundos ou com resposta inesperada: `NETWORK_OR_API` (5). Token ou usuário sem permissão: `PERMISSION` (7). Segredo do token ausente no cofre: `CREDENTIALS` (4). Banco de estado ilegível: `CONFIG` (3).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

A VM pausada continua ocupando a memória do nó. A suspensão em disco não faz parte deste comando.

#### Exemplos

```bash
{{bin}} proxmox guest suspend 100 --dry-run   # plano com nó, estado e pedido
```

```bash
{{bin}} proxmox guest suspend 100 --yes   # executa e acompanha a tarefa
```

```bash
{{bin}} proxmox guest suspend 100 --connection casa --yes   # escolhe a conexão
```

```bash
{{bin}} proxmox guest suspend 100 --timeout 300 --yes   # espera até cinco minutos
```

```bash
{{bin}} proxmox guest suspend 100 --yes --json   # resultado em JSON, com o UPID
```

### `{{bin}} proxmox guest resume`

Retoma uma VM pausada de onde ela parou. Antes de executar, lê o estado atual e monta o plano; depois acompanha a tarefa do Proxmox e confere o estado novo.

#### Sintaxe

```bash
{{bin}} proxmox guest resume <vmid> [--connection <name>] [--timeout <seconds>] [--yes] [--dry-run]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `vmid` | – | inteiro | – | sim | R, O, L, S | Número da VM ou do contêiner, de 100 para cima. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--timeout` `<seconds>` | – | inteiro de 1 a 99999 | `120` | não | R, O, L, S | Segundos de espera pela tarefa do Proxmox. |
| `--yes` | `-y` | flag | `false` | não | R, O, L, S | Confirma a ação sem perguntar. Obrigatória fora de um terminal interativo. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano, com nó, estado e pedido, sem enviar nada. |

#### Saída

Texto com `✓`, a ação, o fim da tarefa, o estado novo e o UPID, o identificador da tarefa no Proxmox. `data` traz `plan`, `changed`, `upid`, `exitStatus`, `status` (`running` quando deu certo) e `log`. Com `--dry-run`, `data` traz `dryRun: true`, `plan` (`connection`, `vmid`, `action`, `node`, `type`, `name`, `status`, `method`, `path` e `noop`) e `steps`.

#### Efeitos persistentes

Muda o estado de energia da máquina no Proxmox e grava o registro da execução em `~/.setupvibe/logs/`. Com `--dry-run`, nada é enviado nem gravado.

#### Permissões

O token precisa de `VM.PowerMgmt` na máquina, além de `VM.Audit` e `Sys.Audit` para ler o estado e acompanhar a tarefa. Na conexão local, o `pvesh` roda como root, direto ou por uma regra de `sudo` sem senha.

#### Recusas e exit codes

Contêiner LXC: `USAGE` (2), porque a ação só existe para VMs. VM parada: `USAGE` (2), com a indicação de usar `start`. Modelo de VM ou contêiner: `USAGE` (2), porque não tem ação de energia. Máquina inexistente: `NOT_FOUND` (6). Máquina num nó offline: `NETWORK_OR_API` (5), com o nome do nó. Sem `--yes` fora de um terminal interativo: `USAGE` (2). Pergunta recusada: `INTERRUPTED` (130).

Tarefa que termina com erro no Proxmox: `NETWORK_OR_API` (5), com a mensagem e o UPID. Tempo de `--timeout` esgotado: `NETWORK_OR_API` (5), e a tarefa segue no Proxmox.

Nenhuma conexão cadastrada ou nome inexistente em `--connection`: `NOT_FOUND` (6). Com mais de uma conexão e sem `--connection`: `USAGE` (2), com os nomes disponíveis.

Token recusado, certificado não aceito, servidor inacessível, sem resposta em 10 segundos ou com resposta inesperada: `NETWORK_OR_API` (5). Token ou usuário sem permissão: `PERMISSION` (7). Segredo do token ausente no cofre: `CREDENTIALS` (4). Banco de estado ilegível: `CONFIG` (3).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Uma VM que já está ligada não recebe pedido: o comando sai com 0 e `changed: false`.

#### Exemplos

```bash
{{bin}} proxmox guest resume 100 --dry-run   # plano com nó, estado e pedido
```

```bash
{{bin}} proxmox guest resume 100 --yes   # executa e acompanha a tarefa
```

```bash
{{bin}} proxmox guest resume 100 --connection casa --yes   # escolhe a conexão
```

```bash
{{bin}} proxmox guest resume 100 --timeout 300 --yes   # espera até cinco minutos
```

```bash
{{bin}} proxmox guest resume 100 --yes --json   # resultado em JSON, com o UPID
```

### `{{bin}} proxmox guest set`

Muda núcleos, memória, swap, nome, descrição e início automático de uma VM ou de um contêiner. Envia só o que ficou diferente do valor atual.

#### Sintaxe

```bash
{{bin}} proxmox guest set <vmid> [--connection <name>] [--cores <n>] [--memory <MiB>] [--swap <MiB>] [--name <name>] [--description <text>] [--onboot <true|false>] [--yes] [--dry-run]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `vmid` | – | inteiro | – | sim | R, O, L, S | Número da máquina, de 100 para cima. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--cores` `<n>` | – | inteiro de 1 para cima | – | não | R, O, L, S | Núcleos novos. Numa VM com mais de um soquete, o valor é por soquete. |
| `--memory` `<MiB>` | – | inteiro de 16 para cima | – | não | R, O, L, S | Memória nova, em MiB. 1024 MiB são 1 GiB. |
| `--swap` `<MiB>` | – | inteiro a partir de 0 | – | não | R, O, L, S | Swap novo, em MiB. `0` tira o swap. Só para contêineres. |
| `--name` `<name>` | – | texto | – | não | R, O, L, S | Nome novo, com até 63 letras, números, hífens e pontos. Num contêiner, é também o hostname. |
| `--description` `<text>` | – | texto | – | não | R, O, L, S | Descrição nova. Um texto vazio apaga a atual. |
| `--onboot` `<true\|false>` | – | `true`, `false` | – | não | R, O, L, S | Diz se a máquina liga junto com o nó. |
| `--yes` | `-y` | flag | `false` | não | R, O, L, S | Confirma a ação sem perguntar. Obrigatória fora de um terminal interativo. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano, com nó, estado e pedido, sem enviar nada. |

#### Saída

Texto com `✓`, a máquina e cada campo com o valor atual e o novo. `data` traz `plan`, `changed`, `config` (`cores`, `memoryMiB`, `swapMiB`, `name`, `description` e `onBoot` relidos depois da mudança, ou `null` se a releitura falhar) e `log`. Com `--dry-run`, `data` traz `dryRun: true`, `plan` (`connection`, `vmid`, `name`, `type`, `node`, `status`, `config`, `changes`, `warning`, `method`, `path` e `params`) e `steps`. Cada item de `changes` tem `field`, `current` e `next`. Quando nada muda, `changed` é `false` e nenhum pedido sai.

#### Efeitos persistentes

Muda a configuração da máquina no Proxmox e grava o registro da execução em `~/.setupvibe/logs/`. O Proxmox grava na hora, sem criar tarefa. Com `--dry-run`, nada é enviado nem gravado.

#### Permissões

O token precisa do privilégio de cada campo: `VM.Config.CPU` para núcleos, `VM.Config.Memory` para memória e swap, `VM.Config.Options` para descrição, início automático e nome de VM e `VM.Config.Network` para o nome de um contêiner. Para ler o estado, precisa de `VM.Audit` e `Sys.Audit`. Na conexão local, o `pvesh` roda como root, direto ou por uma regra de `sudo` sem senha.

#### Recusas e exit codes

Nenhum campo informado, valor fora da faixa, nome inválido ou `--swap` numa VM: `USAGE` (2). Sem `--yes` fora de um terminal interativo: `USAGE` (2). Pergunta respondida com não ou Ctrl+C: `INTERRUPTED` (130). Máquina inexistente: `NOT_FOUND` (6). Nó offline: `NETWORK_OR_API` (5).

Nenhuma conexão cadastrada ou nome inexistente em `--connection`: `NOT_FOUND` (6). Com mais de uma conexão e sem `--connection`: `USAGE` (2), com os nomes disponíveis.

Token recusado, certificado não aceito, servidor inacessível, sem resposta em 10 segundos ou com resposta inesperada: `NETWORK_OR_API` (5). Token ou usuário sem permissão: `PERMISSION` (7). Segredo do token ausente no cofre: `CREDENTIALS` (4). Banco de estado ilegível: `CONFIG` (3).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Numa máquina que não está desligada, núcleos e memória novos podem valer só depois de reiniciar, e o plano avisa. `guests` e `guest show` mostram o total de núcleos: numa VM com 2 soquetes, `--cores 2` resulta em 4. O comando não muda o número de soquetes. Discos ficam em `proxmox guest disk` e `proxmox guest resize`, e placas de rede, em `proxmox guest nic`.

#### Exemplos

```bash
{{bin}} proxmox guest set 100 --cores 4 --memory 4096 --dry-run   # plano com os valores atuais e os novos
```

```bash
{{bin}} proxmox guest set 100 --cores 4 --memory 4096 --yes   # muda núcleos e memória
```

```bash
{{bin}} proxmox guest set 200 --swap 0 --yes   # tira o swap de um contêiner
```

```bash
{{bin}} proxmox guest set 100 --name web-01 --description 'site da loja' --onboot true --yes   # nome, descrição e início automático
```

```bash
{{bin}} proxmox guest set 100 --description= --yes --json   # apaga a descrição e devolve JSON
```

### `{{bin}} proxmox guest resize`

Aumenta um disco de uma VM ou de um contêiner. O tamanho só cresce, e a mudança não pode ser desfeita.

#### Sintaxe

```bash
{{bin}} proxmox guest resize <vmid> --disk <disk> --size <size> [--connection <name>] [--timeout <seconds>] [--yes] [--dry-run]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `vmid` | – | inteiro | – | sim | R, O, L, S | Número da máquina, de 100 para cima. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--disk` `<disk>` | – | texto | – | sim | R, O, L, S | Disco a aumentar, como `scsi0`, `rootfs` ou `mp0`. Veja os nomes com `proxmox guest show`. |
| `--size` `<size>` | – | `50G` ou `+10G` | – | sim | R, O, L, S | Tamanho em GiB inteiros. `50G` é o tamanho final e `+10G` soma ao atual. |
| `--timeout` `<seconds>` | – | inteiro de 1 a 99999 | `120` | não | R, O, L, S | Segundos de espera pela tarefa do Proxmox. |
| `--yes` | `-y` | flag | `false` | não | R, O, L, S | Confirma a ação sem perguntar. Obrigatória fora de um terminal interativo. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano, com nó, estado e pedido, sem enviar nada. |

#### Saída

Texto com `✓`, o disco, a máquina e o tamanho novo, com o UPID quando o Proxmox cria uma tarefa. `data` traz `plan`, `changed`, `disk` (o disco relido) e `log`, além de `upid` e `exitStatus` quando houve tarefa. Com `--dry-run`, `data` traz `dryRun: true`, `plan` (`connection`, `vmid`, `name`, `type`, `node`, `status`, `disk`, `size`, `currentGiB`, `nextGiB`, `warning`, `method`, `path` e `params`) e `steps`.

#### Efeitos persistentes

Aumenta o disco no armazenamento e grava o registro da execução em `~/.setupvibe/logs/`. Com `--dry-run`, nada é enviado nem gravado.

#### Permissões

O token precisa de `VM.Config.Disk` na máquina e `Datastore.AllocateSpace` no armazenamento do disco, além de `VM.Audit` e `Sys.Audit` para ler o estado e acompanhar a tarefa. Na conexão local, o `pvesh` roda como root, direto ou por uma regra de `sudo` sem senha.

#### Recusas e exit codes

Sem `--disk` ou `--size`, tamanho inválido, igual ou menor que o atual, modelo, CD, pasta ou dispositivo do nó: `USAGE` (2). Sem `--yes` fora de um terminal interativo: `USAGE` (2). Pergunta respondida com não ou Ctrl+C: `INTERRUPTED` (130). Máquina ou disco inexistente: `NOT_FOUND` (6), com os discos que existem. Nó offline ou disco sem tamanho conhecido: `NETWORK_OR_API` (5).

Tarefa que termina com erro no Proxmox: `NETWORK_OR_API` (5), com a mensagem e o UPID. Tempo de `--timeout` esgotado: `NETWORK_OR_API` (5), com o UPID, e a tarefa continua no Proxmox. Confira o tamanho com `proxmox guest show` antes de repetir um `+10G`, para não somar duas vezes.

Nenhuma conexão cadastrada ou nome inexistente em `--connection`: `NOT_FOUND` (6). Com mais de uma conexão e sem `--connection`: `USAGE` (2), com os nomes disponíveis.

Token recusado, certificado não aceito, servidor inacessível, sem resposta em 10 segundos ou com resposta inesperada: `NETWORK_OR_API` (5). Token ou usuário sem permissão: `PERMISSION` (7). Segredo do token ausente no cofre: `CREDENTIALS` (4). Banco de estado ilegível: `CONFIG` (3).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Não diminui disco. Num contêiner, o Proxmox aumenta também o sistema de arquivos. Numa VM, a partição e o sistema de arquivos são aumentados à parte, dentro do sistema dela.

#### Exemplos

```bash
{{bin}} proxmox guest resize 100 --disk scsi0 --size +10G --dry-run   # plano com o tamanho atual e o novo
```

```bash
{{bin}} proxmox guest resize 100 --disk scsi0 --size +10G --yes   # soma 10 GiB
```

```bash
{{bin}} proxmox guest resize 100 --disk scsi0 --size 50G --yes   # deixa o disco com 50 GiB
```

```bash
{{bin}} proxmox guest resize 200 --disk rootfs --size +4G --yes   # disco principal de um contêiner
```

```bash
{{bin}} proxmox guest resize 200 --disk rootfs --size 20G --timeout 600 --yes --json   # espera até dez minutos e devolve JSON
```

### `{{bin}} proxmox guest disk`

Reúne os discos de uma VM ou de um contêiner. Tem três subcommands: `add`, `move` e `remove`.

#### Sintaxe

```bash
{{bin}} proxmox guest disk <subcommand> [options]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

Nenhuma.

#### Saída

Sem subcommand, a ajuda do grupo com a lista de subcommands.

#### Efeitos persistentes

Nenhum. Cada subcommand descreve o que grava.

#### Permissões

Nenhuma para ver a ajuda. As permissões do token e do `pvesh` estão em cada subcommand.

#### Recusas e exit codes

Sem subcommand, imprime a ajuda do grupo e sai com `USAGE` (2).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Não aumenta disco: use `proxmox guest resize`. Também não muda as opções de um disco que já existe. Para a mídia de CD, use `proxmox guest media`.

#### Exemplos

```bash
{{bin}} proxmox guest disk --help   # ajuda do grupo
```

```bash
{{bin}} proxmox guest show 100   # discos que a VM já tem
```

```bash
{{bin}} proxmox guest disk add 100 --storage local-lvm --size 50 --dry-run   # plano de um disco novo
```

```bash
{{bin}} proxmox guest disk move 100 --disk scsi1 --storage ssd --dry-run   # plano para mover um disco
```

```bash
{{bin}} proxmox guest disk remove 100 --disk unused0 --dry-run   # plano para apagar um disco sem uso
```

### `{{bin}} proxmox guest disk add`

Adiciona um disco novo e vazio a uma VM, ou um ponto de montagem a um contêiner. O disco entra na primeira posição livre.

#### Sintaxe

```bash
{{bin}} proxmox guest disk add <vmid> --storage <storage> --size <GiB> [--connection <name>] [--bus <scsi|virtio|sata>] [--ssd] [--discard] [--path <path>] [--no-backup] [--timeout <seconds>] [--yes] [--dry-run]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `vmid` | – | inteiro | – | sim | R, O, L, S | Número da máquina, de 100 para cima. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--storage` `<storage>` | – | texto | – | sim | R, O, L, S | Armazenamento do disco. Precisa aceitar discos de VM (`images`) ou de contêiner (`rootdir`). |
| `--size` `<GiB>` | – | inteiro de 1 para cima | – | sim | R, O, L, S | Tamanho do disco, em GiB. |
| `--bus` `<bus>` | – | `scsi`, `virtio`, `sata` | `scsi` | não | R, O, L, S | Barramento do disco. Só para VMs. |
| `--ssd` | – | flag | `false` | não | R, O, L, S | Diz ao sistema que o disco é um SSD. Só para VMs, em `scsi` ou `sata`. |
| `--discard` | – | flag | `false` | não | R, O, L, S | Devolve ao armazenamento o espaço que o sistema libera. Só para VMs. |
| `--path` `<path>` | – | caminho absoluto | – | não | R, O, L, S | Pasta em que o disco é montado, como `/data`. Só para contêineres, e obrigatória neles. |
| `--no-backup` | – | flag | `false` | não | R, O, L, S | Deixa o disco fora dos backups. Só para contêineres. |
| `--timeout` `<seconds>` | – | inteiro de 1 a 99999 | `600` | não | R, O, L, S | Segundos de espera pela tarefa do Proxmox. |
| `--yes` | `-y` | flag | `false` | não | R, O, L, S | Confirma a ação sem perguntar. Obrigatória fora de um terminal interativo. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano, com nó, estado e pedido, sem enviar nada. |

#### Saída

Texto com `✓`, a posição do disco, a máquina, o tamanho e o armazenamento, com o UPID quando o Proxmox cria uma tarefa. `data` traz `plan`, `changed`, `disk` (o disco relido, ou `null` se a releitura falhar) e `log`, além de `upid` e `exitStatus` quando houve tarefa. Com `--dry-run`, `data` traz `dryRun: true`, `plan` (`connection`, `vmid`, `name`, `type`, `node`, `status`, `disk`, `storage`, `sizeGiB`, `ssd`, `discard`, `mountPath`, `backup`, `warning`, `method`, `path` e `params`) e `steps`.

#### Efeitos persistentes

Cria um volume no armazenamento e o liga à máquina e grava o registro da execução em `~/.setupvibe/logs/`. Com `--dry-run`, nada é enviado nem gravado.

#### Permissões

O token precisa de `VM.Config.Disk` na máquina e `Datastore.AllocateSpace` no armazenamento, além de `VM.Audit`, `Datastore.Audit` e `Sys.Audit` para ler. Os papéis `PVEVMAdmin`, `PVEDatastoreUser` e `PVEAuditor` cobrem tudo. Na conexão local, o `pvesh` roda como root, direto ou por uma regra de `sudo` sem senha.

#### Recusas e exit codes

Sem `--storage` ou `--size`, valor inválido, modelo, option de VM num contêiner ou de contêiner numa VM, `--ssd` com `--bus virtio`, contêiner sem `--path`, caminho inválido ou já usado, armazenamento que não aceita esse disco ou nenhuma posição livre: `USAGE` (2). Sem `--yes` fora de um terminal interativo: `USAGE` (2). Pergunta respondida com não ou Ctrl+C: `INTERRUPTED` (130). Máquina ou armazenamento inexistente: `NOT_FOUND` (6). Nó offline ou armazenamento inativo: `NETWORK_OR_API` (5).

Tarefa que termina com erro ou passa de `--timeout`: `NETWORK_OR_API` (5), com a mensagem e o UPID. Num contêiner, o Proxmox responde sem criar tarefa e tem 10 segundos para isso: num armazenamento lento, o comando pode sair com `NETWORK_OR_API` (5) e o disco existir. Confira com `proxmox guest show` antes de repetir.

Nenhuma conexão cadastrada ou nome inexistente em `--connection`: `NOT_FOUND` (6). Com mais de uma conexão e sem `--connection`: `USAGE` (2), com os nomes disponíveis.

Token recusado, certificado não aceito, servidor inacessível, sem resposta em 10 segundos ou com resposta inesperada: `NETWORK_OR_API` (5). Token ou usuário sem permissão: `PERMISSION` (7). Segredo do token ausente no cofre: `CREDENTIALS` (4). Banco de estado ilegível: `CONFIG` (3).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Numa máquina ligada, o disco pode ficar pendente até reiniciar, e o plano avisa. Numa VM, crie a partição e o sistema de arquivos dentro dela. Num contêiner, o disco já aparece montado e com sistema de arquivos.

#### Exemplos

```bash
{{bin}} proxmox guest disk add 100 --storage local-lvm --size 50 --dry-run   # plano, com a posição do disco
```

```bash
{{bin}} proxmox guest disk add 100 --storage local-lvm --size 50 --ssd --discard --yes   # disco de 50 GiB tratado como SSD
```

```bash
{{bin}} proxmox guest disk add 100 --storage local-lvm --size 20 --bus virtio --yes   # outro barramento
```

```bash
{{bin}} proxmox guest disk add 200 --storage local-lvm --size 8 --path /data --yes   # disco de um contêiner, montado em /data
```

```bash
{{bin}} proxmox guest disk add 200 --storage local-lvm --size 8 --path /cache --no-backup --timeout 1200 --yes --json   # fora dos backups, com resposta em JSON
```

### `{{bin}} proxmox guest disk move`

Leva um disco de uma VM ou de um contêiner para outro armazenamento do mesmo nó. O volume antigo fica guardado como disco sem uso, a menos que você peça para apagar.

#### Sintaxe

```bash
{{bin}} proxmox guest disk move <vmid> [--connection <name>] [--disk <disk>] [--storage <storage>] [--delete-source] [--format <raw|qcow2|vmdk>] [--timeout <seconds>] [--yes] [--dry-run]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `vmid` | – | inteiro | – | sim | R, O, L, S | Número da máquina, de 100 para cima. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--disk` `<disk>` | – | texto | – | não | R, O, L, S | Disco a mover, como `scsi1`, `rootfs` ou `mp0`. Sem ele, o comando recusa e lista os discos. |
| `--storage` `<storage>` | – | texto | – | não | R, O, L, S | Armazenamento de destino, que precisa aceitar discos de VM (`images`) ou de contêiner (`rootdir`). Sem ele, o comando recusa. |
| `--delete-source` | – | flag | `false` | não | R, O, L, S | Apaga o volume antigo depois da cópia, sem volta. |
| `--format` `<format>` | – | `raw`, `qcow2`, `vmdk` | – | não | R, O, L, S | Formato do volume novo. Só para VMs. Sem ele, o Proxmox escolhe pelo destino. |
| `--timeout` `<seconds>` | – | inteiro de 1 a 99999 | `3600` | não | R, O, L, S | Segundos de espera pela tarefa do Proxmox. |
| `--yes` | `-y` | flag | `false` | não | R, O, L, S | Confirma a ação sem perguntar. Obrigatória fora de um terminal interativo. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano, com nó, estado e pedido, sem enviar nada. |

#### Saída

Texto com `✓`, o disco, a máquina e o destino, com o UPID da tarefa. Quando o volume antigo fica guardado, o texto traz o comando que o apaga depois. `data` traz `plan`, `changed`, `upid`, `exitStatus`, `disk` (o disco relido), `unused` (a posição do volume antigo, ou `null`) e `log`. Com `--dry-run`, `data` traz `dryRun: true`, `plan` (`connection`, `vmid`, `name`, `type`, `node`, `status`, `disk`, `volume`, `sizeBytes`, `source`, `target`, `deleteSource`, `format`, `warning`, `method`, `path` e `params`) e `steps`.

#### Efeitos persistentes

Cria um volume no destino, copia os dados, passa a máquina para ele e grava o registro da execução em `~/.setupvibe/logs/`. O volume antigo continua ocupando espaço até ser apagado. Com `--delete-source`, ele é apagado no fim da cópia. Com `--dry-run`, nada é enviado nem gravado.

#### Permissões

O token precisa de `VM.Config.Disk` na máquina e de `Datastore.AllocateSpace` no armazenamento de destino, além de `VM.Audit`, `Datastore.Audit` e `Sys.Audit` para ler. Os papéis `PVEVMAdmin`, `PVEDatastoreUser` e `PVEAuditor` cobrem tudo. Na conexão local, o `pvesh` roda como root, direto ou por uma regra de `sudo` sem senha.

#### Recusas e exit codes

Sem `--disk` ou `--storage`, disco `unused`, CD, pasta ou dispositivo do nó, destino igual ao atual ou que não aceita esse disco, `--format` num contêiner ou contêiner ligado: `USAGE` (2). Sem `--yes` fora de um terminal interativo: `USAGE` (2). Pergunta respondida com não ou Ctrl+C: `INTERRUPTED` (130). Máquina, disco ou armazenamento inexistente no nó: `NOT_FOUND` (6). Nó offline ou armazenamento inativo: `NETWORK_OR_API` (5).

Tarefa que termina com erro ou passa de `--timeout`: `NETWORK_OR_API` (5), com a mensagem e o UPID. Depois do prazo, a cópia continua no Proxmox: acompanhe a tarefa pelo UPID antes de repetir.

Nenhuma conexão cadastrada ou nome inexistente em `--connection`: `NOT_FOUND` (6). Com mais de uma conexão e sem `--connection`: `USAGE` (2), com os nomes disponíveis.

Token recusado, certificado não aceito, servidor inacessível, sem resposta em 10 segundos ou com resposta inesperada: `NETWORK_OR_API` (5). Token ou usuário sem permissão: `PERMISSION` (7). Segredo do token ausente no cofre: `CREDENTIALS` (4). Banco de estado ilegível: `CONFIG` (3).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Uma VM pode ficar ligada: a cópia é feita com o disco em uso e pode demorar mais. Um contêiner precisa estar desligado. O Proxmox recusa `--delete-source` quando o disco tem snapshots e não os leva para o destino. Ele também não move o volume de um contêiner com a proteção ligada. Para mudar de nó, use `proxmox guest migrate`.

#### Exemplos

```bash
{{bin}} proxmox guest disk move 100 --disk scsi1 --storage ssd --dry-run   # plano, com a origem, o destino e o tamanho
```

```bash
{{bin}} proxmox guest disk move 100 --disk scsi1 --storage ssd --yes   # move e guarda o volume antigo
```

```bash
{{bin}} proxmox guest disk move 100 --disk scsi1 --storage ssd --delete-source --yes   # move e apaga o volume antigo
```

```bash
{{bin}} proxmox guest disk move 100 --disk scsi0 --storage local --format qcow2 --timeout 7200 --yes   # escolhe o formato e espera até duas horas
```

```bash
{{bin}} proxmox guest disk move 200 --disk rootfs --storage ssd --yes --json   # disco principal de um contêiner desligado, com resposta em JSON
```

### `{{bin}} proxmox guest disk remove`

Tira um disco de uma VM ou de um contêiner. O volume fica guardado como disco sem uso, por exemplo `unused0`, a não ser que você peça para apagar.

#### Sintaxe

```bash
{{bin}} proxmox guest disk remove <vmid> [--connection <name>] [--disk <disk>] [--destroy] [--yes] [--confirm <vmid>] [--dry-run]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `vmid` | – | inteiro | – | sim | R, O, L, S | Número da máquina, de 100 para cima. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--disk` `<disk>` | – | texto | – | não | R, O, L, S | Disco a tirar, como `scsi1`, `mp0` ou `unused0`. Sem ele, o comando recusa e lista os discos. |
| `--destroy` | – | flag | `false` | não | R, O, L, S | Apaga também o volume, sem volta. |
| `--yes` | `-y` | flag | `false` | não | R, O, L, S | Confirma a ação sem perguntar. Obrigatória fora de um terminal interativo. |
| `--confirm` `<vmid>` | – | inteiro | – | não | R, O, L, S | Número da máquina de novo. Obrigatório quando o volume é apagado, e `--yes` não o substitui. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano, com nó, estado e pedido, sem enviar nada. |

#### Saída

Texto com `✓`, o disco, a máquina e o destino do volume. Quando ele é guardado, o texto traz o comando para apagá-lo depois. `data` traz `plan`, `changed`, `destroyed`, `unused` (a posição do volume guardado, ou `null`), `tasks` e `log`, além de `upid` e `exitStatus` quando houve tarefa. Com `--dry-run`, `data` traz `dryRun: true`, `plan` (`connection`, `vmid`, `name`, `type`, `node`, `status`, `disk`, `volume`, `storage`, `sizeBytes`, `destroy`, `warning`, `method`, `path` e `params`) e `steps`.

#### Efeitos persistentes

Tira o disco da configuração da máquina e grava o registro da execução em `~/.setupvibe/logs/`. Com `--destroy`, ou num disco `unused`, apaga o volume e os dados dele. Com `--dry-run`, nada é enviado nem gravado.

#### Permissões

O token precisa de `VM.Config.Disk` na máquina, além de `VM.Audit` e `Sys.Audit` para ler. Para apagar o volume, precisa também de `Datastore.AllocateSpace` no armazenamento. Na conexão local, o `pvesh` roda como root, direto ou por uma regra de `sudo` sem senha.

#### Recusas e exit codes

Sem `--disk`, disco `rootfs`, CD, disco de boot da VM, `--destroy` numa pasta ou num dispositivo do nó, ou `--confirm` ausente ou diferente do número quando o volume é apagado: `USAGE` (2). Sem `--yes` fora de um terminal interativo: `USAGE` (2). Pergunta respondida com não ou Ctrl+C: `INTERRUPTED` (130). Máquina ou disco inexistente: `NOT_FOUND` (6), com os discos que existem. Nó offline: `NETWORK_OR_API` (5).

Falha no Proxmox: `NETWORK_OR_API` (5). Com `--destroy`, a remoção tem dois pedidos: primeiro o disco sai da máquina, depois o volume é apagado. Se o segundo falhar, a mensagem diz que o volume continua guardado e em qual posição.

Nenhuma conexão cadastrada ou nome inexistente em `--connection`: `NOT_FOUND` (6). Com mais de uma conexão e sem `--connection`: `USAGE` (2), com os nomes disponíveis.

Token recusado, certificado não aceito, servidor inacessível, sem resposta em 10 segundos ou com resposta inesperada: `NETWORK_OR_API` (5). Token ou usuário sem permissão: `PERMISSION` (7). Segredo do token ausente no cofre: `CREDENTIALS` (4). Banco de estado ilegível: `CONFIG` (3).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Numa máquina ligada, a saída do disco pode ficar pendente até reiniciar. Nesse caso `unused` vem `null` e, com `--destroy`, nada é apagado: reinicie e apague o disco sem uso depois. Uma máquina com a proteção do Proxmox ligada não aceita a remoção. O disco de boot só sai depois de sair da ordem de boot, com `proxmox guest boot`.

#### Exemplos

```bash
{{bin}} proxmox guest disk remove 100 --disk scsi1 --dry-run   # plano, com o volume do disco
```

```bash
{{bin}} proxmox guest disk remove 100 --disk scsi1 --yes   # tira o disco e guarda o volume
```

```bash
{{bin}} proxmox guest disk remove 100 --disk unused0 --confirm 100   # apaga o volume guardado
```

```bash
{{bin}} proxmox guest disk remove 100 --disk scsi1 --destroy --confirm 100   # tira e apaga de uma vez
```

```bash
{{bin}} proxmox guest disk remove 200 --disk mp0 --yes --json   # ponto de montagem de um contêiner, em JSON
```

### `{{bin}} proxmox guest media`

Põe uma ISO no leitor de CD de uma VM ou deixa o leitor vazio. Se a VM não tem leitor, ele é criado. O leitor do cloud-init nunca é usado.

#### Sintaxe

```bash
{{bin}} proxmox guest media <vmid> [--connection <name>] [--iso <volume>] [--eject] [--drive <drive>] [--yes] [--dry-run]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `vmid` | – | inteiro | – | sim | R, O, L, S | Número da VM, de 100 para cima. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--iso` `<volume>` | – | volume `storage:iso/arquivo` | – | não | R, O, L, S | ISO que entra no leitor, como aparece em `proxmox image list`. Use esta ou `--eject`. |
| `--eject` | – | flag | `false` | não | R, O, L, S | Deixa o leitor vazio. Use esta ou `--iso`. |
| `--drive` `<drive>` | – | texto | – | não | R, O, L, S | Leitor a mudar, como `ide2`. Sem ele, vale o primeiro da VM. Numa VM sem leitor, é a posição do leitor novo; sem ele, `ide2`. |
| `--yes` | `-y` | flag | `false` | não | R, O, L, S | Confirma a ação sem perguntar. Obrigatória fora de um terminal interativo. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano, com nó, estado e pedido, sem enviar nada. |

#### Saída

Texto com `✓`, a ISO, o leitor e a VM, como em `Put local:iso/debian-13.iso in ide2 of vm 100 (web).`. `data` traz `plan`, `changed` e `log`, além de `upid` e `exitStatus` quando houve tarefa. Se o leitor já está como você pediu, `changed` vem `false` e o texto diz que não há nada a fazer. Com `--dry-run`, `data` traz `dryRun: true`, `plan` (`connection`, `vmid`, `name`, `type`, `node`, `status`, `drive`, `current`, `next`, `creates`, `changes`, `warning`, `method`, `path` e `params`) e `steps`. `creates` diz se o leitor é novo.

#### Efeitos persistentes

Muda só o leitor de CD na configuração da VM e grava o registro da execução em `~/.setupvibe/logs/`. A ISO continua no armazenamento. Com `--dry-run`, nada é enviado nem gravado.

#### Permissões

O token precisa de `VM.Config.CDROM` na VM. Para pôr uma ISO, precisa também de `Datastore.Audit` ou `Datastore.AllocateSpace` no armazenamento dela. Para ler, usa `VM.Audit`, `Datastore.Audit` e `Sys.Audit`. Os papéis `PVEVMUser` e `PVEAuditor` cobrem tudo. Na conexão local, o `pvesh` roda como root, direto ou por uma regra de `sudo` sem senha.

#### Recusas e exit codes

Sem `--iso` e sem `--eject`, ou com as duas, `--iso` fora do formato `storage:iso/arquivo`, contêiner, `--drive` que é um disco ou o leitor do cloud-init, posição inválida para um leitor novo ou `ide2` ocupada por um disco sem `--drive`: `USAGE` (2). Sem `--yes` fora de um terminal interativo: `USAGE` (2). Pergunta respondida com não ou Ctrl+C: `INTERRUPTED` (130). VM inexistente, ISO que não está no nó da VM ou `--drive` que a VM não tem: `NOT_FOUND` (6), com os que existem. Nó offline ou tarefa que termina com erro: `NETWORK_OR_API` (5).

Nenhuma conexão cadastrada ou nome inexistente em `--connection`: `NOT_FOUND` (6). Com mais de uma conexão e sem `--connection`: `USAGE` (2), com os nomes disponíveis.

Token recusado, certificado não aceito, servidor inacessível, sem resposta em 10 segundos ou com resposta inesperada: `NETWORK_OR_API` (5). Token ou usuário sem permissão: `PERMISSION` (7). Segredo do token ausente no cofre: `CREDENTIALS` (4). Banco de estado ilegível: `CONFIG` (3).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Só VMs têm leitor de CD. Um leitor novo entra em `ide0` a `ide3` ou `sata0` a `sata5` e, numa VM ligada, pode aparecer só depois de reiniciar. Trocar a mídia não muda a ordem de boot: para isso, use `proxmox guest boot`. `--eject` numa VM sem leitor não cria nada.

#### Exemplos

```bash
{{bin}} proxmox guest media 100 --iso local:iso/debian-13.iso --dry-run   # plano, com a mídia atual e a nova
```

```bash
{{bin}} proxmox guest media 100 --iso local:iso/debian-13.iso --yes   # põe a ISO no primeiro leitor
```

```bash
{{bin}} proxmox guest media 100 --eject --yes   # tira a ISO e deixa o leitor vazio
```

```bash
{{bin}} proxmox guest media 100 --iso local:iso/debian-13.iso --drive sata1 --yes   # escolhe o leitor
```

```bash
{{bin}} proxmox guest media 100 --eject --connection casa --yes --json   # escolhe a conexão, com resposta em JSON
```

### `{{bin}} proxmox guest boot`

Mostra a ordem de boot de uma VM e, com `--order`, muda essa ordem. A VM tenta iniciar por cada dispositivo, do primeiro ao último.

#### Sintaxe

```bash
{{bin}} proxmox guest boot <vmid> [--connection <name>] [--order <devices>] [--yes] [--dry-run]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `vmid` | – | inteiro | – | sim | R, O, L, S | Número da VM, de 100 para cima. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--order` `<devices>` | – | lista separada por vírgulas | – | não | R, O, L, S | Ordem nova, como `scsi0,ide2,net0`. O que não estiver na lista sai da ordem. Sem ela, o comando só lê. |
| `--yes` | `-y` | flag | `false` | não | R, O, L, S | Confirma a ação sem perguntar. Obrigatória fora de um terminal interativo. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano, com nó, estado e pedido, sem enviar nada. |

#### Saída

Sem `--order`, texto com a ordem atual e a tabela dos dispositivos (`DEVICE`, `KIND`, `CONTENT`). `data` traz `connection`, `vmid`, `order` e `devices`, cada um com `id`, `kind` (`disk`, `cdrom`, `net`, `usb` ou `pci`) e `label`. `order` vazio quer dizer que a VM usa a ordem padrão do Proxmox. Com `--order`, `data` traz `plan`, `changed`, `order` e `log`, além de `upid` e `exitStatus` quando houve tarefa. Com `--dry-run`, traz `dryRun: true`, `plan` (`connection`, `vmid`, `name`, `type`, `node`, `status`, `current`, `next`, `changes`, `warning`, `method`, `path` e `params`) e `steps`.

#### Efeitos persistentes

Sem `--order`, nenhum. Com ela, muda a ordem na configuração da VM e grava o registro da execução em `~/.setupvibe/logs/`. Se a ordem já é a pedida, nada é enviado. Com `--dry-run`, nada é enviado nem gravado.

#### Permissões

Para ler, o token precisa de `VM.Audit` e `Sys.Audit`. Para mudar a ordem, precisa também de `VM.Config.Disk` na VM. Os papéis `PVEVMAdmin` e `PVEAuditor` cobrem tudo. Na conexão local, o `pvesh` roda como root, direto ou por uma regra de `sudo` sem senha.

#### Recusas e exit codes

Contêiner, `--order` vazia, dispositivo repetido ou disco `unused`: `USAGE` (2). Sem `--yes` fora de um terminal interativo: `USAGE` (2). Pergunta respondida com não ou Ctrl+C: `INTERRUPTED` (130). VM inexistente ou dispositivo que ela não tem: `NOT_FOUND` (6), com os que existem. Nó offline ou tarefa que termina com erro: `NETWORK_OR_API` (5).

Nenhuma conexão cadastrada ou nome inexistente em `--connection`: `NOT_FOUND` (6). Com mais de uma conexão e sem `--connection`: `USAGE` (2), com os nomes disponíveis.

Token recusado, certificado não aceito, servidor inacessível, sem resposta em 10 segundos ou com resposta inesperada: `NETWORK_OR_API` (5). Token ou usuário sem permissão: `PERMISSION` (7). Segredo do token ausente no cofre: `CREDENTIALS` (4). Banco de estado ilegível: `CONFIG` (3).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Só VMs têm ordem de boot. Entram discos, leitores de CD, placas de rede (`net0`), dispositivos USB (`usb0`) e PCI (`hostpci0`). Numa VM ligada, a ordem nova vale no próximo início, e o plano avisa. O plano avisa também quando nenhum disco está na ordem, porque a VM pode não iniciar o sistema.

#### Exemplos

```bash
{{bin}} proxmox guest boot 100   # ordem atual e dispositivos da VM
```

```bash
{{bin}} proxmox guest boot 100 --json | jq '.data.order'   # só a ordem, em JSON
```

```bash
{{bin}} proxmox guest boot 100 --order scsi0,ide2 --dry-run   # plano, com a ordem atual e a nova
```

```bash
{{bin}} proxmox guest boot 100 --order ide2,scsi0 --yes   # tenta o CD antes do disco, para instalar um sistema
```

```bash
{{bin}} proxmox guest boot 100 --order scsi0 --connection casa --yes --json   # deixa só o disco, com resposta em JSON
```

### `{{bin}} proxmox guest cloudinit`

Mostra o cloud-init de uma VM: a unidade, o usuário, as chaves públicas, os endereços, o DNS e o que ainda não está na imagem. Os subcommands `set`, `drive`, `regenerate` e `dump` mudam os campos, cuidam da unidade, refazem a imagem e mostram a configuração gerada.

#### Sintaxe

```bash
{{bin}} proxmox guest cloudinit [<subcommand>] <vmid> [--connection <name>]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `vmid` | – | inteiro | – | sim | R, O, L, S | Número da VM, de 100 para cima. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |

#### Saída

Texto com as linhas `Drive`, `User`, `Password` (`set` ou `not set`), `Nameserver`, `Domain`, `Upgrade`, `Type`, `Own file` e `Pending`, a tabela das chaves (`TYPE`, `FINGERPRINT`, `COMMENT`) e a das redes (`CARD`, `BRIDGE`, `ADDRESS`). Sem unidade, um aviso diz que a VM não recebe esses campos. `data` traz `connection`, `vmid`, `drive` (`id`, `volume` e `storage`, ou `null`), `user`, `passwordSet`, `sshKeys` (`type`, `comment`, `fingerprint` e `key`), `networks` (`net`, `bridge`, `configured`, `ip`, `gateway`, `ip6` e `gateway6`), `nameserver`, `searchdomain`, `upgrade`, `type`, `custom`, `pending` e `warning`. `Own file` aparece uma vez para cada arquivo próprio, como `user: local:snippets/base-user.yaml`, e diz quando ele não existe. `custom` vem `null` sem arquivos próprios ou traz `user`, `network`, `meta` e `vendor`, cada um com `volume` e `exists`, que é `null` quando não dá para saber. `pending` lista os campos gravados que ainda não estão na imagem, ou vem `null` quando o Proxmox não informa.

#### Efeitos persistentes

Nenhum. Sem subcommand, o comando só lê o servidor.

#### Permissões

O token precisa de `VM.Audit` na VM e `Sys.Audit` para ler. O papel `PVEAuditor` cobre tudo. Na conexão local, o `pvesh` roda como root, direto ou por uma regra de `sudo` sem senha.

#### Recusas e exit codes

Sem o número, número inválido ou um contêiner, que não tem cloud-init: `USAGE` (2). VM inexistente: `NOT_FOUND` (6). Nó offline: `NETWORK_OR_API` (5).

Nenhuma conexão cadastrada ou nome inexistente em `--connection`: `NOT_FOUND` (6). Com mais de uma conexão e sem `--connection`: `USAGE` (2), com os nomes disponíveis.

Token recusado, certificado não aceito, servidor inacessível, sem resposta em 10 segundos ou com resposta inesperada: `NETWORK_OR_API` (5). Token ou usuário sem permissão: `PERMISSION` (7). Segredo do token ausente no cofre: `CREDENTIALS` (4). Banco de estado ilegível: `CONFIG` (3).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Só VMs têm cloud-init. A senha nunca aparece, só se há uma gravada. Uma chave que o SetupVibe não reconhece vem com o tipo `unknown`, sem o conteúdo. Trocar um endereço que já existia não aparece em `pending`: só a entrada e a saída da configuração de uma placa aparecem. `type` é só de leitura. Por token, saber se um arquivo próprio existe pede `Datastore.Allocate` no armazenamento dele.

#### Exemplos

```bash
{{bin}} proxmox guest cloudinit 100   # unidade, usuário, chaves, endereços e pendências
```

```bash
{{bin}} proxmox guest cloudinit 100 --connection casa   # escolhe a conexão
```

```bash
{{bin}} proxmox guest cloudinit 100 --json   # envelope JSON
```

```bash
{{bin}} proxmox guest cloudinit 100 --json | jq '.data.pending'   # só o que ainda não está na imagem
```

```bash
{{bin}} proxmox guest cloudinit 100 --json | jq '.data.networks'   # endereço de cada placa
```

### `{{bin}} proxmox guest cloudinit set`

Muda o usuário, as chaves públicas, os endereços e o DNS que o cloud-init entrega a uma VM, e escolhe os arquivos próprios dela. O que você não cita fica como está. Depois de gravar, refaz a imagem, e o sistema da VM a lê no próximo início.

#### Sintaxe

```bash
{{bin}} proxmox guest cloudinit set <vmid> [--connection <name>] [--user <name>] [--ssh-key <key>]... [--no-ssh-keys] [--ip <card=value>]... [--ip6 <card=value>]... [--nameserver <addresses>] [--searchdomain <domain>] [--upgrade <on|off>] [--clear-password] [--custom-user <volume>] [--custom-network <volume>] [--custom-meta <volume>] [--custom-vendor <volume>] [--no-regenerate] [--yes] [--dry-run]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `vmid` | – | inteiro | – | sim | R, O, L, S | Número da VM, de 100 para cima. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--user` `<name>` | – | texto, até 32 caracteres | – | não | R, O, L, S | Usuário que recebe as chaves. Vazio (`--user=`) volta ao padrão da imagem. |
| `--ssh-key` `<key>` | – | chave pública OpenSSH, repetível | – | não | R, O, L, S | Chave que entra por SSH, o conteúdo de um arquivo `.pub`. As chaves enviadas trocam a lista inteira. |
| `--no-ssh-keys` | – | flag | `false` | não | R, O, L, S | Tira todas as chaves. Não combina com `--ssh-key`. |
| `--ip` `<card=value>` | – | `net0=dhcp` ou `net0=192.168.1.20/24,gw=192.168.1.1`, repetível | – | não | R, O, L, S | IPv4 de uma placa. `net0=` tira o endereço. |
| `--ip6` `<card=value>` | – | `net0=auto`, `net0=dhcp` ou `net0=2001:db8::5/64,gw=2001:db8::1`, repetível | – | não | R, O, L, S | IPv6 de uma placa. `net0=` tira o endereço. |
| `--nameserver` `<addresses>` | – | endereços separados por vírgula ou espaço | – | não | R, O, L, S | Servidores de nomes. Vazio (`--nameserver=`) usa os do nó. |
| `--searchdomain` `<domain>` | – | domínio | – | não | R, O, L, S | Domínio de busca. Vazio (`--searchdomain=`) usa o do nó. |
| `--upgrade` `<state>` | – | `on`, `off` | – | não | R, O, L, S | Se os pacotes são atualizados no primeiro início. |
| `--clear-password` | – | flag | `false` | não | R, O, L, S | Tira a senha gravada no Proxmox. |
| `--custom-user` `<volume>` | – | snippet, como `local:snippets/base-user.yaml` | – | não | R, O, L, S | Arquivo com a parte `user`. Troca o usuário, a senha e as chaves. Vazio (`--custom-user=`) tira. |
| `--custom-network` `<volume>` | – | snippet, como `local:snippets/base-user.yaml` | – | não | R, O, L, S | Arquivo com a parte `network`. Troca os endereços e o DNS. Vazio tira. |
| `--custom-meta` `<volume>` | – | snippet, como `local:snippets/base-user.yaml` | – | não | R, O, L, S | Arquivo com a parte `meta`, a identificação da máquina. Vazio tira. |
| `--custom-vendor` `<volume>` | – | snippet, como `local:snippets/base-user.yaml` | – | não | R, O, L, S | Arquivo com a parte `vendor`, que soma ao que os outros configuram. Vazio tira. |
| `--no-regenerate` | – | flag | `false` | não | R, O, L, S | Grava os campos sem refazer a imagem. |
| `--yes` | `-y` | flag | `false` | não | R, O, L, S | Confirma a ação sem perguntar. Obrigatória fora de um terminal interativo. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano, com nó, estado e pedido, sem enviar nada. |

#### Saída

Texto com `✓` e os campos mudados, como em `Updated the cloud-init of vm 100 (web)`, e se a imagem foi refeita. `data` traz `plan`, `changed`, `regenerated`, `cloudInit` (o cloud-init lido de novo) e `log`, além de `upid` e `exitStatus` quando houve tarefa. Se os valores já são os pedidos, `changed` vem `false` e nada é enviado. Com `--dry-run`, `data` traz `dryRun: true`, `plan` (`connection`, `vmid`, `name`, `type`, `node`, `status`, `changes`, `regenerates`, `warning`, `method`, `path` e `params`) e `steps`. Cada item de `changes` tem `field`, `from` e `to`. O plano mostra as chaves pelo fingerprint, e um arquivo próprio, como `custom:user`.

#### Efeitos persistentes

Muda os campos do cloud-init na configuração da VM, refaz a imagem da unidade e grava o registro da execução em `~/.setupvibe/logs/`. Com `--no-regenerate` ou numa VM sem unidade, a imagem não muda. Com `--dry-run`, nada é enviado nem gravado.

#### Permissões

O token precisa de `VM.Config.Cloudinit` na VM. `--nameserver` e `--searchdomain` aceitam também `VM.Config.Network`. As options `--custom-*` pedem ainda `Datastore.AllocateSpace` no armazenamento do arquivo. Para ler, usa `VM.Audit` e `Sys.Audit`. Os papéis `PVEVMUser` e `PVEAuditor` cobrem tudo. Na conexão local, o `pvesh` roda como root, direto ou por uma regra de `sudo` sem senha.

#### Recusas e exit codes

Nenhuma mudança pedida, contêiner, chave inválida ou privada, `--ssh-key` vazia, `--ssh-key` com `--no-ssh-keys`, usuário, DNS ou domínio inválido, placa repetida, endereço sem o tamanho da rede ou com rede menor que `/8` gateway junto de `dhcp` ou `auto` e volume que não é um snippet: `USAGE` (2). Sem `--yes` fora de um terminal interativo: `USAGE` (2). Pergunta respondida com não ou Ctrl+C: `INTERRUPTED` (130). VM, placa ou arquivo próprio inexistente: `NOT_FOUND` (6). Nó offline ou tarefa que termina com erro: `NETWORK_OR_API` (5).

Se os campos foram gravados e a imagem não foi refeita, a mensagem começa com `The configuration was saved, but the image was not regenerated`, com o código da causa. Corrija a causa e rode `proxmox guest cloudinit regenerate`.

Nenhuma conexão cadastrada ou nome inexistente em `--connection`: `NOT_FOUND` (6). Com mais de uma conexão e sem `--connection`: `USAGE` (2), com os nomes disponíveis.

Token recusado, certificado não aceito, servidor inacessível, sem resposta em 10 segundos ou com resposta inesperada: `NETWORK_OR_API` (5). Token ou usuário sem permissão: `PERMISSION` (7). Segredo do token ausente no cofre: `CREDENTIALS` (4). Banco de estado ilegível: `CONFIG` (3).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Nenhuma option recebe senha: ela ficaria no histórico do shell e nos registros. O acesso é por chave pública, e uma senha que já existe só pode ser tirada. Nunca passe a chave privada. Um arquivo próprio na parte `user` troca o usuário, a senha e as chaves que o Proxmox gera, então as options `--user` e `--ssh-key` deixam de valer. Grave o arquivo antes, com `proxmox snippet write`. Numa VM ligada, a mudança vale no próximo início. Sem unidade de cloud-init, os campos ficam gravados, mas a VM não os recebe: crie uma com `proxmox guest cloudinit drive`. O sistema da VM precisa ter o cloud-init instalado, como nas imagens de nuvem.

#### Exemplos

```bash
{{bin}} proxmox guest cloudinit set 100 --user deploy --ssh-key "$(cat ~/.ssh/id_ed25519.pub)" --ip net0=dhcp --dry-run   # plano, com cada campo antes e depois
```

```bash
{{bin}} proxmox guest cloudinit set 100 --user deploy --ssh-key "$(cat ~/.ssh/id_ed25519.pub)" --yes   # troca o usuário e a lista de chaves
```

```bash
{{bin}} proxmox guest cloudinit set 100 --ip net0=192.168.1.20/24,gw=192.168.1.1 --ip6 net0=auto --nameserver 1.1.1.1 --searchdomain example.com --yes   # endereço fixo e DNS
```

```bash
{{bin}} proxmox guest cloudinit set 100 --ip net1= --nameserver= --yes   # tira o endereço da `net1` e volta ao DNS do nó
```

```bash
{{bin}} proxmox guest cloudinit set 100 --no-ssh-keys --clear-password --yes   # tira as chaves e a senha gravada
```

```bash
{{bin}} proxmox guest cloudinit set 100 --custom-user local:snippets/base-user.yaml --custom-vendor local:snippets/base-vendor.yaml --yes   # usa arquivos próprios
```

```bash
{{bin}} proxmox guest cloudinit set 100 --custom-user= --yes   # volta ao usuário gerado pelo Proxmox
```

```bash
{{bin}} proxmox guest cloudinit set 100 --upgrade off --no-regenerate --yes --json   # grava sem refazer a imagem, com resposta em JSON
```

### `{{bin}} proxmox guest cloudinit drive`

Adiciona a uma VM a unidade de cloud-init, que leva os campos ao sistema dela, ou tira a unidade e apaga o volume.

#### Sintaxe

```bash
{{bin}} proxmox guest cloudinit drive <vmid> [--connection <name>] [--storage <storage>] [--drive <position>] [--remove] [--yes] [--dry-run]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `vmid` | – | inteiro | – | sim | R, O, L, S | Número da VM, de 100 para cima. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--storage` `<storage>` | – | texto | – | não | R, O, L, S | Armazenamento da unidade nova, que precisa aceitar discos de VM (`images`). Use esta ou `--remove`. |
| `--drive` `<position>` | – | `ide0` a `ide3`, `sata0` a `sata5` ou `scsi0` a `scsi30` | – | não | R, O, L, S | Posição livre da unidade nova. Sem ela, vale `ide2` ou a próxima livre. |
| `--remove` | – | flag | `false` | não | R, O, L, S | Tira a unidade e apaga o volume dela. Use esta ou `--storage`. |
| `--yes` | `-y` | flag | `false` | não | R, O, L, S | Confirma a ação sem perguntar. Obrigatória fora de um terminal interativo. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano, com nó, estado e pedido, sem enviar nada. |

#### Saída

Texto com `✓`, a posição e o volume. `data` traz `plan`, `changed`, `drive` (`id`, `volume` e `storage`, ou `null` depois da remoção), `destroyed`, `tasks` e `log`, além de `upid` e `exitStatus` quando houve tarefa. Com `--dry-run`, `data` traz `dryRun: true`, `plan` (`connection`, `vmid`, `name`, `type`, `node`, `status`, `action`, `drive`, `storage`, `volume`, `warning`, `method`, `path` e `params`) e `steps`. `action` é `create` ou `remove`.

#### Efeitos persistentes

Cria um volume pequeno no armazenamento e o liga à VM, ou tira a unidade e apaga o volume. Os campos do cloud-init ficam na configuração da VM nos dois casos. Grava o registro da execução em `~/.setupvibe/logs/`. Com `--dry-run`, nada é enviado nem gravado.

#### Permissões

O token precisa de `VM.Config.Cloudinit` e `VM.Config.CDROM` na VM. Para ler, usa `VM.Audit`, `Datastore.Audit` e `Sys.Audit`. Os papéis `PVEVMUser` e `PVEAuditor` cobrem tudo. Se a remoção deixar o volume como disco sem uso, apagá-lo pede também `VM.Config.Disk` e `Datastore.AllocateSpace`. Na conexão local, o `pvesh` roda como root, direto ou por uma regra de `sudo` sem senha.

#### Recusas e exit codes

Sem `--storage` e sem `--remove`, ou com os dois, `--drive` com `--remove`, posição inválida ou ocupada, contêiner, armazenamento que não aceita discos de VM, VM que já tem a unidade ou `--remove` numa VM sem ela: `USAGE` (2). Sem `--yes` fora de um terminal interativo: `USAGE` (2). Pergunta respondida com não ou Ctrl+C: `INTERRUPTED` (130). VM ou armazenamento inexistente no nó: `NOT_FOUND` (6). Nó offline ou tarefa que termina com erro: `NETWORK_OR_API` (5).

Nenhuma conexão cadastrada ou nome inexistente em `--connection`: `NOT_FOUND` (6). Com mais de uma conexão e sem `--connection`: `USAGE` (2), com os nomes disponíveis.

Token recusado, certificado não aceito, servidor inacessível, sem resposta em 10 segundos ou com resposta inesperada: `NETWORK_OR_API` (5). Token ou usuário sem permissão: `PERMISSION` (7). Segredo do token ausente no cofre: `CREDENTIALS` (4). Banco de estado ilegível: `CONFIG` (3).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Cada VM tem uma unidade só. Numa VM ligada, a mudança pode ficar pendente até ela parar, e `destroyed` vem `false`. Um `reboot` de dentro do sistema não aplica a mudança: use `proxmox guest reboot`, ou desligue e ligue. Para trocar o armazenamento, tire a unidade e crie outra. O sistema da VM só lê a unidade se tiver o cloud-init instalado.

#### Exemplos

```bash
{{bin}} proxmox guest cloudinit drive 100 --storage local-lvm --dry-run   # plano, com a posição da unidade nova
```

```bash
{{bin}} proxmox guest cloudinit drive 100 --storage local-lvm --yes   # cria em `ide2` ou na próxima livre
```

```bash
{{bin}} proxmox guest cloudinit drive 100 --storage local-lvm --drive scsi1 --yes   # escolhe a posição
```

```bash
{{bin}} proxmox guest cloudinit drive 100 --remove --dry-run   # plano, com o volume que será apagado
```

```bash
{{bin}} proxmox guest cloudinit drive 100 --remove --connection casa --yes --json   # tira a unidade, com resposta em JSON
```

### `{{bin}} proxmox guest cloudinit regenerate`

Refaz a imagem de cloud-init de uma VM com os campos gravados. Use depois de `set --no-regenerate` ou de mudar os campos na interface do Proxmox.

#### Sintaxe

```bash
{{bin}} proxmox guest cloudinit regenerate <vmid> [--connection <name>] [--yes] [--dry-run]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `vmid` | – | inteiro | – | sim | R, O, L, S | Número da VM, de 100 para cima. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--yes` | `-y` | flag | `false` | não | R, O, L, S | Confirma a ação sem perguntar. Obrigatória fora de um terminal interativo. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano, com nó, estado e pedido, sem enviar nada. |

#### Saída

Texto com `✓` e os campos que faltavam na imagem, ou o aviso de que não havia nenhum. `data` traz `plan`, `changed`, `hadPending` (se havia mudança pendente) e `log`. Com `--dry-run`, `data` traz `dryRun: true`, `plan` (`connection`, `vmid`, `name`, `type`, `node`, `status`, `drive`, `pending`, `warning`, `method`, `path` e `params`) e `steps`.

#### Efeitos persistentes

Reescreve a imagem da unidade de cloud-init e grava o registro da execução em `~/.setupvibe/logs/`. Os campos não mudam. Com `--dry-run`, nada é enviado nem gravado.

#### Permissões

O token precisa de `VM.Config.Cloudinit` na VM. Para ler, usa `VM.Audit` e `Sys.Audit`. Os papéis `PVEVMUser` e `PVEAuditor` cobrem tudo. Na conexão local, o `pvesh` roda como root, direto ou por uma regra de `sudo` sem senha.

#### Recusas e exit codes

VM sem unidade de cloud-init, com a indicação de `proxmox guest cloudinit drive`, ou contêiner: `USAGE` (2). Sem `--yes` fora de um terminal interativo: `USAGE` (2). Pergunta respondida com não ou Ctrl+C: `INTERRUPTED` (130). VM inexistente: `NOT_FOUND` (6). Nó offline ou pedido recusado pelo Proxmox: `NETWORK_OR_API` (5).

Nenhuma conexão cadastrada ou nome inexistente em `--connection`: `NOT_FOUND` (6). Com mais de uma conexão e sem `--connection`: `USAGE` (2), com os nomes disponíveis.

Token recusado, certificado não aceito, servidor inacessível, sem resposta em 10 segundos ou com resposta inesperada: `NETWORK_OR_API` (5). Token ou usuário sem permissão: `PERMISSION` (7). Segredo do token ausente no cofre: `CREDENTIALS` (4). Banco de estado ilegível: `CONFIG` (3).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

O sistema de uma VM ligada só lê a imagem nova no próximo início. O comando roda mesmo sem pendência, porque a troca de um endereço que já existia não aparece nela.

#### Exemplos

```bash
{{bin}} proxmox guest cloudinit regenerate 100 --dry-run   # plano, com os campos que faltam na imagem
```

```bash
{{bin}} proxmox guest cloudinit regenerate 100   # pergunta antes de refazer
```

```bash
{{bin}} proxmox guest cloudinit regenerate 100 --yes   # refaz sem perguntar
```

```bash
{{bin}} proxmox guest cloudinit regenerate 100 --connection casa --yes   # escolhe a conexão
```

```bash
{{bin}} proxmox guest cloudinit regenerate 100 --yes --json | jq '.data.hadPending'   # diz se havia mudança pendente
```

### `{{bin}} proxmox guest cloudinit dump`

Mostra a configuração que o Proxmox gera com os campos do cloud-init de uma VM. Use para conferir antes de ligar.

#### Sintaxe

```bash
{{bin}} proxmox guest cloudinit dump <vmid> [--connection <name>] [--type <user|network|meta>]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `vmid` | – | inteiro | – | sim | R, O, L, S | Número da VM, de 100 para cima. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--type` `<type>` | – | `user`, `network`, `meta` | `user` | não | R, O, L, S | Parte mostrada: usuário e chaves, rede ou metadados. |

#### Saída

O texto da parte pedida, em geral em YAML. Uma senha gravada sai como `password: (oculta)`. `data` traz `connection`, `vmid`, `type` e `text`.

#### Efeitos persistentes

Nenhum. O comando só lê o servidor.

#### Permissões

O token precisa de `VM.Audit` na VM e `Sys.Audit`. Com `--type meta` numa VM que tem senha gravada, o Proxmox pede também `VM.Config.Cloudinit`. Os papéis `PVEAuditor` e `PVEVMUser` cobrem tudo. Na conexão local, o `pvesh` roda como root, direto ou por uma regra de `sudo` sem senha.

#### Recusas e exit codes

Contêiner ou `--type` desconhecido: `USAGE` (2). VM inexistente: `NOT_FOUND` (6). Nó offline: `NETWORK_OR_API` (5).

Nenhuma conexão cadastrada ou nome inexistente em `--connection`: `NOT_FOUND` (6). Com mais de uma conexão e sem `--connection`: `USAGE` (2), com os nomes disponíveis.

Token recusado, certificado não aceito, servidor inacessível, sem resposta em 10 segundos ou com resposta inesperada: `NETWORK_OR_API` (5). Token ou usuário sem permissão: `PERMISSION` (7). Segredo do token ausente no cofre: `CREDENTIALS` (4). Banco de estado ilegível: `CONFIG` (3).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

O texto vem dos campos gravados, mesmo que a imagem ainda não tenha sido refeita: veja `Pending` em `proxmox guest cloudinit`. Arquivos próprios de `cicustom` não entram nele, então uma VM que os usa recebe outra configuração.

#### Exemplos

```bash
{{bin}} proxmox guest cloudinit dump 100   # usuário, chaves e pacotes
```

```bash
{{bin}} proxmox guest cloudinit dump 100 --type network   # endereços e DNS
```

```bash
{{bin}} proxmox guest cloudinit dump 100 --type meta   # metadados, com o identificador da instância
```

```bash
{{bin}} proxmox guest cloudinit dump 100 --type network --connection casa   # escolhe a conexão
```

```bash
{{bin}} proxmox guest cloudinit dump 100 --json | jq -r '.data.text'   # só o texto, tirado do JSON
```

### `{{bin}} proxmox guest nic`

Reúne as placas de rede de uma VM ou de um contêiner. Tem três subcommands: `add`, `set` e `remove`.

#### Sintaxe

```bash
{{bin}} proxmox guest nic <subcommand> [options]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

Nenhuma.

#### Saída

Sem subcommand, a ajuda do grupo com a lista de subcommands.

#### Efeitos persistentes

Nenhum. Cada subcommand descreve o que grava.

#### Permissões

Nenhuma para ver a ajuda. As permissões do token e do `pvesh` estão em cada subcommand.

#### Recusas e exit codes

Sem subcommand, imprime a ajuda do grupo e sai com `USAGE` (2).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Não cria nem altera bridges: isso é feito com `proxmox network`. Veja as que existem com `proxmox bridges`.

#### Exemplos

```bash
{{bin}} proxmox guest nic --help   # ajuda do grupo
```

```bash
{{bin}} proxmox bridges --node pve1   # bridges que a placa pode usar
```

```bash
{{bin}} proxmox guest nic add 100 --bridge vmbr1 --dry-run   # plano de uma placa nova
```

```bash
{{bin}} proxmox guest nic set 100 --nic net0 --vlan 20 --dry-run   # plano de uma mudança
```

```bash
{{bin}} proxmox guest nic remove 100 --nic net1 --dry-run   # plano para tirar uma placa
```

### `{{bin}} proxmox guest nic add`

Adiciona uma placa de rede a uma VM ou a um contêiner, na primeira posição livre de `net0` a `net31`. O Proxmox gera o endereço MAC.

#### Sintaxe

```bash
{{bin}} proxmox guest nic add <vmid> --bridge <bridge> [--connection <name>] [--vlan <tag>] [--firewall [state]] [--model <model>] [--ip <address>] [--gateway <address>] [--yes] [--dry-run]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `vmid` | – | inteiro | – | sim | R, O, L, S | Número da máquina, de 100 para cima. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--bridge` `<bridge>` | – | texto | – | sim | R, O, L, S | Bridge do nó em que a placa entra. Veja as que existem com `proxmox bridges`. |
| `--vlan` `<tag>` | – | inteiro de 1 a 4094 | – | não | R, O, L, S | Número da VLAN. |
| `--firewall` `[state]` | – | `true`, `false` | `false` | não | R, O, L, S | Usa o firewall do Proxmox na placa. Sem valor, vale `true`. |
| `--model` `<model>` | – | `virtio`, `e1000`, `rtl8139`, `vmxnet3` | `virtio` | não | R, O, L, S | Modelo da placa. Só para VMs. |
| `--ip` `<address>` | – | `dhcp` ou IPv4 com máscara | `dhcp` | não | R, O, L, S | Endereço da placa, como `10.0.0.5/24`. Só para contêineres. |
| `--gateway` `<address>` | – | IPv4 | – | não | R, O, L, S | Roteador da rede. Só para contêineres, com um endereço fixo em `--ip`. |
| `--yes` | `-y` | flag | `false` | não | R, O, L, S | Confirma a ação sem perguntar. Obrigatória fora de um terminal interativo. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano, com nó, estado e pedido, sem enviar nada. |

#### Saída

Texto com `✓`, a placa, a máquina, a bridge e o MAC. `data` traz `plan`, `changed`, `nic` (a placa relida, ou `null` se a releitura falhar) e `log`. Com `--dry-run`, `data` traz `dryRun: true`, `plan` (`connection`, `vmid`, `name`, `type`, `node`, `status`, `nic`, `bridge`, `vlan`, `firewall`, `model`, `ip`, `gateway`, `warning`, `method`, `path` e `params`) e `steps`.

#### Efeitos persistentes

Muda a configuração da máquina no Proxmox, sem criar tarefa, e grava o registro da execução em `~/.setupvibe/logs/`. Com `--dry-run`, nada é enviado nem gravado.

#### Permissões

O token precisa de `VM.Config.Network` na máquina, além de `VM.Audit` e `Sys.Audit` para ler o estado. A partir do Proxmox VE 8, precisa também de `SDN.Use` na bridge. Os papéis `PVEVMAdmin`, `PVESDNUser` e `PVEAuditor` cobrem tudo. Na conexão local, o `pvesh` roda como root, direto ou por uma regra de `sudo` sem senha.

#### Recusas e exit codes

Sem `--bridge`, VLAN fora da faixa, `--model` num contêiner, `--ip` ou `--gateway` numa VM, endereço inválido, `--gateway` sem endereço fixo ou nenhuma posição livre: `USAGE` (2). Sem `--yes` fora de um terminal interativo: `USAGE` (2). Pergunta respondida com não ou Ctrl+C: `INTERRUPTED` (130). Máquina ou bridge inexistente: `NOT_FOUND` (6). Nó offline: `NETWORK_OR_API` (5).

Resposta que passa de 10 segundos: `NETWORK_OR_API` (5). A mudança pode ter sido feita; confira com `proxmox guest show` antes de repetir.

Nenhuma conexão cadastrada ou nome inexistente em `--connection`: `NOT_FOUND` (6). Com mais de uma conexão e sem `--connection`: `USAGE` (2), com os nomes disponíveis.

Token recusado, certificado não aceito, servidor inacessível, sem resposta em 10 segundos ou com resposta inesperada: `NETWORK_OR_API` (5). Token ou usuário sem permissão: `PERMISSION` (7). Segredo do token ausente no cofre: `CREDENTIALS` (4). Banco de estado ilegível: `CONFIG` (3).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Numa máquina ligada, a mudança pode derrubar a rede dela, e o plano avisa. Numa VM, o endereço IP é configurado dentro do sistema dela. A VLAN só funciona numa bridge preparada para isso no Proxmox. O comando não configura IPv6.

#### Exemplos

```bash
{{bin}} proxmox guest nic add 100 --bridge vmbr1 --dry-run   # plano, com a posição da placa
```

```bash
{{bin}} proxmox guest nic add 100 --bridge vmbr1 --yes   # segunda rede da VM
```

```bash
{{bin}} proxmox guest nic add 100 --bridge vmbr1 --vlan 20 --firewall true --model e1000 --yes   # VLAN, firewall e outro modelo
```

```bash
{{bin}} proxmox guest nic add 200 --bridge vmbr1 --yes   # contêiner com endereço por DHCP
```

```bash
{{bin}} proxmox guest nic add 200 --bridge vmbr1 --ip 10.0.0.5/24 --gateway 10.0.0.1 --yes --json   # contêiner com endereço fixo, em JSON
```

### `{{bin}} proxmox guest nic set`

Altera uma placa de rede de uma VM ou de um contêiner. O MAC e o que você não citar ficam como estão.

#### Sintaxe

```bash
{{bin}} proxmox guest nic set <vmid> [--connection <name>] [--nic <nic>] [--bridge <bridge>] [--vlan <tag|none>] [--firewall <true|false>] [--model <model>] [--ip <address>] [--gateway <address>] [--yes] [--dry-run]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `vmid` | – | inteiro | – | sim | R, O, L, S | Número da máquina, de 100 para cima. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--nic` `<nic>` | – | texto | – | não | R, O, L, S | Placa a alterar, como `net0`. Sem ela, o comando recusa e lista as placas. |
| `--bridge` `<bridge>` | – | texto | – | não | R, O, L, S | Bridge nova. Veja as que existem com `proxmox bridges`. |
| `--vlan` `<tag\|none>` | – | inteiro de 1 a 4094 ou `none` | – | não | R, O, L, S | VLAN nova. `none` tira a atual. |
| `--firewall` `<true\|false>` | – | `true`, `false` | – | não | R, O, L, S | Diz se a placa usa o firewall do Proxmox. |
| `--model` `<model>` | – | `virtio`, `e1000`, `rtl8139`, `vmxnet3` | – | não | R, O, L, S | Modelo novo. Só para VMs. |
| `--ip` `<address>` | – | `dhcp` ou IPv4 com máscara | – | não | R, O, L, S | Endereço novo. `dhcp` tira também o gateway. Só para contêineres. |
| `--gateway` `<address>` | – | IPv4 | – | não | R, O, L, S | Roteador novo. Só para contêineres com endereço fixo. |
| `--yes` | `-y` | flag | `false` | não | R, O, L, S | Confirma a ação sem perguntar. Obrigatória fora de um terminal interativo. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano, com nó, estado e pedido, sem enviar nada. |

#### Saída

Texto com `✓`, a placa, a máquina e cada campo com o valor atual e o novo. `data` traz `plan`, `changed`, `nic` (a placa relida, ou `null` se a releitura falhar) e `log`. Com `--dry-run`, `data` traz `dryRun: true`, `plan` (`connection`, `vmid`, `name`, `type`, `node`, `status`, `nic`, `changes`, `warning`, `method`, `path` e `params`) e `steps`. Cada item de `changes` tem `field`, `current` e `next`. Quando nada muda, `changed` é `false` e nenhum pedido sai.

#### Efeitos persistentes

Muda a configuração da máquina no Proxmox, sem criar tarefa, e grava o registro da execução em `~/.setupvibe/logs/`. Com `--dry-run`, nada é enviado nem gravado.

#### Permissões

O token precisa de `VM.Config.Network` na máquina, além de `VM.Audit` e `Sys.Audit` para ler o estado. A partir do Proxmox VE 8, precisa também de `SDN.Use` na bridge atual e na nova. Os papéis `PVEVMAdmin`, `PVESDNUser` e `PVEAuditor` cobrem tudo. Na conexão local, o `pvesh` roda como root, direto ou por uma regra de `sudo` sem senha.

#### Recusas e exit codes

Sem `--nic`, sem nenhum campo para mudar, VLAN fora da faixa, `--model` num contêiner, `--ip` ou `--gateway` numa VM, endereço inválido ou `--gateway` numa placa sem endereço fixo: `USAGE` (2). Sem `--yes` fora de um terminal interativo: `USAGE` (2). Pergunta respondida com não ou Ctrl+C: `INTERRUPTED` (130). Máquina, placa ou bridge inexistente: `NOT_FOUND` (6). Nó offline: `NETWORK_OR_API` (5).

Resposta que passa de 10 segundos: `NETWORK_OR_API` (5). A mudança pode ter sido feita; confira com `proxmox guest show` antes de repetir.

Nenhuma conexão cadastrada ou nome inexistente em `--connection`: `NOT_FOUND` (6). Com mais de uma conexão e sem `--connection`: `USAGE` (2), com os nomes disponíveis.

Token recusado, certificado não aceito, servidor inacessível, sem resposta em 10 segundos ou com resposta inesperada: `NETWORK_OR_API` (5). Token ou usuário sem permissão: `PERMISSION` (7). Segredo do token ausente no cofre: `CREDENTIALS` (4). Banco de estado ilegível: `CONFIG` (3).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Numa máquina ligada, a mudança pode derrubar a rede dela, e o plano avisa. Se você acessa a máquina por essa placa, tenha o console do Proxmox à mão. Não dá para tirar só o gateway: ele sai com `--ip dhcp`.

#### Exemplos

```bash
{{bin}} proxmox guest nic set 100 --nic net0 --bridge vmbr1 --vlan 30 --dry-run   # plano com os valores atuais e os novos
```

```bash
{{bin}} proxmox guest nic set 100 --nic net0 --bridge vmbr1 --yes   # muda a bridge e mantém o MAC
```

```bash
{{bin}} proxmox guest nic set 100 --nic net0 --vlan none --firewall false --yes   # tira a VLAN e o firewall
```

```bash
{{bin}} proxmox guest nic set 200 --nic net0 --ip 192.168.1.50/24 --gateway 192.168.1.1 --yes   # endereço fixo num contêiner
```

```bash
{{bin}} proxmox guest nic set 200 --nic net0 --ip dhcp --yes --json   # volta para o DHCP e tira o gateway
```

### `{{bin}} proxmox guest nic remove`

Tira uma placa de rede de uma VM ou de um contêiner. O plano avisa quando ela é a única.

#### Sintaxe

```bash
{{bin}} proxmox guest nic remove <vmid> [--connection <name>] [--nic <nic>] [--yes] [--dry-run]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `vmid` | – | inteiro | – | sim | R, O, L, S | Número da máquina, de 100 para cima. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--nic` `<nic>` | – | texto | – | não | R, O, L, S | Placa a tirar, como `net1`. Sem ela, o comando recusa e lista as placas. |
| `--yes` | `-y` | flag | `false` | não | R, O, L, S | Confirma a ação sem perguntar. Obrigatória fora de um terminal interativo. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano, com nó, estado e pedido, sem enviar nada. |

#### Saída

Texto com `✓`, a placa e a máquina. `data` traz `plan`, `changed`, `removed` e `log`. Com `--dry-run`, `data` traz `dryRun: true`, `plan` (`connection`, `vmid`, `name`, `type`, `node`, `status`, `nic`, `card`, `warning`, `method`, `path` e `params`) e `steps`. `card` guarda os dados da placa, com o MAC.

#### Efeitos persistentes

Tira a placa da configuração da máquina no Proxmox, sem criar tarefa, e grava o registro da execução em `~/.setupvibe/logs/`. Com `--dry-run`, nada é enviado nem gravado.

#### Permissões

O token precisa de `VM.Config.Network` na máquina, além de `VM.Audit` e `Sys.Audit` para ler o estado. A partir do Proxmox VE 8, precisa também de `SDN.Use` na bridge da placa. Na conexão local, o `pvesh` roda como root, direto ou por uma regra de `sudo` sem senha.

#### Recusas e exit codes

Sem `--nic`: `USAGE` (2), com as placas que existem. Sem `--yes` fora de um terminal interativo: `USAGE` (2). Pergunta respondida com não ou Ctrl+C: `INTERRUPTED` (130). Máquina ou placa inexistente: `NOT_FOUND` (6). Nó offline: `NETWORK_OR_API` (5).

Resposta que passa de 10 segundos: `NETWORK_OR_API` (5). A mudança pode ter sido feita; confira com `proxmox guest show` antes de repetir.

Nenhuma conexão cadastrada ou nome inexistente em `--connection`: `NOT_FOUND` (6). Com mais de uma conexão e sem `--connection`: `USAGE` (2), com os nomes disponíveis.

Token recusado, certificado não aceito, servidor inacessível, sem resposta em 10 segundos ou com resposta inesperada: `NETWORK_OR_API` (5). Token ou usuário sem permissão: `PERMISSION` (7). Segredo do token ausente no cofre: `CREDENTIALS` (4). Banco de estado ilegível: `CONFIG` (3).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Numa máquina ligada, a mudança pode derrubar a rede dela, e o plano avisa. Uma placa nova criada depois recebe outro MAC. Se o seu roteador reserva o endereço pelo MAC, anote o do plano.

#### Exemplos

```bash
{{bin}} proxmox guest nic remove 100 --nic net1 --dry-run   # plano, com os dados da placa
```

```bash
{{bin}} proxmox guest nic remove 100 --nic net1 --yes   # tira a placa
```

```bash
{{bin}} proxmox guest nic remove 200 --nic net1 --yes   # o mesmo num contêiner
```

```bash
{{bin}} proxmox guest nic remove 100 --nic net1 --connection casa --yes   # escolhe a conexão
```

```bash
{{bin}} proxmox guest nic remove 100 --nic net1 --yes --json   # devolve JSON
```

### `{{bin}} proxmox guest clone`

Copia uma VM, um contêiner ou um modelo para uma máquina nova. O clone completo copia os discos inteiros e não depende do original. O clone ligado usa os discos do modelo, fica pronto logo e depende dele.

#### Sintaxe

```bash
{{bin}} proxmox guest clone <vmid> --name <name> [--connection <name>] [--newid <vmid>] [--full | --linked] [--target <node>] [--storage <storage>] [--timeout <seconds>] [--yes] [--dry-run]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `vmid` | – | inteiro | – | sim | R, O, L, S | Número da máquina de origem, de 100 para cima. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--name` `<name>` | – | texto | – | sim | R, O, L, S | Nome da máquina nova: letras, números, hífens e pontos, começando e terminando por letra ou número. |
| `--newid` `<vmid>` | – | inteiro de 100 a 999999999 | próximo ID livre | não | R, O, L, S | Número da máquina nova. Um ID em uso é recusado. |
| `--full` | – | flag | ligada fora de um modelo | não | R, O, L, S | Copia os discos inteiros. Não combina com `--linked`. |
| `--linked` | – | flag | ligada num modelo | não | R, O, L, S | Usa os discos do modelo. Só vale quando a origem é um modelo e não combina com `--storage`. |
| `--target` `<node>` | – | texto | nó da origem | não | R, O, L, S | Nó da máquina nova. Precisa existir e não estar offline. |
| `--storage` `<storage>` | – | texto | o mesmo da origem | não | R, O, L, S | Armazenamento dos discos copiados. Só no clone completo. |
| `--timeout` `<seconds>` | – | inteiro de 1 a 99999 | `600` | não | R, O, L, S | Segundos de espera pela tarefa do Proxmox. |
| `--yes` | `-y` | flag | `false` | não | R, O, L, S | Confirma a ação sem perguntar. Obrigatória fora de um terminal interativo. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano, com nó, estado e pedido, sem enviar nada. |

#### Saída

Texto com `✓`, a origem, a máquina nova com o nó e o estado, o UPID e o fim da tarefa. `data` traz `plan`, `changed`, `upid`, `exitStatus`, `guest` (`vmid`, `name`, `type`, `node` e `status` da máquina nova) e `log`. Com `--dry-run`, `data` traz `dryRun: true`, `plan` (`connection`, `vmid`, `name`, `type`, `template`, `status`, `node`, `newid`, `newName`, `mode`, `target`, `storage`, `method`, `path` e `params`) e `steps`.

#### Efeitos persistentes

Cria uma máquina no Proxmox e grava o registro da execução em `~/.setupvibe/logs/`. A origem não muda. Com `--dry-run`, nada é enviado nem gravado, e o ID do plano não fica reservado.

#### Permissões

O token precisa de `VM.Clone` na origem, `VM.Allocate` no ID novo e `Datastore.AllocateSpace` no armazenamento, além de `VM.Audit` e `Sys.Audit` para ler o estado e acompanhar a tarefa. A partir do Proxmox VE 8, precisa também de `SDN.Use` na rede da máquina. Na conexão local, o `pvesh` roda como root, direto ou por uma regra de `sudo` sem senha.

#### Recusas e exit codes

Sem `--name`, nome ou `--newid` inválido, ID em uso, `--full` com `--linked`, `--linked` numa origem que não é modelo ou `--linked` com `--storage`: `USAGE` (2). Sem `--yes` fora de um terminal interativo: `USAGE` (2). Pergunta respondida com não ou Ctrl+C: `INTERRUPTED` (130). Máquina de origem ou nó de `--target` inexistente: `NOT_FOUND` (6). Nó offline: `NETWORK_OR_API` (5).

Tarefa que termina com erro no Proxmox: `NETWORK_OR_API` (5), com a mensagem e o UPID. Tempo de `--timeout` esgotado: `NETWORK_OR_API` (5), com o UPID, e o clone continua no Proxmox. Acompanhe a tarefa lá antes de repetir, para não criar duas cópias.

Nenhuma conexão cadastrada ou nome inexistente em `--connection`: `NOT_FOUND` (6). Com mais de uma conexão e sem `--connection`: `USAGE` (2), com os nomes disponíveis.

Token recusado, certificado não aceito, servidor inacessível, sem resposta em 10 segundos ou com resposta inesperada: `NETWORK_OR_API` (5). Token ou usuário sem permissão: `PERMISSION` (7). Segredo do token ausente no cofre: `CREDENTIALS` (4). Banco de estado ilegível: `CONFIG` (3).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

O comando não muda CPU, memória, rede nem endereço IP. Antes de ligar as duas máquinas, mude núcleos e memória da cópia com `proxmox guest set` e a placa de rede com `proxmox guest nic set`. Quem confirma no terminal recebe o ID mostrado no plano. Com `--yes`, o próximo ID livre é lido de novo na hora do pedido.

#### Exemplos

```bash
{{bin}} proxmox guest clone 100 --name web-02 --dry-run   # plano com o próximo ID livre
```

```bash
{{bin}} proxmox guest clone 100 --name web-02 --yes   # cópia completa no mesmo nó
```

```bash
{{bin}} proxmox guest clone 100 --name web-02 --newid 120 --full --target pve2 --storage local-lvm --yes   # ID, nó e armazenamento escolhidos
```

```bash
{{bin}} proxmox guest clone 9000 --name web-03 --linked --yes   # clone ligado de um modelo
```

```bash
{{bin}} proxmox guest clone 200 --name db-02 --timeout 3600 --yes --json   # espera até uma hora e devolve JSON
```

### `{{bin}} proxmox guest migrate`

Leva uma VM ou um contêiner para outro nó do mesmo cluster. Uma VM ligada muda sem desligar. Um contêiner ligado é desligado, movido e ligado de novo. Uma máquina desligada muda desligada.

#### Sintaxe

```bash
{{bin}} proxmox guest migrate <vmid> --target <node> [--connection <name>] [--with-local-disks] [--target-storage <storage>] [--timeout <seconds>] [--yes] [--dry-run]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `vmid` | – | inteiro | – | sim | R, O, L, S | Número da VM ou do contêiner, de 100 para cima. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--target` `<node>` | – | texto | – | sim | R, O, L, S | Nó que recebe a máquina. Precisa existir, estar online e ser diferente do nó atual. |
| `--with-local-disks` | – | flag | `false` | não | R, O, L, S | Copia os discos que só existem no nó atual. Só para VMs. |
| `--target-storage` `<storage>` | – | texto | o de mesmo nome | não | R, O, L, S | Armazenamento dos discos no nó novo. |
| `--timeout` `<seconds>` | – | inteiro de 1 a 99999 | `1800` | não | R, O, L, S | Segundos de espera pela tarefa do Proxmox. |
| `--yes` | `-y` | flag | `false` | não | R, O, L, S | Confirma a ação sem perguntar. Obrigatória fora de um terminal interativo. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano, com nó, estado e pedido, sem enviar nada. |

#### Saída

Texto com `✓`, a máquina, o nó de origem, o nó novo, o UPID e o fim da tarefa. `data` traz `plan`, `changed`, `upid`, `exitStatus`, `node` (o nó lido depois da tarefa) e `log`. Com `--dry-run`, `data` traz `dryRun: true`, `plan` (`connection`, `vmid`, `name`, `type`, `status`, `node`, `target`, `targetStorage`, `mode`, `localDisks`, `needsLocalDisks`, `warning`, `method`, `path` e `params`) e `steps`. `mode` é `online` para VM ligada, `restart` para contêiner ligado e `offline` para máquina desligada.

#### Efeitos persistentes

Muda a máquina de nó no Proxmox e grava o registro da execução em `~/.setupvibe/logs/`. Um contêiner ligado fica fora do ar durante a mudança. Com `--dry-run`, nada é enviado nem gravado.

#### Permissões

O token precisa de `VM.Migrate` na máquina, além de `VM.Audit`, `Datastore.Audit` e `Sys.Audit` para ler o estado e acompanhar a tarefa. Com `--target-storage`, precisa também de `Datastore.AllocateSpace` no armazenamento de destino e, numa VM, de `VM.Config.Disk`. Na conexão local, o `pvesh` roda como root, direto ou por uma regra de `sudo` sem senha.

#### Recusas e exit codes

Sem `--target`, destino igual ao nó atual, servidor com um nó só ou `--with-local-disks` num contêiner: `USAGE` (2). VM com disco local e sem `--with-local-disks`: `USAGE` (2), com a lista de discos; com `--dry-run`, o plano aparece com o aviso. VM com um CD local ou nó que o Proxmox não aceita para ela: `USAGE` (2), com o motivo; tire o CD com `proxmox guest media --eject`. Sem `--yes` fora de um terminal interativo: `USAGE` (2). Pergunta respondida com não ou Ctrl+C: `INTERRUPTED` (130). Máquina, nó ou armazenamento inexistente: `NOT_FOUND` (6). Nó offline ou armazenamento inativo: `NETWORK_OR_API` (5).

Tarefa que termina com erro no Proxmox: `NETWORK_OR_API` (5), com a mensagem e o UPID. Tempo de `--timeout` esgotado: `NETWORK_OR_API` (5), com o UPID, e a migração continua no Proxmox.

Nenhuma conexão cadastrada ou nome inexistente em `--connection`: `NOT_FOUND` (6). Com mais de uma conexão e sem `--connection`: `USAGE` (2), com os nomes disponíveis.

Token recusado, certificado não aceito, servidor inacessível, sem resposta em 10 segundos ou com resposta inesperada: `NETWORK_OR_API` (5). Token ou usuário sem permissão: `PERMISSION` (7). Segredo do token ausente no cofre: `CREDENTIALS` (4). Banco de estado ilegível: `CONFIG` (3).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Só entre nós do mesmo cluster. Para um contêiner, o Proxmox não informa os discos locais antes, e uma recusa aparece na tarefa. Com alta disponibilidade, a tarefa só pede a mudança: o resultado avisa quando a máquina ainda está no nó de origem.

#### Exemplos

```bash
{{bin}} proxmox guest migrate 100 --target pve2 --dry-run   # plano com o modo e os discos locais
```

```bash
{{bin}} proxmox guest migrate 100 --target pve2 --yes   # move a VM ligada sem desligar
```

```bash
{{bin}} proxmox guest migrate 200 --target pve2 --yes   # move o contêiner, com reinício
```

```bash
{{bin}} proxmox guest migrate 100 --target pve2 --with-local-disks --target-storage local-lvm --yes   # copia também os discos locais
```

```bash
{{bin}} proxmox guest migrate 100 --target pve2 --timeout 7200 --yes --json   # espera até duas horas e devolve JSON
```

### `{{bin}} proxmox guest remove`

Apaga uma VM ou um contêiner desligado, com os discos. Não há como desfazer. O plano lista os discos que serão apagados.

#### Sintaxe

```bash
{{bin}} proxmox guest remove <vmid> --confirm <vmid> [--connection <name>] [--purge] [--timeout <seconds>] [--dry-run]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `vmid` | – | inteiro | – | sim | R, O, L, S | Número da VM ou do contêiner, de 100 para cima. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--purge` | – | flag | `false` | não | R, O, L, S | Tira a máquina também dos backups agendados e das réplicas e apaga os discos dela que nenhuma configuração cita. |
| `--timeout` `<seconds>` | – | inteiro de 1 a 99999 | `120` | não | R, O, L, S | Segundos de espera pela tarefa do Proxmox. |
| `--confirm` `<vmid>` | – | texto | – | sim, salvo com `--dry-run` | R, O, L, S | O número da máquina outra vez. `--yes` não substitui. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano, com nó, estado e pedido, sem enviar nada. |

#### Saída

Texto com `✓`, a máquina removida, o nó, o UPID e o fim da tarefa. `data` traz `plan`, `changed`, `removed: true`, `upid`, `exitStatus` e `log`. Com `--dry-run`, `data` traz `dryRun: true`, `plan` (`connection`, `vmid`, `name`, `type`, `template`, `status`, `node`, `purge`, `disks`, `warning`, `method`, `path` e `params`) e `steps`.

#### Efeitos persistentes

Apaga a máquina, os discos e os snapshots dela no Proxmox e grava o registro da execução em `~/.setupvibe/logs/`. Imagens ISO, dispositivos e pastas do nó ficam. Com `--dry-run`, nada é enviado nem gravado.

#### Permissões

O token precisa de `VM.Allocate` na máquina, além de `VM.Audit` e `Sys.Audit` para ler o estado e acompanhar a tarefa. Na conexão local, o `pvesh` roda como root, direto ou por uma regra de `sudo` sem senha.

#### Recusas e exit codes

Sem `--confirm` com o mesmo número da máquina: `USAGE` (2), também com `--yes` e num terminal interativo. Máquina ligada, pausada ou suspensa: `USAGE` (2), com a orientação de desligar antes. Ctrl+C: `INTERRUPTED` (130). Máquina inexistente: `NOT_FOUND` (6). Máquina num nó offline: `NETWORK_OR_API` (5), com o nome do nó.

Tarefa que termina com erro no Proxmox: `NETWORK_OR_API` (5), com a mensagem e o UPID. Tempo de `--timeout` esgotado: `NETWORK_OR_API` (5), e a tarefa segue no Proxmox.

Nenhuma conexão cadastrada ou nome inexistente em `--connection`: `NOT_FOUND` (6). Com mais de uma conexão e sem `--connection`: `USAGE` (2), com os nomes disponíveis.

Token recusado, certificado não aceito, servidor inacessível, sem resposta em 10 segundos ou com resposta inesperada: `NETWORK_OR_API` (5). Token ou usuário sem permissão: `PERMISSION` (7). Segredo do token ausente no cofre: `CREDENTIALS` (4). Banco de estado ilegível: `CONFIG` (3).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

O comando não desliga a máquina: use `guest shutdown` antes. O Proxmox recusa apagar um modelo que ainda tem clones ligados.

#### Exemplos

```bash
{{bin}} proxmox guest remove 100 --dry-run   # plano com a lista de discos
```

```bash
{{bin}} proxmox guest remove 100 --confirm 100   # apaga com o número repetido
```

```bash
{{bin}} proxmox guest remove 100 --purge --confirm 100   # limpa também backups agendados e réplicas
```

```bash
{{bin}} proxmox guest remove 200 --connection casa --confirm 200   # escolhe a conexão
```

```bash
{{bin}} proxmox guest remove 200 --confirm 200 --json   # resultado em JSON, com o UPID
```

### `{{bin}} proxmox vm`

Reúne a criação de VMs. Tem um subcommand: `create`.

#### Sintaxe

```bash
{{bin}} proxmox vm <subcommand> [options]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

Nenhuma.

#### Saída

Sem subcommand, a ajuda do grupo com a lista de subcommands.

#### Efeitos persistentes

Nenhum. Cada subcommand descreve o que grava.

#### Permissões

Nenhuma para ver a ajuda. As permissões do token e do `pvesh` estão em cada subcommand.

#### Recusas e exit codes

Sem subcommand, imprime a ajuda do grupo e sai com `USAGE` (2).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Só cria. Consultar, ligar, mudar e remover ficam em `proxmox guest`, e a lista em `proxmox guests`.

#### Exemplos

```bash
{{bin}} proxmox vm --help   # ajuda do grupo
```

```bash
{{bin}} proxmox vm create --help   # opções da criação
```

```bash
{{bin}} proxmox vm create --node pve1 --name web --storage local-lvm --disk 32 --dry-run   # plano de uma VM nova
```

```bash
{{bin}} proxmox vm create --node pve1 --name web --storage local-lvm --disk 32 --yes   # cria a VM
```

```bash
{{bin}} proxmox guests --type vm   # VMs que já existem
```

### `{{bin}} proxmox vm create`

Cria uma VM com um disco novo e vazio. O sistema vem de uma ISO que já está no Proxmox, escolhida com `--iso`.

#### Sintaxe

```bash
{{bin}} proxmox vm create --node <node> --name <name> --storage <storage> --disk <GiB> [--connection <name>] [--vmid <vmid>] [--cores <n>] [--memory <MiB>] [--bridge <bridge>] [--iso <volume>] [--ostype <type>] [--bios <type>] [--agent] [--description <text>] [--onboot] [--start] [--timeout <seconds>] [--yes] [--dry-run]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--node` `<node>` | – | texto | – | sim | R, O, L, S | Nó que recebe a máquina. Precisa existir e estar online. |
| `--name` `<name>` | – | texto | – | sim | R, O, L, S | Nome da VM, com até 63 letras, números, hífens e pontos, começando e terminando por letra ou número. |
| `--storage` `<storage>` | – | texto | – | sim | R, O, L, S | Armazenamento do disco. Precisa aceitar discos de VM (`images`). |
| `--disk` `<GiB>` | – | inteiro de 1 para cima | – | sim | R, O, L, S | Tamanho do disco, em GiB. Dá para aumentar depois, mas não diminuir. |
| `--vmid` `<vmid>` | – | inteiro de 100 a 999999999 | próximo ID livre | não | R, O, L, S | Número da máquina nova. Um ID em uso é recusado. |
| `--cores` `<n>` | – | inteiro de 1 para cima | `2` | não | R, O, L, S | Núcleos da VM. |
| `--memory` `<MiB>` | – | inteiro de 16 para cima | `2048` | não | R, O, L, S | Memória, em MiB. 1024 MiB são 1 GiB. |
| `--bridge` `<bridge>` | – | texto | `vmbr0` | não | R, O, L, S | Bridge do nó em que a máquina entra. Veja as que existem com `proxmox bridges`. |
| `--iso` `<volume>` | – | texto | – | não | R, O, L, S | ISO de instalação, como `local:iso/debian-13.iso`. Veja as que existem com `proxmox image list --kind iso`. |
| `--ostype` `<type>` | – | `other`, `l24`, `l26`, `win7`, `win8`, `win10`, `win11`, `solaris` | `l26` | não | R, O, L, S | Sistema que a VM vai rodar. `l26` é o Linux atual. |
| `--bios` `<type>` | – | `seabios`, `ovmf` | `seabios` | não | R, O, L, S | Firmware. `ovmf` é UEFI, pedido por sistemas como o Windows 11. |
| `--agent` | – | flag | `false` | não | R, O, L, S | Liga o agente do QEMU na configuração. O programa é instalado à parte, dentro da VM. |
| `--description` `<text>` | – | texto | – | não | R, O, L, S | Descrição guardada com a VM. |
| `--onboot` | – | flag | `false` | não | R, O, L, S | Liga a máquina junto com o nó. |
| `--start` | – | flag | `false` | não | R, O, L, S | Liga a máquina assim que a criação terminar. |
| `--timeout` `<seconds>` | – | inteiro de 1 a 99999 | `600` | não | R, O, L, S | Segundos de espera pela tarefa do Proxmox. |
| `--yes` | `-y` | flag | `false` | não | R, O, L, S | Confirma a ação sem perguntar. Obrigatória fora de um terminal interativo. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano, com nó, valores e pedido, sem enviar nada. |

#### Saída

Texto com `✓`, a VM, o nó e o estado, o UPID e o fim da tarefa. `data` traz `plan`, `changed`, `upid`, `exitStatus`, `guest` (`vmid`, `name`, `type`, `node` e `status`) e `log`. Com `--dry-run`, `data` traz `dryRun: true`, `plan` (`connection`, `type`, `vmid`, `name`, `node`, `cores`, `memoryMiB`, `storage`, `diskGiB`, `bridge`, `onBoot`, `start`, `iso`, `ostype`, `bios`, `agent`, `description`, `warning`, `method`, `path` e `params`) e `steps`.

#### Efeitos persistentes

Cria a VM e o disco no Proxmox e grava o registro da execução em `~/.setupvibe/logs/`. Com `--start`, a VM termina ligada. Com `--dry-run`, nada é enviado nem gravado, e o ID do plano não fica reservado.

#### Permissões

O token precisa de `VM.Allocate`, `VM.Config.Disk`, `VM.Config.CPU`, `VM.Config.Memory`, `VM.Config.Network`, `VM.Config.HWType`, `VM.Config.Options` e `Datastore.AllocateSpace` no armazenamento. Para ler o servidor e acompanhar a tarefa, precisa de `VM.Audit`, `Datastore.Audit` e `Sys.Audit`. A partir do Proxmox VE 8, precisa de `SDN.Use` na bridge. Com `--start`, precisa também de `VM.PowerMgmt`. Na conexão local, o `pvesh` roda como root, direto ou por uma regra de `sudo` sem senha.

#### Recusas e exit codes

Sem `--node`, `--name`, `--storage` ou `--disk`, valor fora da faixa, nome ou volume inválido, ID em uso ou armazenamento que não aceita discos de VM: `USAGE` (2). Sem `--yes` fora de um terminal interativo: `USAGE` (2). Pergunta respondida com não ou Ctrl+C: `INTERRUPTED` (130). Nó, armazenamento, ISO ou bridge inexistente: `NOT_FOUND` (6). Nó offline ou armazenamento inativo: `NETWORK_OR_API` (5).

Tarefa que termina com erro no Proxmox: `NETWORK_OR_API` (5), com a mensagem e o UPID. Tempo de `--timeout` esgotado: `NETWORK_OR_API` (5), com o UPID, e a criação continua no Proxmox. Acompanhe a tarefa lá antes de repetir, para não criar duas máquinas.

Nenhuma conexão cadastrada ou nome inexistente em `--connection`: `NOT_FOUND` (6). Com mais de uma conexão e sem `--connection`: `USAGE` (2), com os nomes disponíveis.

Token recusado, certificado não aceito, servidor inacessível, sem resposta em 10 segundos ou com resposta inesperada: `NETWORK_OR_API` (5). Token ou usuário sem permissão: `PERMISSION` (7). Segredo do token ausente no cofre: `CREDENTIALS` (4). Banco de estado ilegível: `CONFIG` (3).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Cria um disco e uma placa de rede. Acrescente outros depois, com `proxmox guest disk add` e `proxmox guest nic add`. Não baixa a ISO, que vem de `proxmox image download`, nem instala o sistema: ligue a VM e use o console do Proxmox. Sem `--iso`, a VM nasce sem mídia de instalação, e o plano avisa. Com `--bios ovmf`, a VM usa a máquina `q35` e ganha um disco EFI pequeno no mesmo armazenamento. Quem confirma no terminal recebe o ID mostrado no plano. Com `--yes` e sem `--vmid`, o próximo ID livre é lido de novo na hora do pedido.

#### Exemplos

```bash
{{bin}} proxmox vm create --node pve1 --name web --storage local-lvm --disk 32 --dry-run   # plano com os valores padrão
```

```bash
{{bin}} proxmox vm create --node pve1 --name web --storage local-lvm --disk 32 --iso local:iso/debian-13.iso --yes   # VM com a ISO de instalação
```

```bash
{{bin}} proxmox vm create --node pve1 --name web --storage local-lvm --disk 64 --cores 4 --memory 8192 --iso local:iso/debian-13.iso --agent --onboot --start --yes   # mais recursos, e liga ao criar
```

```bash
{{bin}} proxmox vm create --node pve2 --name win --vmid 120 --storage local-lvm --disk 80 --ostype win11 --bios ovmf --yes   # Windows 11 com UEFI e ID escolhido
```

```bash
{{bin}} proxmox vm create --node pve1 --name web --storage local-lvm --disk 32 --bridge vmbr1 --description 'site da loja' --yes --json   # outra bridge e resposta em JSON
```

### `{{bin}} proxmox ct`

Reúne a criação de contêineres LXC. Tem um subcommand: `create`.

#### Sintaxe

```bash
{{bin}} proxmox ct <subcommand> [options]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

Nenhuma.

#### Saída

Sem subcommand, a ajuda do grupo com a lista de subcommands.

#### Efeitos persistentes

Nenhum. Cada subcommand descreve o que grava.

#### Permissões

Nenhuma para ver a ajuda. As permissões do token e do `pvesh` estão em cada subcommand.

#### Recusas e exit codes

Sem subcommand, imprime a ajuda do grupo e sai com `USAGE` (2).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Só cria. Consultar, ligar, mudar e remover ficam em `proxmox guest`, e a lista em `proxmox guests`.

#### Exemplos

```bash
{{bin}} proxmox ct --help   # ajuda do grupo
```

```bash
{{bin}} proxmox ct create --help   # opções da criação
```

```bash
{{bin}} proxmox image list --kind template   # templates que o contêiner pode usar
```

```bash
{{bin}} proxmox ct create --node pve1 --hostname db --template local:vztmpl/debian-13-standard_13.0-1_amd64.tar.zst --storage local-lvm --disk 8 --dry-run   # plano de um contêiner novo
```

```bash
{{bin}} proxmox guests --type lxc   # contêineres que já existem
```

### `{{bin}} proxmox ct create`

Cria um contêiner LXC a partir de um template que já está no Proxmox. O contêiner nasce não privilegiado, com o sistema pronto.

#### Sintaxe

```bash
{{bin}} proxmox ct create --node <node> --hostname <name> --template <volume> --storage <storage> --disk <GiB> [--connection <name>] [--vmid <vmid>] [--cores <n>] [--memory <MiB>] [--bridge <bridge>] [--ip <address>] [--gateway <address>] [--swap <MiB>] [--ssh-public-key <key>] [--privileged] [--nesting] [--onboot] [--start] [--timeout <seconds>] [--yes] [--dry-run]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--node` `<node>` | – | texto | – | sim | R, O, L, S | Nó que recebe a máquina. Precisa existir e estar online. |
| `--hostname` `<name>` | – | texto | – | sim | R, O, L, S | Nome do contêiner, com até 63 letras, números, hífens e pontos, começando e terminando por letra ou número. |
| `--template` `<volume>` | – | texto | – | sim | R, O, L, S | Template do sistema, como `local:vztmpl/debian-13-standard_13.0-1_amd64.tar.zst`. Veja os que existem com `proxmox image list --kind template`. |
| `--storage` `<storage>` | – | texto | – | sim | R, O, L, S | Armazenamento do disco. Precisa aceitar discos de contêiner (`rootdir`). |
| `--disk` `<GiB>` | – | inteiro de 1 para cima | – | sim | R, O, L, S | Tamanho do disco, em GiB. Dá para aumentar depois, mas não diminuir. |
| `--vmid` `<vmid>` | – | inteiro de 100 a 999999999 | próximo ID livre | não | R, O, L, S | Número da máquina nova. Um ID em uso é recusado. |
| `--cores` `<n>` | – | inteiro de 1 para cima | `1` | não | R, O, L, S | Núcleos do contêiner. |
| `--memory` `<MiB>` | – | inteiro de 16 para cima | `512` | não | R, O, L, S | Memória, em MiB. 1024 MiB são 1 GiB. |
| `--bridge` `<bridge>` | – | texto | `vmbr0` | não | R, O, L, S | Bridge do nó em que a máquina entra. Veja as que existem com `proxmox bridges`. |
| `--ip` `<address>` | – | `dhcp` ou IPv4 com máscara | `dhcp` | não | R, O, L, S | Endereço do contêiner, como `192.168.1.50/24`. |
| `--gateway` `<address>` | – | IPv4 | – | não | R, O, L, S | Roteador da rede, como `192.168.1.1`. Só vale com um endereço fixo em `--ip`. |
| `--swap` `<MiB>` | – | inteiro a partir de 0 | `512` | não | R, O, L, S | Swap, em MiB. `0` cria sem swap. |
| `--ssh-public-key` `<key>` | – | chave pública OpenSSH | – | não | R, O, L, S | Chave pública que entra como root por SSH, como o conteúdo de `~/.ssh/id_ed25519.pub`. |
| `--privileged` | – | flag | `false` | não | R, O, L, S | Cria o contêiner privilegiado: o root dele passa a ser o root do nó. |
| `--nesting` | – | flag | `false` | não | R, O, L, S | Permite rodar contêineres dentro dele, como o Docker pede. |
| `--onboot` | – | flag | `false` | não | R, O, L, S | Liga a máquina junto com o nó. |
| `--start` | – | flag | `false` | não | R, O, L, S | Liga a máquina assim que a criação terminar. |
| `--timeout` `<seconds>` | – | inteiro de 1 a 99999 | `600` | não | R, O, L, S | Segundos de espera pela tarefa do Proxmox. |
| `--yes` | `-y` | flag | `false` | não | R, O, L, S | Confirma a ação sem perguntar. Obrigatória fora de um terminal interativo. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano, com nó, valores e pedido, sem enviar nada. |

#### Saída

Texto com `✓`, o contêiner, o nó e o estado, o UPID e o fim da tarefa. `data` traz `plan`, `changed`, `upid`, `exitStatus`, `guest` (`vmid`, `name`, `type`, `node` e `status`) e `log`. Com `--dry-run`, `data` traz `dryRun: true`, `plan` (`connection`, `type`, `vmid`, `name`, `node`, `cores`, `memoryMiB`, `storage`, `diskGiB`, `bridge`, `onBoot`, `start`, `template`, `swapMiB`, `ip`, `gateway`, `sshPublicKey`, `unprivileged`, `nesting`, `warning`, `method`, `path` e `params`) e `steps`.

#### Efeitos persistentes

Cria o contêiner e o disco no Proxmox e grava o registro da execução em `~/.setupvibe/logs/`. Com `--start`, o contêiner termina ligado. Com `--dry-run`, nada é enviado nem gravado, e o ID do plano não fica reservado.

#### Permissões

O token precisa de `VM.Allocate`, `VM.Config.Disk`, `VM.Config.CPU`, `VM.Config.Memory`, `VM.Config.Network`, `VM.Config.Options` e `Datastore.AllocateSpace` no armazenamento. Para ler o servidor e acompanhar a tarefa, precisa de `VM.Audit`, `Datastore.Audit` e `Sys.Audit`. A partir do Proxmox VE 8, precisa de `SDN.Use` na bridge. Com `--start`, precisa de `VM.PowerMgmt`, e com `--privileged`, de `Sys.Modify` em `/`. O Proxmox não aceita `--privileged` com `--nesting` por token: só o próprio `root@pam` pode, como na conexão local. Na conexão local, o `pvesh` roda como root, direto ou por uma regra de `sudo` sem senha.

#### Recusas e exit codes

Sem `--node`, `--hostname`, `--template`, `--storage` ou `--disk`, valor fora da faixa, nome, volume, endereço ou chave pública inválida, `--gateway` sem endereço fixo, ID em uso ou armazenamento que não aceita discos de contêiner: `USAGE` (2). A mensagem de uma chave inválida não repete o valor. Sem `--yes` fora de um terminal interativo: `USAGE` (2). Pergunta respondida com não ou Ctrl+C: `INTERRUPTED` (130). Nó, armazenamento, template ou bridge inexistente: `NOT_FOUND` (6). Nó offline ou armazenamento inativo: `NETWORK_OR_API` (5).

Tarefa que termina com erro no Proxmox: `NETWORK_OR_API` (5), com a mensagem e o UPID. Tempo de `--timeout` esgotado: `NETWORK_OR_API` (5), com o UPID, e a criação continua no Proxmox. Acompanhe a tarefa lá antes de repetir, para não criar duas máquinas.

Nenhuma conexão cadastrada ou nome inexistente em `--connection`: `NOT_FOUND` (6). Com mais de uma conexão e sem `--connection`: `USAGE` (2), com os nomes disponíveis.

Token recusado, certificado não aceito, servidor inacessível, sem resposta em 10 segundos ou com resposta inesperada: `NETWORK_OR_API` (5). Token ou usuário sem permissão: `PERMISSION` (7). Segredo do token ausente no cofre: `CREDENTIALS` (4). Banco de estado ilegível: `CONFIG` (3).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Não pede, não aceita e não gera senha. Sem `--ssh-public-key`, a entrada é pelo console do nó, com `pct enter <vmid>`, e o plano avisa. Nunca passe a chave privada. O comando não baixa templates: use `proxmox image download --template`. Quem confirma no terminal recebe o ID mostrado no plano. Com `--yes` e sem `--vmid`, o próximo ID livre é lido de novo na hora do pedido.

#### Exemplos

```bash
{{bin}} proxmox ct create --node pve1 --hostname db --template local:vztmpl/debian-13-standard_13.0-1_amd64.tar.zst --storage local-lvm --disk 8 --dry-run   # plano com os valores padrão
```

```bash
{{bin}} proxmox ct create --node pve1 --hostname db --template local:vztmpl/debian-13-standard_13.0-1_amd64.tar.zst --storage local-lvm --disk 8 --ssh-public-key "$(cat ~/.ssh/id_ed25519.pub)" --start --yes   # entra por SSH e liga ao criar
```

```bash
{{bin}} proxmox ct create --node pve1 --hostname db --template local:vztmpl/debian-13-standard_13.0-1_amd64.tar.zst --storage local-lvm --disk 8 --ip 192.168.1.50/24 --gateway 192.168.1.1 --yes   # endereço fixo
```

```bash
{{bin}} proxmox ct create --node pve2 --hostname apps --template local:vztmpl/debian-13-standard_13.0-1_amd64.tar.zst --storage local-lvm --disk 20 --cores 2 --memory 2048 --nesting --yes   # contêiner para rodar Docker
```

```bash
{{bin}} proxmox ct create --node pve1 --hostname db --vmid 210 --template local:vztmpl/debian-13-standard_13.0-1_amd64.tar.zst --storage local-lvm --disk 8 --swap 0 --onboot --yes --json   # ID escolhido, sem swap e em JSON
```

### `{{bin}} proxmox snapshot`

Reúne os snapshots de uma VM ou de um contêiner: `list`, `create`, `rollback` e `remove`. Um snapshot guarda o estado da máquina num momento, para você poder voltar a ele.

#### Sintaxe

```bash
{{bin}} proxmox snapshot <subcommand> [options]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

Nenhuma.

#### Saída

Sem subcommand, a ajuda do grupo com a lista de subcommands.

#### Efeitos persistentes

Nenhum. Cada subcommand descreve o que grava.

#### Permissões

Nenhuma para ver a ajuda. As permissões do token e do `pvesh` estão em cada subcommand.

#### Recusas e exit codes

Sem subcommand, imprime a ajuda do grupo e sai com `USAGE` (2).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Um snapshot fica no mesmo armazenamento da máquina e não substitui um backup. O armazenamento precisa aceitar snapshots.

#### Exemplos

```bash
{{bin}} proxmox snapshot list 100   # snapshots de uma VM
```

```bash
{{bin}} proxmox snapshot create 100 antes-upgrade --dry-run   # plano para criar
```

```bash
{{bin}} proxmox snapshot create 100 antes-upgrade --yes   # cria sem perguntar
```

```bash
{{bin}} proxmox snapshot rollback 100 antes-upgrade --dry-run   # plano para voltar
```

```bash
{{bin}} proxmox snapshot remove 100 antes-upgrade --dry-run   # plano para apagar
```

### `{{bin}} proxmox snapshot list`

Lista os snapshots de uma VM ou de um contêiner, do mais novo para o mais antigo.

#### Sintaxe

```bash
{{bin}} proxmox snapshot list <vmid> [--connection <name>] [--json]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `vmid` | – | inteiro | – | sim | R, O, L, S | Número da VM ou do contêiner, de 100 para cima. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |

#### Saída

Tabela com `NAME`, `CREATED`, `PARENT`, `MEMORY` e `DESCRIPTION`, ou o aviso de que ainda não há snapshot. `data` traz `connection`, `vmid` e `snapshots`, cada um com `name`, `description`, `createdAt` em UTC, `parent` (o snapshot anterior) e `vmstate` (`true` quando guarda a memória).

#### Efeitos persistentes

Nenhum. O comando só lê o servidor.

#### Permissões

Na conexão por API, o token precisa de `VM.Audit` e `Sys.Audit` para ler. Na conexão local, o `pvesh` roda como root, direto ou por uma regra de `sudo` sem senha.

#### Recusas e exit codes

Máquina inexistente: `NOT_FOUND` (6). Máquina num nó offline: `NETWORK_OR_API` (5), com o nome do nó.

Nenhuma conexão cadastrada ou nome inexistente em `--connection`: `NOT_FOUND` (6). Com mais de uma conexão e sem `--connection`: `USAGE` (2), com os nomes disponíveis.

Token recusado, certificado não aceito, servidor inacessível, sem resposta em 10 segundos ou com resposta inesperada: `NETWORK_OR_API` (5). Token ou usuário sem permissão: `PERMISSION` (7). Segredo do token ausente no cofre: `CREDENTIALS` (4). Banco de estado ilegível: `CONFIG` (3).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

O estado atual, que o Proxmox mostra como `current`, não entra na lista. O tamanho de cada snapshot não aparece.

#### Exemplos

```bash
{{bin}} proxmox snapshot list 100   # snapshots da VM
```

```bash
{{bin}} proxmox snapshot list 200   # snapshots do contêiner
```

```bash
{{bin}} proxmox snapshot list 100 --connection casa   # escolhe a conexão
```

```bash
{{bin}} proxmox snapshot list 100 --json   # envelope JSON
```

```bash
{{bin}} proxmox snapshot list 100 --json | jq -r '.data.snapshots[].name'   # só os nomes
```

### `{{bin}} proxmox snapshot create`

Guarda o estado atual de uma VM ou de um contêiner com um nome. Confere as regras, mostra o plano, acompanha a tarefa do Proxmox e lê o snapshot novo.

#### Sintaxe

```bash
{{bin}} proxmox snapshot create <vmid> <name> [--connection <name>] [--description <text>] [--vmstate] [--timeout <seconds>] [--yes] [--dry-run]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `vmid` | – | inteiro | – | sim | R, O, L, S | Número da VM ou do contêiner, de 100 para cima. |
| `name` | – | texto | – | sim | R, O, L, S | Nome do snapshot: começa com letra e usa letras sem acento, números, hífens e sublinhados, de 2 a 40. `current` e `pending` são reservados. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--description` `<text>` | – | texto | – | não | R, O, L, S | Texto guardado com o snapshot. Se começar com hífen, use a forma `--description=<text>`. |
| `--vmstate` | – | flag | `false` | não | R, O, L, S | Guarda também a memória. Só numa VM ligada. |
| `--timeout` `<seconds>` | – | inteiro de 1 a 99999 | `120` | não | R, O, L, S | Segundos de espera pela tarefa do Proxmox. |
| `--yes` | `-y` | flag | `false` | não | R, O, L, S | Confirma a ação sem perguntar. Obrigatória fora de um terminal interativo. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano, com nó, estado e pedido, sem enviar nada. |

#### Saída

Texto com `✓`, o snapshot criado, a máquina, o UPID e o fim da tarefa. `data` traz `plan`, `changed`, `upid`, `exitStatus`, `snapshot` (`null` quando não deu para ler de volta) e `log`. Com `--dry-run`, `data` traz `dryRun: true`, `plan` (`connection`, `vmid`, `action`, `node`, `type`, `guestName`, `status`, `name`, `description`, `vmstate`, `warning`, `method`, `path` e `params`) e `steps`.

#### Efeitos persistentes

Cria o snapshot no armazenamento da máquina e grava o registro da execução em `~/.setupvibe/logs/`. Com `--dry-run`, nada é enviado nem gravado.

#### Permissões

O token precisa de `VM.Snapshot` na máquina, além de `VM.Audit` e `Sys.Audit` para ler o estado e acompanhar a tarefa. Na conexão local, o `pvesh` roda como root, direto ou por uma regra de `sudo` sem senha.

#### Recusas e exit codes

Nome inválido, reservado ou já usado na máquina: `USAGE` (2). `--vmstate` num contêiner ou numa VM que não está ligada: `USAGE` (2). Sem `--yes` fora de um terminal interativo: `USAGE` (2). Pergunta respondida com não ou Ctrl+C: `INTERRUPTED` (130). Máquina inexistente: `NOT_FOUND` (6). Máquina num nó offline: `NETWORK_OR_API` (5), com o nome do nó.

Tarefa que termina com erro no Proxmox: `NETWORK_OR_API` (5), com a mensagem e o UPID. Tempo de `--timeout` esgotado: `NETWORK_OR_API` (5), e a tarefa segue no Proxmox.

Armazenamento que não aceita snapshots: `NETWORK_OR_API` (5), com o motivo do Proxmox, como `snapshot feature is not available`.

Nenhuma conexão cadastrada ou nome inexistente em `--connection`: `NOT_FOUND` (6). Com mais de uma conexão e sem `--connection`: `USAGE` (2), com os nomes disponíveis.

Token recusado, certificado não aceito, servidor inacessível, sem resposta em 10 segundos ou com resposta inesperada: `NETWORK_OR_API` (5). Token ou usuário sem permissão: `PERMISSION` (7). Segredo do token ausente no cofre: `CREDENTIALS` (4). Banco de estado ilegível: `CONFIG` (3).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Guardar a memória demora mais e ocupa mais espaço. Sem `--vmstate`, a VM fica desligada depois de voltar ao snapshot.

#### Exemplos

```bash
{{bin}} proxmox snapshot create 100 antes-upgrade --dry-run   # plano sem criar
```

```bash
{{bin}} proxmox snapshot create 100 antes-upgrade --description 'PHP 8.5' --yes   # cria com uma descrição
```

```bash
{{bin}} proxmox snapshot create 100 antes-upgrade --vmstate --yes   # guarda também a memória da VM
```

```bash
{{bin}} proxmox snapshot create 200 limpo --yes   # snapshot de um contêiner
```

```bash
{{bin}} proxmox snapshot create 100 limpo --connection casa --yes --json   # resultado em JSON, com o snapshot novo
```

### `{{bin}} proxmox snapshot rollback`

Volta uma VM ou um contêiner ao estado de um snapshot. Tudo o que mudou depois dele se perde.

#### Sintaxe

```bash
{{bin}} proxmox snapshot rollback <vmid> <name> --confirm <name> [--connection <name>] [--timeout <seconds>] [--dry-run]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `vmid` | – | inteiro | – | sim | R, O, L, S | Número da VM ou do contêiner, de 100 para cima. |
| `name` | – | texto | – | sim | R, O, L, S | Nome do snapshot, como em `snapshot list`. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--timeout` `<seconds>` | – | inteiro de 1 a 99999 | `120` | não | R, O, L, S | Segundos de espera pela tarefa do Proxmox. |
| `--confirm` `<name>` | – | texto | – | sim, salvo com `--dry-run` | R, O, L, S | O nome do snapshot outra vez. `--yes` não substitui. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano, com nó, estado e pedido, sem enviar nada. |

#### Saída

Texto com `✓`, o snapshot, a máquina com o estado novo, o UPID e o fim da tarefa. `data` traz `plan`, `changed`, `upid`, `exitStatus`, `status` e `log`. Com `--dry-run`, `data` traz `dryRun: true`, `plan` (`connection`, `vmid`, `action`, `node`, `type`, `guestName`, `status`, `name`, `description`, `vmstate`, `warning`, `method`, `path` e `params`), com a perda em `warning`, e `steps`.

#### Efeitos persistentes

Troca os discos e a configuração da máquina pelos do snapshot e grava o registro da execução em `~/.setupvibe/logs/`. Com `--dry-run`, nada é enviado nem gravado.

#### Permissões

O token precisa de `VM.Snapshot.Rollback` ou `VM.Snapshot` na máquina, além de `VM.Audit` e `Sys.Audit` para ler o estado e acompanhar a tarefa. Na conexão local, o `pvesh` roda como root, direto ou por uma regra de `sudo` sem senha.

#### Recusas e exit codes

Sem `--confirm` com o mesmo nome do snapshot: `USAGE` (2), também com `--yes` e num terminal interativo. Ctrl+C: `INTERRUPTED` (130). Snapshot inexistente: `NOT_FOUND` (6), com os nomes que existem. Máquina inexistente: `NOT_FOUND` (6). Máquina num nó offline: `NETWORK_OR_API` (5), com o nome do nó.

Tarefa que termina com erro no Proxmox: `NETWORK_OR_API` (5), com a mensagem e o UPID. Tempo de `--timeout` esgotado: `NETWORK_OR_API` (5), e a tarefa segue no Proxmox.

Nenhuma conexão cadastrada ou nome inexistente em `--connection`: `NOT_FOUND` (6). Com mais de uma conexão e sem `--connection`: `USAGE` (2), com os nomes disponíveis.

Token recusado, certificado não aceito, servidor inacessível, sem resposta em 10 segundos ou com resposta inesperada: `NETWORK_OR_API` (5). Token ou usuário sem permissão: `PERMISSION` (7). Segredo do token ausente no cofre: `CREDENTIALS` (4). Banco de estado ilegível: `CONFIG` (3).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Um snapshot sem a memória deixa a máquina desligada: ligue com `guest start`. Alguns armazenamentos só voltam ao snapshot mais recente; nesse caso, a tarefa falha com o motivo do Proxmox.

#### Exemplos

```bash
{{bin}} proxmox snapshot rollback 100 antes-upgrade --dry-run   # plano com o que se perde
```

```bash
{{bin}} proxmox snapshot rollback 100 antes-upgrade --confirm antes-upgrade   # volta com o nome repetido
```

```bash
{{bin}} proxmox snapshot rollback 200 limpo --connection casa --confirm limpo   # escolhe a conexão
```

```bash
{{bin}} proxmox snapshot rollback 100 limpo --timeout 300 --confirm limpo   # espera até cinco minutos
```

```bash
{{bin}} proxmox snapshot rollback 100 limpo --confirm limpo --json   # resultado em JSON, com o estado novo
```

### `{{bin}} proxmox snapshot remove`

Apaga um snapshot. A máquina continua como está agora, e o snapshot não pode ser recuperado.

#### Sintaxe

```bash
{{bin}} proxmox snapshot remove <vmid> <name> --confirm <name> [--connection <name>] [--timeout <seconds>] [--dry-run]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `vmid` | – | inteiro | – | sim | R, O, L, S | Número da VM ou do contêiner, de 100 para cima. |
| `name` | – | texto | – | sim | R, O, L, S | Nome do snapshot, como em `snapshot list`. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--timeout` `<seconds>` | – | inteiro de 1 a 99999 | `120` | não | R, O, L, S | Segundos de espera pela tarefa do Proxmox. |
| `--confirm` `<name>` | – | texto | – | sim, salvo com `--dry-run` | R, O, L, S | O nome do snapshot outra vez. `--yes` não substitui. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano, com nó, estado e pedido, sem enviar nada. |

#### Saída

Texto com `✓`, o snapshot apagado, a máquina, o UPID e o fim da tarefa. `data` traz `plan`, `changed`, `upid`, `exitStatus` e `log`. Com `--dry-run`, `data` traz `dryRun: true`, `plan` (`connection`, `vmid`, `action`, `node`, `type`, `guestName`, `status`, `name`, `description`, `vmstate`, `warning`, `method`, `path` e `params`), com a perda em `warning`, e `steps`.

#### Efeitos persistentes

Apaga o snapshot no Proxmox, libera o espaço dele e grava o registro da execução em `~/.setupvibe/logs/`. Com `--dry-run`, nada é enviado nem gravado.

#### Permissões

O token precisa de `VM.Snapshot` na máquina, além de `VM.Audit` e `Sys.Audit` para ler o estado e acompanhar a tarefa. Na conexão local, o `pvesh` roda como root, direto ou por uma regra de `sudo` sem senha.

#### Recusas e exit codes

Sem `--confirm` com o mesmo nome do snapshot: `USAGE` (2), também com `--yes` e num terminal interativo. Ctrl+C: `INTERRUPTED` (130). Snapshot inexistente: `NOT_FOUND` (6), com os nomes que existem. Máquina inexistente: `NOT_FOUND` (6). Máquina num nó offline: `NETWORK_OR_API` (5), com o nome do nó.

Tarefa que termina com erro no Proxmox: `NETWORK_OR_API` (5), com a mensagem e o UPID. Tempo de `--timeout` esgotado: `NETWORK_OR_API` (5), e a tarefa segue no Proxmox.

Nenhuma conexão cadastrada ou nome inexistente em `--connection`: `NOT_FOUND` (6). Com mais de uma conexão e sem `--connection`: `USAGE` (2), com os nomes disponíveis.

Token recusado, certificado não aceito, servidor inacessível, sem resposta em 10 segundos ou com resposta inesperada: `NETWORK_OR_API` (5). Token ou usuário sem permissão: `PERMISSION` (7). Segredo do token ausente no cofre: `CREDENTIALS` (4). Banco de estado ilegível: `CONFIG` (3).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Cada chamada apaga um snapshot. Num disco grande, a tarefa pode passar dos 120 segundos: aumente `--timeout`.

#### Exemplos

```bash
{{bin}} proxmox snapshot remove 100 antes-upgrade --dry-run   # plano sem apagar
```

```bash
{{bin}} proxmox snapshot remove 100 antes-upgrade --confirm antes-upgrade   # apaga com o nome repetido
```

```bash
{{bin}} proxmox snapshot remove 200 limpo --connection casa --confirm limpo   # escolhe a conexão
```

```bash
{{bin}} proxmox snapshot remove 100 limpo --timeout 600 --confirm limpo   # espera até dez minutos
```

```bash
{{bin}} proxmox snapshot remove 100 limpo --confirm limpo --json   # resultado em JSON, com o UPID
```

### `{{bin}} proxmox backup`

Reúne os backups de VMs e contêineres: `list`, `create`, `update`, `remove`, `restore`, os agendamentos em `job` e as máquinas sem backup agendado em `uncovered`. Um backup é uma cópia completa, num armazenamento que você escolhe, e recupera a máquina mesmo depois de apagada.

#### Sintaxe

```bash
{{bin}} proxmox backup <subcommand> [options]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

Nenhuma.

#### Saída

Sem subcommand, a ajuda do grupo com a lista de subcommands.

#### Efeitos persistentes

Nenhum. Cada subcommand descreve o que grava.

#### Permissões

Nenhuma para ver a ajuda. As permissões do token e do `pvesh` estão em cada subcommand.

#### Recusas e exit codes

Sem subcommand, imprime a ajuda do grupo e sai com `USAGE` (2).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Não cria armazenamento e não muda a retenção padrão dele. Para isso, use o Proxmox. A retenção de cada agendamento fica em `proxmox backup job`.

#### Exemplos

```bash
{{bin}} proxmox backup list   # todos os backups
```

```bash
{{bin}} proxmox backup list --vmid 100   # backups de uma VM
```

```bash
{{bin}} proxmox backup create 100 --dry-run   # plano para criar
```

```bash
{{bin}} proxmox backup restore local:backup/vzdump-qemu-100-2026_12_20-03_00_00.vma.zst --dry-run   # plano para restaurar
```

```bash
{{bin}} proxmox backup remove local:backup/vzdump-qemu-100-2026_12_20-03_00_00.vma.zst --dry-run   # plano para apagar
```

### `{{bin}} proxmox backup list`

Lista os backups de todos os armazenamentos que os aceitam, do mais novo para o mais antigo.

#### Sintaxe

```bash
{{bin}} proxmox backup list [--connection <name>] [--vmid <vmid>] [--storage <storage>] [--json]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--vmid` `<vmid>` | – | inteiro | – | não | R, O, L, S | Mostra só os backups desta VM ou deste contêiner. |
| `--storage` `<storage>` | – | texto | – | não | R, O, L, S | Lê só este armazenamento. |

#### Saída

Tabela com `VOLUME`, `GUEST`, `CREATED`, `SIZE`, `STORAGE`, `NODE`, `PROTECTED` e `NOTES`, ou o aviso de que ainda não há backup. `data` traz `connection` e `backups`, cada um com `volid`, `storage`, `node`, `vmid`, `type` (`qemu` ou `lxc`), `createdAt` em UTC, `size` em bytes, `format`, `notes` e `protected`. `vmid` e `type` são `null` quando o nome do arquivo não diz de que máquina ele é.

#### Efeitos persistentes

Nenhum. O comando só lê o servidor.

#### Permissões

Na conexão por API, o token precisa de `VM.Backup` nas máquinas e de `Datastore.AllocateSpace` nos armazenamentos, além de `Datastore.Audit` e `Sys.Audit`. Sem os dois primeiros, o Proxmox deixa os backups fora da lista e não devolve erro. Na conexão local, o `pvesh` roda como root, direto ou por uma regra de `sudo` sem senha.

#### Recusas e exit codes

`--vmid` inválido ou `--storage` que não aceita backups: `USAGE` (2). Armazenamento inexistente: `NOT_FOUND` (6). Armazenamento de `--storage` inativo: `NETWORK_OR_API` (5).

Nenhuma conexão cadastrada ou nome inexistente em `--connection`: `NOT_FOUND` (6). Com mais de uma conexão e sem `--connection`: `USAGE` (2), com os nomes disponíveis.

Token recusado, certificado não aceito, servidor inacessível, sem resposta em 10 segundos ou com resposta inesperada: `NETWORK_OR_API` (5). Token ou usuário sem permissão: `PERMISSION` (7). Segredo do token ausente no cofre: `CREDENTIALS` (4). Banco de estado ilegível: `CONFIG` (3).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Sem `--storage`, armazenamento inativo e nó offline ficam fora da lista. Um armazenamento compartilhado é lido uma vez só, por um dos nós.

#### Exemplos

```bash
{{bin}} proxmox backup list   # todos os backups
```

```bash
{{bin}} proxmox backup list --vmid 100   # backups de uma VM
```

```bash
{{bin}} proxmox backup list --storage local   # só um armazenamento
```

```bash
{{bin}} proxmox backup list --connection casa --json   # envelope JSON
```

```bash
{{bin}} proxmox backup list --vmid 100 --json | jq -r '.data.backups[0].volid'   # volume do backup mais novo
```

### `{{bin}} proxmox backup create`

Faz o backup de uma VM ou de um contêiner, ligado ou desligado. Mostra o plano, acompanha a tarefa do Proxmox e lê o backup novo. Os backups antigos ficam, seja qual for a retenção do armazenamento.

#### Sintaxe

```bash
{{bin}} proxmox backup create <vmid> [--connection <name>] [--storage <storage>] [--mode snapshot|suspend|stop] [--compress zstd|gzip|lzo|none] [--notes <text>] [--protected] [--timeout <seconds>] [--yes] [--dry-run]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `vmid` | – | inteiro | – | sim | R, O, L, S | Número da VM ou do contêiner, de 100 para cima. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--storage` `<storage>` | – | texto | o único do nó que aceita backups | não | R, O, L, S | Armazenamento do backup. Obrigatória quando o nó tem mais de um para backups. |
| `--mode` `<mode>` | – | `snapshot`, `suspend`, `stop` | `snapshot` | não | R, O, L, S | `snapshot` copia sem parar a máquina, `suspend` a congela por um tempo e `stop` a deixa desligada durante a cópia. |
| `--compress` `<type>` | – | `zstd`, `gzip`, `lzo`, `none` | `zstd` | não | R, O, L, S | Compressão. Não vale num Proxmox Backup Server, que comprime por conta própria. |
| `--notes` `<text>` | – | texto | – | não | R, O, L, S | Texto guardado com o backup. O Proxmox preenche `{{guestname}}`, `{{node}}` e `{{vmid}}`. Se começar com hífen, use a forma `--notes=<text>`. |
| `--protected` | – | flag | `false` | não | R, O, L, S | Protege o backup contra remoção. |
| `--timeout` `<seconds>` | – | inteiro de 1 a 99999 | `1800` | não | R, O, L, S | Segundos de espera pela tarefa do Proxmox. |
| `--yes` | `-y` | flag | `false` | não | R, O, L, S | Confirma a ação sem perguntar. Obrigatória fora de um terminal interativo. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano, com nó, estado e pedido, sem enviar nada. |

#### Saída

Texto com `✓`, a máquina, o volume e o tamanho do backup, o UPID e o fim da tarefa. `data` traz `plan`, `changed`, `upid`, `exitStatus`, `backup` (os campos de `backup list`, ou `null` se não deu para lê-lo de volta) e `log`. Com `--dry-run`, `data` traz `dryRun: true`, `plan` (`connection`, `vmid`, `name`, `type`, `status`, `node`, `storage`, `mode`, `compress`, `compressNote`, `notes`, `protected`, `warning`, `method`, `path` e `params`) e `steps`.

#### Efeitos persistentes

Cria um backup no armazenamento escolhido e grava o registro da execução em `~/.setupvibe/logs/`. Nenhum backup antigo é apagado. Com `--mode stop`, a máquina fica fora do ar durante a cópia. Com `--dry-run`, nada é enviado nem gravado.

#### Permissões

O token precisa de `VM.Backup` na máquina e de `Datastore.AllocateSpace` no armazenamento, além de `VM.Audit`, `Datastore.Audit` e `Sys.Audit` para ler o estado e acompanhar a tarefa. Na conexão local, o `pvesh` roda como root, direto ou por uma regra de `sudo` sem senha.

#### Recusas e exit codes

Modo ou compressão fora da lista, armazenamento que não aceita backups ou mais de um possível sem `--storage`: `USAGE` (2), com os nomes que servem. Sem `--yes` fora de um terminal interativo: `USAGE` (2). Pergunta respondida com não ou Ctrl+C: `INTERRUPTED` (130). Máquina ou armazenamento inexistente, ou nó sem armazenamento para backups: `NOT_FOUND` (6). Nó offline ou armazenamento inativo: `NETWORK_OR_API` (5).

Tarefa que termina com erro no Proxmox: `NETWORK_OR_API` (5), com a mensagem e o UPID. Tempo de `--timeout` esgotado: `NETWORK_OR_API` (5), com o UPID, e o backup continua no Proxmox. Falta de espaço e limite de backups do armazenamento fazem a tarefa terminar com `job errors`: o motivo está no log dela, no Proxmox.

Nenhuma conexão cadastrada ou nome inexistente em `--connection`: `NOT_FOUND` (6). Com mais de uma conexão e sem `--connection`: `USAGE` (2), com os nomes disponíveis.

Token recusado, certificado não aceito, servidor inacessível, sem resposta em 10 segundos ou com resposta inesperada: `NETWORK_OR_API` (5). Token ou usuário sem permissão: `PERMISSION` (7). Segredo do token ausente no cofre: `CREDENTIALS` (4). Banco de estado ilegível: `CONFIG` (3).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

O comando não abre espaço: apague antes os backups que não servem mais. O backup de uma VM cobre os discos dela, menos os que o Proxmox marca para ficar de fora.

#### Exemplos

```bash
{{bin}} proxmox backup create 100 --dry-run   # plano com armazenamento, modo e compressão
```

```bash
{{bin}} proxmox backup create 100 --storage local --yes   # backup sem parar a VM
```

```bash
{{bin}} proxmox backup create 100 --storage local --notes 'antes do upgrade' --protected --yes   # com nota e proteção
```

```bash
{{bin}} proxmox backup create 200 --storage local --mode stop --compress gzip --yes   # contêiner desligado durante a cópia
```

```bash
{{bin}} proxmox backup create 100 --storage local --timeout 7200 --yes --json   # espera até duas horas e devolve JSON
```

### `{{bin}} proxmox backup update`

Muda as notas ou a proteção de um backup que já existe. A cópia continua igual. Proteja o backup que a retenção de um agendamento não pode apagar.

#### Sintaxe

```bash
{{bin}} proxmox backup update <volume> [--connection <name>] [--notes <text>] [--protected true|false] [--confirm <volume>] [--yes] [--dry-run]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `volume` | – | texto | – | sim | R, O, L, S | Volume do backup, no formato `storage:caminho`, como aparece em `proxmox backup list`. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--notes` `<text>` | – | texto | – | uma entre `--notes` e `--protected` | R, O, L, S | Notas novas, no lugar das atuais. Um texto vazio apaga as notas. |
| `--protected` `<state>` | – | `true`, `false` | – | uma entre `--notes` e `--protected` | R, O, L, S | `true` protege o backup contra remoção e `false` tira a proteção. |
| `--confirm` `<volume>` | – | texto | – | ao tirar a proteção, salvo com `--dry-run` | R, O, L, S | O volume do backup outra vez. `--yes` não substitui. |
| `--yes` | `-y` | flag | `false` | não | R, O, L, S | Confirma sem perguntar a mudança de notas e a proteção. Obrigatória nelas fora de um terminal interativo. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano, com o pedido, sem enviar nada. |

#### Saída

Texto com `✓`, o volume, a máquina do backup, a proteção e as notas depois da mudança. `data` traz `plan`, `changed`, `backup` (os campos de `backup list`) e `log`. Com `--dry-run`, `data` traz `dryRun: true`, `plan` (`connection`, `volume`, `vmid`, `node`, `backup`, `changes`, `unprotects`, `warning`, `method`, `path` e `params`) e `steps`. Cada item de `changes` tem `field`, `current` e `next`. Se o backup já está como pedido, a saída avisa com `•`, `changed` é `false` e nada é enviado.

#### Efeitos persistentes

Grava as notas ou a proteção no Proxmox e o registro da execução em `~/.setupvibe/logs/`. O pedido termina na hora, sem tarefa nem UPID. Com `--dry-run`, nada é enviado nem gravado.

#### Permissões

O token precisa de `Datastore.Allocate` no armazenamento. Também serve o par `VM.Backup` na máquina do backup e `Datastore.AllocateSpace` no armazenamento, que já é preciso para o backup aparecer na lista. A leitura pede `Datastore.Audit` e `Sys.Audit`. Na conexão local, o `pvesh` roda como root, direto ou por uma regra de `sudo` sem senha.

#### Recusas e exit codes

Sem `--notes` e sem `--protected`, ou `--protected` diferente de `true` e `false`: `USAGE` (2). Tirar a proteção sem `--confirm` com o mesmo volume: `USAGE` (2), também com `--yes` e num terminal interativo. Volume fora do formato `storage:caminho` ou o mesmo volume em mais de um nó: `USAGE` (2). Sem `--yes` fora de um terminal interativo: `USAGE` (2). Pergunta respondida com não ou Ctrl+C: `INTERRUPTED` (130). Backup ou armazenamento inexistente: `NOT_FOUND` (6). Armazenamento inativo: `NETWORK_OR_API` (5).

Nenhuma conexão cadastrada ou nome inexistente em `--connection`: `NOT_FOUND` (6). Com mais de uma conexão e sem `--connection`: `USAGE` (2), com os nomes disponíveis.

Token recusado, certificado não aceito, servidor inacessível, sem resposta em 10 segundos ou com resposta inesperada: `NETWORK_OR_API` (5). Token ou usuário sem permissão: `PERMISSION` (7). Segredo do token ausente no cofre: `CREDENTIALS` (4). Banco de estado ilegível: `CONFIG` (3).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Muda um backup por vez. Sem a proteção, o backup pode ser apagado, inclusive pela retenção de um agendamento na próxima execução. Para as notas dos próximos backups de um agendamento, use `--notes-template` em `proxmox backup job update`.

#### Exemplos

```bash
{{bin}} proxmox backup update local:backup/vzdump-qemu-100-2026_12_20-03_00_00.vma.zst --notes 'antes da troca de disco' --dry-run   # nota atual e nota nova
```

```bash
{{bin}} proxmox backup update local:backup/vzdump-qemu-100-2026_12_20-03_00_00.vma.zst --notes 'antes da troca de disco' --yes   # grava a nota
```

```bash
{{bin}} proxmox backup update local:backup/vzdump-qemu-100-2026_12_20-03_00_00.vma.zst --protected true --yes   # protege contra a remoção e a retenção
```

```bash
{{bin}} proxmox backup update local:backup/vzdump-qemu-100-2026_12_20-03_00_00.vma.zst --protected false --confirm local:backup/vzdump-qemu-100-2026_12_20-03_00_00.vma.zst   # tira a proteção com o volume repetido
```

```bash
{{bin}} proxmox backup update local:backup/vzdump-lxc-200-2026_12_19-03_00_00.tar.zst --connection casa --notes 'fechamento do mês' --protected true --yes --json   # nota e proteção, em JSON
```

### `{{bin}} proxmox backup remove`

Apaga um backup do armazenamento. Não há como desfazer. A máquina continua como está.

#### Sintaxe

```bash
{{bin}} proxmox backup remove <volume> --confirm <volume> [--connection <name>] [--timeout <seconds>] [--dry-run]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `volume` | – | texto | – | sim | R, O, L, S | Volume do backup, no formato `storage:caminho`, como aparece em `proxmox backup list`. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--timeout` `<seconds>` | – | inteiro de 1 a 99999 | `120` | não | R, O, L, S | Segundos de espera pela tarefa do Proxmox. |
| `--confirm` `<volume>` | – | texto | – | sim, salvo com `--dry-run` | R, O, L, S | O volume do backup outra vez. `--yes` não substitui. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano, com nó, estado e pedido, sem enviar nada. |

#### Saída

Texto com `✓`, o volume, a máquina do backup, o UPID e o fim da tarefa. `data` traz `plan`, `changed`, `removed: true`, `upid`, `exitStatus` e `log`. Com `--dry-run`, `data` traz `dryRun: true`, `plan` (`connection`, `volume`, `vmid`, `backup`, `node`, `warning`, `method`, `path` e `params`) e `steps`. O texto do plano mostra a máquina, a data, o tamanho e as notas.

#### Efeitos persistentes

Apaga o backup no Proxmox, libera o espaço dele e grava o registro da execução em `~/.setupvibe/logs/`. Com `--dry-run`, nada é enviado nem gravado.

#### Permissões

O token precisa de `VM.Backup` na máquina do backup e de `Datastore.AllocateSpace` no armazenamento, além de `Datastore.Audit` e `Sys.Audit` para ler a lista e acompanhar a tarefa. Na conexão local, o `pvesh` roda como root, direto ou por uma regra de `sudo` sem senha.

#### Recusas e exit codes

Sem `--confirm` com o mesmo volume: `USAGE` (2), também com `--yes` e num terminal interativo. Backup protegido, volume fora do formato `storage:caminho` ou o mesmo volume em mais de um nó: `USAGE` (2). Ctrl+C: `INTERRUPTED` (130). Backup ou armazenamento inexistente: `NOT_FOUND` (6). Armazenamento inativo: `NETWORK_OR_API` (5).

Tarefa que termina com erro no Proxmox: `NETWORK_OR_API` (5), com a mensagem e o UPID. Tempo de `--timeout` esgotado: `NETWORK_OR_API` (5), com o UPID, e a tarefa segue no Proxmox.

Nenhuma conexão cadastrada ou nome inexistente em `--connection`: `NOT_FOUND` (6). Com mais de uma conexão e sem `--connection`: `USAGE` (2), com os nomes disponíveis.

Token recusado, certificado não aceito, servidor inacessível, sem resposta em 10 segundos ou com resposta inesperada: `NETWORK_OR_API` (5). Token ou usuário sem permissão: `PERMISSION` (7). Segredo do token ausente no cofre: `CREDENTIALS` (4). Banco de estado ilegível: `CONFIG` (3).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Apaga um backup por vez. Para apagar um protegido, tire antes a proteção com `proxmox backup update <volume> --protected false --confirm <volume>`. Quando dois nós têm um backup com o mesmo volume, escolha pelo Proxmox qual apagar.

#### Exemplos

```bash
{{bin}} proxmox backup remove local:backup/vzdump-qemu-100-2026_12_20-03_00_00.vma.zst --dry-run   # plano sem apagar
```

```bash
{{bin}} proxmox backup remove local:backup/vzdump-qemu-100-2026_12_20-03_00_00.vma.zst --confirm local:backup/vzdump-qemu-100-2026_12_20-03_00_00.vma.zst   # apaga com o volume repetido
```

```bash
{{bin}} proxmox backup remove local:backup/vzdump-lxc-200-2026_12_19-03_00_00.tar.zst --connection casa --confirm local:backup/vzdump-lxc-200-2026_12_19-03_00_00.tar.zst   # escolhe a conexão
```

```bash
{{bin}} proxmox backup remove local:backup/vzdump-lxc-200-2026_12_19-03_00_00.tar.zst --dry-run --json   # plano em JSON
```

```bash
{{bin}} proxmox backup remove local:backup/vzdump-qemu-100-2026_12_20-03_00_00.vma.zst --timeout 600 --confirm local:backup/vzdump-qemu-100-2026_12_20-03_00_00.vma.zst --json   # espera até dez minutos e devolve JSON
```

### `{{bin}} proxmox backup restore`

Restaura um backup. Por padrão, cria uma máquina com o próximo ID livre e endereços MAC novos, e a original não muda. Com `--force`, substitui uma máquina desligada, que perde os discos atuais.

#### Sintaxe

```bash
{{bin}} proxmox backup restore <volume> [--connection <name>] [--vmid <vmid>] [--storage <storage>] [--force --confirm <vmid>] [--timeout <seconds>] [--yes] [--dry-run]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `volume` | – | texto | – | sim | R, O, L, S | Volume do backup, no formato `storage:caminho`, como aparece em `proxmox backup list`. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--vmid` `<vmid>` | – | inteiro de 100 a 999999999 | próximo ID livre | não | R, O, L, S | Número da máquina restaurada. Obrigatória com `--force`. |
| `--storage` `<storage>` | – | texto | o do backup para VM; o Proxmox escolhe para contêiner | não | R, O, L, S | Armazenamento dos discos. Informe para um contêiner, porque o padrão do Proxmox pode não aceitar discos dele. |
| `--force` | – | flag | `false` | não | R, O, L, S | Substitui a máquina desligada que tem o ID. Os discos atuais dela são apagados. |
| `--timeout` `<seconds>` | – | inteiro de 1 a 99999 | `1800` | não | R, O, L, S | Segundos de espera pela tarefa do Proxmox. |
| `--confirm` `<vmid>` | – | texto | – | com `--force`, salvo com `--dry-run` | R, O, L, S | O número da máquina outra vez. `--yes` não substitui. |
| `--yes` | `-y` | flag | `false` | não | R, O, L, S | Confirma sem perguntar a restauração sem `--force`. Obrigatória nela fora de um terminal interativo. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano, com nó, estado e pedido, sem enviar nada. |

#### Saída

Texto com `✓`, o volume, a máquina restaurada com o nó e o estado, o UPID e o fim da tarefa. `data` traz `plan`, `changed`, `upid`, `exitStatus`, `guest` (`vmid`, `name`, `type`, `node` e `status`) e `log`. Com `--dry-run`, `data` traz `dryRun: true`, `plan` (`connection`, `volume`, `backup`, `vmid`, `type`, `node`, `storage`, `replaces`, `unique`, `warning`, `method`, `path` e `params`) e `steps`. `replaces` traz a máquina substituída, ou `null`, e `unique` diz se os endereços MAC são novos.

#### Efeitos persistentes

Cria uma máquina no Proxmox ou, com `--force`, troca os discos e a configuração da que tem o ID, e grava o registro da execução em `~/.setupvibe/logs/`. O backup fica. Com `--dry-run`, nada é enviado nem gravado, e o ID do plano não fica reservado.

#### Permissões

O token precisa de `VM.Allocate` no ID de destino, `VM.Backup` na máquina do backup e `Datastore.AllocateSpace` nos armazenamentos do backup e dos discos, além de `VM.Audit`, `Datastore.Audit` e `Sys.Audit`. A partir do Proxmox VE 8, precisa também de `SDN.Use` na rede da máquina. Na conexão local, o `pvesh` roda como root, direto ou por uma regra de `sudo` sem senha.

#### Recusas e exit codes

ID inválido, ID em uso sem `--force`, `--force` sem `--vmid`, ou backup de VM sobre contêiner e o inverso: `USAGE` (2). Máquina de destino que não está desligada: `USAGE` (2). `--force` sem `--confirm` com o mesmo número: `USAGE` (2), também com `--yes`. Backup sem tipo conhecido, o mesmo volume em mais de um nó, backup local de outro nó com `--force` ou armazenamento que não aceita os discos: `USAGE` (2). Sem `--yes` fora de um terminal interativo: `USAGE` (2). Pergunta respondida com não ou Ctrl+C: `INTERRUPTED` (130). Backup ou armazenamento inexistente: `NOT_FOUND` (6). Nó offline ou armazenamento inativo: `NETWORK_OR_API` (5).

Tarefa que termina com erro no Proxmox: `NETWORK_OR_API` (5), com a mensagem e o UPID. Tempo de `--timeout` esgotado: `NETWORK_OR_API` (5), com o UPID, e a restauração continua no Proxmox. Acompanhe a tarefa lá antes de repetir, para não criar duas máquinas.

Nenhuma conexão cadastrada ou nome inexistente em `--connection`: `NOT_FOUND` (6). Com mais de uma conexão e sem `--connection`: `USAGE` (2), com os nomes disponíveis.

Token recusado, certificado não aceito, servidor inacessível, sem resposta em 10 segundos ou com resposta inesperada: `NETWORK_OR_API` (5). Token ou usuário sem permissão: `PERMISSION` (7). Segredo do token ausente no cofre: `CREDENTIALS` (4). Banco de estado ilegível: `CONFIG` (3).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

A máquina nova fica no nó em que o backup foi lido e traz a configuração guardada, inclusive um IP fixo: confira a rede antes de ligar as duas. O comando não restaura arquivos avulsos. Quem confirma no terminal recebe o ID mostrado no plano. Com `--yes` e sem `--vmid`, o próximo ID livre é lido de novo na hora do pedido.

#### Exemplos

```bash
{{bin}} proxmox backup restore local:backup/vzdump-qemu-100-2026_12_20-03_00_00.vma.zst --dry-run   # plano com o próximo ID livre
```

```bash
{{bin}} proxmox backup restore local:backup/vzdump-qemu-100-2026_12_20-03_00_00.vma.zst --storage local-lvm --yes   # cria uma VM nova
```

```bash
{{bin}} proxmox backup restore local:backup/vzdump-lxc-200-2026_12_19-03_00_00.tar.zst --vmid 210 --storage local-lvm --yes   # cria um contêiner com o ID escolhido
```

```bash
{{bin}} proxmox backup restore local:backup/vzdump-qemu-100-2026_12_20-03_00_00.vma.zst --vmid 100 --force --dry-run   # plano com o que se perde
```

```bash
{{bin}} proxmox backup restore local:backup/vzdump-qemu-100-2026_12_20-03_00_00.vma.zst --vmid 100 --force --confirm 100 --json   # substitui a VM desligada e devolve JSON
```

### `{{bin}} proxmox backup job`

Reúne os agendamentos de backup do cluster: `list`, `show`, `create`, `update`, `run` e `remove`. O agendamento fica no Proxmox, que faz os backups no horário marcado mesmo com o SetupVibe fechado.

#### Sintaxe

```bash
{{bin}} proxmox backup job <subcommand> [options]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

Nenhuma.

#### Saída

Sem subcommand, a ajuda do grupo com a lista de subcommands.

#### Efeitos persistentes

Nenhum. Cada subcommand descreve o que grava.

#### Permissões

Nenhuma para ver a ajuda. As permissões do token e do `pvesh` estão em cada subcommand.

#### Recusas e exit codes

Sem subcommand, imprime a ajuda do grupo e sai com `USAGE` (2).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Não muda a retenção padrão do armazenamento e não configura os avisos por e-mail. Para isso, use o Proxmox.

#### Exemplos

```bash
{{bin}} proxmox backup job list   # todos os agendamentos
```

```bash
{{bin}} proxmox backup job show backup-1a2b3c4d-5e6f   # um agendamento e as máquinas dele
```

```bash
{{bin}} proxmox backup job create --schedule daily --storage pbs --all --dry-run   # plano para criar
```

```bash
{{bin}} proxmox backup job run backup-1a2b3c4d-5e6f --dry-run   # plano para rodar agora
```

```bash
{{bin}} proxmox backup job remove backup-1a2b3c4d-5e6f --dry-run   # plano para apagar
```

### `{{bin}} proxmox backup job list`

Lista os agendamentos de backup do cluster, com o horário, as máquinas, a retenção e a próxima execução.

#### Sintaxe

```bash
{{bin}} proxmox backup job list [--connection <name>] [--json]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |

#### Saída

Tabela com `ID`, `SCHEDULE`, `STATE` (`on` ou `off`), `STORAGE`, `GUESTS`, `NODE`, `MODE`, `COMPRESSION`, `RETENTION`, `NEXT RUN` e `COMMENT`, ou o aviso de que ainda não há agendamento. `data` traz `connection` e `jobs`, cada um com `id`, `schedule`, `enabled`, `storage`, `selection`, `node`, `mode`, `compress`, `retention`, `notesTemplate`, `comment` e `nextRun` em UTC. `selection` tem `kind` (`vmid`, `all` ou `pool`) e, conforme o tipo, `vmids`, `exclude` ou `pool`. `retention` tem `keepAll`, `keepLast`, `keepHourly`, `keepDaily`, `keepWeekly`, `keepMonthly` e `keepYearly`, ou é `null` quando vale a do armazenamento.

#### Efeitos persistentes

Nenhum. O comando só lê o servidor.

#### Permissões

Na conexão por API, o token precisa de `Sys.Audit` em `/`, o caminho raiz das permissões. Na conexão local, o `pvesh` roda como root, direto ou por uma regra de `sudo` sem senha.

#### Recusas e exit codes

Nenhuma conexão cadastrada ou nome inexistente em `--connection`: `NOT_FOUND` (6). Com mais de uma conexão e sem `--connection`: `USAGE` (2), com os nomes disponíveis.

Token recusado, certificado não aceito, servidor inacessível, sem resposta em 10 segundos ou com resposta inesperada: `NETWORK_OR_API` (5). Token ou usuário sem permissão: `PERMISSION` (7). Segredo do token ausente no cofre: `CREDENTIALS` (4). Banco de estado ilegível: `CONFIG` (3).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Um agendamento desligado aparece com `off` e sem próxima execução. O horário segue o relógio do servidor, e `NEXT RUN` sai em UTC.

#### Exemplos

```bash
{{bin}} proxmox backup job list   # todos os agendamentos
```

```bash
{{bin}} proxmox backup job list --connection casa   # escolhe o servidor
```

```bash
{{bin}} proxmox backup job list --json   # envelope JSON
```

```bash
{{bin}} proxmox backup job list --json | jq -r '.data.jobs[] | select(.enabled | not) | .id'   # só os desligados
```

```bash
{{bin}} proxmox backup job list --json | jq -r '.data.jobs[] | [.id, .nextRun] | @tsv'   # próxima execução de cada um
```

### `{{bin}} proxmox backup job show`

Mostra um agendamento de backup e as VMs e os contêineres que ele cobre hoje.

#### Sintaxe

```bash
{{bin}} proxmox backup job show <id> [--connection <name>] [--json]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | – | texto | – | sim | R, O, L, S | ID do agendamento, como aparece em `proxmox backup job list`. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |

#### Saída

Uma linha por campo: estado, horário, armazenamento, seleção, máquinas com número e nome, nó, modo, compressão, retenção, notas, comentário e próxima execução. `data` traz `connection` e `job`, com os campos de `backup job list` e `guests`. Cada máquina tem `vmid`, `name`, `type` (`vm` ou `lxc`) e `node`. Uma máquina da lista que já foi apagada vem com `name`, `type` e `node` em `null`.

#### Efeitos persistentes

Nenhum. O comando só lê o servidor.

#### Permissões

Na conexão por API, o token precisa de `Sys.Audit` em `/`, o caminho raiz das permissões, e de `VM.Audit` nas máquinas. Num agendamento por pool, precisa também de `Pool.Audit` no pool. Na conexão local, o `pvesh` roda como root, direto ou por uma regra de `sudo` sem senha.

#### Recusas e exit codes

ID num formato impossível: `USAGE` (2). Agendamento inexistente: `NOT_FOUND` (6).

Nenhuma conexão cadastrada ou nome inexistente em `--connection`: `NOT_FOUND` (6). Com mais de uma conexão e sem `--connection`: `USAGE` (2), com os nomes disponíveis.

Token recusado, certificado não aceito, servidor inacessível, sem resposta em 10 segundos ou com resposta inesperada: `NETWORK_OR_API` (5). Token ou usuário sem permissão: `PERMISSION` (7). Segredo do token ausente no cofre: `CREDENTIALS` (4). Banco de estado ilegível: `CONFIG` (3).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Num agendamento preso a um nó, as máquinas dos outros nós não aparecem, porque ficam fora do backup. Um pool vazio ou apagado aparece sem máquinas.

#### Exemplos

```bash
{{bin}} proxmox backup job show backup-1a2b3c4d-5e6f   # campos e máquinas
```

```bash
{{bin}} proxmox backup job show backup-1a2b3c4d-5e6f --connection casa   # escolhe o servidor
```

```bash
{{bin}} proxmox backup job show backup-1a2b3c4d-5e6f --json   # envelope JSON
```

```bash
{{bin}} proxmox backup job show backup-1a2b3c4d-5e6f --json | jq -r '.data.job.guests[].vmid'   # números das máquinas cobertas
```

```bash
{{bin}} proxmox backup job show backup-9f8e7d6c-5b4a --json | jq '.data.job.retention'   # retenção de outro agendamento
```

### `{{bin}} proxmox backup job create`

Cria um agendamento de backup. O Proxmox passa a copiar as máquinas escolhidas no horário marcado e apaga os backups que passam da retenção, menos os protegidos.

#### Sintaxe

```bash
{{bin}} proxmox backup job create --schedule <event> --storage <storage> (--vmid <vmids> | --all [--exclude <vmids>] | --pool <pool>) [--connection <name>] [--node <node>] [--mode snapshot|suspend|stop] [--compress zstd|gzip|lzo|none] [--keep-all | --keep-last <n> --keep-hourly <n> --keep-daily <n> --keep-weekly <n> --keep-monthly <n> --keep-yearly <n>] [--notes-template <text>] [--comment <text>] [--disabled] [--yes] [--dry-run]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--schedule` `<event>` | – | texto | – | sim | R, O, L, S | Quando roda, no formato de calendário do Proxmox e no relógio do servidor: `'mon..fri 02:00'`, `'sat 03:00'`, `daily`. |
| `--storage` `<storage>` | – | texto | – | sim | R, O, L, S | Armazenamento dos backups. Precisa aceitar backups. |
| `--vmid` `<vmids>` | – | IDs separados por vírgula | – | uma entre `--vmid`, `--all` e `--pool` | R, O, L, S | Copia só estas máquinas. |
| `--all` | – | flag | `false` | uma entre `--vmid`, `--all` e `--pool` | R, O, L, S | Copia todas as máquinas, inclusive as criadas depois. |
| `--exclude` `<vmids>` | – | IDs separados por vírgula | – | não | R, O, L, S | Exceções de `--all`. |
| `--pool` `<pool>` | – | texto | – | uma entre `--vmid`, `--all` e `--pool` | R, O, L, S | Copia as máquinas que estiverem neste pool do Proxmox. |
| `--node` `<node>` | – | texto | qualquer nó | não | R, O, L, S | Roda só neste nó. As máquinas dos outros nós ficam de fora. |
| `--mode` `<mode>` | – | `snapshot`, `suspend`, `stop` | `snapshot` | não | R, O, L, S | `snapshot` copia sem parar a máquina, `suspend` a congela por um tempo e `stop` a deixa desligada durante a cópia. |
| `--compress` `<type>` | – | `zstd`, `gzip`, `lzo`, `none` | `zstd` | não | R, O, L, S | Compressão. Não vale num Proxmox Backup Server, que comprime por conta própria. |
| `--keep-last` `<n>` | – | inteiro a partir de 0 | – | não | R, O, L, S | Guarda os `n` backups mais novos de cada máquina. |
| `--keep-hourly` `<n>` | – | inteiro a partir de 0 | – | não | R, O, L, S | Guarda o backup mais novo de cada uma das `n` horas mais recentes com backup. |
| `--keep-daily` `<n>` | – | inteiro a partir de 0 | – | não | R, O, L, S | Guarda o backup mais novo de cada um dos `n` dias mais recentes com backup. |
| `--keep-weekly` `<n>` | – | inteiro a partir de 0 | – | não | R, O, L, S | Guarda o backup mais novo de cada uma das `n` semanas mais recentes com backup. |
| `--keep-monthly` `<n>` | – | inteiro a partir de 0 | – | não | R, O, L, S | Guarda o backup mais novo de cada um dos `n` meses mais recentes com backup. |
| `--keep-yearly` `<n>` | – | inteiro a partir de 0 | – | não | R, O, L, S | Guarda o backup mais novo de cada um dos `n` anos mais recentes com backup. |
| `--keep-all` | – | flag | `false` | não | R, O, L, S | Guarda todos os backups. Não combina com as outras regras `--keep-*`. |
| `--notes-template` `<text>` | – | texto | – | não | R, O, L, S | Notas de cada backup. O Proxmox preenche `{{guestname}}`, `{{node}}` e `{{vmid}}`. |
| `--comment` `<text>` | – | texto | – | não | R, O, L, S | Texto guardado com o agendamento. |
| `--disabled` | – | flag | `false` | não | R, O, L, S | Cria o agendamento desligado. Ele fica guardado e não roda. |
| `--yes` | `-y` | flag | `false` | não | R, O, L, S | Confirma a ação sem perguntar. Obrigatória fora de um terminal interativo. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano, com o pedido, sem enviar nada. |

#### Saída

Texto com `✓`, o ID do agendamento, o horário e a próxima execução. `data` traz `plan`, `changed`, `id`, `job` (os campos de `backup job list`, ou `null` se não deu para lê-lo de volta) e `log`. Com `--dry-run`, `data` traz `dryRun: true`, `plan` (`connection`, `schedule`, `enabled`, `storage`, `selection`, `guests`, `node`, `mode`, `compress`, `compressNote`, `retention`, `notesTemplate`, `comment`, `warning`, `method`, `path` e `params`) e `steps`. `guests` traz as máquinas cobertas hoje. O ID só existe depois da criação.

#### Efeitos persistentes

Cria o agendamento no Proxmox e grava o registro da execução em `~/.setupvibe/logs/`. Nenhum backup é feito na hora. A cada execução, o Proxmox apaga os backups além da retenção, menos os protegidos. Sem nenhuma opção `--keep-*`, vale a retenção do armazenamento. Com `--dry-run`, nada é enviado nem gravado.

#### Permissões

O token precisa de `Sys.Modify` em `/`, o caminho raiz das permissões, e de `Datastore.Allocate` no armazenamento dos backups. Para ler as máquinas, os nós, o armazenamento e o agendamento criado, precisa de `VM.Audit`, `Datastore.Audit` e `Sys.Audit`. Com `--pool`, precisa também de `Pool.Audit` e `VM.Backup` no pool. Na conexão local, o `pvesh` roda como root, direto ou por uma regra de `sudo` sem senha.

#### Recusas e exit codes

Falta de `--schedule`, de `--storage` ou da escolha das máquinas: `USAGE` (2). Mais de uma forma de escolher, `--exclude` sem `--all`, ID inválido, modo ou compressão fora da lista, retenção que não é um inteiro a partir de 0, `--keep-all` com outra regra ou armazenamento que não aceita backups: `USAGE` (2). Sem `--yes` fora de um terminal interativo: `USAGE` (2). Pergunta respondida com não ou Ctrl+C: `INTERRUPTED` (130). Máquina, armazenamento ou nó inexistente: `NOT_FOUND` (6).

Horário que o Proxmox não aceita: `NETWORK_OR_API` (5), com a mensagem dele. O plano não confere o horário.

Nenhuma conexão cadastrada ou nome inexistente em `--connection`: `NOT_FOUND` (6). Com mais de uma conexão e sem `--connection`: `USAGE` (2), com os nomes disponíveis.

Token recusado, certificado não aceito, servidor inacessível, sem resposta em 10 segundos ou com resposta inesperada: `NETWORK_OR_API` (5). Token ou usuário sem permissão: `PERMISSION` (7). Segredo do token ausente no cofre: `CREDENTIALS` (4). Banco de estado ilegível: `CONFIG` (3).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Todas as regras em `0` guardam todos os backups. Um pool vazio ou inexistente passa no plano com o aviso de que hoje nenhuma máquina é coberta. O armazenamento e o nó não são conferidos de novo a cada execução: a falha de um backup agendado aparece nas tarefas do Proxmox.

#### Exemplos

```bash
{{bin}} proxmox backup job create --schedule 'mon..fri 02:00' --storage pbs --vmid 100,200 --dry-run   # plano para duas máquinas
```

```bash
{{bin}} proxmox backup job create --schedule daily --storage local --all --exclude 200 --keep-daily 7 --keep-weekly 4 --yes   # todas, menos uma, com retenção
```

```bash
{{bin}} proxmox backup job create --schedule 'sat 03:00' --storage pbs --pool producao --keep-all --yes   # as máquinas de um pool, sem apagar nada
```

```bash
{{bin}} proxmox backup job create --schedule 'sun 01:00' --storage local --vmid 200 --node pve2 --mode stop --compress gzip --keep-last 3 --yes   # contêiner desligado durante a cópia
```

```bash
{{bin}} proxmox backup job create --connection casa --schedule 'mon..fri 02:00' --storage pbs --vmid 100 --notes-template '{{guestname}}' --comment noturno --disabled --yes --json   # criado desligado, em JSON
```

### `{{bin}} proxmox backup job update`

Altera um agendamento de backup, ou o liga e desliga. Só o que mudou é enviado, e o plano mostra o valor atual e o novo.

#### Sintaxe

```bash
{{bin}} proxmox backup job update <id> [--connection <name>] [--schedule <event>] [--storage <storage>] [--vmid <vmids> | --all [--exclude <vmids>] | --pool <pool>] [--node <node>] [--mode snapshot|suspend|stop] [--compress zstd|gzip|lzo|none] [--keep-all | --keep-last <n> --keep-hourly <n> --keep-daily <n> --keep-weekly <n> --keep-monthly <n> --keep-yearly <n>] [--notes-template <text>] [--comment <text>] [--enable | --disable] [--clear <options>] [--yes] [--dry-run]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | – | texto | – | sim | R, O, L, S | ID do agendamento, como aparece em `proxmox backup job list`. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--schedule` `<event>` | – | texto | – | não | R, O, L, S | Quando roda, no formato de calendário do Proxmox e no relógio do servidor: `'mon..fri 02:00'`, `'sat 03:00'`, `daily`. |
| `--storage` `<storage>` | – | texto | – | não | R, O, L, S | Armazenamento dos backups. Precisa aceitar backups. |
| `--vmid` `<vmids>` | – | IDs separados por vírgula | – | não | R, O, L, S | Passa a copiar só estas máquinas, no lugar da seleção atual. |
| `--all` | – | flag | `false` | não | R, O, L, S | Passa a copiar todas as máquinas, inclusive as criadas depois. |
| `--exclude` `<vmids>` | – | IDs separados por vírgula | – | não | R, O, L, S | Exceções de `--all`. Vale sozinha quando o agendamento já copia todas. |
| `--pool` `<pool>` | – | texto | – | não | R, O, L, S | Passa a copiar as máquinas deste pool do Proxmox. |
| `--node` `<node>` | – | texto | – | não | R, O, L, S | Roda só neste nó. As máquinas dos outros nós ficam de fora. |
| `--mode` `<mode>` | – | `snapshot`, `suspend`, `stop` | – | não | R, O, L, S | `snapshot` copia sem parar a máquina, `suspend` a congela por um tempo e `stop` a deixa desligada durante a cópia. |
| `--compress` `<type>` | – | `zstd`, `gzip`, `lzo`, `none` | – | não | R, O, L, S | Compressão. Não vale num Proxmox Backup Server, que comprime por conta própria. |
| `--keep-last` `<n>` | – | inteiro a partir de 0 | – | não | R, O, L, S | Guarda os `n` backups mais novos de cada máquina. |
| `--keep-hourly` `<n>` | – | inteiro a partir de 0 | – | não | R, O, L, S | Guarda o backup mais novo de cada uma das `n` horas mais recentes com backup. |
| `--keep-daily` `<n>` | – | inteiro a partir de 0 | – | não | R, O, L, S | Guarda o backup mais novo de cada um dos `n` dias mais recentes com backup. |
| `--keep-weekly` `<n>` | – | inteiro a partir de 0 | – | não | R, O, L, S | Guarda o backup mais novo de cada uma das `n` semanas mais recentes com backup. |
| `--keep-monthly` `<n>` | – | inteiro a partir de 0 | – | não | R, O, L, S | Guarda o backup mais novo de cada um dos `n` meses mais recentes com backup. |
| `--keep-yearly` `<n>` | – | inteiro a partir de 0 | – | não | R, O, L, S | Guarda o backup mais novo de cada um dos `n` anos mais recentes com backup. |
| `--keep-all` | – | flag | `false` | não | R, O, L, S | Guarda todos os backups. Não combina com as outras regras `--keep-*`. |
| `--notes-template` `<text>` | – | texto | – | não | R, O, L, S | Notas de cada backup. O Proxmox preenche `{{guestname}}`, `{{node}}` e `{{vmid}}`. |
| `--comment` `<text>` | – | texto | – | não | R, O, L, S | Texto guardado com o agendamento. |
| `--enable` | – | flag | `false` | não | R, O, L, S | Liga o agendamento. |
| `--disable` | – | flag | `false` | não | R, O, L, S | Desliga o agendamento. As máquinas dele ficam sem este backup automático. |
| `--clear` `<options>` | – | `retention`, `comment`, `notes-template`, `node`, separados por vírgula | – | não | R, O, L, S | Tira estas opções do agendamento. Ao tirar `retention`, volta a valer a retenção do armazenamento. |
| `--yes` | `-y` | flag | `false` | não | R, O, L, S | Confirma a ação sem perguntar. Obrigatória fora de um terminal interativo. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano, com o pedido, sem enviar nada. |

#### Saída

Texto com `✓`, o ID e cada campo mudado, com o valor anterior e o novo. `data` traz `plan`, `changed`, `id`, `job` (o agendamento depois da mudança, ou `null` se não deu para lê-lo de volta) e `log`. Com `--dry-run`, `data` traz `dryRun: true`, `plan` (`connection`, `id`, `job`, `changes`, `guests`, `compressNote`, `warning`, `method`, `path` e `params`) e `steps`. Cada item de `changes` tem `field`, `current` e `next`. Se o agendamento já está como pedido, a saída avisa com `•`, `changed` é `false` e nada é enviado.

#### Efeitos persistentes

Altera o agendamento no Proxmox e grava o registro da execução em `~/.setupvibe/logs/`. Os backups já feitos ficam, mas uma retenção menor apaga os que passam dela na próxima execução, menos os protegidos. Com `--dry-run`, nada é enviado nem gravado.

#### Permissões

O token precisa de `Sys.Modify` em `/`, o caminho raiz das permissões, e de `Datastore.Allocate` no armazenamento do agendamento, tanto no atual quanto no novo. Para ler o agendamento, as máquinas, os nós e o armazenamento, precisa de `Sys.Audit`, `VM.Audit` e `Datastore.Audit`. Com `--pool`, precisa também de `Pool.Audit` e `VM.Backup` no pool. Na conexão local, o `pvesh` roda como root, direto ou por uma regra de `sudo` sem senha.

#### Recusas e exit codes

Nenhuma opção de mudança, `--enable` com `--disable`, nome desconhecido em `--clear`, ou `--clear` com a opção que define o mesmo campo: `USAGE` (2). Valem também as recusas de `proxmox backup job create` para máquinas, modo, compressão, retenção e armazenamento: `USAGE` (2). Sem `--yes` fora de um terminal interativo: `USAGE` (2). Pergunta respondida com não ou Ctrl+C: `INTERRUPTED` (130). Agendamento, máquina, armazenamento ou nó inexistente: `NOT_FOUND` (6).

Horário que o Proxmox não aceita: `NETWORK_OR_API` (5), com a mensagem dele. O agendamento continua como estava.

Nenhuma conexão cadastrada ou nome inexistente em `--connection`: `NOT_FOUND` (6). Com mais de uma conexão e sem `--connection`: `USAGE` (2), com os nomes disponíveis.

Token recusado, certificado não aceito, servidor inacessível, sem resposta em 10 segundos ou com resposta inesperada: `NETWORK_OR_API` (5). Token ou usuário sem permissão: `PERMISSION` (7). Segredo do token ausente no cofre: `CREDENTIALS` (4). Banco de estado ilegível: `CONFIG` (3).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Uma opção `--keep-*` muda só aquela regra e mantém as outras. Para tirar uma regra, passe `0`; para tirar todas, use `--clear retention`. Outra forma de escolher as máquinas substitui a atual. O ID não muda.

#### Exemplos

```bash
{{bin}} proxmox backup job update backup-1a2b3c4d-5e6f --schedule daily --dry-run   # horário atual e horário novo
```

```bash
{{bin}} proxmox backup job update backup-1a2b3c4d-5e6f --disable --yes   # desliga sem apagar
```

```bash
{{bin}} proxmox backup job update backup-1a2b3c4d-5e6f --enable --yes   # liga de novo
```

```bash
{{bin}} proxmox backup job update backup-1a2b3c4d-5e6f --keep-daily 14 --keep-weekly 0 --yes   # muda uma regra e tira outra
```

```bash
{{bin}} proxmox backup job update backup-1a2b3c4d-5e6f --connection casa --all --exclude 200 --clear comment,node --yes --json   # troca a seleção e limpa dois campos
```

### `{{bin}} proxmox backup job run`

Faz agora os backups de um agendamento, com as máquinas e as opções dele. Cada nó faz a sua parte, um depois do outro. O horário do agendamento continua o mesmo.

#### Sintaxe

```bash
{{bin}} proxmox backup job run <id> [--connection <name>] [--node <node>] [--timeout <seconds>] [--yes] [--dry-run]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | – | texto | – | sim | R, O, L, S | ID do agendamento, como aparece em `proxmox backup job list`. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--node` `<node>` | – | texto | – | não | R, O, L, S | Roda só neste nó. |
| `--timeout` `<seconds>` | – | inteiro de 1 a 99999 | `14400` | não | R, O, L, S | Segundos de espera pela tarefa do Proxmox em cada nó. |
| `--yes` | `-y` | flag | `false` | não | R, O, L, S | Confirma a ação sem perguntar. Obrigatória fora de um terminal interativo. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano, com as máquinas de cada nó, sem enviar nada. |

#### Saída

Texto com o resultado de cada nó. `data` traz `plan`, `changed`, `failed` (quantos nós falharam), `runs` e `log`. Cada item de `runs` tem `node`, `vmids`, `upid`, `ok`, `message` e `errorKind`. Com `--dry-run`, `data` traz `dryRun: true`, `plan` (`connection`, `id`, `job`, `storage`, `mode`, `compress`, `retention`, `notesTemplate`, `options`, `runs`, `disabled`, `offlineNodes`, `prunes` e `warning`) e `steps`. No plano, cada item de `runs` tem o nó, as máquinas e o pedido.

#### Efeitos persistentes

Cria um backup de cada máquina no armazenamento do agendamento e grava o registro da execução em `~/.setupvibe/logs/`. Se o agendamento tem retenção, o Proxmox apaga os backups que passam dela, menos os protegidos. No modo `stop`, cada máquina é desligada durante a cópia. Com `--dry-run`, nada é enviado nem gravado.

#### Permissões

O token precisa de `VM.Backup` em cada máquina e de `Datastore.AllocateSpace` no armazenamento, além de `VM.Audit`, `Datastore.Audit` e `Sys.Audit` para ler. Um agendamento com retenção própria pede também `Datastore.Allocate` no armazenamento. Um agendamento por pool pede `Pool.Audit` no pool. Um com limite de banda, prioridade de disco ou ajuste de desempenho, definidos no Proxmox, pede `Sys.Modify` em `/`. Na conexão local, o `pvesh` roda como root, direto ou por uma regra de `sudo` sem senha.

#### Recusas e exit codes

ID num formato impossível, valor inválido, nenhuma máquina do agendamento em `--node` ou armazenamento que não aceita backups: `USAGE` (2). Sem `--yes` fora de um terminal interativo: `USAGE` (2). Pergunta respondida com não ou Ctrl+C: `INTERRUPTED` (130). Agendamento, nó ou armazenamento inexistente, ou agendamento sem nenhuma máquina que ainda exista: `NOT_FOUND` (6). Todos os nós offline ou armazenamento inativo num deles: `NETWORK_OR_API` (5), antes de começar.

Um nó que falha não para os seguintes. O comando termina com o código da primeira falha, `NETWORK_OR_API` (5) ou `PERMISSION` (7), e `data.runs` diz o que aconteceu em cada nó. Depois de `--timeout`, o backup daquele nó continua no Proxmox: acompanhe a tarefa pelo UPID antes de repetir.

Nenhuma conexão cadastrada ou nome inexistente em `--connection`: `NOT_FOUND` (6). Com mais de uma conexão e sem `--connection`: `USAGE` (2), com os nomes disponíveis.

Token recusado, certificado não aceito, servidor inacessível, sem resposta em 10 segundos ou com resposta inesperada: `NETWORK_OR_API` (5). Token ou usuário sem permissão: `PERMISSION` (7). Segredo do token ausente no cofre: `CREDENTIALS` (4). Banco de estado ilegível: `CONFIG` (3).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Rodar um agendamento desligado não o liga. Máquinas de um nó offline e as que não existem mais ficam de fora, e o plano avisa. Para copiar uma máquina só, use `proxmox backup create`.

#### Exemplos

```bash
{{bin}} proxmox backup job run backup-1a2b3c4d-5e6f --dry-run   # plano, com as máquinas de cada nó
```

```bash
{{bin}} proxmox backup job run backup-1a2b3c4d-5e6f --yes   # roda em todos os nós
```

```bash
{{bin}} proxmox backup job run backup-1a2b3c4d-5e6f --node pve1 --yes   # roda só no nó pve1
```

```bash
{{bin}} proxmox backup job run backup-1a2b3c4d-5e6f --timeout 28800 --connection casa --yes   # espera até oito horas por nó
```

```bash
{{bin}} proxmox backup job run backup-1a2b3c4d-5e6f --yes --json | jq '.data.runs'   # resultado de cada nó, em JSON
```

### `{{bin}} proxmox backup job remove`

Apaga um agendamento de backup. Os backups já feitos ficam. Para só interromper, desligue com `proxmox backup job update <id> --disable`.

#### Sintaxe

```bash
{{bin}} proxmox backup job remove <id> --confirm <id> [--connection <name>] [--dry-run]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | – | texto | – | sim | R, O, L, S | ID do agendamento, como aparece em `proxmox backup job list`. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--confirm` `<id>` | – | texto | – | sim, salvo com `--dry-run` | R, O, L, S | O ID do agendamento outra vez. `--yes` não substitui. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano, com o pedido, sem enviar nada. |

#### Saída

Texto com `✓`, o ID e o aviso de que os backups já feitos são mantidos. `data` traz `plan`, `changed`, `removed: true`, `id`, `confirmed` e `log`. `confirmed` diz se a lista foi lida de novo sem o agendamento. Com `--dry-run`, `data` traz `dryRun: true`, `plan` (`connection`, `id`, `job`, `warning`, `method`, `path` e `params`) e `steps`. O texto do plano mostra o horário e as máquinas que ficam sem este backup automático.

#### Efeitos persistentes

Apaga o agendamento no Proxmox e grava o registro da execução em `~/.setupvibe/logs/`. As máquinas e os backups já feitos não mudam. Com `--dry-run`, nada é enviado nem gravado.

#### Permissões

O token precisa de `Sys.Modify` em `/`, o caminho raiz das permissões, e de `Sys.Audit` e `VM.Audit` para ler o agendamento e as máquinas. Num agendamento por pool, precisa também de `Pool.Audit` no pool. Na conexão local, o `pvesh` roda como root, direto ou por uma regra de `sudo` sem senha.

#### Recusas e exit codes

Sem `--confirm` com o mesmo ID: `USAGE` (2), também com `--yes` e num terminal interativo. ID num formato impossível: `USAGE` (2). Ctrl+C: `INTERRUPTED` (130). Agendamento inexistente: `NOT_FOUND` (6). Agendamento que continua na lista depois do pedido: `NETWORK_OR_API` (5).

Nenhuma conexão cadastrada ou nome inexistente em `--connection`: `NOT_FOUND` (6). Com mais de uma conexão e sem `--connection`: `USAGE` (2), com os nomes disponíveis.

Token recusado, certificado não aceito, servidor inacessível, sem resposta em 10 segundos ou com resposta inesperada: `NETWORK_OR_API` (5). Token ou usuário sem permissão: `PERMISSION` (7). Segredo do token ausente no cofre: `CREDENTIALS` (4). Banco de estado ilegível: `CONFIG` (3).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Apaga um agendamento por vez, sem como desfazer. Sem ele, a retenção também deixa de rodar, e os backups antigos ocupam espaço até alguém apagá-los.

#### Exemplos

```bash
{{bin}} proxmox backup job remove backup-1a2b3c4d-5e6f --dry-run   # máquinas que ficam sem backup automático
```

```bash
{{bin}} proxmox backup job remove backup-1a2b3c4d-5e6f --confirm backup-1a2b3c4d-5e6f   # apaga com o ID repetido
```

```bash
{{bin}} proxmox backup job remove backup-9f8e7d6c-5b4a --connection casa --confirm backup-9f8e7d6c-5b4a   # escolhe a conexão
```

```bash
{{bin}} proxmox backup job remove backup-9f8e7d6c-5b4a --dry-run --json   # plano em JSON
```

```bash
{{bin}} proxmox backup job remove backup-1a2b3c4d-5e6f --confirm backup-1a2b3c4d-5e6f --json   # apaga e devolve JSON
```

### `{{bin}} proxmox backup uncovered`

Lista as VMs e os contêineres que não estão em nenhum agendamento de backup. Use para achar a máquina esquecida antes de precisar do backup dela.

#### Sintaxe

```bash
{{bin}} proxmox backup uncovered [--connection <name>] [--json]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |

#### Saída

Tabela com `VMID`, `NAME` e `TYPE`, ou o aviso de que toda máquina está num agendamento. `data` traz `connection` e `guests`, cada um com `vmid`, `name` e `type` (`vm` ou `lxc`).

#### Efeitos persistentes

Nenhum. O comando só lê o servidor.

#### Permissões

Na conexão por API, o token precisa de `Sys.Audit` em `/`, o caminho raiz das permissões, e de `VM.Audit` nas máquinas. Sem `VM.Audit` numa máquina, o Proxmox a deixa fora da lista e não devolve erro. Na conexão local, o `pvesh` roda como root, direto ou por uma regra de `sudo` sem senha.

#### Recusas e exit codes

Nenhuma conexão cadastrada ou nome inexistente em `--connection`: `NOT_FOUND` (6). Com mais de uma conexão e sem `--connection`: `USAGE` (2), com os nomes disponíveis.

Token recusado, certificado não aceito, servidor inacessível, sem resposta em 10 segundos ou com resposta inesperada: `NETWORK_OR_API` (5). Token ou usuário sem permissão: `PERMISSION` (7). Segredo do token ausente no cofre: `CREDENTIALS` (4). Banco de estado ilegível: `CONFIG` (3).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

O Proxmox conta também os agendamentos desligados: a máquina que só está num deles não aparece aqui, mesmo sem receber backup. Confira o estado em `proxmox backup job list`. A lista não considera os backups feitos à mão nem diz se o último backup deu certo.

#### Exemplos

```bash
{{bin}} proxmox backup uncovered   # máquinas fora de todo agendamento
```

```bash
{{bin}} proxmox backup uncovered --connection casa   # escolhe o servidor
```

```bash
{{bin}} proxmox backup uncovered --json   # envelope JSON
```

```bash
{{bin}} proxmox backup uncovered --json | jq -r '.data.guests | length'   # quantas são
```

```bash
{{bin}} proxmox backup uncovered --json | jq -r '[.data.guests[].vmid] | join(",")'   # números no formato de --vmid
```

### `{{bin}} proxmox image`

Reúne as ISOs, os templates de contêiner e as imagens de disco do Proxmox. Tem sete subcommands: `list`, `targets`, `catalog`, `download`, `upload`, `template` e `remove`. Uma imagem de disco é um disco pronto, com o sistema já instalado. Uma imagem de nuvem é uma imagem de disco com o cloud-init, feita para virar modelo.

#### Sintaxe

```bash
{{bin}} proxmox image <subcommand> [options]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

Nenhuma.

#### Saída

Sem subcommand, a ajuda do grupo com a lista de subcommands.

#### Efeitos persistentes

Nenhum. Cada subcommand descreve o que grava.

#### Permissões

Nenhuma para ver a ajuda. As permissões do token e do `pvesh` estão em cada subcommand.

#### Recusas e exit codes

Sem subcommand, imprime a ajuda do grupo e sai com `USAGE` (2).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

As imagens de disco ficam em armazenamentos com o conteúdo `import` e podem ser `qcow2`, `raw` ou `vmdk`. OVA e OVF ficam de fora.

#### Exemplos

```bash
{{bin}} proxmox image --help   # ajuda do grupo
```

```bash
{{bin}} proxmox image list   # ISOs, templates e imagens de disco
```

```bash
{{bin}} proxmox image list --kind iso   # só as ISOs
```

```bash
{{bin}} proxmox image catalog   # templates que dá para baixar
```

```bash
{{bin}} proxmox image list --json   # lista em JSON
```

### `{{bin}} proxmox image list`

Lista as ISOs, os templates de contêiner e as imagens de disco do armazenamento. O volume mostrado é o valor de `--iso` em `proxmox vm create`, de `--template` em `proxmox ct create` e, numa imagem de disco, o argumento de `proxmox image template`.

#### Sintaxe

```bash
{{bin}} proxmox image list [--connection <name>] [--kind <kind>] [--storage <storage>] [--node <node>] [--json]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--kind` `<kind>` | – | `iso`, `template`, `disk` | todos | não | R, O, L, S | Mostra só as ISOs, só os templates ou só as imagens de disco. |
| `--storage` `<storage>` | – | texto | – | não | R, O, L, S | Só as imagens deste armazenamento. |
| `--node` `<node>` | – | texto | – | não | R, O, L, S | Só as imagens que este nó alcança. |

#### Saída

Tabela com `VOLUME`, `KIND`, `STORAGE`, `NODE` e `SIZE`. `data` traz `connection` e `images`, cada uma com `volume`, `name`, `kind`, `storage`, `node`, `sizeBytes` e `format`, que vem `null` fora das imagens de disco. Numa imagem de disco, `KIND` traz também o formato, como `disk (qcow2)`. Sem imagens, o texto indica `proxmox image download` e `proxmox image upload`.

#### Efeitos persistentes

Nenhum. O comando só lê o servidor.

#### Permissões

O token precisa de `Datastore.Audit` e `Sys.Audit`. Na conexão local, o `pvesh` roda como root: quem não é root precisa de uma regra de `sudo` sem senha para `/usr/bin/pvesh`.

#### Recusas e exit codes

`--kind` inválido ou armazenamento que não aceita esse tipo de imagem: `USAGE` (2). Nó ou armazenamento inexistente: `NOT_FOUND` (6). Nó offline ou armazenamento inativo: `NETWORK_OR_API` (5).

Nenhuma conexão cadastrada ou nome inexistente em `--connection`: `NOT_FOUND` (6). Com mais de uma conexão e sem `--connection`: `USAGE` (2), com os nomes disponíveis.

Token recusado, certificado não aceito, servidor inacessível, sem resposta em 10 segundos ou com resposta inesperada: `NETWORK_OR_API` (5). Token ou usuário sem permissão: `PERMISSION` (7). Segredo do token ausente no cofre: `CREDENTIALS` (4). Banco de estado ilegível: `CONFIG` (3).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Um armazenamento compartilhado é lido de um nó só. Sem filtro, os nós offline e os armazenamentos inativos ficam de fora. Uma imagem só aparece quando o armazenamento aceita o conteúdo dela, `iso`, `vztmpl` ou `import`.

#### Exemplos

```bash
{{bin}} proxmox image list   # todas as imagens de todos os nós
```

```bash
{{bin}} proxmox image list --kind iso --node pve1   # ISOs que o nó alcança
```

```bash
{{bin}} proxmox image list --kind template --storage local   # templates de um armazenamento
```

```bash
{{bin}} proxmox image list --kind disk   # imagens de disco, prontas para virar modelo
```

```bash
{{bin}} proxmox image list -c casa --json   # envelope JSON
```

```bash
{{bin}} proxmox image list --kind iso --json | jq -r '.data.images[].volume'   # só os volumes, prontos para `--iso`
```

### `{{bin}} proxmox image targets`

Lista os armazenamentos que recebem arquivos, com o que cada um aceita e o espaço livre. Use antes de `proxmox image download`, `proxmox image upload` e `proxmox snippet write`.

#### Sintaxe

```bash
{{bin}} proxmox image targets [--connection <name>] [--node <node>] [--json]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--node` `<node>` | – | texto | – | não | R, O, L, S | Só os armazenamentos deste nó. |

#### Saída

Tabela com `NODE`, `STORAGE`, `TYPE`, `TAKES`, `FREE` e `UPLOAD`. `TAKES` traz os conteúdos `iso`, `vztmpl` (template de contêiner), `import` (imagem de disco) e `snippets` (arquivo de cloud-init). `UPLOAD` diz `yes` quando o armazenamento é uma pasta e recebe um arquivo deste computador. `data` traz `connection`, `targets` (`node`, `storage`, `type`, `contents`, `folderBased`, `active`, `availableBytes` e `totalBytes`), `offlineNodes` e `nodesNotRead`.

#### Efeitos persistentes

Nenhum. O comando só lê o servidor.

#### Permissões

O token precisa de `Datastore.Audit` e `Sys.Audit`. Na conexão local, o `pvesh` roda como root, direto ou por uma regra de `sudo` sem senha.

#### Recusas e exit codes

Nó inexistente: `NOT_FOUND` (6). Nó offline em `--node`: `NETWORK_OR_API` (5).

Nenhuma conexão cadastrada ou nome inexistente em `--connection`: `NOT_FOUND` (6). Com mais de uma conexão e sem `--connection`: `USAGE` (2), com os nomes disponíveis.

Token recusado, certificado não aceito, servidor inacessível, sem resposta em 10 segundos ou com resposta inesperada: `NETWORK_OR_API` (5). Token ou usuário sem permissão: `PERMISSION` (7). Segredo do token ausente no cofre: `CREDENTIALS` (4). Banco de estado ilegível: `CONFIG` (3).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Um armazenamento que só guarda discos, como o `local-lvm`, não aparece. Os nós offline ficam em `offlineNodes`, e os que não responderam, em `nodesNotRead`. Para ligar um conteúdo num armazenamento, use `proxmox storage set --content`, com a lista inteira.

#### Exemplos

```bash
{{bin}} proxmox image targets   # todos os nós
```

```bash
{{bin}} proxmox image targets --node pve1   # só o `pve1`
```

```bash
{{bin}} proxmox image targets -c casa --node pve1   # escolhe a conexão
```

```bash
{{bin}} proxmox image targets --json   # envelope JSON
```

```bash
{{bin}} proxmox image targets --json | jq -r '.data.targets[] | select(.contents | index("import")) | .storage'   # os que aceitam imagens de disco
```

### `{{bin}} proxmox image catalog`

Lista os templates de contêiner do catálogo do Proxmox, com versão, seção, sistema e o volume dos que o nó já tem. O nome mostrado é o valor de `--template` em `proxmox image download`.

#### Sintaxe

```bash
{{bin}} proxmox image catalog [--connection <name>] [--node <node>] [--section <section>] [--search <text>] [--json]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--node` `<node>` | – | texto | primeiro nó online | não | R, O, L, S | Nó de onde o catálogo é lido. |
| `--section` `<section>` | – | texto | – | não | R, O, L, S | Só esta seção, como `system` ou `turnkeylinux`. |
| `--search` `<text>` | – | texto | – | não | R, O, L, S | Só os templates com este texto no nome ou na descrição. |

#### Saída

Tabela com `TEMPLATE`, `SECTION`, `VERSION`, `SYSTEM`, `VOLUME` e `HEADLINE`. `data` traz `connection`, `node`, `total` (o tamanho do catálogo antes dos filtros) e `templates`, cada um com `template`, `package`, `version`, `section`, `os`, `headline` e `volume`. `volume` é `null` quando o nó ainda não tem o template. Com o catálogo vazio, `total` é `0` e o texto manda rodar `pveam update` no nó.

#### Efeitos persistentes

Nenhum. O comando só lê o servidor.

#### Permissões

O Proxmox mostra o catálogo a qualquer usuário. Para ler os nós e saber quais templates já foram baixados, o token precisa de `Sys.Audit` e `Datastore.Audit`. Na conexão local, o `pvesh` roda como root: quem não é root precisa de uma regra de `sudo` sem senha para `/usr/bin/pvesh`.

#### Recusas e exit codes

Nó inexistente em `--node`: `NOT_FOUND` (6), com os nós que existem. Nó offline, ou nenhum nó online: `NETWORK_OR_API` (5).

Nenhuma conexão cadastrada ou nome inexistente em `--connection`: `NOT_FOUND` (6). Com mais de uma conexão e sem `--connection`: `USAGE` (2), com os nomes disponíveis.

Token recusado, certificado não aceito, servidor inacessível, sem resposta em 10 segundos ou com resposta inesperada: `NETWORK_OR_API` (5). Token ou usuário sem permissão: `PERMISSION` (7). Segredo do token ausente no cofre: `CREDENTIALS` (4). Banco de estado ilegível: `CONFIG` (3).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

O catálogo é uma cópia guardada em cada nó. O SetupVibe não o atualiza: rode `pveam update` no nó, como root. O catálogo só tem templates de contêiner. Uma ISO é baixada por endereço.

#### Exemplos

```bash
{{bin}} proxmox image catalog   # templates que o Proxmox oferece
```

```bash
{{bin}} proxmox image catalog --section system   # só os sistemas básicos
```

```bash
{{bin}} proxmox image catalog --node pve1 --search debian   # procura pelo nome ou pela descrição
```

```bash
{{bin}} proxmox image catalog -c casa --json   # envelope JSON
```

```bash
{{bin}} proxmox image catalog --json | jq -r '.data.templates[] | select(.volume == null) | .template'   # os que o nó ainda não tem
```

### `{{bin}} proxmox image download`

Manda um nó baixar uma ISO, um template de contêiner ou uma imagem de disco, por endereço, ou um template pelo catálogo. O arquivo vai direto da internet para o armazenamento do nó, sem passar por este computador.

#### Sintaxe

```bash
{{bin}} proxmox image download --node <node> --storage <storage> [--connection <name>] [--url <url>] [--template <name>] [--filename <name>] [--kind <iso|template|disk>] [--checksum <value>] [--checksum-algorithm <algorithm>] [--timeout <seconds>] [--yes] [--dry-run]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--node` `<node>` | – | texto | – | sim | R, O, L, S | Nó que baixa o arquivo. Precisa existir e estar online. |
| `--storage` `<storage>` | – | texto | – | sim | R, O, L, S | Armazenamento que recebe o arquivo. Precisa aceitar o tipo dele: ISO (`iso`), template (`vztmpl`) ou imagem de disco (`import`). |
| `--url` `<url>` | – | `http://` ou `https://` | – | não | R, O, L, S | Endereço do arquivo, sem usuário nem senha. |
| `--template` `<name>` | – | texto | – | não | R, O, L, S | Template do catálogo, no lugar de `--url`. Veja os nomes com `proxmox image catalog`. |
| `--filename` `<name>` | – | texto | fim do endereço | não | R, O, L, S | Nome do arquivo no armazenamento, com letras, números, pontos, hífens e sublinhados, até 255. Só com `--url`. |
| `--kind` `<iso\|template\|disk>` | – | `iso`, `template`, `disk` | pela extensão | não | R, O, L, S | Tipo da imagem. Precisa combinar com a extensão. Um `.img` é ISO, a não ser que você passe `disk`. Só com `--url`. |
| `--checksum` `<value>` | – | texto | – | não | R, O, L, S | Soma que o arquivo precisa ter. Vai junto com `--checksum-algorithm`, só com `--url`. |
| `--checksum-algorithm` `<algorithm>` | – | `md5`, `sha1`, `sha224`, `sha256`, `sha384`, `sha512` | – | não | R, O, L, S | Algoritmo da soma em `--checksum`. |
| `--timeout` `<seconds>` | – | inteiro de 1 a 99999 | `1800` | não | R, O, L, S | Segundos de espera pela tarefa do Proxmox. |
| `--yes` | `-y` | flag | `false` | não | R, O, L, S | Confirma a ação sem perguntar. Obrigatória fora de um terminal interativo. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano, com nó, volume e pedido, sem enviar nada. |

#### Saída

Texto com `✓`, o volume e o nó, o UPID e o fim da tarefa. `data` traz `plan`, `changed`, `upid`, `exitStatus`, `volume` e `log`. O volume é o valor de `--iso` em `proxmox vm create` ou de `--template` em `proxmox ct create`, e o de uma imagem de disco vai para `proxmox image template`. Com `--dry-run`, `data` traz `dryRun: true`, `plan` (`connection`, `node`, `storage`, `kind`, `filename`, `volume`, `url`, `template`, `checksum`, `checksumAlgorithm`, `method`, `path` e `params`) e `steps`.

#### Efeitos persistentes

Cria o arquivo no armazenamento do Proxmox e grava o registro da execução em `~/.setupvibe/logs/`. O endereço fica no registro da tarefa, no Proxmox. Com `--dry-run`, nada é enviado nem gravado.

#### Permissões

O token precisa de `Datastore.AllocateTemplate` no armazenamento, além de `Datastore.Audit` e `Sys.Audit` para ler. Com `--url`, precisa também de `Sys.AccessNetwork` no nó, ou de `Sys.Audit` e `Sys.Modify` em `/`. Dos papéis prontos, `PVEDatastoreAdmin` tem os do armazenamento, e só `Administrator` tem `Sys.AccessNetwork`. Na conexão local, o `pvesh` roda como root, direto ou por uma regra de `sudo` sem senha.

#### Recusas e exit codes

Sem `--node`, `--storage`, `--url` ou `--template`, `--url` junto com `--template`, endereço inválido ou com usuário ou senha, nome ou extensão que o Proxmox não aceita, `--kind` que não combina com a extensão, soma sem algoritmo ou algoritmo sem soma: `USAGE` (2). Armazenamento que não aceita esse tipo ou arquivo que já existe no nó: `USAGE` (2). Sem `--yes` fora de um terminal interativo: `USAGE` (2). Pergunta respondida com não ou Ctrl+C: `INTERRUPTED` (130).

Nó ou armazenamento inexistente ou template fora do catálogo: `NOT_FOUND` (6). Nó offline ou armazenamento inativo: `NETWORK_OR_API` (5). Endereço que não responde, soma diferente ou outra falha da tarefa: `NETWORK_OR_API` (5), com a mensagem e o UPID. Tempo de `--timeout` esgotado: `NETWORK_OR_API` (5), com o UPID, e o download continua no Proxmox.

Nenhuma conexão cadastrada ou nome inexistente em `--connection`: `NOT_FOUND` (6). Com mais de uma conexão e sem `--connection`: `USAGE` (2), com os nomes disponíveis.

Token recusado, certificado não aceito, servidor inacessível, sem resposta em 10 segundos ou com resposta inesperada: `NETWORK_OR_API` (5). Token ou usuário sem permissão: `PERMISSION` (7). Segredo do token ausente no cofre: `CREDENTIALS` (4). Banco de estado ilegível: `CONFIG` (3).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Quem acessa a internet é o nó. As extensões aceitas são `.iso` e `.img` para ISOs, `.tar.gz`, `.tar.xz` e `.tar.zst` para templates e `.qcow2`, `.raw` e `.vmdk` para imagens de disco. Para baixar um `.img` que é disco, passe `--kind disk` e, em `--filename`, um nome com a extensão do formato real, como `.qcow2`. O comando não substitui um arquivo que já existe: apague com `proxmox image remove` e baixe de novo. Para enviar um arquivo deste computador, use `proxmox image upload`.

#### Exemplos

```bash
{{bin}} proxmox image download --node pve1 --storage local --url https://cdimage.debian.org/debian-cd/current/amd64/iso-cd/debian-13.1.0-amd64-netinst.iso --dry-run   # plano, com o volume que a ISO vai ter
```

```bash
{{bin}} proxmox image download --node pve1 --storage local --url https://cdimage.debian.org/debian-cd/current/amd64/iso-cd/debian-13.1.0-amd64-netinst.iso --yes   # baixa a ISO
```

```bash
{{bin}} proxmox image download --node pve1 --storage local --template debian-13-standard_13.0-1_amd64.tar.zst --yes   # baixa um template do catálogo
```

```bash
{{bin}} proxmox image download --node pve1 --storage local --url https://cloud.debian.org/images/cloud/trixie/latest/debian-13-genericcloud-amd64.qcow2 --yes   # baixa uma imagem de nuvem
```

```bash
{{bin}} proxmox image download --node pve1 --storage local --url https://cdimage.debian.org/debian-cd/current/amd64/iso-cd/debian-13.1.0-amd64-netinst.iso --filename debian-13.iso --kind iso --yes   # guarda com outro nome
```

```bash
{{bin}} proxmox image download --node pve1 --storage local --template debian-13-standard_13.0-1_amd64.tar.zst --timeout 3600 --yes --json   # espera até uma hora e devolve JSON
```

### `{{bin}} proxmox image upload`

Envia um arquivo deste computador para o armazenamento de um nó: uma ISO, um template de contêiner ou uma imagem de disco. O arquivo é lido aos poucos, sem ser carregado inteiro na memória.

#### Sintaxe

```bash
{{bin}} proxmox image upload <file> --node <node> --storage <storage> [--connection <name>] [--filename <name>] [--kind <iso|template|disk>] [--checksum <value>] [--checksum-algorithm <algorithm>] [--overwrite] [--timeout <seconds>] [--yes] [--dry-run]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `file` | – | caminho | – | sim | R, O, L, S | Arquivo deste computador. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--node` `<node>` | – | texto | – | sim | R, O, L, S | Nó do armazenamento. Precisa existir e estar online. |
| `--storage` `<storage>` | – | texto | – | sim | R, O, L, S | Armazenamento que recebe o arquivo. Precisa ser uma pasta e aceitar o tipo dele: `iso`, `vztmpl` ou `import`. |
| `--filename` `<name>` | – | texto | nome do arquivo | não | R, O, L, S | Nome no armazenamento, com letras, números, pontos, hífens e sublinhados. |
| `--kind` `<iso\|template\|disk>` | – | `iso`, `template`, `disk` | pela extensão | não | R, O, L, S | Tipo da imagem. Precisa combinar com a extensão. Um `.img` é ISO, a não ser que você passe `disk`. |
| `--checksum` `<value>` | – | texto | – | não | R, O, L, S | Soma que o arquivo precisa ter. Vai junto com `--checksum-algorithm`. |
| `--checksum-algorithm` `<algorithm>` | – | `md5`, `sha1`, `sha224`, `sha256`, `sha384`, `sha512` | – | não | R, O, L, S | Algoritmo da soma em `--checksum`. |
| `--overwrite` | – | flag | `false` | não | R, O, L, S | Substitui um arquivo com o mesmo nome. |
| `--timeout` `<seconds>` | – | inteiro de 1 a 99999 | `1800` | não | R, O, L, S | Segundos para o envio e, depois, para a tarefa do Proxmox. |
| `--yes` | `-y` | flag | `false` | não | R, O, L, S | Confirma a ação sem perguntar. Obrigatória fora de um terminal interativo. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano, com nó, volume e pedido, sem enviar nada. |

#### Saída

Texto com `✓`, como em `Uploaded local:iso/debian-13.iso to node pve1.`. O andamento sai em stderr a cada 10%, com os bytes enviados e o total. Com `--json` ele não aparece, e numa conexão local também não. `data` traz `plan`, `changed`, `volume` e `log`, além de `upid` e `exitStatus` quando o envio passou pela API. Com `--dry-run`, `data` traz `dryRun: true`, `plan` (`connection`, `node`, `storage`, `kind`, `file`, `filename`, `volume`, `sizeBytes`, `availableBytes`, `exists`, `overwrite`, `checksum`, `checksumAlgorithm`, `folder`, `warning` e `runs`) e `steps`.

#### Efeitos persistentes

Cria o arquivo no armazenamento, ou troca o que existe com `--overwrite`, e grava o registro da execução em `~/.setupvibe/logs/`. Pela API, o Proxmox guarda o arquivo primeiro em `/var/tmp` do nó que responde e depois o move. Com `--dry-run`, nada é enviado nem gravado.

#### Permissões

O token precisa de `Datastore.AllocateTemplate` no armazenamento, além de `Datastore.Audit` e `Sys.Audit` para ler. O papel `PVEDatastoreAdmin` tem os do armazenamento. Na conexão local, o arquivo é copiado no próprio nó, com o modo `0644`. Quem não é root precisa de uma regra de `sudo` sem senha para `pvesh`, `mkdir`, `install`, `mv` e `rm` e, para enviar pela web ou pela API, também para `dd`.

#### Recusas e exit codes

Arquivo que não existe, está vazio ou não é um arquivo, nome ou extensão que o Proxmox não aceita, `--kind` que não combina com a extensão, soma sem algoritmo ou algoritmo sem soma: `USAGE` (2). Armazenamento que não aceita esse tipo ou não é uma pasta, falta de espaço e arquivo que já existe sem `--overwrite`: `USAGE` (2). Numa conexão local, outro nó do cluster: `USAGE` (2). Sem `--yes` fora de um terminal interativo: `USAGE` (2). Pergunta respondida com não ou Ctrl+C: `INTERRUPTED` (130).

Nó ou armazenamento inexistente: `NOT_FOUND` (6). Nó offline, armazenamento inativo, soma diferente, tarefa com erro ou tempo de `--timeout` esgotado: `NETWORK_OR_API` (5). Numa conexão local, a soma é conferida antes da cópia, e uma diferença sai com `USAGE` (2).

Nenhuma conexão cadastrada ou nome inexistente em `--connection`: `NOT_FOUND` (6). Com mais de uma conexão e sem `--connection`: `USAGE` (2), com os nomes disponíveis.

Token recusado, certificado não aceito, servidor inacessível, sem resposta em 10 segundos ou com resposta inesperada: `NETWORK_OR_API` (5). Token ou usuário sem permissão: `PERMISSION` (7). Segredo do token ausente no cofre: `CREDENTIALS` (4). Banco de estado ilegível: `CONFIG` (3).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

O tipo vem da extensão: `.iso` e `.img` são ISOs, `.tar.gz`, `.tar.xz` e `.tar.zst` são templates, e `.qcow2`, `.raw` e `.vmdk` são imagens de disco. Com `--kind disk`, um `.img` é guardado com a extensão do formato real, que o SetupVibe lê no começo do arquivo. O Proxmox troca um arquivo de mesmo nome sem avisar: por isso o plano confere se ele existe e se o arquivo cabe. OVA e OVF não são aceitos. Ctrl+C durante o envio cancela, e nada fica no armazenamento.

#### Exemplos

```bash
{{bin}} proxmox image upload ~/Downloads/debian-13.iso --node pve1 --storage local --dry-run   # plano, com o espaço livre e o volume
```

```bash
{{bin}} proxmox image upload ~/Downloads/debian-13.iso --node pve1 --storage local --yes   # envia a ISO
```

```bash
{{bin}} proxmox image upload ~/Downloads/debian-13-genericcloud-amd64.qcow2 --node pve1 --storage local --yes   # envia uma imagem de nuvem
```

```bash
{{bin}} proxmox image upload ~/Downloads/noble-server-cloudimg-amd64.img --kind disk --node pve1 --storage local --yes   # um `.img` que é disco
```

```bash
{{bin}} proxmox image upload ~/Downloads/debian-13.iso --node pve1 --storage local --checksum "$(sha256sum ~/Downloads/debian-13.iso | cut -d' ' -f1)" --checksum-algorithm sha256 --yes   # confere a soma na chegada
```

```bash
{{bin}} proxmox image upload ~/Downloads/debian-13.iso --node pve1 --storage local --overwrite --timeout 7200 --yes --json   # substitui o arquivo e devolve JSON
```

### `{{bin}} proxmox image template`

Cria um modelo de VM a partir de uma imagem de disco. O modelo sai com o disco da imagem, uma unidade de cloud-init e um console serial, pronto para `proxmox guest clone`.

#### Sintaxe

```bash
{{bin}} proxmox image template <volume> --name <name> --storage <storage> [--connection <name>] [--vmid <vmid>] [--node <node>] [--memory <MiB>] [--cores <number>] [--bridge <bridge>] [--disk-size <GiB>] [--no-agent] [--no-template] [--timeout <seconds>] [--yes] [--dry-run]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `volume` | – | texto | – | sim | R, O, L, S | Imagem de disco, como `local:import/debian-13-genericcloud-amd64.qcow2`. Veja com `proxmox image list --kind disk`. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--name` `<name>` | – | texto | – | sim | R, O, L, S | Nome do modelo. |
| `--storage` `<storage>` | – | texto | – | sim | R, O, L, S | Armazenamento do disco e da unidade de cloud-init. Precisa aceitar discos de VM (`images`). |
| `--vmid` `<vmid>` | – | inteiro | próximo livre | não | R, O, L, S | ID do modelo, de 100 para cima. |
| `--node` `<node>` | – | texto | – | não | R, O, L, S | Nó da imagem. Necessário quando mais de um nó tem o mesmo volume. |
| `--memory` `<MiB>` | – | inteiro | `2048` | não | R, O, L, S | Memória em MiB. |
| `--cores` `<number>` | – | inteiro | `2` | não | R, O, L, S | Núcleos de CPU. |
| `--bridge` `<bridge>` | – | texto | `vmbr0` | não | R, O, L, S | Bridge da placa de rede. |
| `--disk-size` `<GiB>` | – | inteiro | tamanho da imagem | não | R, O, L, S | Tamanho do disco em GiB inteiros. Só aumenta. |
| `--no-agent` | – | flag | `false` | não | R, O, L, S | Deixa o agente do QEMU desligado. |
| `--no-template` | – | flag | `false` | não | R, O, L, S | Deixa como uma VM comum, sem converter em modelo. |
| `--timeout` `<seconds>` | – | inteiro de 1 a 99999 | `600` | não | R, O, L, S | Segundos de espera por cada tarefa do Proxmox. |
| `--yes` | `-y` | flag | `false` | não | R, O, L, S | Confirma a ação sem perguntar. Obrigatória fora de um terminal interativo. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano, com nó, volume e pedido, sem enviar nada. |

#### Saída

Texto com `✓`, o ID e o nome. `data` traz `plan`, `changed`, `vmid`, `template`, `steps` (`id`, `description` e `state`, que é `done`, `failed` ou `not-run`), `failure` e `log`, além de `upid` e `exitStatus`. `failure` vem `null` quando tudo termina. Com `--dry-run`, `data` traz `dryRun: true`, `plan` (`connection`, `node`, `vmid`, `name`, `volume`, `storage`, `memoryMiB`, `cores`, `bridge`, `imageDiskBytes`, `diskGiB`, `agent`, `template`, `steps`, `warning` e `runs`) e `steps`.

#### Efeitos persistentes

Roda até três etapas no Proxmox. `create` cria a VM com o disco importado em `scsi0`, a unidade de cloud-init em `ide2`, o console serial e uma placa `virtio`. `resize` aumenta o disco, só com `--disk-size`. `template` converte a VM em modelo, menos com `--no-template`. Grava o registro da execução em `~/.setupvibe/logs/`. A imagem de disco fica onde está. Com `--dry-run`, nada é enviado nem gravado.

#### Permissões

O token precisa de `VM.Allocate` e `VM.Config.*` na VM, de `Datastore.AllocateSpace` no armazenamento da imagem e no do disco, e de `SDN.Use` na bridge, a partir do Proxmox VE 8. Para ler, usa `VM.Audit`, `Datastore.Audit` e `Sys.Audit`. Na conexão local, o `pvesh` roda como root, direto ou por uma regra de `sudo` sem senha.

#### Recusas e exit codes

Volume que não é imagem de disco, ID em uso, nome inválido, `--disk-size` menor que a imagem, armazenamento que não aceita discos de VM ou imagem que existe em mais de um nó sem `--node`: `USAGE` (2). Imagem, nó, armazenamento ou bridge inexistente: `NOT_FOUND` (6). Nó offline ou armazenamento inativo: `NETWORK_OR_API` (5). Sem `--yes` fora de um terminal interativo: `USAGE` (2). Pergunta respondida com não ou Ctrl+C: `INTERRUPTED` (130).

Se uma etapa falha depois da criação, a VM fica no Proxmox e o comando sai com `NETWORK_OR_API` (5). A mensagem traz o que rodar para terminar e, na outra opção, o `proxmox guest remove` que apaga a VM. `failure` tem os mesmos dados em `step`, `message`, `finish`, `finishNode` e `remove`. Se o tempo acaba na criação, veja se a VM existe antes de repetir.

Nenhuma conexão cadastrada ou nome inexistente em `--connection`: `NOT_FOUND` (6). Com mais de uma conexão e sem `--connection`: `USAGE` (2), com os nomes disponíveis.

Token recusado, certificado não aceito, servidor inacessível, sem resposta em 10 segundos ou com resposta inesperada: `NETWORK_OR_API` (5). Token ou usuário sem permissão: `PERMISSION` (7). Segredo do token ausente no cofre: `CREDENTIALS` (4). Banco de estado ilegível: `CONFIG` (3).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Um modelo não liga nem volta a ser VM: use `proxmox guest clone` para criar máquinas. A imagem precisa ter o cloud-init instalado para receber o usuário, as chaves e a rede. O agente do QEMU é ligado na configuração, mas só responde quando está instalado no sistema.

#### Exemplos

```bash
{{bin}} proxmox image template local:import/debian-13-genericcloud-amd64.qcow2 --name debian-13 --storage local-lvm --dry-run   # plano, com as etapas e o próximo ID livre
```

```bash
{{bin}} proxmox image template local:import/debian-13-genericcloud-amd64.qcow2 --name debian-13 --storage local-lvm --vmid 9000 --disk-size 20 --yes   # modelo `9000` com disco de 20 GiB
```

```bash
{{bin}} proxmox image template local:import/debian-13-genericcloud-amd64.qcow2 --name debian-13 --storage local-lvm --memory 4096 --cores 4 --bridge vmbr1 --yes   # memória, núcleos e bridge
```

```bash
{{bin}} proxmox image template local:import/debian-13-genericcloud-amd64.qcow2 --name web --storage local-lvm --no-template --no-agent --yes   # VM comum, sem o agente
```

```bash
{{bin}} proxmox image template local:import/debian-13-genericcloud-amd64.qcow2 --name debian-13 --storage local-lvm --node pve2 --timeout 1800 --yes --json   # escolhe o nó, espera mais e devolve JSON
```

#### Do download à primeira máquina

Este exemplo vai de uma imagem de nuvem do Debian até uma máquina pronta para entrar por SSH. O nó é o `pve1`, o modelo recebe o ID `9000` e a máquina, o `110`.

**Etapa 1.** Veja se o `local` aceita `import` e `snippets`. Se faltar algum, ligue o conteúdo com a lista inteira, porque ela substitui a atual:

```bash
{{bin}} proxmox image targets --node pve1
{{bin}} proxmox storage set local --content iso,vztmpl,backup,import,snippets --dry-run
{{bin}} proxmox storage set local --content iso,vztmpl,backup,import,snippets --yes
```

**Etapa 2.** Faça o nó baixar a imagem. Se ela já está no seu computador, envie o arquivo com `image upload`, a segunda linha:

```bash
{{bin}} proxmox image download --node pve1 --storage local --url https://cloud.debian.org/images/cloud/trixie/latest/debian-13-genericcloud-amd64.qcow2 --yes
{{bin}} proxmox image upload ~/Downloads/debian-13-genericcloud-amd64.qcow2 --node pve1 --storage local --yes
```

**Etapa 3.** Crie o modelo, com um disco de 20 GiB:

```bash
{{bin}} proxmox image template local:import/debian-13-genericcloud-amd64.qcow2 --name debian-13 --storage local-lvm --vmid 9000 --disk-size 20 --dry-run
{{bin}} proxmox image template local:import/debian-13-genericcloud-amd64.qcow2 --name debian-13 --storage local-lvm --vmid 9000 --disk-size 20 --yes
```

**Etapa 4.** Escreva o `base-user.yaml`. Ele cria o usuário `deploy`, com a sua chave pública, e instala o agente do QEMU:

```yaml
#cloud-config
users:
  - name: deploy
    groups: sudo
    shell: /bin/bash
    sudo: "ALL=(ALL) NOPASSWD:ALL"
    ssh_authorized_keys:
      - <conteúdo do seu id_ed25519.pub>
package_update: true
packages:
  - qemu-guest-agent
runcmd:
  - systemctl enable --now qemu-guest-agent
```

**Etapa 5.** Grave o arquivo no nó. Esta etapa pede uma conexão local, então rode o SetupVibe no `pve1`:

```bash
{{bin}} proxmox snippet write base-user.yaml --storage local --from ./base-user.yaml --yes
```

Com uma conexão por token, copie o arquivo por SSH para a pasta do armazenamento e siga do seu computador:

```bash
scp base-user.yaml root@pve1:/var/lib/vz/snippets/base-user.yaml
```

**Etapa 6.** Clone o modelo, aponte o cloud-init para o arquivo e ligue a máquina:

```bash
{{bin}} proxmox guest clone 9000 --newid 110 --name web --yes
{{bin}} proxmox guest cloudinit set 110 --custom-user local:snippets/base-user.yaml --ip net0=192.168.1.20/24,gw=192.168.1.1 --yes
{{bin}} proxmox guest cloudinit 110
{{bin}} proxmox guest start 110 --yes
```

O endereço vem da option `--ip`, porque só a parte `user` foi trocada. Depois do primeiro início, entre com `ssh deploy@192.168.1.20`. Para a máquina seguinte, repita só a etapa 6, com outro ID e outro endereço.

### `{{bin}} proxmox image remove`

Apaga uma ISO, um template de contêiner ou uma imagem de disco do armazenamento. A exclusão não pode ser desfeita, e o plano mostra as VMs que têm a ISO no CD e os modelos feitos da imagem.

#### Sintaxe

```bash
{{bin}} proxmox image remove <volume> [--connection <name>] [--node <node>] [--confirm <volume>] [--dry-run]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `volume` | – | texto | – | sim | R, O, L, S | Volume da imagem, como `local:iso/debian-13.iso`. Veja com `proxmox image list`. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--node` `<node>` | – | texto | – | não | R, O, L, S | Nó da imagem. Necessário quando mais de um nó tem o mesmo volume. |
| `--confirm` `<volume>` | – | texto | – | não | R, O, L, S | O volume de novo, para confirmar. Obrigatório para apagar, e `--yes` não o substitui. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano, com nó, volume e pedido, sem enviar nada. |

#### Saída

Texto com `✓`, o volume e o nó, com o UPID quando o Proxmox cria uma tarefa. `data` traz `plan`, `changed`, `removed`, `volume` e `log`, além de `upid` e `exitStatus` quando houve tarefa. Com `--dry-run`, `data` traz `dryRun: true`, `plan` (`connection`, `node`, `volume`, `kind`, `storage`, `sizeBytes`, `usedBy`, `templates`, `unchecked`, `warning`, `method`, `path` e `params`) e `steps`. `usedBy` tem as VMs com a ISO no CD, `templates`, as que `proxmox image template` fez desta imagem, e `unchecked`, as que não puderam ser lidas.

#### Efeitos persistentes

Apaga o arquivo do armazenamento e grava o registro da execução em `~/.setupvibe/logs/`. As máquinas criadas a partir da imagem ficam como estão. Com `--dry-run`, nada é enviado nem gravado.

#### Permissões

O token precisa de `Datastore.Allocate` no armazenamento, que está no papel `PVEDatastoreAdmin`. `Datastore.AllocateTemplate` serve para baixar, mas não para apagar. Para montar o plano, precisa de `Datastore.Audit`, `Sys.Audit` e `VM.Audit`. Na conexão local, o `pvesh` roda como root, direto ou por uma regra de `sudo` sem senha.

#### Recusas e exit codes

Volume que não é ISO, template nem imagem de disco, imagem que existe em mais de um nó sem `--node` ou `--confirm` ausente ou diferente do volume: `USAGE` (2). Imagem inexistente: `NOT_FOUND` (6). Nó offline ou armazenamento inativo: `NETWORK_OR_API` (5). Ctrl+C: `INTERRUPTED` (130).

Tarefa que termina com erro ou passa de 120 segundos: `NETWORK_OR_API` (5), com a mensagem e o UPID. Confira com `proxmox image list` antes de repetir.

Nenhuma conexão cadastrada ou nome inexistente em `--connection`: `NOT_FOUND` (6). Com mais de uma conexão e sem `--connection`: `USAGE` (2), com os nomes disponíveis.

Token recusado, certificado não aceito, servidor inacessível, sem resposta em 10 segundos ou com resposta inesperada: `NETWORK_OR_API` (5). Token ou usuário sem permissão: `PERMISSION` (7). Segredo do token ausente no cofre: `CREDENTIALS` (4). Banco de estado ilegível: `CONFIG` (3).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Uma ISO em uso é avisada no plano, mas não é recusada: a VM fica com um CD que não existe mais e pode não ligar até você tirá-lo com `proxmox guest media --eject`. Os modelos feitos de uma imagem de disco têm o próprio disco e não dependem do arquivo. Para apagar um backup, use `proxmox backup remove`.

#### Exemplos

```bash
{{bin}} proxmox image remove local:iso/debian-13.iso --dry-run   # plano, com as VMs que usam a ISO
```

```bash
{{bin}} proxmox image remove local:iso/debian-13.iso --confirm local:iso/debian-13.iso   # apaga a ISO
```

```bash
{{bin}} proxmox image remove local:iso/debian-13.iso --node pve2 --confirm local:iso/debian-13.iso   # escolhe o nó quando o volume se repete
```

```bash
{{bin}} proxmox image remove local:vztmpl/debian-13-standard_13.0-1_amd64.tar.zst --confirm local:vztmpl/debian-13-standard_13.0-1_amd64.tar.zst   # apaga um template
```

```bash
{{bin}} proxmox image remove local:iso/debian-13.iso -c casa --confirm local:iso/debian-13.iso --json   # escolhe a conexão e devolve JSON
```

### `{{bin}} proxmox snippet`

Cuida dos arquivos próprios de cloud-init, que o Proxmox chama de snippets. Tem quatro subcommands: `list`, `show`, `write` e `remove`.

#### Sintaxe

```bash
{{bin}} proxmox snippet <subcommand> [options]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

Nenhuma.

#### Saída

Sem subcommand, a ajuda do grupo com a lista de subcommands.

#### Efeitos persistentes

Nenhum. Cada subcommand descreve o que grava.

#### Permissões

Nenhuma para ver a ajuda. As permissões do token e da conexão local estão em cada subcommand.

#### Recusas e exit codes

Sem subcommand, imprime a ajuda do grupo e sai com `USAGE` (2).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Um arquivo pode ter senhas e chaves. A API do Proxmox não lê nem grava o conteúdo dele: `show` e `write` só funcionam numa conexão local, no próprio nó, e `list` e `remove` funcionam também por token. Para uma VM usar um arquivo, passe o volume a `proxmox guest cloudinit set`.

#### Exemplos

```bash
{{bin}} proxmox snippet --help   # ajuda do grupo
```

```bash
{{bin}} proxmox snippet list   # arquivos e quem usa cada um
```

```bash
{{bin}} proxmox snippet show local:snippets/base-user.yaml   # conteúdo, com as senhas ocultas
```

```bash
{{bin}} proxmox snippet write base-user.yaml --storage local --from ./base-user.yaml --dry-run   # plano de uma gravação
```

```bash
{{bin}} proxmox snippet list --json   # lista em JSON
```

### `{{bin}} proxmox snippet list`

Lista os arquivos de cloud-init dos armazenamentos e as VMs que usam cada um.

#### Sintaxe

```bash
{{bin}} proxmox snippet list [--connection <name>] [--storage <storage>] [--node <node>] [--json]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--storage` `<storage>` | – | texto | – | não | R, O, L, S | Só os arquivos deste armazenamento. |
| `--node` `<node>` | – | texto | – | não | R, O, L, S | Só os arquivos deste nó. |

#### Saída

Tabela com `VOLUME`, `STORAGE`, `NODE`, `SIZE` e `USED BY`, que mostra cada VM e a parte, como `VM 100 (web, user)`. `data` traz `connection`, `snippets` (`volume`, `name`, `storage`, `node`, `sizeBytes` e `usedBy`, com `vmid`, `name`, `node` e `parts`), `offlineNodes` e `unchecked`, as VMs que não puderam ser lidas. Quando nenhum armazenamento aceita `snippets`, o texto mostra o `proxmox storage set` que liga esse conteúdo.

#### Efeitos persistentes

Nenhum. O comando só lê o servidor.

#### Permissões

O token precisa de `Datastore.Allocate` no armazenamento para ver os arquivos, além de `Datastore.Audit`, `Sys.Audit` e, para saber quem usa, `VM.Audit`. Sem `Datastore.Allocate`, o Proxmox devolve a lista vazia, sem erro. Na conexão local, o `pvesh` roda como root, direto ou por uma regra de `sudo` sem senha.

#### Recusas e exit codes

Armazenamento de `--storage` que não aceita `snippets`: `USAGE` (2). Nó ou armazenamento inexistente: `NOT_FOUND` (6). Nó offline ou armazenamento inativo: `NETWORK_OR_API` (5).

Nenhuma conexão cadastrada ou nome inexistente em `--connection`: `NOT_FOUND` (6). Com mais de uma conexão e sem `--connection`: `USAGE` (2), com os nomes disponíveis.

Token recusado, certificado não aceito, servidor inacessível, sem resposta em 10 segundos ou com resposta inesperada: `NETWORK_OR_API` (5). Token ou usuário sem permissão: `PERMISSION` (7). Segredo do token ausente no cofre: `CREDENTIALS` (4). Banco de estado ilegível: `CONFIG` (3).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

A lista traz só os arquivos, sem o conteúdo. Um armazenamento compartilhado é lido de um nó só.

#### Exemplos

```bash
{{bin}} proxmox snippet list   # todos os arquivos
```

```bash
{{bin}} proxmox snippet list --storage local   # os de um armazenamento
```

```bash
{{bin}} proxmox snippet list --node pve1 -c casa   # os de um nó da conexão `casa`
```

```bash
{{bin}} proxmox snippet list --json   # envelope JSON
```

```bash
{{bin}} proxmox snippet list --json | jq -r '.data.snippets[] | select(.usedBy == []) | .volume'   # os que nenhuma VM usa
```

### `{{bin}} proxmox snippet show`

Mostra o conteúdo de um arquivo de cloud-init, com as senhas e as chaves privadas ocultas. Só funciona numa conexão local, no próprio nó.

#### Sintaxe

```bash
{{bin}} proxmox snippet show <volume> [--connection <name>] [--node <node>] [--reveal]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `volume` | – | texto | – | sim | R, O, L, S | Volume do arquivo, como `local:snippets/base-user.yaml`. Veja com `proxmox snippet list`. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--node` `<node>` | – | texto | nó da conexão | não | R, O, L, S | Nó do arquivo. Só vale o da conexão local. |
| `--reveal` | – | flag | `false` | não | R, O, L, S | Mostra também as senhas. Só num terminal, e não combina com `--json`. |

#### Saída

Texto do arquivo. Uma senha aparece como `(oculta)`, e uma chave privada, como `(chave privada oculta)`. `data.snippet` traz `volume`, `name`, `storage`, `node`, `sizeBytes`, `path`, `content` e `masked`, que diz se algo foi oculto.

#### Efeitos persistentes

Nenhum. O comando só lê o arquivo.

#### Permissões

A conexão precisa ser local. Quem não é root precisa de uma regra de `sudo` sem senha para `pvesh` e `cat`. Um token não lê o conteúdo, com nenhum privilégio.

#### Recusas e exit codes

Conexão por token: `USAGE` (2), com o caminho do arquivo no nó. `--reveal` fora de um terminal ou com `--json`, volume que não é um snippet, outro nó do cluster e arquivo com mais de 1 MiB: `USAGE` (2). Arquivo inexistente: `NOT_FOUND` (6).

Nenhuma conexão cadastrada ou nome inexistente em `--connection`: `NOT_FOUND` (6). Com mais de uma conexão e sem `--connection`: `USAGE` (2), com os nomes disponíveis.

Token recusado, certificado não aceito, servidor inacessível, sem resposta em 10 segundos ou com resposta inesperada: `NETWORK_OR_API` (5). Token ou usuário sem permissão: `PERMISSION` (7). Segredo do token ausente no cofre: `CREDENTIALS` (4). Banco de estado ilegível: `CONFIG` (3).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

A máscara reconhece os campos de senha e as chaves privadas. Um segredo solto, como um token dentro de um comando de `runcmd`, aparece. A web, a API, a TUI e o MCP nunca revelam o que foi oculto, e o MCP não lê o conteúdo.

#### Exemplos

```bash
{{bin}} proxmox snippet show local:snippets/base-user.yaml   # conteúdo com as senhas ocultas
```

```bash
{{bin}} proxmox snippet show local:snippets/base-user.yaml --reveal   # conteúdo inteiro, só no terminal
```

```bash
{{bin}} proxmox snippet show local:snippets/base-user.yaml --connection pve1   # escolhe a conexão local
```

```bash
{{bin}} proxmox snippet show local:snippets/base-user.yaml --node pve1   # confirma o nó
```

```bash
{{bin}} proxmox snippet show local:snippets/base-user.yaml --json | jq '.data.snippet.masked'   # diz se algo foi oculto
```

### `{{bin}} proxmox snippet write`

Grava um arquivo deste computador como arquivo de cloud-init do nó. Só funciona numa conexão local, no próprio nó.

#### Sintaxe

```bash
{{bin}} proxmox snippet write <name> --storage <storage> --from <file> [--connection <name>] [--node <node>] [--overwrite] [--yes] [--dry-run]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | texto | – | sim | R, O, L, S | Nome do arquivo no armazenamento, terminado em `.yaml`, `.yml` ou `.json`. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--storage` `<storage>` | – | texto | – | sim | R, O, L, S | Armazenamento que recebe o arquivo. Precisa aceitar `snippets`. |
| `--from` `<file>` | – | caminho | – | sim | R, O, L, S | Arquivo com o conteúdo, de até 1 MiB. |
| `--node` `<node>` | – | texto | nó da conexão | não | R, O, L, S | Nó do armazenamento. Só vale o da conexão local. |
| `--overwrite` | – | flag | `false` | não | R, O, L, S | Substitui um arquivo com o mesmo nome. |
| `--yes` | `-y` | flag | `false` | não | R, O, L, S | Confirma a ação sem perguntar. Obrigatória fora de um terminal interativo. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano, com nó, volume e pedido, sem enviar nada. |

#### Saída

Texto com `✓` e o volume. `data` traz `plan`, `changed`, `volume` e `log`. Com `--dry-run`, `data` traz `dryRun: true`, `plan` (`connection`, `node`, `storage`, `name`, `volume`, `path`, `from`, `sizeBytes`, `exists`, `overwrite`, `usedBy`, `unchecked`, `warning` e `runs`) e `steps`. O conteúdo nunca entra na resposta nem no registro.

#### Efeitos persistentes

Copia o arquivo para a pasta de snippets do armazenamento, com o modo `0600`: só o root lê. Grava o registro da execução em `~/.setupvibe/logs/`. O conteúdo novo só chega a uma VM que já usa o arquivo depois de `proxmox guest cloudinit regenerate`. Com `--dry-run`, nada é gravado.

#### Permissões

A conexão precisa ser local. Quem não é root precisa de uma regra de `sudo` sem senha para `pvesh`, `mkdir`, `install`, `mv` e `rm`. Um token não grava o conteúdo, com nenhum privilégio.

#### Recusas e exit codes

Conexão por token: `USAGE` (2), com o caminho em que gravar o arquivo no nó. Sem `--storage` ou `--from`, nome com outra extensão, arquivo inexistente, vazio ou com mais de 1 MiB, conteúdo que ainda tem o texto da máscara, armazenamento que não aceita `snippets`, outro nó do cluster e arquivo que já existe sem `--overwrite`: `USAGE` (2). Sem `--yes` fora de um terminal interativo: `USAGE` (2). Pergunta respondida com não ou Ctrl+C: `INTERRUPTED` (130). Armazenamento inexistente: `NOT_FOUND` (6).

Nenhuma conexão cadastrada ou nome inexistente em `--connection`: `NOT_FOUND` (6). Com mais de uma conexão e sem `--connection`: `USAGE` (2), com os nomes disponíveis.

Token recusado, certificado não aceito, servidor inacessível, sem resposta em 10 segundos ou com resposta inesperada: `NETWORK_OR_API` (5). Token ou usuário sem permissão: `PERMISSION` (7). Segredo do token ausente no cofre: `CREDENTIALS` (4). Banco de estado ilegível: `CONFIG` (3).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

O SetupVibe não confere se o conteúdo é um cloud-init válido. Um arquivo de usuário começa com a linha `#cloud-config`. Prefira chaves públicas a senhas: quem lê o arquivo no nó vê tudo o que está nele.

#### Exemplos

```bash
{{bin}} proxmox snippet write base-user.yaml --storage local --from ./base-user.yaml --dry-run   # plano, com o caminho no nó
```

```bash
{{bin}} proxmox snippet write base-user.yaml --storage local --from ./base-user.yaml --yes   # grava o arquivo
```

```bash
{{bin}} proxmox snippet write base-user.yaml --storage local --from ./base-user.yaml --overwrite --yes   # substitui o que existe
```

```bash
{{bin}} proxmox snippet write rede.yaml --storage local --from ~/cloud-init/rede.yaml --connection pve1 --node pve1 --yes   # escolhe a conexão e o nó
```

```bash
{{bin}} proxmox snippet write base-user.yaml --storage local --from ./base-user.yaml --yes --json   # resposta em JSON, sem o conteúdo
```

### `{{bin}} proxmox snippet remove`

Apaga um arquivo de cloud-init. A exclusão não pode ser desfeita, e um arquivo em uso só sai com `--force`.

#### Sintaxe

```bash
{{bin}} proxmox snippet remove <volume> [--connection <name>] [--node <node>] [--force] [--yes] [--dry-run]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `volume` | – | texto | – | sim | R, O, L, S | Volume do arquivo, como `local:snippets/base-user.yaml`. Veja com `proxmox snippet list`. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--node` `<node>` | – | texto | – | não | R, O, L, S | Nó do arquivo. Necessário quando mais de um nó tem o mesmo volume. |
| `--force` | – | flag | `false` | não | R, O, L, S | Apaga mesmo quando uma VM usa o arquivo. |
| `--yes` | `-y` | flag | `false` | não | R, O, L, S | Confirma a ação sem perguntar. Obrigatória fora de um terminal interativo. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano, com nó, volume e pedido, sem enviar nada. |

#### Saída

Texto com `✓` e o volume. `data` traz `plan`, `changed`, `volume` e `log`, além de `upid` e `exitStatus` quando houve tarefa. Com `--dry-run`, `data` traz `dryRun: true`, `plan` (`connection`, `node`, `volume`, `storage`, `sizeBytes`, `usedBy`, `unchecked`, `force`, `warning`, `method`, `path` e `params`) e `steps`.

#### Efeitos persistentes

Apaga o arquivo do armazenamento e grava o registro da execução em `~/.setupvibe/logs/`. A configuração das VMs que o usam não muda. Com `--dry-run`, nada é enviado nem gravado.

#### Permissões

Funciona por token e pela conexão local. O token precisa de `Datastore.Allocate` no armazenamento, que está no papel `PVEDatastoreAdmin`, além de `Datastore.Audit`, `Sys.Audit` e `VM.Audit` para o plano. Na conexão local, o `pvesh` roda como root, direto ou por uma regra de `sudo` sem senha.

#### Recusas e exit codes

Volume que não é um snippet, arquivo em uso sem `--force` ou arquivo que existe em mais de um nó sem `--node`: `USAGE` (2). Sem `--yes` fora de um terminal interativo: `USAGE` (2). Pergunta respondida com não ou Ctrl+C: `INTERRUPTED` (130). Arquivo inexistente: `NOT_FOUND` (6). Nó offline, armazenamento inativo, tarefa com erro ou que passa de 120 segundos: `NETWORK_OR_API` (5).

Nenhuma conexão cadastrada ou nome inexistente em `--connection`: `NOT_FOUND` (6). Com mais de uma conexão e sem `--connection`: `USAGE` (2), com os nomes disponíveis.

Token recusado, certificado não aceito, servidor inacessível, sem resposta em 10 segundos ou com resposta inesperada: `NETWORK_OR_API` (5). Token ou usuário sem permissão: `PERMISSION` (7). Segredo do token ausente no cofre: `CREDENTIALS` (4). Banco de estado ilegível: `CONFIG` (3).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Sem o arquivo, a imagem de cloud-init das VMs que o usam não é feita, e elas podem não ligar. Tire o arquivo delas antes, com `proxmox guest cloudinit set` e a option vazia, como `--custom-user=`.

#### Exemplos

```bash
{{bin}} proxmox snippet remove local:snippets/base-user.yaml --dry-run   # plano, com as VMs que usam o arquivo
```

```bash
{{bin}} proxmox snippet remove local:snippets/base-user.yaml --yes   # apaga o arquivo
```

```bash
{{bin}} proxmox snippet remove local:snippets/base-user.yaml --node pve2 --yes   # escolhe o nó quando o volume se repete
```

```bash
{{bin}} proxmox snippet remove local:snippets/base-user.yaml --force --yes   # apaga mesmo em uso
```

```bash
{{bin}} proxmox snippet remove local:snippets/base-user.yaml -c casa --yes --json   # escolhe a conexão e devolve JSON
```

### `{{bin}} proxmox bridges`

Lista as bridges de rede dos nós, com estado, endereço e comentário. O nome é o valor de `--bridge` ao criar uma máquina.

#### Sintaxe

```bash
{{bin}} proxmox bridges [--connection <name>] [--node <node>] [--json]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--node` `<node>` | – | texto | – | não | R, O, L, S | Só as bridges deste nó. |

#### Saída

Tabela com `NAME`, `NODE`, `ACTIVE`, `ADDRESS` e `COMMENT`. `data` traz `connection`, `bridges` (`name`, `node`, `active`, `address` e `comment`) e `offlineNodes`. O texto avisa com `!` quais nós offline não foram lidos.

#### Efeitos persistentes

Nenhum. O comando só lê o servidor.

#### Permissões

O token precisa de `Sys.Audit` para ler os nós. A partir do Proxmox VE 8, precisa de `SDN.Use` ou `SDN.Audit` para ver as bridges: sem eles, a lista vem vazia. Na conexão local, o `pvesh` roda como root: quem não é root precisa de uma regra de `sudo` sem senha para `/usr/bin/pvesh`.

#### Recusas e exit codes

Nó inexistente em `--node`: `NOT_FOUND` (6), com os nós que existem. Nó offline em `--node`: `NETWORK_OR_API` (5).

Nenhuma conexão cadastrada ou nome inexistente em `--connection`: `NOT_FOUND` (6). Com mais de uma conexão e sem `--connection`: `USAGE` (2), com os nomes disponíveis.

Token recusado, certificado não aceito, servidor inacessível, sem resposta em 10 segundos ou com resposta inesperada: `NETWORK_OR_API` (5). Token ou usuário sem permissão: `PERMISSION` (7). Segredo do token ausente no cofre: `CREDENTIALS` (4). Banco de estado ilegível: `CONFIG` (3).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Só lê. Para criar, mudar ou remover uma bridge, use `proxmox network`.

#### Exemplos

```bash
{{bin}} proxmox bridges   # bridges de todos os nós online
```

```bash
{{bin}} proxmox bridges --node pve1   # só um nó
```

```bash
{{bin}} proxmox bridges --connection casa   # escolhe a conexão
```

```bash
{{bin}} proxmox bridges -c casa --json   # envelope JSON
```

```bash
{{bin}} proxmox bridges --json | jq -r '.data.bridges[] | select(.active) | .name'   # bridges ativas
```

### `{{bin}} proxmox network`

Reúne a leitura e a mudança das interfaces de rede de um nó: `list`, `show`, `create`, `set`, `remove`, `apply` e `revert`.

#### Sintaxe

```bash
{{bin}} proxmox network <subcommand> [options]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

Nenhuma.

#### Saída

Sem subcommand, a ajuda do grupo com a lista de subcommands.

Os tipos de interface:

| Tipo | O que é | O que o SetupVibe faz |
| --- | --- | --- |
| `eth` | placa física do nó | lê e muda comentário, MTU e início |
| `bridge` | switch virtual em que as máquinas entram, com ou sem porta física | cria, muda e remove |
| `bond` | duas ou mais placas físicas usadas como uma | cria, muda e remove |
| `vlan` | rede numerada sobre outra interface | cria, muda e remove |
| `other` | Open vSwitch, SDN e o que mais o Proxmox mostrar | só lê |

#### Efeitos persistentes

Nenhum.

#### Permissões

Nenhuma para ver a ajuda. As permissões do token estão em cada subcommand.

#### Recusas e exit codes

Sem subcommand, imprime a ajuda do grupo e sai com `USAGE` (2).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

`create`, `set` e `remove` só gravam a mudança. Ela fica pendente até `apply` ou até o nó reiniciar, e `revert` a descarta. As pendências são do nó inteiro e incluem o que foi mudado na interface do Proxmox. A interface por onde o nó é alcançado, a de gerência, nunca é removida.

#### Exemplos

```bash
{{bin}} proxmox network list   # interfaces e pendências
```

```bash
{{bin}} proxmox network create --node pve1 --type bridge --name vmbr1 --dry-run   # plano de uma bridge interna
```

```bash
{{bin}} proxmox network apply --node pve1 --dry-run   # diferença que falta aplicar
```

```bash
{{bin}} proxmox network revert --node pve1 --dry-run   # diferença que seria descartada
```

```bash
{{bin}} proxmox network --help   # ajuda do grupo
```

### `{{bin}} proxmox network list`

Lista as interfaces de rede dos nós, com tipo, estado, endereço, portas e início, e mostra o que ainda não foi aplicado.

#### Sintaxe

```bash
{{bin}} proxmox network list [--connection <name>] [--node <node>] [--type <type>] [--json]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--node` `<node>` | – | texto | – | não | R, O, L, S | Só este nó. |
| `--type` `<type>` | – | `eth`, `bridge`, `bond`, `vlan`, `other` | – | não | R, O, L, S | Só este tipo. `other` reúne o que é só leitura, como Open vSwitch e SDN. |

#### Saída

Tabela com `NAME`, `NODE`, `TYPE`, `ACTIVE`, `ON BOOT`, `ADDRESS`, `GATEWAY`, `PORTS`, `NOTES` e `COMMENT`. `PORTS` traz as portas de uma bridge, os membros de um bond ou a base e o número de uma VLAN. `NOTES` marca `management` e `pending`. A tabela já traz os valores pendentes. Abaixo dela, cada nó diz se há pendências, com a diferença calculada pelo Proxmox, e avisa com `!` se a interface de gerência não foi identificada ou se as pendências não podem ser lidas.

`data` traz `connection`, `interfaces`, `nodes` (`node`, `pending`, com a diferença ou `null`, `pendingKnown` e `management`, com os nomes) e `offlineNodes`. Cada interface tem `node`, `name`, `type`, `rawType`, `active`, `autostart`, `method`, `method6`, `cidr`, `gateway`, `cidr6`, `gateway6`, `ports`, `vlanAware`, `members`, `bondMode`, `bondPrimary`, `vlanDevice`, `vlanId`, `mtu`, `comment`, `management`, `pending` e `editable`.

#### Efeitos persistentes

Nenhum. O comando só lê o servidor.

#### Permissões

O token precisa de `Sys.Audit` para ler os nós. O Proxmox entrega as interfaces e as pendências a qualquer usuário autenticado, mas, a partir do Proxmox VE 8, esconde as bridges de quem não tem `SDN.Use` ou `SDN.Audit` em `/sdn/zones/localnetwork`, sem dar erro. O papel `PVEAuditor` cobre a leitura. Na conexão local, o `pvesh` roda como root: quem não é root precisa de uma regra de `sudo` sem senha para `/usr/bin/pvesh`.

#### Recusas e exit codes

Nó inexistente em `--node`: `NOT_FOUND` (6), com os nós que existem. Nó offline em `--node`: `NETWORK_OR_API` (5). Tipo fora da lista: `USAGE` (2).

Nenhuma conexão cadastrada ou nome inexistente em `--connection`: `NOT_FOUND` (6). Com mais de uma conexão e sem `--connection`: `USAGE` (2), com os nomes disponíveis.

Token recusado, certificado não aceito, servidor inacessível, sem resposta em 10 segundos ou com resposta inesperada: `NETWORK_OR_API` (5). Token ou usuário sem permissão: `PERMISSION` (7). Segredo do token ausente no cofre: `CREDENTIALS` (4). Banco de estado ilegível: `CONFIG` (3).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Numa conexão local, as pendências de outro nó do cluster não podem ser lidas: `pendingKnown` vem `false`. No próprio nó, a diferença sai da comparação dos arquivos dele. Uma rede de SDN ou uma bridge de Open vSwitch aparece, mas só se muda no Proxmox.

#### Exemplos

```bash
{{bin}} proxmox network list   # interfaces de todos os nós online
```

```bash
{{bin}} proxmox network list --node pve1   # um nó só
```

```bash
{{bin}} proxmox network list --node pve1 --type bridge   # só as bridges
```

```bash
{{bin}} proxmox network list -c casa --json   # envelope JSON
```

```bash
{{bin}} proxmox network list --json | jq -r '.data.nodes[] | select(.pending != null) | .node'   # nós com mudança pendente
```

### `{{bin}} proxmox network show`

Mostra uma interface de rede de um nó e quem a usa: máquinas, bridge, bond e VLANs.

#### Sintaxe

```bash
{{bin}} proxmox network show <interface> [--connection <name>] [--node <node>] [--json]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `interface` | – | texto | – | sim | R, O, L, S | Nome da interface, como em `proxmox network list`. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--node` `<node>` | – | texto | – | não | R, O, L, S | Nó da interface. Dispensável quando a conexão só tem um. |

#### Saída

Linhas `Type`, `Active`, `On boot`, `Address`, `Gateway`, `MTU` e `Comment`, com `Ports` e `VLAN aware` numa bridge, `Members`, `Mode` e `Primary` num bond e `VLAN` numa VLAN. `In`, `VLANs on it` e `Guests` dizem quem a usa, e `Not read` traz as máquinas cuja configuração não pôde ser lida. Um `!` marca a gerência e a mudança pendente. `data` traz `connection` e `interface`, com os campos de `network list` e `usedBy`: `guests` (`vmid`, `name`, `type` e `nic`), `guestsNotRead`, `parent` e `vlans`.

#### Efeitos persistentes

Nenhum. O comando só lê o servidor.

#### Permissões

O token precisa de `Sys.Audit` para ler os nós. O Proxmox entrega as interfaces e as pendências a qualquer usuário autenticado, mas, a partir do Proxmox VE 8, esconde as bridges de quem não tem `SDN.Use` ou `SDN.Audit` em `/sdn/zones/localnetwork`, sem dar erro. O papel `PVEAuditor` cobre a leitura. Para dizer quais máquinas usam a interface, precisa também de `VM.Audit`. Na conexão local, o `pvesh` roda como root: quem não é root precisa de uma regra de `sudo` sem senha para `/usr/bin/pvesh`.

#### Recusas e exit codes

Nó ou interface inexistente: `NOT_FOUND` (6). Nó offline: `NETWORK_OR_API` (5). Conexão com vários nós e sem `--node`: `USAGE` (2).

Nenhuma conexão cadastrada ou nome inexistente em `--connection`: `NOT_FOUND` (6). Com mais de uma conexão e sem `--connection`: `USAGE` (2), com os nomes disponíveis.

Token recusado, certificado não aceito, servidor inacessível, sem resposta em 10 segundos ou com resposta inesperada: `NETWORK_OR_API` (5). Token ou usuário sem permissão: `PERMISSION` (7). Segredo do token ausente no cofre: `CREDENTIALS` (4). Banco de estado ilegível: `CONFIG` (3).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Os valores são os gravados, com o que está pendente. Para ver a diferença, use `proxmox network list` ou `proxmox network apply --dry-run`.

#### Exemplos

```bash
{{bin}} proxmox network show vmbr0 --node pve1   # bridge principal
```

```bash
{{bin}} proxmox network show eno1 --node pve1   # placa física e a bridge em que ela está
```

```bash
{{bin}} proxmox network show vmbr1 --node pve2 --connection casa   # escolhe a conexão
```

```bash
{{bin}} proxmox network show vmbr1 --node pve1 --json   # envelope JSON
```

```bash
{{bin}} proxmox network show vmbr1 --node pve1 --json | jq -r '.data.interface.usedBy.guests[].vmid'   # máquinas ligadas à bridge
```

### `{{bin}} proxmox network create`

Cria uma bridge, uma VLAN ou um bond num nó. A interface só entra em uso depois de `proxmox network apply`.

#### Sintaxe

```bash
{{bin}} proxmox network create [--connection <name>] [--node <node>] --type <type> --name <name> [--ports <interfaces>] [--vlan-aware] [--members <interfaces>] [--bond-mode <mode>] [--bond-primary <interface>] [--vlan-device <interface>] [--vlan-id <number>] [--address <address>] [--gateway <address>] [--address6 <address>] [--gateway6 <address>] [--mtu <bytes>] [--no-autostart] [--comment <text>] [--yes] [--dry-run]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--node` `<node>` | – | texto | – | não | R, O, L, S | Nó da interface. Dispensável quando a conexão só tem um. |
| `--type` `<type>` | – | `bridge`, `vlan`, `bond` | – | sim | R, O, L, S | Tipo da interface. |
| `--name` `<name>` | – | texto | – | sim | R, O, L, S | Nome: `vmbr1` para bridge, `bond1` para bond, `vmbr0.30` ou `vlan30` para VLAN. |
| `--ports` `<interfaces>` | – | lista por vírgula | – | não | R, O, L, S | Portas de uma bridge. Sem ela, a bridge só liga as máquinas do nó. |
| `--vlan-aware` | – | flag | `false` | não | R, O, L, S | A bridge leva as VLANs das máquinas. |
| `--members` `<interfaces>` | – | lista por vírgula | – | não | R, O, L, S | Membros de um bond, dois ou mais. Obrigatória para um bond. |
| `--bond-mode` `<mode>` | – | `balance-rr`, `active-backup`, `balance-xor`, `broadcast`, `802.3ad`, `balance-tlb`, `balance-alb` | `balance-rr` | não | R, O, L, S | Modo do bond. |
| `--bond-primary` `<interface>` | – | texto | – | não | R, O, L, S | Membro preferido, só no modo `active-backup`. |
| `--vlan-device` `<interface>` | – | texto | – | não | R, O, L, S | Interface que leva uma VLAN de nome próprio, como `vlan30`. |
| `--vlan-id` `<number>` | – | inteiro de 1 a 4094 | – | não | R, O, L, S | Número de uma VLAN de nome próprio. |
| `--address` `<address>` | – | IPv4 com máscara | – | não | R, O, L, S | Endereço IPv4 do nó nesta interface, como `10.0.1.1/24`. |
| `--gateway` `<address>` | – | IPv4 | – | não | R, O, L, S | Gateway IPv4. O nó só aceita um e ele pede um endereço. |
| `--address6` `<address>` | – | IPv6 com tamanho | – | não | R, O, L, S | Endereço IPv6, como `fd00::1/64`. |
| `--gateway6` `<address>` | – | IPv6 | – | não | R, O, L, S | Gateway IPv6. O nó só aceita um. |
| `--mtu` `<bytes>` | – | inteiro de 1280 a 65520 | – | não | R, O, L, S | Tamanho máximo do pacote. |
| `--no-autostart` | – | flag | `false` | não | R, O, L, S | A interface não sobe com o nó. Sem ela, sobe. |
| `--comment` `<text>` | – | texto | – | não | R, O, L, S | Comentário, que aparece também no Proxmox. |
| `--yes` | `-y` | flag | `false` | não | R, O, L, S | Confirma a ação sem perguntar. Obrigatória fora de um terminal interativo. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano sem enviar nada. |

#### Saída

Texto com o que foi gravado e o command que aplica. `data` traz `plan`, `changed`, `pending` (a diferença depois da gravação), `applyCommand` e `log`. Com `--dry-run`, traz `dryRun: true`, `plan` (`connection`, `node`, `type`, `name`, `values`, `touchesManagement`, `warning`, `method`, `path` e `params`) e `steps`. Cada item de `values` tem `field` e `value`.

#### Efeitos persistentes

Grava a mudança no nó como pendente, sem criar tarefa, e o registro da execução em `~/.setupvibe/logs/`. A rede em uso não muda até `proxmox network apply` ou até o nó reiniciar. Com `--dry-run`, nada é enviado nem gravado.

#### Permissões

O token precisa de `Sys.Modify` em `/nodes/<nó>` e de `Sys.Audit` para ler os nós. Dos papéis prontos, só `Administrator` tem `Sys.Modify`: crie um papel próprio. A partir do Proxmox VE 8, precisa também de `SDN.Use` ou `SDN.Audit` em `/sdn/zones/localnetwork` para ver as bridges, que sem isso somem da leitura sem erro. Na conexão local, o `pvesh` roda como root, direto ou por uma regra de `sudo` sem senha.

#### Recusas e exit codes

Sem `--type` ou `--name`, nome fora do formato ou já usado, opção de outro tipo, bond com menos de dois membros, membro que não é placa física, porta com endereço ou já usada em outra bridge ou bond, primária fora de `active-backup`, endereço sem máscara, gateway sem endereço ou segundo gateway do nó: `USAGE` (2).

Nó ou interface inexistente: `NOT_FOUND` (6). Nó offline: `NETWORK_OR_API` (5). Conexão com vários nós e sem `--node`: `USAGE` (2).

Sem `--yes` fora de um terminal interativo: `USAGE` (2). Pergunta respondida com não ou Ctrl+C: `INTERRUPTED` (130).

Resposta que passa de 10 segundos: `NETWORK_OR_API` (5). A mudança pode ter sido gravada; confira com `proxmox network list` antes de repetir.

Nenhuma conexão cadastrada ou nome inexistente em `--connection`: `NOT_FOUND` (6). Com mais de uma conexão e sem `--connection`: `USAGE` (2), com os nomes disponíveis.

Token recusado, certificado não aceito, servidor inacessível, sem resposta em 10 segundos ou com resposta inesperada: `NETWORK_OR_API` (5). Token ou usuário sem permissão: `PERMISSION` (7). Segredo do token ausente no cofre: `CREDENTIALS` (4). Banco de estado ilegível: `CONFIG` (3).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

O nome tem até 15 caracteres. Uma VLAN como `vmbr0.30` tira a base e o número do nome; uma de nome próprio, como `vlan30`, precisa de `--vlan-device` e `--vlan-id`, e um nome em outro formato só funciona com o `ifupdown2` no nó. Se uma porta ou um membro é da gerência, o plano avisa, e `apply` pede `--allow-management`. O modo `802.3ad` pede LACP no switch, e `balance-rr` e `balance-xor`, portas agrupadas nele. `active-backup`, `balance-tlb` e `balance-alb` funcionam com qualquer switch.

#### Exemplos

```bash
{{bin}} proxmox network create --node pve1 --type bridge --name vmbr1 --address 10.0.1.1/24 --dry-run   # plano de uma bridge interna, sem porta
```

```bash
{{bin}} proxmox network create --node pve1 --type bridge --name vmbr2 --ports eno2 --vlan-aware --yes   # bridge com porta, que leva VLANs
```

```bash
{{bin}} proxmox network create --node pve1 --type vlan --name vmbr0.30 --yes   # VLAN 30 sobre a vmbr0
```

```bash
{{bin}} proxmox network create --node pve1 --type vlan --name vlan40 --vlan-device vmbr0 --vlan-id 40 --yes   # VLAN de nome próprio
```

```bash
{{bin}} proxmox network create --node pve1 --type bond --name bond1 --members eno3,eno4 --bond-mode 802.3ad --yes --json   # bond com LACP, em JSON
```

### `{{bin}} proxmox network set`

Altera uma interface de rede de um nó. O que você não citar fica como está, e a mudança só entra em uso depois de `proxmox network apply`.

#### Sintaxe

```bash
{{bin}} proxmox network set <interface> [--connection <name>] [--node <node>] [--ports <interfaces>] [--vlan-aware | --no-vlan-aware] [--members <interfaces>] [--bond-mode <mode>] [--bond-primary <interface>] [--vlan-device <interface>] [--vlan-id <number>] [--address <address>] [--gateway <address>] [--address6 <address>] [--gateway6 <address>] [--mtu <bytes>] [--autostart | --no-autostart] [--comment <text>] [--allow-management] [--yes] [--dry-run]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `interface` | – | texto | – | sim | R, O, L, S | Nome da interface, como em `proxmox network list`. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--node` `<node>` | – | texto | – | não | R, O, L, S | Nó da interface. Dispensável quando a conexão só tem um. |
| `--ports` `<interfaces>` | – | lista por vírgula | – | não | R, O, L, S | Todas as portas de uma bridge, no lugar das atuais. Um valor vazio tira. |
| `--vlan-aware` | – | flag | `false` | não | R, O, L, S | A bridge leva as VLANs das máquinas. |
| `--no-vlan-aware` | – | flag | `false` | não | R, O, L, S | A bridge deixa de levar as VLANs das máquinas. |
| `--members` `<interfaces>` | – | lista por vírgula | – | não | R, O, L, S | Todos os membros de um bond, dois ou mais, no lugar dos atuais. |
| `--bond-mode` `<mode>` | – | `balance-rr`, `active-backup`, `balance-xor`, `broadcast`, `802.3ad`, `balance-tlb`, `balance-alb` | – | não | R, O, L, S | Modo novo do bond. Sair de `active-backup` tira a primária. |
| `--bond-primary` `<interface>` | – | texto | – | não | R, O, L, S | Membro preferido, só no modo `active-backup`. Um valor vazio tira. |
| `--vlan-device` `<interface>` | – | texto | – | não | R, O, L, S | Interface que leva uma VLAN de nome próprio, como `vlan30`. |
| `--vlan-id` `<number>` | – | inteiro de 1 a 4094 | – | não | R, O, L, S | Número de uma VLAN de nome próprio. |
| `--address` `<address>` | – | IPv4 com máscara | – | não | R, O, L, S | Endereço IPv4 do nó nesta interface, como `10.0.1.1/24`. Um valor vazio tira. |
| `--gateway` `<address>` | – | IPv4 | – | não | R, O, L, S | Gateway IPv4. O nó só aceita um e ele pede um endereço. Um valor vazio tira. |
| `--address6` `<address>` | – | IPv6 com tamanho | – | não | R, O, L, S | Endereço IPv6, como `fd00::1/64`. Um valor vazio tira. |
| `--gateway6` `<address>` | – | IPv6 | – | não | R, O, L, S | Gateway IPv6. O nó só aceita um. Um valor vazio tira. |
| `--mtu` `<bytes>` | – | inteiro de 1280 a 65520 | – | não | R, O, L, S | Tamanho máximo do pacote. Um valor vazio tira. |
| `--autostart` | – | flag | `false` | não | R, O, L, S | A interface sobe com o nó. |
| `--no-autostart` | – | flag | `false` | não | R, O, L, S | A interface não sobe com o nó. |
| `--comment` `<text>` | – | texto | – | não | R, O, L, S | Comentário, que aparece também no Proxmox. Um valor vazio tira. |
| `--allow-management` | – | flag | `false` | não | R, O, L, S | Aceita uma mudança que toca a interface por onde o nó é alcançado e pode tirá-lo da rede. |
| `--yes` | `-y` | flag | `false` | não | R, O, L, S | Confirma a ação sem perguntar. Obrigatória fora de um terminal interativo. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano sem enviar nada. |

#### Saída

Texto com o que foi gravado e o command que aplica. `data` traz `plan`, `changed`, `pending`, `applyCommand` e `log`. Com `--dry-run`, traz `dryRun: true`, `plan`, com `changes` (`field`, `current` e `next`), `touchesManagement`, `warning`, `method`, `path` e `params`, e `steps`. Quando nada muda, `changed` é `false` e nenhum pedido sai.

#### Efeitos persistentes

Grava a mudança no nó como pendente, sem criar tarefa, e o registro da execução em `~/.setupvibe/logs/`. A rede em uso não muda até `proxmox network apply` ou até o nó reiniciar. Com `--dry-run`, nada é enviado nem gravado.

#### Permissões

O token precisa de `Sys.Modify` em `/nodes/<nó>` e de `Sys.Audit` para ler os nós. Dos papéis prontos, só `Administrator` tem `Sys.Modify`: crie um papel próprio. A partir do Proxmox VE 8, precisa também de `SDN.Use` ou `SDN.Audit` em `/sdn/zones/localnetwork` para ver as bridges, que sem isso somem da leitura sem erro. Na conexão local, o `pvesh` roda como root, direto ou por uma regra de `sudo` sem senha.

#### Recusas e exit codes

Sem nenhum campo para mudar, opção de outro tipo, uma opção junto da oposta, valor inválido, porta já usada, segundo gateway, interface só de leitura, campo que uma placa física não aceita ou interface com DHCP sem endereço fixo novo: `USAGE` (2). Mudança que toca a gerência, ou qualquer uma quando ela não foi identificada, sem `--allow-management`: `USAGE` (2); o `--dry-run` mostra o plano com o aviso.

Nó ou interface inexistente: `NOT_FOUND` (6). Nó offline: `NETWORK_OR_API` (5). Conexão com vários nós e sem `--node`: `USAGE` (2).

Sem `--yes` fora de um terminal interativo: `USAGE` (2). Pergunta respondida com não ou Ctrl+C: `INTERRUPTED` (130).

Resposta que passa de 10 segundos: `NETWORK_OR_API` (5). A mudança pode ter sido gravada; confira com `proxmox network list` antes de repetir.

Nenhuma conexão cadastrada ou nome inexistente em `--connection`: `NOT_FOUND` (6). Com mais de uma conexão e sem `--connection`: `USAGE` (2), com os nomes disponíveis.

Token recusado, certificado não aceito, servidor inacessível, sem resposta em 10 segundos ou com resposta inesperada: `NETWORK_OR_API` (5). Token ou usuário sem permissão: `PERMISSION` (7). Segredo do token ausente no cofre: `CREDENTIALS` (4). Banco de estado ilegível: `CONFIG` (3).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Uma placa física só aceita `--comment`, `--mtu`, `--autostart` e `--no-autostart`. O Proxmox grava a interface inteira, então o SetupVibe reenvia os endereços que ela já tem. Qualquer mudança pela API desliga o DHCP e o endereço automático: informe um fixo com `--address` ou `--address6`, ou mude o arquivo de rede do nó. Escreva o valor vazio como `--gateway=`.

#### Exemplos

```bash
{{bin}} proxmox network set vmbr1 --node pve1 --address 10.0.2.1/24 --dry-run   # valores atuais e novos
```

```bash
{{bin}} proxmox network set vmbr1 --node pve1 --ports eno2,eno3 --yes   # troca as portas da bridge
```

```bash
{{bin}} proxmox network set vmbr1 --node pve1 --address= --gateway= --yes   # tira o endereço e o gateway
```

```bash
{{bin}} proxmox network set eno2 --node pve1 --comment backup --yes --json   # comentário numa placa física
```

```bash
{{bin}} proxmox network set vmbr0 --node pve1 --mtu 9000 --allow-management --yes   # muda a interface de gerência
```

### `{{bin}} proxmox network remove`

Remove uma bridge, uma VLAN ou um bond de um nó. A interface só sai de uso depois de `proxmox network apply`.

#### Sintaxe

```bash
{{bin}} proxmox network remove <interface> [--connection <name>] [--node <node>] [--yes] [--dry-run]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `interface` | – | texto | – | sim | R, O, L, S | Nome da interface, como em `proxmox network list`. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--node` `<node>` | – | texto | – | não | R, O, L, S | Nó da interface. Dispensável quando a conexão só tem um. |
| `--yes` | `-y` | flag | `false` | não | R, O, L, S | Confirma a ação sem perguntar. Obrigatória fora de um terminal interativo. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano sem enviar nada. |

#### Saída

Texto com o que foi gravado e o command que aplica. `data` traz `plan`, `changed`, `pending`, `applyCommand` e `log`. Com `--dry-run`, traz `dryRun: true`, `plan`, com `interface` (os valores dela), `usedBy` (máquinas, bridge ou bond e VLANs), `warning`, `method`, `path` e `params`, e `steps`.

#### Efeitos persistentes

Grava a mudança no nó como pendente, sem criar tarefa, e o registro da execução em `~/.setupvibe/logs/`. A rede em uso não muda até `proxmox network apply` ou até o nó reiniciar. Com `--dry-run`, nada é enviado nem gravado.

#### Permissões

O token precisa de `Sys.Modify` em `/nodes/<nó>` e de `Sys.Audit` para ler os nós. Dos papéis prontos, só `Administrator` tem `Sys.Modify`: crie um papel próprio. A partir do Proxmox VE 8, precisa também de `SDN.Use` ou `SDN.Audit` em `/sdn/zones/localnetwork` para ver as bridges, que sem isso somem da leitura sem erro. Na conexão local, o `pvesh` roda como root, direto ou por uma regra de `sudo` sem senha.

#### Recusas e exit codes

Interface física, só de leitura ou de gerência: `USAGE` (2). Nenhuma opção libera a remoção da gerência, das portas e dos membros dela. VLAN sobre a interface, ou interface que é porta ou membro de outra: o Proxmox recusa, com `NETWORK_OR_API` (5).

Nó ou interface inexistente: `NOT_FOUND` (6). Nó offline: `NETWORK_OR_API` (5). Conexão com vários nós e sem `--node`: `USAGE` (2).

Sem `--yes` fora de um terminal interativo: `USAGE` (2). Pergunta respondida com não ou Ctrl+C: `INTERRUPTED` (130).

Resposta que passa de 10 segundos: `NETWORK_OR_API` (5). A mudança pode ter sido gravada; confira com `proxmox network list` antes de repetir.

Nenhuma conexão cadastrada ou nome inexistente em `--connection`: `NOT_FOUND` (6). Com mais de uma conexão e sem `--connection`: `USAGE` (2), com os nomes disponíveis.

Token recusado, certificado não aceito, servidor inacessível, sem resposta em 10 segundos ou com resposta inesperada: `NETWORK_OR_API` (5). Token ou usuário sem permissão: `PERMISSION` (7). Segredo do token ausente no cofre: `CREDENTIALS` (4). Banco de estado ilegível: `CONFIG` (3).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

As máquinas ligadas à bridge ficam sem rede quando a remoção é aplicada, e o plano as cita. Ligue as placas a outra bridge antes, com `proxmox guest nic set`. Quando a gerência não foi identificada, o plano só avisa: confira o nome antes de aplicar.

#### Exemplos

```bash
{{bin}} proxmox network remove vmbr1 --node pve1 --dry-run   # quem usa a bridge
```

```bash
{{bin}} proxmox network remove vmbr1 --node pve1 --yes   # grava a remoção
```

```bash
{{bin}} proxmox network remove vmbr0.30 --node pve1 --yes   # tira uma VLAN
```

```bash
{{bin}} proxmox network remove bond1 --node pve2 --connection casa --yes   # bond de outra conexão
```

```bash
{{bin}} proxmox network remove vmbr1 --node pve1 --yes --json   # envelope JSON
```

### `{{bin}} proxmox network apply`

Põe em uso as mudanças de rede pendentes de um nó, recarregando a rede dele.

#### Sintaxe

```bash
{{bin}} proxmox network apply [--connection <name>] [--node <node>] [--allow-management] [--expect <digest>] [--yes] [--dry-run]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--node` `<node>` | – | texto | – | não | R, O, L, S | Nó da interface. Dispensável quando a conexão só tem um. |
| `--allow-management` | – | flag | `false` | não | R, O, L, S | Aceita uma mudança que toca a interface por onde o nó é alcançado e pode tirá-lo da rede. |
| `--expect` `<digest>` | – | 64 dígitos hexadecimais | – | não | R, O, L, S | Digest do plano lido, o `pendingDigest` de `--dry-run --json`. A execução só segue se as pendências ainda forem as mesmas. |
| `--yes` | `-y` | flag | `false` | não | R, O, L, S | Confirma a ação sem perguntar. Obrigatória fora de um terminal interativo. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano sem enviar nada. |

#### Saída

O plano mostra a diferença inteira em `Changes` e o digest dela em `Digest`. `data` traz `plan`, `changed`, `upid`, `exitStatus`, `network` (o estado do nó relido, ou `null` se a releitura falhar) e `log`. Com `--dry-run`, traz `dryRun: true`, `plan` (`connection`, `node`, `pending`, `pendingDigest`, `touchesManagement`, `warning`, `method`, `path` e `params`) e `steps`. Sem pendências, `changed` é `false` e nenhum pedido sai.

#### Efeitos persistentes

Recarrega a rede do nó por uma tarefa do Proxmox e grava o registro da execução em `~/.setupvibe/logs/`. Aplica tudo o que está pendente no nó, também o que foi mudado na interface do Proxmox. Com `--dry-run`, nada é enviado nem gravado.

#### Permissões

O token precisa de `Sys.Modify` em `/nodes/<nó>` e de `Sys.Audit` para ler os nós. Dos papéis prontos, só `Administrator` tem `Sys.Modify`: crie um papel próprio. A partir do Proxmox VE 8, precisa também de `SDN.Use` ou `SDN.Audit` em `/sdn/zones/localnetwork` para ver as bridges, que sem isso somem da leitura sem erro. Na conexão local, o `pvesh` roda como root, direto ou por uma regra de `sudo` sem senha.

#### Recusas e exit codes

Diferença que toca a gerência, ou gerência não identificada, sem `--allow-management`: `USAGE` (2). `--expect` fora do formato ou diferente das pendências atuais: `USAGE` (2), sem enviar nada. Pendências que esta conexão não lê: `USAGE` (2).

Nó ou interface inexistente: `NOT_FOUND` (6). Nó offline: `NETWORK_OR_API` (5). Conexão com vários nós e sem `--node`: `USAGE` (2).

Nó sem `ifupdown2` ou tarefa que falha: `NETWORK_OR_API` (5). Sem o pacote, as mudanças continuam gravadas e valem no próximo início do nó. Tarefa que passa de 120 segundos: `NETWORK_OR_API` (5); a mudança pode ter sido aplicada, então confira as tarefas do nó antes de repetir.

Sem `--yes` fora de um terminal interativo: `USAGE` (2). Pergunta respondida com não ou Ctrl+C: `INTERRUPTED` (130).

Nenhuma conexão cadastrada ou nome inexistente em `--connection`: `NOT_FOUND` (6). Com mais de uma conexão e sem `--connection`: `USAGE` (2), com os nomes disponíveis.

Token recusado, certificado não aceito, servidor inacessível, sem resposta em 10 segundos ou com resposta inesperada: `NETWORK_OR_API` (5). Token ou usuário sem permissão: `PERMISSION` (7). Segredo do token ausente no cofre: `CREDENTIALS` (4). Banco de estado ilegível: `CONFIG` (3).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Não há volta automática: se o nó ficar inalcançável, só o console dele recupera a rede. Numa conexão local, as pendências de outro nó do cluster não podem ser lidas, então `apply` recusa: use uma conexão pela API ou rode nesse nó. `--expect` é opcional aqui e obrigatório na execução pelo MCP. Com `--dry-run`, um digest diferente não recusa: o plano mostra as pendências atuais.

#### Exemplos

```bash
{{bin}} proxmox network apply --node pve1 --dry-run   # diferença e digest
```

```bash
{{bin}} proxmox network apply --node pve1   # mostra a diferença e pergunta
```

```bash
{{bin}} proxmox network apply --node pve1 --yes --json   # aplica e devolve a tarefa
```

```bash
{{bin}} proxmox network apply --node pve1 --allow-management --yes   # aceita tocar a gerência
```

```bash
{{bin}} proxmox network apply --node pve1 --expect 220412f3733cc933fbe2043169d54af0af7adcff7b96819e74f9c1fd2289d9a0 --yes   # só aplica o que foi lido
```

### `{{bin}} proxmox network revert`

Descarta as mudanças de rede pendentes de um nó. A rede em uso não muda.

#### Sintaxe

```bash
{{bin}} proxmox network revert [--connection <name>] [--node <node>] [--expect <digest>] [--yes] [--dry-run]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--node` `<node>` | – | texto | – | não | R, O, L, S | Nó da interface. Dispensável quando a conexão só tem um. |
| `--expect` `<digest>` | – | 64 dígitos hexadecimais | – | não | R, O, L, S | Digest do plano lido, o `pendingDigest` de `--dry-run --json`. A execução só segue se as pendências ainda forem as mesmas. |
| `--yes` | `-y` | flag | `false` | não | R, O, L, S | Confirma a ação sem perguntar. Obrigatória fora de um terminal interativo. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano sem enviar nada. |

#### Saída

O plano mostra a diferença inteira em `Changes` e o digest dela em `Digest`. `data` traz `plan`, `changed` e `log`. Com `--dry-run`, traz `dryRun: true`, `plan`, com `pending` e `pendingDigest`, e `steps`. Sem pendências, `changed` é `false` e nenhum pedido sai.

#### Efeitos persistentes

Apaga do nó tudo o que está pendente, também o que foi mudado na interface do Proxmox, sem criar tarefa, e grava o registro da execução em `~/.setupvibe/logs/`. Com `--dry-run`, nada é enviado nem gravado.

#### Permissões

O token precisa de `Sys.Modify` em `/nodes/<nó>` e de `Sys.Audit` para ler os nós. Dos papéis prontos, só `Administrator` tem `Sys.Modify`: crie um papel próprio. A partir do Proxmox VE 8, precisa também de `SDN.Use` ou `SDN.Audit` em `/sdn/zones/localnetwork` para ver as bridges, que sem isso somem da leitura sem erro. Na conexão local, o `pvesh` roda como root, direto ou por uma regra de `sudo` sem senha.

#### Recusas e exit codes

`--expect` fora do formato ou diferente das pendências atuais, ou pendências que esta conexão não lê: `USAGE` (2), sem enviar nada.

Nó ou interface inexistente: `NOT_FOUND` (6). Nó offline: `NETWORK_OR_API` (5). Conexão com vários nós e sem `--node`: `USAGE` (2).

Sem `--yes` fora de um terminal interativo: `USAGE` (2). Pergunta respondida com não ou Ctrl+C: `INTERRUPTED` (130).

Resposta que passa de 10 segundos: `NETWORK_OR_API` (5). A mudança pode ter sido gravada; confira com `proxmox network list` antes de repetir.

Nenhuma conexão cadastrada ou nome inexistente em `--connection`: `NOT_FOUND` (6). Com mais de uma conexão e sem `--connection`: `USAGE` (2), com os nomes disponíveis.

Token recusado, certificado não aceito, servidor inacessível, sem resposta em 10 segundos ou com resposta inesperada: `NETWORK_OR_API` (5). Token ou usuário sem permissão: `PERMISSION` (7). Segredo do token ausente no cofre: `CREDENTIALS` (4). Banco de estado ilegível: `CONFIG` (3).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Descarta tudo de uma vez: não dá para escolher uma interface. O que já foi aplicado não volta por aqui; mude com `proxmox network set` e aplique de novo. Numa conexão local, as pendências de outro nó do cluster não podem ser lidas, então `revert` recusa.

#### Exemplos

```bash
{{bin}} proxmox network revert --node pve1 --dry-run   # o que seria descartado
```

```bash
{{bin}} proxmox network revert --node pve1   # mostra a diferença e pergunta
```

```bash
{{bin}} proxmox network revert --node pve1 --yes   # descarta sem perguntar
```

```bash
{{bin}} proxmox network revert --node pve2 --connection casa --yes --json   # envelope JSON
```

```bash
{{bin}} proxmox network revert --node pve1 --expect 220412f3733cc933fbe2043169d54af0af7adcff7b96819e74f9c1fd2289d9a0 --yes   # só descarta o que foi lido
```

### `{{bin}} proxmox storage`

Mostra o armazenamento de cada nó com tipo, conteúdo aceito, uso e estado.

#### Sintaxe

```bash
{{bin}} proxmox storage [--connection <name>] [--node <node>] [--json]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--node` `<node>` | – | texto | – | não | R, O, L, S | Só o armazenamento deste nó. |

#### Saída

Tabela com `NAME`, `NODE`, `TYPE`, `CONTENT`, `USAGE`, `ACTIVE` e `SHARED`. `data` traz `connection` e `storage`, cada um com `name`, `node`, `type`, `content`, `usedBytes`, `totalBytes`, `active` e `shared`.

#### Efeitos persistentes

Nenhum. O comando só lê o servidor.

#### Permissões

Na conexão por API, o token precisa de `VM.Audit`, `Datastore.Audit` e `Sys.Audit` para ler. O SetupVibe não usa `sudo` nesse caso. Na conexão local, o `pvesh` roda como root: quem não é root precisa de uma regra de `sudo` sem senha para `/usr/bin/pvesh`.

#### Recusas e exit codes

Nenhuma conexão cadastrada ou nome inexistente em `--connection`: `NOT_FOUND` (6). Com mais de uma conexão e sem `--connection`: `USAGE` (2), com os nomes disponíveis.

Token recusado, certificado não aceito, servidor inacessível, sem resposta em 10 segundos ou com resposta inesperada: `NETWORK_OR_API` (5). Token ou usuário sem permissão: `PERMISSION` (7). Segredo do token ausente no cofre: `CREDENTIALS` (4). Banco de estado ilegível: `CONFIG` (3).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Um armazenamento compartilhado aparece uma vez por nó que o monta. O comando não lista os volumes guardados nele. Para ver as definições, com os campos de cada tipo, use `proxmox storage list`; para criar, alterar e remover, `proxmox storage create`, `set` e `remove`.

#### Exemplos

```bash
{{bin}} proxmox storage   # armazenamento de todos os nós
```

```bash
{{bin}} proxmox storage --node pve1   # só um nó
```

```bash
{{bin}} proxmox storage --connection casa   # escolhe a conexão
```

```bash
{{bin}} proxmox storage -c casa --json   # envelope JSON
```

```bash
{{bin}} proxmox storage --json | jq -r '.data.storage[] | select(.active == false) | .name'   # armazenamentos inativos
```

### `{{bin}} proxmox storage list`

Lista os armazenamentos definidos no servidor, com tipo, conteúdo, nós e estado, e o uso em cada nó.

#### Sintaxe

```bash
{{bin}} proxmox storage list [--connection <name>] [--type <type>] [--content <content>] [--node <node>] [--json]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--type` `<type>` | – | `dir`, `nfs`, `cifs`, `pbs`, `lvm`, `lvmthin`, `zfspool`, `other` | – | não | R, O, L, S | Só este tipo. `other` reúne o que é só leitura, como Ceph e iSCSI. |
| `--content` `<content>` | – | `images`, `rootdir`, `iso`, `vztmpl`, `backup`, `snippets`, `import`, `none` | – | não | R, O, L, S | Só os que aceitam este conteúdo. |
| `--node` `<node>` | – | texto | – | não | R, O, L, S | Só os que valem neste nó, com o uso nele. |

#### Saída

Tabela com `NAME`, `TYPE`, `STATE` (`on` ou `off`), `CONTENT`, `NODES`, `SHARED` e `USAGE`, que traz o uso em cada nó ou `inactive`. Linhas com `!` citam os nós offline e os que não puderam ser lidos.

`data` traz `connection`, `storages`, `offlineNodes` e `nodesNotRead`. Cada armazenamento tem `name`, `type`, `rawType` (o tipo no Proxmox), `content`, `nodes` (`null` quando vale em todos), `shared`, `enabled`, `editable`, `system`, `hasPassword`, `hasEncryptionKey`, `fields`, com os campos do tipo, e `usage`, com `node`, `active`, `total`, `used` e `available` em bytes.

#### Efeitos persistentes

Nenhum. O comando só lê o servidor.

#### Permissões

O token precisa de `Datastore.Audit` em `/storage` e de `Sys.Audit` para ler os nós. O papel `PVEAuditor` cobre a leitura. O Proxmox esconde, sem erro, os armazenamentos que o token não pode ver. Na conexão local, o `pvesh` roda como root: quem não é root precisa de uma regra de `sudo` sem senha para `/usr/bin/pvesh`.

#### Recusas e exit codes

Nó inexistente em `--node`: `NOT_FOUND` (6), com os nós existentes. Nó offline em `--node`: `NETWORK_OR_API` (5). Tipo ou conteúdo fora da lista: `USAGE` (2). Nenhum armazenamento visível para o token: `PERMISSION` (7).

Nenhuma conexão cadastrada ou nome inexistente em `--connection`: `NOT_FOUND` (6). Com mais de uma conexão e sem `--connection`: `USAGE` (2), com os nomes disponíveis.

Token recusado, certificado não aceito, servidor inacessível, sem resposta em 10 segundos ou com resposta inesperada: `NETWORK_OR_API` (5). Token ou usuário sem permissão: `PERMISSION` (7). Segredo do token ausente no cofre: `CREDENTIALS` (4). Banco de estado ilegível: `CONFIG` (3).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

`hasPassword` é deduzido: o Proxmox não informa se há senha, e todo `pbs` e todo `cifs` com usuário precisam de uma. Um armazenamento desligado aparece com `off`. Para o uso de cada nó numa linha própria, use `proxmox storage`.

#### Exemplos

```bash
{{bin}} proxmox storage list   # armazenamentos definidos no servidor
```

```bash
{{bin}} proxmox storage list --type nfs --content backup   # só os NFS que aceitam backup
```

```bash
{{bin}} proxmox storage list --node pve1   # só os que valem num nó
```

```bash
{{bin}} proxmox storage list -c casa --json   # envelope JSON
```

```bash
{{bin}} proxmox storage list --json | jq -r '.data.storages[] | select(any(.usage[]; .active == false)) | .name'   # inativos em algum nó
```

### `{{bin}} proxmox storage show`

Mostra um armazenamento definido, com os campos do tipo, o uso em cada nó e quem o usa.

#### Sintaxe

```bash
{{bin}} proxmox storage show <storage> [--connection <name>] [--json]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `storage` | – | texto | – | sim | R, O, L, S | Nome do armazenamento, como em `proxmox storage list`. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |

#### Saída

Texto com tipo, conteúdo, nós, estado e campos do tipo, seguido de `Usage` e `Used by`: discos, imagens, backups e snippets em cada nó, máquinas com disco nele e agendamentos de backup. Senha e chave de criptografia aparecem só como `set, never shown`. Linhas com `!` dizem o que não pôde ser lido.

`data` traz `connection` e `storage`, com os campos de `proxmox storage list` e `usedBy`: `nodes` (`node`, `disks`, `images`, `backups` e `snippets`), `nodesNotRead`, `guests` (`vmid`, `name`, `type`, `node`, `status` e `running`), `guestsNotRead` e `jobs` (`id`, `schedule` e `enabled`), que vem `null` quando os agendamentos não puderam ser lidos.

#### Efeitos persistentes

Nenhum. O comando só lê o servidor.

#### Permissões

O token precisa de `Datastore.Audit` em `/storage`, `VM.Audit` para ver as máquinas e `Sys.Audit` para ler nós e agendamentos. O papel `PVEAuditor` cobre os três, mas o Proxmox só mostra a ele os discos e os backups que ele pode usar: as contagens podem vir menores, sem erro. Com `Datastore.Allocate`, elas vêm completas. Na conexão local, o `pvesh` roda como root, direto ou por uma regra de `sudo` sem senha.

#### Recusas e exit codes

Sem o nome do armazenamento: `USAGE` (2). Armazenamento inexistente ou que o token não pode ver: `NOT_FOUND` (6), com os existentes.

Nenhuma conexão cadastrada ou nome inexistente em `--connection`: `NOT_FOUND` (6). Com mais de uma conexão e sem `--connection`: `USAGE` (2), com os nomes disponíveis.

Token recusado, certificado não aceito, servidor inacessível, sem resposta em 10 segundos ou com resposta inesperada: `NETWORK_OR_API` (5). Token ou usuário sem permissão: `PERMISSION` (7). Segredo do token ausente no cofre: `CREDENTIALS` (4). Banco de estado ilegível: `CONFIG` (3).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

A senha e a chave de criptografia nunca aparecem: o Proxmox não devolve o valor. O comando conta os volumes, mas não os lista: use `proxmox images` e `proxmox backup list`.

#### Exemplos

```bash
{{bin}} proxmox storage show local   # armazenamento do sistema
```

```bash
{{bin}} proxmox storage show nas   # campos, uso e quem usa
```

```bash
{{bin}} proxmox storage show nas --connection casa   # escolhe a conexão
```

```bash
{{bin}} proxmox storage show nas --json   # envelope JSON
```

```bash
{{bin}} proxmox storage show nas --json | jq -r '.data.storage.usage[] | select(.active) | .node'   # nós que alcançam o armazenamento
```

### `{{bin}} proxmox storage create`

Define um armazenamento sobre uma pasta, um servidor NFS ou CIFS, um Proxmox Backup Server, LVM, LVM-thin ou ZFS que já existe. Nada é formatado.

#### Sintaxe

```bash
{{bin}} proxmox storage create <storage> --type <type> [--connection <name>] [--content <list>] [--nodes <nodes>] [--path <path>] [--server <host>] [--export <path>] [--mount-options <options>] [--share <share>] [--username <user>] [--domain <domain>] [--smb-version <version>] [--datastore <datastore>] [--namespace <namespace>] [--fingerprint <fingerprint>] [--vgname <group>] [--thinpool <pool>] [--pool <pool>] [--prune-backups <rules>] [--password-stdin | --password-env <variable>] [--disable] [--yes] [--dry-run]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `storage` | – | texto | – | sim | R, O, L, S | Nome do armazenamento novo. Começa com letra, tem dois caracteres ou mais e não muda depois. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--type` `<type>` | – | `dir`, `nfs`, `cifs`, `pbs`, `lvm`, `lvmthin`, `zfspool` | – | sim | R, O, L, S | Tipo do armazenamento. |
| `--content` `<list>` | – | lista por vírgula | – | não | R, O, L, S | O que ele aceita: `images`, `rootdir`, `iso`, `vztmpl`, `backup`, `snippets`, `import`, `none`. Sem ela, vale o padrão do tipo, em Limites. |
| `--nodes` `<nodes>` | – | lista por vírgula | – | não | R, O, L, S | Só estes nós. Sem ela, vale em todos. |
| `--path` `<path>` | – | caminho absoluto | – | não | R, O, L, S | Pasta de um `dir`. Obrigatória nele. |
| `--server` `<host>` | – | texto | – | não | R, O, L, S | Endereço ou nome do servidor de um `nfs`, `cifs` ou `pbs`, sem protocolo. Obrigatória nos três. |
| `--export` `<path>` | – | caminho absoluto | – | não | R, O, L, S | Caminho exportado pelo servidor NFS. Obrigatória num `nfs`. |
| `--mount-options` `<options>` | – | lista por vírgula | – | não | R, O, L, S | Opções de montagem de um `nfs` ou `cifs`. Não aceita senha. |
| `--share` `<share>` | – | texto | – | não | R, O, L, S | Compartilhamento do servidor CIFS. Obrigatória num `cifs`. |
| `--username` `<user>` | – | texto | – | não | R, O, L, S | Usuário de um `cifs`, que então precisa de senha, ou `usuário@realm` de um `pbs`. |
| `--domain` `<domain>` | – | texto | – | não | R, O, L, S | Domínio do usuário de um `cifs`. |
| `--smb-version` `<version>` | – | `default`, `2.0`, `2.1`, `3`, `3.0`, `3.11` | – | não | R, O, L, S | Versão do protocolo SMB de um `cifs`. |
| `--datastore` `<datastore>` | – | texto | – | não | R, O, L, S | Datastore do Proxmox Backup Server. Obrigatória num `pbs`. |
| `--namespace` `<namespace>` | – | texto | – | não | R, O, L, S | Namespace do datastore, como `lab/web`. |
| `--fingerprint` `<fingerprint>` | – | texto | – | não | R, O, L, S | Impressão digital SHA-256 do certificado de um `pbs`, com 32 pares hexadecimais. Necessária quando o certificado não é de uma autoridade reconhecida. |
| `--vgname` `<group>` | – | texto | – | não | R, O, L, S | Grupo de volumes de um `lvm` ou `lvmthin`. Obrigatória nos dois. |
| `--thinpool` `<pool>` | – | texto | – | não | R, O, L, S | Thin pool de um `lvmthin`. Obrigatória nele. |
| `--pool` `<pool>` | – | texto | – | não | R, O, L, S | Pool ou dataset de um `zfspool`. Obrigatória nele. |
| `--prune-backups` `<rules>` | – | texto | – | não | R, O, L, S | Backups que ficam, como `keep-last=3,keep-daily=7`, ou `keep-all=1` sozinho. Vale em `dir`, `nfs`, `cifs` e `pbs`. |
| `--password-stdin` | – | flag | `false` | não | R, O, L, S | Lê a senha de um `cifs` ou `pbs` pela entrada padrão. Não recebe valor e não combina com `--password-env`. |
| `--password-env` `<variable>` | – | texto | – | não | R, O, L, S | Nome da variável de ambiente que guarda a senha de um `cifs` ou `pbs`. Nunca escreva a senha aqui. |
| `--disable` | – | flag | `false` | não | R, O, L, S | Cria desligado. |
| `--yes` | `-y` | flag | `false` | não | R, O, L, S | Confirma a ação sem perguntar. Obrigatória fora de um terminal interativo. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano sem enviar nada. |

#### Saída

Texto com o armazenamento criado e o comando que confere se os nós o alcançam. `data` traz `plan`, `changed` e `log`. Com `--dry-run`, traz `dryRun: true`, `plan` (`connection`, `name`, `type`, `content`, `contentDefault`, `nodes`, `enabled`, `fields`, `password`, `note`, `warning`, `method`, `path` e `params`) e `steps`. `password` traz só `set` ou `null`, e `params` não inclui a senha.

#### Efeitos persistentes

Grava a definição no Proxmox, sem criar tarefa, e o log da execução em `~/.setupvibe/logs/`. A senha vai só para o Proxmox: não fica no plano, no log nem no cofre do SetupVibe. Com `--dry-run`, nada é enviado nem gravado.

#### Permissões

O token precisa de `Datastore.Allocate` em `/storage`, além de `Datastore.Audit` e `Sys.Audit` para ler. Um papel dado só em `/storage/<nome>` não basta. O papel `PVEDatastoreAdmin` em `/storage` cobre os dois privilégios de armazenamento. Na conexão local, o `pvesh` roda como root, direto ou por uma regra de `sudo` sem senha.

#### Recusas e exit codes

Sem `--type` ou sem um campo obrigatório do tipo, campo de outro tipo, conteúdo que o tipo não aceita, nome inválido ou já usado, servidor com protocolo, impressão digital ou retenção fora do formato: `USAGE` (2). Nó inexistente em `--nodes`: `NOT_FOUND` (6).

`pbs` ou `cifs` com usuário sem senha, senha num `cifs` sem usuário ou num tipo que não tem senha, senha vazia ou com mais de uma linha, senha em `--mount-options`, as duas opções de senha juntas ou variável de `--password-env` vazia: `USAGE` (2). Senha numa conexão local: `USAGE` (2), porque o `pvesh` só a recebe como argumento, visível para outros usuários do nó. A mensagem não repete a senha.

Servidor que o Proxmox não alcança, ou grupo de volumes ou pool que não existe no nó: `NETWORK_OR_API` (5), com a mensagem do Proxmox.

Sem `--yes` fora de um terminal interativo: `USAGE` (2). Pergunta respondida com não ou Ctrl+C: `INTERRUPTED` (130).

Resposta que passa de 10 segundos: `NETWORK_OR_API` (5). A mudança pode ter sido gravada; confira com `proxmox storage list` antes de repetir.

Nenhuma conexão cadastrada ou nome inexistente em `--connection`: `NOT_FOUND` (6). Com mais de uma conexão e sem `--connection`: `USAGE` (2), com os nomes disponíveis.

Token recusado, certificado não aceito, servidor inacessível, sem resposta em 10 segundos ou com resposta inesperada: `NETWORK_OR_API` (5). Token ou usuário sem permissão: `PERMISSION` (7). Segredo do token ausente no cofre: `CREDENTIALS` (4). Banco de estado ilegível: `CONFIG` (3).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Conteúdo padrão: `images` e `rootdir` em `dir`, `lvmthin` e `zfspool`; `images` em `nfs`, `cifs` e `lvm`; `backup` em `pbs`. `lvm`, `lvmthin` e `zfspool` só aceitam `images` e `rootdir`; `pbs`, só `backup` ou `none`; `none` não vale em `nfs` e `cifs`, e é usado sozinho.

Um `cifs` sem usuário entra como convidado. O grupo de volumes, o thin pool e o pool ZFS precisam existir: o comando não cria nem formata disco. Num `dir` que é ponto de montagem, monte o disco antes, porque o Proxmox cria a pasta que falta no disco do sistema. Ceph, iSCSI e os demais tipos são criados no Proxmox. O comando não gera chave de criptografia para um `pbs`.

#### Exemplos

```bash
{{bin}} proxmox storage create nas --type nfs --server 10.0.0.5 --export /volume1/pve --content backup,iso --dry-run   # plano de um NAS por NFS
```

```bash
{{bin}} proxmox storage create dados --type dir --path /mnt/dados --content images,backup --nodes pve1 --yes   # pasta de um nó só
```

```bash
{{bin}} proxmox storage create fotos --type cifs --server nas --share pve --username backup --password-env CIFS_PASSWORD --yes   # CIFS com a senha numa variável
```

```bash
printf '%s' "$PBS_PASSWORD" | {{bin}} proxmox storage create pbs --type pbs --server 10.0.0.9 --datastore main --username backup@pbs --fingerprint "$PBS_FINGERPRINT" --password-stdin --yes   # senha pela entrada padrão
```

```bash
{{bin}} proxmox storage create thin1 --type lvmthin --vgname pve --thinpool data --yes --json   # LVM-thin que já existe, em JSON
```

### `{{bin}} proxmox storage set`

Altera um armazenamento definido, troca a senha dele ou o liga e desliga. O que não for citado fica como está.

#### Sintaxe

```bash
{{bin}} proxmox storage set <storage> [--connection <name>] [--content <list>] [--nodes <nodes>] [--mount-options <options>] [--username <user>] [--domain <domain>] [--smb-version <version>] [--namespace <namespace>] [--fingerprint <fingerprint>] [--prune-backups <rules>] [--password-stdin | --password-env <variable>] [--enable | --disable] [--force] [--yes] [--dry-run]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `storage` | – | texto | – | sim | R, O, L, S | Nome do armazenamento, como em `proxmox storage list`. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--content` `<list>` | – | lista por vírgula | – | não | R, O, L, S | O que ele aceita. A lista substitui a atual. |
| `--nodes` `<nodes>` | – | lista por vírgula | – | não | R, O, L, S | Só estes nós. A lista substitui a atual, e o valor vazio vale para todos. |
| `--mount-options` `<options>` | – | lista por vírgula | – | não | R, O, L, S | Opções de montagem de um `nfs` ou `cifs`, sem senha. O valor vazio tira. |
| `--username` `<user>` | – | texto | – | não | R, O, L, S | Usuário de um `cifs` ou `usuário@realm` de um `pbs`. Pode ser trocado, mas não tirado. |
| `--domain` `<domain>` | – | texto | – | não | R, O, L, S | Domínio do usuário de um `cifs`. O valor vazio tira. |
| `--smb-version` `<version>` | – | `default`, `2.0`, `2.1`, `3`, `3.0`, `3.11` | – | não | R, O, L, S | Versão do protocolo SMB de um `cifs`. `default` volta à escolha automática. |
| `--namespace` `<namespace>` | – | texto | – | não | R, O, L, S | Namespace do datastore de um `pbs`. O valor vazio tira. |
| `--fingerprint` `<fingerprint>` | – | texto | – | não | R, O, L, S | Impressão digital SHA-256 do certificado de um `pbs`. O valor vazio tira. |
| `--prune-backups` `<rules>` | – | texto | – | não | R, O, L, S | Backups que ficam, como `keep-last=3,keep-daily=7`, ou `keep-all=1` sozinho. O valor vazio tira. |
| `--password-stdin` | – | flag | `false` | não | R, O, L, S | Lê a senha de um `cifs` ou `pbs` pela entrada padrão. Não recebe valor e não combina com `--password-env`. |
| `--password-env` `<variable>` | – | texto | – | não | R, O, L, S | Nome da variável de ambiente que guarda a senha de um `cifs` ou `pbs`. Nunca escreva a senha aqui. |
| `--enable` | – | flag | `false` | não | R, O, L, S | Liga. Não combina com `--disable`. |
| `--disable` | – | flag | `false` | não | R, O, L, S | Desliga. Os dados ficam onde estão. |
| `--force` | – | flag | `false` | não | R, O, L, S | Desliga, ou tira de um nó, mesmo com máquinas ligadas que têm disco nele. |
| `--yes` | `-y` | flag | `false` | não | R, O, L, S | Confirma a ação sem perguntar. Obrigatória fora de um terminal interativo. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano sem enviar nada. |

#### Saída

Texto com a mudança e o aviso, quando houver. `data` traz `plan`, `changed` e `log`. Com `--dry-run`, traz `dryRun: true`, `plan` (`connection`, `name`, `type`, `changes`, `password`, `needsForce`, `warning`, `method`, `path` e `params`) e `steps`. Cada item de `changes` tem `field`, `current` e `next`. `password` traz só `changed` ou `null`. Com os valores que ele já tem, `changed` vem `false` e nada é enviado.

#### Efeitos persistentes

Muda a definição no Proxmox na hora, sem criar tarefa, e grava o log em `~/.setupvibe/logs/`. O comando envia o código da versão lida: se alguém mudou os armazenamentos nesse meio tempo, o Proxmox recusa. Com `--dry-run`, nada é enviado nem gravado.

#### Permissões

O token precisa de `Datastore.Allocate` em `/storage`, `Datastore.Audit` e `Sys.Audit` para ler, e `VM.Audit` para ver as máquinas que usam o armazenamento. Sem `VM.Audit`, o aviso sobre elas não aparece. Um papel dado só em `/storage/<nome>` não basta. Na conexão local, o `pvesh` roda como root, direto ou por uma regra de `sudo` sem senha.

#### Recusas e exit codes

Nada para mudar, conteúdo que o tipo não aceita, campo de outro tipo, valor fora do formato, usuário vazio ou `--enable` junto de `--disable`: `USAGE` (2). Pasta, servidor, exportação, compartilhamento, datastore, grupo de volumes, thin pool, pool e tipo não mudam depois da criação: `USAGE` (2). Tipo só leitura, como Ceph: `USAGE` (2). Armazenamento ou nó inexistente: `NOT_FOUND` (6).

Desligar, ou tirar de um nó, com máquinas ligadas que têm disco nele, ou com uma máquina que não pôde ser lida, sem `--force`: `USAGE` (2), com a lista delas. `local` nunca é desligado nem limitado a alguns nós: `USAGE` (2).

Senha num armazenamento sem usuário ou de um tipo que não tem senha, vazia, ou numa conexão local: `USAGE` (2). A mensagem não repete a senha.

Sem `--yes` fora de um terminal interativo: `USAGE` (2). Pergunta respondida com não ou Ctrl+C: `INTERRUPTED` (130).

Resposta que passa de 10 segundos: `NETWORK_OR_API` (5). A mudança pode ter sido gravada; confira com `proxmox storage list` antes de repetir.

Nenhuma conexão cadastrada ou nome inexistente em `--connection`: `NOT_FOUND` (6). Com mais de uma conexão e sem `--connection`: `USAGE` (2), com os nomes disponíveis.

Token recusado, certificado não aceito, servidor inacessível, sem resposta em 10 segundos ou com resposta inesperada: `NETWORK_OR_API` (5). Token ou usuário sem permissão: `PERMISSION` (7). Segredo do token ausente no cofre: `CREDENTIALS` (4). Banco de estado ilegível: `CONFIG` (3).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Para mudar um campo fixo, remova a definição, que deixa os dados onde estão, e crie outra. Tirar um conteúdo esconde o que já existe dele, sem apagar. Os agendamentos de backup que usam um armazenamento desligado falham. Ao trocar só o usuário de um `pbs`, a senha guardada passa a valer com o usuário novo. Um valor vazio é escrito com `=`, como `--nodes=`.

#### Exemplos

```bash
{{bin}} proxmox storage set nas --content backup,iso,vztmpl --dry-run   # plano de aceitar templates também
```

```bash
{{bin}} proxmox storage set nas --nodes= --yes   # volta a valer em todos os nós
```

```bash
{{bin}} proxmox storage set nas --prune-backups keep-last=3,keep-daily=7 --yes   # quantos backups ficam
```

```bash
printf '%s' "$PBS_PASSWORD" | {{bin}} proxmox storage set pbs --password-stdin --yes   # troca a senha
```

```bash
{{bin}} proxmox storage set nas --disable --yes --json   # desliga, em JSON
```

### `{{bin}} proxmox storage remove`

Tira do Proxmox a definição de um armazenamento. Os dados ficam onde estão.

#### Sintaxe

```bash
{{bin}} proxmox storage remove <storage> [--connection <name>] [--yes] [--dry-run]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `storage` | – | texto | – | sim | R, O, L, S | Nome do armazenamento, como em `proxmox storage list`. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--yes` | `-y` | flag | `false` | não | R, O, L, S | Confirma a ação sem perguntar. Obrigatória fora de um terminal interativo. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano sem enviar nada. |

#### Saída

Texto com a definição removida e os avisos. `data` traz `plan`, `changed`, `removed: true` e `log`. Com `--dry-run`, traz `dryRun: true`, `plan` (`connection`, `name`, `storage`, com o detalhe de `proxmox storage show`, `note`, `warning`, `method`, `path` e `params`) e `steps`.

#### Efeitos persistentes

Tira a definição do Proxmox na hora, sem criar tarefa, e grava o log em `~/.setupvibe/logs/`. Discos, imagens e backups não são apagados. O Proxmox apaga a senha guardada e a cópia da chave de criptografia de um `pbs`. Com `--dry-run`, nada é enviado nem gravado.

#### Permissões

O token precisa de `Datastore.Allocate` em `/storage`, `Datastore.Audit` e `Sys.Audit` para ler, e `VM.Audit` para ver as máquinas com disco nele. Dê `VM.Audit` em `/vms`: sem ele, a proteção não enxerga as máquinas. Na conexão local, o `pvesh` roda como root, direto ou por uma regra de `sudo` sem senha.

#### Recusas e exit codes

Máquina com disco nele, mesmo desligada ou com o disco desconectado, ou máquina que não pôde ser lida: `USAGE` (2), com a lista. Não há opção que force a remoção. `local` e os tipos só leitura: `USAGE` (2). Armazenamento inexistente: `NOT_FOUND` (6).

Sem `--yes` fora de um terminal interativo: `USAGE` (2). Pergunta respondida com não ou Ctrl+C: `INTERRUPTED` (130).

Resposta que passa de 10 segundos: `NETWORK_OR_API` (5). A mudança pode ter sido gravada; confira com `proxmox storage list` antes de repetir.

Nenhuma conexão cadastrada ou nome inexistente em `--connection`: `NOT_FOUND` (6). Com mais de uma conexão e sem `--connection`: `USAGE` (2), com os nomes disponíveis.

Token recusado, certificado não aceito, servidor inacessível, sem resposta em 10 segundos ou com resposta inesperada: `NETWORK_OR_API` (5). Token ou usuário sem permissão: `PERMISSION` (7). Segredo do token ausente no cofre: `CREDENTIALS` (4). Banco de estado ilegível: `CONFIG` (3).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

O plano avisa sobre imagens, backups, snippets e discos sem máquina que deixam de aparecer e sobre agendamentos que ficam sem destino. Para voltar a vê-los, crie a definição outra vez com os mesmos campos. Se os backups de um `pbs` são criptografados, guarde a chave fora do nó antes de remover: sem ela, eles não podem ser lidos.

#### Exemplos

```bash
{{bin}} proxmox storage remove nas --dry-run   # mostra o que deixa de aparecer
```

```bash
{{bin}} proxmox storage remove nas   # pergunta antes de remover
```

```bash
{{bin}} proxmox storage remove nas --yes   # remove sem perguntar
```

```bash
{{bin}} proxmox storage remove nas --connection casa --yes   # escolhe a conexão
```

```bash
{{bin}} proxmox storage remove nas --yes --json   # envelope JSON
```

### `{{bin}} proxmox access`

Reúne o controle de acesso do Proxmox: usuários, grupos, papéis, tokens de API e permissões.

#### Sintaxe

```bash
{{bin}} proxmox access <subcommand> [options]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

Nenhuma.

#### Saída

Sem subcommand, a ajuda do grupo com a lista de subcommands.

| Subcommand | O que trata |
| --- | --- |
| `user` | pessoas e programas com conta no servidor |
| `group` | conjuntos de usuários, que recebem a permissão uma vez |
| `role` | papéis, que são conjuntos de privilégios |
| `token` | acesso de um programa sem a senha do usuário |
| `acl` | permissões: um papel, num caminho, para alguém |
| `permissions` | o que vale de fato, com grupos e caminhos somados |

#### Efeitos persistentes

Nenhum.

#### Permissões

Nenhuma para ver a ajuda. As permissões do token estão em cada subcommand.

#### Recusas e exit codes

Sem subcommand, imprime a ajuda do grupo e sai com `USAGE` (2).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Usuário e token novos não podem nada até receberem um papel num caminho. O SetupVibe não remove nem desliga o usuário e o token da própria conexão.

#### Exemplos

```bash
{{bin}} proxmox access user list   # usuários do servidor
```

```bash
{{bin}} proxmox access role list   # papéis e privilégios
```

```bash
{{bin}} proxmox access token list   # tokens, sem os segredos
```

```bash
{{bin}} proxmox access permissions   # o que esta conexão pode
```

```bash
{{bin}} proxmox access --help   # ajuda do grupo
```

### `{{bin}} proxmox access user`

Reúne a leitura e a mudança dos usuários do Proxmox: `list`, `show`, `create`, `set` e `remove`.

#### Sintaxe

```bash
{{bin}} proxmox access user <subcommand> [options]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

Nenhuma.

#### Saída

Sem subcommand, a ajuda do grupo com a lista de subcommands.

#### Efeitos persistentes

Nenhum.

#### Permissões

Nenhuma para ver a ajuda. As permissões do token estão em cada subcommand.

#### Recusas e exit codes

Sem subcommand, imprime a ajuda do grupo e sai com `USAGE` (2).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

O usuário é sempre escrito com o realm: `ana@pve` e `ana@pam` são contas diferentes. A senha só entra na criação, no realm `pve`. A troca de senha fica na interface do Proxmox ou no nó, com `pveum passwd`.

#### Exemplos

```bash
{{bin}} proxmox access user list   # todos os usuários
```

```bash
{{bin}} proxmox access user show ana@pve   # um usuário com as permissões
```

```bash
{{bin}} proxmox access user create ana@pve --groups ops --dry-run   # plano da criação
```

```bash
{{bin}} proxmox access user set ana@pve --disable --dry-run   # plano de desligar
```

```bash
{{bin}} proxmox access user --help   # ajuda do grupo
```

### `{{bin}} proxmox access user list`

Lista os usuários com realm, nome, e-mail, grupos, estado, validade e quantidade de tokens.

#### Sintaxe

```bash
{{bin}} proxmox access user list [--connection <name>]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |

#### Saída

Tabela `USER`, `REALM`, `NAME`, `E-MAIL`, `GROUPS`, `STATE` (`on` ou `off`), `EXPIRES`, `TOKENS` e `NOTE`, com `this connection` no usuário da conexão. `data` traz `connection`, `users` e `complete`. Cada usuário tem `userid`, `user`, `realm`, `email`, `firstname`, `lastname`, `comment`, `groups`, `enabled`, `expire`, `tokens`, `self` e `protected`. Quando o token não enxerga tudo, a saída avisa que a lista pode estar incompleta e `complete` vem `false`.

#### Efeitos persistentes

Nenhum. Só leitura.

#### Permissões

Para ver tudo, o token precisa de `Sys.Audit` ou `User.Modify` em `/access/groups`. Sem isso, o Proxmox devolve só o que o token alcança. Na conexão local, o `pvesh` roda como root, direto ou por uma regra de `sudo` sem senha.

#### Recusas e exit codes

Nenhuma conexão cadastrada ou nome inexistente em `--connection`: `NOT_FOUND` (6). Com mais de uma conexão e sem `--connection`: `USAGE` (2), com os nomes disponíveis.

Token recusado, certificado não aceito, servidor inacessível, sem resposta em 10 segundos ou com resposta inesperada: `NETWORK_OR_API` (5). Token ou usuário sem permissão: `PERMISSION` (7). Segredo do token ausente no cofre: `CREDENTIALS` (4). Banco de estado ilegível: `CONFIG` (3).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

`tokens` é só a quantidade. Os nomes estão em `proxmox access token list`.

#### Exemplos

```bash
{{bin}} proxmox access user list   # todos os usuários
```

```bash
{{bin}} proxmox access user list --connection casa   # usuários de uma conexão
```

```bash
{{bin}} proxmox access user list -c casa   # com o alias da option
```

```bash
{{bin}} proxmox access user list --json   # envelope JSON
```

```bash
{{bin}} proxmox access user list --connection casa --json   # conexão escolhida, em JSON
```

### `{{bin}} proxmox access user show`

Mostra um usuário com os grupos, os tokens e as permissões dadas a ele e aos grupos dele.

#### Sintaxe

```bash
{{bin}} proxmox access user show <user> [--connection <name>]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `user` | – | texto | – | sim | R, O, L, S | Usuário com o realm, `usuario@realm`, como `ana@pve`. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |

#### Saída

Linhas `Name`, `E-mail`, `Comment`, `Enabled`, `Expires`, `Groups`, `Tokens` e `Permissions`. `data` traz `connection` e `user`, com os campos de `proxmox access user list`, os `tokens` como lista, `permissions` e `complete`. Quando o token não enxerga tudo, a saída avisa que a lista pode estar incompleta e `complete` vem `false`.

#### Efeitos persistentes

Nenhum. Só leitura.

#### Permissões

Para ver tudo, o token precisa de `Sys.Audit` ou `User.Modify` em `/access/groups`. Sem isso, o Proxmox devolve só o que o token alcança. Para ver todas as permissões, o token precisa de `Sys.Audit` em `/access`. Na conexão local, o `pvesh` roda como root, direto ou por uma regra de `sudo` sem senha.

#### Recusas e exit codes

Usuário sem realm ou com formato inválido: `USAGE` (2). Usuário inexistente: `NOT_FOUND` (6).

Nenhuma conexão cadastrada ou nome inexistente em `--connection`: `NOT_FOUND` (6). Com mais de uma conexão e sem `--connection`: `USAGE` (2), com os nomes disponíveis.

Token recusado, certificado não aceito, servidor inacessível, sem resposta em 10 segundos ou com resposta inesperada: `NETWORK_OR_API` (5). Token ou usuário sem permissão: `PERMISSION` (7). Segredo do token ausente no cofre: `CREDENTIALS` (4). Banco de estado ilegível: `CONFIG` (3).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Mostra as permissões como foram dadas. Para o que vale de fato, use `proxmox access permissions --subject ana@pve`.

#### Exemplos

```bash
{{bin}} proxmox access user show ana@pve   # um usuário
```

```bash
{{bin}} proxmox access user show root@pam   # o administrador do Proxmox
```

```bash
{{bin}} proxmox access user show ana@pve --connection casa   # escolhe a conexão
```

```bash
{{bin}} proxmox access user show ana@pve --json   # envelope JSON
```

```bash
{{bin}} proxmox access user show ana@pve -c casa --json   # conexão escolhida, em JSON
```

### `{{bin}} proxmox access user create`

Cria um usuário, com ou sem senha.

#### Sintaxe

```bash
{{bin}} proxmox access user create <user> [--connection <name>] [--email <address>] [--firstname <name>] [--lastname <name>] [--comment <text>] [--groups <groups>] [--expire <date>] [--password-stdin | --password-env <variable>] [--disable] [--yes] [--dry-run]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `user` | – | texto | – | sim | R, O, L, S | Usuário com o realm, `usuario@realm`, como `ana@pve`. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--email` `<address>` | – | texto | – | não | R, O, L, S | Endereço de e-mail, até 254 caracteres. |
| `--firstname` `<name>` | – | texto | – | não | R, O, L, S | Nome. |
| `--lastname` `<name>` | – | texto | – | não | R, O, L, S | Sobrenome. |
| `--comment` `<text>` | – | texto | – | não | R, O, L, S | Comentário, que todos os que leem o acesso veem. Não escreva senha nem segredo. |
| `--groups` `<groups>` | – | lista separada por vírgulas | – | não | R, O, L, S | Grupos do usuário, que já precisam existir. |
| `--expire` `<date>` | – | `AAAA-MM-DD`, `never` | – | não | R, O, L, S | Data em que para de funcionar, no começo do dia em UTC. `never` ou um valor vazio é sem validade. |
| `--password-stdin` | – | flag | `false` | não | R, O, L, S | Lê a senha da entrada padrão, só no realm `pve`. Não recebe valor nem combina com `--password-env`. |
| `--password-env` `<variable>` | – | texto | – | não | R, O, L, S | Nome da variável de ambiente com a senha, só no realm `pve`. Nunca escreva a senha aqui. |
| `--disable` | – | flag | `false` | não | R, O, L, S | Cria o usuário desligado. |
| `--yes` | `-y` | flag | `false` | não | R, O, L, S | Confirma a ação sem perguntar. Obrigatória fora de um terminal interativo. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano sem enviar nada. |

#### Saída

Texto com o que mudou e os avisos. `data` traz `plan`, `changed` e `log`. Com `--dry-run`, traz `dryRun: true`, `plan` (`userid`, `realm`, `email`, `firstname`, `lastname`, `comment`, `groups`, `enabled`, `expire`, `password`, `note`, `warning`, `method`, `path` e `params`) e `steps`. `password` só diz `set` ou `null`: a senha não aparece no plano, no resultado nem no log. Sem grupos, a saída lembra de dar uma permissão.

#### Efeitos persistentes

Cria o usuário no Proxmox. A mudança vale na hora, sem criar tarefa no Proxmox, e o log vai para `~/.setupvibe/logs/`. Com `--dry-run`, nada é enviado nem gravado.

#### Permissões

O token precisa de `Realm.AllocateUser` em `/access/realm/<realm>` e de `User.Modify` em `/access/groups`. Na conexão local, o `pvesh` roda como root, direto ou por uma regra de `sudo` sem senha.

#### Recusas e exit codes

Usuário que já existe, formato inválido, data ou e-mail inválido: `USAGE` (2). Realm ou grupo inexistente: `NOT_FOUND` (6).

Senha com menos de 8 ou mais de 64 caracteres, senha fora do realm `pve`, senha numa conexão local ou as duas options de senha juntas: `USAGE` (2). A senha escrita como valor de `--password-stdin` também é recusada, e a mensagem não a repete.

Texto com cara de segredo de token ou de senha: `USAGE` (2). A mensagem não repete o texto.

Sem `--yes` fora de um terminal interativo: `USAGE` (2). Pergunta respondida com não ou Ctrl+C: `INTERRUPTED` (130).

Resposta que passa de 10 segundos: `NETWORK_OR_API` (5). A mudança pode ter sido gravada; confira com `proxmox access user list` antes de repetir.

Nenhuma conexão cadastrada ou nome inexistente em `--connection`: `NOT_FOUND` (6). Com mais de uma conexão e sem `--connection`: `USAGE` (2), com os nomes disponíveis.

Token recusado, certificado não aceito, servidor inacessível, sem resposta em 10 segundos ou com resposta inesperada: `NETWORK_OR_API` (5). Token ou usuário sem permissão: `PERMISSION` (7). Segredo do token ausente no cofre: `CREDENTIALS` (4). Banco de estado ilegível: `CONFIG` (3).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

No realm `pam`, o usuário só entra se existir no sistema de cada nó, e o SetupVibe não o cria lá. No realm `pve` sem senha, ele não entra na interface do Proxmox, mas os tokens dele funcionam. Numa conexão local a senha apareceria na lista de processos do nó, por isso crie o usuário sem ela e rode `pveum passwd` no nó.

#### Exemplos

```bash
{{bin}} proxmox access user create ana@pve --email ana@exemplo.com --groups ops --dry-run   # plano, sem criar
```

```bash
{{bin}} proxmox access user create ana@pve --firstname Ana --yes   # sem senha, para usar com token
```

```bash
printf '%s' "$ANA_PASSWORD" | {{bin}} proxmox access user create ana@pve --password-stdin --yes   # senha pela entrada padrão
```

```bash
{{bin}} proxmox access user create ana@pve --password-env ANA_PASSWORD --yes   # senha de uma variável de ambiente
```

```bash
{{bin}} proxmox access user create ana@pve --expire 2027-12-31 --yes --json   # com validade, em JSON
```

### `{{bin}} proxmox access user set`

Altera os dados, os grupos, a validade ou o estado de um usuário. O que não for citado fica como está.

#### Sintaxe

```bash
{{bin}} proxmox access user set <user> [--connection <name>] [--email <address>] [--firstname <name>] [--lastname <name>] [--comment <text>] [--groups <groups>] [--expire <date>] [--enable | --disable] [--allow-self] [--yes] [--dry-run]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `user` | – | texto | – | sim | R, O, L, S | Usuário com o realm, `usuario@realm`, como `ana@pve`. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--email` `<address>` | – | texto | – | não | R, O, L, S | Endereço de e-mail. Um valor vazio tira. |
| `--firstname` `<name>` | – | texto | – | não | R, O, L, S | Nome. Um valor vazio tira. |
| `--lastname` `<name>` | – | texto | – | não | R, O, L, S | Sobrenome. Um valor vazio tira. |
| `--comment` `<text>` | – | texto | – | não | R, O, L, S | Comentário, sem senha nem segredo. Um valor vazio tira. |
| `--groups` `<groups>` | – | lista separada por vírgulas | – | não | R, O, L, S | Grupos do usuário. A lista substitui a atual, e um valor vazio tira o usuário de todos. |
| `--expire` `<date>` | – | `AAAA-MM-DD`, `never` | – | não | R, O, L, S | Data em que para de funcionar, no começo do dia em UTC. `never` ou um valor vazio é sem validade. |
| `--enable` | – | flag | `false` | não | R, O, L, S | Liga o usuário. Não combina com `--disable`. |
| `--disable` | – | flag | `false` | não | R, O, L, S | Desliga o usuário e os tokens dele. |
| `--allow-self` | – | flag | `false` | não | R, O, L, S | Segue mesmo quando o SetupVibe pode perder o acesso ao servidor. |
| `--yes` | `-y` | flag | `false` | não | R, O, L, S | Confirma a ação sem perguntar. Obrigatória fora de um terminal interativo. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano sem enviar nada. |

#### Saída

Texto com o que mudou e os avisos. `data` traz `plan`, `changed` e `log`. Com `--dry-run`, traz `dryRun: true`, `plan` (`userid`, `changes`, `needsAllowSelf`, `warning`, `method`, `path` e `params`) e `steps`. Cada item de `changes` tem `field`, `current` e `next`. Com os valores que já valem, `changed` vem `false` e nada é enviado.

#### Efeitos persistentes

Muda o usuário no Proxmox. A mudança vale na hora, sem criar tarefa no Proxmox, e o log vai para `~/.setupvibe/logs/`. Com `--dry-run`, nada é enviado nem gravado.

#### Permissões

O token precisa de `User.Modify` em `/access/groups`. Na conexão local, o `pvesh` roda como root, direto ou por uma regra de `sudo` sem senha.

#### Recusas e exit codes

Nada para mudar, valor inválido ou `--enable` junto com `--disable`: `USAGE` (2). Usuário ou grupo inexistente: `NOT_FOUND` (6).

Desligar o usuário da conexão ou o `root@pam`, ou dar a um deles uma validade já vencida: `USAGE` (2), mesmo com `--allow-self`.

Uma mudança que pode tirar o acesso do SetupVibe ao servidor, sem `--allow-self`: `USAGE` (2). Na conexão local a opção não é exigida, porque o acesso é o do root do nó.

Troca de senha: `USAGE` (2), antes de qualquer pedido ao servidor. O Proxmox não aceita a troca vinda de um token. Use a interface dele ou, no nó, `pveum passwd` com o usuário.

Texto com cara de segredo de token ou de senha: `USAGE` (2). A mensagem não repete o texto.

Sem `--yes` fora de um terminal interativo: `USAGE` (2). Pergunta respondida com não ou Ctrl+C: `INTERRUPTED` (130).

Resposta que passa de 10 segundos: `NETWORK_OR_API` (5). A mudança pode ter sido gravada; confira com `proxmox access user show` antes de repetir.

Nenhuma conexão cadastrada ou nome inexistente em `--connection`: `NOT_FOUND` (6). Com mais de uma conexão e sem `--connection`: `USAGE` (2), com os nomes disponíveis.

Token recusado, certificado não aceito, servidor inacessível, sem resposta em 10 segundos ou com resposta inesperada: `NETWORK_OR_API` (5). Token ou usuário sem permissão: `PERMISSION` (7). Segredo do token ausente no cofre: `CREDENTIALS` (4). Banco de estado ilegível: `CONFIG` (3).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

`--allow-self` só é pedida ao tirar o usuário da conexão de um grupo com permissões, ou quando o token não enxerga todas elas. O Proxmox só deixa o próprio `root@pam` mudar o `root@pam` e os tokens dele. Um token não conta como `root@pam`, nem o `root@pam!setupvibe`: essas mudanças são feitas na interface do Proxmox ou no nó. Um valor vazio é escrito com `=`, como em `--groups=`.

#### Exemplos

```bash
{{bin}} proxmox access user set ana@pve --groups ops --dry-run   # mostra os grupos antes e depois
```

```bash
{{bin}} proxmox access user set ana@pve --comment= --expire never --yes   # tira o comentário e a validade
```

```bash
{{bin}} proxmox access user set ana@pve --groups= --yes   # tira de todos os grupos
```

```bash
{{bin}} proxmox access user set ana@pve --disable --yes   # desliga o usuário e os tokens dele
```

```bash
{{bin}} proxmox access user set ana@pve --enable --yes --json   # liga de novo, em JSON
```

### `{{bin}} proxmox access user remove`

Remove um usuário, com os tokens e as permissões dele.

#### Sintaxe

```bash
{{bin}} proxmox access user remove <user> [--connection <name>] [--yes] [--dry-run]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `user` | – | texto | – | sim | R, O, L, S | Usuário com o realm, `usuario@realm`, como `ana@pve`. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--yes` | `-y` | flag | `false` | não | R, O, L, S | Confirma a ação sem perguntar. Obrigatória fora de um terminal interativo. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano sem enviar nada. |

#### Saída

Texto com o que mudou e os avisos. `data` traz `plan`, `changed`, `removed: true` e `log`. Com `--dry-run`, traz `dryRun: true`, `plan` (`userid`, `user`, `tokens`, `permissions`, `warning`, `method`, `path` e `params`) e `steps`.

#### Efeitos persistentes

Tira do Proxmox o usuário, os tokens e as permissões dele. A mudança vale na hora, sem criar tarefa no Proxmox, e o log vai para `~/.setupvibe/logs/`. Com `--dry-run`, nada é enviado nem gravado.

#### Permissões

O token precisa de `Realm.AllocateUser` em `/access/realm/<realm>` e de `User.Modify` em `/access/groups`. Na conexão local, o `pvesh` roda como root, direto ou por uma regra de `sudo` sem senha.

#### Recusas e exit codes

O usuário da conexão e o `root@pam` nunca são removidos: `USAGE` (2). Usuário inexistente: `NOT_FOUND` (6).

Sem `--yes` fora de um terminal interativo: `USAGE` (2). Pergunta respondida com não ou Ctrl+C: `INTERRUPTED` (130).

Resposta que passa de 10 segundos: `NETWORK_OR_API` (5). A mudança pode ter sido gravada; confira com `proxmox access user list` antes de repetir.

Nenhuma conexão cadastrada ou nome inexistente em `--connection`: `NOT_FOUND` (6). Com mais de uma conexão e sem `--connection`: `USAGE` (2), com os nomes disponíveis.

Token recusado, certificado não aceito, servidor inacessível, sem resposta em 10 segundos ou com resposta inesperada: `NETWORK_OR_API` (5). Token ou usuário sem permissão: `PERMISSION` (7). Segredo do token ausente no cofre: `CREDENTIALS` (4). Banco de estado ilegível: `CONFIG` (3).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Todo programa que usa um token desse usuário para na hora. O plano lista os tokens e as permissões que saem. Para suspender sem perder nada, use `proxmox access user set ana@pve --disable`.

#### Exemplos

```bash
{{bin}} proxmox access user remove ana@pve --dry-run   # tokens e permissões que saem junto
```

```bash
{{bin}} proxmox access user remove ana@pve   # pergunta antes de remover
```

```bash
{{bin}} proxmox access user remove ana@pve --yes   # remove sem perguntar
```

```bash
{{bin}} proxmox access user remove ana@pve --connection casa --yes   # escolhe a conexão
```

```bash
{{bin}} proxmox access user remove ana@pve --yes --json   # envelope JSON
```

### `{{bin}} proxmox access group`

Reúne a leitura e a mudança dos grupos de usuários: `list`, `create`, `set` e `remove`.

#### Sintaxe

```bash
{{bin}} proxmox access group <subcommand> [options]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

Nenhuma.

#### Saída

Sem subcommand, a ajuda do grupo com a lista de subcommands.

#### Efeitos persistentes

Nenhum.

#### Permissões

Nenhuma para ver a ajuda. As permissões do token estão em cada subcommand.

#### Recusas e exit codes

Sem subcommand, imprime a ajuda do grupo e sai com `USAGE` (2).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Os membros mudam no usuário, com `proxmox access user set` e `--groups`.

#### Exemplos

```bash
{{bin}} proxmox access group list   # grupos e membros
```

```bash
{{bin}} proxmox access group create ops --dry-run   # plano de um grupo novo
```

```bash
{{bin}} proxmox access group set ops --comment Plantao --dry-run   # plano do comentário
```

```bash
{{bin}} proxmox access group remove ops --dry-run   # o que sai com o grupo
```

```bash
{{bin}} proxmox access group --help   # ajuda do grupo
```

### `{{bin}} proxmox access group list`

Lista os grupos com os membros e o comentário.

#### Sintaxe

```bash
{{bin}} proxmox access group list [--connection <name>]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |

#### Saída

Tabela `GROUP`, `MEMBERS` e `COMMENT`. `data` traz `connection`, `groups`, com `groupid`, `comment` e `users`, e `complete`. Quando o token não enxerga tudo, a saída avisa que a lista pode estar incompleta e `complete` vem `false`.

#### Efeitos persistentes

Nenhum. Só leitura.

#### Permissões

Para ver todos, o token precisa de `Sys.Audit`, `User.Modify` ou `Group.Allocate` em `/access/groups`. Sem isso, o Proxmox devolve só os que o token alcança. Na conexão local, o `pvesh` roda como root, direto ou por uma regra de `sudo` sem senha.

#### Recusas e exit codes

Nenhuma conexão cadastrada ou nome inexistente em `--connection`: `NOT_FOUND` (6). Com mais de uma conexão e sem `--connection`: `USAGE` (2), com os nomes disponíveis.

Token recusado, certificado não aceito, servidor inacessível, sem resposta em 10 segundos ou com resposta inesperada: `NETWORK_OR_API` (5). Token ou usuário sem permissão: `PERMISSION` (7). Segredo do token ausente no cofre: `CREDENTIALS` (4). Banco de estado ilegível: `CONFIG` (3).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Não mostra as permissões do grupo. Elas estão em `proxmox access acl list --subject @ops`.

#### Exemplos

```bash
{{bin}} proxmox access group list   # todos os grupos
```

```bash
{{bin}} proxmox access group list --connection casa   # grupos de uma conexão
```

```bash
{{bin}} proxmox access group list -c casa   # com o alias da option
```

```bash
{{bin}} proxmox access group list --json   # envelope JSON
```

```bash
{{bin}} proxmox access group list --connection casa --json   # conexão escolhida, em JSON
```

### `{{bin}} proxmox access group create`

Cria um grupo vazio.

#### Sintaxe

```bash
{{bin}} proxmox access group create <group> [--connection <name>] [--comment <text>] [--yes] [--dry-run]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `group` | – | texto | – | sim | R, O, L, S | Nome do grupo novo: letras, números, pontos, hifens e sublinhados. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--comment` `<text>` | – | texto | – | não | R, O, L, S | Comentário, que todos os que leem o acesso veem. Não escreva senha nem segredo. |
| `--yes` | `-y` | flag | `false` | não | R, O, L, S | Confirma a ação sem perguntar. Obrigatória fora de um terminal interativo. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano sem enviar nada. |

#### Saída

Texto com o que mudou e os avisos. `data` traz `plan`, `changed` e `log`. Com `--dry-run`, traz `dryRun: true`, `plan` (`groupid`, `comment`, `method`, `path` e `params`) e `steps`.

#### Efeitos persistentes

Cria o grupo no Proxmox. A mudança vale na hora, sem criar tarefa no Proxmox, e o log vai para `~/.setupvibe/logs/`. Com `--dry-run`, nada é enviado nem gravado.

#### Permissões

O token precisa de `Group.Allocate` em `/access/groups`. Na conexão local, o `pvesh` roda como root, direto ou por uma regra de `sudo` sem senha.

#### Recusas e exit codes

Grupo que já existe ou nome inválido: `USAGE` (2).

Texto com cara de segredo de token ou de senha: `USAGE` (2). A mensagem não repete o texto.

Sem `--yes` fora de um terminal interativo: `USAGE` (2). Pergunta respondida com não ou Ctrl+C: `INTERRUPTED` (130).

Resposta que passa de 10 segundos: `NETWORK_OR_API` (5). A mudança pode ter sido gravada; confira com `proxmox access group list` antes de repetir.

Nenhuma conexão cadastrada ou nome inexistente em `--connection`: `NOT_FOUND` (6). Com mais de uma conexão e sem `--connection`: `USAGE` (2), com os nomes disponíveis.

Token recusado, certificado não aceito, servidor inacessível, sem resposta em 10 segundos ou com resposta inesperada: `NETWORK_OR_API` (5). Token ou usuário sem permissão: `PERMISSION` (7). Segredo do token ausente no cofre: `CREDENTIALS` (4). Banco de estado ilegível: `CONFIG` (3).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

O grupo nasce sem membros e sem permissões. Coloque os membros com `proxmox access user set` e dê um papel com `proxmox access acl grant`.

#### Exemplos

```bash
{{bin}} proxmox access group create ops --dry-run   # plano, sem criar
```

```bash
{{bin}} proxmox access group create ops --comment Plantao   # pergunta antes de criar
```

```bash
{{bin}} proxmox access group create ops --yes   # cria sem perguntar
```

```bash
{{bin}} proxmox access group create ops --connection casa --yes   # escolhe a conexão
```

```bash
{{bin}} proxmox access group create ops --yes --json   # envelope JSON
```

### `{{bin}} proxmox access group set`

Altera o comentário de um grupo.

#### Sintaxe

```bash
{{bin}} proxmox access group set <group> [--connection <name>] [--comment <text>] [--yes] [--dry-run]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `group` | – | texto | – | sim | R, O, L, S | Nome do grupo, como em `proxmox access group list`. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--comment` `<text>` | – | texto | – | não | R, O, L, S | Comentário, sem senha nem segredo. Um valor vazio tira. |
| `--yes` | `-y` | flag | `false` | não | R, O, L, S | Confirma a ação sem perguntar. Obrigatória fora de um terminal interativo. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano sem enviar nada. |

#### Saída

Texto com o que mudou e os avisos. `data` traz `plan`, `changed` e `log`. Com `--dry-run`, traz `dryRun: true`, `plan` (`groupid`, `changes`, `method`, `path` e `params`) e `steps`. Com o comentário que já vale, `changed` vem `false` e nada é enviado.

#### Efeitos persistentes

Muda o comentário no Proxmox. A mudança vale na hora, sem criar tarefa no Proxmox, e o log vai para `~/.setupvibe/logs/`. Com `--dry-run`, nada é enviado nem gravado.

#### Permissões

O token precisa de `Group.Allocate` em `/access/groups`. Na conexão local, o `pvesh` roda como root, direto ou por uma regra de `sudo` sem senha.

#### Recusas e exit codes

Sem `--comment`: `USAGE` (2). Grupo inexistente: `NOT_FOUND` (6).

Texto com cara de segredo de token ou de senha: `USAGE` (2). A mensagem não repete o texto.

Sem `--yes` fora de um terminal interativo: `USAGE` (2). Pergunta respondida com não ou Ctrl+C: `INTERRUPTED` (130).

Resposta que passa de 10 segundos: `NETWORK_OR_API` (5). A mudança pode ter sido gravada; confira com `proxmox access group list` antes de repetir.

Nenhuma conexão cadastrada ou nome inexistente em `--connection`: `NOT_FOUND` (6). Com mais de uma conexão e sem `--connection`: `USAGE` (2), com os nomes disponíveis.

Token recusado, certificado não aceito, servidor inacessível, sem resposta em 10 segundos ou com resposta inesperada: `NETWORK_OR_API` (5). Token ou usuário sem permissão: `PERMISSION` (7). Segredo do token ausente no cofre: `CREDENTIALS` (4). Banco de estado ilegível: `CONFIG` (3).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

O nome não muda: crie outro grupo. Os membros mudam em `proxmox access user set`.

#### Exemplos

```bash
{{bin}} proxmox access group set ops --comment Plantao --dry-run   # comentário antes e depois
```

```bash
{{bin}} proxmox access group set ops --comment 'Plantao da semana' --yes   # comentário com espaços
```

```bash
{{bin}} proxmox access group set ops --comment= --yes   # tira o comentário
```

```bash
{{bin}} proxmox access group set ops --comment Plantao --connection casa --yes   # escolhe a conexão
```

```bash
{{bin}} proxmox access group set ops --comment Plantao --yes --json   # envelope JSON
```

### `{{bin}} proxmox access group remove`

Remove um grupo e as permissões dele. Os membros continuam no Proxmox.

#### Sintaxe

```bash
{{bin}} proxmox access group remove <group> [--connection <name>] [--allow-self] [--yes] [--dry-run]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `group` | – | texto | – | sim | R, O, L, S | Nome do grupo, como em `proxmox access group list`. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--allow-self` | – | flag | `false` | não | R, O, L, S | Segue mesmo quando o SetupVibe pode perder o acesso ao servidor. |
| `--yes` | `-y` | flag | `false` | não | R, O, L, S | Confirma a ação sem perguntar. Obrigatória fora de um terminal interativo. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano sem enviar nada. |

#### Saída

Texto com o que mudou e os avisos. `data` traz `plan`, `changed`, `removed: true` e `log`. Com `--dry-run`, traz `dryRun: true`, `plan` (`groupid`, `members`, `permissions`, `needsAllowSelf`, `warning`, `method`, `path` e `params`) e `steps`.

#### Efeitos persistentes

Tira do Proxmox o grupo e as permissões dele. A mudança vale na hora, sem criar tarefa no Proxmox, e o log vai para `~/.setupvibe/logs/`. Com `--dry-run`, nada é enviado nem gravado.

#### Permissões

O token precisa de `Group.Allocate` em `/access/groups`. Na conexão local, o `pvesh` roda como root, direto ou por uma regra de `sudo` sem senha.

#### Recusas e exit codes

Grupo inexistente: `NOT_FOUND` (6).

Uma mudança que pode tirar o acesso do SetupVibe ao servidor, sem `--allow-self`: `USAGE` (2). Na conexão local a opção não é exigida, porque o acesso é o do root do nó.

Sem `--yes` fora de um terminal interativo: `USAGE` (2). Pergunta respondida com não ou Ctrl+C: `INTERRUPTED` (130).

Resposta que passa de 10 segundos: `NETWORK_OR_API` (5). A mudança pode ter sido gravada; confira com `proxmox access group list` antes de repetir.

Nenhuma conexão cadastrada ou nome inexistente em `--connection`: `NOT_FOUND` (6). Com mais de uma conexão e sem `--connection`: `USAGE` (2), com os nomes disponíveis.

Token recusado, certificado não aceito, servidor inacessível, sem resposta em 10 segundos ou com resposta inesperada: `NETWORK_OR_API` (5). Token ou usuário sem permissão: `PERMISSION` (7). Segredo do token ausente no cofre: `CREDENTIALS` (4). Banco de estado ilegível: `CONFIG` (3).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Os membros perdem na hora o que só o grupo dava. `--allow-self` é pedida quando o usuário da conexão está no grupo, ou quando não dá para saber.

#### Exemplos

```bash
{{bin}} proxmox access group remove ops --dry-run   # membros e permissões afetados
```

```bash
{{bin}} proxmox access group remove ops   # pergunta antes de remover
```

```bash
{{bin}} proxmox access group remove ops --yes   # remove sem perguntar
```

```bash
{{bin}} proxmox access group remove ops --allow-self --dry-run   # plano de um grupo da própria conexão
```

```bash
{{bin}} proxmox access group remove ops --yes --json   # envelope JSON
```

### `{{bin}} proxmox access role`

Reúne a leitura e a mudança dos papéis, que são conjuntos de privilégios: `list`, `show`, `create`, `set` e `remove`.

#### Sintaxe

```bash
{{bin}} proxmox access role <subcommand> [options]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

Nenhuma.

#### Saída

Sem subcommand, a ajuda do grupo com a lista de subcommands.

#### Efeitos persistentes

Nenhum.

#### Permissões

Nenhuma para ver a ajuda. As permissões do token estão em cada subcommand.

#### Recusas e exit codes

Sem subcommand, imprime a ajuda do grupo e sai com `USAGE` (2).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Os papéis que vêm com o Proxmox, como `PVEAuditor` e `Administrator`, não mudam nem saem. Um papel só vale depois de dado a alguém num caminho.

#### Exemplos

```bash
{{bin}} proxmox access role list   # todos os papéis
```

```bash
{{bin}} proxmox access role show PVEAuditor   # um papel e onde é usado
```

```bash
{{bin}} proxmox access role create Operador --privs VM.Audit,VM.PowerMgmt --dry-run   # plano de um papel novo
```

```bash
{{bin}} proxmox access role set Operador --add-privs VM.Console --dry-run   # plano de acrescentar um privilégio
```

```bash
{{bin}} proxmox access role --help   # ajuda do grupo
```

### `{{bin}} proxmox access role list`

Lista os papéis com os privilégios e diz quais vêm com o Proxmox.

#### Sintaxe

```bash
{{bin}} proxmox access role list [--connection <name>]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |

#### Saída

Tabela `ROLE`, `FROM` (`Proxmox` ou `own`) e `PRIVILEGES`. `data` traz `connection`, `roles`, com `roleid`, `privs` e `builtin`, e `privileges`, com todos os privilégios que este Proxmox conhece.

#### Efeitos persistentes

Nenhum. Só leitura.

#### Permissões

Qualquer token aceito pelo servidor lê os papéis. Na conexão local, o `pvesh` roda como root, direto ou por uma regra de `sudo` sem senha.

#### Recusas e exit codes

Nenhuma conexão cadastrada ou nome inexistente em `--connection`: `NOT_FOUND` (6). Com mais de uma conexão e sem `--connection`: `USAGE` (2), com os nomes disponíveis.

Token recusado, certificado não aceito, servidor inacessível, sem resposta em 10 segundos ou com resposta inesperada: `NETWORK_OR_API` (5). Token ou usuário sem permissão: `PERMISSION` (7). Segredo do token ausente no cofre: `CREDENTIALS` (4). Banco de estado ilegível: `CONFIG` (3).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Os privilégios mudam entre versões do Proxmox. Use os nomes desta saída em `proxmox access role create`.

#### Exemplos

```bash
{{bin}} proxmox access role list   # todos os papéis
```

```bash
{{bin}} proxmox access role list --connection casa   # papéis de uma conexão
```

```bash
{{bin}} proxmox access role list -c casa   # com o alias da option
```

```bash
{{bin}} proxmox access role list --json   # traz também a lista de privilégios
```

```bash
{{bin}} proxmox access role list --connection casa --json   # conexão escolhida, em JSON
```

### `{{bin}} proxmox access role show`

Mostra os privilégios de um papel e onde ele é usado.

#### Sintaxe

```bash
{{bin}} proxmox access role show <role> [--connection <name>]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `role` | – | texto | – | sim | R, O, L, S | Nome do papel, como em `proxmox access role list`. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |

#### Saída

Linhas `Privileges` e `Used on`, com o caminho e quem recebe. `data` traz `connection` e `role`, com `roleid`, `privs`, `builtin`, `usedBy` e `complete`. Quando o token não enxerga tudo, a saída avisa que a lista pode estar incompleta e `complete` vem `false`.

#### Efeitos persistentes

Nenhum. Só leitura.

#### Permissões

Para ver todas as permissões, o token precisa de `Sys.Audit` em `/access`. Na conexão local, o `pvesh` roda como root, direto ou por uma regra de `sudo` sem senha.

#### Recusas e exit codes

Papel inexistente: `NOT_FOUND` (6).

Nenhuma conexão cadastrada ou nome inexistente em `--connection`: `NOT_FOUND` (6). Com mais de uma conexão e sem `--connection`: `USAGE` (2), com os nomes disponíveis.

Token recusado, certificado não aceito, servidor inacessível, sem resposta em 10 segundos ou com resposta inesperada: `NETWORK_OR_API` (5). Token ou usuário sem permissão: `PERMISSION` (7). Segredo do token ausente no cofre: `CREDENTIALS` (4). Banco de estado ilegível: `CONFIG` (3).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Sem `Sys.Audit` em `/access`, `Used on` pode deixar de fora permissões que existem.

#### Exemplos

```bash
{{bin}} proxmox access role show PVEAuditor   # papel só de leitura do Proxmox
```

```bash
{{bin}} proxmox access role show Operador   # papel próprio
```

```bash
{{bin}} proxmox access role show Operador --connection casa   # escolhe a conexão
```

```bash
{{bin}} proxmox access role show Operador --json   # envelope JSON
```

```bash
{{bin}} proxmox access role show Operador -c casa --json   # conexão escolhida, em JSON
```

### `{{bin}} proxmox access role create`

Cria um papel com os privilégios escolhidos.

#### Sintaxe

```bash
{{bin}} proxmox access role create <role> --privs <privileges> [--connection <name>] [--yes] [--dry-run]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `role` | – | texto | – | sim | R, O, L, S | Nome do papel novo: letras, números, pontos, hifens e sublinhados. Não pode começar com `PVE`. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--privs` `<privileges>` | – | lista separada por vírgulas | – | sim | R, O, L, S | Privilégios do papel, ao menos um, como em `proxmox access role list --json`. |
| `--yes` | `-y` | flag | `false` | não | R, O, L, S | Confirma a ação sem perguntar. Obrigatória fora de um terminal interativo. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano sem enviar nada. |

#### Saída

Texto com o que mudou e os avisos. `data` traz `plan`, `changed` e `log`. Com `--dry-run`, traz `dryRun: true`, `plan` (`roleid`, `privs`, `method`, `path` e `params`) e `steps`.

#### Efeitos persistentes

Cria o papel no Proxmox. A mudança vale na hora, sem criar tarefa no Proxmox, e o log vai para `~/.setupvibe/logs/`. Com `--dry-run`, nada é enviado nem gravado.

#### Permissões

O token precisa de `Sys.Modify` em `/access`. Na conexão local, o `pvesh` roda como root, direto ou por uma regra de `sudo` sem senha.

#### Recusas e exit codes

Papel que já existe, nome inválido ou iniciado por `PVE`, lista vazia ou privilégio que este Proxmox não conhece: `USAGE` (2). No último caso, a mensagem traz os conhecidos.

Sem `--yes` fora de um terminal interativo: `USAGE` (2). Pergunta respondida com não ou Ctrl+C: `INTERRUPTED` (130).

Resposta que passa de 10 segundos: `NETWORK_OR_API` (5). A mudança pode ter sido gravada; confira com `proxmox access role list` antes de repetir.

Nenhuma conexão cadastrada ou nome inexistente em `--connection`: `NOT_FOUND` (6). Com mais de uma conexão e sem `--connection`: `USAGE` (2), com os nomes disponíveis.

Token recusado, certificado não aceito, servidor inacessível, sem resposta em 10 segundos ou com resposta inesperada: `NETWORK_OR_API` (5). Token ou usuário sem permissão: `PERMISSION` (7). Segredo do token ausente no cofre: `CREDENTIALS` (4). Banco de estado ilegível: `CONFIG` (3).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

O papel não vale para ninguém até `proxmox access acl grant`.

#### Exemplos

```bash
{{bin}} proxmox access role create Operador --privs VM.Audit,VM.PowerMgmt --dry-run   # ver, ligar e desligar máquinas
```

```bash
{{bin}} proxmox access role create Operador --privs VM.Audit,VM.PowerMgmt --yes   # cria sem perguntar
```

```bash
{{bin}} proxmox access role create Leitor --privs VM.Audit,Datastore.Audit,Sys.Audit --yes   # papel só de leitura
```

```bash
{{bin}} proxmox access role create Operador --privs VM.Audit --connection casa --yes   # escolhe a conexão
```

```bash
{{bin}} proxmox access role create Operador --privs VM.Audit --yes --json   # envelope JSON
```

### `{{bin}} proxmox access role set`

Altera os privilégios de um papel, na hora, para todos os que o têm.

#### Sintaxe

```bash
{{bin}} proxmox access role set <role> [--connection <name>] [--privs <privileges> | --add-privs <privileges> --remove-privs <privileges>] [--allow-self] [--yes] [--dry-run]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `role` | – | texto | – | sim | R, O, L, S | Nome do papel, como em `proxmox access role list`. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--privs` `<privileges>` | – | lista separada por vírgulas | – | não | R, O, L, S | Privilégios novos, no lugar de todos os atuais. |
| `--add-privs` `<privileges>` | – | lista separada por vírgulas | – | não | R, O, L, S | Privilégios que entram. Não combina com `--privs`. |
| `--remove-privs` `<privileges>` | – | lista separada por vírgulas | – | não | R, O, L, S | Privilégios que saem. Não combina com `--privs`. |
| `--allow-self` | – | flag | `false` | não | R, O, L, S | Segue mesmo quando o SetupVibe pode perder o acesso ao servidor. |
| `--yes` | `-y` | flag | `false` | não | R, O, L, S | Confirma a ação sem perguntar. Obrigatória fora de um terminal interativo. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano sem enviar nada. |

#### Saída

Texto com o que mudou e os avisos. `data` traz `plan`, `changed` e `log`. Com `--dry-run`, traz `dryRun: true`, `plan` (`roleid`, `current`, `next`, `added`, `removed`, `usedBy`, `needsAllowSelf`, `warning`, `method`, `path` e `params`) e `steps`. Com os privilégios que já valem, `changed` vem `false`.

#### Efeitos persistentes

Muda o papel no Proxmox. A mudança vale na hora, sem criar tarefa no Proxmox, e o log vai para `~/.setupvibe/logs/`. Com `--dry-run`, nada é enviado nem gravado.

#### Permissões

O token precisa de `Sys.Modify` em `/access`. Na conexão local, o `pvesh` roda como root, direto ou por uma regra de `sudo` sem senha.

#### Recusas e exit codes

Papel que vem com o Proxmox, nada para mudar, papel que ficaria vazio, privilégio desconhecido ou `--privs` junto com as outras duas: `USAGE` (2). Papel inexistente: `NOT_FOUND` (6).

Uma mudança que pode tirar o acesso do SetupVibe ao servidor, sem `--allow-self`: `USAGE` (2). Na conexão local a opção não é exigida, porque o acesso é o do root do nó.

Sem `--yes` fora de um terminal interativo: `USAGE` (2). Pergunta respondida com não ou Ctrl+C: `INTERRUPTED` (130).

Resposta que passa de 10 segundos: `NETWORK_OR_API` (5). A mudança pode ter sido gravada; confira com `proxmox access role show` antes de repetir.

Nenhuma conexão cadastrada ou nome inexistente em `--connection`: `NOT_FOUND` (6). Com mais de uma conexão e sem `--connection`: `USAGE` (2), com os nomes disponíveis.

Token recusado, certificado não aceito, servidor inacessível, sem resposta em 10 segundos ou com resposta inesperada: `NETWORK_OR_API` (5). Token ou usuário sem permissão: `PERMISSION` (7). Segredo do token ausente no cofre: `CREDENTIALS` (4). Banco de estado ilegível: `CONFIG` (3).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

`--allow-self` é pedida ao tirar privilégio de um papel que alcança a conexão, ou quando o token não enxerga se alcança.

#### Exemplos

```bash
{{bin}} proxmox access role set Operador --add-privs VM.Console --dry-run   # o que entra e quem é afetado
```

```bash
{{bin}} proxmox access role set Operador --add-privs VM.Console --yes   # acrescenta um privilégio
```

```bash
{{bin}} proxmox access role set Operador --remove-privs VM.Console --yes   # tira um privilégio
```

```bash
{{bin}} proxmox access role set Operador --privs VM.Audit,VM.PowerMgmt --yes   # substitui a lista inteira
```

```bash
{{bin}} proxmox access role set Operador --add-privs VM.Console --yes --json   # envelope JSON
```

### `{{bin}} proxmox access role remove`

Remove um papel que nenhuma permissão usa.

#### Sintaxe

```bash
{{bin}} proxmox access role remove <role> [--connection <name>] [--yes] [--dry-run]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `role` | – | texto | – | sim | R, O, L, S | Nome do papel, como em `proxmox access role list`. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--yes` | `-y` | flag | `false` | não | R, O, L, S | Confirma a ação sem perguntar. Obrigatória fora de um terminal interativo. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano sem enviar nada. |

#### Saída

Texto com o que mudou e os avisos. `data` traz `plan`, `changed`, `removed: true` e `log`. Com `--dry-run`, traz `dryRun: true`, `plan` (`roleid`, `privs`, `method`, `path` e `params`) e `steps`.

#### Efeitos persistentes

Tira o papel do Proxmox. A mudança vale na hora, sem criar tarefa no Proxmox, e o log vai para `~/.setupvibe/logs/`. Com `--dry-run`, nada é enviado nem gravado.

#### Permissões

O token precisa de `Sys.Modify` em `/access`. Para ver todas as permissões, o token precisa de `Sys.Audit` em `/access`. Na conexão local, o `pvesh` roda como root, direto ou por uma regra de `sudo` sem senha.

#### Recusas e exit codes

Papel que vem com o Proxmox: `USAGE` (2). Papel em uso: `USAGE` (2), com os caminhos e quem o tem. Token que não enxerga todas as permissões: `USAGE` (2), porque o papel pode estar em uso. Papel inexistente: `NOT_FOUND` (6).

Sem `--yes` fora de um terminal interativo: `USAGE` (2). Pergunta respondida com não ou Ctrl+C: `INTERRUPTED` (130).

Resposta que passa de 10 segundos: `NETWORK_OR_API` (5). A mudança pode ter sido gravada; confira com `proxmox access role list` antes de repetir.

Nenhuma conexão cadastrada ou nome inexistente em `--connection`: `NOT_FOUND` (6). Com mais de uma conexão e sem `--connection`: `USAGE` (2), com os nomes disponíveis.

Token recusado, certificado não aceito, servidor inacessível, sem resposta em 10 segundos ou com resposta inesperada: `NETWORK_OR_API` (5). Token ou usuário sem permissão: `PERMISSION` (7). Segredo do token ausente no cofre: `CREDENTIALS` (4). Banco de estado ilegível: `CONFIG` (3).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Tire antes cada permissão com `proxmox access acl revoke`. Nenhuma option força a remoção.

#### Exemplos

```bash
{{bin}} proxmox access role remove Operador --dry-run   # confere se pode sair
```

```bash
{{bin}} proxmox access role remove Operador   # pergunta antes de remover
```

```bash
{{bin}} proxmox access role remove Operador --yes   # remove sem perguntar
```

```bash
{{bin}} proxmox access role remove Operador --connection casa --yes   # escolhe a conexão
```

```bash
{{bin}} proxmox access role remove Operador --yes --json   # envelope JSON
```

### `{{bin}} proxmox access token`

Reúne a leitura e a mudança dos tokens de API dos usuários: `list`, `create`, `set` e `remove`.

#### Sintaxe

```bash
{{bin}} proxmox access token <subcommand> [options]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

Nenhuma.

#### Saída

Sem subcommand, a ajuda do grupo com a lista de subcommands.

#### Efeitos persistentes

Nenhum.

#### Permissões

Nenhuma para ver a ajuda. As permissões do token estão em cada subcommand.

#### Recusas e exit codes

Sem subcommand, imprime a ajuda do grupo e sai com `USAGE` (2).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

O token é escrito `usuario@realm!nome`. No shell, use aspas simples, por causa do `!`. O segredo só existe na resposta da criação.

#### Exemplos

```bash
{{bin}} proxmox access token list   # todos os tokens
```

```bash
{{bin}} proxmox access token create ana@pve painel --dry-run   # plano de um token novo
```

```bash
{{bin}} proxmox access token set ana@pve painel --expire never --dry-run   # plano de tirar a validade
```

```bash
{{bin}} proxmox access token remove ana@pve painel --dry-run   # o que sai com o token
```

```bash
{{bin}} proxmox access token --help   # ajuda do grupo
```

### `{{bin}} proxmox access token list`

Lista os tokens de API de todos os usuários, sem os segredos.

#### Sintaxe

```bash
{{bin}} proxmox access token list [--connection <name>]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |

#### Saída

Tabela `TOKEN`, `PRIVILEGES` (`separate` ou `the ones of the user`), `EXPIRES`, `NOTE`, com `this connection` no token da conexão, e `COMMENT`. `data` traz `connection`, `tokens`, com `tokenid`, `userid`, `name`, `comment`, `expire`, `privsep` e `self`, e `complete`. Quando o token não enxerga tudo, a saída avisa que a lista pode estar incompleta e `complete` vem `false`.

#### Efeitos persistentes

Nenhum. Só leitura.

#### Permissões

Para ver tudo, o token precisa de `Sys.Audit` ou `User.Modify` em `/access/groups`. Sem isso, o Proxmox devolve só o que o token alcança. Na conexão local, o `pvesh` roda como root, direto ou por uma regra de `sudo` sem senha.

#### Recusas e exit codes

Nenhuma conexão cadastrada ou nome inexistente em `--connection`: `NOT_FOUND` (6). Com mais de uma conexão e sem `--connection`: `USAGE` (2), com os nomes disponíveis.

Token recusado, certificado não aceito, servidor inacessível, sem resposta em 10 segundos ou com resposta inesperada: `NETWORK_OR_API` (5). Token ou usuário sem permissão: `PERMISSION` (7). Segredo do token ausente no cofre: `CREDENTIALS` (4). Banco de estado ilegível: `CONFIG` (3).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

O Proxmox não devolve o segredo de um token que já existe.

#### Exemplos

```bash
{{bin}} proxmox access token list   # todos os tokens
```

```bash
{{bin}} proxmox access token list --connection casa   # tokens de uma conexão
```

```bash
{{bin}} proxmox access token list -c casa   # com o alias da option
```

```bash
{{bin}} proxmox access token list --json   # envelope JSON
```

```bash
{{bin}} proxmox access token list --connection casa --json   # conexão escolhida, em JSON
```

### `{{bin}} proxmox access token create`

Cria um token de API e mostra o segredo uma única vez, ou o guarda como conexão.

#### Sintaxe

```bash
{{bin}} proxmox access token create <user> <token> [--connection <name>] [--comment <text>] [--expire <date>] [--no-privsep] [--save-connection <name>] [--yes] [--dry-run]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `user` | – | texto | – | sim | R, O, L, S | Usuário com o realm, `usuario@realm`, como `ana@pve`. |
| `token` | – | texto | – | sim | R, O, L, S | Nome do token novo, a parte depois do `!`. Começa com letra e tem dois ou mais caracteres. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--comment` `<text>` | – | texto | – | não | R, O, L, S | Comentário, que todos os que leem o acesso veem. Não escreva senha nem segredo. |
| `--expire` `<date>` | – | `AAAA-MM-DD`, `never` | – | não | R, O, L, S | Data em que para de funcionar, no começo do dia em UTC. `never` ou um valor vazio é sem validade. |
| `--no-privsep` | – | flag | `false` | não | R, O, L, S | Dá ao token todos os privilégios do usuário, em vez de só os dados a ele. |
| `--save-connection` `<name>` | – | texto | – | não | R, O, L, S | Guarda o segredo no cofre, como uma conexão nova para o mesmo servidor, e não o mostra. |
| `--yes` | `-y` | flag | `false` | não | R, O, L, S | Confirma a ação sem perguntar. Obrigatória fora de um terminal interativo. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano sem enviar nada. |

#### Saída

Texto com o identificador e, uma única vez, `<segredo mostrado uma vez>`. `data` traz `plan`, `changed`, `tokenid`, `secret`, `savedConnection`, `hint` e `log`. Com `--save-connection`, `secret` vem `null` e `savedConnection` traz o nome da conexão. Com `--dry-run`, traz `dryRun: true`, `plan` (`tokenid`, `userid`, `name`, `comment`, `expire`, `privsep`, `saveConnection`, `warning`, `method`, `path` e `params`) e `steps`, sem segredo.

#### Efeitos persistentes

Cria o token no Proxmox. O SetupVibe só grava o segredo com `--save-connection`, no cofre cifrado, e o log nunca o traz. A mudança vale na hora, sem criar tarefa no Proxmox, e o log vai para `~/.setupvibe/logs/`. Com `--dry-run`, nada é enviado nem gravado.

#### Permissões

O token precisa de `User.Modify` em `/access/groups`. Com `--no-privsep`, precisa também de `Realm.AllocateUser` em `/access/realm/<realm>` e de `Permissions.Modify` em `/`. Na conexão local, o `pvesh` roda como root, direto ou por uma regra de `sudo` sem senha.

#### Recusas e exit codes

Token que já existe, nome ou data inválidos, nome de conexão que já existe ou `--save-connection` numa conexão local: `USAGE` (2). Usuário inexistente: `NOT_FOUND` (6).

Texto com cara de segredo de token ou de senha: `USAGE` (2). A mensagem não repete o texto.

Sem `--yes` fora de um terminal interativo: `USAGE` (2). Pergunta respondida com não ou Ctrl+C: `INTERRUPTED` (130).

Resposta que passa de 10 segundos: `NETWORK_OR_API` (5). O token pode ter sido criado, e o segredo se perdeu. Confira com `proxmox access token list`, remova o token e crie outro.

Nenhuma conexão cadastrada ou nome inexistente em `--connection`: `NOT_FOUND` (6). Com mais de uma conexão e sem `--connection`: `USAGE` (2), com os nomes disponíveis.

Token recusado, certificado não aceito, servidor inacessível, sem resposta em 10 segundos ou com resposta inesperada: `NETWORK_OR_API` (5). Token ou usuário sem permissão: `PERMISSION` (7). Segredo do token ausente no cofre: `CREDENTIALS` (4). Banco de estado ilegível: `CONFIG` (3).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Com privilégios separados, que é o padrão, o token não pode nada até receber um papel num caminho, e só vale o que o usuário dele também pode ali. Se o cofre falhar ao guardar a conexão, o SetupVibe remove o token ou, se não conseguir, mostra como remover. O segredo perdido não volta: remova o token e crie outro. O Proxmox só deixa o próprio `root@pam` mudar o `root@pam` e os tokens dele. Um token não conta como `root@pam`, nem o `root@pam!setupvibe`: essas mudanças são feitas na interface do Proxmox ou no nó.

#### Exemplos

```bash
{{bin}} proxmox access token create ana@pve painel --dry-run   # plano, sem criar
```

```bash
{{bin}} proxmox access token create ana@pve painel --comment Painel --yes   # mostra o segredo uma vez
```

```bash
{{bin}} proxmox access token create ana@pve painel --save-connection casa2 --yes   # guarda no cofre, sem mostrar
```

```bash
{{bin}} proxmox access token create ana@pve painel --no-privsep --yes   # com todos os privilégios do usuário
```

```bash
{{bin}} proxmox access token create ana@pve painel --expire 2027-12-31 --yes --json   # com validade, em JSON
```

### `{{bin}} proxmox access token set`

Altera o comentário, a validade ou a separação de privilégios de um token. O segredo continua o mesmo.

#### Sintaxe

```bash
{{bin}} proxmox access token set <user> <token> [--connection <name>] [--comment <text>] [--expire <date>] [--privsep | --no-privsep] [--allow-self] [--yes] [--dry-run]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `user` | – | texto | – | sim | R, O, L, S | Usuário com o realm, `usuario@realm`, como `ana@pve`. |
| `token` | – | texto | – | sim | R, O, L, S | Nome do token, a parte depois do `!`. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--comment` `<text>` | – | texto | – | não | R, O, L, S | Comentário, sem senha nem segredo. Um valor vazio tira. |
| `--expire` `<date>` | – | `AAAA-MM-DD`, `never` | – | não | R, O, L, S | Data em que para de funcionar, no começo do dia em UTC. `never` ou um valor vazio é sem validade. |
| `--privsep` | – | flag | `false` | não | R, O, L, S | Deixa ao token só os privilégios dados a ele. Não combina com `--no-privsep`. |
| `--no-privsep` | – | flag | `false` | não | R, O, L, S | Dá ao token todos os privilégios do usuário. |
| `--allow-self` | – | flag | `false` | não | R, O, L, S | Segue mesmo quando o SetupVibe pode perder o acesso ao servidor. |
| `--yes` | `-y` | flag | `false` | não | R, O, L, S | Confirma a ação sem perguntar. Obrigatória fora de um terminal interativo. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano sem enviar nada. |

#### Saída

Texto com o que mudou e os avisos. `data` traz `plan`, `changed` e `log`. Com `--dry-run`, traz `dryRun: true`, `plan` (`tokenid`, `changes`, `privsep`, `needsAllowSelf`, `warning`, `method`, `path` e `params`) e `steps`. Com os valores que já valem, `changed` vem `false`.

#### Efeitos persistentes

Muda o token no Proxmox. A mudança vale na hora, sem criar tarefa no Proxmox, e o log vai para `~/.setupvibe/logs/`. Com `--dry-run`, nada é enviado nem gravado.

#### Permissões

O token precisa de `User.Modify` em `/access/groups`. Quando o token fica com todos os privilégios do usuário, precisa também de `Realm.AllocateUser` em `/access/realm/<realm>` e de `Permissions.Modify` em `/`. Na conexão local, o `pvesh` roda como root, direto ou por uma regra de `sudo` sem senha.

#### Recusas e exit codes

Nada para mudar, data inválida ou `--privsep` junto com `--no-privsep`: `USAGE` (2). Usuário ou token inexistente: `NOT_FOUND` (6).

Validade já vencida no token da conexão: `USAGE` (2), mesmo com `--allow-self`.

Uma mudança que pode tirar o acesso do SetupVibe ao servidor, sem `--allow-self`: `USAGE` (2). Na conexão local a opção não é exigida, porque o acesso é o do root do nó.

Texto com cara de segredo de token ou de senha: `USAGE` (2). A mensagem não repete o texto.

Sem `--yes` fora de um terminal interativo: `USAGE` (2). Pergunta respondida com não ou Ctrl+C: `INTERRUPTED` (130).

Resposta que passa de 10 segundos: `NETWORK_OR_API` (5). A mudança pode ter sido gravada; confira com `proxmox access token list` antes de repetir.

Nenhuma conexão cadastrada ou nome inexistente em `--connection`: `NOT_FOUND` (6). Com mais de uma conexão e sem `--connection`: `USAGE` (2), com os nomes disponíveis.

Token recusado, certificado não aceito, servidor inacessível, sem resposta em 10 segundos ou com resposta inesperada: `NETWORK_OR_API` (5). Token ou usuário sem permissão: `PERMISSION` (7). Segredo do token ausente no cofre: `CREDENTIALS` (4). Banco de estado ilegível: `CONFIG` (3).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

`--allow-self` é pedida ao separar os privilégios do token da conexão. Não há troca de segredo: remova o token e crie outro. O Proxmox só deixa o próprio `root@pam` mudar o `root@pam` e os tokens dele. Um token não conta como `root@pam`, nem o `root@pam!setupvibe`: essas mudanças são feitas na interface do Proxmox ou no nó.

#### Exemplos

```bash
{{bin}} proxmox access token set ana@pve painel --expire 2027-12-31 --dry-run   # validade antes e depois
```

```bash
{{bin}} proxmox access token set ana@pve painel --comment= --yes   # tira o comentário
```

```bash
{{bin}} proxmox access token set ana@pve painel --privsep --yes   # só o que for dado ao token
```

```bash
{{bin}} proxmox access token set ana@pve painel --no-privsep --yes   # todos os privilégios do usuário
```

```bash
{{bin}} proxmox access token set ana@pve painel --expire never --yes --json   # sem validade, em JSON
```

### `{{bin}} proxmox access token remove`

Remove um token e as permissões dele. O que usa o token para na hora.

#### Sintaxe

```bash
{{bin}} proxmox access token remove <user> <token> [--connection <name>] [--yes] [--dry-run]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `user` | – | texto | – | sim | R, O, L, S | Usuário com o realm, `usuario@realm`, como `ana@pve`. |
| `token` | – | texto | – | sim | R, O, L, S | Nome do token, a parte depois do `!`. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--yes` | `-y` | flag | `false` | não | R, O, L, S | Confirma a ação sem perguntar. Obrigatória fora de um terminal interativo. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano sem enviar nada. |

#### Saída

Texto com o que mudou e os avisos. `data` traz `plan`, `changed`, `removed: true` e `log`. Com `--dry-run`, traz `dryRun: true`, `plan` (`tokenid`, `token`, `permissions`, `warning`, `method`, `path` e `params`) e `steps`.

#### Efeitos persistentes

Tira do Proxmox o token e as permissões dele. A mudança vale na hora, sem criar tarefa no Proxmox, e o log vai para `~/.setupvibe/logs/`. Com `--dry-run`, nada é enviado nem gravado.

#### Permissões

O token precisa de `User.Modify` em `/access/groups`. Na conexão local, o `pvesh` roda como root, direto ou por uma regra de `sudo` sem senha.

#### Recusas e exit codes

O token da conexão nunca é removido: `USAGE` (2). Usuário ou token inexistente: `NOT_FOUND` (6).

Sem `--yes` fora de um terminal interativo: `USAGE` (2). Pergunta respondida com não ou Ctrl+C: `INTERRUPTED` (130).

Resposta que passa de 10 segundos: `NETWORK_OR_API` (5). A mudança pode ter sido gravada; confira com `proxmox access token list` antes de repetir.

Nenhuma conexão cadastrada ou nome inexistente em `--connection`: `NOT_FOUND` (6). Com mais de uma conexão e sem `--connection`: `USAGE` (2), com os nomes disponíveis.

Token recusado, certificado não aceito, servidor inacessível, sem resposta em 10 segundos ou com resposta inesperada: `NETWORK_OR_API` (5). Token ou usuário sem permissão: `PERMISSION` (7). Segredo do token ausente no cofre: `CREDENTIALS` (4). Banco de estado ilegível: `CONFIG` (3).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Outra conexão do SetupVibe que use o token deixa de funcionar. O cadastro dela sai com `proxmox connection remove`. O Proxmox só deixa o próprio `root@pam` mudar o `root@pam` e os tokens dele. Um token não conta como `root@pam`, nem o `root@pam!setupvibe`: essas mudanças são feitas na interface do Proxmox ou no nó.

#### Exemplos

```bash
{{bin}} proxmox access token remove ana@pve painel --dry-run   # permissões que saem junto
```

```bash
{{bin}} proxmox access token remove ana@pve painel   # pergunta antes de remover
```

```bash
{{bin}} proxmox access token remove ana@pve painel --yes   # remove sem perguntar
```

```bash
{{bin}} proxmox access token remove ana@pve painel --connection casa --yes   # escolhe a conexão
```

```bash
{{bin}} proxmox access token remove ana@pve painel --yes --json   # envelope JSON
```

### `{{bin}} proxmox access acl`

Reúne a leitura e a mudança das permissões: `list`, `grant` e `revoke`. Uma permissão é um papel, num caminho, para um usuário, grupo ou token.

#### Sintaxe

```bash
{{bin}} proxmox access acl <subcommand> [options]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

Nenhuma.

#### Saída

Sem subcommand, a ajuda do grupo com a lista de subcommands.

#### Efeitos persistentes

Nenhum.

#### Permissões

Nenhuma para ver a ajuda. As permissões do token estão em cada subcommand.

#### Recusas e exit codes

Sem subcommand, imprime a ajuda do grupo e sai com `USAGE` (2).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

`list` mostra as permissões como foram dadas. A soma de grupos, papéis e caminhos está em `proxmox access permissions`.

#### Exemplos

```bash
{{bin}} proxmox access acl list   # todas as permissões
```

```bash
{{bin}} proxmox access acl list --subject ana@pve   # as de um usuário
```

```bash
{{bin}} proxmox access acl grant --path /vms/100 --role Operador --user ana@pve --dry-run   # plano de dar um papel
```

```bash
{{bin}} proxmox access acl revoke --path /vms/100 --role Operador --user ana@pve --dry-run   # plano de tirar o papel
```

```bash
{{bin}} proxmox access acl --help   # ajuda do grupo
```

### `{{bin}} proxmox access acl list`

Lista as permissões como foram dadas, com caminho, quem recebe, papel e propagação.

#### Sintaxe

```bash
{{bin}} proxmox access acl list [--connection <name>] [--path <path>] [--subject <subject>]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--path` `<path>` | – | texto | – | não | R, O, L, S | Só as dadas neste caminho exato, sem as de cima nem as de baixo. |
| `--subject` `<subject>` | – | texto | – | não | R, O, L, S | Só as deste `usuario@realm`, `@grupo` ou `usuario@realm!token`. |

#### Saída

Tabela `PATH`, `FOR`, `ROLE`, `PROPAGATES` e `NOTE`, com `this connection` nas do acesso da conexão. `data` traz `connection`, `acl`, com `path`, `type`, `subject`, `roleid`, `propagate` e `self`, e `complete`. Quando o token não enxerga tudo, a saída avisa que a lista pode estar incompleta e `complete` vem `false`.

#### Efeitos persistentes

Nenhum. Só leitura.

#### Permissões

Para ver todas as permissões, o token precisa de `Sys.Audit` em `/access`. Sem isso, o Proxmox devolve só as que o token poderia mudar. Na conexão local, o `pvesh` roda como root, direto ou por uma regra de `sudo` sem senha.

#### Recusas e exit codes

Caminho ou `--subject` com formato inválido: `USAGE` (2).

Nenhuma conexão cadastrada ou nome inexistente em `--connection`: `NOT_FOUND` (6). Com mais de uma conexão e sem `--connection`: `USAGE` (2), com os nomes disponíveis.

Token recusado, certificado não aceito, servidor inacessível, sem resposta em 10 segundos ou com resposta inesperada: `NETWORK_OR_API` (5). Token ou usuário sem permissão: `PERMISSION` (7). Segredo do token ausente no cofre: `CREDENTIALS` (4). Banco de estado ilegível: `CONFIG` (3).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

`--subject ana@pve` não traz as permissões dos grupos dela. Elas estão em `proxmox access user show ana@pve`.

#### Exemplos

```bash
{{bin}} proxmox access acl list   # todas as permissões
```

```bash
{{bin}} proxmox access acl list --path /vms/100   # as de um caminho
```

```bash
{{bin}} proxmox access acl list --subject @ops   # as de um grupo
```

```bash
{{bin}} proxmox access acl list --subject 'root@pam!setupvibe'   # as de um token
```

```bash
{{bin}} proxmox access acl list --connection casa --json   # conexão escolhida, em JSON
```

### `{{bin}} proxmox access acl grant`

Dá um papel, num caminho, a um usuário, grupo ou token.

#### Sintaxe

```bash
{{bin}} proxmox access acl grant --path <path> --role <role> (--user <user> | --group <group> | --token <token>) [--connection <name>] [--no-propagate] [--yes] [--dry-run]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--path` `<path>` | – | texto | – | sim | R, O, L, S | Caminho da permissão, como `/`, `/vms/100`, `/storage/local` ou `/pool/web`. |
| `--role` `<role>` | – | texto | – | sim | R, O, L, S | Papel, como em `proxmox access role list`. |
| `--user` `<user>` | – | texto | – | não | R, O, L, S | Usuário que recebe. Use só uma entre `--user`, `--group` e `--token`. |
| `--group` `<group>` | – | texto | – | não | R, O, L, S | Grupo que recebe, sem `@`. |
| `--token` `<token>` | – | texto | – | não | R, O, L, S | Token que recebe, como `usuario@realm!token`. |
| `--no-propagate` | – | flag | `false` | não | R, O, L, S | Vale só no caminho, e não no que está abaixo dele. |
| `--yes` | `-y` | flag | `false` | não | R, O, L, S | Confirma a ação sem perguntar. Obrigatória fora de um terminal interativo. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano sem enviar nada. |

#### Saída

Texto com o que mudou e os avisos. `data` traz `plan`, `changed` e `log`. Com `--dry-run`, traz `dryRun: true`, `plan` (`target`, `roleid`, `privs`, `type`, `subject`, `current`, `self`, `propagate`, `warning`, `method`, `path` e `params`) e `steps`. Quando a permissão já existe assim, `changed` vem `false`.

#### Efeitos persistentes

Grava a permissão no Proxmox. A mudança vale na hora, sem criar tarefa no Proxmox, e o log vai para `~/.setupvibe/logs/`. Com `--dry-run`, nada é enviado nem gravado.

#### Permissões

O token precisa de `Permissions.Modify` no caminho da permissão. Na conexão local, o `pvesh` roda como root, direto ou por uma regra de `sudo` sem senha.

#### Recusas e exit codes

Sem `--path` ou `--role`, nenhum ou mais de um destinatário, ou caminho em que o Proxmox não tem permissões: `USAGE` (2). Papel, usuário, grupo ou token inexistente: `NOT_FOUND` (6).

Sem `--yes` fora de um terminal interativo: `USAGE` (2). Pergunta respondida com não ou Ctrl+C: `INTERRUPTED` (130).

Resposta que passa de 10 segundos: `NETWORK_OR_API` (5). A mudança pode ter sido gravada; confira com `proxmox access acl list` antes de repetir.

Nenhuma conexão cadastrada ou nome inexistente em `--connection`: `NOT_FOUND` (6). Com mais de uma conexão e sem `--connection`: `USAGE` (2), com os nomes disponíveis.

Token recusado, certificado não aceito, servidor inacessível, sem resposta em 10 segundos ou com resposta inesperada: `NETWORK_OR_API` (5). Token ou usuário sem permissão: `PERMISSION` (7). Segredo do token ausente no cofre: `CREDENTIALS` (4). Banco de estado ilegível: `CONFIG` (3).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

O Proxmox não confere se a máquina ou o armazenamento do caminho existe. Num mesmo caminho, o que é dado ao usuário vale no lugar do que vem dos grupos, e um caminho mais fundo vale no lugar do de cima. O papel `NoAccess` tira o acesso num caminho. Um token sem privilégios separados ignora as próprias permissões, e o plano avisa.

#### Exemplos

```bash
{{bin}} proxmox access acl grant --path /vms/100 --role Operador --user ana@pve --dry-run   # plano, sem gravar
```

```bash
{{bin}} proxmox access acl grant --path /vms --role Operador --group ops --yes   # um grupo em todas as máquinas
```

```bash
{{bin}} proxmox access acl grant --path /vms --role Operador --token 'ana@pve!painel' --yes   # um token, entre aspas simples
```

```bash
{{bin}} proxmox access acl grant --path / --role PVEAuditor --user ana@pve --no-propagate --yes   # só na raiz, sem propagar
```

```bash
{{bin}} proxmox access acl grant --path /storage/local --role PVEDatastoreUser --group ops --yes --json   # envelope JSON
```

### `{{bin}} proxmox access acl revoke`

Tira um papel, num caminho, de um usuário, grupo ou token.

#### Sintaxe

```bash
{{bin}} proxmox access acl revoke --path <path> --role <role> (--user <user> | --group <group> | --token <token>) [--connection <name>] [--allow-self] [--yes] [--dry-run]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--path` `<path>` | – | texto | – | sim | R, O, L, S | Caminho exato em que a permissão foi dada. |
| `--role` `<role>` | – | texto | – | sim | R, O, L, S | Papel que sai. |
| `--user` `<user>` | – | texto | – | não | R, O, L, S | Usuário que perde. Use só uma entre `--user`, `--group` e `--token`. |
| `--group` `<group>` | – | texto | – | não | R, O, L, S | Grupo que perde, sem `@`. |
| `--token` `<token>` | – | texto | – | não | R, O, L, S | Token que perde, como `usuario@realm!token`. |
| `--allow-self` | – | flag | `false` | não | R, O, L, S | Segue mesmo quando o SetupVibe pode perder o acesso ao servidor. |
| `--yes` | `-y` | flag | `false` | não | R, O, L, S | Confirma a ação sem perguntar. Obrigatória fora de um terminal interativo. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano sem enviar nada. |

#### Saída

Texto com o que mudou e os avisos. `data` traz `plan`, `changed` e `log`. Com `--dry-run`, traz `dryRun: true`, `plan` (`target`, `roleid`, `privs`, `type`, `subject`, `current`, `self`, `absent`, `needsAllowSelf`, `warning`, `method`, `path` e `params`) e `steps`. Quando a permissão não existe, `changed` vem `false`.

#### Efeitos persistentes

Tira a permissão do Proxmox. A mudança vale na hora, sem criar tarefa no Proxmox, e o log vai para `~/.setupvibe/logs/`. Com `--dry-run`, nada é enviado nem gravado.

#### Permissões

O token precisa de `Permissions.Modify` no caminho da permissão. Na conexão local, o `pvesh` roda como root, direto ou por uma regra de `sudo` sem senha.

#### Recusas e exit codes

Sem `--path` ou `--role`, ou nenhum ou mais de um destinatário: `USAGE` (2).

Uma mudança que pode tirar o acesso do SetupVibe ao servidor, sem `--allow-self`: `USAGE` (2). Na conexão local a opção não é exigida, porque o acesso é o do root do nó.

Sem `--yes` fora de um terminal interativo: `USAGE` (2). Pergunta respondida com não ou Ctrl+C: `INTERRUPTED` (130).

Resposta que passa de 10 segundos: `NETWORK_OR_API` (5). A mudança pode ter sido gravada; confira com `proxmox access acl list` antes de repetir.

Nenhuma conexão cadastrada ou nome inexistente em `--connection`: `NOT_FOUND` (6). Com mais de uma conexão e sem `--connection`: `USAGE` (2), com os nomes disponíveis.

Token recusado, certificado não aceito, servidor inacessível, sem resposta em 10 segundos ou com resposta inesperada: `NETWORK_OR_API` (5). Token ou usuário sem permissão: `PERMISSION` (7). Segredo do token ausente no cofre: `CREDENTIALS` (4). Banco de estado ilegível: `CONFIG` (3).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Só tira o que foi dado nesse caminho. O que vem de um grupo ou de um caminho acima continua: confira com `proxmox access permissions`.

#### Exemplos

```bash
{{bin}} proxmox access acl revoke --path /vms/100 --role Operador --user ana@pve --dry-run   # plano, sem tirar
```

```bash
{{bin}} proxmox access acl revoke --path /vms/100 --role Operador --user ana@pve --yes   # tira de um usuário
```

```bash
{{bin}} proxmox access acl revoke --path /vms --role Operador --group ops --yes   # tira de um grupo
```

```bash
{{bin}} proxmox access acl revoke --path / --role PVEAuditor --token 'root@pam!setupvibe' --allow-self --dry-run   # plano no token da própria conexão
```

```bash
{{bin}} proxmox access acl revoke --path /vms --role Operador --token 'ana@pve!painel' --yes --json   # envelope JSON
```

### `{{bin}} proxmox access permissions`

Mostra os privilégios que valem de fato, com a soma que o Proxmox faz de grupos, papéis e caminhos.

#### Sintaxe

```bash
{{bin}} proxmox access permissions [--connection <name>] [--subject <subject>] [--path <path>]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--subject` `<subject>` | – | texto | – | não | R, O, L, S | Usuário `usuario@realm` ou token `usuario@realm!token`. Sem ela, o acesso da própria conexão. |
| `--path` `<path>` | – | texto | – | não | R, O, L, S | Só este caminho, como `/vms/100`. |

#### Saída

Tabela `PATH`, `PRIVILEGES` e `NOT BELOW IT`, com os privilégios que não descem do caminho. `data` traz `connection`, `subject` e `paths`, com `path`, `privs` e `notPropagated`. Sem nenhum privilégio, uma frase diz isso e `paths` não traz privilégios.

#### Efeitos persistentes

Nenhum. Só leitura.

#### Permissões

Nenhuma para o acesso da própria conexão. Para ver o de outra pessoa ou token, `Sys.Audit` em `/access`. Na conexão local, o `pvesh` roda como root, direto ou por uma regra de `sudo` sem senha.

#### Recusas e exit codes

Grupo em `--subject`, porque o Proxmox só responde por usuário ou token, ou formato inválido: `USAGE` (2). A mensagem indica `proxmox access acl list --subject`. Usuário ou token inexistente: `NOT_FOUND` (6).

Nenhuma conexão cadastrada ou nome inexistente em `--connection`: `NOT_FOUND` (6). Com mais de uma conexão e sem `--connection`: `USAGE` (2), com os nomes disponíveis.

Token recusado, certificado não aceito, servidor inacessível, sem resposta em 10 segundos ou com resposta inesperada: `NETWORK_OR_API` (5). Token ou usuário sem permissão: `PERMISSION` (7). Segredo do token ausente no cofre: `CREDENTIALS` (4). Banco de estado ilegível: `CONFIG` (3).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Sem `--path`, traz os caminhos que têm alguma permissão. Para uma máquina que herda de `/vms`, informe `--path /vms/100`.

#### Exemplos

```bash
{{bin}} proxmox access permissions   # o que esta conexão pode
```

```bash
{{bin}} proxmox access permissions --subject ana@pve   # o que um usuário pode
```

```bash
{{bin}} proxmox access permissions --subject ana@pve --path /vms/100   # um usuário numa máquina
```

```bash
{{bin}} proxmox access permissions --subject 'root@pam!setupvibe'   # um token, entre aspas simples
```

```bash
{{bin}} proxmox access permissions --subject ana@pve --connection casa --json   # conexão escolhida, em JSON
```

### `{{bin}} proxmox firewall`

Reúne o firewall do Proxmox: estado, regras, grupos de segurança, aliases, conjuntos de IP, opções, macros e log.

#### Sintaxe

```bash
{{bin}} proxmox firewall <subcommand> [options]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

Nenhuma.

#### Saída

Sem subcommand, a ajuda do grupo com a lista de subcommands.

| Subcommand | O que trata |
| --- | --- |
| `show` | estado, políticas e opções, e se as portas 8006 e 22 são aceitas |
| `rule` | regras: o que entra ou sai, e o que fazer com isso |
| `group` | grupos de segurança, que são conjuntos de regras com nome |
| `alias` | nomes de um endereço ou de uma rede |
| `ipset` | conjuntos de IP, que são listas de endereços |
| `options` | liga ou desliga o firewall e muda as políticas |
| `macros` | serviços que o Proxmox conhece, como `SSH` |
| `log` | últimas linhas do log de um nó ou de uma máquina |

#### Efeitos persistentes

Nenhum.

#### Permissões

Nenhuma para ver a ajuda. As permissões do token estão em cada subcommand.

#### Recusas e exit codes

Sem subcommand, imprime a ajuda do grupo e sai com `USAGE` (2).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Há três níveis. Sem opção, o command trata do datacenter; `--node` escolhe um nó, e `--guest`, uma VM ou um contêiner. Com o firewall do datacenter desligado, nenhuma regra vale em nenhum nível. Redes SDN, a opção `nftables`, os ajustes finos do nó e o log ao vivo ficam na interface do Proxmox.

#### Exemplos

```bash
{{bin}} proxmox firewall show   # estado do datacenter e das portas 8006 e 22
```

```bash
{{bin}} proxmox firewall rule list --guest 100   # regras de uma máquina
```

```bash
{{bin}} proxmox firewall group list   # grupos e onde são usados
```

```bash
{{bin}} proxmox firewall options set --enable --dry-run   # confere antes de ligar
```

```bash
{{bin}} proxmox firewall --help   # ajuda do grupo
```

### `{{bin}} proxmox firewall show`

Mostra o estado, as políticas e as opções de um firewall, e se as portas 8006 e 22 são aceitas.

#### Sintaxe

```bash
{{bin}} proxmox firewall show [--connection <name>] [--node <node> | --guest <vmid>]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--node` `<node>` | – | texto | – | não | R, O, L, S | Firewall deste nó, no lugar do firewall do datacenter. |
| `--guest` `<vmid>` | – | texto | – | não | R, O, L, S | Firewall desta VM ou deste contêiner, no lugar do firewall do datacenter. |

#### Saída

Linhas `Enabled`, `Input` e `Output` (menos num nó), `Options` (só numa máquina), `Other`, `Has`, `Port 8006`, `Port 22` e `Built-in`, com o conjunto `management`. Avisos com `!` dizem que o firewall do datacenter ou este está desligado, ou que uma placa não tem a opção `firewall`. `data` traz `connection` e `firewall`, com `level`, `enabled`, `effective`, `policyIn`, `policyOut`, `filters`, `other`, `counts`, `management`, `ssh`, `builtin` e `cardsWithout`. Em `management` e `ssh`, `covered` diz se a porta é aceita, `by`, a regra, e `reason`, o que falta.

#### Efeitos persistentes

Nenhum. Só leitura.

#### Permissões

O token precisa de `Sys.Audit` em `/`, para o datacenter e os grupos, de `Sys.Audit` em `/nodes/<node>`, para um nó, ou de `VM.Audit` em `/vms/<vmid>`, para uma máquina. Na conexão local, o `pvesh` roda como root, direto ou por uma regra de `sudo` sem senha.

#### Recusas e exit codes

`--node` junto com `--guest`: `USAGE` (2). Nó ou máquina inexistente: `NOT_FOUND` (6).

Nenhuma conexão cadastrada ou nome inexistente em `--connection`: `NOT_FOUND` (6). Com mais de uma conexão e sem `--connection`: `USAGE` (2), com os nomes disponíveis.

Token recusado, certificado não aceito, servidor inacessível, sem resposta em 10 segundos ou com resposta inesperada: `NETWORK_OR_API` (5). Token ou usuário sem permissão: `PERMISSION` (7). Segredo do token ausente no cofre: `CREDENTIALS` (4). Banco de estado ilegível: `CONFIG` (3).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

`effective` vem `false` quando as regras não valem, e `null` quando o datacenter não pôde ser lido. `not covered` diz que nenhuma regra aceita a porta com certeza: o Proxmox ainda pode aceitá-la pelo conjunto `management` ou pela rede local.

#### Exemplos

```bash
{{bin}} proxmox firewall show   # firewall do datacenter
```

```bash
{{bin}} proxmox firewall show --node pve1   # firewall de um nó
```

```bash
{{bin}} proxmox firewall show --guest 100   # firewall de uma máquina, com as placas
```

```bash
{{bin}} proxmox firewall show --connection casa   # escolhe a conexão
```

```bash
{{bin}} proxmox firewall show --guest 100 --json   # envelope JSON
```

### `{{bin}} proxmox firewall rule`

Reúne a leitura e a mudança das regras: `list`, `add`, `set`, `move` e `remove`.

#### Sintaxe

```bash
{{bin}} proxmox firewall rule <subcommand> [options]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

Nenhuma.

#### Saída

Sem subcommand, a ajuda do grupo com a lista de subcommands.

#### Efeitos persistentes

Nenhum.

#### Permissões

Nenhuma para ver a ajuda. As permissões do token estão em cada subcommand.

#### Recusas e exit codes

Sem subcommand, imprime a ajuda do grupo e sai com `USAGE` (2).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

O Proxmox lê as regras de cima para baixo, e a primeira que casa decide. A regra não tem nome: a posição a identifica, e ela muda quando outra regra entra, sai ou é movida. Leia a lista antes de cada mudança.

#### Exemplos

```bash
{{bin}} proxmox firewall rule list   # regras do datacenter
```

```bash
{{bin}} proxmox firewall rule list --group web   # regras de um grupo
```

```bash
{{bin}} proxmox firewall rule add --direction in --action ACCEPT --macro SSH --dry-run   # plano de uma regra nova
```

```bash
{{bin}} proxmox firewall rule move 4 --to 0 --dry-run   # ordem antes e depois
```

```bash
{{bin}} proxmox firewall rule --help   # ajuda do grupo
```

### `{{bin}} proxmox firewall rule list`

Lista as regras de um nível ou de um grupo, na ordem em que são conferidas.

#### Sintaxe

```bash
{{bin}} proxmox firewall rule list [--connection <name>] [--node <node> | --guest <vmid> | --group <group>]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--node` `<node>` | – | texto | – | não | R, O, L, S | Firewall deste nó, no lugar do firewall do datacenter. |
| `--guest` `<vmid>` | – | texto | – | não | R, O, L, S | Firewall desta VM ou deste contêiner, no lugar do firewall do datacenter. |
| `--group` `<group>` | – | texto | – | não | R, O, L, S | Regras deste grupo de segurança. Use só uma entre `--node`, `--guest` e `--group`. |

#### Saída

Tabela `POS`, `DIR`, `ACTION`, `MACRO`, `PROTO`, `SOURCE`, `DEST`, `SPORT`, `DPORT`, `IFACE`, `LOG`, `STATE` (`on` ou `off`) e `COMMENT`. `data` traz `connection`, `level`, `rules` e `digest`. Cada regra tem `pos`, `direction`, `action`, `group`, `macro`, `proto`, `source`, `dest`, `sport`, `dport`, `iface`, `log`, `enabled`, `comment` e `coversManagement`, que marca a regra que deixa o SetupVibe chegar à porta 8006.

#### Efeitos persistentes

Nenhum. Só leitura.

#### Permissões

O token precisa de `Sys.Audit` em `/`, para o datacenter e os grupos, de `Sys.Audit` em `/nodes/<node>`, para um nó, ou de `VM.Audit` em `/vms/<vmid>`, para uma máquina. Na conexão local, o `pvesh` roda como root, direto ou por uma regra de `sudo` sem senha.

#### Recusas e exit codes

Mais de um nível entre `--node`, `--guest` e `--group`: `USAGE` (2). Nó, máquina ou grupo inexistente: `NOT_FOUND` (6).

Nenhuma conexão cadastrada ou nome inexistente em `--connection`: `NOT_FOUND` (6). Com mais de uma conexão e sem `--connection`: `USAGE` (2), com os nomes disponíveis.

Token recusado, certificado não aceito, servidor inacessível, sem resposta em 10 segundos ou com resposta inesperada: `NETWORK_OR_API` (5). Token ou usuário sem permissão: `PERMISSION` (7). Segredo do token ausente no cofre: `CREDENTIALS` (4). Banco de estado ilegível: `CONFIG` (3).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Numa regra que usa um grupo, `DIR` traz `group`, e `ACTION`, o nome dele. O `digest` identifica a lista inteira e vem `null` quando ela está vazia. Regras `forward` só são lidas.

#### Exemplos

```bash
{{bin}} proxmox firewall rule list   # regras do datacenter
```

```bash
{{bin}} proxmox firewall rule list --node pve1   # regras de um nó
```

```bash
{{bin}} proxmox firewall rule list --guest 100   # regras de uma máquina
```

```bash
{{bin}} proxmox firewall rule list --group web   # regras de um grupo
```

```bash
{{bin}} proxmox firewall rule list --json   # traz o digest da lista
```

### `{{bin}} proxmox firewall rule add`

Cria uma regra, ligada e na primeira posição, salvo se você disser outra coisa.

#### Sintaxe

```bash
{{bin}} proxmox firewall rule add (--direction <direction> --action <action> | --use-group <group>) [--connection <name>] [--node <node> | --guest <vmid> | --group <group>] [--macro <macro>] [--proto <protocol>] [--source <address>] [--dest <address>] [--sport <port>] [--dport <port>] [--iface <interface>] [--log <level>] [--comment <text>] [--enable | --disable] [--pos <position>] [--allow-lockout] [--yes] [--dry-run]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--node` `<node>` | – | texto | – | não | R, O, L, S | Firewall deste nó, no lugar do firewall do datacenter. |
| `--guest` `<vmid>` | – | texto | – | não | R, O, L, S | Firewall desta VM ou deste contêiner, no lugar do firewall do datacenter. |
| `--group` `<group>` | – | texto | – | não | R, O, L, S | Regras deste grupo de segurança. Use só uma entre `--node`, `--guest` e `--group`. |
| `--direction` `<direction>` | – | `in`, `out` | – | não | R, O, L, S | Sentido do tráfego: `in` entra e `out` sai. Obrigatória sem `--use-group`. |
| `--action` `<action>` | – | `ACCEPT`, `DROP`, `REJECT` | – | não | R, O, L, S | `ACCEPT` aceita, `DROP` descarta em silêncio e `REJECT` recusa com resposta. Obrigatória sem `--use-group`. |
| `--use-group` `<group>` | – | texto | – | não | R, O, L, S | Usa as regras deste grupo de segurança, no lugar de `--direction` e `--action`. |
| `--macro` `<macro>` | – | texto | – | não | R, O, L, S | Serviço que o Proxmox conhece, como `SSH` ou `HTTPS`, com protocolo e portas próprios. |
| `--proto` `<protocol>` | – | texto | – | não | R, O, L, S | Protocolo, como `tcp`, `udp` ou `icmp`. |
| `--source` `<address>` | – | texto | – | não | R, O, L, S | De onde vem: endereço, rede, intervalo, lista, `+nome` de um conjunto de IP ou nome de um alias. Sem ela, qualquer origem. |
| `--dest` `<address>` | – | texto | – | não | R, O, L, S | Para onde vai, nas mesmas formas de `--source`. |
| `--sport` `<port>` | – | texto | – | não | R, O, L, S | Porta de origem: número, intervalo `8000:8100` ou lista de até 15. |
| `--dport` `<port>` | – | texto | – | não | R, O, L, S | Porta de destino, nas mesmas formas. Pede `--proto`. |
| `--iface` `<interface>` | – | texto | – | não | R, O, L, S | Interface do nó, como `vmbr0`, ou placa da máquina, como `net0`. Não vale nas regras de um grupo. |
| `--log` `<level>` | – | `emerg`, `alert`, `crit`, `err`, `warning`, `notice`, `info`, `debug`, `nolog` | – | não | R, O, L, S | Nível com que o uso da regra vai para o log do firewall. |
| `--comment` `<text>` | – | texto | – | não | R, O, L, S | Comentário, sem senha nem segredo. |
| `--enable` | – | flag | `false` | não | R, O, L, S | Cria a regra ligada, que já é o padrão. Não combina com `--disable`. |
| `--disable` | – | flag | `false` | não | R, O, L, S | Cria a regra desligada. |
| `--pos` `<position>` | – | texto | `0` | não | R, O, L, S | Posição da regra nova. `0` é a primeira. |
| `--allow-lockout` | – | flag | `false` | não | R, O, L, S | Segue mesmo quando o SetupVibe e a interface do Proxmox podem ficar inalcançáveis. |
| `--yes` | `-y` | flag | `false` | não | R, O, L, S | Confirma a ação sem perguntar. Obrigatória fora de um terminal interativo. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano sem enviar nada. |

#### Saída

Texto com o que mudou e os avisos. `data` traz `plan`, `changed` e `log`. Com `--dry-run`, traz `dryRun: true`, `plan` (`level`, `digest`, `pos`, `rule`, `management`, `needsAllowLockout`, `managementCommand`, `warning`, `method`, `path` e `params`) e `steps`. Quando a mudança toca a porta 8006, `management` diz se ela continua aceita, `needsAllowLockout`, se falta `--allow-lockout`, e `managementCommand`, a regra que resolve.

#### Efeitos persistentes

Cria a regra no Proxmox. A mudança vale na hora, sem criar tarefa no Proxmox, e o log vai para `~/.setupvibe/logs/`. Com `--dry-run`, nada é enviado nem gravado.

#### Permissões

O token precisa de `Sys.Modify` em `/`, para o datacenter e os grupos, de `Sys.Modify` em `/nodes/<node>`, para um nó, ou de `VM.Config.Network` em `/vms/<vmid>`, para uma máquina, e dos privilégios de leitura do mesmo nível. Na conexão local, o `pvesh` roda como root, direto ou por uma regra de `sudo` sem senha.

#### Recusas e exit codes

Sem `--direction` e `--action`, e sem `--use-group`: `USAGE` (2). Com `--use-group`, só entram `--iface`, `--comment`, `--enable`, `--disable` e `--pos`.

Valor inválido, porta sem protocolo, mais de 15 portas, `--iface` numa regra de grupo ou `--enable` junto com `--disable`: `USAGE` (2). Macro, grupo, alias ou conjunto inexistente: `NOT_FOUND` (6).

Mais de um nível entre `--node`, `--guest` e `--group`: `USAGE` (2). Nó, máquina ou grupo inexistente: `NOT_FOUND` (6).

Uma mudança que pode fechar a porta 8006 para o SetupVibe e para a interface do Proxmox, sem `--allow-lockout`: `USAGE` (2), com o motivo e a regra a criar antes. Na conexão local, a recusa vira aviso.

Sem `--yes` fora de um terminal interativo: `USAGE` (2). Pergunta respondida com não ou Ctrl+C: `INTERRUPTED` (130).

Resposta que passa de 10 segundos: `NETWORK_OR_API` (5). A mudança pode ter sido gravada; confira com `proxmox firewall rule list` antes de repetir.

Nenhuma conexão cadastrada ou nome inexistente em `--connection`: `NOT_FOUND` (6). Com mais de uma conexão e sem `--connection`: `USAGE` (2), com os nomes disponíveis.

Token recusado, certificado não aceito, servidor inacessível, sem resposta em 10 segundos ou com resposta inesperada: `NETWORK_OR_API` (5). Token ou usuário sem permissão: `PERMISSION` (7). Segredo do token ausente no cofre: `CREDENTIALS` (4). Banco de estado ilegível: `CONFIG` (3).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

O Proxmox põe toda regra nova em primeiro lugar. Com `--pos` acima de `0`, ela é criada desligada, movida e só então ligada. Se um passo falha, a mensagem diz que a regra existe e está desligada. Um grupo não pode usar outro grupo. O Proxmox recusa `--proto` ou `--dport` com valor diferente do que a macro define.

#### Exemplos

```bash
{{bin}} proxmox firewall rule add --direction in --action ACCEPT --proto tcp --dport 8006 --source +gerencia --comment Gerencia --dry-run   # plano da regra de gerência
```

```bash
{{bin}} proxmox firewall rule add --direction in --action ACCEPT --macro SSH --source 10.0.0.0/24 --node pve1 --yes   # SSH de uma rede para um nó
```

```bash
{{bin}} proxmox firewall rule add --group web --direction in --action ACCEPT --proto tcp --dport 443 --yes   # regra dentro de um grupo
```

```bash
{{bin}} proxmox firewall rule add --use-group web --guest 100 --yes   # usa o grupo numa máquina
```

```bash
{{bin}} proxmox firewall rule add --direction in --action DROP --source 203.0.113.0/24 --pos 2 --yes --json   # na terceira posição, em JSON
```

### `{{bin}} proxmox firewall rule set`

Altera uma regra, ou a liga e desliga. O que não for citado fica como está.

#### Sintaxe

```bash
{{bin}} proxmox firewall rule set <position> [--connection <name>] [--node <node> | --guest <vmid> | --group <group>] [--direction <direction>] [--action <action>] [--use-group <group>] [--macro <macro>] [--proto <protocol>] [--source <address>] [--dest <address>] [--sport <port>] [--dport <port>] [--iface <interface>] [--log <level>] [--comment <text>] [--enable | --disable] [--expect <digest>] [--allow-lockout] [--yes] [--dry-run]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `position` | – | texto | – | sim | R, O, L, S | Posição da regra, como em `proxmox firewall rule list`. A primeira é `0`. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--node` `<node>` | – | texto | – | não | R, O, L, S | Firewall deste nó, no lugar do firewall do datacenter. |
| `--guest` `<vmid>` | – | texto | – | não | R, O, L, S | Firewall desta VM ou deste contêiner, no lugar do firewall do datacenter. |
| `--group` `<group>` | – | texto | – | não | R, O, L, S | Regras deste grupo de segurança. Use só uma entre `--node`, `--guest` e `--group`. |
| `--direction` `<direction>` | – | `in`, `out` | – | não | R, O, L, S | Sentido do tráfego: `in` entra e `out` sai. |
| `--action` `<action>` | – | `ACCEPT`, `DROP`, `REJECT` | – | não | R, O, L, S | `ACCEPT` aceita, `DROP` descarta em silêncio e `REJECT` recusa com resposta. |
| `--use-group` `<group>` | – | texto | – | não | R, O, L, S | Troca o grupo de segurança de uma regra que já usa um. |
| `--macro` `<macro>` | – | texto | – | não | R, O, L, S | Serviço que o Proxmox conhece, como `SSH` ou `HTTPS`, com protocolo e portas próprios. Um valor vazio tira. |
| `--proto` `<protocol>` | – | texto | – | não | R, O, L, S | Protocolo, como `tcp`, `udp` ou `icmp`. Um valor vazio tira. |
| `--source` `<address>` | – | texto | – | não | R, O, L, S | De onde vem: endereço, rede, intervalo, lista, `+nome` de um conjunto de IP ou nome de um alias. Um valor vazio aceita qualquer origem. |
| `--dest` `<address>` | – | texto | – | não | R, O, L, S | Para onde vai, nas mesmas formas de `--source`. Um valor vazio tira. |
| `--sport` `<port>` | – | texto | – | não | R, O, L, S | Porta de origem: número, intervalo `8000:8100` ou lista de até 15. Um valor vazio tira. |
| `--dport` `<port>` | – | texto | – | não | R, O, L, S | Porta de destino, nas mesmas formas. Pede `--proto`. Um valor vazio tira. |
| `--iface` `<interface>` | – | texto | – | não | R, O, L, S | Interface do nó, como `vmbr0`, ou placa da máquina, como `net0`. Não vale nas regras de um grupo. Um valor vazio tira. |
| `--log` `<level>` | – | `emerg`, `alert`, `crit`, `err`, `warning`, `notice`, `info`, `debug`, `nolog` | – | não | R, O, L, S | Nível com que o uso da regra vai para o log do firewall. Um valor vazio tira. |
| `--comment` `<text>` | – | texto | – | não | R, O, L, S | Comentário, sem senha nem segredo. Um valor vazio tira. |
| `--enable` | – | flag | `false` | não | R, O, L, S | Liga a regra. Não combina com `--disable`. |
| `--disable` | – | flag | `false` | não | R, O, L, S | Desliga a regra, sem a remover. |
| `--expect` `<digest>` | – | texto | – | não | R, O, L, S | Digest da lista que você leu, do campo `digest` de `rule list --json`. A mudança só segue se as regras ainda são as mesmas. |
| `--allow-lockout` | – | flag | `false` | não | R, O, L, S | Segue mesmo quando o SetupVibe e a interface do Proxmox podem ficar inalcançáveis. |
| `--yes` | `-y` | flag | `false` | não | R, O, L, S | Confirma a ação sem perguntar. Obrigatória fora de um terminal interativo. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano sem enviar nada. |

#### Saída

Texto com o que mudou e os avisos. `data` traz `plan`, `changed` e `log`. Com `--dry-run`, traz `dryRun: true`, `plan` (`level`, `digest`, `pos`, `rule`, `changes`, `management`, `needsAllowLockout`, `managementCommand`, `warning`, `method`, `path` e `params`) e `steps`. Cada item de `changes` tem `field`, `current` e `next`. Com os valores que já valem, `changed` vem `false` e nada é enviado. Quando a mudança toca a porta 8006, `management` diz se ela continua aceita, `needsAllowLockout`, se falta `--allow-lockout`, e `managementCommand`, a regra que resolve.

#### Efeitos persistentes

Muda a regra no Proxmox. A mudança vale na hora, sem criar tarefa no Proxmox, e o log vai para `~/.setupvibe/logs/`. Com `--dry-run`, nada é enviado nem gravado.

#### Permissões

O token precisa de `Sys.Modify` em `/`, para o datacenter e os grupos, de `Sys.Modify` em `/nodes/<node>`, para um nó, ou de `VM.Config.Network` em `/vms/<vmid>`, para uma máquina, e dos privilégios de leitura do mesmo nível. Na conexão local, o `pvesh` roda como root, direto ou por uma regra de `sudo` sem senha.

#### Recusas e exit codes

Nenhum valor para mudar, `--use-group` numa regra que não usa grupo, ou campo que vem do grupo numa regra que usa: `USAGE` (2).

Posição que não é um número inteiro: `USAGE` (2). Posição sem regra: `NOT_FOUND` (6).

Valor inválido, porta sem protocolo, mais de 15 portas, `--iface` numa regra de grupo ou `--enable` junto com `--disable`: `USAGE` (2). Macro, grupo, alias ou conjunto inexistente: `NOT_FOUND` (6).

Mais de um nível entre `--node`, `--guest` e `--group`: `USAGE` (2). Nó, máquina ou grupo inexistente: `NOT_FOUND` (6).

Lista diferente da esperada em `--expect`, ou mudada entre o plano e o envio: `USAGE` (2), e nada é enviado.

Uma mudança que pode fechar a porta 8006 para o SetupVibe e para a interface do Proxmox, sem `--allow-lockout`: `USAGE` (2), com o motivo e a regra a criar antes. Na conexão local, a recusa vira aviso.

Sem `--yes` fora de um terminal interativo: `USAGE` (2). Pergunta respondida com não ou Ctrl+C: `INTERRUPTED` (130).

Resposta que passa de 10 segundos: `NETWORK_OR_API` (5). A mudança pode ter sido gravada; confira com `proxmox firewall rule list` antes de repetir.

Nenhuma conexão cadastrada ou nome inexistente em `--connection`: `NOT_FOUND` (6). Com mais de uma conexão e sem `--connection`: `USAGE` (2), com os nomes disponíveis.

Token recusado, certificado não aceito, servidor inacessível, sem resposta em 10 segundos ou com resposta inesperada: `NETWORK_OR_API` (5). Token ou usuário sem permissão: `PERMISSION` (7). Segredo do token ausente no cofre: `CREDENTIALS` (4). Banco de estado ilegível: `CONFIG` (3).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Um valor vazio é escrito com `=`, como em `--source=`. O `--dry-run` não confere o `--expect`: ele mostra a lista de agora. Ao trocar a porta de uma regra com macro, tire a macro com `--macro=` e informe `--proto`.

#### Exemplos

```bash
{{bin}} proxmox firewall rule set 2 --dport 8443 --dry-run   # mostra a porta antes e depois
```

```bash
{{bin}} proxmox firewall rule set 2 --source= --yes   # aceita de qualquer origem
```

```bash
{{bin}} proxmox firewall rule set 2 --macro= --proto tcp --dport 443 --yes   # troca a macro por porta
```

```bash
{{bin}} proxmox firewall rule set 0 --disable --guest 100 --yes   # desliga a primeira regra de uma máquina
```

```bash
{{bin}} proxmox firewall rule set 1 --source +gerencia --group web --yes --json   # regra de um grupo, em JSON
```

### `{{bin}} proxmox firewall rule move`

Move uma regra para outra posição. A primeira que casa decide.

#### Sintaxe

```bash
{{bin}} proxmox firewall rule move <position> --to <position> [--connection <name>] [--node <node> | --guest <vmid> | --group <group>] [--expect <digest>] [--allow-lockout] [--yes] [--dry-run]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `position` | – | texto | – | sim | R, O, L, S | Posição da regra, como em `proxmox firewall rule list`. A primeira é `0`. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--node` `<node>` | – | texto | – | não | R, O, L, S | Firewall deste nó, no lugar do firewall do datacenter. |
| `--guest` `<vmid>` | – | texto | – | não | R, O, L, S | Firewall desta VM ou deste contêiner, no lugar do firewall do datacenter. |
| `--group` `<group>` | – | texto | – | não | R, O, L, S | Regras deste grupo de segurança. Use só uma entre `--node`, `--guest` e `--group`. |
| `--to` `<position>` | – | texto | – | sim | R, O, L, S | Posição em que a regra termina. `0` é a primeira. |
| `--expect` `<digest>` | – | texto | – | não | R, O, L, S | Digest da lista que você leu, do campo `digest` de `rule list --json`. A mudança só segue se as regras ainda são as mesmas. |
| `--allow-lockout` | – | flag | `false` | não | R, O, L, S | Segue mesmo quando o SetupVibe e a interface do Proxmox podem ficar inalcançáveis. |
| `--yes` | `-y` | flag | `false` | não | R, O, L, S | Confirma a ação sem perguntar. Obrigatória fora de um terminal interativo. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano sem enviar nada. |

#### Saída

Texto com o que mudou e os avisos. `data` traz `plan`, `changed` e `log`. Com `--dry-run`, traz `dryRun: true`, `plan` (`level`, `digest`, `pos`, `to`, `rule`, `rules`, `order`, `management`, `needsAllowLockout`, `managementCommand`, `warning`, `method`, `path` e `params`) e `steps`. `order` traz as posições de agora (`current`) e a ordem nova (`next`). Quando a mudança toca a porta 8006, `management` diz se ela continua aceita, `needsAllowLockout`, se falta `--allow-lockout`, e `managementCommand`, a regra que resolve.

#### Efeitos persistentes

Muda a ordem das regras no Proxmox. A mudança vale na hora, sem criar tarefa no Proxmox, e o log vai para `~/.setupvibe/logs/`. Com `--dry-run`, nada é enviado nem gravado.

#### Permissões

O token precisa de `Sys.Modify` em `/`, para o datacenter e os grupos, de `Sys.Modify` em `/nodes/<node>`, para um nó, ou de `VM.Config.Network` em `/vms/<vmid>`, para uma máquina, e dos privilégios de leitura do mesmo nível. Na conexão local, o `pvesh` roda como root, direto ou por uma regra de `sudo` sem senha.

#### Recusas e exit codes

Sem `--to`: `USAGE` (2).

Posição que não é um número inteiro: `USAGE` (2). Posição sem regra: `NOT_FOUND` (6).

Mais de um nível entre `--node`, `--guest` e `--group`: `USAGE` (2). Nó, máquina ou grupo inexistente: `NOT_FOUND` (6).

Lista diferente da esperada em `--expect`, ou mudada entre o plano e o envio: `USAGE` (2), e nada é enviado.

Uma mudança que pode fechar a porta 8006 para o SetupVibe e para a interface do Proxmox, sem `--allow-lockout`: `USAGE` (2), com o motivo e a regra a criar antes. Na conexão local, a recusa vira aviso.

Sem `--yes` fora de um terminal interativo: `USAGE` (2). Pergunta respondida com não ou Ctrl+C: `INTERRUPTED` (130).

Resposta que passa de 10 segundos: `NETWORK_OR_API` (5). A mudança pode ter sido gravada; confira com `proxmox firewall rule list` antes de repetir.

Nenhuma conexão cadastrada ou nome inexistente em `--connection`: `NOT_FOUND` (6). Com mais de uma conexão e sem `--connection`: `USAGE` (2), com os nomes disponíveis.

Token recusado, certificado não aceito, servidor inacessível, sem resposta em 10 segundos ou com resposta inesperada: `NETWORK_OR_API` (5). Token ou usuário sem permissão: `PERMISSION` (7). Segredo do token ausente no cofre: `CREDENTIALS` (4). Banco de estado ilegível: `CONFIG` (3).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

`--to` é a posição final, já contada sem a regra no lugar antigo. As regras entre as duas posições mudam de número. Mover para a posição em que ela já está não envia nada.

#### Exemplos

```bash
{{bin}} proxmox firewall rule move 4 --to 0 --dry-run   # mostra a ordem nova
```

```bash
{{bin}} proxmox firewall rule move 4 --to 0 --yes   # leva para o começo
```

```bash
{{bin}} proxmox firewall rule move 0 --to 2 --guest 100 --yes   # regra de uma máquina
```

```bash
{{bin}} proxmox firewall rule move 1 --to 3 --group web --yes   # regra de um grupo
```

```bash
{{bin}} proxmox firewall rule move 1 --to 0 --node pve1 --yes --json   # envelope JSON
```

### `{{bin}} proxmox firewall rule remove`

Remove uma regra pela posição.

#### Sintaxe

```bash
{{bin}} proxmox firewall rule remove <position> [--connection <name>] [--node <node> | --guest <vmid> | --group <group>] [--expect <digest>] [--allow-lockout] [--yes] [--dry-run]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `position` | – | texto | – | sim | R, O, L, S | Posição da regra, como em `proxmox firewall rule list`. A primeira é `0`. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--node` `<node>` | – | texto | – | não | R, O, L, S | Firewall deste nó, no lugar do firewall do datacenter. |
| `--guest` `<vmid>` | – | texto | – | não | R, O, L, S | Firewall desta VM ou deste contêiner, no lugar do firewall do datacenter. |
| `--group` `<group>` | – | texto | – | não | R, O, L, S | Regras deste grupo de segurança. Use só uma entre `--node`, `--guest` e `--group`. |
| `--expect` `<digest>` | – | texto | – | não | R, O, L, S | Digest da lista que você leu, do campo `digest` de `rule list --json`. A mudança só segue se as regras ainda são as mesmas. |
| `--allow-lockout` | – | flag | `false` | não | R, O, L, S | Segue mesmo quando o SetupVibe e a interface do Proxmox podem ficar inalcançáveis. |
| `--yes` | `-y` | flag | `false` | não | R, O, L, S | Confirma a ação sem perguntar. Obrigatória fora de um terminal interativo. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano sem enviar nada. |

#### Saída

Texto com o que mudou e os avisos. `data` traz `plan`, `changed` e `log`. Com `--dry-run`, traz `dryRun: true`, `plan` (`level`, `digest`, `pos`, `rule`, `management`, `needsAllowLockout`, `managementCommand`, `warning`, `method`, `path` e `params`) e `steps`. Quando a mudança toca a porta 8006, `management` diz se ela continua aceita, `needsAllowLockout`, se falta `--allow-lockout`, e `managementCommand`, a regra que resolve.

#### Efeitos persistentes

Tira a regra do Proxmox. A mudança vale na hora, sem criar tarefa no Proxmox, e o log vai para `~/.setupvibe/logs/`. Com `--dry-run`, nada é enviado nem gravado.

#### Permissões

O token precisa de `Sys.Modify` em `/`, para o datacenter e os grupos, de `Sys.Modify` em `/nodes/<node>`, para um nó, ou de `VM.Config.Network` em `/vms/<vmid>`, para uma máquina, e dos privilégios de leitura do mesmo nível. Na conexão local, o `pvesh` roda como root, direto ou por uma regra de `sudo` sem senha.

#### Recusas e exit codes

Posição que não é um número inteiro: `USAGE` (2). Posição sem regra: `NOT_FOUND` (6).

Mais de um nível entre `--node`, `--guest` e `--group`: `USAGE` (2). Nó, máquina ou grupo inexistente: `NOT_FOUND` (6).

Lista diferente da esperada em `--expect`, ou mudada entre o plano e o envio: `USAGE` (2), e nada é enviado.

Uma mudança que pode fechar a porta 8006 para o SetupVibe e para a interface do Proxmox, sem `--allow-lockout`: `USAGE` (2), com o motivo e a regra a criar antes. Na conexão local, a recusa vira aviso.

Sem `--yes` fora de um terminal interativo: `USAGE` (2). Pergunta respondida com não ou Ctrl+C: `INTERRUPTED` (130).

Resposta que passa de 10 segundos: `NETWORK_OR_API` (5). A mudança pode ter sido gravada; confira com `proxmox firewall rule list` antes de repetir.

Nenhuma conexão cadastrada ou nome inexistente em `--connection`: `NOT_FOUND` (6). Com mais de uma conexão e sem `--connection`: `USAGE` (2), com os nomes disponíveis.

Token recusado, certificado não aceito, servidor inacessível, sem resposta em 10 segundos ou com resposta inesperada: `NETWORK_OR_API` (5). Token ou usuário sem permissão: `PERMISSION` (7). Segredo do token ausente no cofre: `CREDENTIALS` (4). Banco de estado ilegível: `CONFIG` (3).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

O plano mostra a regra inteira. As que vêm depois dela sobem uma posição: para remover várias, comece pela última. Para suspender sem perder a regra, use `proxmox firewall rule set` com `--disable`.

#### Exemplos

```bash
{{bin}} proxmox firewall rule remove 3 --dry-run   # mostra a regra que sai
```

```bash
{{bin}} proxmox firewall rule remove 3   # pergunta antes de remover
```

```bash
{{bin}} proxmox firewall rule remove 3 --yes   # remove sem perguntar
```

```bash
{{bin}} proxmox firewall rule remove 0 --guest 100 --yes   # regra de uma máquina
```

```bash
{{bin}} proxmox firewall rule remove 1 --group web --yes --json   # envelope JSON
```

### `{{bin}} proxmox firewall group`

Reúne os grupos de segurança: `list`, `show`, `create`, `set` e `remove`.

#### Sintaxe

```bash
{{bin}} proxmox firewall group <subcommand> [options]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

Nenhuma.

#### Saída

Sem subcommand, a ajuda do grupo com a lista de subcommands.

#### Efeitos persistentes

Nenhum.

#### Permissões

Nenhuma para ver a ajuda. As permissões do token estão em cada subcommand.

#### Recusas e exit codes

Sem subcommand, imprime a ajuda do grupo e sai com `USAGE` (2).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Um grupo de segurança é um conjunto de regras com nome, guardado no datacenter. Ele só vale onde uma regra o usa, com `proxmox firewall rule add --use-group`. Mudar o grupo muda todos esses lugares.

#### Exemplos

```bash
{{bin}} proxmox firewall group list   # grupos e onde são usados
```

```bash
{{bin}} proxmox firewall group show web   # um grupo com as regras
```

```bash
{{bin}} proxmox firewall group create web --dry-run   # plano de um grupo novo
```

```bash
{{bin}} proxmox firewall group remove web --dry-run   # o que sai com o grupo
```

```bash
{{bin}} proxmox firewall group --help   # ajuda do grupo
```

### `{{bin}} proxmox firewall group list`

Lista os grupos de segurança com a quantidade de regras, os lugares que os usam e o comentário.

#### Sintaxe

```bash
{{bin}} proxmox firewall group list [--connection <name>]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |

#### Saída

Tabela `GROUP`, `RULES`, `USED BY` e `COMMENT`. `data` traz `connection`, `groups` (`group`, `comment`, `rules` e `usedBy`) e `notRead`, com os lugares que não puderam ser lidos.

#### Efeitos persistentes

Nenhum. Só leitura.

#### Permissões

O token precisa de `Sys.Audit` em `/`. Para achar todos os usos, precisa também de `Sys.Audit` em `/nodes` e `VM.Audit` em `/vms`. Na conexão local, o `pvesh` roda como root, direto ou por uma regra de `sudo` sem senha.

#### Recusas e exit codes

Nenhuma conexão cadastrada ou nome inexistente em `--connection`: `NOT_FOUND` (6). Com mais de uma conexão e sem `--connection`: `USAGE` (2), com os nomes disponíveis.

Token recusado, certificado não aceito, servidor inacessível, sem resposta em 10 segundos ou com resposta inesperada: `NETWORK_OR_API` (5). Token ou usuário sem permissão: `PERMISSION` (7). Segredo do token ausente no cofre: `CREDENTIALS` (4). Banco de estado ilegível: `CONFIG` (3).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

O Proxmox não mostra as máquinas que o token não vê, e o uso nelas não aparece no plano.

#### Exemplos

```bash
{{bin}} proxmox firewall group list   # todos os grupos
```

```bash
{{bin}} proxmox firewall group list --connection casa   # grupos de uma conexão
```

```bash
{{bin}} proxmox firewall group list -c casa   # com o alias da option
```

```bash
{{bin}} proxmox firewall group list --json   # envelope JSON
```

```bash
{{bin}} proxmox firewall group list --connection casa --json   # conexão escolhida, em JSON
```

### `{{bin}} proxmox firewall group show`

Mostra um grupo de segurança com as regras e os lugares que o usam.

#### Sintaxe

```bash
{{bin}} proxmox firewall group show <group> [--connection <name>]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `group` | – | texto | – | sim | R, O, L, S | Nome do grupo de segurança, como em `proxmox firewall group list`. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |

#### Saída

Linhas `Comment` e `Used by` e a tabela de regras, como em `proxmox firewall rule list`. `data` traz `connection`, `group` (`group`, `comment`, `rules`, `digest` e `usedBy`) e `notRead`.

#### Efeitos persistentes

Nenhum. Só leitura.

#### Permissões

O token precisa de `Sys.Audit` em `/`. Para achar todos os usos, precisa também de `Sys.Audit` em `/nodes` e `VM.Audit` em `/vms`. Na conexão local, o `pvesh` roda como root, direto ou por uma regra de `sudo` sem senha.

#### Recusas e exit codes

Grupo inexistente: `NOT_FOUND` (6).

Nenhuma conexão cadastrada ou nome inexistente em `--connection`: `NOT_FOUND` (6). Com mais de uma conexão e sem `--connection`: `USAGE` (2), com os nomes disponíveis.

Token recusado, certificado não aceito, servidor inacessível, sem resposta em 10 segundos ou com resposta inesperada: `NETWORK_OR_API` (5). Token ou usuário sem permissão: `PERMISSION` (7). Segredo do token ausente no cofre: `CREDENTIALS` (4). Banco de estado ilegível: `CONFIG` (3).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

O Proxmox não mostra as máquinas que o token não vê, e o uso nelas não aparece no plano.

#### Exemplos

```bash
{{bin}} proxmox firewall group show web   # regras e usos
```

```bash
{{bin}} proxmox firewall group show web --connection casa   # escolhe a conexão
```

```bash
{{bin}} proxmox firewall group show web -c casa   # com o alias da option
```

```bash
{{bin}} proxmox firewall group show web --json   # envelope JSON
```

```bash
{{bin}} proxmox firewall group show web --connection casa --json   # conexão escolhida, em JSON
```

### `{{bin}} proxmox firewall group create`

Cria um grupo de segurança vazio.

#### Sintaxe

```bash
{{bin}} proxmox firewall group create <group> [--connection <name>] [--comment <text>] [--yes] [--dry-run]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `group` | – | texto | – | sim | R, O, L, S | Nome do grupo novo: começa com letra e tem de 2 a 18 letras, números, hifens e sublinhados. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--comment` `<text>` | – | texto | – | não | R, O, L, S | Comentário, sem senha nem segredo. |
| `--yes` | `-y` | flag | `false` | não | R, O, L, S | Confirma a ação sem perguntar. Obrigatória fora de um terminal interativo. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano sem enviar nada. |

#### Saída

Texto com o que mudou e os avisos. `data` traz `plan`, `changed` e `log`. Com `--dry-run`, traz `dryRun: true`, `plan` (`level`, `name`, `comment`, `method`, `path` e `params`) e `steps`.

#### Efeitos persistentes

Cria o grupo no datacenter. A mudança vale na hora, sem criar tarefa no Proxmox, e o log vai para `~/.setupvibe/logs/`. Com `--dry-run`, nada é enviado nem gravado.

#### Permissões

O token precisa de `Sys.Modify` e `Sys.Audit` em `/`. Na conexão local, o `pvesh` roda como root, direto ou por uma regra de `sudo` sem senha.

#### Recusas e exit codes

Nome que já existe ou fora do formato (começa com letra e tem de 2 a 18 letras, números, hifens e sublinhados): `USAGE` (2).

Sem `--yes` fora de um terminal interativo: `USAGE` (2). Pergunta respondida com não ou Ctrl+C: `INTERRUPTED` (130).

Resposta que passa de 10 segundos: `NETWORK_OR_API` (5). A mudança pode ter sido gravada; confira com `proxmox firewall group list` antes de repetir.

Nenhuma conexão cadastrada ou nome inexistente em `--connection`: `NOT_FOUND` (6). Com mais de uma conexão e sem `--connection`: `USAGE` (2), com os nomes disponíveis.

Token recusado, certificado não aceito, servidor inacessível, sem resposta em 10 segundos ou com resposta inesperada: `NETWORK_OR_API` (5). Token ou usuário sem permissão: `PERMISSION` (7). Segredo do token ausente no cofre: `CREDENTIALS` (4). Banco de estado ilegível: `CONFIG` (3).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

As regras entram depois, com `proxmox firewall rule add --group`. O grupo só vale nos lugares em que uma regra o usa.

#### Exemplos

```bash
{{bin}} proxmox firewall group create web --dry-run   # plano, sem criar
```

```bash
{{bin}} proxmox firewall group create web --yes   # cria sem perguntar
```

```bash
{{bin}} proxmox firewall group create web --comment Sites --yes   # com comentário
```

```bash
{{bin}} proxmox firewall group create web --connection casa --yes   # escolhe a conexão
```

```bash
{{bin}} proxmox firewall group create web --yes --json   # envelope JSON
```

### `{{bin}} proxmox firewall group set`

Altera o comentário ou o nome de um grupo de segurança.

#### Sintaxe

```bash
{{bin}} proxmox firewall group set <group> [--connection <name>] [--comment <text>] [--rename <name>] [--yes] [--dry-run]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `group` | – | texto | – | sim | R, O, L, S | Nome do grupo de segurança, como em `proxmox firewall group list`. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--comment` `<text>` | – | texto | – | não | R, O, L, S | Comentário, sem senha nem segredo. Um valor vazio tira. |
| `--rename` `<name>` | – | texto | – | não | R, O, L, S | Nome novo do grupo, no mesmo formato da criação. |
| `--yes` | `-y` | flag | `false` | não | R, O, L, S | Confirma a ação sem perguntar. Obrigatória fora de um terminal interativo. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano sem enviar nada. |

#### Saída

Texto com o que mudou e os avisos. `data` traz `plan`, `changed` e `log`. Com `--dry-run`, traz `dryRun: true`, `plan` (`level`, `name`, `changes`, `method`, `path` e `params`) e `steps`. Com os valores que já valem, `changed` vem `false` e nada é enviado.

#### Efeitos persistentes

Muda o grupo no datacenter. A mudança vale na hora, sem criar tarefa no Proxmox, e o log vai para `~/.setupvibe/logs/`. Com `--dry-run`, nada é enviado nem gravado.

#### Permissões

O token precisa de `Sys.Modify` e `Sys.Audit` em `/`. Na conexão local, o `pvesh` roda como root, direto ou por uma regra de `sudo` sem senha.

#### Recusas e exit codes

Sem `--comment` nem `--rename`, ou nome novo inválido ou já usado: `USAGE` (2). Grupo inexistente: `NOT_FOUND` (6).

Sem `--yes` fora de um terminal interativo: `USAGE` (2). Pergunta respondida com não ou Ctrl+C: `INTERRUPTED` (130).

Resposta que passa de 10 segundos: `NETWORK_OR_API` (5). A mudança pode ter sido gravada; confira com `proxmox firewall group list` antes de repetir.

Nenhuma conexão cadastrada ou nome inexistente em `--connection`: `NOT_FOUND` (6). Com mais de uma conexão e sem `--connection`: `USAGE` (2), com os nomes disponíveis.

Token recusado, certificado não aceito, servidor inacessível, sem resposta em 10 segundos ou com resposta inesperada: `NETWORK_OR_API` (5). Token ou usuário sem permissão: `PERMISSION` (7). Segredo do token ausente no cofre: `CREDENTIALS` (4). Banco de estado ilegível: `CONFIG` (3).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

O Proxmox troca o nome em todas as regras que usam o grupo. As regras do grupo mudam com `proxmox firewall rule set --group`.

#### Exemplos

```bash
{{bin}} proxmox firewall group set web --comment Sites --dry-run   # comentário antes e depois
```

```bash
{{bin}} proxmox firewall group set web --comment= --yes   # tira o comentário
```

```bash
{{bin}} proxmox firewall group set web --rename sites --yes   # muda o nome
```

```bash
{{bin}} proxmox firewall group set web --rename sites --comment Sites --yes   # muda os dois
```

```bash
{{bin}} proxmox firewall group set web --comment Sites --yes --json   # envelope JSON
```

### `{{bin}} proxmox firewall group remove`

Remove um grupo de segurança que nenhuma regra usa, com as regras dele.

#### Sintaxe

```bash
{{bin}} proxmox firewall group remove <group> [--connection <name>] [--yes] [--dry-run]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `group` | – | texto | – | sim | R, O, L, S | Nome do grupo de segurança, como em `proxmox firewall group list`. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--yes` | `-y` | flag | `false` | não | R, O, L, S | Confirma a ação sem perguntar. Obrigatória fora de um terminal interativo. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano sem enviar nada. |

#### Saída

Texto com o que mudou e os avisos. `data` traz `plan`, `changed` e `log`. Com `--dry-run`, traz `dryRun: true`, `plan` (`level`, `name`, `rules`, `usedBy`, `notRead` e `runs`) e `steps`.

#### Efeitos persistentes

Tira do datacenter o grupo e as regras dele. A mudança vale na hora, sem criar tarefa no Proxmox, e o log vai para `~/.setupvibe/logs/`. Com `--dry-run`, nada é enviado nem gravado.

#### Permissões

O token precisa de `Sys.Modify` e `Sys.Audit` em `/`. Para achar todos os usos, precisa também de `Sys.Audit` em `/nodes` e `VM.Audit` em `/vms`. Na conexão local, o `pvesh` roda como root, direto ou por uma regra de `sudo` sem senha.

#### Recusas e exit codes

Grupo em uso numa regra, com a lista dos lugares, ou um lugar que não pôde ser lido: `USAGE` (2). Nome inexistente: `NOT_FOUND` (6).

Sem `--yes` fora de um terminal interativo: `USAGE` (2). Pergunta respondida com não ou Ctrl+C: `INTERRUPTED` (130).

Resposta que passa de 10 segundos: `NETWORK_OR_API` (5). A mudança pode ter sido gravada; confira com `proxmox firewall group list` antes de repetir.

Nenhuma conexão cadastrada ou nome inexistente em `--connection`: `NOT_FOUND` (6). Com mais de uma conexão e sem `--connection`: `USAGE` (2), com os nomes disponíveis.

Token recusado, certificado não aceito, servidor inacessível, sem resposta em 10 segundos ou com resposta inesperada: `NETWORK_OR_API` (5). Token ou usuário sem permissão: `PERMISSION` (7). Segredo do token ausente no cofre: `CREDENTIALS` (4). Banco de estado ilegível: `CONFIG` (3).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

O Proxmox só remove um grupo vazio, por isso as regras saem antes, da última para a primeira. Se algo falha no meio, repita o command. O Proxmox não mostra as máquinas que o token não vê, e o uso nelas não aparece no plano.

#### Exemplos

```bash
{{bin}} proxmox firewall group remove web --dry-run   # regras que saem e usos
```

```bash
{{bin}} proxmox firewall group remove web   # pergunta antes de remover
```

```bash
{{bin}} proxmox firewall group remove web --yes   # remove sem perguntar
```

```bash
{{bin}} proxmox firewall group remove web --connection casa --yes   # escolhe a conexão
```

```bash
{{bin}} proxmox firewall group remove web --yes --json   # envelope JSON
```

### `{{bin}} proxmox firewall alias`

Reúne os aliases, que dão nome a um endereço ou a uma rede: `list`, `create`, `set` e `remove`.

#### Sintaxe

```bash
{{bin}} proxmox firewall alias <subcommand> [options]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

Nenhuma.

#### Saída

Sem subcommand, a ajuda do grupo com a lista de subcommands.

#### Efeitos persistentes

Nenhum.

#### Permissões

Nenhuma para ver a ajuda. As permissões do token estão em cada subcommand.

#### Recusas e exit codes

Sem subcommand, imprime a ajuda do grupo e sai com `USAGE` (2).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Um alias do datacenter serve a todos os níveis, e o de uma máquina, só a ela. Um nó não tem aliases próprios. Na regra, escreva o nome em `--source` ou `--dest`.

#### Exemplos

```bash
{{bin}} proxmox firewall alias list   # aliases do datacenter
```

```bash
{{bin}} proxmox firewall alias list --guest 100   # aliases de uma máquina
```

```bash
{{bin}} proxmox firewall alias create escritorio --cidr 203.0.113.0/24 --dry-run   # plano de um alias
```

```bash
{{bin}} proxmox firewall alias remove escritorio --dry-run   # mostra onde é usado
```

```bash
{{bin}} proxmox firewall alias --help   # ajuda do grupo
```

### `{{bin}} proxmox firewall alias list`

Lista os aliases do datacenter ou de uma máquina.

#### Sintaxe

```bash
{{bin}} proxmox firewall alias list [--connection <name>] [--guest <vmid>]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--guest` `<vmid>` | – | texto | – | não | R, O, L, S | Firewall desta VM ou deste contêiner, no lugar do firewall do datacenter. |

#### Saída

Tabela `NAME`, `ADDRESS` e `COMMENT`. `data` traz `connection` e `aliases`, cada um com `name`, `cidr` e `comment`.

#### Efeitos persistentes

Nenhum. Só leitura.

#### Permissões

O token precisa de `Sys.Audit` em `/`, para o datacenter, ou de `VM.Audit` em `/vms/<vmid>`, para uma máquina. Na conexão local, o `pvesh` roda como root, direto ou por uma regra de `sudo` sem senha.

#### Recusas e exit codes

Máquina inexistente: `NOT_FOUND` (6).

Nenhuma conexão cadastrada ou nome inexistente em `--connection`: `NOT_FOUND` (6). Com mais de uma conexão e sem `--connection`: `USAGE` (2), com os nomes disponíveis.

Token recusado, certificado não aceito, servidor inacessível, sem resposta em 10 segundos ou com resposta inesperada: `NETWORK_OR_API` (5). Token ou usuário sem permissão: `PERMISSION` (7). Segredo do token ausente no cofre: `CREDENTIALS` (4). Banco de estado ilegível: `CONFIG` (3).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Com `--guest`, mostra só os da máquina. Os do datacenter também valem nela.

#### Exemplos

```bash
{{bin}} proxmox firewall alias list   # aliases do datacenter
```

```bash
{{bin}} proxmox firewall alias list --guest 100   # aliases de uma máquina
```

```bash
{{bin}} proxmox firewall alias list --connection casa   # escolhe a conexão
```

```bash
{{bin}} proxmox firewall alias list --json   # envelope JSON
```

```bash
{{bin}} proxmox firewall alias list --guest 100 --json   # de uma máquina, em JSON
```

### `{{bin}} proxmox firewall alias create`

Cria um alias.

#### Sintaxe

```bash
{{bin}} proxmox firewall alias create <name> --cidr <cidr> [--connection <name>] [--guest <vmid>] [--comment <text>] [--yes] [--dry-run]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | texto | – | sim | R, O, L, S | Nome do alias novo: começa com letra e tem de 2 a 64 letras, números, hifens e sublinhados. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--guest` `<vmid>` | – | texto | – | não | R, O, L, S | Firewall desta VM ou deste contêiner, no lugar do firewall do datacenter. |
| `--cidr` `<cidr>` | – | texto | – | sim | R, O, L, S | Endereço ou rede, como `203.0.113.0/24`. |
| `--comment` `<text>` | – | texto | – | não | R, O, L, S | Comentário, sem senha nem segredo. |
| `--yes` | `-y` | flag | `false` | não | R, O, L, S | Confirma a ação sem perguntar. Obrigatória fora de um terminal interativo. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano sem enviar nada. |

#### Saída

Texto com o que mudou e os avisos. `data` traz `plan`, `changed` e `log`. Com `--dry-run`, traz `dryRun: true`, `plan` (`level`, `name`, `cidr`, `comment`, `method`, `path` e `params`) e `steps`.

#### Efeitos persistentes

Cria o alias no Proxmox. A mudança vale na hora, sem criar tarefa no Proxmox, e o log vai para `~/.setupvibe/logs/`. Com `--dry-run`, nada é enviado nem gravado.

#### Permissões

O token precisa de `Sys.Modify` e `Sys.Audit` em `/`, para o datacenter, ou de `VM.Config.Network` e `VM.Audit` em `/vms/<vmid>`, para uma máquina. Na conexão local, o `pvesh` roda como root, direto ou por uma regra de `sudo` sem senha.

#### Recusas e exit codes

Sem `--cidr` ou endereço inválido: `USAGE` (2). Máquina inexistente: `NOT_FOUND` (6).

Nome que já existe ou fora do formato (começa com letra e tem de 2 a 64 letras, números, hifens e sublinhados): `USAGE` (2).

Sem `--yes` fora de um terminal interativo: `USAGE` (2). Pergunta respondida com não ou Ctrl+C: `INTERRUPTED` (130).

Resposta que passa de 10 segundos: `NETWORK_OR_API` (5). A mudança pode ter sido gravada; confira com `proxmox firewall alias list` antes de repetir.

Nenhuma conexão cadastrada ou nome inexistente em `--connection`: `NOT_FOUND` (6). Com mais de uma conexão e sem `--connection`: `USAGE` (2), com os nomes disponíveis.

Token recusado, certificado não aceito, servidor inacessível, sem resposta em 10 segundos ou com resposta inesperada: `NETWORK_OR_API` (5). Token ou usuário sem permissão: `PERMISSION` (7). Segredo do token ausente no cofre: `CREDENTIALS` (4). Banco de estado ilegível: `CONFIG` (3).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Criar um alias não muda nenhum acesso. Ele só vale quando uma regra ou um conjunto de IP o usa.

#### Exemplos

```bash
{{bin}} proxmox firewall alias create escritorio --cidr 203.0.113.0/24 --dry-run   # plano, sem criar
```

```bash
{{bin}} proxmox firewall alias create escritorio --cidr 203.0.113.0/24 --yes   # uma rede
```

```bash
{{bin}} proxmox firewall alias create painel --cidr 10.0.0.9 --comment Painel --yes   # um endereço, com comentário
```

```bash
{{bin}} proxmox firewall alias create banco --cidr 10.0.0.20 --guest 100 --yes   # só para uma máquina
```

```bash
{{bin}} proxmox firewall alias create escritorio --cidr 203.0.113.0/24 --yes --json   # envelope JSON
```

### `{{bin}} proxmox firewall alias set`

Altera o endereço ou o comentário de um alias. As regras que o usam acompanham.

#### Sintaxe

```bash
{{bin}} proxmox firewall alias set <name> [--connection <name>] [--guest <vmid>] [--cidr <cidr>] [--comment <text>] [--allow-lockout] [--yes] [--dry-run]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | texto | – | sim | R, O, L, S | Nome do alias, como em `proxmox firewall alias list`. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--guest` `<vmid>` | – | texto | – | não | R, O, L, S | Firewall desta VM ou deste contêiner, no lugar do firewall do datacenter. |
| `--cidr` `<cidr>` | – | texto | – | não | R, O, L, S | Endereço ou rede, como `203.0.113.0/24`. |
| `--comment` `<text>` | – | texto | – | não | R, O, L, S | Comentário, sem senha nem segredo. Um valor vazio tira. |
| `--allow-lockout` | – | flag | `false` | não | R, O, L, S | Segue mesmo quando o SetupVibe e a interface do Proxmox podem ficar inalcançáveis. |
| `--yes` | `-y` | flag | `false` | não | R, O, L, S | Confirma a ação sem perguntar. Obrigatória fora de um terminal interativo. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano sem enviar nada. |

#### Saída

Texto com o que mudou e os avisos. `data` traz `plan`, `changed` e `log`. Com `--dry-run`, traz `dryRun: true`, `plan` (`level`, `name`, `changes`, `management`, `needsAllowLockout`, `managementCommand`, `warning`, `method`, `path` e `params`) e `steps`. Com os valores que já valem, `changed` vem `false` e nada é enviado. Quando a mudança toca a porta 8006, `management` diz se ela continua aceita, `needsAllowLockout`, se falta `--allow-lockout`, e `managementCommand`, a regra que resolve.

#### Efeitos persistentes

Muda o alias no Proxmox. A mudança vale na hora, sem criar tarefa no Proxmox, e o log vai para `~/.setupvibe/logs/`. Com `--dry-run`, nada é enviado nem gravado.

#### Permissões

O token precisa de `Sys.Modify` e `Sys.Audit` em `/`, para o datacenter, ou de `VM.Config.Network` e `VM.Audit` em `/vms/<vmid>`, para uma máquina. Na conexão local, o `pvesh` roda como root, direto ou por uma regra de `sudo` sem senha.

#### Recusas e exit codes

Sem `--cidr` nem `--comment`, ou endereço inválido: `USAGE` (2). Alias ou máquina inexistente: `NOT_FOUND` (6).

Uma mudança que pode fechar a porta 8006 para o SetupVibe e para a interface do Proxmox, sem `--allow-lockout`: `USAGE` (2), com o motivo e a regra a criar antes. Na conexão local, a recusa vira aviso.

Sem `--yes` fora de um terminal interativo: `USAGE` (2). Pergunta respondida com não ou Ctrl+C: `INTERRUPTED` (130).

Resposta que passa de 10 segundos: `NETWORK_OR_API` (5). A mudança pode ter sido gravada; confira com `proxmox firewall alias list` antes de repetir.

Nenhuma conexão cadastrada ou nome inexistente em `--connection`: `NOT_FOUND` (6). Com mais de uma conexão e sem `--connection`: `USAGE` (2), com os nomes disponíveis.

Token recusado, certificado não aceito, servidor inacessível, sem resposta em 10 segundos ou com resposta inesperada: `NETWORK_OR_API` (5). Token ou usuário sem permissão: `PERMISSION` (7). Segredo do token ausente no cofre: `CREDENTIALS` (4). Banco de estado ilegível: `CONFIG` (3).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

O nome não muda: crie outro alias, troque-o nas regras e remova o antigo.

#### Exemplos

```bash
{{bin}} proxmox firewall alias set escritorio --cidr 203.0.113.128/25 --dry-run   # endereço antes e depois
```

```bash
{{bin}} proxmox firewall alias set escritorio --cidr 203.0.113.128/25 --yes   # muda o endereço
```

```bash
{{bin}} proxmox firewall alias set escritorio --comment= --yes   # tira o comentário
```

```bash
{{bin}} proxmox firewall alias set banco --cidr 10.0.0.21 --guest 100 --yes   # alias de uma máquina
```

```bash
{{bin}} proxmox firewall alias set escritorio --comment Sede --yes --json   # envelope JSON
```

### `{{bin}} proxmox firewall alias remove`

Remove um alias que nada usa.

#### Sintaxe

```bash
{{bin}} proxmox firewall alias remove <name> [--connection <name>] [--guest <vmid>] [--yes] [--dry-run]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | texto | – | sim | R, O, L, S | Nome do alias, como em `proxmox firewall alias list`. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--guest` `<vmid>` | – | texto | – | não | R, O, L, S | Firewall desta VM ou deste contêiner, no lugar do firewall do datacenter. |
| `--yes` | `-y` | flag | `false` | não | R, O, L, S | Confirma a ação sem perguntar. Obrigatória fora de um terminal interativo. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano sem enviar nada. |

#### Saída

Texto com o que mudou e os avisos. `data` traz `plan`, `changed` e `log`. Com `--dry-run`, traz `dryRun: true`, `plan` (`level`, `name`, `cidr`, `usedBy`, `notRead`, `method`, `path` e `params`) e `steps`.

#### Efeitos persistentes

Tira o alias do Proxmox. A mudança vale na hora, sem criar tarefa no Proxmox, e o log vai para `~/.setupvibe/logs/`. Com `--dry-run`, nada é enviado nem gravado.

#### Permissões

O token precisa de `Sys.Modify` e `Sys.Audit` em `/`, para o datacenter, ou de `VM.Config.Network` e `VM.Audit` em `/vms/<vmid>`, para uma máquina. Para achar todos os usos, precisa também de `Sys.Audit` em `/nodes` e `VM.Audit` em `/vms`. Na conexão local, o `pvesh` roda como root, direto ou por uma regra de `sudo` sem senha.

#### Recusas e exit codes

Alias em uso numa regra ou num conjunto de IP, com a lista dos lugares, ou um lugar que não pôde ser lido: `USAGE` (2). Nome inexistente: `NOT_FOUND` (6).

Sem `--yes` fora de um terminal interativo: `USAGE` (2). Pergunta respondida com não ou Ctrl+C: `INTERRUPTED` (130).

Resposta que passa de 10 segundos: `NETWORK_OR_API` (5). A mudança pode ter sido gravada; confira com `proxmox firewall alias list` antes de repetir.

Nenhuma conexão cadastrada ou nome inexistente em `--connection`: `NOT_FOUND` (6). Com mais de uma conexão e sem `--connection`: `USAGE` (2), com os nomes disponíveis.

Token recusado, certificado não aceito, servidor inacessível, sem resposta em 10 segundos ou com resposta inesperada: `NETWORK_OR_API` (5). Token ou usuário sem permissão: `PERMISSION` (7). Segredo do token ausente no cofre: `CREDENTIALS` (4). Banco de estado ilegível: `CONFIG` (3).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

O Proxmox não mostra as máquinas que o token não vê, e o uso nelas não aparece no plano.

#### Exemplos

```bash
{{bin}} proxmox firewall alias remove escritorio --dry-run   # mostra onde é usado
```

```bash
{{bin}} proxmox firewall alias remove escritorio   # pergunta antes de remover
```

```bash
{{bin}} proxmox firewall alias remove escritorio --yes   # remove sem perguntar
```

```bash
{{bin}} proxmox firewall alias remove banco --guest 100 --yes   # alias de uma máquina
```

```bash
{{bin}} proxmox firewall alias remove escritorio --yes --json   # envelope JSON
```

### `{{bin}} proxmox firewall ipset`

Reúne os conjuntos de IP: `list`, `show`, `create`, `remove`, `add` e `delete`.

#### Sintaxe

```bash
{{bin}} proxmox firewall ipset <subcommand> [options]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

Nenhuma.

#### Saída

Sem subcommand, a ajuda do grupo com a lista de subcommands.

#### Efeitos persistentes

Nenhum.

#### Permissões

Nenhuma para ver a ajuda. As permissões do token estão em cada subcommand.

#### Recusas e exit codes

Sem subcommand, imprime a ajuda do grupo e sai com `USAGE` (2).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Um conjunto de IP é uma lista de endereços e redes com nome. Na regra, ele entra com `+`, como em `--source +gerencia`. O conjunto `management`, no datacenter, é especial: o Proxmox aceita dele a porta 8006, o SSH e os consoles, sem regra.

#### Exemplos

```bash
{{bin}} proxmox firewall ipset list   # conjuntos do datacenter
```

```bash
{{bin}} proxmox firewall ipset show gerencia   # endereços de um conjunto
```

```bash
{{bin}} proxmox firewall ipset create gerencia --dry-run   # plano de um conjunto
```

```bash
{{bin}} proxmox firewall ipset add gerencia 10.0.0.0/24 --dry-run   # plano de uma entrada
```

```bash
{{bin}} proxmox firewall ipset --help   # ajuda do grupo
```

### `{{bin}} proxmox firewall ipset list`

Lista os conjuntos de IP do datacenter ou de uma máquina.

#### Sintaxe

```bash
{{bin}} proxmox firewall ipset list [--connection <name>] [--guest <vmid>]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--guest` `<vmid>` | – | texto | – | não | R, O, L, S | Firewall desta VM ou deste contêiner, no lugar do firewall do datacenter. |

#### Saída

Tabela `NAME`, `ENTRIES` e `COMMENT`. `data` traz `connection` e `ipsets`, cada um com `name`, `comment` e `entries`, a quantidade.

#### Efeitos persistentes

Nenhum. Só leitura.

#### Permissões

O token precisa de `Sys.Audit` em `/`, para o datacenter, ou de `VM.Audit` em `/vms/<vmid>`, para uma máquina. Na conexão local, o `pvesh` roda como root, direto ou por uma regra de `sudo` sem senha.

#### Recusas e exit codes

Máquina inexistente: `NOT_FOUND` (6).

Nenhuma conexão cadastrada ou nome inexistente em `--connection`: `NOT_FOUND` (6). Com mais de uma conexão e sem `--connection`: `USAGE` (2), com os nomes disponíveis.

Token recusado, certificado não aceito, servidor inacessível, sem resposta em 10 segundos ou com resposta inesperada: `NETWORK_OR_API` (5). Token ou usuário sem permissão: `PERMISSION` (7). Segredo do token ausente no cofre: `CREDENTIALS` (4). Banco de estado ilegível: `CONFIG` (3).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Os endereços de cada conjunto estão em `proxmox firewall ipset show`.

#### Exemplos

```bash
{{bin}} proxmox firewall ipset list   # conjuntos do datacenter
```

```bash
{{bin}} proxmox firewall ipset list --guest 100   # conjuntos de uma máquina
```

```bash
{{bin}} proxmox firewall ipset list --connection casa   # escolhe a conexão
```

```bash
{{bin}} proxmox firewall ipset list --json   # envelope JSON
```

```bash
{{bin}} proxmox firewall ipset list --guest 100 --json   # de uma máquina, em JSON
```

### `{{bin}} proxmox firewall ipset show`

Mostra as entradas de um conjunto de IP.

#### Sintaxe

```bash
{{bin}} proxmox firewall ipset show <name> [--connection <name>] [--guest <vmid>]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | texto | – | sim | R, O, L, S | Nome do conjunto de IP, como em `proxmox firewall ipset list`. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--guest` `<vmid>` | – | texto | – | não | R, O, L, S | Firewall desta VM ou deste contêiner, no lugar do firewall do datacenter. |

#### Saída

Linha `Comment` e tabela `ADDRESS`, `ENTRY` (`in` ou `left out`) e `COMMENT`. `data` traz `connection` e `ipset`, com `name`, `comment` e `entries` (`cidr`, `nomatch` e `comment`).

#### Efeitos persistentes

Nenhum. Só leitura.

#### Permissões

O token precisa de `Sys.Audit` em `/`, para o datacenter, ou de `VM.Audit` em `/vms/<vmid>`, para uma máquina. Na conexão local, o `pvesh` roda como root, direto ou por uma regra de `sudo` sem senha.

#### Recusas e exit codes

Conjunto ou máquina inexistente: `NOT_FOUND` (6).

Nenhuma conexão cadastrada ou nome inexistente em `--connection`: `NOT_FOUND` (6). Com mais de uma conexão e sem `--connection`: `USAGE` (2), com os nomes disponíveis.

Token recusado, certificado não aceito, servidor inacessível, sem resposta em 10 segundos ou com resposta inesperada: `NETWORK_OR_API` (5). Token ou usuário sem permissão: `PERMISSION` (7). Segredo do token ausente no cofre: `CREDENTIALS` (4). Banco de estado ilegível: `CONFIG` (3).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Uma entrada `left out` fica fora do conjunto, mesmo dentro de uma rede maior que está nele.

#### Exemplos

```bash
{{bin}} proxmox firewall ipset show gerencia   # conjunto do datacenter
```

```bash
{{bin}} proxmox firewall ipset show clientes --guest 100   # conjunto de uma máquina
```

```bash
{{bin}} proxmox firewall ipset show gerencia --connection casa   # escolhe a conexão
```

```bash
{{bin}} proxmox firewall ipset show gerencia --json   # envelope JSON
```

```bash
{{bin}} proxmox firewall ipset show clientes --guest 100 --json   # de uma máquina, em JSON
```

### `{{bin}} proxmox firewall ipset create`

Cria um conjunto de IP vazio.

#### Sintaxe

```bash
{{bin}} proxmox firewall ipset create <name> [--connection <name>] [--guest <vmid>] [--comment <text>] [--yes] [--dry-run]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | texto | – | sim | R, O, L, S | Nome do conjunto novo: começa com letra e tem de 2 a 64 letras, números, hifens e sublinhados. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--guest` `<vmid>` | – | texto | – | não | R, O, L, S | Firewall desta VM ou deste contêiner, no lugar do firewall do datacenter. |
| `--comment` `<text>` | – | texto | – | não | R, O, L, S | Comentário, sem senha nem segredo. |
| `--yes` | `-y` | flag | `false` | não | R, O, L, S | Confirma a ação sem perguntar. Obrigatória fora de um terminal interativo. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano sem enviar nada. |

#### Saída

Texto com o que mudou e os avisos. `data` traz `plan`, `changed` e `log`. Com `--dry-run`, traz `dryRun: true`, `plan` (`level`, `name`, `comment`, `method`, `path` e `params`) e `steps`.

#### Efeitos persistentes

Cria o conjunto no Proxmox. A mudança vale na hora, sem criar tarefa no Proxmox, e o log vai para `~/.setupvibe/logs/`. Com `--dry-run`, nada é enviado nem gravado.

#### Permissões

O token precisa de `Sys.Modify` e `Sys.Audit` em `/`, para o datacenter, ou de `VM.Config.Network` e `VM.Audit` em `/vms/<vmid>`, para uma máquina. Na conexão local, o `pvesh` roda como root, direto ou por uma regra de `sudo` sem senha.

#### Recusas e exit codes

Nome que já existe ou fora do formato (começa com letra e tem de 2 a 64 letras, números, hifens e sublinhados): `USAGE` (2).

Máquina inexistente: `NOT_FOUND` (6).

Sem `--yes` fora de um terminal interativo: `USAGE` (2). Pergunta respondida com não ou Ctrl+C: `INTERRUPTED` (130).

Resposta que passa de 10 segundos: `NETWORK_OR_API` (5). A mudança pode ter sido gravada; confira com `proxmox firewall ipset list` antes de repetir.

Nenhuma conexão cadastrada ou nome inexistente em `--connection`: `NOT_FOUND` (6). Com mais de uma conexão e sem `--connection`: `USAGE` (2), com os nomes disponíveis.

Token recusado, certificado não aceito, servidor inacessível, sem resposta em 10 segundos ou com resposta inesperada: `NETWORK_OR_API` (5). Token ou usuário sem permissão: `PERMISSION` (7). Segredo do token ausente no cofre: `CREDENTIALS` (4). Banco de estado ilegível: `CONFIG` (3).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

O conjunto nasce sem endereços. Ponha cada um com `proxmox firewall ipset add`. O nome e o comentário não mudam depois.

#### Exemplos

```bash
{{bin}} proxmox firewall ipset create gerencia --dry-run   # plano, sem criar
```

```bash
{{bin}} proxmox firewall ipset create gerencia --yes   # cria sem perguntar
```

```bash
{{bin}} proxmox firewall ipset create gerencia --comment Administradores --yes   # com comentário
```

```bash
{{bin}} proxmox firewall ipset create clientes --guest 100 --yes   # só para uma máquina
```

```bash
{{bin}} proxmox firewall ipset create gerencia --yes --json   # envelope JSON
```

### `{{bin}} proxmox firewall ipset remove`

Remove um conjunto de IP que nenhuma regra usa.

#### Sintaxe

```bash
{{bin}} proxmox firewall ipset remove <name> [--connection <name>] [--guest <vmid>] [--force] [--yes] [--dry-run]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | texto | – | sim | R, O, L, S | Nome do conjunto de IP, como em `proxmox firewall ipset list`. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--guest` `<vmid>` | – | texto | – | não | R, O, L, S | Firewall desta VM ou deste contêiner, no lugar do firewall do datacenter. |
| `--force` | – | flag | `false` | não | R, O, L, S | Remove o conjunto com as entradas dele. Não vale para um conjunto em uso. |
| `--yes` | `-y` | flag | `false` | não | R, O, L, S | Confirma a ação sem perguntar. Obrigatória fora de um terminal interativo. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano sem enviar nada. |

#### Saída

Texto com o que mudou e os avisos. `data` traz `plan`, `changed` e `log`. Com `--dry-run`, traz `dryRun: true`, `plan` (`level`, `name`, `entries`, `needsForce`, `usedBy`, `notRead`, `method`, `path` e `params`) e `steps`.

#### Efeitos persistentes

Tira o conjunto do Proxmox e, com `--force`, as entradas dele. A mudança vale na hora, sem criar tarefa no Proxmox, e o log vai para `~/.setupvibe/logs/`. Com `--dry-run`, nada é enviado nem gravado.

#### Permissões

O token precisa de `Sys.Modify` e `Sys.Audit` em `/`, para o datacenter, ou de `VM.Config.Network` e `VM.Audit` em `/vms/<vmid>`, para uma máquina. Para achar todos os usos, precisa também de `Sys.Audit` em `/nodes` e `VM.Audit` em `/vms`. Na conexão local, o `pvesh` roda como root, direto ou por uma regra de `sudo` sem senha.

#### Recusas e exit codes

Conjunto em uso numa regra, com a lista dos lugares, ou um lugar que não pôde ser lido: `USAGE` (2). Nome inexistente: `NOT_FOUND` (6).

Conjunto com entradas, sem `--force`, ou entradas que mudaram depois do plano: `USAGE` (2).

Sem `--yes` fora de um terminal interativo: `USAGE` (2). Pergunta respondida com não ou Ctrl+C: `INTERRUPTED` (130).

Resposta que passa de 10 segundos: `NETWORK_OR_API` (5). A mudança pode ter sido gravada; confira com `proxmox firewall ipset list` antes de repetir.

Nenhuma conexão cadastrada ou nome inexistente em `--connection`: `NOT_FOUND` (6). Com mais de uma conexão e sem `--connection`: `USAGE` (2), com os nomes disponíveis.

Token recusado, certificado não aceito, servidor inacessível, sem resposta em 10 segundos ou com resposta inesperada: `NETWORK_OR_API` (5). Token ou usuário sem permissão: `PERMISSION` (7). Segredo do token ausente no cofre: `CREDENTIALS` (4). Banco de estado ilegível: `CONFIG` (3).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

O Proxmox não mostra as máquinas que o token não vê, e o uso nelas não aparece no plano.

#### Exemplos

```bash
{{bin}} proxmox firewall ipset remove gerencia --dry-run   # entradas e usos
```

```bash
{{bin}} proxmox firewall ipset remove gerencia --yes   # conjunto vazio
```

```bash
{{bin}} proxmox firewall ipset remove gerencia --force --yes   # com as entradas
```

```bash
{{bin}} proxmox firewall ipset remove clientes --guest 100 --force --yes   # conjunto de uma máquina
```

```bash
{{bin}} proxmox firewall ipset remove gerencia --force --yes --json   # envelope JSON
```

### `{{bin}} proxmox firewall ipset add`

Põe um endereço, uma rede ou um alias num conjunto de IP.

#### Sintaxe

```bash
{{bin}} proxmox firewall ipset add <name> <cidr> [--connection <name>] [--guest <vmid>] [--nomatch] [--comment <text>] [--allow-lockout] [--yes] [--dry-run]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | texto | – | sim | R, O, L, S | Nome do conjunto de IP, como em `proxmox firewall ipset list`. |
| `cidr` | – | texto | – | sim | R, O, L, S | Endereço, rede como `10.0.0.0/24` ou nome de um alias. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--guest` `<vmid>` | – | texto | – | não | R, O, L, S | Firewall desta VM ou deste contêiner, no lugar do firewall do datacenter. |
| `--nomatch` | – | flag | `false` | não | R, O, L, S | Deixa este endereço fora do conjunto, dentro de uma rede maior que está nele. |
| `--comment` `<text>` | – | texto | – | não | R, O, L, S | Comentário, sem senha nem segredo. |
| `--allow-lockout` | – | flag | `false` | não | R, O, L, S | Segue mesmo quando o SetupVibe e a interface do Proxmox podem ficar inalcançáveis. |
| `--yes` | `-y` | flag | `false` | não | R, O, L, S | Confirma a ação sem perguntar. Obrigatória fora de um terminal interativo. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano sem enviar nada. |

#### Saída

Texto com o que mudou e os avisos. `data` traz `plan`, `changed` e `log`. Com `--dry-run`, traz `dryRun: true`, `plan` (`level`, `name`, `entry`, `management`, `needsAllowLockout`, `managementCommand`, `warning`, `method`, `path` e `params`) e `steps`. Quando a mudança toca a porta 8006, `management` diz se ela continua aceita, `needsAllowLockout`, se falta `--allow-lockout`, e `managementCommand`, a regra que resolve.

#### Efeitos persistentes

Põe a entrada no conjunto. A mudança vale na hora, sem criar tarefa no Proxmox, e o log vai para `~/.setupvibe/logs/`. Com `--dry-run`, nada é enviado nem gravado.

#### Permissões

O token precisa de `Sys.Modify` e `Sys.Audit` em `/`, para o datacenter, ou de `VM.Config.Network` e `VM.Audit` em `/vms/<vmid>`, para uma máquina. Na conexão local, o `pvesh` roda como root, direto ou por uma regra de `sudo` sem senha.

#### Recusas e exit codes

Endereço inválido, `0.0.0.0/0` ou entrada que já existe: `USAGE` (2). Conjunto, alias ou máquina inexistente: `NOT_FOUND` (6).

Uma mudança que pode fechar a porta 8006 para o SetupVibe e para a interface do Proxmox, sem `--allow-lockout`: `USAGE` (2), com o motivo e a regra a criar antes. Na conexão local, a recusa vira aviso.

Sem `--yes` fora de um terminal interativo: `USAGE` (2). Pergunta respondida com não ou Ctrl+C: `INTERRUPTED` (130).

Resposta que passa de 10 segundos: `NETWORK_OR_API` (5). A mudança pode ter sido gravada; confira com `proxmox firewall ipset show` antes de repetir.

Nenhuma conexão cadastrada ou nome inexistente em `--connection`: `NOT_FOUND` (6). Com mais de uma conexão e sem `--connection`: `USAGE` (2), com os nomes disponíveis.

Token recusado, certificado não aceito, servidor inacessível, sem resposta em 10 segundos ou com resposta inesperada: `NETWORK_OR_API` (5). Token ou usuário sem permissão: `PERMISSION` (7). Segredo do token ausente no cofre: `CREDENTIALS` (4). Banco de estado ilegível: `CONFIG` (3).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

A entrada vale na hora em todas as regras que usam o conjunto. Para mudar uma entrada, tire e ponha de novo.

#### Exemplos

```bash
{{bin}} proxmox firewall ipset add gerencia 10.0.0.0/24 --dry-run   # plano, sem gravar
```

```bash
{{bin}} proxmox firewall ipset add gerencia 10.0.0.0/24 --comment Rede --yes   # uma rede, com comentário
```

```bash
{{bin}} proxmox firewall ipset add gerencia 10.0.0.9 --nomatch --yes   # deixa um endereço de fora
```

```bash
{{bin}} proxmox firewall ipset add clientes 203.0.113.0/24 --guest 100 --yes   # conjunto de uma máquina
```

```bash
{{bin}} proxmox firewall ipset add gerencia escritorio --yes --json   # um alias, em JSON
```

### `{{bin}} proxmox firewall ipset delete`

Tira uma entrada de um conjunto de IP.

#### Sintaxe

```bash
{{bin}} proxmox firewall ipset delete <name> <cidr> [--connection <name>] [--guest <vmid>] [--allow-lockout] [--yes] [--dry-run]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | texto | – | sim | R, O, L, S | Nome do conjunto de IP, como em `proxmox firewall ipset list`. |
| `cidr` | – | texto | – | sim | R, O, L, S | Endereço, rede como `10.0.0.0/24` ou nome de um alias. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--guest` `<vmid>` | – | texto | – | não | R, O, L, S | Firewall desta VM ou deste contêiner, no lugar do firewall do datacenter. |
| `--allow-lockout` | – | flag | `false` | não | R, O, L, S | Segue mesmo quando o SetupVibe e a interface do Proxmox podem ficar inalcançáveis. |
| `--yes` | `-y` | flag | `false` | não | R, O, L, S | Confirma a ação sem perguntar. Obrigatória fora de um terminal interativo. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano sem enviar nada. |

#### Saída

Texto com o que mudou e os avisos. `data` traz `plan`, `changed` e `log`. Com `--dry-run`, traz `dryRun: true`, `plan` (`level`, `name`, `entry`, `management`, `needsAllowLockout`, `managementCommand`, `warning`, `method`, `path` e `params`) e `steps`. Quando a mudança toca a porta 8006, `management` diz se ela continua aceita, `needsAllowLockout`, se falta `--allow-lockout`, e `managementCommand`, a regra que resolve.

#### Efeitos persistentes

Tira a entrada do conjunto. A mudança vale na hora, sem criar tarefa no Proxmox, e o log vai para `~/.setupvibe/logs/`. Com `--dry-run`, nada é enviado nem gravado.

#### Permissões

O token precisa de `Sys.Modify` e `Sys.Audit` em `/`, para o datacenter, ou de `VM.Config.Network` e `VM.Audit` em `/vms/<vmid>`, para uma máquina. Na conexão local, o `pvesh` roda como root, direto ou por uma regra de `sudo` sem senha.

#### Recusas e exit codes

Conjunto, entrada ou máquina inexistente: `NOT_FOUND` (6).

Uma mudança que pode fechar a porta 8006 para o SetupVibe e para a interface do Proxmox, sem `--allow-lockout`: `USAGE` (2), com o motivo e a regra a criar antes. Na conexão local, a recusa vira aviso.

Sem `--yes` fora de um terminal interativo: `USAGE` (2). Pergunta respondida com não ou Ctrl+C: `INTERRUPTED` (130).

Resposta que passa de 10 segundos: `NETWORK_OR_API` (5). A mudança pode ter sido gravada; confira com `proxmox firewall ipset show` antes de repetir.

Nenhuma conexão cadastrada ou nome inexistente em `--connection`: `NOT_FOUND` (6). Com mais de uma conexão e sem `--connection`: `USAGE` (2), com os nomes disponíveis.

Token recusado, certificado não aceito, servidor inacessível, sem resposta em 10 segundos ou com resposta inesperada: `NETWORK_OR_API` (5). Token ou usuário sem permissão: `PERMISSION` (7). Segredo do token ausente no cofre: `CREDENTIALS` (4). Banco de estado ilegível: `CONFIG` (3).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Tira só a entrada escrita, e não uma parte dela. Para deixar um endereço fora de uma rede do conjunto, use `proxmox firewall ipset add` com `--nomatch`.

#### Exemplos

```bash
{{bin}} proxmox firewall ipset delete gerencia 10.0.0.0/24 --dry-run   # plano, sem tirar
```

```bash
{{bin}} proxmox firewall ipset delete gerencia 10.0.0.0/24   # pergunta antes de tirar
```

```bash
{{bin}} proxmox firewall ipset delete gerencia 10.0.0.9 --yes   # tira sem perguntar
```

```bash
{{bin}} proxmox firewall ipset delete clientes 203.0.113.0/24 --guest 100 --yes   # conjunto de uma máquina
```

```bash
{{bin}} proxmox firewall ipset delete gerencia 10.0.0.0/24 --yes --json   # envelope JSON
```

### `{{bin}} proxmox firewall options`

Reúne a mudança das opções do firewall, em `set`.

#### Sintaxe

```bash
{{bin}} proxmox firewall options <subcommand> [options]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

Nenhuma.

#### Saída

Sem subcommand, a ajuda do grupo com a lista de subcommands.

#### Efeitos persistentes

Nenhum.

#### Permissões

Nenhuma para ver a ajuda. As permissões do token estão em cada subcommand.

#### Recusas e exit codes

Sem subcommand, imprime a ajuda do grupo e sai com `USAGE` (2).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

A leitura fica em `proxmox firewall show`.

#### Exemplos

```bash
{{bin}} proxmox firewall options set --enable --dry-run   # confere antes de ligar
```

```bash
{{bin}} proxmox firewall options set --policy-in DROP --dry-run   # plano da política de entrada
```

```bash
{{bin}} proxmox firewall options set --guest 100 --enable --dry-run   # firewall de uma máquina
```

```bash
{{bin}} proxmox firewall options set --node pve1 --enable --dry-run   # firewall de um nó
```

```bash
{{bin}} proxmox firewall options --help   # ajuda do grupo
```

### `{{bin}} proxmox firewall options set`

Liga ou desliga um firewall e muda as políticas e as opções de uma máquina. O que não for citado fica como está.

#### Sintaxe

```bash
{{bin}} proxmox firewall options set [--connection <name>] [--node <node> | --guest <vmid>] [--enable | --disable] [--policy-in <policy>] [--policy-out <policy>] [--dhcp | --no-dhcp] [--ipfilter | --no-ipfilter] [--macfilter | --no-macfilter] [--ndp | --no-ndp] [--radv | --no-radv] [--allow-lockout] [--yes] [--dry-run]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--node` `<node>` | – | texto | – | não | R, O, L, S | Firewall deste nó, no lugar do firewall do datacenter. |
| `--guest` `<vmid>` | – | texto | – | não | R, O, L, S | Firewall desta VM ou deste contêiner, no lugar do firewall do datacenter. |
| `--enable` | – | flag | `false` | não | R, O, L, S | Liga o firewall do nível. Não combina com `--disable`. |
| `--disable` | – | flag | `false` | não | R, O, L, S | Desliga o firewall do nível. |
| `--policy-in` `<policy>` | – | `ACCEPT`, `DROP`, `REJECT` | – | não | R, O, L, S | O que fazer com o que entra e nenhuma regra decide. Não vale com `--node`. |
| `--policy-out` `<policy>` | – | `ACCEPT`, `DROP`, `REJECT` | – | não | R, O, L, S | O que fazer com o que sai e nenhuma regra decide. Não vale com `--node`. |
| `--dhcp` | – | flag | `false` | não | R, O, L, S | Deixa a máquina receber endereço por DHCP. Só com `--guest`. |
| `--no-dhcp` | – | flag | `false` | não | R, O, L, S | Desliga `--dhcp`. Só com `--guest`. |
| `--ipfilter` | – | flag | `false` | não | R, O, L, S | Só deixa a máquina usar os próprios endereços. Só com `--guest`. |
| `--no-ipfilter` | – | flag | `false` | não | R, O, L, S | Desliga `--ipfilter`. Só com `--guest`. |
| `--macfilter` | – | flag | `false` | não | R, O, L, S | Só deixa a máquina usar o próprio endereço MAC. Só com `--guest`. |
| `--no-macfilter` | – | flag | `false` | não | R, O, L, S | Desliga `--macfilter`. Só com `--guest`. |
| `--ndp` | – | flag | `false` | não | R, O, L, S | Deixa a máquina achar os vizinhos por IPv6 (NDP). Só com `--guest`. |
| `--no-ndp` | – | flag | `false` | não | R, O, L, S | Desliga `--ndp`. Só com `--guest`. |
| `--radv` | – | flag | `false` | não | R, O, L, S | Deixa a máquina se anunciar como roteador IPv6. Só com `--guest`. |
| `--no-radv` | – | flag | `false` | não | R, O, L, S | Desliga `--radv`. Só com `--guest`. |
| `--allow-lockout` | – | flag | `false` | não | R, O, L, S | Segue mesmo quando o SetupVibe e a interface do Proxmox podem ficar inalcançáveis. |
| `--yes` | `-y` | flag | `false` | não | R, O, L, S | Confirma a ação sem perguntar. Obrigatória fora de um terminal interativo. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano sem enviar nada. |

#### Saída

Texto com o que mudou e os avisos. `data` traz `plan`, `changed` e `log`. Com `--dry-run`, traz `dryRun: true`, `plan` (`level`, `changes`, `management`, `needsAllowLockout`, `managementCommand`, `warning`, `method`, `path` e `params`) e `steps`. Com os valores que já valem, `changed` vem `false` e nada é enviado. Quando a mudança toca a porta 8006, `management` diz se ela continua aceita, `needsAllowLockout`, se falta `--allow-lockout`, e `managementCommand`, a regra que resolve.

#### Efeitos persistentes

Muda as opções do firewall no Proxmox. A mudança vale na hora, sem criar tarefa no Proxmox, e o log vai para `~/.setupvibe/logs/`. Com `--dry-run`, nada é enviado nem gravado.

#### Permissões

O token precisa de `Sys.Modify` e `Sys.Audit` em `/`, para o datacenter, dos mesmos em `/nodes/<node>`, para um nó, ou de `VM.Config.Network` e `VM.Audit` em `/vms/<vmid>`, para uma máquina. Na conexão local, o `pvesh` roda como root, direto ou por uma regra de `sudo` sem senha.

#### Recusas e exit codes

Nada para mudar, valor inválido, uma opção junto com a oposta, política com `--node` ou opção de máquina sem `--guest`: `USAGE` (2).

`--node` junto com `--guest`: `USAGE` (2). Nó ou máquina inexistente: `NOT_FOUND` (6).

Uma mudança que pode fechar a porta 8006 para o SetupVibe e para a interface do Proxmox, sem `--allow-lockout`: `USAGE` (2), com o motivo e a regra a criar antes. Na conexão local, a recusa vira aviso.

Sem `--yes` fora de um terminal interativo: `USAGE` (2). Pergunta respondida com não ou Ctrl+C: `INTERRUPTED` (130).

Resposta que passa de 10 segundos: `NETWORK_OR_API` (5). A mudança pode ter sido gravada; confira com `proxmox firewall show` antes de repetir.

Nenhuma conexão cadastrada ou nome inexistente em `--connection`: `NOT_FOUND` (6). Com mais de uma conexão e sem `--connection`: `USAGE` (2), com os nomes disponíveis.

Token recusado, certificado não aceito, servidor inacessível, sem resposta em 10 segundos ou com resposta inesperada: `NETWORK_OR_API` (5). Token ou usuário sem permissão: `PERMISSION` (7). Segredo do token ausente no cofre: `CREDENTIALS` (4). Banco de estado ilegível: `CONFIG` (3).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

No Proxmox, o firewall do datacenter e o de cada máquina nascem desligados, e o do nó, ligado. Sem política gravada, o que entra é descartado (`DROP`) e o que sai é aceito (`ACCEPT`). As regras de uma máquina só alcançam as placas com a opção `firewall`, que muda com `proxmox guest nic set`.

#### Exemplos

```bash
{{bin}} proxmox firewall options set --enable --dry-run   # diz se a gerência está coberta
```

```bash
{{bin}} proxmox firewall options set --enable --yes   # liga o firewall do datacenter
```

```bash
{{bin}} proxmox firewall options set --policy-in DROP --policy-out ACCEPT --yes   # políticas do datacenter
```

```bash
{{bin}} proxmox firewall options set --node pve1 --disable --yes   # desliga o firewall de um nó
```

```bash
{{bin}} proxmox firewall options set --guest 100 --enable --ipfilter --yes --json   # liga numa máquina, em JSON
```

### `{{bin}} proxmox firewall macros`

Lista os serviços que o Proxmox conhece, para usar em `--macro`.

#### Sintaxe

```bash
{{bin}} proxmox firewall macros [--connection <name>]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |

#### Saída

Tabela `MACRO` e `DESCRIPTION`. `data` traz `connection` e `macros`, cada uma com `macro` e `description`.

#### Efeitos persistentes

Nenhum. Só leitura.

#### Permissões

Qualquer token aceito pelo servidor lê as macros. Na conexão local, o `pvesh` roda como root, direto ou por uma regra de `sudo` sem senha.

#### Recusas e exit codes

Nenhuma conexão cadastrada ou nome inexistente em `--connection`: `NOT_FOUND` (6). Com mais de uma conexão e sem `--connection`: `USAGE` (2), com os nomes disponíveis.

Token recusado, certificado não aceito, servidor inacessível, sem resposta em 10 segundos ou com resposta inesperada: `NETWORK_OR_API` (5). Token ou usuário sem permissão: `PERMISSION` (7). Segredo do token ausente no cofre: `CREDENTIALS` (4). Banco de estado ilegível: `CONFIG` (3).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

A lista vem do servidor e muda com a versão do Proxmox. Ela não traz as portas de cada macro.

#### Exemplos

```bash
{{bin}} proxmox firewall macros   # todas as macros
```

```bash
{{bin}} proxmox firewall macros --connection casa   # macros de um servidor
```

```bash
{{bin}} proxmox firewall macros -c casa   # com o alias da option
```

```bash
{{bin}} proxmox firewall macros --json   # envelope JSON
```

```bash
{{bin}} proxmox firewall macros --connection casa --json   # conexão escolhida, em JSON
```

### `{{bin}} proxmox firewall log`

Mostra as últimas linhas do log do firewall de um nó ou de uma máquina.

#### Sintaxe

```bash
{{bin}} proxmox firewall log (--node <node> | --guest <vmid>) [--connection <name>] [--lines <count>]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--node` `<node>` | – | texto | – | não | R, O, L, S | Firewall deste nó, no lugar do firewall do datacenter. |
| `--guest` `<vmid>` | – | texto | – | não | R, O, L, S | Firewall desta VM ou deste contêiner, no lugar do firewall do datacenter. |
| `--lines` `<count>` | – | texto | `50` | não | R, O, L, S | Quantas linhas mostrar, a partir de `1`. |

#### Saída

As linhas do log, da mais antiga para a mais nova, ou `The log is empty.` `data` traz `connection`, `level` e `lines`, cada uma com `n` e `text`.

#### Efeitos persistentes

Nenhum. Só leitura.

#### Permissões

O token precisa de `Sys.Syslog` em `/nodes/<node>`, para um nó, ou de `VM.Console` em `/vms/<vmid>`, para uma máquina. Na conexão local, o `pvesh` roda como root, direto ou por uma regra de `sudo` sem senha.

#### Recusas e exit codes

Sem `--node` nem `--guest`, porque o datacenter não tem log próprio, ou `--lines` inválido: `USAGE` (2).

`--node` junto com `--guest`: `USAGE` (2). Nó ou máquina inexistente: `NOT_FOUND` (6).

Nenhuma conexão cadastrada ou nome inexistente em `--connection`: `NOT_FOUND` (6). Com mais de uma conexão e sem `--connection`: `USAGE` (2), com os nomes disponíveis.

Token recusado, certificado não aceito, servidor inacessível, sem resposta em 10 segundos ou com resposta inesperada: `NETWORK_OR_API` (5). Token ou usuário sem permissão: `PERMISSION` (7). Segredo do token ausente no cofre: `CREDENTIALS` (4). Banco de estado ilegível: `CONFIG` (3).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Só entra no log o que tem um nível de log, na regra (`--log`) ou nas opções do Proxmox. A leitura é única: para acompanhar ao vivo, use a interface do Proxmox.

#### Exemplos

```bash
{{bin}} proxmox firewall log --node pve1   # log de um nó
```

```bash
{{bin}} proxmox firewall log --guest 100   # log de uma máquina
```

```bash
{{bin}} proxmox firewall log --node pve1 --lines 200   # mais linhas
```

```bash
{{bin}} proxmox firewall log --guest 100 --connection casa   # escolhe a conexão
```

```bash
{{bin}} proxmox firewall log --guest 100 --lines 20 --json   # envelope JSON
```

### `{{bin}} proxmox cluster`

Lê o cluster, muda as opções do datacenter, cria um cluster e remove um nó.

#### Sintaxe

```bash
{{bin}} proxmox cluster <subcommand> [options]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

Nenhuma.

#### Saída

Sem subcommand, a ajuda do grupo com a lista de subcommands.

| Subcommand | O que trata |
| --- | --- |
| `status` | nome, quórum, votos e nós |
| `options` | opções do datacenter: `show` e `set` |
| `create` | cria um cluster com o nó da conexão local |
| `join-info` | o que outro nó precisa para entrar |
| `join` | confere a entrada e mostra o `pvecm add` |
| `node` | tira um nó do cluster: `remove` |

#### Efeitos persistentes

Nenhum.

#### Permissões

Nenhuma para ver a ajuda. As permissões do token estão em cada subcommand.

#### Recusas e exit codes

Sem subcommand, imprime a ajuda do grupo e sai com `USAGE` (2).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Criar um cluster e remover um nó só rodam por uma conexão local. A entrada em um cluster é sempre feita com o `pvecm add`, no terminal do nó.

#### Exemplos

```bash
{{bin}} proxmox cluster status   # quórum, votos e nós
```

```bash
{{bin}} proxmox cluster options show   # opções do datacenter
```

```bash
{{bin}} proxmox cluster join-info   # dados para outro nó entrar
```

```bash
{{bin}} proxmox cluster create lab --dry-run   # plano de um cluster novo
```

```bash
{{bin}} proxmox cluster --help   # ajuda do grupo
```

### `{{bin}} proxmox cluster status`

Mostra o nome, o quórum e os votos do cluster, com os nós dele.

#### Sintaxe

```bash
{{bin}} proxmox cluster status [--connection <name>]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |

#### Saída

`Cluster`, `Quorum`, `Votes` com os votos presentes, os esperados e os necessários, e uma tabela com nó, id no corosync, endereço, estado, votos e enlaces. Fora de um cluster, `This server is not in a cluster.` e o próprio nó. `data` traz `connection` e `cluster`, com `clustered`, `name`, `quorate`, `votes` (`expected`, `total` e `needed`), `nodes` (`name`, `id`, `address`, `online`, `votes`, `local` e `links`) e `warning`.

#### Efeitos persistentes

Nenhum. Só leitura.

#### Permissões

O token precisa de `Sys.Audit` em `/`. Na conexão local, o `pvesh` roda como root, direto ou por uma regra de `sudo` sem senha.

#### Recusas e exit codes

Nenhuma conexão cadastrada ou nome inexistente em `--connection`: `NOT_FOUND` (6). Com mais de uma conexão e sem `--connection`: `USAGE` (2), com os nomes disponíveis.

Token recusado, certificado não aceito, servidor inacessível, sem resposta em 10 segundos ou com resposta inesperada: `NETWORK_OR_API` (5). Token ou usuário sem permissão: `PERMISSION` (7). Segredo do token ausente no cofre: `CREDENTIALS` (4). Banco de estado ilegível: `CONFIG` (3).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Um cluster sem quórum responde à leitura e traz um aviso em `warning`: a alta disponibilidade está parada, e o Proxmox recusa mudanças até que nós suficientes voltem.

#### Exemplos

```bash
{{bin}} proxmox cluster status   # com uma só conexão cadastrada
```

```bash
{{bin}} proxmox cluster status --connection casa   # escolhe a conexão
```

```bash
{{bin}} proxmox cluster status -c casa --json   # envelope JSON
```

```bash
{{bin}} proxmox cluster status --json | jq '.data.cluster.quorate'   # só o quórum
```

```bash
{{bin}} proxmox cluster status --json | jq '.data.cluster.nodes[] | select(.online | not) | .name'   # nós fora do ar
```

### `{{bin}} proxmox cluster options`

Reúne a leitura e a mudança das opções do datacenter: `show` e `set`.

#### Sintaxe

```bash
{{bin}} proxmox cluster options <subcommand> [options]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

Nenhuma.

#### Saída

Sem subcommand, a ajuda do grupo com a lista de subcommands.

#### Efeitos persistentes

Nenhum.

#### Permissões

Nenhuma para ver a ajuda. As permissões do token estão em cada subcommand.

#### Recusas e exit codes

Sem subcommand, imprime a ajuda do grupo e sai com `USAGE` (2).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

As opções valem para todos os nós do cluster. Um servidor sozinho também as tem.

#### Exemplos

```bash
{{bin}} proxmox cluster options show   # valores e padrões
```

```bash
{{bin}} proxmox cluster options show --json   # envelope JSON
```

```bash
{{bin}} proxmox cluster options set --max-workers 8 --dry-run   # plano de uma mudança
```

```bash
{{bin}} proxmox cluster options set --email-from= --dry-run   # plano de voltar ao padrão
```

```bash
{{bin}} proxmox cluster options --help   # ajuda do grupo
```

### `{{bin}} proxmox cluster options show`

Mostra as opções do datacenter com o valor atual ou o padrão do Proxmox.

#### Sintaxe

```bash
{{bin}} proxmox cluster options show [--connection <name>]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |

#### Saída

Uma linha por opção, com `(default)` no que está no padrão, e em separado as que o SetupVibe só lê. `data` traz `connection`, `options` (`name`, `value`, `default` e `isDefault`), `other` (`name` e `value`), `complete` e `warning`. Uma credencial guardada no proxy sai mascarada.

#### Efeitos persistentes

Nenhum. Só leitura.

#### Permissões

Qualquer token lê, mas sem `Sys.Audit` em `/` o Proxmox entrega só uma parte das opções, sem acusar erro. Na conexão local, o `pvesh` roda como root, direto ou por uma regra de `sudo` sem senha.

#### Recusas e exit codes

Nenhuma conexão cadastrada ou nome inexistente em `--connection`: `NOT_FOUND` (6). Com mais de uma conexão e sem `--connection`: `USAGE` (2), com os nomes disponíveis.

Token recusado, certificado não aceito, servidor inacessível, sem resposta em 10 segundos ou com resposta inesperada: `NETWORK_OR_API` (5). Token ou usuário sem permissão: `PERMISSION` (7). Segredo do token ausente no cofre: `CREDENTIALS` (4). Banco de estado ilegível: `CONFIG` (3).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Com `complete: false`, uma opção mostrada como padrão pode ter outro valor no servidor. Dê `Sys.Audit` em `/` ao token para ver todas.

#### Exemplos

```bash
{{bin}} proxmox cluster options show   # com uma só conexão cadastrada
```

```bash
{{bin}} proxmox cluster options show --connection casa   # escolhe a conexão
```

```bash
{{bin}} proxmox cluster options show --json   # envelope JSON
```

```bash
{{bin}} proxmox cluster options show --json | jq '.data.complete'   # se a leitura veio inteira
```

```bash
{{bin}} proxmox cluster options show --json | jq '.data.options[] | select(.isDefault | not)'   # só o que foi definido
```

### `{{bin}} proxmox cluster options set`

Muda as opções do datacenter. Um valor vazio volta ao padrão.

#### Sintaxe

```bash
{{bin}} proxmox cluster options set [--connection <name>] [--keyboard <layout>] [--language <language>] [--console <viewer>] [--migration-type <type>] [--migration-network <cidr>] [--bwlimit <limits>] [--mac-prefix <prefix>] [--email-from <address>] [--http-proxy <url>] [--ha-shutdown-policy <policy>] [--description <text>] [--max-workers <count>] [--yes] [--dry-run]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--keyboard` `<layout>` | – | texto | – | não | R, O, L, S | Teclado do console das VMs, como `pt-br` ou `en-us`. |
| `--language` `<language>` | – | texto | – | não | R, O, L, S | Idioma da interface web do Proxmox, como `pt_BR` ou `en`. |
| `--console` `<viewer>` | – | `html5`, `vv`, `xtermjs` | – | não | R, O, L, S | Console que a interface web do Proxmox abre: noVNC, SPICE ou xterm.js. |
| `--migration-type` `<type>` | – | `secure`, `insecure` | – | não | R, O, L, S | Como a memória da máquina passa de um nó ao outro. `insecure` vai sem criptografia. |
| `--migration-network` `<cidr>` | – | texto | – | não | R, O, L, S | Rede usada nas migrações, como `10.10.0.0/24`. |
| `--bwlimit` `<limits>` | – | texto | – | não | R, O, L, S | Limites em KiB/s para `default`, `restore`, `migration`, `clone` e `move`, separados por vírgula. |
| `--mac-prefix` `<prefix>` | – | texto | – | não | R, O, L, S | Começo do endereço MAC das placas de rede novas. O padrão do Proxmox é `BC:24:11`. |
| `--email-from` `<address>` | – | texto | – | não | R, O, L, S | Endereço de origem dos avisos. O padrão do Proxmox é `root` com o nome do nó. |
| `--http-proxy` `<url>` | – | texto | – | não | R, O, L, S | Proxy dos downloads, no formato `http://host:porta`, sem usuário nem senha. |
| `--ha-shutdown-policy` `<policy>` | – | `conditional`, `failover`, `freeze`, `migrate` | – | não | R, O, L, S | O que a alta disponibilidade faz com as máquinas de um nó que é desligado. O padrão do Proxmox é `conditional`. |
| `--description` `<text>` | – | texto | – | não | R, O, L, S | Notas do datacenter, com até 65536 caracteres. |
| `--max-workers` `<count>` | – | inteiro de 1 a 9999 | – | não | R, O, L, S | Quantas máquinas um nó liga, desliga ou move ao mesmo tempo. O padrão do Proxmox é `4`. |
| `--yes` | `-y` | flag | `false` | não | R, O, L, S | Confirma a ação sem perguntar. Obrigatória fora de um terminal interativo. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano sem enviar nada. |

#### Saída

Texto com o que mudou e os avisos. `data` traz `plan`, `changed` e `log`. Com `--dry-run`, traz `dryRun: true`, `plan` e `steps`. O plano traz `connection`, `changes` (`field`, `current` e `next`), `warning`, `method`, `path` e `params`.

#### Efeitos persistentes

Grava as opções no datacenter. A mudança vale na hora, sem criar tarefa no Proxmox, e o log vai para `~/.setupvibe/logs/`. Com `--dry-run`, nada é enviado nem gravado.

#### Permissões

O token precisa de `Sys.Modify` e `Sys.Audit` em `/`. Na conexão local, o `pvesh` roda como root, direto ou por uma regra de `sudo` sem senha.

#### Recusas e exit codes

Nenhuma opção informada, valor fora do formato ou `--http-proxy` com usuário e senha: `USAGE` (2). Token sem `Sys.Audit`, que não vê as opções atuais: `PERMISSION` (7), antes de gravar.

Sem `--yes` fora de um terminal interativo: `USAGE` (2). Pergunta respondida com não ou Ctrl+C: `INTERRUPTED` (130).

Resposta que passa de 10 segundos: `NETWORK_OR_API` (5). A mudança pode ter sido gravada; confira com `proxmox cluster options show` antes de repetir.

Nenhuma conexão cadastrada ou nome inexistente em `--connection`: `NOT_FOUND` (6). Com mais de uma conexão e sem `--connection`: `USAGE` (2), com os nomes disponíveis.

Token recusado, certificado não aceito, servidor inacessível, sem resposta em 10 segundos ou com resposta inesperada: `NETWORK_OR_API` (5). Token ou usuário sem permissão: `PERMISSION` (7). Segredo do token ausente no cofre: `CREDENTIALS` (4). Banco de estado ilegível: `CONFIG` (3).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Só entra no pedido o que mudou. Se tudo já estiver assim, a resposta traz `changed: false`. Para voltar uma opção ao padrão, passe o valor vazio, como `--email-from=`. Com `--migration-type insecure`, a memória das máquinas passa pela rede sem criptografia.

#### Exemplos

```bash
{{bin}} proxmox cluster options set --migration-network 10.10.0.0/24 --migration-type secure --dry-run   # plano da rede de migração
```

```bash
{{bin}} proxmox cluster options set --ha-shutdown-policy migrate   # pergunta antes de mudar
```

```bash
{{bin}} proxmox cluster options set --bwlimit migration=102400,restore=51200 --yes   # limites em KiB/s
```

```bash
{{bin}} proxmox cluster options set --email-from= --yes   # volta ao padrão
```

```bash
{{bin}} proxmox cluster options set --max-workers 8 --yes --json   # envelope JSON
```

### `{{bin}} proxmox cluster create`

Cria um cluster com o nó de uma conexão local como o primeiro.

#### Sintaxe

```bash
{{bin}} proxmox cluster create <name> [--connection <name>] [--link0 <address>] [--link1 <address>] [--confirm-name <name>] [--timeout <seconds>] [--yes] [--dry-run]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | texto | – | sim | R, O, L, S | Nome do cluster: letras, dígitos e hífens, até 15, sem hífen no começo nem no fim. Não muda depois. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--link0` `<address>` | – | texto | – | não | R, O, L, S | Endereço IP deste nó para o tráfego do cluster. Sem a opção, o Proxmox usa o endereço principal do nó. |
| `--link1` `<address>` | – | texto | – | não | R, O, L, S | Endereço IP deste nó numa segunda rede, usada quando a primeira falha. Exige `--link0`. |
| `--confirm-name` `<name>` | – | texto | – | não | R, O, L, S | O nome do cluster de novo, para confirmar. O `--yes` não substitui esta opção. |
| `--timeout` `<seconds>` | – | inteiro de 1 a 99999 | `120` | não | R, O, L, S | Segundos de espera pela tarefa do Proxmox. |
| `--yes` | `-y` | flag | `false` | não | R, O, L, S | Confirma a ação sem perguntar. Obrigatória fora de um terminal interativo. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano sem enviar nada. |

#### Saída

Texto com o cluster criado e o fim da tarefa. `data` traz `plan`, `changed`, `upid`, `exitStatus` e `log`. Com `--dry-run`, traz `dryRun: true`, `plan` (`connection`, `node`, `name`, `links`, `refusal`, `command`, `warning`, `method`, `path` e `params`) e `steps`. Por um token, `refusal` diz o motivo da recusa e `command` traz o `pvecm create` para rodar no nó.

#### Efeitos persistentes

Cria a configuração do corosync e inicia os serviços do cluster neste nó, que mantém as máquinas e a configuração dele. O log vai para `~/.setupvibe/logs/`. Com `--dry-run`, nada é enviado nem gravado.

#### Permissões

O Proxmox só aceita esta operação do usuário `root@pam` em pessoa, e um token nunca conta como ele, nem o `root@pam!setupvibe`. Por isso ela só roda por uma conexão local. Na conexão local, o `pvesh` roda como root, direto ou por uma regra de `sudo` sem senha.

#### Recusas e exit codes

Conexão por token, nó que já está num cluster, nome fora do formato, `--link1` sem `--link0` ou `--confirm-name` diferente do nome: `USAGE` (2). Por um token, a mensagem traz o `pvecm create`.

Tarefa que falha no Proxmox ou passa do `--timeout`: `NETWORK_OR_API` (5). A tarefa segue no servidor depois do tempo; confira com `proxmox cluster status`.

Sem `--yes` fora de um terminal interativo: `USAGE` (2). Pergunta respondida com não ou Ctrl+C: `INTERRUPTED` (130).

Nenhuma conexão cadastrada ou nome inexistente em `--connection`: `NOT_FOUND` (6). Com mais de uma conexão e sem `--connection`: `USAGE` (2), com os nomes disponíveis.

Token recusado, certificado não aceito, servidor inacessível, sem resposta em 10 segundos ou com resposta inesperada: `NETWORK_OR_API` (5). Token ou usuário sem permissão: `PERMISSION` (7). Segredo do token ausente no cofre: `CREDENTIALS` (4). Banco de estado ilegível: `CONFIG` (3).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Num terminal interativo, o command pede para digitar o nome. Fora dele, exige `--yes` e `--confirm-name`. O Proxmox não troca o nome de um cluster criado.

#### Exemplos

```bash
{{bin}} proxmox cluster create lab --dry-run   # plano, avisos e o pvecm
```

```bash
{{bin}} proxmox cluster create lab   # pede o nome antes de criar
```

```bash
{{bin}} proxmox cluster create lab --link0 10.10.0.11 --yes --confirm-name lab   # rede do cluster
```

```bash
{{bin}} proxmox cluster create lab --link0 10.10.0.11 --link1 10.20.0.11 --dry-run   # plano com dois enlaces
```

```bash
{{bin}} proxmox cluster create lab --yes --confirm-name lab --json   # envelope JSON
```

### `{{bin}} proxmox cluster join-info`

Mostra o que outro nó precisa para entrar neste cluster.

#### Sintaxe

```bash
{{bin}} proxmox cluster join-info [--connection <name>]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |

#### Saída

O nome do cluster, o endereço e a impressão digital do nó por onde entrar, os nós do cluster e o `pvecm add` pronto. `data` traz `connection` e `join`, com `cluster`, `node`, `address`, `fingerprint` e `nodes` (`name`, `id`, `address`, `fingerprint` e `votes`).

#### Efeitos persistentes

Nenhum. Só leitura.

#### Permissões

O token precisa de `Sys.Audit` em `/`. Na conexão local, o `pvesh` roda como root, direto ou por uma regra de `sudo` sem senha.

#### Recusas e exit codes

Servidor que não está num cluster: `NOT_FOUND` (6).

Nenhuma conexão cadastrada ou nome inexistente em `--connection`: `NOT_FOUND` (6). Com mais de uma conexão e sem `--connection`: `USAGE` (2), com os nomes disponíveis.

Token recusado, certificado não aceito, servidor inacessível, sem resposta em 10 segundos ou com resposta inesperada: `NETWORK_OR_API` (5). Token ou usuário sem permissão: `PERMISSION` (7). Segredo do token ausente no cofre: `CREDENTIALS` (4). Banco de estado ilegível: `CONFIG` (3).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Nada do que sai aqui é credencial: a impressão digital identifica o certificado do nó. A senha de `root` do outro nó é pedida pelo `pvecm add`, no terminal.

#### Exemplos

```bash
{{bin}} proxmox cluster join-info   # endereço, impressão digital e pvecm add
```

```bash
{{bin}} proxmox cluster join-info --connection casa   # escolhe a conexão
```

```bash
{{bin}} proxmox cluster join-info --json   # envelope JSON
```

```bash
{{bin}} proxmox cluster join-info --json | jq -r '.data.join.fingerprint'   # só a impressão digital
```

```bash
{{bin}} proxmox cluster join-info --json | jq '.data.join.nodes[] | {name, address}'   # nós por onde entrar
```

### `{{bin}} proxmox cluster join`

Confere a entrada do nó da conexão em um cluster e mostra o `pvecm add` que a faz.

#### Sintaxe

```bash
{{bin}} proxmox cluster join --hostname <address> --fingerprint <fingerprint> [--connection <name>] [--link0 <address>] [--link1 <address>] [--dry-run]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--hostname` `<address>` | – | texto | – | sim | R, O, L, S | Endereço ou nome de um nó que já está no cluster. |
| `--fingerprint` `<fingerprint>` | – | texto | – | sim | R, O, L, S | Impressão digital SHA-256 do certificado daquele nó, com 32 pares, como em `proxmox cluster join-info`. |
| `--link0` `<address>` | – | texto | – | não | R, O, L, S | Endereço IP deste nó para o tráfego do cluster. Sem a opção, o Proxmox usa o endereço principal do nó. |
| `--link1` `<address>` | – | texto | – | não | R, O, L, S | Endereço IP deste nó numa segunda rede, usada quando a primeira falha. Exige `--link0`. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano sem enviar nada. |

#### Saída

Com `--dry-run`, o plano com os avisos e o `pvecm add` para rodar no nó. `data` traz `dryRun: true`, `plan` (`connection`, `node`, `hostname`, `fingerprint`, `links`, `guests`, `refusal`, `command`, `warning`, `method`, `path` e `params`) e `steps`. Sem `--dry-run`, a recusa com o mesmo `pvecm add`.

#### Efeitos persistentes

Nenhum. O command nunca envia a entrada.

#### Permissões

Para o plano, o token precisa de `Sys.Audit` em `/` e de `VM.Audit` em `/vms`. O `pvecm add` roda como root no nó que entra e pede a senha de `root` do outro nó. Na conexão local, o `pvesh` roda como root, direto ou por uma regra de `sudo` sem senha.

#### Recusas e exit codes

Sem `--dry-run`: sempre `USAGE` (2), com o motivo e o `pvecm add`. Falta de `--hostname` ou `--fingerprint`, valor fora do formato ou nó que já está num cluster: `USAGE` (2).

Ctrl+C durante a leitura do servidor: `INTERRUPTED` (130).

Nenhuma conexão cadastrada ou nome inexistente em `--connection`: `NOT_FOUND` (6). Com mais de uma conexão e sem `--connection`: `USAGE` (2), com os nomes disponíveis.

Token recusado, certificado não aceito, servidor inacessível, sem resposta em 10 segundos ou com resposta inesperada: `NETWORK_OR_API` (5). Token ou usuário sem permissão: `PERMISSION` (7). Segredo do token ausente no cofre: `CREDENTIALS` (4). Banco de estado ilegível: `CONFIG` (3).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

A senha do outro nó só poderia ir ao `pvesh` como argumento, que qualquer usuário da máquina lê. Por isso o SetupVibe não a recebe em nenhuma tela. O nó que entra não pode ter máquinas, e a configuração dele, com armazenamentos, usuários e tokens, é trocada pela do cluster. A conexão cai durante a entrada, e o token dela pode deixar de valer.

#### Exemplos

```bash
{{bin}} proxmox cluster join --hostname 10.10.0.11 --fingerprint AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB --dry-run   # plano e pvecm add
```

```bash
{{bin}} proxmox cluster join --hostname 10.10.0.11 --fingerprint AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB --link0 10.10.0.12 --dry-run   # rede do cluster
```

```bash
{{bin}} proxmox cluster join --hostname 10.10.0.11 --fingerprint AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB --connection casa --dry-run   # escolhe o nó que entra
```

```bash
{{bin}} proxmox cluster join --hostname 10.10.0.11 --fingerprint AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB --dry-run --json   # envelope JSON
```

```bash
{{bin}} proxmox cluster join --help   # ajuda e opções
```

### `{{bin}} proxmox cluster node`

Reúne a remoção de um nó do cluster: `remove`.

#### Sintaxe

```bash
{{bin}} proxmox cluster node <subcommand> [options]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

Nenhuma.

#### Saída

Sem subcommand, a ajuda do grupo com a lista de subcommands.

#### Efeitos persistentes

Nenhum.

#### Permissões

Nenhuma para ver a ajuda. As permissões do token estão em cada subcommand.

#### Recusas e exit codes

Sem subcommand, imprime a ajuda do grupo e sai com `USAGE` (2).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Os nós aparecem em `proxmox cluster status`, com o estado e os votos. A entrada de um nó é feita com o `pvecm add`, que `proxmox cluster join` mostra.

#### Exemplos

```bash
{{bin}} proxmox cluster node remove pve2 --dry-run   # plano da remoção
```

```bash
{{bin}} proxmox cluster node remove pve2   # pede o nome antes de remover
```

```bash
{{bin}} proxmox cluster node remove pve2 --dry-run --json   # envelope JSON
```

```bash
{{bin}} proxmox cluster node remove --help   # ajuda da remoção
```

```bash
{{bin}} proxmox cluster node --help   # ajuda do grupo
```

### `{{bin}} proxmox cluster node remove`

Tira do cluster um nó desligado, por uma conexão local num nó que fica.

#### Sintaxe

```bash
{{bin}} proxmox cluster node remove <node> [--connection <name>] [--confirm-node <node>] [--yes] [--dry-run]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `node` | – | texto | – | sim | R, O, L, S | Nome do nó, como em `proxmox cluster status`. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--confirm-node` `<node>` | – | texto | – | não | R, O, L, S | O nome do nó de novo, para confirmar. O `--yes` não substitui esta opção. |
| `--yes` | `-y` | flag | `false` | não | R, O, L, S | Confirma a ação sem perguntar. Obrigatória fora de um terminal interativo. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano sem enviar nada. |

#### Saída

Texto com o que mudou e os avisos. `data` traz `plan`, `changed` e `log`. Com `--dry-run`, traz `dryRun: true`, `plan` e `steps`. O plano traz `connection`, `node`, `removed`, `guests`, `votes`, `refusal`, `command`, `warning`, `method`, `path` e `params`.

#### Efeitos persistentes

Tira o nó da configuração do cluster. A mudança vale na hora, sem criar tarefa no Proxmox, e o log vai para `~/.setupvibe/logs/`. Com `--dry-run`, nada é enviado nem gravado.

#### Permissões

O Proxmox só aceita esta operação do usuário `root@pam` em pessoa, e um token nunca conta como ele, nem o `root@pam!setupvibe`. Por isso ela só roda por uma conexão local. Na conexão local, o `pvesh` roda como root, direto ou por uma regra de `sudo` sem senha.

#### Recusas e exit codes

Conexão por token, servidor fora de um cluster, nó da própria conexão, nó online, cluster sem quórum, remoção que deixaria o cluster sem quórum ou `--confirm-node` diferente do nome: `USAGE` (2). Por um token, a mensagem traz o `pvecm delnode`. Nó inexistente: `NOT_FOUND` (6).

Sem `--yes` fora de um terminal interativo: `USAGE` (2). Pergunta respondida com não ou Ctrl+C: `INTERRUPTED` (130).

Resposta que passa de 10 segundos: `NETWORK_OR_API` (5). A mudança pode ter sido gravada; confira com `proxmox cluster status` antes de repetir.

Nenhuma conexão cadastrada ou nome inexistente em `--connection`: `NOT_FOUND` (6). Com mais de uma conexão e sem `--connection`: `USAGE` (2), com os nomes disponíveis.

Token recusado, certificado não aceito, servidor inacessível, sem resposta em 10 segundos ou com resposta inesperada: `NETWORK_OR_API` (5). Token ou usuário sem permissão: `PERMISSION` (7). Segredo do token ausente no cofre: `CREDENTIALS` (4). Banco de estado ilegível: `CONFIG` (3).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Desligue o nó antes e nunca mais o ligue na mesma rede com a instalação atual: ele ainda agiria como parte do cluster. A configuração das máquinas que estavam nele se perde, então faça o backup delas antes. Num terminal interativo, o command pede para digitar o nome; fora dele, exige `--yes` e `--confirm-node`.

#### Exemplos

```bash
{{bin}} proxmox cluster node remove pve2 --dry-run   # votos, máquinas e avisos
```

```bash
{{bin}} proxmox cluster node remove pve2   # pede o nome antes de remover
```

```bash
{{bin}} proxmox cluster node remove pve2 --yes --confirm-node pve2   # sem perguntas
```

```bash
{{bin}} proxmox cluster node remove pve2 --connection casa --dry-run   # escolhe a conexão
```

```bash
{{bin}} proxmox cluster node remove pve2 --yes --confirm-node pve2 --json   # envelope JSON
```

### `{{bin}} proxmox ha`

Trata da alta disponibilidade: o estado dela, as máquinas vigiadas e os grupos de nós.

#### Sintaxe

```bash
{{bin}} proxmox ha <subcommand> [options]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

Nenhuma.

#### Saída

Sem subcommand, a ajuda do grupo com a lista de subcommands.

| Subcommand | O que trata |
| --- | --- |
| `status` | nó mestre, gerente de cada nó e quórum |
| `resource` | máquinas vigiadas: `list`, `show`, `add`, `set`, `remove`, `migrate` e `relocate` |
| `group` | grupos de nós: `list`, `show`, `create`, `set` e `remove` |

#### Efeitos persistentes

Nenhum.

#### Permissões

Nenhuma para ver a ajuda. As permissões do token estão em cada subcommand.

#### Recusas e exit codes

Sem subcommand, imprime a ajuda do grupo e sai com `USAGE` (2).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

A alta disponibilidade depende do quórum. O Proxmox recomenda ao menos três nós e discos em armazenamento compartilhado, para outro nó conseguir ligar a máquina.

#### Exemplos

```bash
{{bin}} proxmox ha status   # nó mestre e gerentes
```

```bash
{{bin}} proxmox ha resource list   # máquinas vigiadas
```

```bash
{{bin}} proxmox ha group list   # grupos de nós
```

```bash
{{bin}} proxmox ha resource add 100 --dry-run   # plano de vigiar a VM 100
```

```bash
{{bin}} proxmox ha --help   # ajuda do grupo
```

### `{{bin}} proxmox ha status`

Mostra o quórum, o nó mestre e o gerente de cada nó da alta disponibilidade.

#### Sintaxe

```bash
{{bin}} proxmox ha status [--connection <name>]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |

#### Saída

`Quorum`, `Master` com o nó e o estado, ou `none yet`, e uma tabela com o gerente de cada nó. `data` traz `connection` e `ha`, com `quorate`, `master`, `masterState`, `nodes` (`node` e `state`) e `warning`.

#### Efeitos persistentes

Nenhum. Só leitura.

#### Permissões

O token precisa de `Sys.Audit` em `/`. Na conexão local, o `pvesh` roda como root, direto ou por uma regra de `sudo` sem senha.

#### Recusas e exit codes

Nenhuma conexão cadastrada ou nome inexistente em `--connection`: `NOT_FOUND` (6). Com mais de uma conexão e sem `--connection`: `USAGE` (2), com os nomes disponíveis.

Token recusado, certificado não aceito, servidor inacessível, sem resposta em 10 segundos ou com resposta inesperada: `NETWORK_OR_API` (5). Token ou usuário sem permissão: `PERMISSION` (7). Segredo do token ausente no cofre: `CREDENTIALS` (4). Banco de estado ilegível: `CONFIG` (3).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Sem nenhuma máquina na alta disponibilidade, é normal não haver nó mestre e os gerentes estarem em `idle`.

#### Exemplos

```bash
{{bin}} proxmox ha status   # com uma só conexão cadastrada
```

```bash
{{bin}} proxmox ha status --connection casa   # escolhe a conexão
```

```bash
{{bin}} proxmox ha status --json   # envelope JSON
```

```bash
{{bin}} proxmox ha status --json | jq -r '.data.ha.master'   # só o nó mestre
```

```bash
{{bin}} proxmox ha status --json | jq '.data.ha.nodes'   # gerente de cada nó
```

### `{{bin}} proxmox ha resource`

Reúne as máquinas que a alta disponibilidade vigia: `list`, `show`, `add`, `set`, `remove`, `migrate` e `relocate`.

#### Sintaxe

```bash
{{bin}} proxmox ha resource <subcommand> [options]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

Nenhuma.

#### Saída

Sem subcommand, a ajuda do grupo com a lista de subcommands.

#### Efeitos persistentes

Nenhum.

#### Permissões

Nenhuma para ver a ajuda. As permissões do token estão em cada subcommand.

#### Recusas e exit codes

Sem subcommand, imprime a ajuda do grupo e sai com `USAGE` (2).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

O Proxmox chama de recurso cada máquina vigiada. Todos os subcommands usam o número dela, sem o prefixo `vm:` ou `ct:`.

#### Exemplos

```bash
{{bin}} proxmox ha resource list   # máquinas vigiadas
```

```bash
{{bin}} proxmox ha resource show 100   # uma máquina
```

```bash
{{bin}} proxmox ha resource add 100 --dry-run   # plano de vigiar
```

```bash
{{bin}} proxmox ha resource migrate 100 --target pve2 --dry-run   # plano de mover
```

```bash
{{bin}} proxmox ha resource --help   # ajuda do grupo
```

### `{{bin}} proxmox ha resource list`

Lista as máquinas da alta disponibilidade, com o estado pedido e o atual.

#### Sintaxe

```bash
{{bin}} proxmox ha resource list [--connection <name>]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |

#### Saída

Uma tabela com id, nome, estado pedido, estado atual, nó, grupo, limites e comentário, ou `No machine in the high availability.` `data` traz `connection`, `resources` (`sid`, `vmid`, `type`, `name`, `state`, `status`, `node`, `group`, `maxRestart`, `maxRelocate` e `comment`) e `warning`.

#### Efeitos persistentes

Nenhum. Só leitura.

#### Permissões

O token precisa de `Sys.Audit` em `/`, e de `VM.Audit` em `/vms` para ver o nome das máquinas. Na conexão local, o `pvesh` roda como root, direto ou por uma regra de `sudo` sem senha.

#### Recusas e exit codes

Nenhuma conexão cadastrada ou nome inexistente em `--connection`: `NOT_FOUND` (6). Com mais de uma conexão e sem `--connection`: `USAGE` (2), com os nomes disponíveis.

Token recusado, certificado não aceito, servidor inacessível, sem resposta em 10 segundos ou com resposta inesperada: `NETWORK_OR_API` (5). Token ou usuário sem permissão: `PERMISSION` (7). Segredo do token ausente no cofre: `CREDENTIALS` (4). Banco de estado ilegível: `CONFIG` (3).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

`state` é o que foi pedido, e `status` é o que o gerente informa agora. Eles diferem enquanto a máquina liga, desliga ou muda de nó, e quando ela está em erro.

#### Exemplos

```bash
{{bin}} proxmox ha resource list   # com uma só conexão cadastrada
```

```bash
{{bin}} proxmox ha resource list --connection casa   # escolhe a conexão
```

```bash
{{bin}} proxmox ha resource list --json   # envelope JSON
```

```bash
{{bin}} proxmox ha resource list --json | jq '.data.resources[] | select(.status == "error")'   # só as que estão em erro
```

```bash
{{bin}} proxmox ha resource list --json | jq '.data.resources[] | {vmid, node}'   # em que nó cada uma está
```

### `{{bin}} proxmox ha resource show`

Mostra uma máquina da alta disponibilidade.

#### Sintaxe

```bash
{{bin}} proxmox ha resource show <vmid> [--connection <name>]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `vmid` | – | inteiro | – | sim | R, O, L, S | Número da VM ou do contêiner, de 100 para cima. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |

#### Saída

O estado atual e o pedido, o nó, o grupo, os limites e o comentário. `data` traz `connection`, `resource`, com os mesmos campos de `proxmox ha resource list`, e `warning`.

#### Efeitos persistentes

Nenhum. Só leitura.

#### Permissões

O token precisa de `Sys.Audit` em `/`, e de `VM.Audit` em `/vms` para ver o nome das máquinas. Na conexão local, o `pvesh` roda como root, direto ou por uma regra de `sudo` sem senha.

#### Recusas e exit codes

Número inválido: `USAGE` (2). Máquina que não está na alta disponibilidade: `NOT_FOUND` (6), com as que estão.

Nenhuma conexão cadastrada ou nome inexistente em `--connection`: `NOT_FOUND` (6). Com mais de uma conexão e sem `--connection`: `USAGE` (2), com os nomes disponíveis.

Token recusado, certificado não aceito, servidor inacessível, sem resposta em 10 segundos ou com resposta inesperada: `NETWORK_OR_API` (5). Token ou usuário sem permissão: `PERMISSION` (7). Segredo do token ausente no cofre: `CREDENTIALS` (4). Banco de estado ilegível: `CONFIG` (3).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Use este command para acompanhar `migrate`, `relocate` e `set`, que só põem o pedido na fila.

#### Exemplos

```bash
{{bin}} proxmox ha resource show 100   # estado, nó e limites
```

```bash
{{bin}} proxmox ha resource show 200 --connection casa   # escolhe a conexão
```

```bash
{{bin}} proxmox ha resource show 100 --json   # envelope JSON
```

```bash
{{bin}} proxmox ha resource show 100 --json | jq -r '.data.resource.status'   # só o estado atual
```

```bash
{{bin}} proxmox ha resource show 100 --json | jq -r '.data.resource.node'   # só o nó
```

### `{{bin}} proxmox ha resource add`

Põe uma VM ou um contêiner na alta disponibilidade, que a liga em outro nó quando o dela falha.

#### Sintaxe

```bash
{{bin}} proxmox ha resource add <vmid> [--connection <name>] [--state <state>] [--group <group>] [--max-restart <count>] [--max-relocate <count>] [--comment <text>] [--yes] [--dry-run]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `vmid` | – | inteiro | – | sim | R, O, L, S | Número da VM ou do contêiner, de 100 para cima. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--state` `<state>` | – | `started`, `stopped`, `disabled`, `ignored` | `started` | não | R, O, L, S | Estado pedido. `stopped` e `disabled` desligam a máquina, e `ignored` deixa de vigiá-la. |
| `--group` `<group>` | – | texto | – | não | R, O, L, S | Grupo de nós em que a máquina roda. Não existe no Proxmox VE 9. |
| `--max-restart` `<count>` | – | inteiro a partir de 0 | `1` | não | R, O, L, S | Tentativas de ligar no mesmo nó. |
| `--max-relocate` `<count>` | – | inteiro a partir de 0 | `1` | não | R, O, L, S | Tentativas em outros nós, quando a máquina não liga no dela. |
| `--comment` `<text>` | – | texto | – | não | R, O, L, S | Comentário, que aparece também no Proxmox. |
| `--yes` | `-y` | flag | `false` | não | R, O, L, S | Confirma a ação sem perguntar. Obrigatória fora de um terminal interativo. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano sem enviar nada. |

#### Saída

Texto com o que mudou e os avisos. `data` traz `plan`, `changed` e `log`. Com `--dry-run`, traz `dryRun: true`, `plan` e `steps`. O plano traz `connection`, `sid`, `vmid`, `name`, `state`, `group`, `maxRestart`, `maxRelocate`, `comment`, `warning`, `method`, `path` e `params`.

#### Efeitos persistentes

O Proxmox passa a vigiar a máquina. A mudança vale na hora, sem criar tarefa no Proxmox, e o log vai para `~/.setupvibe/logs/`. Com `--dry-run`, nada é enviado nem gravado.

#### Permissões

O token precisa de `Sys.Console` e `Sys.Audit` em `/`, e de `VM.Audit` em `/vms` para ver as máquinas. Na conexão local, o `pvesh` roda como root, direto ou por uma regra de `sudo` sem senha.

#### Recusas e exit codes

Modelo, máquina que já está na alta disponibilidade, estado ou limite inválido, ou `--group` num servidor sem grupos: `USAGE` (2). Máquina ou grupo inexistente: `NOT_FOUND` (6).

Sem `--yes` fora de um terminal interativo: `USAGE` (2). Pergunta respondida com não ou Ctrl+C: `INTERRUPTED` (130).

Resposta que passa de 10 segundos: `NETWORK_OR_API` (5). A mudança pode ter sido gravada; confira com `proxmox ha resource list` antes de repetir.

Nenhuma conexão cadastrada ou nome inexistente em `--connection`: `NOT_FOUND` (6). Com mais de uma conexão e sem `--connection`: `USAGE` (2), com os nomes disponíveis.

Token recusado, certificado não aceito, servidor inacessível, sem resposta em 10 segundos ou com resposta inesperada: `NETWORK_OR_API` (5). Token ou usuário sem permissão: `PERMISSION` (7). Segredo do token ausente no cofre: `CREDENTIALS` (4). Banco de estado ilegível: `CONFIG` (3).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

O pedido padrão é `started`, que liga uma máquina desligada. `stopped` e `disabled` desligam uma que está ligada. Se o grupo não tem o nó atual, a máquina muda de nó. O plano avisa de cada caso.

#### Exemplos

```bash
{{bin}} proxmox ha resource add 100 --dry-run   # plano e avisos
```

```bash
{{bin}} proxmox ha resource add 100   # pergunta antes de pôr
```

```bash
{{bin}} proxmox ha resource add 100 --group principal --max-restart 2 --yes   # com grupo e limite
```

```bash
{{bin}} proxmox ha resource add 200 --state ignored --comment "banco de testes" --yes   # na lista, sem vigiar
```

```bash
{{bin}} proxmox ha resource add 100 --yes --json   # envelope JSON
```

### `{{bin}} proxmox ha resource set`

Muda o estado pedido, o grupo, os limites ou o comentário de uma máquina da alta disponibilidade.

#### Sintaxe

```bash
{{bin}} proxmox ha resource set <vmid> [--connection <name>] [--state <state>] [--group <group>] [--max-restart <count>] [--max-relocate <count>] [--comment <text>] [--yes] [--dry-run]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `vmid` | – | inteiro | – | sim | R, O, L, S | Número da VM ou do contêiner, de 100 para cima. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--state` `<state>` | – | `started`, `stopped`, `disabled`, `ignored` | – | não | R, O, L, S | Estado pedido. `stopped` e `disabled` desligam a máquina, e `ignored` deixa de vigiá-la. |
| `--group` `<group>` | – | texto | – | não | R, O, L, S | Grupo de nós em que a máquina roda. Um valor vazio tira a máquina do grupo. Não existe no Proxmox VE 9. |
| `--max-restart` `<count>` | – | inteiro a partir de 0 | – | não | R, O, L, S | Tentativas de ligar no mesmo nó. |
| `--max-relocate` `<count>` | – | inteiro a partir de 0 | – | não | R, O, L, S | Tentativas em outros nós, quando a máquina não liga no dela. |
| `--comment` `<text>` | – | texto | – | não | R, O, L, S | Comentário, que aparece também no Proxmox. Um valor vazio tira. |
| `--yes` | `-y` | flag | `false` | não | R, O, L, S | Confirma a ação sem perguntar. Obrigatória fora de um terminal interativo. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano sem enviar nada. |

#### Saída

Texto com o que mudou e os avisos. `data` traz `plan`, `changed` e `log`. Com `--dry-run`, traz `dryRun: true`, `plan` e `steps`. O plano traz `changes`, com o valor atual e o novo de cada campo.

#### Efeitos persistentes

Grava a mudança na configuração da alta disponibilidade. A mudança vale na hora, sem criar tarefa no Proxmox, e o log vai para `~/.setupvibe/logs/`. Com `--dry-run`, nada é enviado nem gravado.

#### Permissões

O token precisa de `Sys.Console` e `Sys.Audit` em `/`, e de `VM.Audit` em `/vms` para ver as máquinas. Na conexão local, o `pvesh` roda como root, direto ou por uma regra de `sudo` sem senha.

#### Recusas e exit codes

Nenhuma opção informada, estado ou limite inválido, ou `--group` num servidor sem grupos: `USAGE` (2). Máquina fora da alta disponibilidade ou grupo inexistente: `NOT_FOUND` (6). Configuração alterada depois da leitura: `NETWORK_OR_API` (5), e basta repetir.

Sem `--yes` fora de um terminal interativo: `USAGE` (2). Pergunta respondida com não ou Ctrl+C: `INTERRUPTED` (130).

Resposta que passa de 10 segundos: `NETWORK_OR_API` (5). A mudança pode ter sido gravada; confira com `proxmox ha resource show <vmid>` antes de repetir.

Nenhuma conexão cadastrada ou nome inexistente em `--connection`: `NOT_FOUND` (6). Com mais de uma conexão e sem `--connection`: `USAGE` (2), com os nomes disponíveis.

Token recusado, certificado não aceito, servidor inacessível, sem resposta em 10 segundos ou com resposta inesperada: `NETWORK_OR_API` (5). Token ou usuário sem permissão: `PERMISSION` (7). Segredo do token ausente no cofre: `CREDENTIALS` (4). Banco de estado ilegível: `CONFIG` (3).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

`--state stopped` e `--state disabled` desligam a máquina. A diferença é que `stopped` ainda a leva para outro nó quando o dela falha. Uma máquina em erro só sai desse estado por `disabled`. Se nada mudar, a resposta traz `changed: false`.

#### Exemplos

```bash
{{bin}} proxmox ha resource set 100 --state stopped --dry-run   # aviso de que ela desliga
```

```bash
{{bin}} proxmox ha resource set 100 --max-restart 3 --max-relocate 2 --yes   # limites
```

```bash
{{bin}} proxmox ha resource set 100 --group= --yes   # tira do grupo
```

```bash
{{bin}} proxmox ha resource set 100 --state disabled --yes   # primeiro passo para sair do erro
```

```bash
{{bin}} proxmox ha resource set 100 --state started --yes --json   # envelope JSON
```

### `{{bin}} proxmox ha resource remove`

Tira uma máquina da alta disponibilidade. A máquina fica como está.

#### Sintaxe

```bash
{{bin}} proxmox ha resource remove <vmid> [--connection <name>] [--yes] [--dry-run]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `vmid` | – | inteiro | – | sim | R, O, L, S | Número da VM ou do contêiner, de 100 para cima. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--yes` | `-y` | flag | `false` | não | R, O, L, S | Confirma a ação sem perguntar. Obrigatória fora de um terminal interativo. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano sem enviar nada. |

#### Saída

Texto com o que mudou e os avisos. `data` traz `plan`, `changed` e `log`. Com `--dry-run`, traz `dryRun: true`, `plan` e `steps`. O plano traz `resource`, com a máquina e as opções que ela perde.

#### Efeitos persistentes

O Proxmox deixa de vigiar a máquina e apaga o estado pedido, o grupo e os limites dela. A mudança vale na hora, sem criar tarefa no Proxmox, e o log vai para `~/.setupvibe/logs/`. Com `--dry-run`, nada é enviado nem gravado.

#### Permissões

O token precisa de `Sys.Console` e `Sys.Audit` em `/`, e de `VM.Audit` em `/vms` para ver as máquinas. Na conexão local, o `pvesh` roda como root, direto ou por uma regra de `sudo` sem senha.

#### Recusas e exit codes

Número inválido: `USAGE` (2). Máquina que não está na alta disponibilidade: `NOT_FOUND` (6).

Sem `--yes` fora de um terminal interativo: `USAGE` (2). Pergunta respondida com não ou Ctrl+C: `INTERRUPTED` (130).

Resposta que passa de 10 segundos: `NETWORK_OR_API` (5). A mudança pode ter sido gravada; confira com `proxmox ha resource list` antes de repetir.

Nenhuma conexão cadastrada ou nome inexistente em `--connection`: `NOT_FOUND` (6). Com mais de uma conexão e sem `--connection`: `USAGE` (2), com os nomes disponíveis.

Token recusado, certificado não aceito, servidor inacessível, sem resposta em 10 segundos ou com resposta inesperada: `NETWORK_OR_API` (5). Token ou usuário sem permissão: `PERMISSION` (7). Segredo do token ausente no cofre: `CREDENTIALS` (4). Banco de estado ilegível: `CONFIG` (3).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Nenhuma máquina é ligada, desligada nem apagada. Se o nó dela falhar depois, nada a liga em outro.

#### Exemplos

```bash
{{bin}} proxmox ha resource remove 100 --dry-run   # o que ela perde
```

```bash
{{bin}} proxmox ha resource remove 100   # pergunta antes de tirar
```

```bash
{{bin}} proxmox ha resource remove 100 --yes   # tira sem perguntar
```

```bash
{{bin}} proxmox ha resource remove 200 --connection casa --yes   # escolhe a conexão
```

```bash
{{bin}} proxmox ha resource remove 100 --yes --json   # envelope JSON
```

### `{{bin}} proxmox ha resource migrate`

Pede à alta disponibilidade que leve uma máquina para outro nó, sem desligar uma VM.

#### Sintaxe

```bash
{{bin}} proxmox ha resource migrate <vmid> --target <node> [--connection <name>] [--yes] [--dry-run]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `vmid` | – | inteiro | – | sim | R, O, L, S | Número da VM ou do contêiner, de 100 para cima. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--target` `<node>` | – | texto | – | sim | R, O, L, S | Nó de destino. |
| `--yes` | `-y` | flag | `false` | não | R, O, L, S | Confirma a ação sem perguntar. Obrigatória fora de um terminal interativo. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano sem enviar nada. |

#### Saída

Texto com o pedido feito e as máquinas que vão junto. `data` traz `plan`, `changed`, `comigrated`, `blocking` e `log`. Com `--dry-run`, traz `dryRun: true`, `plan` (com `action`, `from` e `target`) e `steps`.

#### Efeitos persistentes

O Proxmox só põe o pedido na fila e não cria tarefa. Acompanhe com `proxmox ha resource show <vmid>`. O log vai para `~/.setupvibe/logs/`. Com `--dry-run`, nada é enviado nem gravado.

#### Permissões

O token precisa de `Sys.Console` e `Sys.Audit` em `/`, e de `VM.Audit` em `/vms` para ver as máquinas. Na conexão local, o `pvesh` roda como root, direto ou por uma regra de `sudo` sem senha.

#### Recusas e exit codes

Falta de `--target`, máquina que já está no destino ou destino fora do grupo restrito dela: `USAGE` (2). Máquina fora da alta disponibilidade ou nó inexistente: `NOT_FOUND` (6). Nó de destino offline ou mudança impedida por uma regra do Proxmox: `NETWORK_OR_API` (5), com o que a impede.

Sem `--yes` fora de um terminal interativo: `USAGE` (2). Pergunta respondida com não ou Ctrl+C: `INTERRUPTED` (130).

Resposta que passa de 10 segundos: `NETWORK_OR_API` (5). A mudança pode ter sido gravada; confira com `proxmox ha resource show <vmid>` antes de repetir.

Nenhuma conexão cadastrada ou nome inexistente em `--connection`: `NOT_FOUND` (6). Com mais de uma conexão e sem `--connection`: `USAGE` (2), com os nomes disponíveis.

Token recusado, certificado não aceito, servidor inacessível, sem resposta em 10 segundos ou com resposta inesperada: `NETWORK_OR_API` (5). Token ou usuário sem permissão: `PERMISSION` (7). Segredo do token ausente no cofre: `CREDENTIALS` (4). Banco de estado ilegível: `CONFIG` (3).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Uma VM ligada muda de nó sem parar. Um contêiner é desligado e ligado de novo. Se o grupo prefere outro nó e não tem `--nofailback`, a máquina pode voltar depois.

#### Exemplos

```bash
{{bin}} proxmox ha resource migrate 100 --target pve2 --dry-run   # plano e avisos
```

```bash
{{bin}} proxmox ha resource migrate 100 --target pve2   # pergunta antes de pedir
```

```bash
{{bin}} proxmox ha resource migrate 100 --target pve2 --yes   # sem perguntar
```

```bash
{{bin}} proxmox ha resource migrate 200 --target pve2 --connection casa --yes   # um contêiner, por outra conexão
```

```bash
{{bin}} proxmox ha resource migrate 100 --target pve2 --yes --json   # envelope JSON
```

### `{{bin}} proxmox ha resource relocate`

Pede à alta disponibilidade que desligue uma máquina e a ligue de novo em outro nó.

#### Sintaxe

```bash
{{bin}} proxmox ha resource relocate <vmid> --target <node> [--connection <name>] [--yes] [--dry-run]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `vmid` | – | inteiro | – | sim | R, O, L, S | Número da VM ou do contêiner, de 100 para cima. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--target` `<node>` | – | texto | – | sim | R, O, L, S | Nó de destino. |
| `--yes` | `-y` | flag | `false` | não | R, O, L, S | Confirma a ação sem perguntar. Obrigatória fora de um terminal interativo. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano sem enviar nada. |

#### Saída

Texto com o pedido feito e as máquinas que vão junto. `data` traz `plan`, `changed`, `comigrated`, `blocking` e `log`. Com `--dry-run`, traz `dryRun: true`, `plan` (com `action`, `from` e `target`) e `steps`.

#### Efeitos persistentes

O Proxmox só põe o pedido na fila e não cria tarefa. Acompanhe com `proxmox ha resource show <vmid>`. O log vai para `~/.setupvibe/logs/`. Com `--dry-run`, nada é enviado nem gravado.

#### Permissões

O token precisa de `Sys.Console` e `Sys.Audit` em `/`, e de `VM.Audit` em `/vms` para ver as máquinas. Na conexão local, o `pvesh` roda como root, direto ou por uma regra de `sudo` sem senha.

#### Recusas e exit codes

Falta de `--target`, máquina que já está no destino ou destino fora do grupo restrito dela: `USAGE` (2). Máquina fora da alta disponibilidade ou nó inexistente: `NOT_FOUND` (6). Nó de destino offline ou mudança impedida por uma regra do Proxmox: `NETWORK_OR_API` (5), com o que a impede.

Sem `--yes` fora de um terminal interativo: `USAGE` (2). Pergunta respondida com não ou Ctrl+C: `INTERRUPTED` (130).

Resposta que passa de 10 segundos: `NETWORK_OR_API` (5). A mudança pode ter sido gravada; confira com `proxmox ha resource show <vmid>` antes de repetir.

Nenhuma conexão cadastrada ou nome inexistente em `--connection`: `NOT_FOUND` (6). Com mais de uma conexão e sem `--connection`: `USAGE` (2), com os nomes disponíveis.

Token recusado, certificado não aceito, servidor inacessível, sem resposta em 10 segundos ou com resposta inesperada: `NETWORK_OR_API` (5). Token ou usuário sem permissão: `PERMISSION` (7). Segredo do token ausente no cofre: `CREDENTIALS` (4). Banco de estado ilegível: `CONFIG` (3).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

A máquina fica fora do ar entre o desligamento e a partida. Para mover uma VM ligada sem parar, use `proxmox ha resource migrate`.

#### Exemplos

```bash
{{bin}} proxmox ha resource relocate 100 --target pve2 --dry-run   # plano e avisos
```

```bash
{{bin}} proxmox ha resource relocate 100 --target pve2   # pergunta antes de pedir
```

```bash
{{bin}} proxmox ha resource relocate 100 --target pve2 --yes   # sem perguntar
```

```bash
{{bin}} proxmox ha resource relocate 200 --target pve2 --connection casa --yes   # um contêiner, por outra conexão
```

```bash
{{bin}} proxmox ha resource relocate 100 --target pve2 --yes --json   # envelope JSON
```

### `{{bin}} proxmox ha group`

Reúne os grupos de nós da alta disponibilidade: `list`, `show`, `create`, `set` e `remove`.

#### Sintaxe

```bash
{{bin}} proxmox ha group <subcommand> [options]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

Nenhuma.

#### Saída

Sem subcommand, a ajuda do grupo com a lista de subcommands.

#### Efeitos persistentes

Nenhum.

#### Permissões

Nenhuma para ver a ajuda. As permissões do token estão em cada subcommand.

#### Recusas e exit codes

Sem subcommand, imprime a ajuda do grupo e sai com `USAGE` (2).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Um grupo diz em quais nós uma máquina deve rodar e qual deles é o preferido. No Proxmox VE 9, os grupos deram lugar às regras de afinidade, que o SetupVibe não altera.

#### Exemplos

```bash
{{bin}} proxmox ha group list   # grupos e quem os usa
```

```bash
{{bin}} proxmox ha group show principal   # um grupo
```

```bash
{{bin}} proxmox ha group create principal --nodes pve1:2,pve2:1 --dry-run   # plano de um grupo
```

```bash
{{bin}} proxmox ha group remove principal --dry-run   # plano da remoção
```

```bash
{{bin}} proxmox ha group --help   # ajuda do grupo
```

### `{{bin}} proxmox ha group list`

Lista os grupos com os nós, as prioridades e as máquinas que os usam.

#### Sintaxe

```bash
{{bin}} proxmox ha group list [--connection <name>]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |

#### Saída

Uma tabela com grupo, nós, restrito, não volta, quem usa e comentário. `data` traz `connection`, `supported` e `groups` (`group`, `nodes` com `node` e `priority`, `restricted`, `nofailback`, `comment` e `usedBy`).

#### Efeitos persistentes

Nenhum. Só leitura.

#### Permissões

O token precisa de `Sys.Audit` em `/`. Na conexão local, o `pvesh` roda como root, direto ou por uma regra de `sudo` sem senha.

#### Recusas e exit codes

Nenhuma conexão cadastrada ou nome inexistente em `--connection`: `NOT_FOUND` (6). Com mais de uma conexão e sem `--connection`: `USAGE` (2), com os nomes disponíveis.

Token recusado, certificado não aceito, servidor inacessível, sem resposta em 10 segundos ou com resposta inesperada: `NETWORK_OR_API` (5). Token ou usuário sem permissão: `PERMISSION` (7). Segredo do token ausente no cofre: `CREDENTIALS` (4). Banco de estado ilegível: `CONFIG` (3).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

No Proxmox VE 9, os grupos deram lugar às regras de afinidade, que o SetupVibe não altera. Nele, a leitura sai com 0, `supported: false` e o caminho das regras na interface do Proxmox.

#### Exemplos

```bash
{{bin}} proxmox ha group list   # com uma só conexão cadastrada
```

```bash
{{bin}} proxmox ha group list --connection casa   # escolhe a conexão
```

```bash
{{bin}} proxmox ha group list --json   # envelope JSON
```

```bash
{{bin}} proxmox ha group list --json | jq '.data.supported'   # se o servidor tem grupos
```

```bash
{{bin}} proxmox ha group list --json | jq '.data.groups[] | {group, usedBy}'   # quem usa cada grupo
```

### `{{bin}} proxmox ha group show`

Mostra um grupo da alta disponibilidade.

#### Sintaxe

```bash
{{bin}} proxmox ha group show <group> [--connection <name>]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `group` | – | texto | – | sim | R, O, L, S | Nome do grupo, como em `proxmox ha group list`. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |

#### Saída

Os nós com a prioridade, os limites, o comentário e as máquinas que usam o grupo. `data` traz `connection`, `supported` e `group`.

#### Efeitos persistentes

Nenhum. Só leitura.

#### Permissões

O token precisa de `Sys.Audit` em `/`. Na conexão local, o `pvesh` roda como root, direto ou por uma regra de `sudo` sem senha.

#### Recusas e exit codes

Grupo inexistente: `NOT_FOUND` (6), com os que existem.

Nenhuma conexão cadastrada ou nome inexistente em `--connection`: `NOT_FOUND` (6). Com mais de uma conexão e sem `--connection`: `USAGE` (2), com os nomes disponíveis.

Token recusado, certificado não aceito, servidor inacessível, sem resposta em 10 segundos ou com resposta inesperada: `NETWORK_OR_API` (5). Token ou usuário sem permissão: `PERMISSION` (7). Segredo do token ausente no cofre: `CREDENTIALS` (4). Banco de estado ilegível: `CONFIG` (3).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

No Proxmox VE 9, os grupos deram lugar às regras de afinidade, que o SetupVibe não altera.

#### Exemplos

```bash
{{bin}} proxmox ha group show principal   # nós e prioridades
```

```bash
{{bin}} proxmox ha group show principal --connection casa   # escolhe a conexão
```

```bash
{{bin}} proxmox ha group show principal --json   # envelope JSON
```

```bash
{{bin}} proxmox ha group show principal --json | jq '.data.group.nodes'   # só os nós
```

```bash
{{bin}} proxmox ha group show principal --json | jq '.data.group.usedBy'   # só quem usa
```

### `{{bin}} proxmox ha group create`

Cria um grupo de nós, para as máquinas que os preferem ou que só rodam neles.

#### Sintaxe

```bash
{{bin}} proxmox ha group create <group> --nodes <nodes> [--connection <name>] [--restricted] [--nofailback] [--comment <text>] [--yes] [--dry-run]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `group` | – | texto | – | sim | R, O, L, S | Nome do grupo novo. Começa com letra e aceita letras, dígitos, hífen e sublinhado, com 2 caracteres ou mais. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--nodes` `<nodes>` | – | texto | – | sim | R, O, L, S | Nós do grupo, com prioridade opcional, como `pve1:2,pve2:1`. A máquina prefere o maior número. |
| `--restricted` | – | flag | `false` | não | R, O, L, S | As máquinas do grupo só rodam nos nós dele e param quando nenhum está online. |
| `--nofailback` | – | flag | `false` | não | R, O, L, S | A máquina fica onde está quando o nó preferido volta. |
| `--comment` `<text>` | – | texto | – | não | R, O, L, S | Comentário, que aparece também no Proxmox. |
| `--yes` | `-y` | flag | `false` | não | R, O, L, S | Confirma a ação sem perguntar. Obrigatória fora de um terminal interativo. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano sem enviar nada. |

#### Saída

Texto com o que mudou e os avisos. `data` traz `plan`, `changed` e `log`. Com `--dry-run`, traz `dryRun: true`, `plan` e `steps`.

#### Efeitos persistentes

Grava o grupo na configuração da alta disponibilidade. A mudança vale na hora, sem criar tarefa no Proxmox, e o log vai para `~/.setupvibe/logs/`. Com `--dry-run`, nada é enviado nem gravado.

#### Permissões

O token precisa de `Sys.Console` e `Sys.Audit` em `/`. Na conexão local, o `pvesh` roda como root, direto ou por uma regra de `sudo` sem senha.

#### Recusas e exit codes

Falta de `--nodes`, nome ou lista fora do formato, grupo que já existe ou servidor sem grupos: `USAGE` (2). Nó inexistente: `NOT_FOUND` (6).

Sem `--yes` fora de um terminal interativo: `USAGE` (2). Pergunta respondida com não ou Ctrl+C: `INTERRUPTED` (130).

Resposta que passa de 10 segundos: `NETWORK_OR_API` (5). A mudança pode ter sido gravada; confira com `proxmox ha group list` antes de repetir.

Nenhuma conexão cadastrada ou nome inexistente em `--connection`: `NOT_FOUND` (6). Com mais de uma conexão e sem `--connection`: `USAGE` (2), com os nomes disponíveis.

Token recusado, certificado não aceito, servidor inacessível, sem resposta em 10 segundos ou com resposta inesperada: `NETWORK_OR_API` (5). Token ou usuário sem permissão: `PERMISSION` (7). Segredo do token ausente no cofre: `CREDENTIALS` (4). Banco de estado ilegível: `CONFIG` (3).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

O grupo novo não move nada: ele só vale para as máquinas postas nele com `proxmox ha resource add` ou `set`. No Proxmox VE 9, os grupos deram lugar às regras de afinidade, que o SetupVibe não altera.

#### Exemplos

```bash
{{bin}} proxmox ha group create principal --nodes pve1:2,pve2:1 --dry-run   # plano, com o pve1 preferido
```

```bash
{{bin}} proxmox ha group create principal --nodes pve1:2,pve2:1   # pergunta antes de criar
```

```bash
{{bin}} proxmox ha group create principal --nodes pve1,pve2 --restricted --yes   # só nestes nós
```

```bash
{{bin}} proxmox ha group create principal --nodes pve1:2,pve2:1 --nofailback --yes   # sem volta automática
```

```bash
{{bin}} proxmox ha group create principal --nodes pve1:2,pve2:1 --yes --json   # envelope JSON
```

### `{{bin}} proxmox ha group set`

Muda os nós, os limites ou o comentário de um grupo.

#### Sintaxe

```bash
{{bin}} proxmox ha group set <group> [--connection <name>] [--nodes <nodes>] [--restricted | --no-restricted] [--nofailback | --no-nofailback] [--comment <text>] [--yes] [--dry-run]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `group` | – | texto | – | sim | R, O, L, S | Nome do grupo, como em `proxmox ha group list`. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--nodes` `<nodes>` | – | texto | – | não | R, O, L, S | Lista completa dos nós, como `pve1:2,pve2:1`. Ela substitui a atual. |
| `--restricted` | – | flag | – | não | R, O, L, S | As máquinas do grupo só rodam nos nós dele e param quando nenhum está online. |
| `--no-restricted` | – | flag | – | não | R, O, L, S | As máquinas podem rodar em outro nó quando nenhum do grupo está online. |
| `--nofailback` | – | flag | – | não | R, O, L, S | A máquina fica onde está quando o nó preferido volta. |
| `--no-nofailback` | – | flag | – | não | R, O, L, S | A máquina volta quando o nó preferido fica online. |
| `--comment` `<text>` | – | texto | – | não | R, O, L, S | Comentário, que aparece também no Proxmox. Um valor vazio tira. |
| `--yes` | `-y` | flag | `false` | não | R, O, L, S | Confirma a ação sem perguntar. Obrigatória fora de um terminal interativo. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano sem enviar nada. |

#### Saída

Texto com o que mudou e os avisos. `data` traz `plan`, `changed` e `log`. Com `--dry-run`, traz `dryRun: true`, `plan` e `steps`. O plano traz `changes`, com o valor atual e o novo de cada campo.

#### Efeitos persistentes

Grava a mudança no grupo. A mudança vale na hora, sem criar tarefa no Proxmox, e o log vai para `~/.setupvibe/logs/`. Com `--dry-run`, nada é enviado nem gravado.

#### Permissões

O token precisa de `Sys.Console` e `Sys.Audit` em `/`. Na conexão local, o `pvesh` roda como root, direto ou por uma regra de `sudo` sem senha.

#### Recusas e exit codes

Nenhuma opção informada, uma opção junto com a oposta, lista fora do formato ou servidor sem grupos: `USAGE` (2). Grupo ou nó inexistente: `NOT_FOUND` (6).

Sem `--yes` fora de um terminal interativo: `USAGE` (2). Pergunta respondida com não ou Ctrl+C: `INTERRUPTED` (130).

Resposta que passa de 10 segundos: `NETWORK_OR_API` (5). A mudança pode ter sido gravada; confira com `proxmox ha group show <group>` antes de repetir.

Nenhuma conexão cadastrada ou nome inexistente em `--connection`: `NOT_FOUND` (6). Com mais de uma conexão e sem `--connection`: `USAGE` (2), com os nomes disponíveis.

Token recusado, certificado não aceito, servidor inacessível, sem resposta em 10 segundos ou com resposta inesperada: `NETWORK_OR_API` (5). Token ou usuário sem permissão: `PERMISSION` (7). Segredo do token ausente no cofre: `CREDENTIALS` (4). Banco de estado ilegível: `CONFIG` (3).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

A alta disponibilidade pode mover na hora as máquinas do grupo, para seguir os nós e as prioridades novas. O plano mostra quais são. No Proxmox VE 9, os grupos deram lugar às regras de afinidade, que o SetupVibe não altera.

#### Exemplos

```bash
{{bin}} proxmox ha group set principal --nodes pve1:1,pve2:2 --dry-run   # plano de trocar o preferido
```

```bash
{{bin}} proxmox ha group set principal --restricted --yes   # só nos nós do grupo
```

```bash
{{bin}} proxmox ha group set principal --no-nofailback --yes   # volta ao nó preferido
```

```bash
{{bin}} proxmox ha group set principal --comment= --yes   # tira o comentário
```

```bash
{{bin}} proxmox ha group set principal --nofailback --yes --json   # envelope JSON
```

### `{{bin}} proxmox ha group remove`

Remove um grupo que nenhuma máquina usa.

#### Sintaxe

```bash
{{bin}} proxmox ha group remove <group> [--connection <name>] [--yes] [--dry-run]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `group` | – | texto | – | sim | R, O, L, S | Nome do grupo, como em `proxmox ha group list`. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | texto | – | não | R, O, L, S | Conexão usada. Dispensável quando só há uma cadastrada. |
| `--yes` | `-y` | flag | `false` | não | R, O, L, S | Confirma a ação sem perguntar. Obrigatória fora de um terminal interativo. |
| `--dry-run` | – | flag | `false` | não | R, O, L, S | Mostra o plano sem enviar nada. |

#### Saída

Texto com o que mudou e os avisos. `data` traz `plan`, `changed` e `log`. Com `--dry-run`, traz `dryRun: true`, `plan` e `steps`.

#### Efeitos persistentes

Tira o grupo da configuração da alta disponibilidade. A mudança vale na hora, sem criar tarefa no Proxmox, e o log vai para `~/.setupvibe/logs/`. Com `--dry-run`, nada é enviado nem gravado.

#### Permissões

O token precisa de `Sys.Console` e `Sys.Audit` em `/`. Na conexão local, o `pvesh` roda como root, direto ou por uma regra de `sudo` sem senha.

#### Recusas e exit codes

Grupo em uso, com a lista das máquinas, ou servidor sem grupos: `USAGE` (2). Grupo inexistente: `NOT_FOUND` (6).

Sem `--yes` fora de um terminal interativo: `USAGE` (2). Pergunta respondida com não ou Ctrl+C: `INTERRUPTED` (130).

Resposta que passa de 10 segundos: `NETWORK_OR_API` (5). A mudança pode ter sido gravada; confira com `proxmox ha group list` antes de repetir.

Nenhuma conexão cadastrada ou nome inexistente em `--connection`: `NOT_FOUND` (6). Com mais de uma conexão e sem `--connection`: `USAGE` (2), com os nomes disponíveis.

Token recusado, certificado não aceito, servidor inacessível, sem resposta em 10 segundos ou com resposta inesperada: `NETWORK_OR_API` (5). Token ou usuário sem permissão: `PERMISSION` (7). Segredo do token ausente no cofre: `CREDENTIALS` (4). Banco de estado ilegível: `CONFIG` (3).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora da Omarchy (sem `/usr/share/omarchy`) e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Antes de remover, tire cada máquina do grupo com `proxmox ha resource set <vmid> --group=`. No Proxmox VE 9, os grupos deram lugar às regras de afinidade, que o SetupVibe não altera.

#### Exemplos

```bash
{{bin}} proxmox ha group remove principal --dry-run   # plano da remoção
```

```bash
{{bin}} proxmox ha group remove principal   # pergunta antes de remover
```

```bash
{{bin}} proxmox ha group remove principal --yes   # remove sem perguntar
```

```bash
{{bin}} proxmox ha group remove principal --connection casa --yes   # escolhe a conexão
```

```bash
{{bin}} proxmox ha group remove principal --yes --json   # envelope JSON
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

```bash
{{bin}} config get omarchy.exposePhp   # true na Omarchy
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
mudar `shell.agentAliases`, rode `shell apply`. Depois de mudar
`omarchy.exposePhp`, rode `{{bin}} install php` e `{{bin}} install laravel-installer`
para refazer ou deixar de criar os links em `~/.local/bin`. `output.format = json` muda o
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

```bash
{{bin}} config set omarchy.exposePhp false   # na Omarchy, sem links para php, composer e laravel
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
{{bin}} config unset omarchy.exposePhp   # a preferência volta ao padrão true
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
{{bin}} mcp [--list [--http]]
```

#### Argumentos e options

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--list` | – | flag | `false` | não | R, M, W, WS, O, L, S | Lista as ferramentas, os recursos e os prompts e encerra. |
| `--http` | – | flag | `false` | não | R, M, W, WS, O, L, S | Só com `--list`: inclui as tools que o MCP por HTTP do serviço acrescenta (estatísticas e, com `(requires docker)`, Docker). |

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

`--http` sem `--list`: `USAGE` (2); o MCP por HTTP roda dentro do serviço (`service mcp-url --rotate`).

Falha ao iniciar ou perda do transporte: `MCP` (9).
Tool com falha devolve erro no JSON-RPC, sem derrubar o servidor.

#### Limites

Nada além de JSON-RPC pode ir para stdout; diagnósticos vão para
stderr. O cliente configura `{ "command": "setupvibe", "args": ["mcp"] }`.
Nenhuma tool devolve o valor de uma credencial.

#### Exemplos

```bash
{{bin}} mcp --list --http   # catálogo do MCP por HTTP do serviço
```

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

Em toda execução, recheca os itens marcados como `fail` e grava `ok` em
`selection.json` quando o item volta a passar. Sem `--fix`, nada além disso.
Com `--fix`, cria `~/.local/bin`, ajusta `~/.setupvibe/` para 0700 e escreve o
bloco do shell. Antes de escrever o bloco, converte os arquivos do SetupVibe 1,
como `auto` e `shell apply`. Com `--repair-windows`, executa DISM e `sfc`.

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

Na Omarchy, um item instalado que passa no check mas cujo comando não está no
`PATH` gera o achado `omarchy-path-<id>`, de nível `warn`, com a correção
`{{bin}} install <id>`. Para `php`, `composer` e `laravel-installer` com
`omarchy.exposePhp` desligada, a correção orienta
`{{bin}} config set omarchy.exposePhp true` ou o uso pelo `mise exec`.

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
