# Referência do CLI da edição macOS

Esta página descreve cada command da edição macOS do SetupVibe 2 como ele se comporta num Mac. Nos títulos e nos exemplos, `{{bin}}` vale `setupvibe macos`; num Mac com a edição salva, o prefixo pode ser omitido.

## Convenções

- `<valor>` é obrigatório, `[valor]` é opcional e `...` aceita repetição.
- Options aceitam `--nome valor` e `--nome=valor`. `--` encerra as options.
- Commands, options, caminhos e variáveis aparecem como o binário os escreve, em inglês.
- A edição macOS usa a base comum de desenvolvimento, a mesma das edições Linux e Remote: `init`, `doctor` e `ssh` são nativos do macOS; os outros commands vêm dessa base e esta página registra o que eles fazem no Mac.

## Options globais

Valem em qualquer command e em qualquer posição.

| Option | Alias | Efeito |
| --- | --- | --- |
| `--help` | `-h` | Mostra a ajuda do command atual e sai com 0, sem passar pela verificação de início. |
| `--version` | `-V` | Imprime a versão e sai com 0. |
| `--json` | – | Saída no envelope `{ ok, command, data }` ou `{ ok, command, error }`. Erros também saem em JSON. |
| `--skill [topic]` | – | Imprime a documentação embutida, escrita para agentes. Com um tópico, só aquela parte. |
| `--opencli` | – | Imprime a descrição OpenCLI (JSON) da árvore inteira de commands. |
| `--no-color` | – | Desliga as cores ANSI no texto. Igual a `NO_COLOR=1`. |

Topics: `cli`, `tui`, `mcp`, `config`, `exit-codes`, `troubleshooting`, `migration`, `inventory`, `reference`.

## Saída em texto e em JSON

Sem `--json`, o resultado sai em texto no stdout e os avisos no stderr. Com `--json` (ou `output.format json`), o stdout recebe um único envelope; `ok: false` traz `error.code`, `error.name` e `error.message`. Commands que executam etapas também imprimem os eventos do run log como linhas JSON antes do envelope. O exit code é o mesmo nos dois formatos e está em [exit-codes.md](exit-codes.md).

## Como ler as seções

Cada command tem Sintaxe, Argumentos e options, Saída, Efeitos persistentes, Permissões, Recusas e exit codes, Limites e cinco Exemplos. A coluna Edições das tabelas usa as letras R (Remote), M (macOS), W (Windows), WS (WSL), O (Omarchy), L (Linux) e S (Server) para as edições que aceitam o mesmo parâmetro. `{{bin}} --skill reference` imprime a mesma árvore a partir do registro, `{{bin}} <command> --help` mostra a ajuda de um command e `{{bin}} docs inventory` lista os itens do inventário do macOS.

## Commands

### `setupvibe edition`

Mostra a edição salva para o usuário atual. Com o subcommand `set`, troca essa preferência.

#### Sintaxe

```bash
setupvibe edition
setupvibe edition set <edition>
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

Nenhuma.

#### Saída

Texto: `Saved edition: macos`, ou o aviso de que não há edição salva com a forma de escolher uma. Com `--json`, `data.edition` traz a edição ou `null`.

#### Efeitos persistentes

Nenhum. Só lê `~/.setupvibe/edition.json`.

#### Permissões

Leitura da pasta `~/.setupvibe/` da conta atual. Roda em qualquer sistema, porque não passa pela verificação de início.

#### Recusas e exit codes

`edition.json` ilegível ou com JSON inválido: `CONFIG` (3).

Em qualquer command, `SUCCESS` (0) indica conclusão, `GENERIC_ERROR` (1) uma falha inesperada e `USAGE` (2) argumento, option ou subcommand inválido.

#### Limites

No macOS, sem edição salva, os commands sem prefixo usam a edição macOS. O campo `edition` de `config.json` registra quem rodou o `init`; a preferência de uso fica em `edition.json`.

#### Exemplos

```bash
setupvibe edition   # mostra a edição salva
```

```bash
setupvibe edition --json   # edição salva em data.edition
```

```bash
setupvibe edition --no-color   # texto sem cores ANSI
```

```bash
setupvibe edition --json | jq -r '.data.edition'   # só o nome da edição, para um script
```

```bash
setupvibe edition --help   # ajuda do grupo e do subcommand set
```

### `setupvibe edition set`

Grava a edição usada pela TUI e pelos commands sem prefixo, depois de mostrar o que muda.

#### Sintaxe

```bash
setupvibe edition set <edition> [options]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `edition` | – | `remote`, `macos`, `windows`, `wsl`, `omarchy`, `linux`, `server` | – | sim | R, M, W, WS, O, L, S | Edição gravada para o usuário atual. No Mac, só `macos` passa na conferência do sistema. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--dry-run` | – | flag | `false` | não | R, M, W, WS, O, L, S | Mostra o que mudaria sem gravar nada. |

Com `--dry-run`, o comando aplica as mesmas recusas, responde `data.dryRun: true` e não grava o arquivo.

#### Saída

Em stderr, a linha `Default edition: <antes> → <depois>` e o aviso de que os itens instalados ficam. Com `--json`, `data.previous` e `data.edition`.

#### Efeitos persistentes

Grava `~/.setupvibe/edition.json`.

#### Permissões

Conta comum. Não usa sudo.

#### Recusas e exit codes

Edição fora da lista: `USAGE` (2). Edição que não roda neste sistema, como `remote` ou `windows` num Mac: `UNSUPPORTED_SYSTEM` (11). Gravar `macos` como root: `ROOT` (12).

Em qualquer command, `SUCCESS` (0) indica conclusão, `GENERIC_ERROR` (1) uma falha inesperada e `USAGE` (2) argumento, option ou subcommand inválido.

#### Limites

Não instala nem remove nada: a troca vale para as próximas execuções. Um prefixo explícito, como `setupvibe macos`, sempre vence a preferência salva.

#### Exemplos

```bash
setupvibe edition set macos   # grava a edição macOS para esta conta
```

```bash
setupvibe edition set macos --json   # grava e devolve previous e edition
```

```bash
setupvibe edition set linux   # no Mac, sai com 11 e indica setupvibe macos
```

```bash
setupvibe edition set remote --json   # no Mac, sai com 11 e o motivo no envelope
```

```bash
setupvibe edition set macos && setupvibe edition   # grava e confere a escolha
```

```bash
setupvibe edition set server --dry-run --json
```

### `{{bin}} tui`

Abre a interface de terminal no Início, com um cartão por módulo: Inventário, Usuário, Doctor, Logs, Tailscale, Sistema e Sobre.

#### Sintaxe

```bash
{{bin}} tui [--tab <tab>]
{{bin}}
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--tab` `<tab>` | – | `overview`, `inventory`, `user`, `doctor`, `logs`, `tailscale`, `machine`, `about` | `tui.initialTab` / `overview` | não | R, M, W, WS, O, L, S | Módulo aberto ao iniciar, só nesta execução. `overview` é o Início. |

#### Saída

A interface ocupa o terminal. Ao fechar, nada é impresso; com `--json`, o envelope final traz `data.closed: true`.

#### Efeitos persistentes

A primeira escolha de edição grava `edition.json`. As teclas de idioma e tema gravam `tui.language` e `tui.theme` em `settings.json`. As ações do Inventário e do Doctor rodam o CLI e gravam o que ele grava.

#### Permissões

Exige stdin e stdout em um TTY. Não usa sudo para abrir.

#### Recusas e exit codes

Sem TTY: `NO_TTY` (8).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora do macOS 12 ou mais novo em Intel ou Apple Silicon e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

Em qualquer command, `SUCCESS` (0) indica conclusão, `GENERIC_ERROR` (1) uma falha inesperada e `USAGE` (2) argumento, option ou subcommand inválido.

#### Limites

`--tab` aceita os oito valores da lista. `wsl` e `qemu`, válidos em `tui.initialTab`, abrem o Início no macOS. As teclas e os painéis estão em [tui.md](tui.md).

#### Exemplos

```bash
{{bin}} tui   # abre no módulo de tui.initialTab
```

```bash
{{bin}} tui --tab inventory   # começa no Inventário, com a lista de itens
```

```bash
{{bin}} tui --tab doctor   # começa no Doctor, com os achados da máquina
```

```bash
{{bin}} tui --tab tailscale   # começa no Tailscale, com o estado do app
```

```bash
{{bin}} tui --tab about   # começa no Sobre, com versão e créditos
```

### `{{bin}} system`

Mostra o sistema detectado, a variante da máquina, o estado da atualização e os restos do SetupVibe 1.

#### Sintaxe

```bash
{{bin}} system [--no-update-check]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--no-update-check` | – | flag | `false` | não | R, M, W, WS, O, L, S | Não consulta a versão mais nova na rede. |

#### Saída

Texto: as tabelas `System` e `Update`. Com `--json`, `data` traz `edition`, `system`, `id`, `name`, `version`, `arch` (`x64` ou `arm64`), `wsl`, `headless`, `publicIp`, `variant`, `setupvibe1` e, quando a consulta roda, `update` com `current`, `latest`, `minimum`, `changelog`, `updateAvailable`, `updateRequired`, `checkedAt` e `source` (`network`, `cache` ou `offline`).

#### Efeitos persistentes

A consulta de versão grava o cache de seis horas em `~/.setupvibe/state/update-check.json`.

#### Permissões

Conta comum. Não usa sudo.

#### Recusas e exit codes

macOS anterior ao 12 ou arquitetura sem suporte: `UNSUPPORTED_SYSTEM` (11), com o motivo no texto.

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora do macOS 12 ou mais novo em Intel ou Apple Silicon e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

Em qualquer command, `SUCCESS` (0) indica conclusão, `GENERIC_ERROR` (1) uma falha inesperada e `USAGE` (2) argumento, option ou subcommand inválido.

#### Limites

A consulta tem timeout curto e nunca interrompe o command. Sem rede, `source` fica `offline` e `latest` some. A consulta usa o canal de `config set channel`; sem canal gravado, `beta` numa versão de pré-lançamento e `stable` numa versão final (spec 0043).

#### Exemplos

```bash
{{bin}} system   # sistema, variante e atualização
```

```bash
{{bin}} system --no-update-check   # leitura sem consultar a rede
```

```bash
{{bin}} system --json   # resultado completo para um agente
```

```bash
{{bin}} system --json | jq -r '.data.arch'   # x64 num Intel, arm64 num Apple Silicon
```

```bash
{{bin}} system --json --no-update-check | jq '.data.setupvibe1'   # restos do SetupVibe 1 antes do migrate
```

### `{{bin}} init`

Prepara a conta da sessão e confere o kit nativo do macOS: Command Line Tools, Git, Zsh, mise, Starship, os blocos do perfil do Zsh, Homebrew com o app Tailscale e a sessão do Tailscale.

#### Sintaxe

```bash
{{bin}} init [--dry-run] [--non-interactive] [--allow-elevation] [--config <file>]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--dry-run` | – | flag | `false` | não | R, M, W, WS, O, L, S | Só roda as sondagens de cada unidade e devolve o plano. Sai com 0 mesmo com pendências. |
| `--non-interactive` | – | flag | `false` | não | R, M, W | Não abre diálogos: sem `--allow-elevation`, o Command Line Tools não abre a janela do `xcode-select --install`. |
| `--allow-elevation` | – | flag | `false` | não | M, W | Permite as etapas que usam sudo: Command Line Tools por `softwareupdate`, Homebrew e o cask do Tailscale. |
| `--config` `<file>` | – | texto | – | não | R, M, W | Arquivo JSON de respostas. Lê `git.name` e `git.email` e grava cada um no Git global quando ele está vazio. |

#### Saída

Texto: uma linha por unidade, `✓` pronta ou `·` pendente, com o detalhe e, embaixo, a ação que resolve. Com `--json`, `data` traz `code`, `edition`, `system`, `provider: "native"`, `action: "init"`, `target` (`host`, `user`, `arch`, `home`), `dryRun`, `ready`, `items`, `steps` (`id`, `description`), `findings` (`id`, `ok`, `detail`, `path`, `action`, `changed`, `code`) e `nextAction`.

#### Efeitos persistentes

Sem `--dry-run`, toma a trava `run.lock`, repara as unidades ausentes e confere cada uma de novo: cria `~/.local/bin/mise` (link para um mise do catálogo já presente ou download verificado), instala o Starship pelo mise, escreve os blocos do SetupVibe em `.zshenv` e `.zshrc` (respeita `ZDOTDIR`) e, com `--allow-elevation`, instala o Command Line Tools, o Homebrew (instalador oficial conferido por SHA-256) e o cask do Tailscale. Grava `selection.json`, com os itens prontos marcados como adotados quando já existiam, e `config.json` com `edition`, `system`, `user`, `init` e `nativeHost`.

#### Permissões

Conta comum da sessão do macOS. As etapas de sistema exigem `--allow-elevation` e um sudo que aceite a senha no terminal ou uma regra sem senha. O app Tailscale pede aprovação das permissões do sistema na interface gráfica.

#### Recusas e exit codes

`--config` ilegível, com credenciais ou com `git` inválido: `CONFIG` (3), antes de qualquer sondagem. Sem `--dry-run`, uma unidade que segue pendente depois do reparo faz o command sair com o código da falha, quando ela tem um, ou com `PARTIAL` (10). Etapa de sistema sem `--allow-elevation`, ou sudo que pede senha sem terminal: `SUDO_PASSWORD` (13). Outra execução com a trava: `LOCKED` (30). O registro também declara `NETWORK_OR_API` (5), `NOT_FOUND` (6) e `REBOOT_PENDING` (20); nesta versão, uma falha de download do mise ou do Homebrew aparece como unidade pendente com `PARTIAL` (10), e o `init` do macOS não pede reinício.

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora do macOS 12 ou mais novo em Intel ou Apple Silicon e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

Em qualquer command, `SUCCESS` (0) indica conclusão, `GENERIC_ERROR` (1) uma falha inesperada e `USAGE` (2) argumento, option ou subcommand inválido.

#### Limites

Sem `--allow-elevation` e com terminal, o Command Line Tools abre o diálogo do `xcode-select --install`; termine a instalação e rode o `init` de novo. A unidade `tailscale-session` não tem reparo: abra o app, aprove as permissões e entre na tailnet. Um executável que existe mas falha fica como está, com o caminho no detalhe, para você adotar ou corrigir. Instalação gráfica, aprovação de extensão de sistema e login no Tailscale só se confirmam em máquina real.

#### Exemplos

```bash
{{bin}} init --dry-run   # sonda o kit e mostra o que falta
```

```bash
{{bin}} init   # repara o que não exige sudo: mise, Starship e perfil do Zsh
```

```bash
{{bin}} init --allow-elevation   # inclui Command Line Tools, Homebrew e Tailscale
```

```bash
{{bin}} init --config respostas.json --dry-run   # mostra se git.name e git.email do arquivo entrariam
```

```bash
{{bin}} init --non-interactive --json   # execução sem diálogos para um script
```

### `{{bin}} auto`

Instala a seleção do inventário sem perguntas, com as respostas vindas de options, de variáveis `SETUPVIBE_*` ou de um arquivo `--config`.

#### Sintaxe

```bash
{{bin}} auto [options]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--git-name` `<name>` | – | texto | `SETUPVIBE_GIT_NAME` | não | R, M, O, L, S | Grava `user.name` no Git global. |
| `--git-email` `<email>` | – | texto | `SETUPVIBE_GIT_EMAIL` | não | R, M, O, L, S | Grava `user.email` no Git global. |
| `--profile` `<name>` | – | texto | `SETUPVIBE_PROFILE` / inventário inteiro | não | R, M, W, O, L, S | Perfil do inventário: `essencial` ou `remoto`. `none` parte de uma base vazia. |
| `--only` `<ids>` | – | texto | `SETUPVIBE_ONLY` | não | R, M, W, O, L, S | IDs acrescentados à seleção, separados por vírgula. |
| `--exclude` `<ids>` | – | texto | `SETUPVIBE_EXCLUDE` | não | R, M, W, O, L, S | IDs retirados da seleção, separados por vírgula. |
| `--tailscale-authkey` `<key>` | – | texto | `TAILSCALE_AUTHKEY` | não | R, M, O, L, S | Chave para entrar na tailnet depois de instalar o Tailscale. Prefira a variável, que o log mascara. |
| `--timezone` `<zone>` | – | texto | `SETUPVIBE_TIMEZONE` | não | R, M, O, L, S | Fuso horário aplicado pelo módulo de segurança da Server. Aceita pelo parser. Sem efeito no macOS. |
| `--reboot` | – | flag | `SETUPVIBE_REBOOT` | não | R, M, O, L, S | Reinicia e retoma quando a máquina pede reinício. No macOS o pedido é lido de `/var/run/reboot-required`, que o sistema não cria, então a option não reinicia o Mac. |
| `--pm2-autostart` | – | flag | `SETUPVIBE_PM2_AUTOSTART` | não | R, M, O, L, S | Registra o PM2 no systemd para subir no boot; o plano pula essa etapa no macOS. Aceita pelo parser. Sem efeito no macOS. |
| `--tailscale-ssh` | – | flag | `SETUPVIBE_TAILSCALE_SSH` | não | R, M, O, L, S | Acrescenta `--ssh` ao `tailscale up` feito com a chave de ingresso. |
| `--config` `<file>` | – | texto | – | não | R, M, W, O, L, S | Arquivo de respostas no formato de `config export`, sem segredos. |
| `--plan` `<file>` | – | texto | – | não | R, M, W, O, L, S | Grava o plano em JSON no arquivo e sai sem alterar a máquina. |
| `--dry-run` | – | flag | `false` | não | R, M, W, O, L, S | Mostra o plano sem alterar a máquina. |
| `--confirm-security` | – | flag | `false` | não | R, M, O, L, S | Confirma as mudanças de firewall, fail2ban e SSH do módulo de segurança. Aceita pelo parser. Sem efeito no macOS, que não tem esse módulo. |
| `--skip-network-check` | – | flag | `false` | não | R, M, O, L, S | Pula a checagem de rede e relógio, para espelhos e caches offline; os downloads ainda precisam das fontes. |
| `--verbose` | – | flag | `SETUPVIBE_VERBOSE` | não | R, M, O, L, S | Mostra a saída completa de cada comando durante a execução. |
| `--cache-dir` `<dir>` | – | texto | `SETUPVIBE_CACHE_DIR` / `network.cacheDir` | não | R, M, O, L, S | Reaproveita downloads desta pasta entre execuções e máquinas. |
| `--ca-file` `<file>` | – | texto | `SETUPVIBE_CA_FILE` / `network.caFile` | não | R, M, O, L, S | Carrega um bundle PEM de CA adicional, para redes corporativas. |

#### Saída

Texto: cada etapa com `✓`, `-` ou `✗`, o resumo, as partes puladas e o caminho do log. No plano, `data` traz `dryRun`, `system`, `items`, `skipped`, `security` e `steps`. Na execução, `version`, `finishedAt`, `log`, `system`, `items`, `skipped`, `security`, `results` e `checks`. Com `--json`, cada evento do run log sai como uma linha JSON antes do envelope.

#### Efeitos persistentes

Instala os itens pelo método do inventário no macOS (Homebrew, mise, instalador oficial, Git ou arquivo verificado), escreve os blocos do shell e do tmux, grava a identidade do Git, entra na tailnet quando há chave, grava `selection.json`, `last-run.json`, `config.json` (com o registro do `init` quando os pré-requisitos passam), `~/.config/mise/mise.lock` e o run log em `~/.setupvibe/logs/`.

#### Permissões

Conta comum com sudo sem senha: fora do `--dry-run`, o `auto` roda `sudo -n true` antes de começar. Não precisa de TTY.

#### Recusas e exit codes

`--config` inválido, perfil ou ID desconhecido: `USAGE` (2). sudo que pede senha: `SUDO_PASSWORD` (13). Menos espaço livre que o exigido: `DISK_SPACE` (14). Rede, locale ou relógio fora do esperado: `NETWORK_OR_API` (5). Itens ou verificações com falha: `PARTIAL` (10). Reinício pendente: `REBOOT_PENDING` (20). Outra execução com a trava: `LOCKED` (30). Ctrl+C: `INTERRUPTED` (130). Sistema que o inventário não reconhece: `UNSUPPORTED_SYSTEM` (11).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora do macOS 12 ou mais novo em Intel ou Apple Silicon e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

Em qualquer command, `SUCCESS` (0) indica conclusão, `GENERIC_ERROR` (1) uma falha inesperada e `USAGE` (2) argumento, option ou subcommand inválido.

#### Limites

O `auto` da base comum não usa as unidades nativas do `init` do macOS: para Command Line Tools, Homebrew e o app Tailscale com diálogos e aprovação, rode `init --allow-elevation` antes. Uma etapa com falha não interrompe as seguintes. `--only` e `--exclude` não tiram dependências. `profile: "none"` no arquivo vale como base vazia; sem `profile`, entra o inventário inteiro. O resultado das instalações gráficas só se confirma em máquina real.

#### Exemplos

```bash
{{bin}} auto --dry-run   # plano completo sem alterar o Mac
```

```bash
{{bin}} auto --profile essencial --dry-run   # plano do perfil essencial
```

```bash
{{bin}} auto --profile essencial --exclude docker --json   # recorte do perfil com saída para automação
```

```bash
{{bin}} auto --config setupvibe.json --git-name Ana --git-email ana@example.com   # repete a seleção de outra máquina com a identidade do Git
```

```bash
{{bin}} auto --plan plano.json   # grava o plano em JSON e sai sem mudanças
```

### `{{bin}} list`

Mostra o inventário da edição macOS com o status de cada item nesta máquina, incluindo o catálogo Promovaweb.

#### Sintaxe

```bash
{{bin}} list [--category <id>] [--check]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--category` `<id>` | – | texto | todas | não | R, M, W, O, L, S | Mostra só uma categoria: `system`, `languages`, `terminal`, `shell`, `devops`, `network`, `ai` ou `promovaweb`. |
| `--check` | – | flag | `false` | não | R, M, O, L, S | Roda também a verificação de cada item selecionado. |

#### Saída

Texto: uma seção por categoria, com marcador, ID, versão e status. Com `--json`, `data` traz `system` e `items`; cada item tem `id`, `name`, `category`, `version`, `default`, `status`, `elsewhere` quando a cópia veio de outro gerenciador e `check` com `--check`. Com `--category promovaweb`, `data` ganha `projects`, `distributions` e `notice`.

#### Efeitos persistentes

Nenhum. `--check` roda os comandos de verificação, sem instalar nem remover.

#### Permissões

Conta comum. Não exige `init`.

#### Recusas e exit codes

`--category promovaweb` em sistema sem suporte ao catálogo: `UNSUPPORTED_SYSTEM` (11).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora do macOS 12 ou mais novo em Intel ou Apple Silicon e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

Em qualquer command, `SUCCESS` (0) indica conclusão, `GENERIC_ERROR` (1) uma falha inesperada e `USAGE` (2) argumento, option ou subcommand inválido.

#### Limites

O inventário do macOS tem 85 itens; `docs inventory` imprime a tabela completa. O status `other` indica uma cópia fora das pastas do mise, com o caminho ao lado. Uma categoria desconhecida devolve a lista vazia.

#### Exemplos

```bash
{{bin}} list   # inventário completo com o status de cada item
```

```bash
{{bin}} list --category ai   # só os agentes de IA
```

```bash
{{bin}} list --check   # status e verificação dos itens selecionados
```

```bash
{{bin}} list --category promovaweb --json   # CLIs da Promovaweb com distribuições e aviso
```

```bash
{{bin}} list --json | jq -r '.data.items[] | select(.status=="outdated") | .id'   # IDs com versão fixada nova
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

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora do macOS 12 ou mais novo em Intel ou Apple Silicon e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

Em qualquer command, `SUCCESS` (0) indica conclusão, `GENERIC_ERROR` (1) uma falha inesperada e `USAGE` (2) argumento, option ou subcommand inválido.

#### Limites

A data de instalação vem do registro de `selection.json`; sem ele, do último evento bem-sucedido do item nos logs; sem os dois, aparece como não registrada. `binary` é o caminho do programa no `PATH`, procurado também nas pastas do mise e em `~/.local/bin`; item de configuração ou sem programa próprio devolve `null`.

#### Exemplos

```bash
{{bin}} show composer   # a ficha completa do item
```

```bash
{{bin}} show docker --json   # a ficha em JSON para scripts
```

```bash
{{bin}} show node   # versões, método e caminho do programa
```

```bash
{{bin}} show jq   # o que depende do item e os pacotes que o trazem
```

```bash
{{bin}} show claude-code --json   # o campo `installedAt` em JSON
```

### `{{bin}} install`

Instala itens do inventário e as dependências, ou uma ferramenta do mise fora do inventário com `--external`.

#### Sintaxe

```bash
{{bin}} install <items>... [options]
{{bin}} install --external <tool[@version]> [options]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `items` | – | texto (repetível) | – | sim | R, M, W, O, L, S | IDs do inventário ou do catálogo Promovaweb. Com `--external`, uma ferramenta do mise, como `terraform` ou `terraform@1.13.4`. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--external` | – | flag | `false` | não | R, M, L, S | Instala uma ferramenta do mise fora do inventário, fixa a versão resolvida e grava em `external.json`. |
| `--force` | – | flag | `false` | não | R, M, O, L, S | Reinstala itens que já passam na verificação. |
| `--dry-run` | – | flag | `false` | não | R, M, W, O, L, S | Mostra o plano sem alterar a máquina. |
| `--confirm-security` | – | flag | `false` | não | R, M, O, L, S | Confirma as mudanças de firewall, fail2ban e SSH do módulo de segurança. Aceita pelo parser. Sem efeito no macOS, que não tem esse módulo. |
| `--verbose` | – | flag | `SETUPVIBE_VERBOSE` | não | R, M, O, L, S | Mostra a saída completa de cada comando durante a execução. |
| `--cache-dir` `<dir>` | – | texto | `SETUPVIBE_CACHE_DIR` / `network.cacheDir` | não | R, M, O, L, S | Reaproveita downloads desta pasta entre execuções e máquinas. |
| `--ca-file` `<file>` | – | texto | `SETUPVIBE_CA_FILE` / `network.caFile` | não | R, M, O, L, S | Carrega um bundle PEM de CA adicional, para redes corporativas. |

#### Saída

Texto: cada etapa e, na execução, o caminho do log. Com `--json`, `data` traz `dryRun`, `items` e `skipped` no plano; `log` e `results` na execução, com `checks` quando alguma verificação falha. Com `--external`, `tool` e `version`.

#### Efeitos persistentes

Instala pelo método do item no macOS (Homebrew, mise, instalador oficial, Git ou arquivo verificado) e atualiza `selection.json` com versão e status. Com `--external`, grava a ferramenta em `external.json`.

#### Permissões

Conta comum com `init` concluído. Usa sudo quando o método exige; sem terminal, o sudo precisa de regra sem senha.

#### Recusas e exit codes

Sem `init` concluído, ou item do catálogo ausente do inventário: `CONFIG` (3). ID desconhecido ou `--external` com mais de uma ferramenta: `USAGE` (2). Projeto distribuído só como skill (`brandfy`, `companify`, `termfy`, `herdrfy`) ou ferramenta que o mise não conhece: `NOT_FOUND` (6). CLI do catálogo sem suporte ao sistema: `UNSUPPORTED_SYSTEM` (11). Etapa ou verificação com falha: `PARTIAL` (10). sudo que pede senha sem terminal: `SUDO_PASSWORD` (13).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora do macOS 12 ou mais novo em Intel ou Apple Silicon e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

Em qualquer command, `SUCCESS` (0) indica conclusão, `GENERIC_ERROR` (1) uma falha inesperada e `USAGE` (2) argumento, option ou subcommand inválido.

#### Limites

Item aprovado na verificação é pulado, salvo `--force`. Dependências entram mesmo sem serem citadas. Uma cópia de outro gerenciador é preservada e o aviso mostra o caminho. Os CLIs da Promovaweb entram pelo mise na versão exata do catálogo, com `node` como dependência.

#### Exemplos

```bash
{{bin}} install docker   # instala o Docker e as dependências
```

```bash
{{bin}} install go rust --dry-run   # mostra as etapas sem instalar
```

```bash
{{bin}} install --external terraform@1.13.4   # fixa uma ferramenta fora do inventário
```

```bash
{{bin}} install specsfy --json   # instala um CLI da Promovaweb pelo mise
```

```bash
{{bin}} install node --force --cache-dir /tmp/setupvibe-cache   # reinstala reaproveitando downloads
```

### `{{bin}} remove`

Remove itens do inventário, ou uma ferramenta instalada com `install --external`.

#### Sintaxe

```bash
{{bin}} remove <items>... [options]
{{bin}} remove --external <tool> [options]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `items` | – | texto (repetível) | – | sim | R, M, W, O, L, S | IDs dos itens. Com `--external`, uma ferramenta registrada em `external.json`. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--external` | – | flag | `false` | não | R, M, W, L, S | Remove uma ferramenta instalada fora do inventário. |
| `--include-native` | – | flag | `false` | não | R, M, W, O, L, S | Remove também os pacotes do Homebrew, com `brew uninstall`. |
| `--force` | – | flag | `false` | não | R, M, W, O, L, S | Remove item adotado pelo `init` ou exigido por outro item selecionado. |
| `--yes` | `-y` | flag | `false` | sem terminal, ao aplicar | R, M, W, O, L, S | Confirma sem perguntar. |
| `--dry-run` | – | flag | `false` | não | R, M, W, O, L, S | Mostra o plano sem alterar a máquina. |

#### Saída

Texto: cada etapa e os itens recusados com o motivo. Com `--json`, `data` traz `dryRun` e `refused` no plano; `log` e `results` na execução.

#### Efeitos persistentes

Remove o que o SetupVibe instalou no espaço do usuário e atualiza `selection.json`. Com `--external`, tira a ferramenta de `external.json`. Pacotes do Homebrew só saem com `--include-native`.

#### Permissões

Pede confirmação no terminal; sem terminal, exige `--yes`. Usa sudo quando a remoção exige.

#### Recusas e exit codes

Sem `--yes` e sem terminal, ID desconhecido ou dependente selecionado sem `--force`: `USAGE` (2). Resposta negativa ou Ctrl+C: `INTERRUPTED` (130). Ferramenta externa desconhecida: `NOT_FOUND` (6). Etapa com falha: `PARTIAL` (10). Sistema que o inventário não reconhece: `UNSUPPORTED_SYSTEM` (11). sudo que pede senha sem terminal: `SUDO_PASSWORD` (13).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora do macOS 12 ou mais novo em Intel ou Apple Silicon e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

Em qualquer command, `SUCCESS` (0) indica conclusão, `GENERIC_ERROR` (1) uma falha inesperada e `USAGE` (2) argumento, option ou subcommand inválido.

#### Limites

Item que o `init` encontrou na máquina fica, salvo `--force`. `--dry-run` mostra o plano e não pede confirmação. As unidades do kit nativo (Command Line Tools, Homebrew, app Tailscale) não são desinstaladas por este command.

#### Exemplos

```bash
{{bin}} remove go --yes   # remove o Go instalado pelo SetupVibe
```

```bash
{{bin}} remove imagemagick --include-native --dry-run   # mostra a remoção do pacote do Homebrew
```

```bash
{{bin}} remove --external terraform --yes   # remove uma ferramenta de install --external
```

```bash
{{bin}} remove node --force --yes   # remove mesmo com outro item dependendo dele
```

```bash
{{bin}} remove go rust --yes --json   # remove dois itens e devolve o resultado em JSON
```

### `{{bin}} update`

Atualiza os itens selecionados cuja versão fixada mudou no inventário deste binário.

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

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--dry-run` | – | flag | `false` | não | R, M, W, O, L, S | Mostra o plano sem alterar a máquina. |
| `--confirm-security` | – | flag | `false` | não | R, M, W, O, L, S | Confirma as mudanças de firewall, fail2ban e SSH do módulo de segurança. Aceita pelo parser. Sem efeito no macOS, que não tem esse módulo. |
| `--verbose` | – | flag | `SETUPVIBE_VERBOSE` | não | R, M, W, O, L, S | Mostra a saída completa de cada comando durante a execução. |
| `--cache-dir` `<dir>` | – | texto | `SETUPVIBE_CACHE_DIR` / `network.cacheDir` | não | R, M, W, O, L, S | Reaproveita downloads desta pasta entre execuções e máquinas. |
| `--ca-file` `<file>` | – | texto | `SETUPVIBE_CA_FILE` / `network.caFile` | não | R, M, W, O, L, S | Carrega um bundle PEM de CA adicional, para redes corporativas. |

#### Saída

Texto: cada item que muda, de qual versão para qual, e as etapas. Com `--json`, `data` traz `outdated` (`id`, `from`, `to`) e, na execução, `log` e `results`, com `checks` quando houver falha.

#### Efeitos persistentes

Reinstala os itens desatualizados, atualiza `selection.json` e grava um run log.

#### Permissões

Conta comum com `init` concluído. Usa sudo quando o método exige.

#### Recusas e exit codes

Sem `init` concluído: `CONFIG` (3). Sistema que o inventário não reconhece: `UNSUPPORTED_SYSTEM` (11). Etapa ou verificação com falha: `PARTIAL` (10). sudo que pede senha sem terminal: `SUDO_PASSWORD` (13).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora do macOS 12 ou mais novo em Intel ou Apple Silicon e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

Em qualquer command, `SUCCESS` (0) indica conclusão, `GENERIC_ERROR` (1) uma falha inesperada e `USAGE` (2) argumento, option ou subcommand inválido.

#### Limites

Não consulta versões novas na internet: compara a seleção com o inventário embutido. Para trocar o binário, use `upgrade`. Itens de `external.json` ficam de fora.

#### Exemplos

```bash
{{bin}} update --dry-run   # mostra quais itens mudariam de versão
```

```bash
{{bin}} update   # reinstala os itens cuja versão fixada mudou
```

```bash
{{bin}} update --json   # outdated e resultado de cada etapa em JSON
```

```bash
{{bin}} update --verbose   # mostra a saída completa de cada comando
```

```bash
{{bin}} update --ca-file /etc/ssl/cert.pem --dry-run   # plano numa rede com CA própria
```

### `{{bin}} check`

Confere se os itens selecionados estão instalados nas versões fixadas.

#### Sintaxe

```bash
{{bin}} check [items]...
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `items` | – | texto (repetível) | `selection.json` ou o perfil `essencial` | não | R, M, W, O, L, S | IDs a conferir. Sem argumento, a seleção; sem seleção, o perfil `essencial`. |

##### Opções

Nenhuma.

#### Saída

Texto: uma linha por item, com `✓` ou `✗`, a saída da verificação e a versão esperada. Com `--json`, `data` traz `system` e `results` (`id`, `status`, `output`, `expected`).

#### Efeitos persistentes

Nenhum, além do status em `selection.json`: o item verificado que volta a
passar muda de `fail` para `ok`, e o resto do arquivo fica como está. Fora
isso, só roda os comandos de verificação.

#### Permissões

Conta comum.

#### Recusas e exit codes

ID desconhecido: `USAGE` (2). Item ausente ou fora da versão: `PARTIAL` (10). Sistema que o inventário não reconhece: `UNSUPPORTED_SYSTEM` (11).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora do macOS 12 ou mais novo em Intel ou Apple Silicon e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

Em qualquer command, `SUCCESS` (0) indica conclusão, `GENERIC_ERROR` (1) uma falha inesperada e `USAGE` (2) argumento, option ou subcommand inválido.

#### Limites

Itens `initOnly` e itens sem instalação no macOS não entram. Para o kit nativo (Command Line Tools, app Tailscale, sessão), use `doctor`.

#### Exemplos

```bash
{{bin}} check   # confere toda a seleção
```

```bash
{{bin}} check node php --json   # dois itens com resultado em JSON
```

```bash
{{bin}} check starship   # confere só o Starship e a versão fixada
```

```bash
{{bin}} check --json | jq '.data.results[] | select(.status=="fail")'   # só o que falhou
```

