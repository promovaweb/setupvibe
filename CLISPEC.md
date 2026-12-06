# SetupVibe

`setupvibe`: SetupVibe 2: pinned development and server environments in one command, with TUI, CLI and MCP.

## Purpose

Preparar uma máquina de desenvolvimento ou um servidor pede dezenas de
instalações feitas à mão, cada uma com a sua versão, o seu gerenciador e a sua
configuração de shell. Quem repete isso em várias máquinas perde horas e
termina com ambientes diferentes entre si. O SetupVibe 2 resolve com um único
executável com sete edições, uma por tipo de máquina (Remote, macOS, Windows,
WSL, Omarchy, Linux e Server). Cada edição traz um catálogo com versões fixadas, e o binário mostra o plano, instala, confere, atualiza e
remove os itens, cria usuários, aplica o módulo de segurança e configura o
shell.

O binário conversa com os gerenciadores da própria máquina (APT, pacman,
Homebrew, mise e instaladores oficiais), com o GitHub para baixar as releases
e conferir `SHA256SUMS` e a assinatura Sigstore, e com o cliente local do
Tailscale. Ele guarda em `~/.setupvibe/` a edição escolhida, a seleção de
itens, os apps externos, as preferências, o cofre de credenciais e os logs de
cada execução, em arquivos JSON. Não há banco de dados.

A descrição técnica da branch (layout, testes e CI) fica em [V2.md](V2.md).

## Audiences

| Público | Modo | Necessidade |
| --- | --- | --- |
| quem programa e prepara a própria máquina | TUI e CLI texto | escolher os itens do inventário, instalar, conferir e manter as versões |
| quem administra servidores e VPS | CLI texto e `--json` | provisionar Debian ou Ubuntu sem interação, com usuário, segurança, Docker e Swarm |
| scripts, CI e provisionamento | CLI `--json` | rodar `auto` com respostas em arquivo, ler o plano e o resultado de cada passo |
| agentes de código (Claude Code, Codex, OpenCode) | MCP e CLI `--json` | ler o estado da máquina, instalar e conferir itens com simulação por padrão |
| quem veio do SetupVibe 1 | CLI texto | migrar a máquina com `migrate`, mantendo as configurações |

## Out of scope

- Arch Linux sem Omarchy e distribuições fora da lista de cada edição: o
  binário sai com 11 (`UNSUPPORTED_SYSTEM`).
- Os scripts do SetupVibe 1, que ficam em `legacy/` e na branch `main` até o
  lançamento. Nenhuma spec desta pasta altera esses scripts.
- Linguagens e frameworks nativos no Windows: o PHP e os demais itens marcados
  como `unsupported` rodam dentro do WSL.
- A API do Tailscale: o binário lê e opera só o cliente local.
- Telemetria: o binário não envia dados de uso.
- Banco de dados local: o estado fica em arquivos JSON de `~/.setupvibe/`.

## Surface

Surface entregue até a `v2.0.0-dev.40`. Os nomes são os do código. A coluna
Edições usa R (Remote), M (macOS), W (Windows), WS (WSL), O (Omarchy), L (Linux)
e S (Server); todo command aceita o prefixo da edição (`setupvibe linux install`). As options globais
`--help`, `--version`, `--json`, `--skill [topic]`, `--opencli` e `--no-color`
valem em todos. A referência completa de cada command sai de
`setupvibe <edição> --skill cli`.

### Commands

| Command | Função | Options | `data` no `--json` | Exit codes | Credenciais | Edições |
| --- | --- | --- | --- | --- | --- | --- |
| `edition` | Show the edition saved for this user. | - | `{ edition }` | 2, 3 | - | todas |
| `edition set` | Show what changes and save the default edition for this user. | `<edition>` | `{ previous, edition }` | 2, 11, 12 | - | todas |
| `tui` | Open the terminal interface: the Home with one card per module (Inventory, User, Doctor, Logs, Tailscale, Machine, About; on WSL, Logs, Tailscale, Machine, About and WSL). Requires a TTY. | `--tab <tab>` | `{ closed }` | 2, 8, 11, 12 | - | todas |
| `system` | Show the detected system, machine variant and update status. | `--no-update-check` | `{ edition, system, id, name, version, arch, wsl, headless, publicIp, variant, update, setupvibe1 }` | 2, 11, 12 | - | todas |
| `init` | Check requirements and install the prerequisites (build dependencies and mise). | `--dry-run`, `--verbose`, `--cache-dir <dir>`, `--ca-file <file>` | `{ system, checks }`; plano `{ dryRun, steps }`; execução `{ log, results[] }` | 2, 5, 10, 11, 12, 13, 14 | - | todas |
| `auto` | Install the inventory, with unattended operation on headless machines. | `--user <name>`, `--password-stdin`, `--ssh-key <key-or-file>`, `--git-name <name>`, `--git-email <email>`, `--profile <name>`, `--only <ids>`, `--exclude <ids>`, `--tailscale-authkey <key>`, `--manager`, `--join <token>`, `--advertise-addr <address>`, `--timezone <zone>`, `--reboot`, `--keep-nopasswd`, `--encrypted-network`, `--pm2-autostart`, `--tailscale-ssh`, `--config <file>`, `--plan <file>`, `--dry-run`, `--confirm-security`, `--verbose`, `--cache-dir <dir>`, `--ca-file <file>`, `--skip-network-check`; macOS sem as options de conta e de Swarm | plano `{ dryRun, system, items, skipped, security, steps }`; execução `{ version, finishedAt, log, system, items, skipped, security, results, checks }` | 2, 5, 10, 11, 12, 13, 14, 20, 30, 130 | - | todas |
| `list` | Show the inventory with the status of each item on this system. | `--category <id>`, `--check` (fora do Windows) | `{ system, items[] }` | 2, 3, 6, 11, 12 | - | todas |
| `install` | Install inventory items, or an app outside the inventory with --external. | `<items>...`, `--external`, `--force`, `--dry-run`, `--confirm-security`, `--verbose`, `--cache-dir <dir>`, `--ca-file <file>` | plano `{ dryRun, items, skipped }`; execução `{ log, results, checks }`; com `--external`, `{ tool, version }` | 2, 3, 6, 10, 11, 13 | - | todas |
| `remove` | Remove inventory items, or an app installed with install --external. | `<items>...`, `--external`, `--include-native`, `--force`, `--yes`, `--dry-run` | plano `{ dryRun, refused }`; execução `{ log, results }` | 2, 6, 10, 11, 13, 130 | - | todas |
| `update` | Update the selected items whose pinned version changed in this SetupVibe's inventory. | `--dry-run`, `--confirm-security`, `--verbose`, `--cache-dir <dir>`, `--ca-file <file>` | `{ outdated[] }`; execução `{ log, results, checks }` | 2, 3, 10, 11, 13 | - | todas |
| `check` | Verify that the selected inventory items are installed with the pinned versions. | `<items>...` | `{ system, results[] }` | 2, 10, 11 | - | todas |
| `shell apply` | Write the SetupVibe shell block, aliases, Starship preset and tmux settings. | `--dry-run`, `--preset <name>` | plano `{ dryRun, steps }`; execução `{ log, results }` | 2, 10, 11, 13 | - | todas |
| `shell remove` | Remove the SetupVibe blocks from ~/.zshrc, ~/.bashrc and ~/.tmux.conf, keeping everything else. | `--dry-run` | plano `{ dryRun, steps }`; execução `{ log, results }` | 2, 10 | - | todas |
| `migrate` | Move a machine set up by SetupVibe 1 to SetupVibe 2, keeping your settings. | `--dry-run`, `--remove-legacy <items>` | `{ v1, moved, removeLegacy, keptLegacy }`; plano `{ dryRun, steps }`; execução `{ log, results }` | 2, 10, 11, 13 | - | R M W L S |
| `upgrade` | Replace this binary with the newest release of its channel, verified against SHA256SUMS and, when cosign is installed, its Sigstore signature. | `--check`, `--channel <channel>` | `{ current, latest, minimum, changelog, updateAvailable, updateRequired, checkedAt, source, upgraded, path, signature }` | 2, 5, 7, 11 | - | todas |
| `skill` | Run the Vercel skills CLI pinned in the inventory. Pass its arguments after --. | `<args>...` | `{ command, exitCode, output }` | 2 | - | L S |
| `skill list`, `install`, `update`, `remove` | Manage catalog skills by agent and scope. `skill -- <args>` forwards to Vercel Skills. | `[id]`, `--agent <codex\|claude-code\|opencode\|antigravity-cli>`, `--scope <project\|user>`, `--dry-run` | `{ edition, scope, agent, action, dryRun, results[] }` | 2, 3, 6, 10, 11 | - | remote, macos, windows, omarchy |
| `pack list`, `show`, `install`, `update`, `remove` | Inspect and manage the Promovaweb pack for Omarchy. | `<pack>`, `--component <ids>`, `--dry-run`, `--backup-existing` | o manifesto ou o plano do pack | 2, 3, 6, 11 | - | omarchy |
| `doctor`, `init`, `list`, `check` (WSL) | Check the Windows host and enable WSL 2. | `[name]`, `--dry-run`, `--available` | leitura do host ou plano | 2, 3, 6, 7, 10, 11, 20, 30 | - | wsl |
| `init`, `doctor` (macOS e Windows) | Prepare the account and check or repair the native kit. | `--dry-run`, `--non-interactive`, `--allow-elevation`, `--config <file>`, `--fix`, `--repair-windows` | `{ code, edition, system, target, dryRun, ready, items, steps, findings, nextAction }` | 2, 3, 5, 6, 10, 11, 12, 13, 20, 30 | - | macos, windows |
| `install`, `list`, `auto`, `check` (Windows) | Install, list and check the items of the Windows catalog. `update` and `remove` refuse with 11. | `<items>...`, `--category`, `--plan`, `--profile`, `--only`, `--exclude`, `--allow-elevation` | o mesmo de `init` ou `{ edition, items[] }` | 2, 3, 5, 6, 10, 11, 13, 20, 30 | - | windows |
| `ssh key list`, `ssh key create`, `ssh test` | List public keys, create an Ed25519 pair and test a key connection without a password. | `--name <name>`, `--no-passphrase`, `<target>`, `--key`, `--port` | chaves com fingerprint ou resultado do teste | 2, 4, 6, 10, 11, 12 | - | macos, windows |
| `distro list`, `install`, `status`, `start`, `stop`, `shell`, `provision`, `export`, `import`, `remove` | Manage WSL 2 distributions and prepare Remote inside Debian. | `<name>`, `--user`, `--ssh-key`, `--nopasswd`, `--dir`, `--confirm <name>`, `--dry-run` | visão da distro ou `{ dryRun, provider, action, target, steps[] }` | 2, 3, 5, 6, 7, 8, 10, 11, 12, 13, 20, 30, 130 | - | wsl |
| `qemu doctor`, `init`, `iso list`, `iso fetch` | Check KVM, install the programs and fetch the verified Debian media. | `debian`, `--dry-run` | recursos do host, mídias ou plano | 2, 3, 6, 10, 11, 14, 30 | - | omarchy |
| `qemu vm list`, `status`, `create`, `start`, `stop`, `eject`, `console`, `provision`, `remove` | Manage QEMU virtual machines with KVM. | `<name>`, `--iso`, `--cpus`, `--memory`, `--disk`, `--ssh-port`, `--user`, `--host-key`, `--identity`, `--confirm <name>`, `--delete-disk`, `--dry-run` | visão da VM ou plano | 2, 3, 4, 5, 6, 7, 8, 10, 11, 12, 13, 14, 30, 130 | - | omarchy |
| `report` | Print a Markdown report of this machine for a GitHub issue, without secrets. | `--output <file>` | `{ markdown }` | 2 | - | todas |
| `self uninstall` | Remove SetupVibe: shell blocks, its sudo rule, the binary and its state; backups and Portainer data stay. --items also removes the user-space items. On Windows, the install folder leaves the user Path and is deleted after the process ends. | `--items`, `--keep-data`, `--yes`, `--dry-run` | plano `{ dryRun, steps }`; execução `{ log, results }` | 2, 10, 11, 12, 13, 130 | - | todas |
| `ssh copy-id` | Install your SSH public key on a remote server, once, with safe file modes. | `<target>`, `--port <port>`, `--key <file>`, `--password-stdin` | `{ target, key, exitCode }` | 2, 6 | - | todas |
| `user list` | List Linux accounts from NSS or inspect one account by name. | `<name>` | `{ users[] }`; com um nome, `{ account }` | 2, 6, 11 | - | todas |
| `user create` | Create a Linux account, optionally with sudo or an SSH public key. | `<name>`, `--ssh-key <key-or-file>`, `--sudo`, `--nopasswd`, `--password-stdin`, `--dry-run` | plano `{ dryRun, steps }`; execução `{ log, results, next }` | 2, 10, 11, 13, 130 | - | todas |
| `user sudo` | Grant an existing Linux account sudo, with or without a password. | `<name>`, `--nopasswd`, `--dry-run` | plano `{ dryRun, steps }`; execução `{ log, results }` | 2, 10, 11, 13 | - | todas |
| `user nopasswd` | Add or remove the SetupVibe passwordless sudo rule. | `<name>`, `--remove`, `--dry-run` | `{ user }`; plano `{ dryRun, steps }`; execução `{ log, results }` | 2, 10, 11, 13 | - | todas |
| `security apply` | Apply the firewall, fail2ban, automatic updates, SSH key-only login and time sync. | `--timezone <zone>`, `--swarm`, `--dry-run`, `--confirm-security` | plano `{ dryRun, skipped, steps }`; execução `{ log, results }` | 2, 10, 11, 13, 130 | - | L S |
| `security remove` | Undo the security module from the state recorded before it was applied; packages stay installed. | `--dry-run` | `{ record }`; plano `{ dryRun, steps }`; execução `{ log, results }` | 2, 3, 10, 13 | - | L S |
| `about` | Show version, executable, runtime, platform and credits. | - | `{ bin, title, version, description, author, site, repository, license, executable, runtime, platform, system, pid, dataDir, credits }` | 2 | - | todas |
| `config list` | List every key with its effective value (file merged with defaults). | - | `{ file, exists, values }` | 2, 3, 6, 7 | - | todas |
| `config get` | Show the value of a key. | `<key>` | `{ key, value }` | 2, 3, 6, 7 | - | todas |
| `config set` | Write a value to settings.json, converting the type according to the schema. | `<key>`, `<value>` | `{ key, value, file, unknownKey }` | 2, 3, 6, 7 | - | todas |
| `config unset` | Remove a key from the file. The key falls back to its default, if any. | `<key>` | `{ key, removed }` | 2, 3, 6, 7 | - | todas |
| `config path` | Print the data directory and file paths. | - | `{ base, settings, credentials, masterKey }` | 2 | - | todas |
| `config schema` | List the known keys with type, default and description. | - | `{ keys[] }` | 2 | - | todas |
| `config export` | Write the selection and identity as an answers file for config import and auto --config. | `<file>` | `{ schemaVersion, edition, user, git, profile, only, timezone }` | 2 | - | todas |
| `config import` | Install the items and Git identity of an answers file exported from another machine. | `<file>`, `--dry-run`, `--confirm-security` | `{ dryRun, items, skipped, log, results, checks }` | 2, 3, 10, 11, 13 | - | todas |
| `credentials set` | Save or replace a credential. The value is read without echo or from stdin. | `<name>`, `--stdin` | `{ name, file, saved }` | 2, 3, 4, 6, 7, 130 | - | todas |
| `credentials get` | Show a masked credential. Use --reveal for the full value. | `<name>`, `--reveal` | `{ name, masked, length }`; com `--reveal`, `{ name, value }` | 2, 4, 6, 7, 130 | - | todas |
| `credentials list` | List saved names. Never shows values. | - | `{ count, names }` | 2, 4, 6, 7, 130 | - | todas |
| `credentials remove` | Remove a credential from the vault. | `<name>` | `{ name, removed }` | 2, 3, 4, 6, 7, 130 | - | todas |
| `credentials status` | Show file, master key source and number of credentials. | - | `{ file, exists, masterKeySource, count, names, masterKeyVariable, algorithm }` | 2 | - | todas |
| `credentials clear` | Delete credentials.json entirely. Keeps master.key. Asks for confirmation on a terminal. | `--yes` | `{ file, deleted }` | 2, 4, 6, 7, 130 | - | todas |
| `credentials rotate-key` | Re-encrypt the existing vault with a new master key and write master.key with mode 0600. | `--from-env` | `{ rotated, source }` | 2, 4, 6, 7, 130 | - | todas |
| `mcp` | Start the MCP server (stdio) with tools, resources and prompts for agents. | `--list` | com `--list`, `{ name, version, tools, resources, prompts }`; ao fechar, `{ closed }` | 2, 9 | - | todas |
| `mcp install` | Configure the SetupVibe MCP server in Claude Code, Codex and OpenCode, registered as `<bin> <edition> mcp`. | `--dry-run` | plano `{ dryRun, skipped, steps }`; execução `{ log, results }` | 2, 10, 11, 12 | - | todas |
| `docs` | Print the embedded documentation, whole or by topic. Same effect as --skill. | `<topic>`, `--lang <language>` | `{ topic, markdown }` | 2 | - | todas |
| `doctor` | Check the runtime, SetupVibe state, pending prerequisites, items and SetupVibe 1 leftovers; --fix applies the safe fixes. | `--fix`, `--repair-windows`, `--dry-run` | `{ ok, runtime, findings, applied }` | 2, 3, 10, 11 | - | todas |
| `completion` | Print a registry-generated completion script for bash, zsh, fish or PowerShell. | `<shell>` | `{ shell, script }` | 2 | - | todas |
| `swarm token` | Print the join token of this Swarm manager for workers or managers. | `<role>`, `--rotate` | `{ role, token }` | 2, 3 | - | S |
| `tailscale status` | Consulta o estado do dispositivo. | - | `{ installed, state, health, serve }` | 2, 3, 6 | - | R |
| `tailscale netcheck` | Verifica a conectividade com a tailnet. | - | relatório do `tailscale netcheck` | 2, 5 | - | R |
| `tailscale login` | Abre o pareamento com URL e QR no terminal. | - | `{ state, next }` | 2, 3, 6 | - | R |
| `tailscale serve list` | Lista as rotas publicadas. | - | `{ routes }` | 2, 3 | - | R |
| `tailscale serve add` | Encaminha uma rota privada a uma porta local. | `--path <rota>`, `--http`, `--port <porta>`, `--dry-run` | `{ url, path, proxy, enabled }`; com `--dry-run`, `{ argv }` | 2, 3, 7 | - | R |
| `tailscale serve remove` | Remove a rota indicada. | `--path <rota>`, `--http`, `--dry-run` | `{ url, path, enabled }`; com `--dry-run`, `{ argv }` | 2, 3, 7 | - | R |