```bash
{{bin}} check node || echo falhou   # trata a falha num script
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

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora do macOS 12 ou mais novo em Intel ou Apple Silicon e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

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

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora do macOS 12 ou mais novo em Intel ou Apple Silicon e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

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

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora do macOS 12 ou mais novo em Intel ou Apple Silicon e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Mostra só os itens que a edição instala neste sistema.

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

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora do macOS 12 ou mais novo em Intel ou Apple Silicon e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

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

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora do macOS 12 ou mais novo em Intel ou Apple Silicon e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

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

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora do macOS 12 ou mais novo em Intel ou Apple Silicon e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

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

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora do macOS 12 ou mais novo em Intel ou Apple Silicon e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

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

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora do macOS 12 ou mais novo em Intel ou Apple Silicon e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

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

Agrupa a configuração do shell: `apply` escreve os blocos do SetupVibe e `remove` tira esses blocos.

#### Sintaxe

```bash
{{bin}} shell apply [--preset <name>] [--dry-run]
{{bin}} shell remove [--dry-run]
```

#### Argumentos e options

Grupo sem ação própria. Sem subcommand, imprime a ajuda e sai com `USAGE` (2); com `--json`, a ajuda vem no envelope de erro.

##### Argumentos posicionais

Nenhum.

##### Opções

Nenhuma.

#### Saída

Depende do subcommand. Veja `shell apply` e `shell remove`.

#### Efeitos persistentes

Os subcommands alteram `~/.zshrc`, `~/.tmux.conf` e os arquivos de `~/.setupvibe/shell/`.

#### Permissões

Escrita nos arquivos do seu home.

#### Recusas e exit codes

Subcommand ausente ou inválido: `USAGE` (2).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora do macOS 12 ou mais novo em Intel ou Apple Silicon e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

Em qualquer command, `SUCCESS` (0) indica conclusão, `GENERIC_ERROR` (1) uma falha inesperada e `USAGE` (2) argumento, option ou subcommand inválido.

#### Limites

O conteúdo fora dos marcadores não muda. Os blocos do perfil escritos pelo `init` (`.zshenv` e `.zshrc`) seguem o mesmo marcador.

#### Exemplos

```bash
{{bin}} shell apply --dry-run   # arquivos e blocos que seriam escritos
```

```bash
{{bin}} shell apply   # escreve bloco, aliases, preset e tmux
```

```bash
{{bin}} shell remove --dry-run   # o que sairia dos arquivos
```

```bash
{{bin}} shell remove   # tira só os blocos do SetupVibe
```

```bash
{{bin}} shell --help   # lista os dois subcommands
```

### `{{bin}} shell apply`

Escreve o bloco do SetupVibe no `~/.zshrc`, os aliases, o preset do Starship e a configuração do tmux.

#### Sintaxe

```bash
{{bin}} shell apply [--preset <name>] [--dry-run]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--dry-run` | – | flag | `false` | não | R, M, O, L, S | Mostra o plano sem alterar a máquina. |
| `--preset` `<name>` | – | texto | – | não | R, M, O, L, S | Aplica um preset de `starship preset --list` em `~/.setupvibe/shell/starship.toml`. |

#### Saída

Texto: cada etapa e o caminho do log. Com `--json`, `data` traz `dryRun` e `steps` no plano; `log` e `results` na execução.

#### Efeitos persistentes

Grava o bloco entre `# >>> setupvibe >>>` e `# <<< setupvibe <<<`, com os plugins `macos` e `tmux` do Oh My Zsh, os aliases em `~/.setupvibe/shell/aliases.sh` e `aliases-agents.sh`, o preset `gruvbox-rainbow` quando não há configuração do Starship, `~/.setupvibe/shell/tmux.conf` e os arquivos `.local` vazios. Faz backup em `~/.setupvibe/backups/` antes da primeira mudança. No macOS, não troca o shell de login.

#### Permissões

Escrita no seu home. Não exige TTY.

#### Recusas e exit codes

Etapa com falha: `PARTIAL` (10). sudo que pede senha sem terminal: `SUDO_PASSWORD` (13). Sistema que o inventário não reconhece: `UNSUPPORTED_SYSTEM` (11).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora do macOS 12 ou mais novo em Intel ou Apple Silicon e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

Em qualquer command, `SUCCESS` (0) indica conclusão, `GENERIC_ERROR` (1) uma falha inesperada e `USAGE` (2) argumento, option ou subcommand inválido.

#### Limites

O bloco é substituído inteiro a cada execução; suas linhas ficam em `~/.zshrc.local` e `~/.tmux.conf.local`. Alias que colide com programa, função ou alias existente é pulado. Uma `STARSHIP_CONFIG` já definida vence o preset.

#### Exemplos

```bash
{{bin}} shell apply --dry-run   # plano dos blocos e arquivos
```

```bash
{{bin}} shell apply   # aplica o bloco e os aliases
```

```bash
{{bin}} shell apply --preset tokyo-night   # troca o preset do Starship
```

```bash
{{bin}} shell apply --json   # resultado em JSON para um agente
```

```bash
{{bin}} shell apply && exec zsh -l   # aplica e recarrega o shell
```

### `{{bin}} shell remove`

Remove os blocos do SetupVibe de `~/.zshrc`, `~/.bashrc` e `~/.tmux.conf`, mantendo o resto dos arquivos.

#### Sintaxe

```bash
{{bin}} shell remove [--dry-run]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--dry-run` | – | flag | `false` | não | R, M, O, L, S | Mostra o plano sem alterar a máquina. |

#### Saída

Texto: cada etapa e o caminho do log. Com `--json`, `data` traz `dryRun` e `steps` no plano; `log` e `results` na execução.

#### Efeitos persistentes

Apaga só o conteúdo entre os marcadores. Os arquivos `.local`, os backups e os itens instalados ficam.

#### Permissões

Escrita nos arquivos do seu home.

#### Recusas e exit codes

Etapa com falha: `PARTIAL` (10).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora do macOS 12 ou mais novo em Intel ou Apple Silicon e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

Em qualquer command, `SUCCESS` (0) indica conclusão, `GENERIC_ERROR` (1) uma falha inesperada e `USAGE` (2) argumento, option ou subcommand inválido.

#### Limites

Não desinstala pacotes e não apaga `~/.setupvibe/`. O bloco do `.zshenv` escrito pelo `init` fica; o `doctor --fix` volta a escrever o do `.zshrc`. Para remover tudo, use `self uninstall`.

#### Exemplos

```bash
{{bin}} shell remove --dry-run   # mostra o que sairia dos arquivos
```

```bash
{{bin}} shell remove   # tira os blocos e mantém o resto
```

```bash
{{bin}} shell remove --json   # resultado em JSON
```

```bash
{{bin}} shell remove && exec zsh -l   # tira os blocos e recarrega o shell
```

```bash
{{bin}} shell remove && {{bin}} shell apply   # reescreve o bloco do zero
```

### `{{bin}} migrate`

Leva um Mac preparado pelo SetupVibe 1 (`desktop.sh`) para o SetupVibe 2, mantendo as suas configurações.

#### Sintaxe

```bash
{{bin}} migrate [--dry-run] [--remove-legacy <items>]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--dry-run` | – | flag | `false` | não | R, M, W, L, S | Mostra o plano sem alterar a máquina. |
| `--remove-legacy` `<items>` | – | texto | – | não | R, M, W, L, S | Sem terminal, duplicidades do SetupVibe 1 a remover: `go`, `rbenv`, `npm-global`, `nodesource` ou `all`, separadas por vírgula. |

#### Saída

Texto: o plano, as linhas que mudam de arquivo e as duplicidades mantidas. Com `--json`, `data` traz `v1`, `moved`, `removeLegacy` e `keptLegacy`; no plano, `dryRun` e `steps`; na execução, `log` e `results`.

#### Efeitos persistentes

Faz backup do `.zshrc` e do `.tmux.conf` antigos, move as linhas pessoais para `~/.zshrc.local` e `~/.tmux.conf.local`, escreve os blocos do SetupVibe 2, mantém `ssh_copy_id` como atalho, registra `migratedFromV1` em `config.json` e adota em `selection.json` os itens já instalados. Remove as duplicidades confirmadas.

#### Permissões

No terminal, pergunta uma vez por duplicidade. Sem terminal, remove só o que `--remove-legacy` lista. Usa sudo quando a remoção exige.

#### Recusas e exit codes

Valor desconhecido em `--remove-legacy`: `USAGE` (2). Sistema que o inventário não reconhece: `UNSUPPORTED_SYSTEM` (11). Etapa com falha: `PARTIAL` (10). sudo que pede senha sem terminal: `SUDO_PASSWORD` (13).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora do macOS 12 ou mais novo em Intel ou Apple Silicon e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

Em qualquer command, `SUCCESS` (0) indica conclusão, `GENERIC_ERROR` (1) uma falha inesperada e `USAGE` (2) argumento, option ou subcommand inválido.

#### Limites

Sem vestígios do SetupVibe 1, sai com 0 sem alterar nada. Segredos nas linhas movidas aparecem mascarados no plano. `nodesource` só existe em Linux; no Mac a duplicidade não é encontrada.

#### Exemplos

```bash
{{bin}} migrate --dry-run   # plano, linhas que mudam e duplicidades
```

```bash
{{bin}} migrate   # converte os arquivos e pergunta sobre cada duplicidade
```

```bash
{{bin}} migrate --remove-legacy go,rbenv   # sem terminal, remove só essas duplicidades
```

```bash
{{bin}} migrate --remove-legacy all   # sem terminal, remove todas as duplicidades
```

```bash
{{bin}} migrate --json --dry-run   # plano completo em JSON
```

### `{{bin}} upgrade`

Troca este binário pela release mais nova do canal, conferida pelo `SHA256SUMS` e, com o cosign instalado, pela assinatura Sigstore.

#### Sintaxe

```bash
{{bin}} upgrade [--check] [--channel <channel>] [--dry-run]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--check` | – | flag | `false` | não | R, M, W, WS, O, L, S | Só informa se existe versão nova. |
| `--channel` `<channel>` | – | `stable`, `beta` | `channel` de `config.json` / `stable` | não | R, M, W, WS, O, L, S | Canal de release consultado. |
| `--dry-run` | – | flag | `false` | não | R, M, W, WS, O, L, S | Mostra o plano de atualização (versão do `SEMVER`, asset e verificação `SHA256SUMS`) sem baixar nem alterar o binário. |

#### Saída

Texto: a versão atual, a nova e o resultado da verificação. Com `--json`, `data` traz `current`, `latest`, `minimum`, `changelog`, `updateAvailable`, `updateRequired`, `checkedAt`, `source` e, quando troca, `upgraded`, `path` e `signature` (`verified`, `skipped` ou `invalid`).

#### Efeitos persistentes

Baixa o binário `setupvibe-darwin-x64` ou `setupvibe-darwin-arm64` da release, confere o SHA-256 e substitui o executável no mesmo caminho. Grava o cache da consulta em `~/.setupvibe/state/update-check.json`.

#### Permissões

Escrita na pasta do binário. Não chama sudo sozinho; com o binário em `/usr/local/bin`, rode com sudo.

#### Recusas e exit codes

Sem rede, `version.json` ilegível ou assinatura inválida: `NETWORK_OR_API` (5). Sem permissão para trocar o arquivo: `PERMISSION` (7). Plataforma sem binário na release: `UNSUPPORTED_SYSTEM` (11). Execução a partir do código-fonte: `USAGE` (2).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora do macOS 12 ou mais novo em Intel ou Apple Silicon e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

Em qualquer command, `SUCCESS` (0) indica conclusão, `GENERIC_ERROR` (1) uma falha inesperada e `USAGE` (2) argumento, option ou subcommand inválido.

#### Limites

Só troca binários compilados. Sem cosign, a conferência fica no SHA-256 e o texto avisa. Para itens do inventário, use `update`.

#### Exemplos

```bash
{{bin}} upgrade --check   # só informa se existe versão nova
```

```bash
{{bin}} upgrade   # baixa, confere e troca o binário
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

Agrupa as skills do catálogo por agente e escopo. Argumentos depois de `--` vão para o Vercel Skills.

#### Sintaxe

```bash
{{bin}} skill <list|install|update|remove> [id] [--agent <agent>] [--scope <scope>]
{{bin}} skill -- <args>...
```

#### Argumentos e options

Grupo sem ação própria. Sem subcommand, imprime a ajuda e sai com `USAGE` (2); com `--json`, a ajuda vem no envelope de erro.

##### Argumentos posicionais

Nenhum.

##### Opções

Nenhuma.

#### Saída

Depende do subcommand.

#### Efeitos persistentes

Os subcommands gravam nas pastas de skills do agente, com recibo em `~/.setupvibe/`.

#### Permissões

Conta comum da sessão.

#### Recusas e exit codes

Subcommand ausente ou inválido: `USAGE` (2).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora do macOS 12 ou mais novo em Intel ou Apple Silicon e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

Em qualquer command, `SUCCESS` (0) indica conclusão, `GENERIC_ERROR` (1) uma falha inesperada e `USAGE` (2) argumento, option ou subcommand inválido.

#### Limites

O catálogo tem as skills do grupo `promovaweb` e a `better-accessibility` do grupo `recommended`. A forma com `--` roda o subcommand oculto `skill vercel`.

#### Exemplos

```bash
{{bin}} skill list   # skills do Codex no projeto atual
```

```bash
{{bin}} skill install promovaweb --dry-run   # plano do grupo promovaweb
```

```bash
{{bin}} skill update --scope user   # atualiza as skills gerenciadas na conta
```

```bash
{{bin}} skill remove recommended --agent claude-code   # tira o grupo recommended do Claude Code
```

```bash
{{bin}} skill -- list   # repassa list ao Vercel Skills
```

### `{{bin}} skill list`

Lista as skills do catálogo com revisão, destino e estado para o agente e o escopo escolhidos.

#### Sintaxe

```bash
{{bin}} skill list [id] [--agent <agent>] [--scope <scope>]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | – | texto | – | não | R, M, W, O | ID de uma skill do catálogo, como `herdrfy` ou `specsfy-setup`, ou um grupo: `promovaweb` ou `recommended`. Sem ele, todas as skills gerenciadas no escopo. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--agent` `<agent>` | – | `codex`, `claude-code`, `opencode`, `antigravity-cli` | `codex` | não | R, M, W, O | Agente que lê a skill. Codex, OpenCode e Antigravity usam `.agents/skills`; Claude Code usa `.claude/skills`. |
| `--scope` `<scope>` | – | `project`, `user` | `project` | não | R, M, W, O | `project` grava na pasta atual; `user` grava no home da sessão (ou em `CLAUDE_CONFIG_DIR` no Claude Code). |

#### Saída

Texto: uma linha por skill com o efeito e o destino. Com `--json`, `data` traz o relatório por skill: ID, revisão, destino, status, donos (agentes) e mudanças; no plano, o `argv` que rodaria.

#### Efeitos persistentes

Nenhum. Só lê as pastas e os recibos.

#### Permissões

Leitura do projeto e do home.

#### Recusas e exit codes

ID fora do catálogo: `NOT_FOUND` (6). Pasta ilegível: `CONFIG` (3) ou `PERMISSION` (7). Leitura parcial: `PARTIAL` (10). Sistema fora do catálogo: `UNSUPPORTED_SYSTEM` (11).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora do macOS 12 ou mais novo em Intel ou Apple Silicon e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

Em qualquer command, `SUCCESS` (0) indica conclusão, `GENERIC_ERROR` (1) uma falha inesperada e `USAGE` (2) argumento, option ou subcommand inválido.

#### Limites

Uma cópia alterada fora do SetupVibe aparece como `modified`; uma pasta que o SetupVibe não criou, como `external`.

#### Exemplos

```bash
{{bin}} skill list   # skills do Codex no projeto atual
```

```bash
{{bin}} skill list herdrfy --agent claude-code   # uma skill no Claude Code
```

```bash
{{bin}} skill list promovaweb --scope user   # grupo promovaweb na conta
```

```bash
{{bin}} skill list --agent opencode --json   # relatório do OpenCode em JSON
```

```bash
{{bin}} skill list recommended --agent antigravity-cli   # grupo recommended no Antigravity
```

### `{{bin}} skill install`

Instala uma skill ou um grupo do catálogo na revisão fixada, conferida por SHA-256.

#### Sintaxe

```bash
{{bin}} skill install <id> [--agent <agent>] [--scope <scope>] [--dry-run]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | – | texto | – | sim | R, M, W, O | ID de uma skill do catálogo, como `herdrfy` ou `specsfy-setup`, ou um grupo: `promovaweb` ou `recommended`. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--agent` `<agent>` | – | `codex`, `claude-code`, `opencode`, `antigravity-cli` | `codex` | não | R, M, W, O | Agente que lê a skill. Codex, OpenCode e Antigravity usam `.agents/skills`; Claude Code usa `.claude/skills`. |
| `--scope` `<scope>` | – | `project`, `user` | `project` | não | R, M, W, O | `project` grava na pasta atual; `user` grava no home da sessão (ou em `CLAUDE_CONFIG_DIR` no Claude Code). |
| `--dry-run` | – | flag | `false` | não | R, M, W, O | Mostra o plano sem alterar a máquina. |

#### Saída

Texto: uma linha por skill com o efeito e o destino. Com `--json`, `data` traz o relatório por skill: ID, revisão, destino, status, donos (agentes) e mudanças; no plano, o `argv` que rodaria.

#### Efeitos persistentes

Baixa a skill com `npx skills` pelo Node do mise numa pasta temporária, confere e publica em `.agents/skills/<id>` ou `.claude/skills/<id>`, com recibo.

#### Permissões

Conta comum da sessão, com mise e Node da edição.

#### Recusas e exit codes

ID fora do catálogo, ou `update` de uma skill que não foi instalada: `NOT_FOUND` (6); `NOT_FOUND` também quando falta o mise ou o Node da edição. Cópia alterada fora do SetupVibe, `CLAUDE_CONFIG_DIR` relativo ou falha ao operar a pasta: `CONFIG` (3). Sem permissão de escrita no destino: `PERMISSION` (7). Download pelo `npx skills` com falha: `NETWORK_OR_API` (5). Sem espaço: `DISK_SPACE` (14). Outra operação com a trava: `LOCKED` (30). Parte das skills de um grupo com falha: `PARTIAL` (10). Sistema fora do catálogo: `UNSUPPORTED_SYSTEM` (11). Escrita como root: `ROOT` (12).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora do macOS 12 ou mais novo em Intel ou Apple Silicon e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

Em qualquer command, `SUCCESS` (0) indica conclusão, `GENERIC_ERROR` (1) uma falha inesperada e `USAGE` (2) argumento, option ou subcommand inválido.

#### Limites

Uma cópia alterada fora do SetupVibe é preservada. O download exige rede.

#### Exemplos

```bash
{{bin}} skill install herdrfy   # instala no Codex, no projeto atual
```

```bash
{{bin}} skill install promovaweb --dry-run   # plano do grupo sem baixar
```

```bash
{{bin}} skill install specsfy-setup --agent claude-code --scope user   # instala para o Claude Code na conta
```

```bash
{{bin}} skill install better-accessibility --agent opencode   # skill recomendada no OpenCode
```

```bash
{{bin}} skill install recommended --json   # grupo recommended com relatório em JSON
```

### `{{bin}} skill update`

Atualiza para a revisão do catálogo as skills gerenciadas no escopo.

#### Sintaxe

```bash
{{bin}} skill update [id] [--agent <agent>] [--scope <scope>] [--dry-run]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | – | texto | – | não | R, M, W, O | ID de uma skill do catálogo, como `herdrfy` ou `specsfy-setup`, ou um grupo: `promovaweb` ou `recommended`. Sem ele, todas as skills gerenciadas no escopo. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--agent` `<agent>` | – | `codex`, `claude-code`, `opencode`, `antigravity-cli` | `codex` | não | R, M, W, O | Agente que lê a skill. Codex, OpenCode e Antigravity usam `.agents/skills`; Claude Code usa `.claude/skills`. |
| `--scope` `<scope>` | – | `project`, `user` | `project` | não | R, M, W, O | `project` grava na pasta atual; `user` grava no home da sessão (ou em `CLAUDE_CONFIG_DIR` no Claude Code). |
| `--dry-run` | – | flag | `false` | não | R, M, W, O | Mostra o plano sem alterar a máquina. |

#### Saída

Texto: uma linha por skill com o efeito e o destino. Com `--json`, `data` traz o relatório por skill: ID, revisão, destino, status, donos (agentes) e mudanças; no plano, o `argv` que rodaria.

#### Efeitos persistentes

Troca a pasta da skill pela revisão nova e atualiza o recibo.

#### Permissões

Conta comum da sessão, com mise e Node da edição.

#### Recusas e exit codes

ID fora do catálogo, ou `update` de uma skill que não foi instalada: `NOT_FOUND` (6); `NOT_FOUND` também quando falta o mise ou o Node da edição. Cópia alterada fora do SetupVibe, `CLAUDE_CONFIG_DIR` relativo ou falha ao operar a pasta: `CONFIG` (3). Sem permissão de escrita no destino: `PERMISSION` (7). Download pelo `npx skills` com falha: `NETWORK_OR_API` (5). Sem espaço: `DISK_SPACE` (14). Outra operação com a trava: `LOCKED` (30). Parte das skills de um grupo com falha: `PARTIAL` (10). Sistema fora do catálogo: `UNSUPPORTED_SYSTEM` (11). Escrita como root: `ROOT` (12).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora do macOS 12 ou mais novo em Intel ou Apple Silicon e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

Em qualquer command, `SUCCESS` (0) indica conclusão, `GENERIC_ERROR` (1) uma falha inesperada e `USAGE` (2) argumento, option ou subcommand inválido.

#### Limites

Skills que não foram instaladas pelo SetupVibe ficam de fora.

#### Exemplos

```bash
{{bin}} skill update   # atualiza as skills do Codex no projeto
```

```bash
{{bin}} skill update --scope user --dry-run   # mostra o que muda na conta
```

```bash
{{bin}} skill update herdrfy --agent claude-code   # uma skill no Claude Code
```

```bash
{{bin}} skill update promovaweb --json   # grupo promovaweb com relatório
```

```bash
{{bin}} skill update --agent antigravity-cli --scope user   # skills do Antigravity na conta
```

### `{{bin}} skill remove`

Remove a skill ou o grupo gerenciado pelo SetupVibe.

#### Sintaxe

```bash
{{bin}} skill remove <id> [--agent <agent>] [--scope <scope>] [--dry-run]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | – | texto | – | sim | R, M, W, O | ID de uma skill do catálogo, como `herdrfy` ou `specsfy-setup`, ou um grupo: `promovaweb` ou `recommended`. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--agent` `<agent>` | – | `codex`, `claude-code`, `opencode`, `antigravity-cli` | `codex` | não | R, M, W, O | Agente que lê a skill. Codex, OpenCode e Antigravity usam `.agents/skills`; Claude Code usa `.claude/skills`. |
| `--scope` `<scope>` | – | `project`, `user` | `project` | não | R, M, W, O | `project` grava na pasta atual; `user` grava no home da sessão (ou em `CLAUDE_CONFIG_DIR` no Claude Code). |
| `--dry-run` | – | flag | `false` | não | R, M, W, O | Mostra o plano sem alterar a máquina. |

#### Saída

Texto: uma linha por skill com o efeito e o destino. Com `--json`, `data` traz o relatório por skill: ID, revisão, destino, status, donos (agentes) e mudanças; no plano, o `argv` que rodaria.

#### Efeitos persistentes

Apaga a pasta da skill e o recibo quando o agente é o último dono.

#### Permissões

Escrita na pasta de destino.

#### Recusas e exit codes

ID fora do catálogo, ou `update` de uma skill que não foi instalada: `NOT_FOUND` (6); `NOT_FOUND` também quando falta o mise ou o Node da edição. Cópia alterada fora do SetupVibe, `CLAUDE_CONFIG_DIR` relativo ou falha ao operar a pasta: `CONFIG` (3). Sem permissão de escrita no destino: `PERMISSION` (7). Download pelo `npx skills` com falha: `NETWORK_OR_API` (5). Sem espaço: `DISK_SPACE` (14). Outra operação com a trava: `LOCKED` (30). Parte das skills de um grupo com falha: `PARTIAL` (10). Sistema fora do catálogo: `UNSUPPORTED_SYSTEM` (11). Escrita como root: `ROOT` (12).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora do macOS 12 ou mais novo em Intel ou Apple Silicon e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

Em qualquer command, `SUCCESS` (0) indica conclusão, `GENERIC_ERROR` (1) uma falha inesperada e `USAGE` (2) argumento, option ou subcommand inválido.

#### Limites

Uma cópia alterada fora do SetupVibe é preservada.

#### Exemplos

```bash
{{bin}} skill remove herdrfy   # remove do Codex no projeto
```

```bash
{{bin}} skill remove promovaweb --dry-run   # mostra o que sairia
```

```bash
{{bin}} skill remove recommended --agent claude-code --scope user   # tira o grupo do Claude Code na conta
```

```bash
{{bin}} skill remove designfy --agent opencode --json   # uma skill do OpenCode com relatório
```

```bash
{{bin}} skill remove better-accessibility --agent antigravity-cli   # skill recomendada do Antigravity
```

### `{{bin}} skill vercel`

Subcommand oculto que repassa ao Vercel Skills os argumentos escritos depois de `skill --`.

#### Sintaxe

```bash
{{bin}} skill -- <args>...
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `args` | – | texto (repetível) | – | não | R, M, W, O | Argumentos do Vercel Skills, depois de `--`. |

##### Opções

Nenhuma.

#### Saída

Texto: a saída do próprio Vercel Skills. Com `--json`, `data` traz `command`, `exitCode` e `output`.

#### Efeitos persistentes

Os do subcommand do Vercel Skills; instalar e remover gravam nas pastas do agente.

#### Permissões

As do Vercel Skills e da pasta de destino.

#### Recusas e exit codes

Sistema fora do catálogo: `UNSUPPORTED_SYSTEM` (11). Falha do Vercel Skills: `GENERIC_ERROR` (1).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora do macOS 12 ou mais novo em Intel ou Apple Silicon e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

Em qualquer command, `SUCCESS` (0) indica conclusão, `GENERIC_ERROR` (1) uma falha inesperada e `USAGE` (2) argumento, option ou subcommand inválido.

#### Limites

Não aparece no `--help`. Sem o item `skills`, roda `npx skills` na versão fixada, o que exige rede.

#### Exemplos

```bash
{{bin}} skill -- list   # skills instaladas pelo Vercel Skills
```

```bash
{{bin}} skill -- add promovaweb/herdrfy -g -a claude-code   # instala uma skill no Claude Code global
```

```bash
{{bin}} skill -- update   # atualiza as skills instaladas
```

```bash
{{bin}} skill -- list --json   # saída do Vercel Skills dentro do envelope
```

```bash
{{bin}} skill -- remove herdrfy -g   # remove a skill global
```

### `{{bin}} report`

Gera um relatório em Markdown deste Mac para anexar a uma issue do GitHub, sem segredos.

#### Sintaxe

```bash
{{bin}} report [--output <file>]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--output` `<file>` | – | texto | stdout | não | R, M, W, WS, O, L, S | Grava o relatório no arquivo. |

#### Saída

Texto: o Markdown. Com `--json`, `data.markdown`. Com `--output`, o texto confirma o arquivo.

#### Efeitos persistentes

Cria o arquivo de `--output`. Não altera o estado do SetupVibe.

#### Permissões

Conta comum. Não exige TTY.

#### Recusas e exit codes

O registro não declara código próprio além dos comuns; uma falha ao gravar o arquivo sai como `GENERIC_ERROR` (1).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora do macOS 12 ou mais novo em Intel ou Apple Silicon e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

Em qualquer command, `SUCCESS` (0) indica conclusão, `GENERIC_ERROR` (1) uma falha inesperada e `USAGE` (2) argumento, option ou subcommand inválido.

#### Limites

Inclui sistema, achados do doctor, itens, apps externos, última execução e o fim do log, com valores sensíveis mascarados.

#### Exemplos

```bash
{{bin}} report   # imprime o relatório para a issue
```

```bash
{{bin}} report --output report.md   # grava o relatório em arquivo
```

```bash
{{bin}} report --json   # Markdown em data.markdown
```

```bash
{{bin}} report --output report.md && gh issue create --body-file report.md   # abre a issue com o relatório
```

```bash
{{bin}} report | pbcopy   # copia o relatório para a área de transferência do macOS
```

### `{{bin}} self`

Agrupa os commands que gerenciam a própria instalação do SetupVibe.

#### Sintaxe

```bash
{{bin}} self uninstall [options]
```

#### Argumentos e options

Grupo sem ação própria. Sem subcommand, imprime a ajuda e sai com `USAGE` (2); com `--json`, a ajuda vem no envelope de erro.

##### Argumentos posicionais

Nenhum.

##### Opções

Nenhuma.

#### Saída

Depende do subcommand. Veja `self uninstall`.

#### Efeitos persistentes

O subcommand remove arquivos e configurações do SetupVibe.

#### Permissões

Conta comum; sudo para a regra em `/etc/sudoers.d/` quando ela existe.

#### Recusas e exit codes

Subcommand ausente ou inválido: `USAGE` (2).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora do macOS 12 ou mais novo em Intel ou Apple Silicon e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

Em qualquer command, `SUCCESS` (0) indica conclusão, `GENERIC_ERROR` (1) uma falha inesperada e `USAGE` (2) argumento, option ou subcommand inválido.

#### Limites

Rode `self uninstall --dry-run` antes de remover.

#### Exemplos

```bash
{{bin}} self uninstall --dry-run   # plano de remoção sem alterar nada
```

```bash
{{bin}} self uninstall --yes   # remove o SetupVibe e os dados
```

```bash
{{bin}} self uninstall --yes --keep-data   # remove o binário e mantém ~/.setupvibe
```

```bash
{{bin}} self uninstall --items --dry-run   # inclui os itens do espaço do usuário no plano
```

```bash
{{bin}} self --help   # lista o subcommand
```

### `{{bin}} self uninstall`

Remove o SetupVibe deste Mac: blocos do shell, regra de sudo, binário e estado. Backups e dados do Portainer ficam.

#### Sintaxe

```bash
{{bin}} self uninstall [--items] [--keep-data] [--yes] [--dry-run]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--items` | – | flag | `false` | não | R, M, W, O, L, S | Remove também os itens selecionados instalados no espaço do usuário. |
| `--keep-data` | – | flag | `false` | não | R, M, W, O, L, S | Mantém `~/.setupvibe/` (estado, logs e backups). |
| `--yes` | `-y` | flag | `false` | sem terminal, ao aplicar | R, M, W, O, L, S | Confirma sem perguntar. |
| `--dry-run` | – | flag | `false` | não | R, M, W, O, L, S | Mostra o plano sem alterar a máquina. |

#### Saída

Texto: cada etapa e o resumo. Com `--json`, `data` traz `dryRun` e `steps` no plano; `results` na execução e, com `--keep-data`, `log`.

#### Efeitos persistentes

Remove os blocos do shell, a regra `/etc/sudoers.d/90-setupvibe-<user>` quando existe, os binários em `~/.local/bin` e `/usr/local/bin` e, sem `--keep-data`, `~/.setupvibe/`. Com `--items`, remove os itens selecionados. Command Line Tools, Homebrew e o app Tailscale ficam.

#### Permissões

Pede confirmação no terminal; sem terminal, exige `--yes`. sudo para a regra de sudo e para o binário em `/usr/local/bin`.

#### Recusas e exit codes

Sem `--yes` e sem terminal: `USAGE` (2). Resposta negativa: `INTERRUPTED` (130). Etapa com falha: `PARTIAL` (10). sudo que pede senha sem terminal: `SUDO_PASSWORD` (13).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora do macOS 12 ou mais novo em Intel ou Apple Silicon e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

Em qualquer command, `SUCCESS` (0) indica conclusão, `GENERIC_ERROR` (1) uma falha inesperada e `USAGE` (2) argumento, option ou subcommand inválido.

#### Limites

Seus arquivos e os `.local` ficam. Sem `--keep-data`, a execução não grava run log, porque a pasta de logs é apagada.

#### Exemplos

```bash
{{bin}} self uninstall --dry-run   # plano sem alterar nada
```

```bash
{{bin}} self uninstall --yes --keep-data   # remove o binário e mantém o estado
```

```bash
{{bin}} self uninstall --items --yes   # remove também os itens do usuário
```

```bash
{{bin}} self uninstall --dry-run --json   # plano em JSON
```

```bash
{{bin}} self uninstall -y   # remove sem perguntar
```

### `{{bin}} ssh`

Agrupa o acesso de saída com o cliente OpenSSH do macOS: chaves locais, envio da chave e teste da conexão.

#### Sintaxe

```bash
{{bin}} ssh key list
{{bin}} ssh key create --name <name> [--no-passphrase]
{{bin}} ssh copy-id <target> [--key <file.pub>] [--port <port>]
{{bin}} ssh test <target> [--key <file.pub>] [--port <port>]
```

#### Argumentos e options

Grupo sem ação própria. Sem subcommand, imprime a ajuda e sai com `USAGE` (2); com `--json`, a ajuda vem no envelope de erro.

##### Argumentos posicionais

Nenhum.

##### Opções

Nenhuma.

#### Saída

Depende do subcommand.

#### Efeitos persistentes

Os subcommands leem e criam chaves em `~/.ssh` e gravam a chave pública no servidor remoto.

#### Permissões

Conta comum com o OpenSSH no `PATH`.

#### Recusas e exit codes

Subcommand ausente ou inválido: `USAGE` (2).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora do macOS 12 ou mais novo em Intel ou Apple Silicon e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

Em qualquer command, `SUCCESS` (0) indica conclusão, `GENERIC_ERROR` (1) uma falha inesperada e `USAGE` (2) argumento, option ou subcommand inválido.

#### Limites

Não configura servidor SSH no Mac. A chave do host remoto precisa estar em `known_hosts`.

#### Exemplos

```bash
{{bin}} ssh key list   # chaves públicas e impressões digitais
```

```bash
{{bin}} ssh key create --name work   # par Ed25519 com senha
```

```bash
{{bin}} ssh copy-id dev@vps   # envia a chave padrão e testa
```

```bash
{{bin}} ssh test dev@vps --key ~/.ssh/work.pub   # testa o acesso por uma chave
```

```bash
{{bin}} ssh --help   # lista os subcommands
```

### `{{bin}} ssh key`

Agrupa as chaves locais de `~/.ssh`.

#### Sintaxe

```bash
{{bin}} ssh key list
{{bin}} ssh key create --name <name> [--no-passphrase]
```

#### Argumentos e options

Grupo sem ação própria. Sem subcommand, imprime a ajuda e sai com `USAGE` (2); com `--json`, a ajuda vem no envelope de erro.

##### Argumentos posicionais

Nenhum.

##### Opções

Nenhuma.

#### Saída

Depende do subcommand.

#### Efeitos persistentes

`create` grava um par novo em `~/.ssh`; `list` só lê.

#### Permissões

Conta comum com `ssh-keygen` no `PATH`.

#### Recusas e exit codes

Subcommand ausente ou inválido: `USAGE` (2).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora do macOS 12 ou mais novo em Intel ou Apple Silicon e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

Em qualquer command, `SUCCESS` (0) indica conclusão, `GENERIC_ERROR` (1) uma falha inesperada e `USAGE` (2) argumento, option ou subcommand inválido.

#### Limites

Só gera chaves Ed25519.

#### Exemplos

```bash
{{bin}} ssh key list --json   # chaves em JSON
```

```bash
{{bin}} ssh key create --name work   # nova chave com senha
```

```bash
{{bin}} ssh key create --name ci --no-passphrase   # chave sem senha para automação
```

```bash
{{bin}} ssh key list   # lista as chaves
```

```bash
{{bin}} ssh key --help   # lista list e create
```

### `{{bin}} ssh key list`

Lista as chaves públicas de `~/.ssh` com a impressão digital SHA-256 de cada uma.

#### Sintaxe