Os grupos `shell`, `self`, `ssh`, `user`, `security`, `config`, `credentials`,
`swarm` e `tailscale` imprimem a ajuda e saem com 2 quando chamados sem
subcommand.

### Screens

| Screen | Função | Teclas |
| --- | --- | --- |
| `overview` (Home) | grade de cartões com o resumo de cada módulo e a faixa de próximo passo | setas ou `h` `j` `k` `l`, `Enter`, `1` a `7` (`8` com WSL ou QEMU, `1` a `5` na WSL), `u` |
| `inventory` | itens da edição por categoria, com status, marcação, filtro, plano e execução; no Windows, o segundo `i` confirma com `--allow-elevation` | `c`, `f`, `Tab`, `j` `k`, `h` `l`, `g`, `End`, `space`, `a`, `s`, `i`, `r` |
| `user` | contas Linux, pendências do checklist e estado do sudo | `↑` `↓`, `n`, `s`, `u` |
| `doctor` | verificações do runtime e achados do SetupVibe, com a correção de cada um; no macOS e no Windows, `f` pede duas teclas e roda com `--allow-elevation` | `f`, `u` |
| `logs` | execuções recentes e os eventos da selecionada | `j` `k` |
| `tailscale` | estado do cliente local, tailnet, máquinas, serve e saúde | `j` `k`, `n`, `u` |
| `machine` | CPU, memória, discos, rede e processos | `u` |
| `about` | versão, edição, atualização, sistema e idioma | nenhuma |
| `wsl` | distros do WSL 2: lista, detalhes, ações com plano, confirmação e resultado (edições `windows` e `wsl`) | `Tab`, `Enter`, `u`, `/` |
| `qemu` | máquinas QEMU da Omarchy, com os mesmos painéis | `Tab`, `Enter`, `u`, `/` |

Teclas globais: `Esc` ou `Backspace` voltam à Home, `L` troca o idioma, `T`
troca a paleta (`night`, `day`, `terminal`), `?` abre a ajuda e `q` ou
`Ctrl+C` encerram. O mouse espelha o teclado quando `tui.mouse` está ligado. A edição `wsl` não tem
`inventory`, `user` e `doctor`.

### MCP

As tools comuns seguem a árvore de commands da edição. Com o servidor iniciado
como `<bin> <edição> mcp`, a tool só é registrada quando a edição tem o command,
e o schema traz só os campos que ele aceita: 23 tools na Remote, na Windows e
na Omarchy, 22 na macOS, 20 na Linux e na Server e 17 na WSL. Sem edição no
início, todas são registradas e aceitam `edition`; a chamada que pede um command
ou um campo ausente na edição resolvida sai com 2.

| Tipo | Nome | Função | Efeito |
| --- | --- | --- | --- |
| tool | `about` | versão, executável, runtime, plataforma e créditos | `read` |
| tool | `exit_codes` | tabela de exit codes | `read` |
| tool | `skill` | documentação embutida, inteira ou por tópico | `read` |
| tool | `config_list` | todas as keys de `settings.json` com o valor efetivo | `read` |
| tool | `config_get` | valor de uma key | `read` |
| tool | `credentials_status` | nomes salvos e origem da chave mestra, sem valores | `read` |
| tool | `system` | sistema detectado, versão, arquitetura, WSL, headless, IP público e variante | `read` |
| tool | `list` | itens do inventário com o status nesta máquina | `read` |
| tool | `check` | confere os itens instalados contra as versões fixadas | `read` |
| tool | `install` | instala itens; simulação enquanto `dry_run` não for `false`; no Windows, `confirm: true` repassa `--allow-elevation` | `write` |
| tool | `remove` | remove itens; pede `confirm: true` fora da simulação | `write` |
| tool | `update` | atualiza os itens cuja versão fixada mudou; simulação por padrão | `write` |
| tool | `health` | só os achados do SetupVibe no doctor | `read` |
| tool | `doctor` | verificações do runtime e achados, com o comando que corrige cada um | `read` |
| tool | `report` | relatório em Markdown da máquina para uma issue, sem segredos | `read` |
| tool | `init` | confere os requisitos e instala os pré-requisitos; simulação por padrão; no macOS e no Windows, `confirm: true` repassa `--allow-elevation` | `write` |
| tool | `migrate` | leva uma máquina do SetupVibe 1 ao 2; pede `dry_run: false` e `confirm: true` | `write` |
| tool | `logs` | execuções recentes e os eventos de uma delas | `read` |
| tool | `tailscale` | cliente local do Tailscale: máquina, tailnet, peers, serve e saúde | `read` |
| tool | `machine` | sistema, CPU, memória, swap, discos, rede e processos | `read` |
| resource | `setupvibe://inventory` | inventário da edição em JSON | `read` |
| resource | `setupvibe://selection` | itens selecionados, com versão instalada e status | `read` |
| resource | `setupvibe://about` | identidade e runtime do binário | `read` |
| resource | `setupvibe://exit-codes` | tabela de exit codes | `read` |
| resource | `setupvibe://skill` | documentação completa em Markdown | `read` |
| resource | `setupvibe://skill/{topic}` | uma seção da documentação | `read` |
| tool | `remote_tailscale` | status, netcheck e Serve da Remote | `read` e `write` |
| tool | `wsl_distro` | operações de `distro` nas edições `windows` e `wsl` | `read` e `write` |
| tool | `omarchy_qemu` | `qemu` da Omarchy: host, mídia e máquinas | `read` e `write` |
| tool | `omarchy_pack` | pack Promovaweb da Omarchy | `read` e `write` |
| tool | `edition_skills` | skills do catálogo por agente e escopo | `read` e `write` |
| tool | `edition_ecosystem` | catálogo de CLIs e instalação de um deles | `read` e `write` |
| prompt | `operate` | orienta o agente a ler a documentação e executar uma tarefa pelo CLI | `read` |