```bash
{{bin}} ssh key list
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

Nenhuma.

#### Saída

Texto: uma linha por arquivo `.pub` com o caminho e a impressão digital, ou `No public key found.`. Com `--json`, `data.keys` com `path` e `fingerprint` ou `error`.

#### Efeitos persistentes

Nenhum.

#### Permissões

Leitura de `~/.ssh`.

#### Recusas e exit codes

`ssh-keygen` ausente: `NOT_FOUND` (6). Algum arquivo `.pub` inválido: `PARTIAL` (10), com o erro na linha dele. Fora do macOS: `UNSUPPORTED_SYSTEM` (11). Como root: `ROOT` (12).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora do macOS 12 ou mais novo em Intel ou Apple Silicon e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

Em qualquer command, `SUCCESS` (0) indica conclusão, `GENERIC_ERROR` (1) uma falha inesperada e `USAGE` (2) argumento, option ou subcommand inválido.

#### Limites

Lê só os arquivos `.pub` na raiz de `~/.ssh`, em ordem alfabética.

#### Exemplos

```bash
{{bin}} ssh key list   # chaves e impressões digitais
```

```bash
{{bin}} ssh key list --json   # lista em data.keys
```

```bash
{{bin}} ssh key list --json | jq -r '.data.keys[].path'   # só os caminhos
```

```bash
{{bin}} ssh key list --no-color   # texto sem cores
```

```bash
{{bin}} ssh key list | grep work   # procura uma chave pelo nome
```

### `{{bin}} ssh key create`

Cria um par Ed25519 em `~/.ssh` com o nome escolhido.

#### Sintaxe

```bash
{{bin}} ssh key create --name <name> [--no-passphrase]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--name` `<name>` | – | texto | – | sim | M, W | Nome do par em `~/.ssh`: até 64 letras, dígitos, hífen ou sublinhado. |
| `--no-passphrase` | – | flag | `false` | não | M, W | Cria a chave privada sem senha. Sem esta option, o `ssh-keygen` pede a senha no terminal. |

#### Saída

Texto: o caminho da chave pública e a impressão digital. Com `--json`, `data.publicKey` e `data.fingerprint`.

#### Efeitos persistentes

Cria `~/.ssh` com modo 0700 quando falta e grava `~/.ssh/<name>` e `~/.ssh/<name>.pub` por link exclusivo, sem sobrescrever arquivo existente.

#### Permissões

Terminal para digitar a senha, salvo com `--no-passphrase`.

#### Recusas e exit codes

Nome inválido, par já existente, ou senha pedida sem terminal ou com `--json`: `USAGE` (2). `ssh-keygen` que não termina a geração: `CREDENTIALS` (4). `ssh-keygen` ausente: `NOT_FOUND` (6). Fora do macOS: `UNSUPPORTED_SYSTEM` (11). Como root: `ROOT` (12).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora do macOS 12 ou mais novo em Intel ou Apple Silicon e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

Em qualquer command, `SUCCESS` (0) indica conclusão, `GENERIC_ERROR` (1) uma falha inesperada e `USAGE` (2) argumento, option ou subcommand inválido.

#### Limites

Nomes reservados do Windows (`con`, `nul`, `com1` e similares) são recusados para manter o par portável. Não adiciona a chave ao `ssh-agent` nem ao Keychain.

#### Exemplos

```bash
{{bin}} ssh key create --name work   # pede a senha no terminal
```

```bash
{{bin}} ssh key create --name ci --no-passphrase   # chave sem senha para automação
```

```bash
{{bin}} ssh key create --name deploy --no-passphrase --json   # caminho e impressão digital em JSON
```

```bash
{{bin}} ssh key create --name github_pessoal   # nome com sublinhado
```

```bash
{{bin}} ssh key create --name vps-1 --no-passphrase && {{bin}} ssh copy-id dev@vps --key ~/.ssh/vps-1.pub   # cria e envia a chave
```

### `{{bin}} ssh copy-id`

Envia a chave pública a um servidor Unix já conhecido e testa uma sessão nova só por chave.

#### Sintaxe

```bash
{{bin}} ssh copy-id <target> [--key <file.pub>] [--port <port>]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `target` | – | texto | – | sim | R, M, W, O, L, S | Conta e endereço do servidor, como `dev@vps`, `vps` ou `dev@[2001:db8::1]`. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--key` `<file.pub>` | – | texto | `~/.ssh/id_ed25519.pub`, `id_ecdsa.pub`, `id_rsa.pub` | não | R, M, W, O, L, S | Chave pública enviada. Sem a option, a primeira chave padrão encontrada. |
| `--port` `<port>` | – | inteiro de 1 a 65535 | `22` | não | R, M, W, O, L, S | Porta do servidor SSH. |

#### Saída

Texto: `Key-based access verified on <target>.` ou a orientação da falha. Com `--json`, `data` traz `target`, `port`, `publicKey`, `fingerprint`, `paired: true` e `verified`.

#### Efeitos persistentes

No servidor, acrescenta a chave ao `~/.ssh/authorized_keys` uma única vez, com `umask 077` e trava de arquivo, sem o comentário local. Nada muda no Mac.

#### Permissões

A primeira conexão usa a senha do servidor, digitada no terminal. Sem terminal ou com `--json`, roda em `BatchMode` e só funciona com outra chave já aceita.

#### Recusas e exit codes

Destino ou porta inválidos, ou `--key` sem arquivo `.pub`: `USAGE` (2). Cliente OpenSSH ausente: `NOT_FOUND` (6). Envio recusado, host fora do `known_hosts` ou teste que não confirma a chave: `PARTIAL` (10). Fora do macOS: `UNSUPPORTED_SYSTEM` (11). Como root: `ROOT` (12).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora do macOS 12 ou mais novo em Intel ou Apple Silicon e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

Em qualquer command, `SUCCESS` (0) indica conclusão, `GENERIC_ERROR` (1) uma falha inesperada e `USAGE` (2) argumento, option ou subcommand inválido.

#### Limites

Exige a chave do host em `known_hosts` (`StrictHostKeyChecking=yes`): confirme a impressão digital por um canal confiável antes. O teste só passa quando o servidor aceita a chave escolhida, lida da saída detalhada. O servidor precisa de `sh`, `awk` e `flock`.

#### Exemplos

```bash
{{bin}} ssh copy-id dev@vps   # envia a chave padrão e testa
```

```bash
{{bin}} ssh copy-id dev@vps --key ~/.ssh/work.pub --port 2222   # chave e porta escolhidas
```

```bash
{{bin}} ssh copy-id deploy@192.0.2.10 --json   # resultado em JSON
```

```bash
{{bin}} ssh copy-id vps --key ~/.ssh/ci.pub   # usa o usuário do ssh_config
```

```bash
{{bin}} ssh copy-id dev@vps && {{bin}} ssh test dev@vps   # envia e confere de novo
```

### `{{bin}} ssh test`

Testa uma conexão só por chave, sem pedir senha.

#### Sintaxe

```bash
{{bin}} ssh test <target> [--key <file.pub>] [--port <port>]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `target` | – | texto | – | sim | M, W | Conta e endereço do servidor, como `dev@vps`. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--key` `<file.pub>` | – | texto | – | não | M, W | Chave pública da identidade testada. Sem a option, o teste usa as identidades do `ssh_config` e do `ssh-agent`. |
| `--port` `<port>` | – | inteiro de 1 a 65535 | `22` | não | M, W | Porta do servidor SSH. |

#### Saída

Texto: `Key-based access verified on <target>.` ou a orientação da falha. Com `--json`, `data` traz `target`, `port`, `publicKey`, `fingerprint`, `paired: false` e `verified`.

#### Efeitos persistentes

Nenhum. Roda `true` no servidor e sai.

#### Permissões

Conta comum com o OpenSSH no `PATH`. Não pede senha (`BatchMode=yes`).

#### Recusas e exit codes

Destino ou porta inválidos, ou `--key` sem arquivo `.pub`: `USAGE` (2). Cliente OpenSSH ausente: `NOT_FOUND` (6). Sessão recusada ou chave não confirmada: `PARTIAL` (10). Fora do macOS: `UNSUPPORTED_SYSTEM` (11). Como root: `ROOT` (12).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora do macOS 12 ou mais novo em Intel ou Apple Silicon e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

Em qualquer command, `SUCCESS` (0) indica conclusão, `GENERIC_ERROR` (1) uma falha inesperada e `USAGE` (2) argumento, option ou subcommand inválido.

#### Limites

Timeout de conexão de 10 segundos. Encaminhamentos e agente ficam desligados no teste.

#### Exemplos

```bash
{{bin}} ssh test dev@vps --key ~/.ssh/work.pub   # confere uma chave específica
```

```bash
{{bin}} ssh test dev@vps   # usa as identidades do ssh_config
```

```bash
{{bin}} ssh test dev@vps --port 2222 --json   # porta alternativa com JSON
```

```bash
{{bin}} ssh test deploy@192.0.2.10 --key ~/.ssh/ci.pub   # chave de automação
```

```bash
{{bin}} ssh test dev@vps || {{bin}} ssh copy-id dev@vps   # envia a chave quando o teste falha
```

### `{{bin}} ansible`

Cuida de projetos Ansible: máquinas, variáveis, segredos cifrados, chaves, playbooks, roles e coleções, conferência, modelos prontos, teste de conexão e diagnóstico.

#### Sintaxe

```bash
{{bin}} ansible <subcommand> [options]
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

Sem subcomando ou com um que não existe: `USAGE` (2).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora do macOS 12 ou mais novo em Intel ou Apple Silicon e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Escolha um subcomando (`project`, `inventory`, `host`, `group`, `var`, `secret`, `playbook`, `adhoc`, `history`, `galaxy`, `module`, `lint`, `template`, `ping`, `facts`, `doctor`, `key`). O exemplo completo está na página de conceito Ansible.

#### Exemplos

```bash
{{bin}} ansible --help   # mostra os subcomandos
```

```bash
{{bin}} ansible project init ~/infra --env production --dry-run   # plano do primeiro projeto
```

```bash
{{bin}} ansible inventory show   # máquinas do único projeto
```

```bash
{{bin}} ansible ping   # testa a conexão com todas
```

```bash
{{bin}} ansible doctor --json   # diagnóstico em JSON
```

### `{{bin}} ansible project`

Registra, cria, lista, mostra e remove projetos Ansible.

#### Sintaxe

```bash
{{bin}} ansible project <subcommand> [options]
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

Sem subcomando ou com um que não existe: `USAGE` (2).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora do macOS 12 ou mais novo em Intel ou Apple Silicon e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Escolha um subcomando (`add`, `init`, `list`, `show`, `remove`).

#### Exemplos

```bash
{{bin}} ansible project --help   # mostra os subcomandos
```

```bash
{{bin}} ansible project list   # projetos registrados
```

```bash
{{bin}} ansible project add ~/infra --dry-run   # plano do cadastro de uma pasta
```

```bash
{{bin}} ansible project init ~/infra --dry-run   # plano de um projeto novo
```

```bash
{{bin}} ansible project show infra --json   # um projeto em JSON
```

### `{{bin}} ansible project add`

Registra a pasta de um projeto que já existe. Nenhum arquivo dela muda.

#### Sintaxe

```bash
{{bin}} ansible project add <folder> [options]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `folder` | – | pasta | – | sim | R, M, WS, O, L, S | Pasta do projeto. Precisa ter um `ansible.cfg`, um inventário, um playbook ou uma role. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--name` `<name>` | – | texto | – | não | R, M, WS, O, L, S | Nome do projeto: até 32 letras minúsculas, números e hifens. Sem ela, vale o nome da pasta. |
| `--dry-run` | – | flag | `false` | não | R, M, WS, O, L, S | Mostra o plano sem mudar nada. |
| `--yes` | `-y` | flag | `false` | não | R, M, WS, O, L, S | Aceita por igualdade com os outros comandos. O cadastro não pede confirmação. |

#### Saída

O nome e a pasta registrados, com o comando de diagnóstico. `data.project` traz `name`, `path`, `config`, `environments`, `playbooks`, `roles`, `collections` e `warnings`. Com `--dry-run`, `dryRun`, `project`, `moved` e `steps`.

#### Efeitos persistentes

Grava o nome e o caminho em `~/.setupvibe/service.db`. Com o nome de um projeto cuja pasta sumiu, aponta esse projeto para a pasta nova e mantém as chaves.

#### Permissões

Leitura da pasta do projeto.

#### Recusas e exit codes

Pasta que não parece um projeto, já registrada, ou nome em uso: `USAGE` (2). Pasta que não existe: `NOT_FOUND` (6). Banco de estado do SetupVibe ilegível: `CONFIG` (3).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora do macOS 12 ou mais novo em Intel ou Apple Silicon e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Cada edição tem a própria lista de projetos.

#### Exemplos

```bash
{{bin}} ansible project add ~/infra --dry-run   # plano, sem registrar
```

```bash
{{bin}} ansible project add ~/infra   # usa o nome da pasta
```

```bash
{{bin}} ansible project add ~/infra --name production-servers   # escolhe o nome
```

```bash
{{bin}} ansible project add ~/new-place/infra --name infra   # aponta para a pasta nova quando a antiga sumiu
```

```bash
{{bin}} ansible project add ~/infra --json   # resultado em JSON
```

### `{{bin}} ansible project init`

Cria um projeto novo, com um inventário por ambiente, e o registra.

#### Sintaxe

```bash
{{bin}} ansible project init <folder> [options]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `folder` | – | pasta | – | sim | R, M, WS, O, L, S | Pasta a criar, ou uma que já existe sem estes arquivos. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--env` `<name>` | `-e` | texto | `production` | não | R, M, WS, O, L, S | Ambiente a criar. Repita para criar mais de um. O primeiro vira o inventário padrão do `ansible.cfg`. |
| `--name` `<name>` | – | texto | – | não | R, M, WS, O, L, S | Nome do projeto: até 32 letras minúsculas, números e hifens. Sem ela, vale o nome da pasta. |
| `--dry-run` | – | flag | `false` | não | R, M, WS, O, L, S | Mostra o plano sem mudar nada. |
| `--yes` | `-y` | flag | `false` | não | R, M, WS, O, L, S | Confirma sem perguntar. Necessária fora de um terminal. |

#### Saída

O plano lista os arquivos. Com `--json`, `dryRun`, `name`, `path`, `environments` e `files`, com o conteúdo de cada um. Depois de criar, `project`, `created` e `log`.

#### Efeitos persistentes

Cria `ansible.cfg`, `.gitignore`, `playbooks/` e, por ambiente, `inventory/<ambiente>/hosts.yml` e `group_vars/all/vars.yml`. Registra o projeto em `~/.setupvibe/service.db`. Nunca troca um arquivo que existe.

#### Permissões

Escrita na pasta escolhida.

#### Recusas e exit codes

Pasta que já tem um destes arquivos, nome inválido ou em uso, ou fora de um terminal sem `--yes`: `USAGE` (2). Falha ao gravar: `CONFIG` (3), e nada fica pela metade. Projeto que sumiu durante o cadastro: `NOT_FOUND` (6). Confirmação recusada: `INTERRUPTED` (130).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora do macOS 12 ou mais novo em Intel ou Apple Silicon e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Não cria a chave do ambiente, não roda `git init` e não cria máquinas. O próximo passo é `ansible host add`.

#### Exemplos

```bash
{{bin}} ansible project init ~/infra --dry-run   # lista os arquivos que seriam criados
```

```bash
{{bin}} ansible project init ~/infra   # cria com o ambiente production, depois de confirmar
```

```bash
{{bin}} ansible project init ~/infra --env production --env staging --yes   # dois ambientes, sem perguntar
```

```bash
{{bin}} ansible project init ~/infra --name servers --yes   # nome diferente da pasta
```

```bash
{{bin}} ansible project init ~/infra --dry-run --json   # conteúdo de cada arquivo em JSON
```

### `{{bin}} ansible project list`

Lista os projetos registrados, com a pasta e os ambientes.

#### Sintaxe

```bash
{{bin}} ansible project list [--json]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

Nenhuma.

#### Saída

Tabela com `NAME`, `ENVIRONMENTS`, `FOLDER` e `NOTE`, que avisa quando a pasta sumiu. `data.projects` traz `name`, `path`, `exists`, `environments`, `createdAt`, `readAt` e `keyExports`, a data da última cópia da chave de cada ambiente.

#### Efeitos persistentes

Nenhum. Só lê.

#### Permissões

Leitura de `~/.setupvibe/service.db` pela conta atual.

#### Recusas e exit codes

Banco de estado do SetupVibe ilegível: `CONFIG` (3).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora do macOS 12 ou mais novo em Intel ou Apple Silicon e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Mostra só os projetos registrados nesta edição. Não procura pastas no disco.

#### Exemplos

```bash
{{bin}} ansible project list   # tabela dos projetos
```

```bash
{{bin}} ansible project list --json   # envelope JSON
```

```bash
{{bin}} ansible project list --json | jq -r '.data.projects[].name'   # só os nomes
```

```bash
{{bin}} ansible project list --json | jq '.data.projects[] | select(.exists == false)'   # projetos com a pasta sumida
```

```bash
{{bin}} ansible project list --no-color   # sem cores
```

### `{{bin}} ansible project show`

Mostra o que um projeto tem: configuração, ambientes, playbooks, roles e coleções pedidas.

#### Sintaxe

```bash
{{bin}} ansible project show <name> [--json]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | texto | – | sim | R, M, WS, O, L, S | Nome do projeto, como em `ansible project list`. |

##### Opções

Nenhuma.

#### Saída

Uma linha por assunto e os avisos. `data.project` traz `name`, `path`, `exists`, `config`, `environments` (`name` e `sources`), `playbooks`, `roles`, `collections` e `warnings`.

#### Efeitos persistentes

Não muda o projeto. Anota no SetupVibe a data da última leitura.

#### Permissões

Leitura da pasta do projeto.

#### Recusas e exit codes

Projeto que não existe: `NOT_FOUND` (6), com os nomes registrados. Banco de estado do SetupVibe ilegível: `CONFIG` (3).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora do macOS 12 ou mais novo em Intel ou Apple Silicon e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Lê os arquivos, sem chamar o Ansible. As coleções são as pedidas no projeto, não as instaladas.

#### Exemplos

```bash
{{bin}} ansible project show infra   # resumo do projeto
```

```bash
{{bin}} ansible project show infra --json   # envelope JSON
```

```bash
{{bin}} ansible project show infra --json | jq -r '.data.project.environments[].name'   # só os ambientes
```

```bash
{{bin}} ansible project show infra --json | jq '.data.project.playbooks'   # só os playbooks
```

```bash
{{bin}} ansible project show infra --json | jq '.data.project.warnings'   # só os avisos
```

### `{{bin}} ansible project remove`

Tira um projeto da lista. A pasta e as chaves ficam.

#### Sintaxe

```bash
{{bin}} ansible project remove <name> [options]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | texto | – | sim | R, M, WS, O, L, S | Nome do projeto, como em `ansible project list`. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--dry-run` | – | flag | `false` | não | R, M, WS, O, L, S | Mostra o plano sem mudar nada. |
| `--yes` | `-y` | flag | `false` | não | R, M, WS, O, L, S | Confirma sem perguntar. Necessária fora de um terminal. |

#### Saída

Diz o que ficou guardado e quantas execuções do histórico serão apagadas. `data` traz `name`, `keysKept` e, no plano, `dryRun`, `runsToRemove` e `steps`; depois de tirar, `removed`, `runsRemoved` e `log`.

#### Efeitos persistentes

Apaga o cadastro e o histórico de execuções do projeto em `~/.setupvibe/service.db`. Não apaga arquivos nem chaves: registrar a pasta de novo com o mesmo nome volta a usar as mesmas chaves.

#### Permissões

Acesso ao cofre do SetupVibe pela conta atual.

#### Recusas e exit codes

Projeto que não existe: `NOT_FOUND` (6). Cofre do SetupVibe ilegível: `CREDENTIALS` (4). Fora de um terminal sem `--yes`: `USAGE` (2). Confirmação recusada: `INTERRUPTED` (130). Banco de estado do SetupVibe ilegível: `CONFIG` (3).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora do macOS 12 ou mais novo em Intel ou Apple Silicon e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Para apagar também uma chave, rode `ansible key remove` antes.

#### Exemplos

```bash
{{bin}} ansible project remove infra --dry-run   # mostra o que fica guardado
```

```bash
{{bin}} ansible project remove infra   # pergunta antes
```

```bash
{{bin}} ansible project remove infra --yes   # sem perguntar
```

```bash
{{bin}} ansible project remove infra --dry-run --json   # plano em JSON
```

```bash
{{bin}} ansible project remove infra --yes --json   # resultado em JSON
```

### `{{bin}} ansible inventory`

Lê o inventário de um ambiente.

#### Sintaxe

```bash
{{bin}} ansible inventory <subcommand> [options]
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

Sem subcomando ou com um que não existe: `USAGE` (2).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora do macOS 12 ou mais novo em Intel ou Apple Silicon e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Escolha um subcomando (`show`).

#### Exemplos

```bash
{{bin}} ansible inventory --help   # mostra o subcomando
```

```bash
{{bin}} ansible inventory show   # único projeto e único ambiente
```

```bash
{{bin}} ansible inventory show infra   # um projeto
```

```bash
{{bin}} ansible inventory show infra --env staging   # outro ambiente
```

```bash
{{bin}} ansible inventory show --json   # envelope JSON
```

### `{{bin}} ansible inventory show`

Mostra as máquinas, a árvore de grupos e os nomes dos segredos de um ambiente.

#### Sintaxe

```bash
{{bin}} ansible inventory show [project] [options]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `project` | – | texto | – | não | R, M, WS, O, L, S | Nome do projeto. Dispensável quando só há um registrado. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--project` `<name>` | `-p` | texto | – | não | R, M, WS, O, L, S | Projeto usado. Dispensável quando só há um registrado. |
| `--env` `<name>` | `-e` | texto | – | não | R, M, WS, O, L, S | Ambiente usado. Dispensável quando o projeto só tem um. |

#### Saída

Tabela com `MACHINE`, `ADDRESS`, `USER`, `PORT`, `GROUPS` e `NOTE`, os grupos e os segredos com o arquivo de cada um. `data` traz `project`, `environment`, `key` (`ok`, `missing`, `wrong`, `not-needed` ou `external`), `complete`, `groups`, `hosts`, `secrets`, `sources` e `warnings`. Nenhum valor de segredo aparece.

#### Efeitos persistentes

Não muda o projeto. Anota no SetupVibe a data da última leitura.

#### Permissões

Leitura da pasta do projeto e do cofre do SetupVibe pela conta atual.

#### Recusas e exit codes

Projeto ou ambiente que não existe, ou pasta que sumiu: `NOT_FOUND` (6). Mais de um projeto sem `--project`, ou mais de um ambiente sem `--env`: `USAGE` (2), com os nomes. Arquivo do projeto que não abre: `CONFIG` (3) ou `PERMISSION` (7). Cofre do SetupVibe ilegível: `CREDENTIALS` (4). Inventário que o Ansible não lê: `CONFIG` (3). Ansible ausente: `NOT_FOUND` (6), com o comando de instalação da edição.

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora do macOS 12 ou mais novo em Intel ou Apple Silicon e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Sem a chave do ambiente, ou com a errada, mostra só o que está em texto aberto e avisa. Uma máquina marcada como `read only` vem de um arquivo que o SetupVibe não edita.

#### Exemplos

```bash
{{bin}} ansible inventory show   # único projeto e único ambiente
```

```bash
{{bin}} ansible inventory show infra --env production   # projeto e ambiente escolhidos
```

```bash
{{bin}} ansible inventory show --project infra --env staging   # o mesmo, só com options
```

```bash
{{bin}} ansible inventory show infra --json   # envelope JSON
```

```bash
{{bin}} ansible inventory show infra --json | jq -r '.data.hosts[].name'   # só os nomes das máquinas
```

### `{{bin}} ansible host`

Mostra, acrescenta, muda e remove máquinas de um ambiente.

#### Sintaxe

```bash
{{bin}} ansible host <subcommand> [options]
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

Sem subcomando ou com um que não existe: `USAGE` (2).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora do macOS 12 ou mais novo em Intel ou Apple Silicon e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Escolha um subcomando (`show`, `add`, `set`, `remove`).

#### Exemplos

```bash
{{bin}} ansible host --help   # mostra os subcomandos
```

```bash
{{bin}} ansible host show web-01   # dados e variáveis de uma máquina
```

```bash
{{bin}} ansible host add web-02 --address 10.0.0.12 --group web --dry-run   # plano de uma máquina nova
```

```bash
{{bin}} ansible host set web-02 --port 2222 --dry-run   # plano de uma mudança
```

```bash
{{bin}} ansible host remove web-02 --dry-run --json   # plano da remoção em JSON
```

### `{{bin}} ansible host show`

Mostra o endereço, os grupos e as variáveis em uso de uma máquina, cada uma com o arquivo de onde vem.

#### Sintaxe

```bash
{{bin}} ansible host show <machine> [options]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `machine` | – | texto | – | sim | R, M, WS, O, L, S | Nome da máquina no inventário, como `web-01`. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--project` `<name>` | `-p` | texto | – | não | R, M, WS, O, L, S | Projeto usado. Dispensável quando só há um registrado. |
| `--env` `<name>` | `-e` | texto | – | não | R, M, WS, O, L, S | Ambiente usado. Dispensável quando o projeto só tem um. |

#### Saída

Os dados e a tabela com `VARIABLE`, `VALUE` e `FROM`. Um segredo mostra o nome e `(secret)`. `data` traz `project`, `environment`, `key` e `host`, com `variables` (`name`, `value`, `secret`, `file` e `line`).

#### Efeitos persistentes

Não muda o projeto. Anota no SetupVibe a data da última leitura.

#### Permissões

Leitura da pasta do projeto e do cofre do SetupVibe pela conta atual.

#### Recusas e exit codes

Máquina que não existe: `NOT_FOUND` (6). Projeto ou ambiente que não existe, ou pasta que sumiu: `NOT_FOUND` (6). Mais de um projeto sem `--project`, ou mais de um ambiente sem `--env`: `USAGE` (2), com os nomes. Arquivo do projeto que não abre: `CONFIG` (3) ou `PERMISSION` (7). Cofre do SetupVibe ilegível: `CREDENTIALS` (4). Ansible ausente: `NOT_FOUND` (6), com o comando de instalação da edição.

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora do macOS 12 ou mais novo em Intel ou Apple Silicon e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Lê os arquivos do projeto, sem conectar na máquina. Para dados do sistema dela, use `ansible facts`.

#### Exemplos

```bash
{{bin}} ansible host show web-01   # único projeto e único ambiente
```

```bash
{{bin}} ansible host show web-01 --project infra --env production   # projeto e ambiente escolhidos
```

```bash
{{bin}} ansible host show web-01 --json   # envelope JSON
```

```bash
{{bin}} ansible host show web-01 --json | jq '.data.host.groups'   # só os grupos
```

```bash
{{bin}} ansible host show web-01 --json | jq '.data.host.variables[] | {name, file, line}'   # de onde vem cada variável
```

### `{{bin}} ansible host add`

Acrescenta uma máquina ao arquivo de inventário.

#### Sintaxe

```bash
{{bin}} ansible host add <machine> [options]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `machine` | – | texto | – | sim | R, M, WS, O, L, S | Nome da máquina no inventário, como `web-01`. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--address` `<address>` | – | IP ou nome de host | – | não | R, M, WS, O, L, S | Endereço da máquina. Sem ele, o Ansible usa o nome dela. |
| `--user` `<user>` | – | texto | – | não | R, M, WS, O, L, S | Conta que entra na máquina por SSH. |
| `--port` `<port>` | – | inteiro de 1 a 65535 | – | não | R, M, WS, O, L, S | Porta do SSH. Sem ela, vale a configuração do SSH, em geral a 22. |
| `--group` `<group>` | – | texto | – | não | R, M, WS, O, L, S | Grupo que já existe e recebe a máquina. Repita para usar mais de um. |
| `--project` `<name>` | `-p` | texto | – | não | R, M, WS, O, L, S | Projeto usado. Dispensável quando só há um registrado. |
| `--env` `<name>` | `-e` | texto | – | não | R, M, WS, O, L, S | Ambiente usado. Dispensável quando o projeto só tem um. |
| `--expect` `<digest>` | – | texto | – | não | R, M, WS, O, L, S | Código do plano que você leu, da linha `Digest`. Se os arquivos mudaram desde então, nada é gravado. |
| `--dry-run` | – | flag | `false` | não | R, M, WS, O, L, S | Mostra o plano sem mudar nada. |
| `--yes` | `-y` | flag | `false` | não | R, M, WS, O, L, S | Confirma sem perguntar. Necessária fora de um terminal. |

#### Saída

O plano mostra a diferença de cada arquivo, as notas e, no fim, `Digest`, o código para usar em `--expect`. `data` traz `project`, `environment`, `description`, `digest`, `files` (`path`, `action` e `diff`) e `notes`. No plano vem `dryRun: true`; depois de gravar, `changed`, `warning` e `log`.

#### Efeitos persistentes

Muda só os arquivos mostrados no plano e mantém os comentários e a ordem. Depois de gravar, o Ansible lê o resultado; se não aceitar, os arquivos anteriores voltam. Grava um registro em `~/.setupvibe/logs/`.

#### Permissões

Escrita na pasta do projeto. Não usa sudo nem conecta nas máquinas.

#### Recusas e exit codes

Máquina que já existe, endereço, conta ou porta inválidos, ou inventário que só pode ser lido: `USAGE` (2). Grupo que não existe: `NOT_FOUND` (6). Projeto ou ambiente que não existe, ou pasta que sumiu: `NOT_FOUND` (6). Mais de um projeto sem `--project`, ou mais de um ambiente sem `--env`: `USAGE` (2), com os nomes. Fora de um terminal sem `--yes`: `USAGE` (2). Arquivo que mudou desde o plano, ou resultado que o Ansible não aceita: `CONFIG` (3), e os arquivos anteriores voltam. Sem permissão de escrita: `PERMISSION` (7). Cofre do SetupVibe ilegível: `CREDENTIALS` (4). Confirmação recusada: `INTERRUPTED` (130). Ansible ausente: `NOT_FOUND` (6), com o comando de instalação da edição.

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora do macOS 12 ou mais novo em Intel ou Apple Silicon e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Não cria o servidor nem testa o acesso: depois, rode `ansible ping`. O grupo precisa existir antes; crie com `ansible group add`.

#### Exemplos

```bash
{{bin}} ansible host add web-01 --address 10.0.0.11 --user deploy --group web --dry-run   # mostra a diferença no arquivo
```

```bash
{{bin}} ansible host add web-01 --address 10.0.0.11 --user deploy --group web --yes   # grava sem perguntar
```

```bash
{{bin}} ansible host add db-01 --address 10.0.0.21 --port 2222   # fora de grupos, com outra porta
```

```bash
{{bin}} ansible host add app-01 --address 10.0.0.31 --group web --group app --env production --yes   # em dois grupos
```

```bash
{{bin}} ansible host add web-02 --address 10.0.0.12 --group web --dry-run --json   # plano em JSON, com o digest
```

### `{{bin}} ansible host set`

Muda o endereço, a conta, a porta ou os grupos de uma máquina.

#### Sintaxe

```bash
{{bin}} ansible host set <machine> [options]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `machine` | – | texto | – | sim | R, M, WS, O, L, S | Nome da máquina no inventário, como `web-01`. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--address` `<address>` | – | IP ou nome de host | – | não | R, M, WS, O, L, S | Endereço da máquina. Sem ele, o Ansible usa o nome dela. |
| `--user` `<user>` | – | texto | – | não | R, M, WS, O, L, S | Conta que entra na máquina por SSH. |
| `--port` `<port>` | – | inteiro de 1 a 65535 | – | não | R, M, WS, O, L, S | Porta do SSH. Sem ela, vale a configuração do SSH, em geral a 22. |
| `--group` `<group>` | – | texto | – | não | R, M, WS, O, L, S | Grupo que também passa a ter a máquina. Repita para usar mais de um. |
| `--remove-group` `<group>` | – | texto | – | não | R, M, WS, O, L, S | Grupo de onde a máquina sai. Repita para usar mais de um. |
| `--project` `<name>` | `-p` | texto | – | não | R, M, WS, O, L, S | Projeto usado. Dispensável quando só há um registrado. |
| `--env` `<name>` | `-e` | texto | – | não | R, M, WS, O, L, S | Ambiente usado. Dispensável quando o projeto só tem um. |
| `--expect` `<digest>` | – | texto | – | não | R, M, WS, O, L, S | Código do plano que você leu, da linha `Digest`. Se os arquivos mudaram desde então, nada é gravado. |
| `--dry-run` | – | flag | `false` | não | R, M, WS, O, L, S | Mostra o plano sem mudar nada. |
| `--yes` | `-y` | flag | `false` | não | R, M, WS, O, L, S | Confirma sem perguntar. Necessária fora de um terminal. |

#### Saída

O plano mostra a diferença de cada arquivo, as notas e, no fim, `Digest`, o código para usar em `--expect`. `data` traz `project`, `environment`, `description`, `digest`, `files` (`path`, `action` e `diff`) e `notes`. No plano vem `dryRun: true`; depois de gravar, `changed`, `warning` e `log`.

#### Efeitos persistentes

Muda só os arquivos mostrados no plano e mantém os comentários e a ordem. Depois de gravar, o Ansible lê o resultado; se não aceitar, os arquivos anteriores voltam. Grava um registro em `~/.setupvibe/logs/`.

#### Permissões

Escrita na pasta do projeto. Não usa sudo nem conecta nas máquinas.

#### Recusas e exit codes

Nada para mudar, valor inválido, máquina sem nenhum grupo no fim ou escrita como uma faixa, como `web-[01:10]`: `USAGE` (2). Máquina ou grupo que não existe: `NOT_FOUND` (6). Projeto ou ambiente que não existe, ou pasta que sumiu: `NOT_FOUND` (6). Mais de um projeto sem `--project`, ou mais de um ambiente sem `--env`: `USAGE` (2), com os nomes. Fora de um terminal sem `--yes`: `USAGE` (2). Arquivo que mudou desde o plano, ou resultado que o Ansible não aceita: `CONFIG` (3), e os arquivos anteriores voltam. Sem permissão de escrita: `PERMISSION` (7). Cofre do SetupVibe ilegível: `CREDENTIALS` (4). Confirmação recusada: `INTERRUPTED` (130). Ansible ausente: `NOT_FOUND` (6), com o comando de instalação da edição.

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora do macOS 12 ou mais novo em Intel ou Apple Silicon e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Muda só o inventário. O servidor não é alterado.

#### Exemplos

```bash
{{bin}} ansible host set web-01 --address 10.0.0.15 --dry-run   # mostra a diferença no arquivo
```

```bash
{{bin}} ansible host set web-01 --address 10.0.0.15 --yes   # grava sem perguntar
```

```bash
{{bin}} ansible host set web-01 --user deploy --port 2222   # conta e porta
```

```bash
{{bin}} ansible host set web-01 --group app --remove-group web --yes   # troca de grupo
```

```bash
{{bin}} ansible host set web-01 --port 22 --dry-run --json   # plano em JSON
```

### `{{bin}} ansible host remove`

Tira uma máquina de todos os grupos do inventário.

#### Sintaxe

```bash
{{bin}} ansible host remove <machine> [options]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `machine` | – | texto | – | sim | R, M, WS, O, L, S | Nome da máquina no inventário, como `web-01`. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--project` `<name>` | `-p` | texto | – | não | R, M, WS, O, L, S | Projeto usado. Dispensável quando só há um registrado. |
| `--env` `<name>` | `-e` | texto | – | não | R, M, WS, O, L, S | Ambiente usado. Dispensável quando o projeto só tem um. |
| `--expect` `<digest>` | – | texto | – | não | R, M, WS, O, L, S | Código do plano que você leu, da linha `Digest`. Se os arquivos mudaram desde então, nada é gravado. |
| `--dry-run` | – | flag | `false` | não | R, M, WS, O, L, S | Mostra o plano sem mudar nada. |
| `--yes` | `-y` | flag | `false` | não | R, M, WS, O, L, S | Confirma sem perguntar. Necessária fora de um terminal. |

#### Saída

O plano mostra a diferença de cada arquivo, as notas e, no fim, `Digest`, o código para usar em `--expect`. `data` traz `project`, `environment`, `description`, `digest`, `files` (`path`, `action` e `diff`) e `notes`. No plano vem `dryRun: true`; depois de gravar, `changed`, `warning` e `log`.

#### Efeitos persistentes

Muda só os arquivos mostrados no plano e mantém os comentários e a ordem. Depois de gravar, o Ansible lê o resultado; se não aceitar, os arquivos anteriores voltam. Grava um registro em `~/.setupvibe/logs/`. Os arquivos dela em `host_vars` ficam, e o plano os cita.

#### Permissões

Escrita na pasta do projeto. Não usa sudo nem conecta nas máquinas.

#### Recusas e exit codes

Máquina escrita como uma faixa ou num arquivo que só pode ser lido: `USAGE` (2). Máquina que não existe: `NOT_FOUND` (6). Projeto ou ambiente que não existe, ou pasta que sumiu: `NOT_FOUND` (6). Mais de um projeto sem `--project`, ou mais de um ambiente sem `--env`: `USAGE` (2), com os nomes. Fora de um terminal sem `--yes`: `USAGE` (2). Arquivo que mudou desde o plano, ou resultado que o Ansible não aceita: `CONFIG` (3), e os arquivos anteriores voltam. Sem permissão de escrita: `PERMISSION` (7). Cofre do SetupVibe ilegível: `CREDENTIALS` (4). Confirmação recusada: `INTERRUPTED` (130). Ansible ausente: `NOT_FOUND` (6), com o comando de instalação da edição.

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora do macOS 12 ou mais novo em Intel ou Apple Silicon e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

O servidor continua ligado e como está. Apague os arquivos de `host_vars` à mão, se nada mais os usa.

#### Exemplos

```bash
{{bin}} ansible host remove web-02 --dry-run   # mostra a diferença no arquivo
```

```bash
{{bin}} ansible host remove web-02   # pergunta antes
```

```bash
{{bin}} ansible host remove web-02 --yes   # sem perguntar
```

```bash
{{bin}} ansible host remove web-02 --project infra --env staging --yes   # em outro ambiente
```

```bash
{{bin}} ansible host remove web-02 --dry-run --json   # plano em JSON
```

### `{{bin}} ansible group`

Cria e remove grupos de um ambiente.

#### Sintaxe

```bash
{{bin}} ansible group <subcommand> [options]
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

Sem subcomando ou com um que não existe: `USAGE` (2).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora do macOS 12 ou mais novo em Intel ou Apple Silicon e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Escolha um subcomando (`add`, `remove`).

#### Exemplos

```bash
{{bin}} ansible group --help   # mostra os subcomandos
```

```bash
{{bin}} ansible group add web --dry-run   # plano de um grupo novo
```

```bash
{{bin}} ansible group add web --yes   # cria sem perguntar
```

```bash
{{bin}} ansible group remove web --dry-run   # plano da remoção
```

```bash
{{bin}} ansible group add web --dry-run --json   # plano em JSON
```

### `{{bin}} ansible group add`

Cria um grupo vazio no arquivo de inventário.

#### Sintaxe

```bash
{{bin}} ansible group add <group> [options]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `group` | – | texto | – | sim | R, M, WS, O, L, S | Nome do grupo: letras, números e sublinhado, começando por uma letra. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--parent` `<group>` | – | texto | – | não | R, M, WS, O, L, S | Grupo que já existe e passa a conter o novo. |
| `--project` `<name>` | `-p` | texto | – | não | R, M, WS, O, L, S | Projeto usado. Dispensável quando só há um registrado. |
| `--env` `<name>` | `-e` | texto | – | não | R, M, WS, O, L, S | Ambiente usado. Dispensável quando o projeto só tem um. |
| `--expect` `<digest>` | – | texto | – | não | R, M, WS, O, L, S | Código do plano que você leu, da linha `Digest`. Se os arquivos mudaram desde então, nada é gravado. |
| `--dry-run` | – | flag | `false` | não | R, M, WS, O, L, S | Mostra o plano sem mudar nada. |
| `--yes` | `-y` | flag | `false` | não | R, M, WS, O, L, S | Confirma sem perguntar. Necessária fora de um terminal. |

#### Saída

O plano mostra a diferença de cada arquivo, as notas e, no fim, `Digest`, o código para usar em `--expect`. `data` traz `project`, `environment`, `description`, `digest`, `files` (`path`, `action` e `diff`) e `notes`. No plano vem `dryRun: true`; depois de gravar, `changed`, `warning` e `log`.

#### Efeitos persistentes

Muda só os arquivos mostrados no plano e mantém os comentários e a ordem. Depois de gravar, o Ansible lê o resultado; se não aceitar, os arquivos anteriores voltam. Grava um registro em `~/.setupvibe/logs/`.

#### Permissões

Escrita na pasta do projeto. Não usa sudo nem conecta nas máquinas.

#### Recusas e exit codes

Nome inválido, grupo que já existe ou inventário que só pode ser lido: `USAGE` (2). `--parent` que não existe: `NOT_FOUND` (6). Projeto ou ambiente que não existe, ou pasta que sumiu: `NOT_FOUND` (6). Mais de um projeto sem `--project`, ou mais de um ambiente sem `--env`: `USAGE` (2), com os nomes. Fora de um terminal sem `--yes`: `USAGE` (2). Arquivo que mudou desde o plano, ou resultado que o Ansible não aceita: `CONFIG` (3), e os arquivos anteriores voltam. Sem permissão de escrita: `PERMISSION` (7). Cofre do SetupVibe ilegível: `CREDENTIALS` (4). Confirmação recusada: `INTERRUPTED` (130). Ansible ausente: `NOT_FOUND` (6), com o comando de instalação da edição.

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora do macOS 12 ou mais novo em Intel ou Apple Silicon e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

O nome não aceita hífen, por regra do próprio Ansible. Para pôr máquinas no grupo, use `ansible host add` ou `ansible host set`.

#### Exemplos

```bash
{{bin}} ansible group add web --dry-run   # mostra a diferença no arquivo
```

```bash
{{bin}} ansible group add web --yes   # grava sem perguntar
```

```bash
{{bin}} ansible group add web_cache --parent web --yes   # dentro de outro grupo
```

```bash
{{bin}} ansible group add db --project infra --env staging   # em outro ambiente
```

```bash
{{bin}} ansible group add web --dry-run --json   # plano em JSON
```

### `{{bin}} ansible group remove`

Remove um grupo que está sem máquinas e sem outros grupos.

#### Sintaxe

```bash
{{bin}} ansible group remove <group> [options]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `group` | – | texto | – | sim | R, M, WS, O, L, S | Nome do grupo: letras, números e sublinhado, começando por uma letra. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--project` `<name>` | `-p` | texto | – | não | R, M, WS, O, L, S | Projeto usado. Dispensável quando só há um registrado. |
| `--env` `<name>` | `-e` | texto | – | não | R, M, WS, O, L, S | Ambiente usado. Dispensável quando o projeto só tem um. |
| `--expect` `<digest>` | – | texto | – | não | R, M, WS, O, L, S | Código do plano que você leu, da linha `Digest`. Se os arquivos mudaram desde então, nada é gravado. |
| `--dry-run` | – | flag | `false` | não | R, M, WS, O, L, S | Mostra o plano sem mudar nada. |
| `--yes` | `-y` | flag | `false` | não | R, M, WS, O, L, S | Confirma sem perguntar. Necessária fora de um terminal. |

#### Saída

O plano mostra a diferença de cada arquivo, as notas e, no fim, `Digest`, o código para usar em `--expect`. `data` traz `project`, `environment`, `description`, `digest`, `files` (`path`, `action` e `diff`) e `notes`. No plano vem `dryRun: true`; depois de gravar, `changed`, `warning` e `log`.

#### Efeitos persistentes

Muda só os arquivos mostrados no plano e mantém os comentários e a ordem. Depois de gravar, o Ansible lê o resultado; se não aceitar, os arquivos anteriores voltam. Grava um registro em `~/.setupvibe/logs/`. Os arquivos dele em `group_vars` ficam.

#### Permissões

Escrita na pasta do projeto. Não usa sudo nem conecta nas máquinas.

#### Recusas e exit codes

Grupo com máquinas ou com outros grupos, ou os grupos `all` e `ungrouped`: `USAGE` (2). Grupo que não existe: `NOT_FOUND` (6). Projeto ou ambiente que não existe, ou pasta que sumiu: `NOT_FOUND` (6). Mais de um projeto sem `--project`, ou mais de um ambiente sem `--env`: `USAGE` (2), com os nomes. Fora de um terminal sem `--yes`: `USAGE` (2). Arquivo que mudou desde o plano, ou resultado que o Ansible não aceita: `CONFIG` (3), e os arquivos anteriores voltam. Sem permissão de escrita: `PERMISSION` (7). Cofre do SetupVibe ilegível: `CREDENTIALS` (4). Confirmação recusada: `INTERRUPTED` (130). Ansible ausente: `NOT_FOUND` (6), com o comando de instalação da edição.

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora do macOS 12 ou mais novo em Intel ou Apple Silicon e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Não remove as máquinas do grupo por você: tire uma a uma com `ansible host set --remove-group`.

#### Exemplos

```bash
{{bin}} ansible group remove web --dry-run   # mostra a diferença no arquivo
```

```bash
{{bin}} ansible group remove web   # pergunta antes
```

```bash
{{bin}} ansible group remove web --yes   # sem perguntar
```

```bash
{{bin}} ansible group remove web --project infra --env staging --yes   # em outro ambiente
```

```bash
{{bin}} ansible group remove web --dry-run --json   # plano em JSON
```

### `{{bin}} ansible var`

Define e remove variáveis abertas de um ambiente, de um grupo ou de uma máquina.

#### Sintaxe

```bash
{{bin}} ansible var <subcommand> [options]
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

Sem subcomando ou com um que não existe: `USAGE` (2).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora do macOS 12 ou mais novo em Intel ou Apple Silicon e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Escolha um subcomando (`set`, `remove`). O valor fica em texto aberto no projeto. Para uma senha, use `ansible secret`.

#### Exemplos

```bash
{{bin}} ansible var --help   # mostra os subcomandos
```

```bash
{{bin}} ansible var set http_port 8080 --group web --dry-run   # plano para um grupo
```

```bash
{{bin}} ansible var set http_port 8080 --group web --yes   # grava sem perguntar
```

```bash
{{bin}} ansible var remove http_port --group web --dry-run   # plano da remoção
```

```bash
{{bin}} ansible var set timezone UTC --dry-run --json   # plano em JSON
```

### `{{bin}} ansible var set`

Define uma variável aberta, no arquivo onde ela já está ou em `group_vars` e `host_vars`.

#### Sintaxe

```bash
{{bin}} ansible var set <name> [value] [options]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | texto | – | sim | R, M, WS, O, L, S | Nome da variável: letras, números e sublinhado. |
| `value` | – | texto | – | não | R, M, WS, O, L, S | Valor. Se começa com hífen, vai depois de `--`, com as options antes. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--value` `<value>` | – | texto | – | não | R, M, WS, O, L, S | O valor, no lugar do argumento. Escreva `--value=<valor>` quando ele começa com hífen. |
| `--value-stdin` | – | flag | `false` | não | R, M, WS, O, L, S | Lê o valor da entrada padrão. Uma linha só perde a quebra do fim. |
| `--group` `<group>` | – | texto | – | não | R, M, WS, O, L, S | Grupo dono da variável. Sem `--group` e sem `--host`, ela vale para todas as máquinas do ambiente. |
| `--host` `<machine>` | – | texto | – | não | R, M, WS, O, L, S | Máquina dona da variável. Não combina com `--group`. |
| `--project` `<name>` | `-p` | texto | – | não | R, M, WS, O, L, S | Projeto usado. Dispensável quando só há um registrado. |
| `--env` `<name>` | `-e` | texto | – | não | R, M, WS, O, L, S | Ambiente usado. Dispensável quando o projeto só tem um. |
| `--expect` `<digest>` | – | texto | – | não | R, M, WS, O, L, S | Código do plano que você leu, da linha `Digest`. Se os arquivos mudaram desde então, nada é gravado. |
| `--dry-run` | – | flag | `false` | não | R, M, WS, O, L, S | Mostra o plano sem mudar nada. |
| `--yes` | `-y` | flag | `false` | não | R, M, WS, O, L, S | Confirma sem perguntar. Necessária fora de um terminal. |

#### Saída

O plano mostra a diferença de cada arquivo, as notas e, no fim, `Digest`, o código para usar em `--expect`. `data` traz `project`, `environment`, `description`, `digest`, `files` (`path`, `action` e `diff`) e `notes`. No plano vem `dryRun: true`; depois de gravar, `changed`, `warning` e `log`.

#### Efeitos persistentes

Muda só os arquivos mostrados no plano e mantém os comentários e a ordem. Depois de gravar, o Ansible lê o resultado; se não aceitar, os arquivos anteriores voltam. Grava um registro em `~/.setupvibe/logs/`.

#### Permissões

Escrita na pasta do projeto. Não usa sudo nem conecta nas máquinas.

#### Recusas e exit codes

Nome que parece de um segredo, como `db_password`, valor que repete um segredo do projeto, valor ausente ou dado duas vezes: `USAGE` (2). Grupo ou máquina que não existe: `NOT_FOUND` (6). Projeto ou ambiente que não existe, ou pasta que sumiu: `NOT_FOUND` (6). Mais de um projeto sem `--project`, ou mais de um ambiente sem `--env`: `USAGE` (2), com os nomes. Fora de um terminal sem `--yes`: `USAGE` (2). Arquivo que mudou desde o plano, ou resultado que o Ansible não aceita: `CONFIG` (3), e os arquivos anteriores voltam. Sem permissão de escrita: `PERMISSION` (7). Cofre do SetupVibe ilegível: `CREDENTIALS` (4). Confirmação recusada: `INTERRUPTED` (130). Ansible ausente: `NOT_FOUND` (6), com o comando de instalação da edição.

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora do macOS 12 ou mais novo em Intel ou Apple Silicon e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Números, `true` e `false` são gravados com o tipo deles, e o resto, como texto. Listas e mapas são escritos à mão no arquivo.

#### Exemplos

```bash
{{bin}} ansible var set http_port 8080 --group web --dry-run   # mostra a diferença no arquivo
```

```bash
{{bin}} ansible var set http_port 8080 --group web --yes   # para um grupo
```

```bash
{{bin}} ansible var set timezone UTC --yes   # para todas as máquinas
```

```bash
{{bin}} ansible var set --host web-01 --yes ansible_ssh_common_args -- "-o ProxyJump=jump.example.com"   # valor que começa com hífen
```

```bash
{{bin}} ansible var set motd --value-stdin --yes < motd.txt   # valor de um arquivo
```

```bash
{{bin}} ansible var set http_port 8080 --host web-01 --dry-run --json   # plano em JSON
```

### `{{bin}} ansible var remove`

Remove uma variável aberta de um ambiente, de um grupo ou de uma máquina.

#### Sintaxe

```bash
{{bin}} ansible var remove <name> [options]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | texto | – | sim | R, M, WS, O, L, S | Nome da variável. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--group` `<group>` | – | texto | – | não | R, M, WS, O, L, S | Grupo dono da variável. Sem `--group` e sem `--host`, ela vale para todas as máquinas do ambiente. |
| `--host` `<machine>` | – | texto | – | não | R, M, WS, O, L, S | Máquina dona da variável. Não combina com `--group`. |
| `--project` `<name>` | `-p` | texto | – | não | R, M, WS, O, L, S | Projeto usado. Dispensável quando só há um registrado. |
| `--env` `<name>` | `-e` | texto | – | não | R, M, WS, O, L, S | Ambiente usado. Dispensável quando o projeto só tem um. |
| `--expect` `<digest>` | – | texto | – | não | R, M, WS, O, L, S | Código do plano que você leu, da linha `Digest`. Se os arquivos mudaram desde então, nada é gravado. |
| `--dry-run` | – | flag | `false` | não | R, M, WS, O, L, S | Mostra o plano sem mudar nada. |
| `--yes` | `-y` | flag | `false` | não | R, M, WS, O, L, S | Confirma sem perguntar. Necessária fora de um terminal. |

#### Saída

O plano mostra a diferença de cada arquivo, as notas e, no fim, `Digest`, o código para usar em `--expect`. `data` traz `project`, `environment`, `description`, `digest`, `files` (`path`, `action` e `diff`) e `notes`. No plano vem `dryRun: true`; depois de gravar, `changed`, `warning` e `log`.

#### Efeitos persistentes

Muda só os arquivos mostrados no plano e mantém os comentários e a ordem. Depois de gravar, o Ansible lê o resultado; se não aceitar, os arquivos anteriores voltam. Grava um registro em `~/.setupvibe/logs/`.

#### Permissões

Escrita na pasta do projeto. Não usa sudo nem conecta nas máquinas.

#### Recusas e exit codes

Variável cifrada, que sai por `ansible secret remove`: `USAGE` (2). Variável que não existe neste alcance: `NOT_FOUND` (6). Projeto ou ambiente que não existe, ou pasta que sumiu: `NOT_FOUND` (6). Mais de um projeto sem `--project`, ou mais de um ambiente sem `--env`: `USAGE` (2), com os nomes. Fora de um terminal sem `--yes`: `USAGE` (2). Arquivo que mudou desde o plano, ou resultado que o Ansible não aceita: `CONFIG` (3), e os arquivos anteriores voltam. Sem permissão de escrita: `PERMISSION` (7). Cofre do SetupVibe ilegível: `CREDENTIALS` (4). Confirmação recusada: `INTERRUPTED` (130). Ansible ausente: `NOT_FOUND` (6), com o comando de instalação da edição.

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora do macOS 12 ou mais novo em Intel ou Apple Silicon e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Remove só do alcance pedido. Não procura os playbooks que usam a variável.

#### Exemplos

```bash
{{bin}} ansible var remove http_port --group web --dry-run   # mostra a diferença no arquivo
```

```bash
{{bin}} ansible var remove http_port --group web --yes   # de um grupo
```

```bash
{{bin}} ansible var remove http_port --host web-01 --yes   # de uma máquina
```

```bash
{{bin}} ansible var remove timezone   # do ambiente todo, com pergunta
```

```bash
{{bin}} ansible var remove http_port --group web --dry-run --json   # plano em JSON
```

### `{{bin}} ansible secret`

Cria, muda, lista, remove, procura e cifra os segredos de um ambiente.

#### Sintaxe

```bash
{{bin}} ansible secret <subcommand> [options]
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

Sem subcomando ou com um que não existe: `USAGE` (2).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora do macOS 12 ou mais novo em Intel ou Apple Silicon e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Escolha um subcomando (`list`, `show`, `set`, `generate`, `remove`, `scan`, `protect`). Gravar um segredo exige a chave do ambiente: crie com `ansible key generate`.

#### Exemplos

```bash
{{bin}} ansible secret --help   # mostra os subcomandos
```

```bash
{{bin}} ansible secret list   # nomes dos segredos
```

```bash
{{bin}} ansible secret generate db_password --dry-run   # plano de um segredo aleatório
```

```bash
{{bin}} ansible secret set --as become --host web-01   # senha do sudo, em campo escondido
```

```bash
{{bin}} ansible secret scan --json   # senhas abertas, em JSON
```

### `{{bin}} ansible secret list`

Lista os segredos de um ambiente, sem os valores.

#### Sintaxe

```bash
{{bin}} ansible secret list [options]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--group` `<group>` | – | texto | – | não | R, M, WS, O, L, S | Grupo dono do segredo. Sem `--group` e sem `--host`, ele vale para todas as máquinas do ambiente. |
| `--host` `<machine>` | – | texto | – | não | R, M, WS, O, L, S | Máquina dona do segredo. Não combina com `--group`. |
| `--project` `<name>` | `-p` | texto | – | não | R, M, WS, O, L, S | Projeto usado. Dispensável quando só há um registrado. |
| `--env` `<name>` | `-e` | texto | – | não | R, M, WS, O, L, S | Ambiente usado. Dispensável quando o projeto só tem um. |

#### Saída

Tabela com `SECRET`, `SCOPE`, `FILE`, `USED IN` e `MISSING IN`, os ambientes que não têm o segredo. `data` traz `project`, `environment`, `key` e `secrets` (`name`, `variable`, `scope`, `file`, `kind`, `opened`, `usedIn`, `missingIn` e `unknownIn`).

#### Efeitos persistentes

Não muda o projeto. Anota no SetupVibe a data da última leitura.

#### Permissões

Leitura da pasta do projeto e do cofre do SetupVibe pela conta atual.

#### Recusas e exit codes

Projeto ou ambiente que não existe, ou pasta que sumiu: `NOT_FOUND` (6). Mais de um projeto sem `--project`, ou mais de um ambiente sem `--env`: `USAGE` (2), com os nomes. Arquivo do projeto que não abre: `CONFIG` (3) ou `PERMISSION` (7). Cofre do SetupVibe ilegível: `CREDENTIALS` (4). `--group` com `--host`: `USAGE` (2).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora do macOS 12 ou mais novo em Intel ou Apple Silicon e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Sem a chave do ambiente, traz só os nomes que os arquivos abertos citam.

#### Exemplos

```bash
{{bin}} ansible secret list   # único projeto e único ambiente
```

```bash
{{bin}} ansible secret list --project infra --env production   # projeto e ambiente escolhidos
```

```bash
{{bin}} ansible secret list --group web   # só de um grupo
```

```bash
{{bin}} ansible secret list --json   # envelope JSON
```

```bash
{{bin}} ansible secret list --json | jq '.data.secrets[] | select(.missingIn != [])'   # os que faltam em outro ambiente
```

### `{{bin}} ansible secret show`

Mostra o valor aberto de um segredo, só num terminal e com `--reveal`.

#### Sintaxe

```bash
{{bin}} ansible secret show [name] [options]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | texto | – | não | R, M, WS, O, L, S | Nome do segredo, como `db_password`. Dispensável com `--as`. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--reveal` | – | flag | `false` | sim | R, M, WS, O, L, S | Confirma que o valor pode aparecer na tela. |
| `--as` `<use>` | – | `become`, `ssh` | – | não | R, M, WS, O, L, S | Usa no lugar do nome: `become` é a senha do sudo, e `ssh`, a do login. |
| `--group` `<group>` | – | texto | – | não | R, M, WS, O, L, S | Grupo dono do segredo. Sem `--group` e sem `--host`, ele vale para todas as máquinas do ambiente. |
| `--host` `<machine>` | – | texto | – | não | R, M, WS, O, L, S | Máquina dona do segredo. Não combina com `--group`. |
| `--project` `<name>` | `-p` | texto | – | não | R, M, WS, O, L, S | Projeto usado. Dispensável quando só há um registrado. |
| `--env` `<name>` | `-e` | texto | – | não | R, M, WS, O, L, S | Ambiente usado. Dispensável quando o projeto só tem um. |

#### Saída

Só o valor, na tela. Nada vai para o registro.

#### Efeitos persistentes

Nenhum. Só lê.

#### Permissões

Leitura da pasta do projeto e do cofre do SetupVibe pela conta atual.

#### Recusas e exit codes

Sem `--reveal`, com `--json` ou com a saída indo para um arquivo ou outro programa: `USAGE` (2). Segredo que não existe neste alcance: `NOT_FOUND` (6), com os alcances que o têm. Ambiente sem a chave certa: `CREDENTIALS` (4). Projeto ou ambiente que não existe, ou pasta que sumiu: `NOT_FOUND` (6). Mais de um projeto sem `--project`, ou mais de um ambiente sem `--env`: `USAGE` (2), com os nomes. Arquivo do projeto que não abre: `CONFIG` (3) ou `PERMISSION` (7). Cofre do SetupVibe ilegível: `CREDENTIALS` (4).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora do macOS 12 ou mais novo em Intel ou Apple Silicon e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Não existe na web nem no MCP: o valor aparece só no terminal desta máquina.

#### Exemplos

```bash
{{bin}} ansible secret show db_password --reveal   # segredo do ambiente todo
```

```bash
{{bin}} ansible secret show db_password --project infra --env production --reveal   # projeto e ambiente escolhidos
```

```bash
{{bin}} ansible secret show api_token --group web --reveal   # segredo de um grupo
```

```bash
{{bin}} ansible secret show --as become --host web-01 --reveal   # senha do sudo de uma máquina
```

```bash
{{bin}} ansible secret show db_password --reveal --json   # sai com 2: o valor não vai para JSON
```

### `{{bin}} ansible secret set`

Cria um segredo ou troca o valor dele, cifrado com a chave do ambiente.

#### Sintaxe

```bash
{{bin}} ansible secret set [name] [value] [options]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | texto | – | não | R, M, WS, O, L, S | Nome do segredo, como `db_password`. Dispensável com `--as`. |
| `value` | – | texto | – | não | R, M, WS, O, L, S | Sempre recusado, porque outros programas veriam a senha. Existe para explicar o caminho certo. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--value-stdin` | – | flag | `false` | não | R, M, WS, O, L, S | Lê o valor da entrada padrão. Uma linha só perde a quebra do fim, e um texto de várias mantém todas. |
| `--as` `<use>` | – | `become`, `ssh` | – | não | R, M, WS, O, L, S | Usa no lugar do nome: `become` é a senha do sudo, e `ssh`, a do login. |
| `--group` `<group>` | – | texto | – | não | R, M, WS, O, L, S | Grupo dono do segredo. Sem `--group` e sem `--host`, ele vale para todas as máquinas do ambiente. |
| `--host` `<machine>` | – | texto | – | não | R, M, WS, O, L, S | Máquina dona do segredo. Não combina com `--group`. |
| `--project` `<name>` | `-p` | texto | – | não | R, M, WS, O, L, S | Projeto usado. Dispensável quando só há um registrado. |
| `--env` `<name>` | `-e` | texto | – | não | R, M, WS, O, L, S | Ambiente usado. Dispensável quando o projeto só tem um. |
| `--expect` `<digest>` | – | texto | – | não | R, M, WS, O, L, S | Código do plano que você leu, da linha `Digest`. Se os arquivos mudaram desde então, nada é gravado. |
| `--dry-run` | – | flag | `false` | não | R, M, WS, O, L, S | Mostra o plano sem mudar nada. |
| `--yes` | `-y` | flag | `false` | não | R, M, WS, O, L, S | Confirma sem perguntar. Necessária fora de um terminal. |

#### Saída

O valor nunca aparece: no lugar dele vem `(secret)`. O plano mostra a diferença de cada arquivo, as notas e, no fim, `Digest`, o código para usar em `--expect`. `data` traz `project`, `environment`, `description`, `digest`, `files` (`path`, `action` e `diff`) e `notes`. No plano vem `dryRun: true`; depois de gravar, `changed`, `warning` e `log`. `data.name` traz o nome do segredo, e cada arquivo diz se é cifrado, em `encrypted`.

#### Efeitos persistentes

Grava `vault_<nome>` no `vault.yml` do alcance, cifrado, e cita a variável no `vars.yml` ao lado. Se o segredo já está em outro lugar do projeto, muda lá. Os outros segredos mantêm o valor. Grava um registro sem o valor.

#### Permissões

Escrita na pasta do projeto. Não usa sudo nem conecta nas máquinas.

#### Recusas e exit codes

Valor escrito como argumento, vazio ou digitado diferente na segunda vez: `USAGE` (2). Grupo ou máquina que não existe: `NOT_FOUND` (6). Ambiente sem chave, com a chave errada ou com uma troca de chave pela metade: `CREDENTIALS` (4), com o comando que resolve. Projeto ou ambiente que não existe, ou pasta que sumiu: `NOT_FOUND` (6). Mais de um projeto sem `--project`, ou mais de um ambiente sem `--env`: `USAGE` (2), com os nomes. Fora de um terminal sem `--yes`: `USAGE` (2). Arquivo que mudou desde o plano, ou resultado que o Ansible não aceita: `CONFIG` (3), e os arquivos anteriores voltam. Sem permissão de escrita: `PERMISSION` (7). Cofre do SetupVibe ilegível: `CREDENTIALS` (4). Confirmação recusada: `INTERRUPTED` (130). Ansible ausente: `NOT_FOUND` (6), com o comando de instalação da edição.

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora do macOS 12 ou mais novo em Intel ou Apple Silicon e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Muda o valor guardado no projeto. A senha no servidor ou no serviço continua a mesma até você trocá-la lá.

#### Exemplos

```bash
{{bin}} ansible secret set db_password   # pede o valor duas vezes, em campo escondido
```

```bash
{{bin}} ansible secret set --as become --host web-01   # senha do sudo de uma máquina
```

```bash
{{bin}} ansible secret set db_password --dry-run   # plano, sem pedir o valor
```

```bash
{{bin}} ansible secret set tls_key --group web --value-stdin --yes < key.pem   # valor de um arquivo
```

```bash
{{bin}} ansible secret set db_password --env staging --dry-run --json   # plano em JSON
```

### `{{bin}} ansible secret generate`

Cria um segredo com um valor aleatório, gravado sem aparecer.

#### Sintaxe

```bash
{{bin}} ansible secret generate [name] [options]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | texto | – | não | R, M, WS, O, L, S | Nome do segredo, como `db_password`. Dispensável com `--as`. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--length` `<number>` | – | inteiro de 12 a 512 | `32` | não | R, M, WS, O, L, S | Quantas letras e números. |
| `--replace` | – | flag | `false` | não | R, M, WS, O, L, S | Troca o valor de um segredo que já existe. |
| `--as` `<use>` | – | `become`, `ssh` | – | não | R, M, WS, O, L, S | Usa no lugar do nome: `become` é a senha do sudo, e `ssh`, a do login. |
| `--group` `<group>` | – | texto | – | não | R, M, WS, O, L, S | Grupo dono do segredo. Sem `--group` e sem `--host`, ele vale para todas as máquinas do ambiente. |
| `--host` `<machine>` | – | texto | – | não | R, M, WS, O, L, S | Máquina dona do segredo. Não combina com `--group`. |
| `--project` `<name>` | `-p` | texto | – | não | R, M, WS, O, L, S | Projeto usado. Dispensável quando só há um registrado. |
| `--env` `<name>` | `-e` | texto | – | não | R, M, WS, O, L, S | Ambiente usado. Dispensável quando o projeto só tem um. |
| `--expect` `<digest>` | – | texto | – | não | R, M, WS, O, L, S | Código do plano que você leu, da linha `Digest`. Se os arquivos mudaram desde então, nada é gravado. |
| `--dry-run` | – | flag | `false` | não | R, M, WS, O, L, S | Mostra o plano sem mudar nada. |
| `--yes` | `-y` | flag | `false` | não | R, M, WS, O, L, S | Confirma sem perguntar. Necessária fora de um terminal. |

#### Saída

O plano mostra a diferença de cada arquivo, as notas e, no fim, `Digest`, o código para usar em `--expect`. `data` traz `project`, `environment`, `description`, `digest`, `files` (`path`, `action` e `diff`) e `notes`. No plano vem `dryRun: true`; depois de gravar, `changed`, `warning` e `log`. `data` traz também `name` e `length`, e nunca o valor.

#### Efeitos persistentes

Grava como `ansible secret set`: o valor cifrado no `vault.yml` do alcance e a citação no `vars.yml`.

#### Permissões

Escrita na pasta do projeto. Não usa sudo nem conecta nas máquinas.

#### Recusas e exit codes

Segredo que já existe, sem `--replace`, ou tamanho fora do limite: `USAGE` (2). Grupo ou máquina que não existe: `NOT_FOUND` (6). Ambiente sem chave, com a chave errada ou com uma troca de chave pela metade: `CREDENTIALS` (4), com o comando que resolve. Projeto ou ambiente que não existe, ou pasta que sumiu: `NOT_FOUND` (6). Mais de um projeto sem `--project`, ou mais de um ambiente sem `--env`: `USAGE` (2), com os nomes. Fora de um terminal sem `--yes`: `USAGE` (2). Arquivo que mudou desde o plano, ou resultado que o Ansible não aceita: `CONFIG` (3), e os arquivos anteriores voltam. Sem permissão de escrita: `PERMISSION` (7). Cofre do SetupVibe ilegível: `CREDENTIALS` (4). Confirmação recusada: `INTERRUPTED` (130). Ansible ausente: `NOT_FOUND` (6), com o comando de instalação da edição.

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora do macOS 12 ou mais novo em Intel ou Apple Silicon e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Não muda a senha no serviço que a usa. Para ver o valor, use `ansible secret show --reveal`.

#### Exemplos

```bash
{{bin}} ansible secret generate db_password --dry-run   # mostra os arquivos que mudam
```

```bash
{{bin}} ansible secret generate db_password --yes   # 32 caracteres
```

```bash
{{bin}} ansible secret generate db_password --length 64 --env production --yes   # outro tamanho
```

```bash
{{bin}} ansible secret generate db_password --replace --yes   # troca o valor atual
```

```bash
{{bin}} ansible secret generate api_token --group web --dry-run --json   # plano em JSON
```

### `{{bin}} ansible secret remove`

Remove um segredo e a variável que o cita.

#### Sintaxe

```bash
{{bin}} ansible secret remove [name] [options]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | texto | – | não | R, M, WS, O, L, S | Nome do segredo, como `db_password`. Dispensável com `--as`. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--allow-in-use` | – | flag | `false` | não | R, M, WS, O, L, S | Remove mesmo com lugares que ainda o usam. Eles deixam de funcionar. |
| `--as` `<use>` | – | `become`, `ssh` | – | não | R, M, WS, O, L, S | Usa no lugar do nome: `become` é a senha do sudo, e `ssh`, a do login. |
| `--group` `<group>` | – | texto | – | não | R, M, WS, O, L, S | Grupo dono do segredo. Sem `--group` e sem `--host`, ele vale para todas as máquinas do ambiente. |
| `--host` `<machine>` | – | texto | – | não | R, M, WS, O, L, S | Máquina dona do segredo. Não combina com `--group`. |
| `--project` `<name>` | `-p` | texto | – | não | R, M, WS, O, L, S | Projeto usado. Dispensável quando só há um registrado. |
| `--env` `<name>` | `-e` | texto | – | não | R, M, WS, O, L, S | Ambiente usado. Dispensável quando o projeto só tem um. |
| `--expect` `<digest>` | – | texto | – | não | R, M, WS, O, L, S | Código do plano que você leu, da linha `Digest`. Se os arquivos mudaram desde então, nada é gravado. |
| `--dry-run` | – | flag | `false` | não | R, M, WS, O, L, S | Mostra o plano sem mudar nada. |
| `--yes` | `-y` | flag | `false` | não | R, M, WS, O, L, S | Confirma sem perguntar. Necessária fora de um terminal. |

#### Saída

O plano mostra a diferença de cada arquivo, as notas e, no fim, `Digest`, o código para usar em `--expect`. `data` traz `project`, `environment`, `description`, `digest`, `files` (`path`, `action` e `diff`) e `notes`. No plano vem `dryRun: true`; depois de gravar, `changed`, `warning` e `log`. `data` traz também `name` e `usedIn`, os lugares que o usam.

#### Efeitos persistentes

Tira o valor do arquivo cifrado e a citação do `vars.yml`. Os outros segredos mantêm o valor.

#### Permissões

Escrita na pasta do projeto. Não usa sudo nem conecta nas máquinas.

#### Recusas e exit codes

Segredo em uso, sem `--allow-in-use`: `USAGE` (2), com os lugares. Segredo que não existe neste alcance: `NOT_FOUND` (6). Ambiente sem chave, com a chave errada ou com uma troca de chave pela metade: `CREDENTIALS` (4), com o comando que resolve. Projeto ou ambiente que não existe, ou pasta que sumiu: `NOT_FOUND` (6). Mais de um projeto sem `--project`, ou mais de um ambiente sem `--env`: `USAGE` (2), com os nomes. Fora de um terminal sem `--yes`: `USAGE` (2). Arquivo que mudou desde o plano, ou resultado que o Ansible não aceita: `CONFIG` (3), e os arquivos anteriores voltam. Sem permissão de escrita: `PERMISSION` (7). Cofre do SetupVibe ilegível: `CREDENTIALS` (4). Confirmação recusada: `INTERRUPTED` (130). Ansible ausente: `NOT_FOUND` (6), com o comando de instalação da edição.

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora do macOS 12 ou mais novo em Intel ou Apple Silicon e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

O valor removido só volta pelo histórico do Git, com a chave daquela época.

#### Exemplos

```bash
{{bin}} ansible secret remove db_password --dry-run   # mostra os arquivos e os usos
```

```bash
{{bin}} ansible secret remove db_password --yes   # recusa se estiver em uso
```

```bash
{{bin}} ansible secret remove db_password --group web --yes   # de um grupo
```

```bash
{{bin}} ansible secret remove db_password --allow-in-use --yes   # mesmo em uso
```

```bash
{{bin}} ansible secret remove db_password --dry-run --json   # plano em JSON
```

### `{{bin}} ansible secret scan`

Procura senhas, tokens e chaves privadas em texto aberto nos arquivos de um projeto.

#### Sintaxe