### Settings

| Key | Tipo | Padrão | Função |
| --- | --- | --- | --- |
| `output.format` | `enum` (`text`, `json`) | `text` | Default CLI output format when --json is not given. |
| `output.colors` | `boolean` | `true` | Use ANSI colors in text output. NO_COLOR=1 always disables them. |
| `tui.initialTab` | `enum` (`overview`, `inventory`, `user`, `doctor`, `logs`, `tailscale`, `machine`, `about`, `wsl`, `qemu`) | `overview` | Tab opened when the TUI starts; overview is the Home tab. On WSL, only overview, logs, tailscale, machine, about and wsl. |
| `tui.language` | `enum` (`pt-BR`, `en`) | `pt-BR` | TUI language; the L key or the PT · EN switch in the header changes it. |
| `tui.icons` | `boolean` | `true` | Nerd Font icons in the TUI; false switches to plain symbols for terminals without a Nerd Font. |
| `tui.mouse` | `boolean` | `true` | Mouse in the TUI: click tabs, items, buttons and keys, scroll lists. Shift+drag still selects text. |
| `shell.agentAliases` | `boolean` | `true` | Write the agent aliases (cco, cxo, oco, cx, oc) that skip the permission prompts. Run shell apply after changing it. |
| `tui.theme` | `enum` (`night`, `day`, `terminal`) | `night` | TUI palette. `night` is the default modern unix palette. |
| `telemetry.enabled` | `boolean` | `false` | Reserved for derived projects. The skeleton sends nothing. |