```bash
{{bin}} ansible secret scan [project] [options]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `project` | – | texto | – | não | R, M, WS, O, L, S | Nome do projeto. Dispensável quando só há um registrado. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--project` `<name>` | `-p` | texto | – | não | R, M, WS, O, L, S | Projeto usado. Dispensável quando só há um registrado. |

#### Saída

Tabela com `PLACE`, `NAME`, `REASON` e `IN GIT`, que diz se o valor já está no histórico do Git. `data` traz `project`, `findings` (`file`, `line`, `name`, `reason`, `value`, sempre `(secret)`, `environment` e `inGit`) e `warnings`. O valor não aparece.

#### Efeitos persistentes

Não muda o projeto. Anota no SetupVibe a data da última leitura.

#### Permissões

Leitura da pasta do projeto e do cofre do SetupVibe pela conta atual.

#### Recusas e exit codes

Projeto que não existe ou pasta que sumiu: `NOT_FOUND` (6). Mais de um projeto sem o nome: `USAGE` (2). Arquivo do projeto que não abre: `CONFIG` (3) ou `PERMISSION` (7). Cofre do SetupVibe ilegível: `CREDENTIALS` (4).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora do macOS 12 ou mais novo em Intel ou Apple Silicon e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Encontrar um valor aberto não é erro: o comando sai com 0, e um script lê `findings`. A procura usa nomes e formatos conhecidos, então pode deixar passar um valor com nome comum.

#### Exemplos

```bash
{{bin}} ansible secret scan   # único projeto
```

```bash
{{bin}} ansible secret scan infra   # um projeto
```

```bash
{{bin}} ansible secret scan --project infra   # o mesmo, com option
```

```bash
{{bin}} ansible secret scan infra --json   # envelope JSON
```

```bash
{{bin}} ansible secret scan infra --json | jq '.data.findings | length'   # quantos valores abertos
```

### `{{bin}} ansible secret protect`

Leva um valor aberto para o arquivo cifrado do ambiente e deixa a citação no lugar.

#### Sintaxe

```bash
{{bin}} ansible secret protect <name> --file <path> [options]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | texto | – | sim | R, M, WS, O, L, S | Nome da variável no arquivo, como `ansible secret scan` mostra. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--file` `<path>` | – | caminho | – | sim | R, M, WS, O, L, S | Arquivo com o valor aberto, a partir da pasta do projeto ou do ambiente. |
| `--line` `<number>` | – | número da linha | – | não | R, M, WS, O, L, S | Linha do nome, quando ele aparece mais de uma vez no arquivo. |
| `--to` `<name>` | – | texto | – | não | R, M, WS, O, L, S | Nome do segredo. Sem ela, vale o da variável. |
| `--group` `<group>` | – | texto | – | não | R, M, WS, O, L, S | Grupo que recebe o segredo, quando o arquivo não é de um grupo nem de uma máquina, como o de uma role. |
| `--host` `<machine>` | – | texto | – | não | R, M, WS, O, L, S | Máquina que recebe o segredo, no mesmo caso. Não combina com `--group`. |
| `--project` `<name>` | `-p` | texto | – | não | R, M, WS, O, L, S | Projeto usado. Dispensável quando só há um registrado. |
| `--env` `<name>` | `-e` | texto | – | não | R, M, WS, O, L, S | Ambiente usado. Dispensável quando o projeto só tem um. |
| `--expect` `<digest>` | – | texto | – | não | R, M, WS, O, L, S | Código do plano que você leu, da linha `Digest`. Se os arquivos mudaram desde então, nada é gravado. |
| `--dry-run` | – | flag | `false` | não | R, M, WS, O, L, S | Mostra o plano sem mudar nada. |
| `--yes` | `-y` | flag | `false` | não | R, M, WS, O, L, S | Confirma sem perguntar. Necessária fora de um terminal. |

#### Saída

O plano mostra a diferença de cada arquivo, as notas e, no fim, `Digest`, o código para usar em `--expect`. `data` traz `project`, `environment`, `description`, `digest`, `files` (`path`, `action` e `diff`) e `notes`. No plano vem `dryRun: true`; depois de gravar, `changed`, `warning` e `log`. `data` traz também `name`, `file`, `line` e `inGit`.

#### Efeitos persistentes

Tira o valor do arquivo aberto, põe a citação no lugar e grava o valor cifrado no `vault.yml` do alcance.

#### Permissões

Escrita na pasta do projeto. Não usa sudo nem conecta nas máquinas.

#### Recusas e exit codes

Sem `--file`, nome repetido sem `--line`, valor já cifrado, segredo com o mesmo nome ou arquivo que não é de variáveis: `USAGE` (2). Arquivo ou valor que não existe: `NOT_FOUND` (6). Ambiente sem chave, com a chave errada ou com uma troca de chave pela metade: `CREDENTIALS` (4), com o comando que resolve. Projeto ou ambiente que não existe, ou pasta que sumiu: `NOT_FOUND` (6). Mais de um projeto sem `--project`, ou mais de um ambiente sem `--env`: `USAGE` (2), com os nomes. Fora de um terminal sem `--yes`: `USAGE` (2). Arquivo que mudou desde o plano, ou resultado que o Ansible não aceita: `CONFIG` (3), e os arquivos anteriores voltam. Sem permissão de escrita: `PERMISSION` (7). Cofre do SetupVibe ilegível: `CREDENTIALS` (4). Confirmação recusada: `INTERRUPTED` (130). Ansible ausente: `NOT_FOUND` (6), com o comando de instalação da edição.

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora do macOS 12 ou mais novo em Intel ou Apple Silicon e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Um valor que já foi para o Git continua no histórico dele. Troque a senha no serviço e grave a nova com `ansible secret set`.

#### Exemplos

```bash
{{bin}} ansible secret protect smtp_password --file inventory/production/group_vars/web/vars.yml --dry-run   # mostra os dois arquivos
```

```bash
{{bin}} ansible secret protect smtp_password --file group_vars/web/vars.yml --env production --yes   # caminho a partir do ambiente
```

```bash
{{bin}} ansible secret protect password --file roles/mail/defaults/main.yml --line 4 --to smtp_password --yes   # escolhe a linha e o nome
```

```bash
{{bin}} ansible secret protect password --file roles/mail/defaults/main.yml --to smtp_password --group web --dry-run   # valor de uma role, para um grupo
```

```bash
{{bin}} ansible secret protect smtp_password --file group_vars/web/vars.yml --dry-run --json   # plano em JSON
```

### `{{bin}} ansible playbook`

Lista, inspeciona, confere a sintaxe, simula, executa, repete e cancela playbooks Ansible do projeto.

#### Sintaxe

```bash
{{bin}} ansible playbook <subcommand> [options]
```

#### Argumentos e options

Aceita somente as opções globais.

#### Saída

Sem subcomando, exibe a ajuda e sai com 2. `--help` sai com 0.

#### Efeitos persistentes

Nenhum. A ajuda apenas lê a árvore de comandos, sem conectar nas máquinas nem alterar nada.

#### Permissões

Você pode consultar a ajuda como usuário comum.

#### Recusas e exit codes

Sem subcomando ou com um que não existe: `USAGE` (2).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora do macOS 12 ou mais novo em Intel ou Apple Silicon e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Escolha um subcomando (`list`, `show`, `syntax`, `simulate`, `run`, `retry` ou `cancel`). Não edita o texto de um playbook nem agenda execuções.

#### Exemplos

```bash
{{bin}} ansible playbook --help   # mostra os subcomandos de playbook
```

```bash
{{bin}} ansible playbook list --project infra   # lista os playbooks do projeto
```

```bash
{{bin}} ansible playbook syntax playbooks/site.yml   # confere a sintaxe sem conectar
```

```bash
{{bin}} ansible playbook simulate playbooks/site.yml --dry-run   # mostra o plano da simulação
```

```bash
{{bin}} ansible playbook run playbooks/site.yml --diff --yes   # executa com diferenças
```

### `{{bin}} ansible playbook list`

Lista os playbooks de um projeto com os plays e o alvo de cada um, lendo apenas os arquivos YAML.

#### Sintaxe

```bash
{{bin}} ansible playbook list [project] [options]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `project` | – | texto | – | não | R, M, WS, O, L, S | Nome do projeto. Dispensável quando só há um registrado. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--project` `<name>` | `-p` | texto | – | não | R, M, WS, O, L, S | Projeto usado. Dispensável quando só há um registrado. |

#### Saída

Tabela com `FILE`, `PLAYS`, `TARGET` e `ERROR`. Arquivos YAML inválidos aparecem na lista com o erro na coluna `ERROR`. `data` traz `project` e `playbooks` (`file`, `plays` com `name`, `hosts` ou `importPlaybook`, e `error`).

#### Efeitos persistentes

Não conecta nas máquinas e não muda nada nelas nem na pasta do projeto. Anota no SetupVibe a data da última leitura do projeto.

#### Permissões

Leitura da pasta do projeto pela conta atual. Não precisa do Ansible instalado.

#### Recusas e exit codes

Projeto que não existe ou pasta que sumiu: `NOT_FOUND` (6). Mais de um projeto sem informar o nome: `USAGE` (2), com os nomes. Banco de estado do SetupVibe ilegível: `CONFIG` (3).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora do macOS 12 ou mais novo em Intel ou Apple Silicon e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Procura arquivos `.yml` e `.yaml` na raiz do projeto e até 3 níveis dentro de `playbooks/`. Arquivos de tarefas dentro de `roles/`, `tasks/`, `group_vars/` e `host_vars/` ficam de fora.

#### Exemplos

```bash
{{bin}} ansible playbook list   # único projeto registrado
```

```bash
{{bin}} ansible playbook list infra   # projeto por argumento
```

```bash
{{bin}} ansible playbook list --project infra   # projeto por option
```

```bash
{{bin}} ansible playbook list --json   # lista em JSON
```

```bash
{{bin}} ansible playbook list infra --json | jq '.data.playbooks[].file'   # apenas os caminhos
```

### `{{bin}} ansible playbook show`

Mostra as máquinas alcançadas, as tarefas em ordem e as tags de um playbook, usando `--list-hosts`, `--list-tasks` e `--list-tags`.

#### Sintaxe

```bash
{{bin}} ansible playbook show <file> [options]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `file` | – | caminho | – | sim | R, M, WS, O, L, S | Caminho do playbook dentro da pasta do projeto, como `playbooks/site.yml`. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--project` `<name>` | `-p` | texto | – | não | R, M, WS, O, L, S | Projeto usado. Dispensável quando só há um registrado. |
| `--env` `<name>` | `-e`, `--environment` | texto | – | não | R, M, WS, O, L, S | Ambiente usado. Dispensável quando o projeto só tem um. |

#### Saída

Resumo com o arquivo, o projeto, o ambiente, as máquinas alcançadas, as tags e a tabela `PLAY`, `TASK` e `TAGS`. `data` traz `project`, `environment`, `file`, `hosts`, `tasks` (`play`, `name`, `tags`), `tags` e `warnings`.

#### Efeitos persistentes

Não conecta nas máquinas e não muda nada nelas nem na pasta do projeto. Anota no SetupVibe a data da última leitura do projeto.

#### Permissões

Leitura da pasta do projeto, do cofre do SetupVibe e do `ansible-playbook` instalado.

#### Recusas e exit codes

Caminho que começa com hífen ou aponta para fora da pasta real do projeto (inclusive por link): `USAGE` (2). Playbook, projeto, ambiente ou `ansible-playbook` ausente: `NOT_FOUND` (6). Mais de um projeto sem `--project` ou mais de um ambiente sem `--env`: `USAGE` (2). Erro de sintaxe ou de inventário no Ansible: `CONFIG` (3). Cofre do SetupVibe ilegível: `CREDENTIALS` (4). Sem permissão num arquivo do projeto: `PERMISSION` (7).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora do macOS 12 ou mais novo em Intel ou Apple Silicon e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Avalia o inventário do ambiente escolhido sem abrir SSH. Tarefas incluídas dinamicamente só em tempo de execução podem não aparecer em `--list-tasks`.

#### Exemplos

```bash
{{bin}} ansible playbook show playbooks/site.yml   # único projeto e ambiente
```

```bash
{{bin}} ansible playbook show playbooks/site.yml --project infra --environment production   # projeto e ambiente escolhidos
```

```bash
{{bin}} ansible playbook show playbooks/site.yml --env staging   # outro ambiente
```

```bash
{{bin}} ansible playbook show playbooks/site.yml --json   # detalhe completo em JSON
```

```bash
{{bin}} ansible playbook show playbooks/site.yml --json | jq '.data.hosts'   # lista de máquinas alcançadas
```

### `{{bin}} ansible playbook syntax`

Confere a sintaxe de um playbook com `ansible-playbook --syntax-check`, sem conectar em nenhuma máquina.

#### Sintaxe

```bash
{{bin}} ansible playbook syntax <file> [options]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `file` | – | caminho | – | sim | R, M, WS, O, L, S | Caminho do playbook dentro da pasta do projeto. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--project` `<name>` | `-p` | texto | – | não | R, M, WS, O, L, S | Projeto usado. Dispensável quando só há um registrado. |
| `--env` `<name>` | `-e`, `--environment` | texto | – | não | R, M, WS, O, L, S | Ambiente usado. Dispensável quando o projeto só tem um. |

#### Saída

Confirma `syntax is valid.` quando o arquivo está certo; quando há erro, mostra o arquivo, a linha, a coluna (se disponível) e a causa. `data` traz `project`, `file`, `valid`, `line`, `column` e `cause`.

#### Efeitos persistentes

Nenhum. Não conecta nas máquinas e não muda nada nelas nem na pasta do projeto.

#### Permissões

Leitura da pasta do projeto, do cofre do SetupVibe e do `ansible-playbook` instalado.

#### Recusas e exit codes

Erro de sintaxe no playbook: `CONFIG` (3), com arquivo, linha e causa. Caminho fora da pasta do projeto ou iniciado com hífen: `USAGE` (2). Playbook, projeto, ambiente ou `ansible-playbook` ausente: `NOT_FOUND` (6). Cofre ilegível: `CREDENTIALS` (4). Sem permissão de leitura: `PERMISSION` (7).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora do macOS 12 ou mais novo em Intel ou Apple Silicon e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Valida apenas a sintaxe YAML e a estrutura do playbook segundo o `ansible-playbook --syntax-check`. Não testa se os comandos dentro das tarefas funcionam nos servidores nem confere as regras do `ansible-lint`: para isso, use `ansible lint run`.

#### Exemplos

```bash
{{bin}} ansible playbook syntax playbooks/site.yml   # único projeto e ambiente
```

```bash
{{bin}} ansible playbook syntax playbooks/site.yml --project infra   # projeto escolhido
```

```bash
{{bin}} ansible playbook syntax playbooks/site.yml --project infra --env production   # projeto e ambiente
```

```bash
{{bin}} ansible playbook syntax playbooks/site.yml --json   # resultado em JSON
```

```bash
{{bin}} ansible playbook syntax playbooks/site.yml --json | jq '.data.valid'   # apenas verdadeiro ou falso
```

### `{{bin}} ansible playbook simulate`

Executa um playbook em modo de simulação com diferenças (`--check --diff`), mostrando por máquina o que mudaria sem aplicar alterações.

#### Sintaxe

```bash
{{bin}} ansible playbook simulate <file> [options]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `file` | – | caminho | – | sim | R, M, WS, O, L, S | Caminho do playbook dentro da pasta do projeto. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--project` `<name>` | `-p` | texto | – | não | R, M, WS, O, L, S | Projeto usado. Dispensável quando só há um registrado. |
| `--env` `<name>` | `-e`, `--environment` | texto | – | não | R, M, WS, O, L, S | Ambiente usado. Dispensável quando o projeto só tem um. |
| `--limit` `<pattern>` | `-l` | máquinas ou grupos | – | não | R, M, WS, O, L, S | Alcança só estas máquinas ou grupos, como `web` ou `web:!web-02`. |
| `--tag` `<tag>` | `-t` | texto | – | não | R, M, WS, O, L, S | Executa só tarefas com esta tag. Repita para informar mais de uma. |
| `--skip-tag` `<tag>` | – | texto | – | não | R, M, WS, O, L, S | Pula tarefas com esta tag. Repita para informar mais de uma. |
| `--var` `<name=value>` | – | `nome=valor` | – | não | R, M, WS, O, L, S | Variável extra enviada em JSON. Repita para mais de uma. Recusa segredos. |
| `--start-at` `<task>` | – | texto | – | não | R, M, WS, O, L, S | Começa a simulação na tarefa com este nome exato. |
| `--timeout` `<seconds>` | – | inteiro de 1 a 86400 | `3600` | não | R, M, WS, O, L, S | Tempo máximo em segundos antes de encerrar a execução. |
| `--dry-run` | – | flag | `false` | não | R, M, WS, O, L, S | Mostra o plano (máquinas, tarefas, tags, variáveis e avisos) sem conectar. |
| `--yes` | `-y` | flag | `false` | não | R, M, WS, O, L, S | Confirma sem perguntar quando há tarefa com `check_mode` desligado. |

#### Saída

Com `--dry-run`, mostra o plano sem conectar; `data` traz `dryRun` e `plan`. Na simulação, imprime cada play, tarefa e resultado por máquina ao vivo (`ok`, `changed`, `failed`, `unreachable` ou `skipped`) e o resumo final com o identificador `Run <id>`. `data` traz `id`, `kind` (`simulate`), `status`, `project`, `environment`, `target`, `parentRunId`, `hosts`, `failedHosts`, `events`, `eventsTruncated` e `log`. Qualquer valor de segredo aparece mascarado como `(secret)`.

#### Efeitos persistentes

Com `--dry-run`, não conecta nas máquinas nem grava histórico. Sem `--dry-run`, conecta nas máquinas por SSH em modo `--check --diff` e não aplica mudanças nelas, salvo em tarefas que desligam `check_mode` explicitamente (nesse caso o plano avisa e exige confirmação). Não altera arquivos do projeto. Grava a execução no histórico (`~/.setupvibe/service.db`) e o callback interno em `~/.setupvibe/ansible/callbacks/`.

#### Permissões

Acesso por SSH às máquinas do ambiente, `ansible-playbook` instalado e leitura do cofre do SetupVibe.

#### Recusas e exit codes

Opções inválidas, playbook interativo (`vars_prompt` ou `pause` sem duração), segredo em `--var`, arquivo alterado após o plano, ou confirmação exigida (tarefa com `check_mode` desligado) sem `--yes` fora de um terminal: `USAGE` (2). Falha de tarefa, máquina inalcançável ou tempo esgotado (`--timeout`): `NETWORK_OR_API` (5), com o resultado das demais máquinas. Playbook, projeto, ambiente, Ansible ausente ou nenhuma máquina alcançada pelo `--limit`: `NOT_FOUND` (6). Erro de sintaxe ou configuração do projeto: `CONFIG` (3). Cofre ilegível ou chave ausente: `CREDENTIALS` (4). Sem permissão num arquivo: `PERMISSION` (7). Cancelado por `Ctrl+C`, `ansible playbook cancel` ou confirmação recusada: `INTERRUPTED` (130).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora do macOS 12 ou mais novo em Intel ou Apple Silicon e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Simular depende do suporte de cada módulo do Ansible ao `check_mode`: tarefas com `check_mode: false` realmente rodam nas máquinas, por isso exigem confirmação. Funciona só com o `ansible-core`, sem exigir a coleção `ansible.posix`.

#### Exemplos

```bash
{{bin}} ansible playbook simulate playbooks/site.yml --dry-run   # vê o plano sem conectar
```

```bash
{{bin}} ansible playbook simulate playbooks/site.yml --project infra --env production   # simula com diferenças
```

```bash
{{bin}} ansible playbook simulate playbooks/site.yml --limit web-01 --tag nginx   # limita máquina e tag
```

```bash
{{bin}} ansible playbook simulate playbooks/site.yml --var app_version=2.1.0 --skip-tag slow   # passa variável extra e pula tag
```

```bash
{{bin}} ansible playbook simulate playbooks/site.yml --yes --json   # simula com saída em JSON
```

### `{{bin}} ansible playbook run`

Executa um playbook nas máquinas do ambiente com andamento ao vivo por máquina e registro no histórico.

#### Sintaxe

```bash
{{bin}} ansible playbook run <file> [options]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `file` | – | caminho | – | sim | R, M, WS, O, L, S | Caminho do playbook dentro da pasta do projeto. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--diff` | – | flag | `false` | não | R, M, WS, O, L, S | Mostra as diferenças de arquivo durante a execução. |
| `--project` `<name>` | `-p` | texto | – | não | R, M, WS, O, L, S | Projeto usado. Dispensável quando só há um registrado. |
| `--env` `<name>` | `-e`, `--environment` | texto | – | não | R, M, WS, O, L, S | Ambiente usado. Dispensável quando o projeto só tem um. |
| `--limit` `<pattern>` | `-l` | máquinas ou grupos | – | não | R, M, WS, O, L, S | Alcança só estas máquinas ou grupos, como `web` ou `web:!web-02`. |
| `--tag` `<tag>` | `-t` | texto | – | não | R, M, WS, O, L, S | Executa só tarefas com esta tag. Repita para informar mais de uma. |
| `--skip-tag` `<tag>` | – | texto | – | não | R, M, WS, O, L, S | Pula tarefas com esta tag. Repita para informar mais de uma. |
| `--var` `<name=value>` | – | `nome=valor` | – | não | R, M, WS, O, L, S | Variável extra enviada em JSON. Repita para mais de uma. Recusa segredos. |
| `--start-at` `<task>` | – | texto | – | não | R, M, WS, O, L, S | Começa a execução na tarefa com este nome exato. |
| `--timeout` `<seconds>` | – | inteiro de 1 a 86400 | `3600` | não | R, M, WS, O, L, S | Tempo máximo em segundos antes de encerrar a execução. |
| `--dry-run` | – | flag | `false` | não | R, M, WS, O, L, S | Mostra o plano completo sem conectar nem aplicar nada. |
| `--yes` | `-y` | flag | `false` | não | R, M, WS, O, L, S | Confirma sem perguntar. Necessária fora de um terminal. |

#### Saída

Com `--dry-run`, mostra o plano; `data` traz `dryRun` e `plan`. Ao executar, transmite um evento por máquina e tarefa ao vivo e exibe o resumo por máquina ao final (as que falharam primeiro, com a tarefa e a causa) seguido de `Run <id>`. `data` traz `id`, `kind` (`run`), `status`, `project`, `environment`, `target`, `parentRunId`, `hosts`, `failedHosts`, `events`, `eventsTruncated` e `log`. Valores de segredos e chaves saem sempre mascarados.

#### Efeitos persistentes

Com `--dry-run`, não conecta nas máquinas nem altera nada. Ao confirmar e executar, conecta por SSH e aplica as mudanças descritas no playbook nas máquinas alcançadas. Não altera nenhum arquivo na pasta do projeto. Grava a execução e os eventos mascarados em `~/.setupvibe/service.db` e mantém o callback em `~/.setupvibe/ansible/callbacks/`.

#### Permissões

Acesso por SSH (e privilégios configurados no playbook, como `become`) nas máquinas alcançadas, `ansible-playbook` instalado e acesso ao cofre do SetupVibe.

#### Recusas e exit codes

Sem `--yes` fora de um terminal (devolve o plano em `data.plan`), opção inválida, segredo em `--var`, playbook interativo (`vars_prompt` ou `pause` sem duração) ou arquivo modificado depois do plano: `USAGE` (2). Uma ou mais máquinas com falha, inalcançáveis ou tempo esgotado (`--timeout`): `NETWORK_OR_API` (5), preservando o relato das demais. Playbook, projeto, ambiente, Ansible ausente ou nenhuma máquina alcançada: `NOT_FOUND` (6). Erro de sintaxe ou configuração: `CONFIG` (3). Cofre ilegível ou chave ausente: `CREDENTIALS` (4). Sem permissão num arquivo: `PERMISSION` (7). Confirmação recusada, `Ctrl+C` ou `ansible playbook cancel`: `INTERRUPTED` (130).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora do macOS 12 ou mais novo em Intel ou Apple Silicon e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Sempre exige confirmação (ou `--yes`). Tarefas em laço (`loop`) emitem um evento por tarefa e máquina. Tarefas com `no_log` ocultam o resultado. Se o playbook falhar em parte das máquinas, use `ansible playbook retry <id>` para repetir só nelas.

#### Exemplos

```bash
{{bin}} ansible playbook run playbooks/site.yml --dry-run   # confere o plano antes de executar
```

```bash
{{bin}} ansible playbook run playbooks/site.yml --project infra --env production --yes   # executa sem perguntar
```

```bash
{{bin}} ansible playbook run playbooks/site.yml --diff --limit web-01 --yes   # mostra diferenças em uma máquina
```

```bash
{{bin}} ansible playbook run playbooks/site.yml --tag deploy --var release=2026-12 --timeout 1800 --yes   # filtra tag, passa variável e ajusta timeout
```

```bash
{{bin}} ansible playbook run playbooks/site.yml --start-at "Reload nginx" --yes --json   # retoma numa tarefa específica em JSON
```

### `{{bin}} ansible playbook retry`

Repete uma execução anterior de playbook apenas nas máquinas que falharam ou ficaram inalcançáveis, reutilizando as mesmas opções.

#### Sintaxe

```bash
{{bin}} ansible playbook retry <execution> [options]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `execution` | – | identificador | – | sim | R, M, WS, O, L, S | Identificador da execução obtido em `ansible history list`. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--timeout` `<seconds>` | – | inteiro de 1 a 86400 | `3600` | não | R, M, WS, O, L, S | Novo tempo máximo em segundos; sem ele, usa o da execução original. |
| `--dry-run` | – | flag | `false` | não | R, M, WS, O, L, S | Mostra o plano com as máquinas selecionadas e avisos, sem conectar. |
| `--yes` | `-y` | flag | `false` | não | R, M, WS, O, L, S | Confirma sem perguntar. Necessária fora de um terminal. |

#### Saída

Com `--dry-run`, mostra o plano com `Retry of: <id>` e avisos caso o playbook tenha mudado ou alguma máquina tenha saído do inventário. Na execução, transmite o andamento ao vivo e o resumo final. `data` traz o mesmo formato de `ansible playbook run`, com `parentRunId` apontando para a execução original.

#### Efeitos persistentes

Com `--dry-run`, não conecta nas máquinas nem altera nada. Ao confirmar, conecta por SSH apenas nas máquinas que falharam ou ficaram inalcançáveis (ou no limite original, se a execução foi `interrupted`) e aplica as mudanças se a execução original era `run` (ou simula, se era `simulate`). Grava uma nova linha no histórico ligada por `parentRunId`.

#### Permissões

As mesmas de `ansible playbook run` ou `ansible playbook simulate`, conforme o tipo da execução original.

#### Recusas e exit codes

Execução original sem falhas (exceto `interrupted`), execução do tipo `adhoc`, `--timeout` inválido ou sem `--yes` fora de um terminal: `USAGE` (2). Execução não encontrada, projeto/ambiente/playbook ausente ou todas as máquinas que falharam removidas do inventário: `NOT_FOUND` (6). Nova falha de tarefa, máquina inalcançável ou tempo esgotado: `NETWORK_OR_API` (5). Erro de configuração ou banco ilegível: `CONFIG` (3). Cofre ilegível: `CREDENTIALS` (4). Sem permissão num arquivo: `PERMISSION` (7). Confirmação recusada ou cancelamento: `INTERRUPTED` (130).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora do macOS 12 ou mais novo em Intel ou Apple Silicon e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Vale apenas para execuções de playbook (`run` e `simulate`), não para `ansible adhoc`. Se o arquivo do playbook mudou desde a execução original, o plano avisa; máquinas removidas do inventário ficam de fora com aviso.

#### Exemplos

```bash
{{bin}} ansible playbook retry 0194b1a2-0000-7000-8000-000000000001 --dry-run   # vê quais máquinas serão repetidas
```

```bash
{{bin}} ansible playbook retry 0194b1a2-0000-7000-8000-000000000001 --yes   # repete sem perguntar
```

```bash
{{bin}} ansible playbook retry 0194b1a2-0000-7000-8000-000000000001 --timeout 1800 --yes   # repete com timeout menor
```

```bash
{{bin}} ansible playbook retry 0194b1a2-0000-7000-8000-000000000001 --dry-run --json   # plano da repetição em JSON
```

```bash
{{bin}} ansible playbook retry 0194b1a2-0000-7000-8000-000000000001 --yes --json   # resultado completo em JSON
```

### `{{bin}} ansible playbook cancel`

Cancela uma execução do Ansible em andamento nesta máquina, verificando antes se o processo ainda é o dela.

#### Sintaxe

```bash
{{bin}} ansible playbook cancel <execution> [options]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `execution` | – | identificador | – | sim | R, M, WS, O, L, S | Identificador da execução obtido em `ansible history list`. |

##### Opções

Nenhuma.

#### Saída

Informa se a execução foi cancelada (`Cancelled execution <id>.`), se o sinal foi enviado e ela ainda está encerrando, ou se já havia terminado (`has already finished`). `data` traz `id`, `status`, `alreadyFinished` e `signaled`.

#### Efeitos persistentes

Não conecta nas máquinas por SSH. Envia `SIGINT` ao processo local da execução em andamento (com escalonamento para `SIGTERM` no executor se não sair no prazo) e a execução passa ao estado `cancelled` no histórico, preservando os eventos já registrados. O que já mudou nos servidores antes do cancelamento não é desfeito.

#### Permissões

Permissão do sistema para enviar sinal ao processo da execução (mesma conta que a iniciou) e acesso ao `~/.setupvibe/service.db`.

#### Recusas e exit codes

Execução não encontrada no histórico: `NOT_FOUND` (6). Argumento ausente ou inválido: `USAGE` (2). Banco de estado do SetupVibe ilegível: `CONFIG` (3).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora do macOS 12 ou mais novo em Intel ou Apple Silicon e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Só cancela execuções iniciadas nesta mesma máquina. Confere tanto o PID quanto o carimbo de início do processo para nunca sinalizar um processo diferente. Se a execução já terminou, responde sem tocar em nenhum processo.

#### Exemplos

```bash
{{bin}} ansible playbook cancel 0194b1a2-0000-7000-8000-000000000001   # cancela a execução em andamento
```

```bash
{{bin}} ansible playbook cancel 0194b1a2-0000-7000-8000-000000000001 --json   # retorna o estado em JSON
```

```bash
{{bin}} ansible playbook cancel 0194b1a2-0000-7000-8000-000000000001 --no-color   # saída sem cores ANSI
```

```bash
{{bin}} ansible playbook cancel 0194b1a2-0000-7000-8000-000000000001 --json | jq '.data.status'   # consulta apenas o estado final
```

```bash
{{bin}} ansible playbook cancel 0194b1a2-0000-7000-8000-000000000001 --json | jq '.data.alreadyFinished'   # verifica se já tinha terminado
```

### `{{bin}} ansible adhoc`

Executa um módulo avulso do Ansible num padrão de máquinas ou grupos, com plano, confirmação, andamento por máquina e histórico.

#### Sintaxe

```bash
{{bin}} ansible adhoc <target> [options]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `target` | – | máquinas ou grupos | – | sim | R, M, WS, O, L, S | Padrão de alvo do inventário, como `all`, `web` ou `web-01`. Recusa `@arquivo` e hífen inicial. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--module` `<module>` | `-m` | texto | `command` | não | R, M, WS, O, L, S | Módulo do Ansible a executar, como `command`, `service` ou `ansible.builtin.ping`. |
| `--args` `<args>` | `-a` | texto | – | não | R, M, WS, O, L, S | Argumentos passados ao módulo. Segredos e cabeçalhos de autenticação são recusados. |
| `--project` `<name>` | `-p` | texto | – | não | R, M, WS, O, L, S | Projeto usado. Dispensável quando só há um registrado. |
| `--env` `<name>` | `-e`, `--environment` | texto | – | não | R, M, WS, O, L, S | Ambiente usado. Dispensável quando o projeto só tem um. |
| `--timeout` `<seconds>` | – | inteiro de 1 a 86400 | `3600` | não | R, M, WS, O, L, S | Tempo máximo em segundos antes de encerrar a execução. |
| `--dry-run` | – | flag | `false` | não | R, M, WS, O, L, S | Mostra o módulo, os argumentos e as máquinas alcançadas sem conectar. |
| `--yes` | `-y` | flag | `false` | não | R, M, WS, O, L, S | Confirma sem perguntar. Necessária fora de um terminal. |

#### Saída

Com `--dry-run`, mostra o plano com as máquinas alcançadas; `data` traz `dryRun` e `plan`. Na execução, imprime a saída mascarada por máquina ao vivo e o resumo final com `Run <id>`. `data` traz `id`, `kind` (`adhoc`), `status`, `project`, `environment`, `target` (nome do módulo), `hosts`, `failedHosts`, `events`, `eventsTruncated` e `log`.

#### Efeitos persistentes

Com `--dry-run`, não conecta nas máquinas nem altera nada. Ao confirmar, conecta por SSH nas máquinas alcançadas e executa o módulo pedido, o que pode alterar as máquinas conforme o módulo e os argumentos. Não altera arquivos do projeto. Grava a execução no histórico em `~/.setupvibe/service.db`.

#### Permissões

Acesso por SSH às máquinas do alvo, binário `ansible` instalado e leitura do cofre do SetupVibe.

#### Recusas e exit codes

Alvo inválido (`@arquivo` ou iniciado com hífen), nome de módulo inválido, segredo em `--args`, `--timeout` fora da faixa ou sem `--yes` fora de um terminal: `USAGE` (2). Projeto, ambiente, `ansible` ausente ou nenhuma máquina alcançada pelo alvo: `NOT_FOUND` (6). Falha em máquina, inalcançável ou tempo esgotado: `NETWORK_OR_API` (5). Erro de inventário ou configuração: `CONFIG` (3). Cofre ilegível ou chave ausente: `CREDENTIALS` (4). Sem permissão num arquivo: `PERMISSION` (7). Confirmação recusada ou cancelamento: `INTERRUPTED` (130).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora do macOS 12 ou mais novo em Intel ou Apple Silicon e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Não aceita `ansible playbook retry`. Qualquer valor que pareça segredo em `--args` (senha, token, chave privada ou `Authorization: Bearer`) é recusado sem repetir o valor: guarde segredos com `ansible secret set` e use um playbook.

#### Exemplos

```bash
{{bin}} ansible adhoc web --args uptime --dry-run   # mostra o plano sem conectar
```

```bash
{{bin}} ansible adhoc web --args uptime --yes   # executa uptime no grupo web
```

```bash
{{bin}} ansible adhoc web-01 --module service --args "name=nginx state=restarted" --yes   # reinicia serviço em uma máquina
```

```bash
{{bin}} ansible adhoc all --project infra --env production --args "df -h" --timeout 300 --yes   # checa disco em todo o ambiente
```

```bash
{{bin}} ansible adhoc web --args "uname -r" --yes --json   # saída estruturada em JSON
```

### `{{bin}} ansible history`

Lista e consulta o histórico de execuções do Ansible gravado no SetupVibe.

#### Sintaxe

```bash
{{bin}} ansible history <subcommand> [options]
```

#### Argumentos e options

Aceita somente as opções globais.

#### Saída

Sem subcomando, exibe a ajuda e sai com 2. `--help` sai com 0.

#### Efeitos persistentes

Nenhum. Apenas lê a árvore de comandos, sem conectar nas máquinas nem alterar nada.

#### Permissões

Você pode consultar a ajuda como usuário comum.

#### Recusas e exit codes

Sem subcomando ou com um que não existe: `USAGE` (2).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora do macOS 12 ou mais novo em Intel ou Apple Silicon e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Escolha um subcomando (`list` ou `show`). Cada projeto guarda as 200 execuções mais novas; ao remover o projeto com `ansible project remove`, o histórico dele é apagado.

#### Exemplos

```bash
{{bin}} ansible history --help   # mostra os subcomandos do histórico
```

```bash
{{bin}} ansible history list   # lista as execuções mais recentes
```

```bash
{{bin}} ansible history list --project infra --status failed   # filtra falhas de um projeto
```

```bash
{{bin}} ansible history show 0194b1a2-0000-7000-8000-000000000001   # detalhe de uma execução
```

```bash
{{bin}} ansible history list --json   # lista o histórico em JSON
```

### `{{bin}} ansible history list`

Lista as execuções gravadas do Ansible, das mais novas para as mais antigas, com filtro por projeto, estado e limite.

#### Sintaxe

```bash
{{bin}} ansible history list [options]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--project` `<name>` | `-p` | texto | – | não | R, M, WS, O, L, S | Filtra pelo nome do projeto. |
| `--status` `<status>` | – | `running`, `succeeded`, `failed`, `cancelled`, `timed_out`, `interrupted` | – | não | R, M, WS, O, L, S | Filtra pelo estado da execução. |
| `--limit` `<number>` | – | inteiro de 1 a 200 | `50` | não | R, M, WS, O, L, S | Número máximo de execuções mostradas. |

#### Saída

Tabela com `ID`, `PROJECT`, `ENV`, `KIND`, `TARGET`, `STATUS`, `ACTOR` e `STARTED`. `data` traz `runs` com o resumo de cada execução (sem a lista completa de eventos).

#### Efeitos persistentes

Não conecta nas máquinas e não muda nada nelas. Apenas lê `~/.setupvibe/service.db`; se uma execução marcada como `running` tiver o processo morto, atualiza o estado dela para `interrupted`.

#### Permissões

Leitura e escrita no banco `~/.setupvibe/service.db` pela conta atual.

#### Recusas e exit codes

`--status` fora da lista ou `--limit` que não é inteiro positivo: `USAGE` (2). Banco de estado ilegível: `CONFIG` (3).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora do macOS 12 ou mais novo em Intel ou Apple Silicon e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Retém no máximo 200 execuções por projeto. Sem execuções gravadas, informa que ainda não há registro e sai com 0.

#### Exemplos

```bash
{{bin}} ansible history list   # até 50 execuções mais novas
```

```bash
{{bin}} ansible history list --project infra   # apenas do projeto infra
```

```bash
{{bin}} ansible history list --status failed   # apenas execuções com falha
```

```bash
{{bin}} ansible history list --project infra --limit 10   # dez mais novas do projeto
```

```bash
{{bin}} ansible history list --json | jq '.data.runs[] | {id, target, status}'   # resumo em JSON
```

### `{{bin}} ansible history show`

Mostra os detalhes, os totais por máquina e os eventos mascarados de uma execução do histórico.

#### Sintaxe

```bash
{{bin}} ansible history show <execution> [options]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `execution` | – | identificador | – | sim | R, M, WS, O, L, S | Identificador da execução obtido em `ansible history list`. |

##### Opções

Nenhuma.

#### Saída

Cabeçalho com identificador, estado, tipo (`run`, `simulate` ou `adhoc`), projeto, ambiente, alvo, autor, início, fim, `Retry of` (se for repetição) e a tabela por máquina (`MACHINE`, `STATUS`, `OK`, `CHANGED`, `FAILED`, `UNREACHABLE`, `SKIPPED`). `data` traz `run` com todos os metadados, `options`, `hosts`, `events` mascarados e `eventsTruncated`.

#### Efeitos persistentes

Não conecta nas máquinas e não muda nada nelas. Apenas lê `~/.setupvibe/service.db`; se o processo de uma execução `running` já morreu, marca-a como `interrupted`.

#### Permissões

Acesso ao banco `~/.setupvibe/service.db` pela conta atual.

#### Recusas e exit codes

Execução não encontrada: `NOT_FOUND` (6). Identificador ausente: `USAGE` (2). Banco de estado ilegível: `CONFIG` (3).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora do macOS 12 ou mais novo em Intel ou Apple Silicon e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Cada execução guarda até 1000 eventos (priorizando falhas e o resumo final) e até 4096 caracteres por campo de texto; quando há corte, `eventsTruncated` fica `true` e aparece um aviso. Segredos nunca aparecem nos eventos.

#### Exemplos

```bash
{{bin}} ansible history show 0194b1a2-0000-7000-8000-000000000001   # detalhe em texto
```

```bash
{{bin}} ansible history show 0194b1a2-0000-7000-8000-000000000001 --json   # detalhe e eventos em JSON
```

```bash
{{bin}} ansible history show 0194b1a2-0000-7000-8000-000000000001 --no-color   # saída sem cores ANSI
```

```bash
{{bin}} ansible history show 0194b1a2-0000-7000-8000-000000000001 --json | jq '.data.run.hosts'   # totais por máquina
```

```bash
{{bin}} ansible history show 0194b1a2-0000-7000-8000-000000000001 --json | jq '.data.run.events[] | select(.status == "failed")'   # apenas eventos de falha
```

### `{{bin}} ansible galaxy`

Lista, instala, atualiza e remove as roles e as coleções de um projeto, pelo Ansible Galaxy.

#### Sintaxe

```bash
{{bin}} ansible galaxy <subcommand> [options]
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

Sem subcomando ou com um que não existe: `USAGE` (2).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora do macOS 12 ou mais novo em Intel ou Apple Silicon e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Escolha um subcomando (`list`, `install`, `upgrade`, `remove`). Instala só o que `requirements.yml` pede. Para ter algo novo, acrescente ao arquivo primeiro.

#### Exemplos

```bash
{{bin}} ansible galaxy --help   # mostra os subcomandos
```

```bash
{{bin}} ansible galaxy list infra   # o que está instalado e o que falta
```

```bash
{{bin}} ansible galaxy install --project infra --dry-run   # plano da instalação
```

```bash
{{bin}} ansible galaxy upgrade --project infra --dry-run   # plano da atualização
```

```bash
{{bin}} ansible galaxy remove community.docker --kind collection --dry-run   # pastas que seriam apagadas
```

### `{{bin}} ansible galaxy list`

Mostra as roles e as coleções que o Ansible encontra a partir do projeto, com versão, pasta e origem, e o que `requirements.yml` pede e ainda falta.

#### Sintaxe

```bash
{{bin}} ansible galaxy list [project] [options]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `project` | – | texto | – | não | R, M, WS, O, L, S | Nome do projeto. Dispensável quando só há um registrado. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--project` `<name>` | `-p` | texto | – | não | R, M, WS, O, L, S | Projeto usado. Dispensável quando só há um registrado. |

#### Saída

Tabela com `KIND`, `NAME`, `VERSION`, `FROM`, `FOLDER` e `NOTE`. A nota diz `asked and missing` (pedida e não instalada), `asked` (pedida), `not in use` (outra pasta com o mesmo nome vem antes) ou `not removable`. `data` traz `project`, `roles`, `collections` e `warnings`. Cada item tem `kind`, `name`, `version`, `folder`, `path`, `origin` (`kind` e `address`), `requested`, `requestedVersion`, `missing`, `used` e `locked`. Em `origin.kind`, `own` é código seu e `system` veio com o Ansible ou com um pacote.

#### Efeitos persistentes

Nada muda no projeto nem nas máquinas. Anota no SetupVibe a data da última leitura.

#### Permissões

Leitura da pasta do projeto e das pastas de roles e coleções. Precisa do Ansible instalado e não usa a rede.

#### Recusas e exit codes

Projeto que não existe ou pasta que sumiu: `NOT_FOUND` (6). Mais de um projeto sem `--project`: `USAGE` (2), com os nomes. Ansible ausente: `NOT_FOUND` (6), com o comando de instalação da edição. Ansible que falha ou passa do tempo na leitura: `NETWORK_OR_API` (5), com a mensagem dele. Cofre do SetupVibe ilegível: `CREDENTIALS` (4). Arquivo do projeto sem permissão de leitura: `PERMISSION` (7). Banco de estado do SetupVibe ilegível: `CONFIG` (3).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora do macOS 12 ou mais novo em Intel ou Apple Silicon e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Não consulta o Galaxy: não diz se existe versão mais nova. Uma credencial escrita num endereço de `requirements.yml` não aparece.

#### Exemplos

```bash
{{bin}} ansible galaxy list   # único projeto registrado
```

```bash
{{bin}} ansible galaxy list infra   # projeto por argumento
```

```bash
{{bin}} ansible galaxy list --project infra   # projeto por option
```

```bash
{{bin}} ansible galaxy list --json   # lista em JSON
```

```bash
{{bin}} ansible galaxy list infra --json | jq '.data.collections[] | select(.missing) | .name'   # só as coleções que faltam
```

### `{{bin}} ansible galaxy install`

Instala as roles e as coleções que `requirements.yml` pede e ainda faltam.

#### Sintaxe

```bash
{{bin}} ansible galaxy install [options]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--project` `<name>` | `-p` | texto | – | não | R, M, WS, O, L, S | Projeto usado. Dispensável quando só há um registrado. |
| `--expect` `<digest>` | – | texto | – | não | R, M, WS, O, L, S | Código do plano que você leu, da linha `Digest`. Se algo mudou desde então, nada é feito. |
| `--dry-run` | – | flag | `false` | não | R, M, WS, O, L, S | Mostra o plano sem mudar nada. |
| `--yes` | `-y` | flag | `false` | não | R, M, WS, O, L, S | Confirma sem perguntar. Necessária fora de um terminal. |

#### Saída

O plano mostra uma linha por pedido: `+ install` para o que entra e `= keep` para o que fica, com a versão pedida, a pasta de destino e, no fim, `Digest`. `data` do plano traz `dryRun`, `project`, `action`, `items` (`kind`, `name`, `version`, `source`, `address`, `folder`, `file`, `action`, `installed` e `note`), `unchanged` e `digest`. Depois de executar, `data` traz `ok`, `items` com `outcome` (`installed`, `updated`, `unchanged`, `missing` ou `unknown`), `added`, `missing`, `failure`, `list`, `changed`, `digest` e `log`.

#### Efeitos persistentes

Baixa da rede e grava na primeira pasta de roles e na primeira de coleções da configuração do Ansible. Por padrão, são `~/.ansible/roles` e `~/.ansible/collections`. As dependências entram junto. Grava um registro em `~/.setupvibe/logs/`. O plano não usa a rede nem grava nada.

#### Permissões

Rede até o Galaxy ou o endereço pedido e escrita na pasta de roles e na de coleções. Não usa sudo nem conecta nas máquinas do inventário.

#### Recusas e exit codes

Projeto que não existe ou pasta que sumiu: `NOT_FOUND` (6). Mais de um projeto sem `--project`: `USAGE` (2), com os nomes. Projeto sem nada em `requirements.yml`: `NOT_FOUND` (6). `requirements.yml` com um pedido que o SetupVibe não entende: `CONFIG` (3). Coleção pedida que já existe como código seu na pasta de destino: `USAGE` (2). Servidor fora do ar, sem rede ou mais de 10 minutos numa chamada: `NETWORK_OR_API` (5). Acesso recusado pelo servidor: `CREDENTIALS` (4). Outra falha do Ansible: `GENERIC_ERROR` (1). `Ctrl+C`: `INTERRUPTED` (130). Quando falha no meio, a mensagem diz o que já entrou. Fora de um terminal sem `--yes`: `USAGE` (2). Plano diferente do código de `--expect`: `CONFIG` (3), sem mudar nada. Confirmação recusada: `INTERRUPTED` (130). Ansible ausente: `NOT_FOUND` (6), com o comando de instalação da edição. Cofre do SetupVibe ilegível: `CREDENTIALS` (4). Arquivo do projeto sem permissão de leitura: `PERMISSION` (7). Banco de estado do SetupVibe ilegível: `CONFIG` (3).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora do macOS 12 ou mais novo em Intel ou Apple Silicon e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Não recebe nome nem endereço. Uma role que já está instalada em outra versão fica como está: use `ansible galaxy upgrade`. O plano lê só o disco, por isso não diz qual versão uma faixa vai trazer nem se a coleção já veio com o Ansible.

#### Exemplos

```bash
{{bin}} ansible galaxy install --dry-run   # plano do único projeto
```

```bash
{{bin}} ansible galaxy install --project infra --dry-run   # plano de um projeto
```

```bash
{{bin}} ansible galaxy install --project infra   # mostra o plano e pergunta
```

```bash
{{bin}} ansible galaxy install --project infra --expect <digest> --yes   # só instala se o plano for o que você leu
```

```bash
{{bin}} ansible galaxy install --project infra --yes --json   # instala com saída em JSON
```

### `{{bin}} ansible galaxy upgrade`

Leva o que `requirements.yml` pede à versão mais nova que o arquivo permite.

#### Sintaxe

```bash
{{bin}} ansible galaxy upgrade [options]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--project` `<name>` | `-p` | texto | – | não | R, M, WS, O, L, S | Projeto usado. Dispensável quando só há um registrado. |
| `--expect` `<digest>` | – | texto | – | não | R, M, WS, O, L, S | Código do plano que você leu, da linha `Digest`. Se algo mudou desde então, nada é feito. |
| `--dry-run` | – | flag | `false` | não | R, M, WS, O, L, S | Mostra o plano sem mudar nada. |
| `--yes` | `-y` | flag | `false` | não | R, M, WS, O, L, S | Confirma sem perguntar. Necessária fora de um terminal. |

#### Saída

O plano mostra uma linha por pedido: `+ install` para o que falta, `↑ upgrade` para uma coleção, `~ replace` para uma role, que é apagada e baixada de novo, e `= keep` para código seu. No fim vem `Digest`. `data` do plano traz `dryRun`, `project`, `action`, `items` (`kind`, `name`, `version`, `source`, `address`, `folder`, `file`, `action`, `installed` e `note`), `unchanged` e `digest`. Depois de executar, `data` traz `ok`, `items` com `outcome` (`installed`, `updated`, `unchanged`, `missing` ou `unknown`), `added`, `missing`, `failure`, `list`, `changed`, `digest` e `log`.

#### Efeitos persistentes

Baixa da rede e grava nas mesmas pastas de `ansible galaxy install`. O que você mudou à mão na pasta de uma role baixada se perde. Grava um registro em `~/.setupvibe/logs/`. O plano não usa a rede nem grava nada.

#### Permissões

Rede até o Galaxy ou o endereço pedido e escrita na pasta de roles e na de coleções. Não usa sudo nem conecta nas máquinas do inventário.

#### Recusas e exit codes

Projeto que não existe ou pasta que sumiu: `NOT_FOUND` (6). Mais de um projeto sem `--project`: `USAGE` (2), com os nomes. Projeto sem nada em `requirements.yml`: `NOT_FOUND` (6). `requirements.yml` com um pedido que o SetupVibe não entende: `CONFIG` (3). Coleção pedida que já existe como código seu na pasta de destino: `USAGE` (2). Servidor fora do ar, sem rede ou mais de 10 minutos numa chamada: `NETWORK_OR_API` (5). Acesso recusado pelo servidor: `CREDENTIALS` (4). Outra falha do Ansible: `GENERIC_ERROR` (1). `Ctrl+C`: `INTERRUPTED` (130). Quando falha no meio, a mensagem diz o que já entrou. Fora de um terminal sem `--yes`: `USAGE` (2). Plano diferente do código de `--expect`: `CONFIG` (3), sem mudar nada. Confirmação recusada: `INTERRUPTED` (130). Ansible ausente: `NOT_FOUND` (6), com o comando de instalação da edição. Cofre do SetupVibe ilegível: `CREDENTIALS` (4). Arquivo do projeto sem permissão de leitura: `PERMISSION` (7). Banco de estado do SetupVibe ilegível: `CONFIG` (3).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora do macOS 12 ou mais novo em Intel ou Apple Silicon e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Respeita a versão ou a faixa escrita em `requirements.yml`: com uma versão fixa, troque o número no arquivo antes. O plano não consulta a rede, então não diz se há versão nova. Uma role sua, sem registro do Galaxy, nunca é tocada.

#### Exemplos

```bash
{{bin}} ansible galaxy upgrade --dry-run   # plano do único projeto
```

```bash
{{bin}} ansible galaxy upgrade --project infra --dry-run   # plano de um projeto
```

```bash
{{bin}} ansible galaxy upgrade --project infra   # mostra o plano e pergunta
```

```bash
{{bin}} ansible galaxy upgrade --project infra --expect <digest> --yes   # só atualiza se o plano for o que você leu
```

```bash
{{bin}} ansible galaxy upgrade --project infra --yes --json   # atualiza com saída em JSON
```

### `{{bin}} ansible galaxy remove`

Apaga a pasta de uma role ou de uma coleção instalada. O `requirements.yml` fica como está.

#### Sintaxe

```bash
{{bin}} ansible galaxy remove <name> --kind <kind> [options]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | texto | – | sim | R, M, WS, O, L, S | Nome da role ou da coleção, como aparece em `ansible galaxy list`. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--kind` `<kind>` | – | `role` ou `collection` | – | sim | R, M, WS, O, L, S | Diz se o nome é de uma role ou de uma coleção. |
| `--folder` `<folder>` | – | pasta | – | não | R, M, WS, O, L, S | Pasta que guarda o item, da coluna `FOLDER`. Necessária quando ele está em mais de uma. |
| `--project` `<name>` | `-p` | texto | – | não | R, M, WS, O, L, S | Projeto usado. Dispensável quando só há um registrado. |
| `--expect` `<digest>` | – | texto | – | não | R, M, WS, O, L, S | Código do plano que você leu, da linha `Digest`. Se algo mudou desde então, nada é feito. |
| `--dry-run` | – | flag | `false` | não | R, M, WS, O, L, S | Mostra o plano sem mudar nada. |
| `--yes` | `-y` | flag | `false` | não | R, M, WS, O, L, S | Confirma sem perguntar. Necessária fora de um terminal. |

#### Saída

O plano lista cada pasta que seria apagada e, no fim, `Digest`. `data` traz `project`, `kind`, `name`, `version`, `folder`, `paths` e `digest`. No plano vem `dryRun: true`; depois de apagar, `removed` e `log`.

#### Efeitos persistentes

Apaga a pasta do item e, numa coleção, também a pasta `.info` dela. Grava um registro em `~/.setupvibe/logs/`. Enquanto o pedido estiver em `requirements.yml`, o próximo `ansible galaxy install` traz o item de volta.

#### Permissões

Escrita na pasta do item. Precisa do Ansible instalado. Não usa a rede nem sudo.

#### Recusas e exit codes

Falta de `--kind`, item que veio com o Ansible ou com um pacote do sistema, pasta alcançada por um link, código seu, ou nome em mais de uma pasta sem `--folder`: `USAGE` (2). Item que não está instalado: `NOT_FOUND` (6). Sem permissão para apagar: `PERMISSION` (7). Projeto que não existe ou pasta que sumiu: `NOT_FOUND` (6). Mais de um projeto sem `--project`: `USAGE` (2), com os nomes. Fora de um terminal sem `--yes`: `USAGE` (2). Plano diferente do código de `--expect`: `CONFIG` (3), sem mudar nada. Confirmação recusada: `INTERRUPTED` (130). Ansible ausente: `NOT_FOUND` (6), com o comando de instalação da edição. Cofre do SetupVibe ilegível: `CREDENTIALS` (4).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora do macOS 12 ou mais novo em Intel ou Apple Silicon e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Remove um item por vez e não procura quem depende dele. Por padrão, a pasta de coleções é da sua conta, então a remoção vale para os outros projetos que usam a mesma pasta.

#### Exemplos

```bash
{{bin}} ansible galaxy remove community.docker --kind collection --dry-run   # pastas que seriam apagadas
```

```bash
{{bin}} ansible galaxy remove community.docker --kind collection   # mostra o plano e pergunta
```

```bash
{{bin}} ansible galaxy remove geerlingguy.nginx --kind role --yes   # remove uma role sem perguntar
```

```bash
{{bin}} ansible galaxy remove geerlingguy.nginx --kind role --folder ~/infra/roles --dry-run   # escolhe a pasta quando há mais de uma
```

```bash
{{bin}} ansible galaxy remove community.docker --kind collection --project infra --yes --json   # remove com saída em JSON
```

### `{{bin}} ansible module`

Procura os módulos que um projeto pode usar e mostra as opções de cada um.

#### Sintaxe

```bash
{{bin}} ansible module <subcommand> [options]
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

Sem subcomando ou com um que não existe: `USAGE` (2).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora do macOS 12 ou mais novo em Intel ou Apple Silicon e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Escolha um subcomando (`list`, `show`). Só lê a documentação. Para rodar um módulo direto numa máquina, use `ansible adhoc`.

#### Exemplos

```bash
{{bin}} ansible module --help   # mostra os subcomandos
```

```bash
{{bin}} ansible module list --search firewall   # procura por palavra
```

```bash
{{bin}} ansible module list infra --limit 100   # cem módulos por página
```

```bash
{{bin}} ansible module show ansible.builtin.user   # opções de um módulo
```

```bash
{{bin}} ansible module show ansible.builtin.user --json   # opções em JSON
```

### `{{bin}} ansible module list`

Lista os módulos do Ansible e das coleções instaladas, com um resumo de cada um, em páginas.

#### Sintaxe

```bash
{{bin}} ansible module list [project] [options]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `project` | – | texto | – | não | R, M, WS, O, L, S | Nome do projeto. Dispensável quando só há um registrado. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--search` `<text>` | – | texto | – | não | R, M, WS, O, L, S | Palavras do nome ou do resumo, em qualquer ordem. O nome mais parecido vem primeiro. |
| `--page` `<number>` | – | inteiro a partir de 1 | `1` | não | R, M, WS, O, L, S | Página mostrada. |
| `--limit` `<number>` | – | inteiro de 1 a 200 | `50` | não | R, M, WS, O, L, S | Módulos por página. |
| `--project` `<name>` | `-p` | texto | – | não | R, M, WS, O, L, S | Projeto usado. Dispensável quando só há um registrado. |

#### Saída

Tabela com `MODULE` e `WHAT IT DOES`, o total e a página. `data` traz `project`, `items` (`name`, `collection` e `summary`), `total`, `page`, `perPage`, `loading`, `collections` (`read` e `total`) e `warnings`. Uma coleção cuja documentação não abre fica fora da lista e aparece em `warnings`.

#### Efeitos persistentes

Nada muda no projeto nem nas máquinas. Anota no SetupVibe a data da última leitura.

#### Permissões

Leitura da pasta do projeto e das coleções. Precisa do Ansible instalado e não usa a rede.

#### Recusas e exit codes

`--page` ou `--limit` fora da faixa: `USAGE` (2). Projeto que não existe ou pasta que sumiu: `NOT_FOUND` (6). Mais de um projeto sem `--project`: `USAGE` (2), com os nomes. Ansible ausente: `NOT_FOUND` (6), com o comando de instalação da edição. Ansible que falha ou passa do tempo na leitura: `NETWORK_OR_API` (5), com a mensagem dele. Cofre do SetupVibe ilegível: `CREDENTIALS` (4). Arquivo do projeto sem permissão de leitura: `PERMISSION` (7). Banco de estado do SetupVibe ilegível: `CONFIG` (3).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora do macOS 12 ou mais novo em Intel ou Apple Silicon e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Os resumos estão em inglês, então procure em inglês, como `firewall` ou `create user`. Só aparecem módulos de coleções instaladas. A leitura pode levar alguns segundos, porque cada coleção é lida em separado.

#### Exemplos

```bash
{{bin}} ansible module list --search firewall   # procura por palavra
```

```bash
{{bin}} ansible module list --search "create user"   # todas as palavras, em qualquer ordem
```

```bash
{{bin}} ansible module list infra --page 2 --limit 100   # segunda página, com cem módulos
```

```bash
{{bin}} ansible module list --project infra --search docker --json   # resultado em JSON
```

```bash
{{bin}} ansible module list --search ufw --json | jq -r '.data.items[].name'   # só os nomes
```

### `{{bin}} ansible module show`

Mostra as opções de um módulo, com tipo, padrão, valores aceitos e exemplos prontos para copiar.

#### Sintaxe

```bash
{{bin}} ansible module show <module> [options]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `module` | – | texto | – | sim | R, M, WS, O, L, S | Nome completo, como `community.general.ufw`. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--project` `<name>` | `-p` | texto | – | não | R, M, WS, O, L, S | Projeto usado. Dispensável quando só há um registrado. |

#### Saída

O nome, o resumo, cada opção e os exemplos em YAML. Um módulo obsoleto traz `(deprecated)`. `data` traz `project`, `name`, `collection`, `summary`, `description`, `notes`, `requirements`, `deprecated`, `options`, `returns` e `examples`.

#### Efeitos persistentes

Nada muda no projeto nem nas máquinas. Anota no SetupVibe a data da última leitura.

#### Permissões

Leitura da pasta do projeto e das coleções. Precisa do Ansible instalado e não usa a rede.

#### Recusas e exit codes

Nome curto, como `ufw`: `USAGE` (2). Módulo que não existe: `NOT_FOUND` (6). Quando falta a coleção, a mensagem diz como instalar. Projeto que não existe ou pasta que sumiu: `NOT_FOUND` (6). Mais de um projeto sem `--project`: `USAGE` (2), com os nomes. Ansible ausente: `NOT_FOUND` (6), com o comando de instalação da edição. Ansible que falha ou passa do tempo na leitura: `NETWORK_OR_API` (5), com a mensagem dele. Cofre do SetupVibe ilegível: `CREDENTIALS` (4). Arquivo do projeto sem permissão de leitura: `PERMISSION` (7). Banco de estado do SetupVibe ilegível: `CONFIG` (3).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora do macOS 12 ou mais novo em Intel ou Apple Silicon e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

O texto é o da coleção, em inglês, na versão instalada. O que o módulo devolve aparece só em `--json`, no campo `returns`.

#### Exemplos

```bash
{{bin}} ansible module show ansible.builtin.user   # módulo que vem com o Ansible
```

```bash
{{bin}} ansible module show community.general.ufw --project infra   # módulo de uma coleção
```

```bash
{{bin}} ansible module show ansible.posix.authorized_key   # chaves SSH de uma conta
```

```bash
{{bin}} ansible module show ansible.builtin.copy --json   # documentação em JSON
```

```bash
{{bin}} ansible module show ansible.builtin.copy --json | jq -r '.data.examples'   # só os exemplos
```

### `{{bin}} ansible lint`

Confere os arquivos de um projeto com o `ansible-lint` e corrige o que tem correção automática.

#### Sintaxe

```bash
{{bin}} ansible lint <subcommand> [options]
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

Sem subcomando ou com um que não existe: `USAGE` (2).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora do macOS 12 ou mais novo em Intel ou Apple Silicon e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Escolha um subcomando (`run`, `fix`). Precisa do item `ansible-lint`, instalado à parte do Ansible. Não conecta nas máquinas.

#### Exemplos

```bash
{{bin}} ansible lint --help   # mostra os subcomandos
```

```bash
{{bin}} ansible lint run --project infra   # confere o projeto
```

```bash
{{bin}} ansible lint run --project infra --strict   # sai com 1 se houver o que corrigir
```

```bash
{{bin}} ansible lint fix --project infra --dry-run   # mostra as correções
```

```bash
{{bin}} ansible lint fix --project infra --rule fqcn --dry-run   # só uma regra
```

### `{{bin}} ansible lint run`

Confere os arquivos de um projeto, sem usar a rede e sem gravar nada nele.

#### Sintaxe

```bash
{{bin}} ansible lint run [options]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--strict` | – | flag | `false` | não | R, M, WS, O, L, S | Sai com 1 quando o projeto não passa. Útil num script ou no CI. |
| `--project` `<name>` | `-p` | texto | – | não | R, M, WS, O, L, S | Projeto usado. Dispensável quando só há um registrado. |

#### Saída

O total de erros, avisos e notas, quantos têm correção automática e, por arquivo, a linha, a gravidade, a regra e o texto. `data` traz `project`, `profile` (`name`, `source` e `file`), `ok`, `files`, `totals`, `missingCollections` e `warnings`. Cada achado tem `line`, `column`, `rule`, `severity`, `text`, `url`, `fixable` e `missingCollection`.

#### Efeitos persistentes

Nada muda no projeto nem nas máquinas. Usa uma pasta temporária, apagada no fim, e anota no SetupVibe a data da última leitura. Com chaves guardadas, mantém em `~/.setupvibe/ansible/` o cliente que as entrega ao Ansible.

#### Permissões

Leitura da pasta do projeto e do cofre do SetupVibe. Precisa do `ansible-lint` instalado.

#### Recusas e exit codes

O que a conferência acha não é erro do command: ele sai com 0 e traz `ok: false` em `data`. Com `--strict`, sai com `GENERIC_ERROR` (1). `ansible-lint` ausente: `NOT_FOUND` (6), com o comando de instalação da edição. Projeto sem nenhum arquivo para conferir: `NOT_FOUND` (6). Configuração do lint inválida: `CONFIG` (3), com o nome do arquivo. Conferência que passa de 10 minutos ou falha do próprio `ansible-lint`: `NETWORK_OR_API` (5). `Ctrl+C`: `INTERRUPTED` (130). Projeto que não existe ou pasta que sumiu: `NOT_FOUND` (6). Mais de um projeto sem `--project`: `USAGE` (2), com os nomes. Cofre do SetupVibe ilegível: `CREDENTIALS` (4). Arquivo do projeto sem permissão de leitura: `PERMISSION` (7). Banco de estado do SetupVibe ilegível: `CONFIG` (3).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora do macOS 12 ou mais novo em Intel ou Apple Silicon e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Sem um `.ansible-lint`, vale o perfil `basic`. Um arquivo de configuração do projeto, ou de uma pasta acima no mesmo repositório Git, muda o perfil e as regras. Passar na conferência não prova que o playbook funciona: simule com `ansible playbook simulate`.

#### Exemplos

```bash
{{bin}} ansible lint run   # único projeto registrado
```

```bash
{{bin}} ansible lint run --project infra   # um projeto
```

```bash
{{bin}} ansible lint run --project infra --strict   # sai com 1 se não passar
```

```bash
{{bin}} ansible lint run --project infra --json   # achados em JSON
```

```bash
{{bin}} ansible lint run --json | jq '.data.totals'   # só os totais
```

### `{{bin}} ansible lint fix`

Corrige os arquivos de um projeto, depois de mostrar a diferença de cada um.

#### Sintaxe

```bash
{{bin}} ansible lint fix [options]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--rule` `<rule>` | – | `command-instead-of-shell`, `deprecated-local-action`, `fqcn`, `jinja`, `key-order`, `name`, `no-free-form`, `no-jinja-when`, `no-log-password`, `partial-become` ou `yaml` | todas | não | R, M, WS, O, L, S | Regra a corrigir. Repita ou separe por vírgula para mais de uma. |
| `--project` `<name>` | `-p` | texto | – | não | R, M, WS, O, L, S | Projeto usado. Dispensável quando só há um registrado. |
| `--expect` `<digest>` | – | texto | – | não | R, M, WS, O, L, S | Código do plano que você leu, da linha `Digest`. Se algo mudou desde então, nada é feito. |
| `--dry-run` | – | flag | `false` | não | R, M, WS, O, L, S | Mostra o plano sem mudar nada. |
| `--yes` | `-y` | flag | `false` | não | R, M, WS, O, L, S | Confirma sem perguntar. Necessária fora de um terminal. |

#### Saída

O plano mostra a diferença de cada arquivo, o que sobra depois da correção e `Digest`. `data` traz `project`, `profile`, `rules`, `changes` (`path`, `action` e `diff`), `unchanged`, `digest`, `leftOut`, `remaining` e `warnings`. No plano vem `dryRun: true`; depois de gravar, `written`, `changed` e `log`. Segredos aparecem como `(secret)`.

#### Efeitos persistentes

Corrige uma cópia temporária e grava no projeto só a diferença confirmada: todos os arquivos ou nenhum. Grava um registro em `~/.setupvibe/logs/`. A cópia é apagada no fim.

#### Permissões

Escrita na pasta do projeto. Precisa do `ansible-lint` instalado. Não usa a rede nem sudo.

#### Recusas e exit codes

Regra sem correção automática, ou que o perfil do projeto não confere: `USAGE` (2). Arquivo que muda durante a conferência: `CONFIG` (3), sem gravar nada. Fora de um terminal sem `--yes`: `USAGE` (2). Plano diferente do código de `--expect`: `CONFIG` (3), sem mudar nada. Confirmação recusada: `INTERRUPTED` (130). `ansible-lint` ausente: `NOT_FOUND` (6), com o comando de instalação da edição. Projeto sem nenhum arquivo para conferir: `NOT_FOUND` (6). Configuração do lint inválida: `CONFIG` (3), com o nome do arquivo. Conferência que passa de 10 minutos ou falha do próprio `ansible-lint`: `NETWORK_OR_API` (5). `Ctrl+C`: `INTERRUPTED` (130). Projeto que não existe ou pasta que sumiu: `NOT_FOUND` (6). Mais de um projeto sem `--project`: `USAGE` (2), com os nomes. Cofre do SetupVibe ilegível: `CREDENTIALS` (4). Arquivo do projeto sem permissão de leitura: `PERMISSION` (7). Banco de estado do SetupVibe ilegível: `CONFIG` (3).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora do macOS 12 ou mais novo em Intel ou Apple Silicon e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

O YAML é sempre reformatado, mesmo com `--rule`. Arquivos cifrados, com chave privada, grandes demais ou fora de UTF-8 nunca são corrigidos e aparecem em `leftOut`. O que não tem correção automática fica para você. Faça um commit antes, para comparar depois.

#### Exemplos

```bash
{{bin}} ansible lint fix --dry-run   # plano do único projeto
```

```bash
{{bin}} ansible lint fix --project infra --rule fqcn --dry-run   # só os nomes completos dos módulos
```

```bash
{{bin}} ansible lint fix --project infra   # mostra a diferença e pergunta
```

```bash
{{bin}} ansible lint fix --project infra --rule fqcn --rule name --yes   # duas regras, sem perguntar
```

```bash
{{bin}} ansible lint fix --project infra --expect <digest> --yes --json   # só grava o plano que você leu
```

### `{{bin}} ansible template`

Cria playbooks prontos para tarefas comuns de um servidor.

#### Sintaxe

```bash
{{bin}} ansible template <subcommand> [options]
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

Sem subcomando ou com um que não existe: `USAGE` (2).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora do macOS 12 ou mais novo em Intel ou Apple Silicon e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Escolha um subcomando (`list`, `show`, `apply`). Os modelos atendem servidores Debian e Ubuntu. O guia de uma VPS nova está na página de conceito Ansible.

#### Exemplos

```bash
{{bin}} ansible template --help   # mostra os subcomandos
```

```bash
{{bin}} ansible template list   # modelos que existem
```

```bash
{{bin}} ansible template show vps-setup   # o que o modelo faz e pede
```

```bash
{{bin}} ansible template apply server-check --hosts web --dry-run   # playbook que seria criado
```

```bash
{{bin}} ansible template list --json   # modelos em JSON
```

### `{{bin}} ansible template list`

Lista os modelos de playbook, com o que cada um faz.

#### Sintaxe

```bash
{{bin}} ansible template list [options]
```

#### Argumentos e options

Aceita somente as opções globais.

#### Saída

Tabela com `TEMPLATE`, `NOTE` e `WHAT IT DOES`. A nota `changes who can enter` marca os que mudam o acesso ao servidor. Existem `vps-setup`, `docker-host`, `compose-app`, `backup-offsite`, `system-update`, `team-access` e `server-check`. `data.templates` traz `id`, `title`, `summary`, `collections`, `changesAccess`, `systems` e `warnings`, com os textos em português e em inglês.

#### Efeitos persistentes

Nenhum. Os modelos vêm dentro do binário.

#### Permissões

Você pode consultar como usuário comum, sem o Ansible e sem projeto.

#### Recusas e exit codes

Argumento ou option que não existe: `USAGE` (2). Configuração do SetupVibe ilegível: `CONFIG` (3).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora do macOS 12 ou mais novo em Intel ou Apple Silicon e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

A lista em texto sai em inglês. Não há como acrescentar um modelo seu.

#### Exemplos

```bash
{{bin}} ansible template list   # modelos que existem
```

```bash
{{bin}} ansible template list --json   # modelos em JSON
```

```bash
{{bin}} ansible template list --json | jq -r '.data.templates[].id'   # só os ids
```

```bash
{{bin}} ansible template list --json | jq '.data.templates[] | select(.changesAccess) | .id'   # os que mudam o acesso
```

```bash
{{bin}} ansible template list --no-color   # sem cores
```

### `{{bin}} ansible template show`

Mostra as variáveis, os segredos, as tarefas e os avisos de um modelo.

#### Sintaxe