## Specs

| ID | Título | Status |
| --- | --- | --- |
| [0001](specs/0001-binary-core-state.md) | Binário único sobre o Termfy, estado e detecção do sistema | done |
| [0002](specs/0002-inventory.md) | Inventário com versões fixadas | done |
| [0003](specs/0003-init-users-security.md) | Preparo da máquina: init, usuário de trabalho e módulo de segurança | done |
| [0004](specs/0004-auto.md) | Modo automático (auto) para máquinas headless e automação | done |
| [0005](specs/0005-inventory-commands.md) | Commands do inventário: install, remove, update e check | done |
| [0006](specs/0006-tests-ci-release.md) | Testes, CI e release assinada | done |
| [0007](specs/0007-tui.md) | TUI: Home em bento, Inventário, Usuários, Doctor, Logs e Sobre | done |
| [0008](specs/0008-mcp.md) | Servidor MCP e registro nos agentes | done |
| [0009](specs/0009-shell-environment.md) | Configuração do ambiente: shell, aliases, Starship e tmux | done |
| [0010](specs/0010-maintenance-commands.md) | Commands de manutenção: doctor, upgrade, report, config export e import, self uninstall, ssh copy-id e skill | done |
| [0011](specs/0011-windows-macos.md) | Windows nativo e macOS | done |
| [0012](specs/0012-setupvibe1-migration.md) | Compatibilidade e migração a partir do SetupVibe 1 | done |
| [0013](specs/0013-tailscale-machine-modules.md) | Módulos Tailscale e Máquina na TUI e no MCP | done |
| [0014](specs/0014-documentation-guide-ebook.md) | Documentação embutida, guia do usuário, ebook e prints | done |
| [0015](specs/0015-php-mise.md) | PHP compilado pelo mise | done |
| [0016](specs/0016-unified-binary-editions.md) | Binário único com edições e inventário próprio da Omarchy | done |
| [0017](specs/0017-remote-edition.md) | Edição Remote para Debian e Ubuntu | done |
| [0018](specs/0018-linux-accounts.md) | Gestão de contas Linux no CLI e na TUI | done |
| [0019](specs/0019-cli-contract.md) | Contrato do CLI: options obrigatórias, exit codes declarados e doctor --dry-run sem gravar | done |
| [0020](specs/0020-agents-parity.md) | Paridade entre Claude Code, Codex, Antigravity e OpenCode | done |
| [0021](specs/0021-clispec-adoption.md) | Adoção do CLISPEC.md e das specs do Termfy | done |
| [0022](specs/0022-php-gd-linux.md) | PHP no Linux com GD completo e memory_limit de desenvolvimento | done |
| [0023](specs/0023-native-editions-wsl-qemu-catalog.md) | Edições nativas, gestão de WSL e QEMU, packs e catálogo Promovaweb | in_progress |
| [0024](specs/0024-mise-install-ci.md) | Instalação do mise estável na CI da v2 | done |
| [0025](specs/0025-documentation-seven-editions-coverage.md) | Documentação oficial das sete edições, cobertura de 100% e skill de manutenção | done |
| [0026](specs/0026-linux-edition-replaces-desktop.md) | Edição `linux` no lugar da `desktop` | in_progress |