```bash
{{bin}} ansible template show <template> [options]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `template` | – | texto | – | sim | R, M, WS, O, L, S | Id do modelo, como aparece em `ansible template list`. |

##### Opções

Nenhuma.

#### Saída

O resumo, cada variável com tipo, padrão e regra, o nome dos segredos, as tarefas em ordem e os avisos. `(on-failure)` marca a tarefa que só roda se outra falhar, e `(on-change)`, a que só roda se outra mudar algo. `data.template` traz os campos de `template list` e `variables`, `secrets` e `tasks`.

#### Efeitos persistentes

Nenhum. Os modelos vêm dentro do binário.

#### Permissões

Você pode consultar como usuário comum, sem o Ansible e sem projeto.

#### Recusas e exit codes

Falta do id: `USAGE` (2). Modelo que não existe: `NOT_FOUND` (6), com os nomes dos que existem.

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora do macOS 12 ou mais novo em Intel ou Apple Silicon e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Não mostra o texto do playbook: use `ansible template apply` com `--dry-run`. A saída em texto é em inglês; em `--json`, os textos vêm nos dois idiomas.

#### Exemplos

```bash
{{bin}} ansible template show vps-setup   # preparação de uma VPS nova
```

```bash
{{bin}} ansible template show docker-host   # servidor com Docker
```

```bash
{{bin}} ansible template show backup-offsite   # backup para fora do servidor
```

```bash
{{bin}} ansible template show vps-setup --json   # modelo em JSON
```

```bash
{{bin}} ansible template show vps-setup --json | jq '.data.template.variables[] | {name, default, required}'   # variáveis e padrões
```

### `{{bin}} ansible template apply`

Grava o playbook de um modelo no projeto. Nada roda nas máquinas.

#### Sintaxe

```bash
{{bin}} ansible template apply <template> [options]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `template` | – | texto | – | sim | R, M, WS, O, L, S | Id do modelo, como aparece em `ansible template list`. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--hosts` `<name>` | – | grupo ou máquina | o único grupo | não | R, M, WS, O, L, S | Grupo ou máquina do playbook. Dispensável quando o ambiente só tem um grupo. `all` alcança todas as máquinas e precisa ser pedido. |
| `--var` `<name=value>` | – | `nome=valor` | – | não | R, M, WS, O, L, S | Variável do modelo. Uma lista vai em JSON, como `[80,443]`. Repita para mais de uma. Recusa segredos. |
| `--file` `<file>` | – | texto | o id do modelo | não | R, M, WS, O, L, S | Nome do playbook dentro de `playbooks/`, como `web.yml`. |
| `--project` `<name>` | `-p` | texto | – | não | R, M, WS, O, L, S | Projeto usado. Dispensável quando só há um registrado. |
| `--env` `<name>` | `-e`, `--environment` | texto | – | não | R, M, WS, O, L, S | Ambiente usado. Dispensável quando o projeto só tem um. |
| `--expect` `<digest>` | – | texto | – | não | R, M, WS, O, L, S | Código do plano que você leu, da linha `Digest`. Se algo mudou desde então, nada é feito. |
| `--dry-run` | – | flag | `false` | não | R, M, WS, O, L, S | Mostra o plano sem mudar nada. |
| `--yes` | `-y` | flag | `false` | não | R, M, WS, O, L, S | Confirma sem perguntar. Necessária fora de um terminal. |

#### Saída

O plano mostra as máquinas, a diferença de cada arquivo, as coleções a instalar, o comando que cria cada segredo que falta, os avisos e `Digest`. `data` traz `project`, `environment`, `template`, `target`, `file`, `files` (`path`, `action`, `content` e `diff`), `collections`, `install`, `secrets`, `warnings` e `digest`. No plano vem `dryRun: true`; depois de gravar, `changed` e `log`, e o texto traz o comando para simular.

#### Efeitos persistentes

Cria o playbook em `playbooks/` e os arquivos que ele usa. Acrescenta a `requirements.yml` as coleções que faltam e mantém o resto do arquivo. Grava um registro em `~/.setupvibe/logs/`. Não instala as coleções nem cria os segredos.

#### Permissões

Escrita na pasta do projeto. Funciona sem o Ansible instalado, menos quando o inventário é um script. Não conecta nas máquinas.

#### Recusas e exit codes

Variável que não existe, valor que não serve, variável obrigatória que falta, segredo ou chave privada em `--var`, playbook que já existe ou mais de um grupo sem `--hosts`: `USAGE` (2). A mensagem não repete o valor. Modelo, grupo, máquina ou arquivo citado que não existe: `NOT_FOUND` (6). `requirements.yml` que não aceita a mudança: `CONFIG` (3), com o que acrescentar. Projeto ou ambiente que não existe, ou pasta que sumiu: `NOT_FOUND` (6). Mais de um projeto sem `--project`, ou mais de um ambiente sem `--env`: `USAGE` (2), com os nomes. Fora de um terminal sem `--yes`: `USAGE` (2). Plano diferente do código de `--expect`: `CONFIG` (3), sem mudar nada. Confirmação recusada: `INTERRUPTED` (130). Cofre do SetupVibe ilegível: `CREDENTIALS` (4). Sem permissão de escrita: `PERMISSION` (7).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora do macOS 12 ou mais novo em Intel ou Apple Silicon e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Nunca sobrescreve um arquivo: para mudar um valor depois, edite o playbook. Os modelos atendem Debian e Ubuntu, e param sem mudar nada em outro sistema. Leia os avisos do plano antes de executar, sobretudo em `vps-setup` e `team-access`, que mudam quem entra no servidor.

#### Exemplos

```bash
{{bin}} ansible template apply server-check --hosts web --dry-run   # playbook que seria criado
```

```bash
{{bin}} ansible template apply server-check --hosts web --var disk_warn_percent=70 --yes   # muda o limite de aviso do disco
```

```bash
{{bin}} ansible template apply vps-setup --hosts servers --var "admin_public_key=$(cat ~/.ssh/id_ed25519.pub)" --dry-run   # plano da preparação de uma VPS
```

```bash
{{bin}} ansible template apply docker-host --hosts web --file docker.yml   # escolhe o nome do playbook
```

```bash
{{bin}} ansible template apply system-update --hosts web --var allow_reboot=true --project infra --env production --yes --json   # grava com saída em JSON
```

### `{{bin}} ansible ping`

Testa a conexão com as máquinas e diz o motivo de cada falha.

#### Sintaxe

```bash
{{bin}} ansible ping [options]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--limit` `<pattern>` | `-l` | máquinas ou grupos | – | não | R, M, WS, O, L, S | Testa só estas máquinas ou grupos, como `web` ou `web:!web-02`. |
| `--project` `<name>` | `-p` | texto | – | não | R, M, WS, O, L, S | Projeto usado. Dispensável quando só há um registrado. |
| `--env` `<name>` | `-e` | texto | – | não | R, M, WS, O, L, S | Ambiente usado. Dispensável quando o projeto só tem um. |

#### Saída

Uma linha por máquina, com `reached`, `refused`, `down` ou `failed`, o tempo e o que fazer, e o total no fim. `data` traz `project`, `environment`, `limit`, `reached`, `failed`, `hosts` (`host`, `status`, `reason`, `durationMs`, `message` e `solution`) e `warnings`.

#### Efeitos persistentes

Nada muda nas máquinas: o Ansible entra por SSH, roda o módulo `ping` numa pasta temporária e sai. Anota no SetupVibe a data da última leitura.

#### Permissões

Acesso por SSH às máquinas, com a chave SSH da sua conta ou com o segredo de login guardado. As máquinas precisam do Python 3.

#### Recusas e exit codes

Uma ou mais máquinas sem resposta: `NETWORK_OR_API` (5), com o resultado de todas. Falta da chave que abre os segredos: `NETWORK_OR_API` (5), com a mensagem do Ansible. `--limit` inválida: `USAGE` (2). Nenhuma máquina no ambiente ou em `--limit`: `NOT_FOUND` (6). Projeto ou ambiente que não existe, ou pasta que sumiu: `NOT_FOUND` (6). Mais de um projeto sem `--project`, ou mais de um ambiente sem `--env`: `USAGE` (2), com os nomes. Arquivo do projeto que não abre: `CONFIG` (3) ou `PERMISSION` (7). Cofre do SetupVibe ilegível: `CREDENTIALS` (4). Ansible ausente: `NOT_FOUND` (6), com o comando de instalação da edição.

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora do macOS 12 ou mais novo em Intel ou Apple Silicon e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

A conferência da identidade SSH fica sempre ligada. Numa máquina nova, conecte uma vez com `ssh` e confira a identidade antes. Este `ping` não é o da rede: ele prova que o Ansible consegue trabalhar na máquina.

#### Exemplos

```bash
{{bin}} ansible ping   # todas as máquinas do único ambiente
```

```bash
{{bin}} ansible ping --project infra --env production   # projeto e ambiente escolhidos
```

```bash
{{bin}} ansible ping --limit web   # só um grupo
```

```bash
{{bin}} ansible ping --limit 'web:!web-02'   # um grupo, menos uma máquina
```

```bash
{{bin}} ansible ping --json | jq '.data.hosts[] | select(.status != "reached")'   # só as que falharam
```

### `{{bin}} ansible facts`

Lê o sistema, o processador, a memória, os discos, os endereços e o Python de uma máquina.

#### Sintaxe

```bash
{{bin}} ansible facts <machine> [options]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `machine` | – | texto | – | sim | R, M, WS, O, L, S | Nome da máquina no inventário, como `web-01`. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--project` `<name>` | `-p` | texto | – | não | R, M, WS, O, L, S | Projeto usado. Dispensável quando só há um registrado. |
| `--env` `<name>` | `-e` | texto | – | não | R, M, WS, O, L, S | Ambiente usado. Dispensável quando o projeto só tem um. |

#### Saída

Uma linha por assunto e a tabela dos discos. `data` traz `project`, `environment`, `facts` (`hostname`, `system`, `version`, `kernel`, `architecture`, `processor`, `cores`, `memoryBytes`, `memoryFreeBytes`, `disks`, `addresses` e `python`) e `warnings`.

#### Efeitos persistentes

Nada muda na máquina. Anota no SetupVibe a data da última leitura.

#### Permissões

Acesso por SSH à máquina, como em `ansible ping`.

#### Recusas e exit codes

Máquina que não respondeu: `NETWORK_OR_API` (5), com o motivo e o que fazer. Máquina que não existe: `NOT_FOUND` (6). Projeto ou ambiente que não existe, ou pasta que sumiu: `NOT_FOUND` (6). Mais de um projeto sem `--project`, ou mais de um ambiente sem `--env`: `USAGE` (2), com os nomes. Arquivo do projeto que não abre: `CONFIG` (3) ou `PERMISSION` (7). Cofre do SetupVibe ilegível: `CREDENTIALS` (4). Ansible ausente: `NOT_FOUND` (6), com o comando de instalação da edição.

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora do macOS 12 ou mais novo em Intel ou Apple Silicon e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Uma máquina por vez. Os dados são do momento da leitura e não ficam guardados.

#### Exemplos

```bash
{{bin}} ansible facts web-01   # único projeto e único ambiente
```

```bash
{{bin}} ansible facts web-01 --project infra --env production   # projeto e ambiente escolhidos
```

```bash
{{bin}} ansible facts web-01 --json   # envelope JSON
```

```bash
{{bin}} ansible facts web-01 --json | jq '.data.facts | {system, version, python}'   # sistema e Python
```

```bash
{{bin}} ansible facts web-01 --json | jq '.data.facts.disks'   # só os discos
```

### `{{bin}} ansible doctor`

Confere o Ansible, o `ansible.cfg`, os ambientes, as chaves e as coleções de um projeto, com a solução de cada problema.

#### Sintaxe

```bash
{{bin}} ansible doctor [project] [options]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `project` | – | texto | – | não | R, M, WS, O, L, S | Nome do projeto. Dispensável quando só há um registrado. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--project` `<name>` | `-p` | texto | – | não | R, M, WS, O, L, S | Projeto usado. Dispensável quando só há um registrado. |

#### Saída

Uma linha por conferência, com `✓`, `!` ou `✗` e a solução. `data` traz `project` e `checks` (`id`, `status`, que é `ok`, `warn` ou `fail`, `message` e `solution`).

#### Efeitos persistentes

Nenhum. Só lê.

#### Permissões

Leitura da pasta do projeto e do cofre do SetupVibe pela conta atual.

#### Recusas e exit codes

Um ou mais problemas: `CONFIG` (3), com a lista. Projeto que não existe: `NOT_FOUND` (6). Mais de um projeto sem o nome: `USAGE` (2). Cofre do SetupVibe ilegível: `CREDENTIALS` (4).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora do macOS 12 ou mais novo em Intel ou Apple Silicon e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Não conecta nas máquinas nem corrige nada. A versão testada é o ansible-core 2.19 e as seguintes da 2.x; fora dela, aparece um aviso. A coleção `ansible.posix` é necessária para o teste de conexão.

#### Exemplos

```bash
{{bin}} ansible doctor   # único projeto
```

```bash
{{bin}} ansible doctor infra   # um projeto
```

```bash
{{bin}} ansible doctor --project infra   # o mesmo, com option
```

```bash
{{bin}} ansible doctor infra --json   # envelope JSON
```

```bash
{{bin}} ansible doctor infra --json | jq '.data.checks[] | select(.status != "ok")'   # só o que pede atenção
```

### `{{bin}} ansible key`

Guarda a chave que abre os segredos de cada ambiente.

#### Sintaxe

```bash
{{bin}} ansible key <subcommand> [options]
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

Sem subcomando ou com um que não existe: `USAGE` (2).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora do macOS 12 ou mais novo em Intel ou Apple Silicon e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Escolha um subcomando (`list`, `set`, `generate`, `rotate`, `export`, `import`, `remove`). Nenhum deles mostra a chave. Quem perde a chave e a cópia dela perde os segredos.

#### Exemplos

```bash
{{bin}} ansible key --help   # mostra os subcomandos
```

```bash
{{bin}} ansible key list   # estado da chave de cada ambiente
```

```bash
{{bin}} ansible key generate --env production --dry-run   # plano da primeira chave
```

```bash
{{bin}} ansible key export --out ~/production.svkey --dry-run   # plano da cópia
```

```bash
{{bin}} ansible key list --json   # envelope JSON
```

### `{{bin}} ansible key list`

Mostra, por ambiente, se a chave está guardada, se abre os arquivos e quando foi copiada.

#### Sintaxe

```bash
{{bin}} ansible key list [project] [options]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `project` | – | texto | – | não | R, M, WS, O, L, S | Nome do projeto. Dispensável quando só há um registrado. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--project` `<name>` | `-p` | texto | – | não | R, M, WS, O, L, S | Projeto usado. Dispensável quando só há um registrado. |

#### Saída

Tabela com `ENVIRONMENT`, `KEY`, `ENCRYPTED FILES` e `COPY`, a data da última exportação. `data` traz `project` e `keys` (`environment`, `state`, `stored`, `encryptedFiles`, `locked`, `exportedAt` e `rotationPending`). A chave não aparece.

#### Efeitos persistentes

Não muda o projeto. Anota no SetupVibe a data da última leitura.

#### Permissões

Leitura da pasta do projeto e do cofre do SetupVibe pela conta atual.

#### Recusas e exit codes

Projeto que não existe ou pasta que sumiu: `NOT_FOUND` (6). Mais de um projeto sem o nome: `USAGE` (2). Arquivo do projeto que não abre: `CONFIG` (3) ou `PERMISSION` (7). Cofre do SetupVibe ilegível: `CREDENTIALS` (4).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora do macOS 12 ou mais novo em Intel ou Apple Silicon e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

A data da cópia é a do último `ansible key export`. O SetupVibe não sabe se o arquivo ainda existe.

#### Exemplos

```bash
{{bin}} ansible key list   # único projeto
```

```bash
{{bin}} ansible key list infra   # um projeto
```

```bash
{{bin}} ansible key list --project infra   # o mesmo, com option
```

```bash
{{bin}} ansible key list infra --json   # envelope JSON
```

```bash
{{bin}} ansible key list infra --json | jq '.data.keys[] | select(.stored and .exportedAt == null)'   # chaves sem cópia
```

### `{{bin}} ansible key set`

Guarda a chave que um ambiente já usa.

#### Sintaxe

```bash
{{bin}} ansible key set [options]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--key-stdin` | – | flag | `false` | não | R, M, WS, O, L, S | Lê a chave da entrada padrão. Sem ela, um terminal abre um campo escondido. |
| `--project` `<name>` | `-p` | texto | – | não | R, M, WS, O, L, S | Projeto usado. Dispensável quando só há um registrado. |
| `--env` `<name>` | `-e` | texto | – | não | R, M, WS, O, L, S | Ambiente usado. Dispensável quando o projeto só tem um. |
| `--dry-run` | – | flag | `false` | não | R, M, WS, O, L, S | Mostra o plano sem mudar nada. |
| `--yes` | `-y` | flag | `false` | não | R, M, WS, O, L, S | Confirma sem perguntar. Necessária fora de um terminal. |

#### Saída

Quantos arquivos cifrados a chave abre. `data` traz `project`, `environment`, `changed`, `encryptedFiles` e, no plano, `dryRun`; depois de gravar, `log`.

#### Efeitos persistentes

Grava a chave no cofre do SetupVibe, como `ansible.<projeto>.<ambiente>`. Nenhum arquivo do projeto muda.

#### Permissões

Acesso ao cofre do SetupVibe pela conta atual.

#### Recusas e exit codes

Chave que não abre os arquivos cifrados do ambiente: `CREDENTIALS` (4), e nada muda. Chave vazia, entrada ausente ou troca de chave pela metade: `USAGE` (2). Projeto ou ambiente que não existe, ou pasta que sumiu: `NOT_FOUND` (6). Mais de um projeto sem `--project`, ou mais de um ambiente sem `--env`: `USAGE` (2), com os nomes. Fora de um terminal sem `--yes`: `USAGE` (2). Arquivo que não abre: `CONFIG` (3) ou `PERMISSION` (7). Confirmação recusada: `INTERRUPTED` (130).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora do macOS 12 ou mais novo em Intel ou Apple Silicon e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Serve para um projeto que já tinha uma senha do Vault. Num ambiente novo, use `ansible key generate`. A chave nunca vai em argumento.

#### Exemplos

```bash
{{bin}} ansible key set   # pede a chave em campo escondido
```

```bash
{{bin}} ansible key set --project infra --env production   # projeto e ambiente escolhidos
```

```bash
{{bin}} ansible key set --env production --key-stdin --yes < ~/.vault_pass   # de um arquivo que você já tem
```

```bash
{{bin}} ansible key set --env production --key-stdin --dry-run < ~/.vault_pass   # confere sem guardar
```

```bash
{{bin}} ansible key set --env production --key-stdin --yes --json < ~/.vault_pass   # resultado em JSON
```

### `{{bin}} ansible key generate`

Cria uma chave aleatória para um ambiente que ainda não tem chave nem arquivo cifrado.

#### Sintaxe

```bash
{{bin}} ansible key generate [options]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--project` `<name>` | `-p` | texto | – | não | R, M, WS, O, L, S | Projeto usado. Dispensável quando só há um registrado. |
| `--env` `<name>` | `-e` | texto | – | não | R, M, WS, O, L, S | Ambiente usado. Dispensável quando o projeto só tem um. |
| `--dry-run` | – | flag | `false` | não | R, M, WS, O, L, S | Mostra o plano sem mudar nada. |
| `--yes` | `-y` | flag | `false` | não | R, M, WS, O, L, S | Confirma sem perguntar. Necessária fora de um terminal. |

#### Saída

Confirma a criação e lembra de fazer a cópia. `data` traz `project`, `environment` e, no plano, `dryRun`; depois de criar, `generated` e `log`. A chave não aparece.

#### Efeitos persistentes

Grava a chave no cofre do SetupVibe, como `ansible.<projeto>.<ambiente>`. Nenhum arquivo do projeto muda.

#### Permissões

Acesso ao cofre do SetupVibe pela conta atual.

#### Recusas e exit codes

Ambiente que já tem chave ou arquivos cifrados, que uma chave nova não abriria: `USAGE` (2). Projeto ou ambiente que não existe, ou pasta que sumiu: `NOT_FOUND` (6). Mais de um projeto sem `--project`, ou mais de um ambiente sem `--env`: `USAGE` (2), com os nomes. Fora de um terminal sem `--yes`: `USAGE` (2). Arquivo do projeto que não abre: `CONFIG` (3) ou `PERMISSION` (7). Cofre ilegível: `CREDENTIALS` (4). Confirmação recusada: `INTERRUPTED` (130).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora do macOS 12 ou mais novo em Intel ou Apple Silicon e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

A chave existe só nesta máquina até você rodar `ansible key export`.

#### Exemplos

```bash
{{bin}} ansible key generate --dry-run   # confere se o ambiente aceita uma chave nova
```

```bash
{{bin}} ansible key generate   # pergunta antes
```

```bash
{{bin}} ansible key generate --env production --yes   # sem perguntar
```

```bash
{{bin}} ansible key generate --project infra --env staging --yes   # outro ambiente
```

```bash
{{bin}} ansible key generate --env production --dry-run --json   # plano em JSON
```

### `{{bin}} ansible key rotate`

Troca a chave de um ambiente e cifra de novo todos os arquivos dele, ou deixa tudo como estava.

#### Sintaxe

```bash
{{bin}} ansible key rotate [options]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--confirm-name` `<environment>` | – | texto | – | não | R, M, WS, O, L, S | Nome do ambiente, repetido para confirmar. `--yes` não existe aqui. |
| `--project` `<name>` | `-p` | texto | – | não | R, M, WS, O, L, S | Projeto usado. Dispensável quando só há um registrado. |
| `--env` `<name>` | `-e` | texto | – | não | R, M, WS, O, L, S | Ambiente usado. Dispensável quando o projeto só tem um. |
| `--dry-run` | – | flag | `false` | não | R, M, WS, O, L, S | Mostra o plano sem mudar nada. |

#### Saída

O plano lista os arquivos. `data` traz `project`, `environment`, `files`, `skipped`, `notes` e, no plano, `dryRun` e `resumes`; depois da troca, `rotated`, `backup`, `warning` e `log`.

#### Efeitos persistentes

Copia os arquivos cifrados para `~/.setupvibe/ansible/backups/`, cifra de novo com a chave nova e troca a chave no cofre. A chave antiga só sai depois que a nova abriu tudo.

#### Permissões

Escrita na pasta do projeto. Não usa sudo nem conecta nas máquinas.

#### Recusas e exit codes

Sem `--confirm-name`, com outro nome, ou arquivo que outro ambiente também usa: `USAGE` (2). Chave atual que não abre os arquivos: `CREDENTIALS` (4). Arquivo que mudou no meio ou resultado que não abre: `CONFIG` (3), e os arquivos anteriores voltam. Sem permissão de escrita: `PERMISSION` (7). Ambiente sem chave: `NOT_FOUND` (6). Projeto ou ambiente que não existe, ou pasta que sumiu: `NOT_FOUND` (6). Mais de um projeto sem `--project`, ou mais de um ambiente sem `--env`: `USAGE` (2), com os nomes. Ansible ausente: `NOT_FOUND` (6), com o comando de instalação da edição.

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora do macOS 12 ou mais novo em Intel ou Apple Silicon e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

As cópias anteriores e as versões no histórico do Git só abrem com a chave antiga. Se ela vazou, troque também as senhas guardadas. Depois da troca, exporte a chave nova e leve-a às outras máquinas. Uma troca interrompida termina na próxima execução.

#### Exemplos

```bash
{{bin}} ansible key rotate --dry-run   # lista os arquivos
```

```bash
{{bin}} ansible key rotate --confirm-name production   # troca a chave do único ambiente
```

```bash
{{bin}} ansible key rotate --env production --confirm-name production   # ambiente escolhido
```

```bash
{{bin}} ansible key rotate --project infra --env staging --confirm-name staging   # outro ambiente
```

```bash
{{bin}} ansible key rotate --env production --dry-run --json   # plano em JSON
```

### `{{bin}} ansible key export`

Grava uma cópia da chave num arquivo cifrado por uma frase.

#### Sintaxe

```bash
{{bin}} ansible key export --out <file> [options]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--out` `<file>` | – | caminho | – | sim | R, M, WS, O, L, S | Arquivo a criar. A pasta precisa existir, e um arquivo que existe nunca é trocado. |
| `--passphrase-stdin` | – | flag | `false` | não | R, M, WS, O, L, S | Lê a frase da entrada padrão. Sem ela, um terminal abre um campo escondido. |
| `--allow-in-repo` | – | flag | `false` | não | R, M, WS, O, L, S | Aceita um lugar dentro de um repositório Git. |
| `--project` `<name>` | `-p` | texto | – | não | R, M, WS, O, L, S | Projeto usado. Dispensável quando só há um registrado. |
| `--env` `<name>` | `-e` | texto | – | não | R, M, WS, O, L, S | Ambiente usado. Dispensável quando o projeto só tem um. |
| `--dry-run` | – | flag | `false` | não | R, M, WS, O, L, S | Mostra o plano sem mudar nada. |

#### Saída

O caminho do arquivo. `data` traz `project`, `environment`, `path` e, no plano, `dryRun`; depois de gravar, `exportedAt` e `log`. A chave e a frase não aparecem.

#### Efeitos persistentes

Cria o arquivo, que só a sua conta lê, e anota a data da cópia, mostrada por `ansible key list`.

#### Permissões

Acesso ao cofre do SetupVibe e escrita na pasta de destino.

#### Recusas e exit codes

Frase com menos de 12 caracteres, frase ausente, arquivo que já existe ou lugar dentro de um repositório Git: `USAGE` (2). Ambiente sem chave, ou pasta de destino que não existe: `NOT_FOUND` (6). Projeto ou ambiente que não existe, ou pasta que sumiu: `NOT_FOUND` (6). Mais de um projeto sem `--project`, ou mais de um ambiente sem `--env`: `USAGE` (2), com os nomes. Cofre ilegível: `CREDENTIALS` (4). Banco de estado ilegível: `CONFIG` (3). Sem permissão de escrita: `PERMISSION` (7). Frase cancelada no terminal: `INTERRUPTED` (130).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora do macOS 12 ou mais novo em Intel ou Apple Silicon e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Sem a frase, o arquivo não abre, e ninguém consegue recuperá-la. Guarde a frase num lugar diferente do arquivo.

#### Exemplos

```bash
{{bin}} ansible key export --out ~/production.svkey   # pede a frase duas vezes, em campo escondido
```

```bash
{{bin}} ansible key export --out ~/production.svkey --dry-run   # confere o destino
```

```bash
{{bin}} ansible key export --project infra --env production --out ~/production.svkey   # projeto e ambiente escolhidos
```

```bash
{{bin}} ansible key export --env staging --out ~/staging.svkey   # outro ambiente
```

```bash
{{bin}} ansible key export --out ~/production.svkey --dry-run --json   # plano em JSON
```

### `{{bin}} ansible key import`

Guarda a chave que está num arquivo exportado.

#### Sintaxe

```bash
{{bin}} ansible key import <file> [options]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `file` | – | caminho | – | sim | R, M, WS, O, L, S | Arquivo criado por `ansible key export`. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--passphrase-stdin` | – | flag | `false` | não | R, M, WS, O, L, S | Lê a frase da entrada padrão. Sem ela, um terminal abre um campo escondido. |
| `--project` `<name>` | `-p` | texto | – | não | R, M, WS, O, L, S | Projeto usado. Dispensável quando só há um registrado. |
| `--env` `<name>` | `-e` | texto | – | não | R, M, WS, O, L, S | Ambiente usado. Dispensável quando o projeto só tem um. |
| `--dry-run` | – | flag | `false` | não | R, M, WS, O, L, S | Mostra o plano sem mudar nada. |
| `--yes` | `-y` | flag | `false` | não | R, M, WS, O, L, S | Confirma sem perguntar. Necessária fora de um terminal. |

#### Saída

Quantos arquivos cifrados a chave abre. `data` traz `project`, `environment`, `from` (projeto e ambiente de origem), `changed`, `encryptedFiles`, `notes` e, no plano, `dryRun`; depois de gravar, `log`.

#### Efeitos persistentes

Grava a chave no cofre do SetupVibe e anota a data da cópia. O arquivo importado e o projeto não mudam.

#### Permissões

Leitura do arquivo e acesso ao cofre do SetupVibe.

#### Recusas e exit codes

Frase errada, ou chave que não abre os arquivos deste ambiente: `CREDENTIALS` (4), e nada muda. Arquivo que não é uma chave exportada, ou troca de chave pela metade: `USAGE` (2). Arquivo que não existe: `NOT_FOUND` (6). Projeto ou ambiente que não existe, ou pasta que sumiu: `NOT_FOUND` (6). Mais de um projeto sem `--project`, ou mais de um ambiente sem `--env`: `USAGE` (2), com os nomes. Fora de um terminal sem `--yes`: `USAGE` (2). Arquivo do projeto que não abre: `CONFIG` (3) ou `PERMISSION` (7). Confirmação recusada: `INTERRUPTED` (130).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora do macOS 12 ou mais novo em Intel ou Apple Silicon e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

O projeto precisa estar registrado nesta máquina antes. A chave não leva os arquivos: eles vêm pelo Git.

#### Exemplos

```bash
{{bin}} ansible key import ~/production.svkey   # pede a frase em campo escondido
```

```bash
{{bin}} ansible key import ~/production.svkey --dry-run   # confere a frase e a chave sem guardar
```

```bash
{{bin}} ansible key import ~/production.svkey --project infra --env production   # projeto e ambiente escolhidos
```

```bash
{{bin}} ansible key import ~/staging.svkey --env staging --yes   # sem a pergunta final
```

```bash
{{bin}} ansible key import ~/production.svkey --yes --json   # resultado em JSON
```

### `{{bin}} ansible key remove`

Tira a chave de um ambiente do cofre. Os arquivos continuam cifrados.

#### Sintaxe

```bash
{{bin}} ansible key remove [options]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--confirm-name` `<environment>` | – | texto | – | não | R, M, WS, O, L, S | Nome do ambiente, repetido para confirmar. `--yes` não existe aqui. |
| `--project` `<name>` | `-p` | texto | – | não | R, M, WS, O, L, S | Projeto usado. Dispensável quando só há um registrado. |
| `--env` `<name>` | `-e` | texto | – | não | R, M, WS, O, L, S | Ambiente usado. Dispensável quando o projeto só tem um. |
| `--dry-run` | – | flag | `false` | não | R, M, WS, O, L, S | Mostra o plano sem mudar nada. |

#### Saída

Quantos arquivos ficam sem chave nesta máquina e a data da última cópia. `data` traz `project`, `environment`, `encryptedFiles`, `exportedAt` e, no plano, `dryRun` e `notes`; depois de tirar, `removed` e `log`.

#### Efeitos persistentes

Apaga a chave do cofre do SetupVibe. Nenhum arquivo do projeto muda.

#### Permissões

Acesso ao cofre do SetupVibe pela conta atual.

#### Recusas e exit codes

Sem `--confirm-name`, ou com outro nome: `USAGE` (2). Ambiente sem chave: `NOT_FOUND` (6). Cofre ilegível: `CREDENTIALS` (4). Arquivo do projeto que não abre: `CONFIG` (3) ou `PERMISSION` (7). Projeto ou ambiente que não existe, ou pasta que sumiu: `NOT_FOUND` (6). Mais de um projeto sem `--project`, ou mais de um ambiente sem `--env`: `USAGE` (2), com os nomes.

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora do macOS 12 ou mais novo em Intel ou Apple Silicon e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

#### Limites

Sem uma cópia, os segredos do ambiente não abrem mais. Exporte a chave antes.

#### Exemplos

```bash
{{bin}} ansible key remove --dry-run   # mostra os arquivos afetados e a data da cópia
```

```bash
{{bin}} ansible key remove --confirm-name production   # chave do único ambiente
```

```bash
{{bin}} ansible key remove --env production --confirm-name production   # ambiente escolhido
```

```bash
{{bin}} ansible key remove --project infra --env staging --confirm-name staging   # outro ambiente
```

```bash
{{bin}} ansible key remove --env production --dry-run --json   # plano em JSON
```

### `{{bin}} about`

Mostra versão, executável, runtime, plataforma e créditos deste binário.

#### Sintaxe

```bash
{{bin}} about [--json]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

Nenhuma.

#### Saída

Texto: título, descrição e as tabelas `Binary`, `Project` e `Credits`. Com `--json`, `data` traz `bin`, `title`, `version`, `description`, `author`, `site`, `repository`, `license`, `executable`, `runtime`, `platform`, `system`, `pid`, `dataDir` e `credits`.

#### Efeitos persistentes

Nenhum.

#### Permissões

Conta comum.

#### Recusas e exit codes

Nenhuma recusa própria; sai com `SUCCESS` (0).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora do macOS 12 ou mais novo em Intel ou Apple Silicon e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

Em qualquer command, `SUCCESS` (0) indica conclusão, `GENERIC_ERROR` (1) uma falha inesperada e `USAGE` (2) argumento, option ou subcommand inválido.

#### Limites

`platform` mostra `darwin` e a arquitetura. Para o detalhe do sistema, use `system`.

#### Exemplos

```bash
{{bin}} about   # versão, executável e créditos
```

```bash
{{bin}} about --json   # identidade completa para um agente
```

```bash
{{bin}} about --json | jq -r '.data.executable'   # caminho do binário em uso
```

```bash
{{bin}} about --json | jq -r '.data.version'   # versão para comparar com a release
```

```bash
{{bin}} about | grep -i credit -A 10   # só os créditos
```

### `{{bin}} config`

Agrupa as preferências de `~/.setupvibe/settings.json` e o arquivo de respostas para outra máquina.

#### Sintaxe

```bash
{{bin}} config <list|get|set|unset|path|schema|export|import> [args]
```

#### Argumentos e options

Grupo sem ação própria. Sem subcommand, imprime a ajuda e sai com `USAGE` (2); com `--json`, a ajuda vem no envelope de erro.

##### Argumentos posicionais

Nenhum.

##### Opções

Nenhuma.

#### Saída

Depende do subcommand.

#### Efeitos persistentes

`set`, `unset` e `import` gravam `settings.json` com modo 0600; `export` grava o arquivo pedido.

#### Permissões

Nenhuma além da conta comum.

#### Recusas e exit codes

Subcommand ausente ou inválido: `USAGE` (2). JSON inválido em `settings.json`: `CONFIG` (3). Falha de leitura ou escrita: `PERMISSION` (7). Arquivo removido durante o acesso: `NOT_FOUND` (6).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora do macOS 12 ou mais novo em Intel ou Apple Silicon e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

Em qualquer command, `SUCCESS` (0) indica conclusão, `GENERIC_ERROR` (1) uma falha inesperada e `USAGE` (2) argumento, option ou subcommand inválido.

#### Limites

Segredos não vão para `settings.json`; use `credentials`. As chaves usam notação com ponto e estão em [configuration.md](configuration.md).

#### Exemplos

```bash
{{bin}} config list   # todas as chaves com o valor efetivo
```

```bash
{{bin}} config get tui.theme   # valor de uma chave
```

```bash
{{bin}} config set tui.language en   # grava uma preferência
```

```bash
{{bin}} config export setupvibe.json   # grava a seleção para outro Mac
```

```bash
{{bin}} config import setupvibe.json --dry-run   # confere o arquivo antes de instalar
```

### `{{bin}} config list`

Lista todas as chaves com o valor efetivo, juntando o arquivo e os padrões.

#### Sintaxe

```bash
{{bin}} config list [--json]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

Nenhuma.

#### Saída

Texto: o caminho do arquivo e a tabela `key value`. Com `--json`, `data` traz `file`, `exists` e `values`.

#### Efeitos persistentes

Nenhum. Não cria o arquivo.

#### Permissões

Nenhuma além da conta comum.

#### Recusas e exit codes

 JSON inválido em `settings.json`: `CONFIG` (3). Falha de leitura ou escrita: `PERMISSION` (7). Arquivo removido durante o acesso: `NOT_FOUND` (6).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora do macOS 12 ou mais novo em Intel ou Apple Silicon e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

Em qualquer command, `SUCCESS` (0) indica conclusão, `GENERIC_ERROR` (1) uma falha inesperada e `USAGE` (2) argumento, option ou subcommand inválido.

#### Limites

O alias `ls` tem o mesmo efeito. `exists` indica se o arquivo já foi criado.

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
{{bin}} config ls --json | jq '.data.exists'   # confere se settings.json existe
```

### `{{bin}} config get`

Mostra o valor efetivo de uma chave.

#### Sintaxe

```bash
{{bin}} config get <key> [--json]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `key` | – | texto | – | sim | R, M, W, WS, O, L, S | Chave em notação com ponto, como `output.format`. |

##### Opções

Nenhuma.

#### Saída

Texto: o valor; textos sem aspas, números, booleanos e objetos em JSON. Com `--json`, `data` traz `key` e `value`.

#### Efeitos persistentes

Nenhum.

#### Permissões

Nenhuma além da conta comum.

#### Recusas e exit codes

Chave ausente: `CONFIG` (3), com a dica de usar `config schema`. JSON inválido em `settings.json`: `CONFIG` (3). Falha de leitura ou escrita: `PERMISSION` (7). Arquivo removido durante o acesso: `NOT_FOUND` (6).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora do macOS 12 ou mais novo em Intel ou Apple Silicon e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

Em qualquer command, `SUCCESS` (0) indica conclusão, `GENERIC_ERROR` (1) uma falha inesperada e `USAGE` (2) argumento, option ou subcommand inválido.

#### Limites

Devolve o padrão quando a chave não está gravada, sem distinguir um do outro.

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
{{bin}} config get shell.agentAliases   # confere os aliases de agentes
```

```bash
{{bin}} config get telemetry.enabled   # confere a telemetria
```

### `{{bin}} config set`

Grava um valor em `settings.json`, convertido pelo tipo do schema.

#### Sintaxe

```bash
{{bin}} config set <key> <value> [--json]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `key` | – | texto | – | sim | R, M, W, WS, O, L, S | Chave em notação com ponto. |
| `value` | – | texto | – | sim | R, M, W, WS, O, L, S | Valor em texto. Booleanos aceitam true/false, yes/no, 1/0 e on/off. |

##### Opções

Nenhuma.

#### Saída

Texto: a confirmação com o valor convertido e um aviso quando a chave está fora do schema. Com `--json`, `data` traz `key`, `value`, `file` e `unknownKey`.

#### Efeitos persistentes

Cria ou atualiza `settings.json` com modo 0600. Chave fora do schema é gravada como texto.

#### Permissões

Nenhuma além da conta comum.

#### Recusas e exit codes

Valor fora do tipo ou da lista aceita: `CONFIG` (3). JSON inválido em `settings.json`: `CONFIG` (3). Falha de leitura ou escrita: `PERMISSION` (7). Arquivo removido durante o acesso: `NOT_FOUND` (6).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora do macOS 12 ou mais novo em Intel ou Apple Silicon e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

Em qualquer command, `SUCCESS` (0) indica conclusão, `GENERIC_ERROR` (1) uma falha inesperada e `USAGE` (2) argumento, option ou subcommand inválido.

#### Limites

Depois de mudar `shell.agentAliases`, rode `shell apply`. `output.format json` muda o formato padrão de todos os commands.

#### Exemplos

```bash
{{bin}} config set output.format json   # passa a usar JSON por padrão
```

```bash
{{bin}} config set output.colors false   # desliga as cores no texto
```

```bash
{{bin}} config set tui.theme day   # troca a paleta da TUI
```

```bash
{{bin}} config set tui.initialTab doctor   # a TUI passa a abrir no Doctor
```

```bash
{{bin}} config set shell.agentAliases false --json   # tira os aliases de agentes no próximo shell apply
```

### `{{bin}} config unset`

Remove uma chave do arquivo; ela volta ao padrão, quando há um.

#### Sintaxe

```bash
{{bin}} config unset <key> [--json]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `key` | – | texto | – | sim | R, M, W, WS, O, L, S | Chave em notação com ponto. |

##### Opções

Nenhuma.

#### Saída

Texto: a confirmação ou o aviso de que a chave não estava gravada. Com `--json`, `data` traz `key` e `removed`.

#### Efeitos persistentes

Reescreve `settings.json` só quando algo sai.

#### Permissões

Nenhuma além da conta comum.

#### Recusas e exit codes

 JSON inválido em `settings.json`: `CONFIG` (3). Falha de leitura ou escrita: `PERMISSION` (7). Arquivo removido durante o acesso: `NOT_FOUND` (6).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora do macOS 12 ou mais novo em Intel ou Apple Silicon e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

Em qualquer command, `SUCCESS` (0) indica conclusão, `GENERIC_ERROR` (1) uma falha inesperada e `USAGE` (2) argumento, option ou subcommand inválido.

#### Limites

O alias `rm` tem o mesmo efeito. Chave ausente não é erro: sai com 0 e `removed: false`.

#### Exemplos

```bash
{{bin}} config unset telemetry.enabled   # volta ao padrão
```

```bash
{{bin}} config unset output.format   # volta ao texto por padrão
```

```bash
{{bin}} config unset tui.theme --json   # confirma a remoção em JSON
```

```bash
{{bin}} config unset tui.initialTab   # a TUI volta a abrir no Início
```

```bash
{{bin}} config unset shell.agentAliases && {{bin}} shell apply   # volta aos aliases padrão e reaplica
```

### `{{bin}} config path`

Imprime a pasta de dados e os caminhos dos arquivos.

#### Sintaxe

```bash
{{bin}} config path [--json]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

Nenhuma.

#### Saída

Texto: a tabela com `Directory`, `settings.json`, `credentials.json` e `master.key`. Com `--json`, `data` traz `base`, `settings`, `credentials` e `masterKey`.

#### Efeitos persistentes

Nenhum. Não cria a pasta.

#### Permissões

Nenhuma além da conta comum.

#### Recusas e exit codes

Nenhuma recusa própria.

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora do macOS 12 ou mais novo em Intel ou Apple Silicon e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

Em qualquer command, `SUCCESS` (0) indica conclusão, `GENERIC_ERROR` (1) uma falha inesperada e `USAGE` (2) argumento, option ou subcommand inválido.

#### Limites

Com `SETUPVIBE_HOME`, os caminhos apontam para a pasta alternativa.

#### Exemplos

```bash
{{bin}} config path   # pasta de estado e arquivos
```

```bash
{{bin}} config path --json   # caminhos para um script
```

```bash
SETUPVIBE_HOME=/tmp/sv {{bin}} config path   # confere a pasta alternativa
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

##### Argumentos posicionais

Nenhum.

##### Opções

Nenhuma.

#### Saída

Texto: a tabela com chave, descrição, tipo e padrão. Com `--json`, `data.keys`, cada uma com `key`, `type`, `default`, `description` e `values` quando é enum.

#### Efeitos persistentes

Nenhum.

#### Permissões

Nenhuma além da conta comum.

#### Recusas e exit codes

Nenhuma recusa própria.

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora do macOS 12 ou mais novo em Intel ou Apple Silicon e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

Em qualquer command, `SUCCESS` (0) indica conclusão, `GENERIC_ERROR` (1) uma falha inesperada e `USAGE` (2) argumento, option ou subcommand inválido.

#### Limites

`tui.initialTab` aceita `wsl` e `qemu`, que no macOS abrem o Início.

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
{{bin}} config schema | grep enum   # chaves com lista fechada
```

### `{{bin}} config export`

Grava a seleção e a identidade num arquivo de respostas para `config import` e `auto --config`.

#### Sintaxe

```bash
{{bin}} config export [file] [--json]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `file` | – | texto | stdout | não | R, M, W, O, L, S | Arquivo de saída. Sem ele, o JSON sai no stdout. |

##### Opções

Nenhuma.

#### Saída

Sem arquivo, o JSON das respostas. Com arquivo, a confirmação com o número de itens. `data` traz `schemaVersion`, `edition`, `user` e `git` quando existem, `profile`, `only` e `timezone` quando existe.

#### Efeitos persistentes

Cria o arquivo pedido. Não altera a máquina.

#### Permissões

Nenhuma além da conta comum.

#### Recusas e exit codes

Falha ao gravar o arquivo: `GENERIC_ERROR` (1) com o motivo.

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora do macOS 12 ou mais novo em Intel ou Apple Silicon e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

Em qualquer command, `SUCCESS` (0) indica conclusão, `GENERIC_ERROR` (1) uma falha inesperada e `USAGE` (2) argumento, option ou subcommand inválido.

#### Limites

O arquivo não leva segredos. `profile` sai como `none` e `only` traz os IDs da seleção.

#### Exemplos

```bash
{{bin}} config export   # JSON no stdout
```

```bash
{{bin}} config export setupvibe.json   # grava o arquivo de respostas
```

```bash
{{bin}} config export setupvibe.json --json   # confirmação em JSON
```

```bash
{{bin}} config export | jq '.only'   # IDs da seleção
```

```bash
{{bin}} config export ~/Desktop/mac.json && scp ~/Desktop/mac.json outro-mac:   # leva a seleção para outro Mac
```

### `{{bin}} config import`

Instala os itens e a identidade do Git de um arquivo exportado em outra máquina.

#### Sintaxe

```bash
{{bin}} config import <file> [--dry-run]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `file` | – | texto | – | sim | R, M, W, O, L, S | Arquivo de respostas de `config export`. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--dry-run` | – | flag | `false` | não | R, M, W, O, L, S | Mostra o plano sem alterar a máquina. |
| `--confirm-security` | – | flag | `false` | não | R, M, W, O, L, S | Confirma as mudanças de firewall, fail2ban e SSH do módulo de segurança. Aceita pelo parser. Sem efeito no macOS, que não tem esse módulo. |

#### Saída

Texto: cada etapa e, na execução, o caminho do log. Com `--json`, `data` traz `dryRun`, `items`, `skipped`, `log`, `results` e `checks` quando uma verificação falha.

#### Efeitos persistentes

Instala os itens do arquivo, grava a identidade com `git config --global` e atualiza `selection.json`.

#### Permissões

Conta comum com `init` concluído. Usa sudo quando o método exige.

#### Recusas e exit codes

JSON inválido ou arquivo com segredo: `USAGE` (2). Sem `init`: `CONFIG` (3). Etapa com falha: `PARTIAL` (10). Sistema que o inventário não reconhece: `UNSUPPORTED_SYSTEM` (11). sudo que pede senha sem terminal: `SUDO_PASSWORD` (13).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora do macOS 12 ou mais novo em Intel ou Apple Silicon e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

Em qualquer command, `SUCCESS` (0) indica conclusão, `GENERIC_ERROR` (1) uma falha inesperada e `USAGE` (2) argumento, option ou subcommand inválido.

#### Limites

Campos `tailscaleAuthKey`, `ghToken`, `token` ou `swarmToken` são recusados. IDs que não existem no inventário do macOS ficam em `skipped`.

#### Exemplos

```bash
{{bin}} config import setupvibe.json --dry-run   # confere o arquivo sem instalar
```

```bash
{{bin}} config import setupvibe.json   # instala a seleção do arquivo
```

```bash
{{bin}} config import setupvibe.json --json   # resultado em JSON
```

```bash
{{bin}} config import setupvibe.json --confirm-security --dry-run   # option aceita, sem efeito no macOS
```

```bash
{{bin}} config import ~/Desktop/mac.json --dry-run --json   # plano em JSON de um arquivo na Mesa
```

### `{{bin}} credentials`

Agrupa o cofre de segredos cifrado com AES-256-GCM em `~/.setupvibe/credentials.json`.

#### Sintaxe

```bash
{{bin}} credentials <set|get|list|remove|status|clear|rotate-key> [args]
```

#### Argumentos e options

Grupo sem ação própria. Sem subcommand, imprime a ajuda e sai com `USAGE` (2); com `--json`, a ajuda vem no envelope de erro.

##### Argumentos posicionais

Nenhum.

##### Opções

Nenhuma.

#### Saída

Depende do subcommand. Nenhum devolve o valor completo sem `--reveal`.

#### Efeitos persistentes

Grava `credentials.json` e `master.key` com modo 0600.

#### Permissões

Nenhuma além da conta comum.

#### Recusas e exit codes

Subcommand ausente ou inválido: `USAGE` (2). Cofre ilegível ou chave mestra errada: `CREDENTIALS` (4). Sem permissão no sistema de arquivos: `PERMISSION` (7). Ctrl+C: `INTERRUPTED` (130). Arquivo removido durante o acesso: `NOT_FOUND` (6).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora do macOS 12 ou mais novo em Intel ou Apple Silicon e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

Em qualquer command, `SUCCESS` (0) indica conclusão, `GENERIC_ERROR` (1) uma falha inesperada e `USAGE` (2) argumento, option ou subcommand inválido.

#### Limites

O alias `cred` tem o mesmo efeito. A chave vem de `SETUPVIBE_MASTER_KEY` ou de `master.key`; o Keychain do macOS não é usado.

#### Exemplos

```bash
{{bin}} credentials status   # arquivo, origem da chave e contagem
```

```bash
{{bin}} credentials list   # nomes salvos
```

```bash
printf '%s\n' "$TS_KEY" | {{bin}} credentials set tailscale.authkey --stdin   # grava uma credencial pelo pipe
```

```bash
{{bin}} credentials get tailscale.authkey   # valor mascarado
```

```bash
{{bin}} cred list --json   # alias com saída JSON
```

### `{{bin}} credentials set`

Grava ou troca uma credencial; o valor é lido sem eco ou do stdin.

#### Sintaxe

```bash
{{bin}} credentials set <name> [--stdin]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | texto | – | sim | R, M, W, WS, O, L, S | Nome da credencial: letras minúsculas, dígitos, ponto, hífen e sublinhado, como `tailscale.authkey`. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--stdin` | – | flag | `false` | não | R, M, W, WS, O, L, S | Lê o valor da primeira linha do stdin, mesmo num terminal. |

#### Saída

Texto: a confirmação com o caminho do cofre. Com `--json`, `data` traz `name`, `file` e `saved`.

#### Efeitos persistentes

Cria ou atualiza `credentials.json`; cria `master.key` na primeira gravação quando não há chave no ambiente.

#### Permissões

Terminal para digitar sem eco; sem terminal ou com `--stdin`, lê a primeira linha do stdin.

#### Recusas e exit codes

Nome inválido ou valor vazio: `USAGE` (2). Falha ao preparar a pasta do cofre: `CONFIG` (3). Cofre ilegível ou chave mestra errada: `CREDENTIALS` (4). Sem permissão no sistema de arquivos: `PERMISSION` (7). Ctrl+C: `INTERRUPTED` (130). Arquivo removido durante o acesso: `NOT_FOUND` (6).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora do macOS 12 ou mais novo em Intel ou Apple Silicon e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

Em qualquer command, `SUCCESS` (0) indica conclusão, `GENERIC_ERROR` (1) uma falha inesperada e `USAGE` (2) argumento, option ou subcommand inválido.

#### Limites

Não aceita o valor como argumento, para mantê-lo fora do histórico. Uma credencial por execução.

#### Exemplos

```bash
{{bin}} credentials set tailscale.authkey   # digita o valor sem eco
```

```bash
printf '%s\n' "$TS_KEY" | {{bin}} credentials set tailscale.authkey --stdin   # valor pelo pipe
```

```bash
pbpaste | {{bin}} credentials set openai.api_key --stdin   # valor da área de transferência do macOS
```

```bash
{{bin}} credentials set github.token --stdin < token.txt   # valor de um arquivo
```

```bash
printf '%s\n' "$TS_KEY" | {{bin}} credentials set tailscale.authkey --stdin --json   # confirmação em JSON
```

### `{{bin}} credentials get`

Mostra uma credencial mascarada; `--reveal` mostra o valor completo.

#### Sintaxe

```bash
{{bin}} credentials get <name> [--reveal] [--json]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | texto | – | sim | R, M, W, WS, O, L, S | Nome da credencial. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--reveal` | – | flag | `false` | não | R, M, W, WS, O, L, S | Imprime o valor completo. Em `--json`, o campo vira `value`. |

#### Saída

Sem `--reveal`, o texto com a máscara e `data` com `name`, `masked` e `length`. Com `--reveal`, o valor e `data` com `name` e `value`.

#### Efeitos persistentes

Nenhum.

#### Permissões

Conta comum. Com `--reveal`, o valor aparece no terminal e no histórico de saída.

#### Recusas e exit codes

Nome inválido: `USAGE` (2). Credencial ausente: `CREDENTIALS` (4). Cofre ilegível ou chave mestra errada: `CREDENTIALS` (4). Sem permissão no sistema de arquivos: `PERMISSION` (7). Ctrl+C: `INTERRUPTED` (130). Arquivo removido durante o acesso: `NOT_FOUND` (6).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora do macOS 12 ou mais novo em Intel ou Apple Silicon e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

Em qualquer command, `SUCCESS` (0) indica conclusão, `GENERIC_ERROR` (1) uma falha inesperada e `USAGE` (2) argumento, option ou subcommand inválido.

#### Limites

Sem option para copiar para a área de transferência; use um pipe para `pbcopy`.

#### Exemplos

```bash
{{bin}} credentials get tailscale.authkey   # valor mascarado
```

```bash
{{bin}} credentials get tailscale.authkey --json   # máscara e tamanho em JSON
```

```bash
{{bin}} credentials get openai.api_key --reveal   # valor completo no terminal
```

```bash
{{bin}} credentials get openai.api_key --reveal --json | jq -r '.data.value' | pbcopy   # copia o valor sem mostrar
```

```bash
{{bin}} credentials get github.token || echo ausente   # trata a falta num script
```

### `{{bin}} credentials list`

Lista os nomes salvos, sem valores.

#### Sintaxe

```bash
{{bin}} credentials list [--json]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

Nenhuma.

#### Saída

Texto: um nome por linha ou o aviso de cofre vazio. Com `--json`, `data` traz `count` e `names`.

#### Efeitos persistentes

Nenhum.

#### Permissões

Nenhuma além da conta comum.

#### Recusas e exit codes

 Cofre ilegível ou chave mestra errada: `CREDENTIALS` (4). Sem permissão no sistema de arquivos: `PERMISSION` (7). Ctrl+C: `INTERRUPTED` (130). Arquivo removido durante o acesso: `NOT_FOUND` (6).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora do macOS 12 ou mais novo em Intel ou Apple Silicon e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

Em qualquer command, `SUCCESS` (0) indica conclusão, `GENERIC_ERROR` (1) uma falha inesperada e `USAGE` (2) argumento, option ou subcommand inválido.

#### Limites

O alias `ls` tem o mesmo efeito. Cofre ausente devolve lista vazia e 0.

#### Exemplos

```bash
{{bin}} credentials list   # nomes salvos
```

```bash
{{bin}} credentials list --json   # contagem e nomes
```

```bash
{{bin}} credentials ls   # alias ls
```

```bash
{{bin}} credentials list --json | jq -r '.data.names[]'   # um nome por linha
```

```bash
{{bin}} credentials list | grep tailscale   # procura um nome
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
| `name` | – | texto | – | sim | R, M, W, WS, O, L, S | Nome da credencial. |

##### Opções

Nenhuma.

#### Saída

Texto: a confirmação ou o aviso de que a credencial não existia. Com `--json`, `data` traz `name` e `removed`.

#### Efeitos persistentes

Reescreve `credentials.json` sem a credencial.

#### Permissões

Nenhuma além da conta comum.

#### Recusas e exit codes

Nome inválido: `USAGE` (2). Falha ao preparar a pasta do cofre: `CONFIG` (3). Cofre ilegível ou chave mestra errada: `CREDENTIALS` (4). Sem permissão no sistema de arquivos: `PERMISSION` (7). Ctrl+C: `INTERRUPTED` (130). Arquivo removido durante o acesso: `NOT_FOUND` (6).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora do macOS 12 ou mais novo em Intel ou Apple Silicon e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

Em qualquer command, `SUCCESS` (0) indica conclusão, `GENERIC_ERROR` (1) uma falha inesperada e `USAGE` (2) argumento, option ou subcommand inválido.

#### Limites

O alias `rm` tem o mesmo efeito. Nome ausente sai com 0 e `removed: false`.

#### Exemplos

```bash
{{bin}} credentials remove tailscale.authkey   # remove a chave de ingresso
```

```bash
{{bin}} credentials remove openai.api_key --json   # confirmação em JSON
```

```bash
{{bin}} credentials rm github.token   # alias rm
```

```bash
{{bin}} credentials remove nao.existe --json   # nome ausente devolve removed: false e sai com 0
```

```bash
{{bin}} credentials remove tailscale.authkey && {{bin}} credentials list   # remove e confere
```

### `{{bin}} credentials status`

Mostra o arquivo, a origem da chave mestra e o número de credenciais.

#### Sintaxe

```bash
{{bin}} credentials status [--json]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

Nenhuma.

#### Saída

Texto: a tabela com `File`, `Cipher`, `Master key` e `Credentials`, seguida dos nomes. Com `--json`, `data` traz `file`, `exists`, `masterKeySource`, `count`, `names`, `masterKeyVariable` e `algorithm`.

#### Efeitos persistentes

Nenhum.

#### Permissões

Nenhuma além da conta comum.

#### Recusas e exit codes

Nenhuma recusa própria. Um cofre ilegível aparece como lista vazia, sem apagar nada.

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora do macOS 12 ou mais novo em Intel ou Apple Silicon e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

Em qualquer command, `SUCCESS` (0) indica conclusão, `GENERIC_ERROR` (1) uma falha inesperada e `USAGE` (2) argumento, option ou subcommand inválido.

#### Limites

`masterKeySource` é `env`, `file` ou `none`. Não decifra os valores.

#### Exemplos

```bash
{{bin}} credentials status   # arquivo, cifra e chave
```

```bash
{{bin}} credentials status --json   # estado completo em JSON
```

```bash
{{bin}} credentials status --json | jq -r '.data.masterKeySource'   # origem da chave mestra
```

```bash
SETUPVIBE_MASTER_KEY=$(openssl rand -hex 32) {{bin}} credentials status   # confere a chave vinda do ambiente
```

```bash
{{bin}} credentials status --json | jq '.data.count'   # número de credenciais
```

### `{{bin}} credentials clear`

Apaga `credentials.json` inteiro e mantém `master.key`.

#### Sintaxe

```bash
{{bin}} credentials clear [--yes]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--yes` | `-y` | flag | `false` | sem confirmação interativa | R, M, W, WS, O, L, S | Pula a confirmação. |

#### Saída

Texto: a confirmação ou o aviso de que não havia cofre. Com `--json`, `data` traz `file` e `deleted`.

#### Efeitos persistentes

Apaga o cofre cifrado. A chave mestra e os outros arquivos ficam.

#### Permissões

No terminal, pede confirmação. Sem terminal e sem `--yes`, trata a resposta como negativa.

#### Recusas e exit codes

Resposta negativa ou falta de `--yes` fora de um terminal: `INTERRUPTED` (130). Cofre ilegível ou chave mestra errada: `CREDENTIALS` (4). Sem permissão no sistema de arquivos: `PERMISSION` (7). Ctrl+C: `INTERRUPTED` (130). Arquivo removido durante o acesso: `NOT_FOUND` (6).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora do macOS 12 ou mais novo em Intel ou Apple Silicon e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

Em qualquer command, `SUCCESS` (0) indica conclusão, `GENERIC_ERROR` (1) uma falha inesperada e `USAGE` (2) argumento, option ou subcommand inválido.

#### Limites

Não há como desfazer; exporte os valores antes, se precisar.

#### Exemplos

```bash
{{bin}} credentials clear   # pede confirmação
```

```bash
{{bin}} credentials clear --yes   # apaga sem perguntar
```

```bash
{{bin}} credentials clear -y --json   # confirmação em JSON
```

```bash
{{bin}} credentials clear --yes && {{bin}} credentials status   # apaga e confere
```

```bash
{{bin}} credentials list && {{bin}} credentials clear   # revê os nomes antes de apagar
```

### `{{bin}} credentials rotate-key`

Cifra o cofre de novo com uma chave mestra nova e grava `master.key` com modo 0600.

#### Sintaxe

```bash
{{bin}} credentials rotate-key [--from-env]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--from-env` | – | flag | `false` | não | R, M, W, WS, O, L, S | Usa `SETUPVIBE_MASTER_KEY` (64 caracteres hexadecimais) como chave nova e lê a atual de `master.key`. |

#### Saída

Texto: a confirmação. Com `--json`, `data` traz `rotated` e `source` (`env` ou `file`).

#### Efeitos persistentes

Troca `master.key` e cifra `credentials.json` de novo.

#### Permissões

Nenhuma além da conta comum.

#### Recusas e exit codes

Cofre ausente, ou variável ausente ou malformada: `CREDENTIALS` (4). Cofre ilegível ou chave mestra errada: `CREDENTIALS` (4). Sem permissão no sistema de arquivos: `PERMISSION` (7). Ctrl+C: `INTERRUPTED` (130). Arquivo removido durante o acesso: `NOT_FOUND` (6).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora do macOS 12 ou mais novo em Intel ou Apple Silicon e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

Em qualquer command, `SUCCESS` (0) indica conclusão, `GENERIC_ERROR` (1) uma falha inesperada e `USAGE` (2) argumento, option ou subcommand inválido.

#### Limites

Sem `--from-env`, a chave nova é aleatória; tire a variável antiga do shell. Em falha, o cofre original fica.

#### Exemplos

```bash
{{bin}} credentials rotate-key   # chave aleatória nova
```

```bash
SETUPVIBE_MASTER_KEY=$(openssl rand -hex 32) {{bin}} credentials rotate-key --from-env   # chave nova vinda do ambiente
```

```bash
{{bin}} credentials rotate-key --json   # origem da chave em JSON
```

```bash
{{bin}} credentials rotate-key && {{bin}} credentials status   # troca e confere
```

```bash
{{bin}} credentials rotate-key && {{bin}} credentials list   # confere que os nomes seguem legíveis
```

### `{{bin}} mcp`

Sobe o servidor Model Context Protocol por stdio, com tools, resources e prompts da edição macOS.

#### Sintaxe

```bash
{{bin}} mcp [--list [--http]]
{{bin}} mcp install [--dry-run]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--list` | – | flag | `false` | não | R, M, W, WS, O, L, S | Lista tools, resources e prompts e sai, sem subir o servidor. |
| `--http` | – | flag | `false` | não | R, M, W, WS, O, L, S | Só com `--list`: inclui as tools que o MCP por HTTP do serviço acrescenta (estatísticas e, com `(requires docker)`, Docker). |

#### Saída

Com `--list`, o texto com `Tools`, `Resources` e `Prompts`; com `--json`, `data` traz `name`, `version`, `tools`, `resources` e `prompts`. Sem `--list`, o processo fala JSON-RPC no stdin e no stdout até o cliente fechar.

#### Efeitos persistentes

Nenhum ao subir. As tools gravam o que os commands equivalentes gravam.

#### Permissões

As do binário. Roda em qualquer sistema, porque não passa pela verificação de início; as tools da edição recusam fora do Mac.

#### Recusas e exit codes

`--http` sem `--list`: `USAGE` (2); o MCP por HTTP roda dentro do serviço (`service mcp-url --rotate`).

Falha ao subir ou transporte perdido: `MCP` (9). Uma tool com falha devolve erro JSON-RPC sem derrubar o servidor.

Em qualquer command, `SUCCESS` (0) indica conclusão, `GENERIC_ERROR` (1) uma falha inesperada e `USAGE` (2) argumento, option ou subcommand inválido.

#### Limites

Nada além de JSON-RPC vai para o stdout. O catálogo está em [mcp.md](mcp.md). Nenhuma tool devolve valor de credencial.

#### Exemplos

```bash
{{bin}} mcp --list --http   # catálogo do MCP por HTTP do serviço
```

```bash
{{bin}} mcp --list   # catálogo da edição
```

```bash
{{bin}} mcp --list --json   # catálogo em JSON
```

```bash
{{bin}} mcp   # sobe o servidor por stdio
```

```bash
{{bin}} mcp --list --json | jq -r '.data.tools[].name'   # só os nomes das tools
```

```bash
claude mcp add --scope user setupvibe -- {{bin}} mcp   # registra no Claude Code à mão
```

### `{{bin}} mcp install`

Configura o servidor MCP do SetupVibe no Claude Code, no Codex e no OpenCode.

#### Sintaxe

```bash
{{bin}} mcp install [--dry-run]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--dry-run` | – | flag | `false` | não | R, M, W, WS, O, L, S | Mostra o plano sem alterar a máquina. |

#### Saída

Texto: cada agente configurado, os pulados e o caminho do log. Com `--json`, `data` traz `dryRun`, `skipped` e `steps` no plano; `log` e `results` na execução.

#### Efeitos persistentes

Claude Code: `claude mcp add --scope user`. Codex: `codex mcp add`. OpenCode: o bloco `mcp.setupvibe` em `~/.config/opencode/opencode.json`, com backup antes da primeira mudança.

O comando registrado é este executável seguido da edição ativa e de `mcp`, como `setupvibe macos mcp`; assim o agente usa esta edição mesmo sem edição salva.

#### Permissões

Escrita nos arquivos dos agentes. Não exige TTY.

#### Recusas e exit codes

Etapa com falha: `PARTIAL` (10).

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora do macOS 12 ou mais novo em Intel ou Apple Silicon e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

Em qualquer command, `SUCCESS` (0) indica conclusão, `GENERIC_ERROR` (1) uma falha inesperada e `USAGE` (2) argumento, option ou subcommand inválido.

#### Limites

Agente não instalado é pulado. O Antigravity não entra nesta configuração. Não instala os agentes; para isso, use `install`.

#### Exemplos

```bash
{{bin}} mcp install --dry-run   # mostra o que seria configurado
```

```bash
{{bin}} mcp install   # configura os agentes encontrados
```

```bash
{{bin}} mcp install --json   # resultado em JSON
```

```bash
{{bin}} install claude-code && {{bin}} mcp install   # instala o Claude Code e registra o servidor
```

```bash
{{bin}} mcp install && claude mcp get setupvibe   # configura e confere no Claude Code
```

### `{{bin}} docs`

Imprime a documentação embutida, inteira ou por tópico. Tem o mesmo efeito de `--skill`.

#### Sintaxe

```bash
{{bin}} docs [topic] [--lang <language>]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `topic` | – | `cli`, `tui`, `mcp`, `config`, `exit-codes`, `troubleshooting`, `migration`, `inventory`, `reference` | tudo | não | R, M, W, WS, O, L, S | Tópico desejado. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--lang` `<language>` | – | `pt-BR`, `en` | `SETUPVIBE_LANG` / locale | não | R, M, W, WS, O, L, S | Idioma da documentação; segue `SETUPVIBE_LANG` e depois `LANG`. |

#### Saída

Texto: o Markdown. Com `--json`, `data` traz `topic` (`all` sem argumento) e `markdown`.

#### Efeitos persistentes

Nenhum.

#### Permissões

Conta comum. Roda em qualquer sistema.

#### Recusas e exit codes

Tópico ou idioma fora da lista: `USAGE` (2).

Em qualquer command, `SUCCESS` (0) indica conclusão, `GENERIC_ERROR` (1) uma falha inesperada e `USAGE` (2) argumento, option ou subcommand inválido.

#### Limites

`inventory` gera a lista do inventário do macOS; `reference` traz só a referência do registro. O texto embutido acompanha a versão do binário.

#### Exemplos

```bash
{{bin}} docs   # documentação inteira
```

```bash
{{bin}} docs cli   # referência dos commands
```

```bash
{{bin}} docs inventory --lang en   # inventário em inglês
```

```bash
{{bin}} docs troubleshooting   # guia de diagnóstico
```

```bash
{{bin}} docs mcp --json | jq -r '.data.markdown'   # Markdown do MCP para um agente
```

### `{{bin}} doctor`

Confere o kit nativo do macOS, o ambiente e a sessão do Tailscale. Com `--fix`, repara as unidades com reparo.

#### Sintaxe

```bash
{{bin}} doctor [--fix] [--allow-elevation] [--non-interactive] [--dry-run]
```

#### Argumentos e options

##### Argumentos posicionais

Nenhum.

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--dry-run` | – | flag | `false` | não | R, M, W, O, L, S | Com `--fix`, só mostra o plano de reparo. |
| `--non-interactive` | – | flag | `false` | não | M, W | Não abre diálogos, como a janela do `xcode-select --install`. |
| `--allow-elevation` | – | flag | `false` | não | M, W | Com `--fix`, permite os reparos que usam sudo: Command Line Tools, Homebrew e Tailscale. |
| `--fix` | – | flag | `false` | não | R, M, W, O, L, S | Aplica os reparos suportados e confere de novo. |

#### Saída

O mesmo formato do `init`, com `action: "doctor"`: uma linha por unidade com `✓` ou `·`, o detalhe e a ação. Com `--json`, `data` traz `code`, `provider: "native"`, `target`, `dryRun`, `ready`, `items`, `steps`, `findings` e `nextAction`.

#### Efeitos persistentes

Em toda execução, recheca os itens marcados como `fail` e grava `ok` em `selection.json` quando o item volta a passar. Sem `--fix`, nada além disso. Com `--fix`, os mesmos reparos do `init` sob a trava `run.lock`, e grava `nativeHost` em `config.json`.

#### Permissões

Conta comum. Os reparos de sistema exigem `--allow-elevation` e sudo.

#### Recusas e exit codes

Sem `--fix`, uma unidade pendente faz o command sair com o código dela ou com `PARTIAL` (10). `--fix` sem `--allow-elevation` numa etapa de sistema, ou sudo que pede senha sem terminal: `SUDO_PASSWORD` (13). Outra execução com a trava: `LOCKED` (30). O registro também declara `CONFIG` (3), `NETWORK_OR_API` (5), `NOT_FOUND` (6) e `REBOOT_PENDING` (20); nesta versão, as falhas de download aparecem como unidade pendente com `PARTIAL` (10) e o macOS não pede reinício.

Antes de rodar, a verificação de início recusa com `UNSUPPORTED_SYSTEM` (11) fora do macOS 12 ou mais novo em Intel ou Apple Silicon e com `ROOT` (12) quando o processo roda como root. `--help` não passa por essa verificação.

Em qualquer command, `SUCCESS` (0) indica conclusão, `GENERIC_ERROR` (1) uma falha inesperada e `USAGE` (2) argumento, option ou subcommand inválido.

#### Limites

O `doctor` do CLI e o da tool `doctor` do MCP usam as unidades nativas. A tela Doctor da TUI e a tool `health` mostram os achados comuns, os mesmos da edição Linux. Na TUI, `f` pede confirmação: a primeira tecla mostra o aviso de elevação e a segunda roda `doctor --fix --allow-elevation`; outra tecla cancela. A sessão do Tailscale não tem reparo automático.

#### Exemplos

```bash
{{bin}} doctor   # confere o kit sem alterar nada
```

```bash
{{bin}} doctor --fix   # repara mise, Starship e o perfil do Zsh
```

```bash
{{bin}} doctor --fix --allow-elevation   # inclui os reparos com sudo
```

```bash
{{bin}} doctor --fix --dry-run   # plano de reparo
```

```bash
{{bin}} doctor --json --non-interactive   # achados em JSON sem diálogos
```

### `{{bin}} completion`

Imprime o script de autocompletar gerado do registro para bash, zsh, fish ou PowerShell.

#### Sintaxe

```bash
{{bin}} completion <shell>
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `shell` | – | `bash`, `zsh`, `fish`, `powershell` | – | sim | R, M, W, WS, O, L, S | Shell de destino. No macOS, o padrão é o `zsh`. |

##### Opções

Nenhuma.

#### Saída

Texto: o script. Com `--json`, `data` traz `shell` e `script`.

#### Efeitos persistentes

Nenhum. Você decide onde gravar o script.

#### Permissões

Conta comum. Roda em qualquer sistema.

#### Recusas e exit codes

Shell fora da lista: `USAGE` (2).

Em qualquer command, `SUCCESS` (0) indica conclusão, `GENERIC_ERROR` (1) uma falha inesperada e `USAGE` (2) argumento, option ou subcommand inválido.

#### Limites

O script completa commands, subcommands e options da edição ativa.

#### Exemplos

```bash
{{bin}} completion zsh > ~/.zfunc/_setupvibe   # grava a função do zsh
```

```bash
source <({{bin}} completion zsh)   # carrega na sessão atual
```

```bash
{{bin}} completion bash > $(brew --prefix)/etc/bash_completion.d/setupvibe   # bash do Homebrew
```

```bash
{{bin}} completion fish > ~/.config/fish/completions/setupvibe.fish   # fish
```

```bash
{{bin}} completion powershell --json   # script do PowerShell no envelope
```