## Notes

- 2026-12-05: o SetupVibe adota o mecanismo de `CLISPEC.md` e `specs/` do
  Termfy por pedido do Luiz. Purpose, Audiences e Out of scope foram escritos
  a partir do `README.md`, do `V2.md` e do documento "SetupVibe 2" do ClickUp,
  sem entrevista; o Luiz ainda precisa conferir as três seções.
- 2026-12-05: as specs 0001 a 0020 foram escritas de forma retroativa, uma por
  capacidade entregue entre a `v2.0.0-dev.2` e a `v2.0.0-dev.40`, para servir
  de documentação e de registro do progresso. As linhas de fechamento abaixo
  levam a data da última versão de cada entrega.
- 2026-12-05: a tabela de Commands ganhou a coluna Edições, que o contrato do
  Termfy não tem, porque o binário reúne sete edições com commands próprios.
- 2026-12-05: nenhum command lê o cofre com `getCredential()`, então a
  subseção Credentials fica omitida. O cofre e os commands `credentials`
  vêm do núcleo do Termfy.
- 2026-12-05: as skills `termfy-clispec` e `termfy-spec` citam os caminhos do
  starter kit. O mapa para os caminhos do SetupVibe está na seção Specs do
  [V2.md](V2.md).
- 2026-12-05: divergência a tratar em spec própria: as descrições dos commands
  `tailscale` da edição Remote estão em português no registry, e a regra do
  repositório pede texto de CLI em inglês.
- 2026-11-12: spec 0001 (Binário único sobre o Termfy, estado e detecção do sistema) closed.
- 2026-11-22: spec 0002 (Inventário com versões fixadas) closed.
- 2026-11-12: spec 0003 (Preparo da máquina: init, usuário de trabalho e módulo de segurança) closed.
- 2026-11-12: spec 0004 (Modo automático (auto) para máquinas headless e automação) closed.
- 2026-11-13: spec 0005 (Commands do inventário: install, remove, update e check) closed.
- 2026-11-23: spec 0006 (Testes, CI e release assinada) closed.
- 2026-11-13: spec 0007 (TUI: Home em bento, Inventário, Usuários, Doctor, Logs e Sobre) closed.
- 2026-11-13: spec 0008 (Servidor MCP e registro nos agentes) closed.
- 2026-11-23: spec 0009 (Configuração do ambiente: shell, aliases, Starship e tmux) closed.
- 2026-11-13: spec 0010 (Commands de manutenção: doctor, upgrade, report, config export e import, self uninstall, ssh copy-id e skill) closed.
- 2026-11-23: spec 0011 (Windows nativo e macOS) closed.
- 2026-11-21: spec 0012 (Compatibilidade e migração a partir do SetupVibe 1) closed.
- 2026-11-13: spec 0013 (Módulos Tailscale e Máquina na TUI e no MCP) closed.
- 2026-12-01: spec 0014 (Documentação embutida, guia do usuário, ebook e prints) closed.
- 2026-11-21: spec 0015 (PHP compilado pelo mise) closed.
- 2026-11-23: spec 0016 (Binário único com edições e inventário próprio da Omarchy) closed.
- 2026-11-30: spec 0017 (Edição Remote para Debian e Ubuntu) closed.
- 2026-12-01: spec 0018 (Gestão de contas Linux no CLI e na TUI) closed.
- 2026-12-02: spec 0019 (Contrato do CLI: options obrigatórias, exit codes declarados e doctor --dry-run sem gravar) closed.
- 2026-12-05: spec 0020 (Paridade entre Claude Code, Codex, Antigravity e OpenCode) closed.
- 2026-12-05: spec 0021 (Adoção do CLISPEC.md e das specs do Termfy) closed.
- 2026-12-05: spec 0022 (PHP no Linux com GD completo e memory_limit de desenvolvimento) closed.
- 2026-12-05: spec 0024 (Instalação do mise estável na CI da v2) closed.
- 2026-12-06: a spec 0023 entra em lotes. As edições `macos`, `windows` e `wsl` estão no registro desde a v2.0.0-dev.45; a coluna Edições lista onde cada command novo aparece, e `todas` nas linhas antigas vale para as edições que têm a capacidade do command.
- 2026-12-06: as seis tools por edição escrevem só com `dry_run: false` e `confirm: true`, e não são registradas com `desktop` ou `server`.
- 2026-12-06: a documentação oficial segue a skill `setupvibe-docs`; `bun run docs:coverage` exige 100% nas sete edições (spec 0025).
- 2026-12-06: a edição `desktop` sai e a `linux` entra, para Linux com interface gráfica (Debian, Ubuntu, Linux Mint e Zorin), com a árvore de commands que a `desktop` tinha no Linux; `desktop` deixa de ser aceita como edição e `setupvibe edition` perde o campo `successor`. As letras das edições passam a R, M, W, WS, O, L e S, e a coluna Edições de `migrate`, `skill` e `security` segue o registro de hoje (spec 0026).
- 2026-12-06: a spec 0027 corrige os defeitos herdados nas edições nativas. As tools do MCP seguem os commands e os campos de cada edição, `init` e `install` ganham `confirm` onde há elevação, `mcp install` grava a edição ativa, a TUI da WSL fica com cinco módulos e `tui.initialTab` restrito, `--yes` sai do kit nativo, `list --check` sai do Windows, as options de conta e de Swarm saem do `auto` da macOS, `auto --skip-network-check` fica pública, os exit codes 11 e 12 da verificação de início passam a ser declarados e o `self uninstall` do Windows remove a pasta de instalação.
