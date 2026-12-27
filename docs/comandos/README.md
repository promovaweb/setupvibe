# Comandos do SetupVibe 2

A linha de comando segue a gramática `setupvibe [edição] <command> [subcommand] [argumentos] [options]`. A edição define quais commands existem e o que cada um faz. As options globais (`--help`, `--version`, `--json`, `--skill [topic]`, `--opencli`, `--no-color` e `--service` nas edições com serviço) valem em qualquer posição. Para a explicação completa da gramática e da disponibilidade resumida, veja o [mapa de commands](../comandos.md).

## Índice por grupo

<!-- setupvibe:catalog:start -->

Legenda das edições: `R` = Remote, `M` = macOS, `W` = Windows, `WS` = WSL, `O` = Omarchy, `L` = Linux, `S` = Server. Cada sigla abre a seção do command na referência da edição; `–` indica que o command não existe naquela edição.

### `edition`

| Command | Descrição | R | M | W | WS | O | L | S |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `edition` | Show the edition saved for this user. | [R](../../remote/docs/cli.md#edition) | [M](../../platforms/macos/docs/cli.md#setupvibe-edition) | [W](../../platforms/windows/docs/cli.md#setupvibe-edition) | [WS](../../platforms/wsl/docs/cli.md#setupvibe-edition) | [O](../../omarchy/docs/cli.md#setupvibe-edition) | [L](../../linux/docs/cli.md#setupvibe-edition) | [S](../../server/docs/cli.md#setupvibe-edition) |
| `edition set` | Show what changes and save the default edition for this user. | [R](../../remote/docs/cli.md#edition-set) | [M](../../platforms/macos/docs/cli.md#setupvibe-edition-set) | [W](../../platforms/windows/docs/cli.md#setupvibe-edition-set) | [WS](../../platforms/wsl/docs/cli.md#setupvibe-edition-set) | [O](../../omarchy/docs/cli.md#setupvibe-edition-set) | [L](../../linux/docs/cli.md#setupvibe-edition-set) | [S](../../server/docs/cli.md#setupvibe-edition-set) |

### `tui`

| Command | Descrição | R | M | W | WS | O | L | S |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `tui` | Open the terminal interface: the Home with one card per module (Inventory, User, Doctor, Logs, Tailscale, Machine, About, Proxmox, Docker, Service). Requires a TTY. | [R](../../remote/docs/cli.md#tui) | [M](../../platforms/macos/docs/cli.md#bin-tui) | [W](../../platforms/windows/docs/cli.md#bin-tui) | [WS](../../platforms/wsl/docs/cli.md#bin-tui) | [O](../../omarchy/docs/cli.md#bin-tui) | [L](../../linux/docs/cli.md#bin-tui) | [S](../../server/docs/cli.md#bin-tui) |

### `system`

| Command | Descrição | R | M | W | WS | O | L | S |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `system` | Show the detected system, machine variant and update status. | [R](../../remote/docs/cli.md#system) | [M](../../platforms/macos/docs/cli.md#bin-system) | [W](../../platforms/windows/docs/cli.md#bin-system) | [WS](../../platforms/wsl/docs/cli.md#bin-system) | [O](../../omarchy/docs/cli.md#bin-system) | [L](../../linux/docs/cli.md#bin-system) | [S](../../server/docs/cli.md#bin-system) |

### `init`

| Command | Descrição | R | M | W | WS | O | L | S |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `init` | Prepare the Remote base on headless Debian or Ubuntu. | [R](../../remote/docs/cli.md#init) | [M](../../platforms/macos/docs/cli.md#bin-init) | [W](../../platforms/windows/docs/cli.md#bin-init) | [WS](../../platforms/wsl/docs/cli.md#bin-init) | [O](../../omarchy/docs/cli.md#bin-init) | [L](../../linux/docs/cli.md#bin-init) | [S](../../server/docs/cli.md#bin-init) |

### `auto`

| Command | Descrição | R | M | W | WS | O | L | S |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `auto` | Install the inventory, with unattended operation on headless machines. | [R](../../remote/docs/cli.md#auto) | [M](../../platforms/macos/docs/cli.md#bin-auto) | [W](../../platforms/windows/docs/cli.md#bin-auto) | – | [O](../../omarchy/docs/cli.md#bin-auto) | [L](../../linux/docs/cli.md#bin-auto) | [S](../../server/docs/cli.md#bin-auto) |

### `tailscale`

| Command | Descrição | R | M | W | WS | O | L | S |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `tailscale` | Tailnet connection, private services, Funnel and node settings. | [R](../../remote/docs/cli.md#tailscale) | – | – | – | [O](../../omarchy/docs/cli.md#bin-tailscale) | [L](../../linux/docs/cli.md#bin-tailscale) | [S](../../server/docs/cli.md#bin-tailscale) |
| `tailscale status` | Consulta o estado do dispositivo. | [R](../../remote/docs/cli.md#tailscale-status) | – | – | – | [O](../../omarchy/docs/cli.md#bin-tailscale-status) | [L](../../linux/docs/cli.md#bin-tailscale-status) | [S](../../server/docs/cli.md#bin-tailscale-status) |
| `tailscale netcheck` | Verifica a conectividade com a tailnet. | [R](../../remote/docs/cli.md#tailscale-netcheck) | – | – | – | [O](../../omarchy/docs/cli.md#bin-tailscale-netcheck) | [L](../../linux/docs/cli.md#bin-tailscale-netcheck) | [S](../../server/docs/cli.md#bin-tailscale-netcheck) |
| `tailscale login` | Abre o pareamento com URL e QR no terminal. | [R](../../remote/docs/cli.md#tailscale-login) | – | – | – | [O](../../omarchy/docs/cli.md#bin-tailscale-login) | [L](../../linux/docs/cli.md#bin-tailscale-login) | [S](../../server/docs/cli.md#bin-tailscale-login) |
| `tailscale serve` | Publica serviços locais dentro da tailnet com Tailscale Serve. | [R](../../remote/docs/cli.md#tailscale-serve) | – | – | – | [O](../../omarchy/docs/cli.md#bin-tailscale-serve) | [L](../../linux/docs/cli.md#bin-tailscale-serve) | [S](../../server/docs/cli.md#bin-tailscale-serve) |
| `tailscale serve list` | Lista os serviços publicados. | [R](../../remote/docs/cli.md#tailscale-serve-list) | – | – | – | [O](../../omarchy/docs/cli.md#bin-tailscale-serve-list) | [L](../../linux/docs/cli.md#bin-tailscale-serve-list) | [S](../../server/docs/cli.md#bin-tailscale-serve-list) |
| `tailscale serve add` | Publica uma porta local num endereço da tailnet. | [R](../../remote/docs/cli.md#tailscale-serve-add) | – | – | – | [O](../../omarchy/docs/cli.md#bin-tailscale-serve-add) | [L](../../linux/docs/cli.md#bin-tailscale-serve-add) | [S](../../server/docs/cli.md#bin-tailscale-serve-add) |
| `tailscale serve remove` | Deixa de publicar o endereço indicado. | [R](../../remote/docs/cli.md#tailscale-serve-remove) | – | – | – | [O](../../omarchy/docs/cli.md#bin-tailscale-serve-remove) | [L](../../linux/docs/cli.md#bin-tailscale-serve-remove) | [S](../../server/docs/cli.md#bin-tailscale-serve-remove) |
| `tailscale funnel` | Abre um endereço publicado para a internet com Tailscale Funnel. | [R](../../remote/docs/cli.md#tailscale-funnel) | – | – | – | [O](../../omarchy/docs/cli.md#bin-tailscale-funnel) | [L](../../linux/docs/cli.md#bin-tailscale-funnel) | [S](../../server/docs/cli.md#bin-tailscale-funnel) |
| `tailscale funnel list` | Mostra se a tailnet permite o Funnel e quais endereços estão abertos. | [R](../../remote/docs/cli.md#tailscale-funnel-list) | – | – | – | [O](../../omarchy/docs/cli.md#bin-tailscale-funnel-list) | [L](../../linux/docs/cli.md#bin-tailscale-funnel-list) | [S](../../server/docs/cli.md#bin-tailscale-funnel-list) |
| `tailscale funnel on` | Abre um endereço HTTPS publicado para qualquer pessoa na internet. | [R](../../remote/docs/cli.md#tailscale-funnel-on) | – | – | – | [O](../../omarchy/docs/cli.md#bin-tailscale-funnel-on) | [L](../../linux/docs/cli.md#bin-tailscale-funnel-on) | [S](../../server/docs/cli.md#bin-tailscale-funnel-on) |
| `tailscale funnel off` | Fecha o endereço para a internet e mantém o serviço na tailnet. | [R](../../remote/docs/cli.md#tailscale-funnel-off) | – | – | – | [O](../../omarchy/docs/cli.md#bin-tailscale-funnel-off) | [L](../../linux/docs/cli.md#bin-tailscale-funnel-off) | [S](../../server/docs/cli.md#bin-tailscale-funnel-off) |
| `tailscale panel` | Publica o painel do SetupVibe pelo nome da máquina na tailnet com Tailscale Serve (spec 0054). | [R](../../remote/docs/cli.md#tailscale-panel) | – | – | – | [O](../../omarchy/docs/cli.md#bin-tailscale-panel) | [L](../../linux/docs/cli.md#bin-tailscale-panel) | [S](../../server/docs/cli.md#bin-tailscale-panel) |
| `tailscale panel status` | Mostra se o painel está publicado, o endereço, o destino local e o que impede ligar. | [R](../../remote/docs/cli.md#tailscale-panel-status) | – | – | – | [O](../../omarchy/docs/cli.md#bin-tailscale-panel-status) | [L](../../linux/docs/cli.md#bin-tailscale-panel-status) | [S](../../server/docs/cli.md#bin-tailscale-panel-status) |
| `tailscale panel on` | Publica o painel em HTTPS 443 dentro da tailnet, sem Funnel; corrige a porta quando ela mudou. | [R](../../remote/docs/cli.md#tailscale-panel-on) | – | – | – | [O](../../omarchy/docs/cli.md#bin-tailscale-panel-on) | [L](../../linux/docs/cli.md#bin-tailscale-panel-on) | [S](../../server/docs/cli.md#bin-tailscale-panel-on) |
| `tailscale panel off` | Deixa de publicar o painel e mantém os outros endereços do Serve. | [R](../../remote/docs/cli.md#tailscale-panel-off) | – | – | – | [O](../../omarchy/docs/cli.md#bin-tailscale-panel-off) | [L](../../linux/docs/cli.md#bin-tailscale-panel-off) | [S](../../server/docs/cli.md#bin-tailscale-panel-off) |
| `tailscale prefs` | Mostra as configurações do nó, sem chaves nem segredos. | [R](../../remote/docs/cli.md#tailscale-prefs) | – | – | – | [O](../../omarchy/docs/cli.md#bin-tailscale-prefs) | [L](../../linux/docs/cli.md#bin-tailscale-prefs) | [S](../../server/docs/cli.md#bin-tailscale-prefs) |
| `tailscale set` | Muda configurações do nó com tailscale set, com antes e depois. | [R](../../remote/docs/cli.md#tailscale-set) | – | – | – | [O](../../omarchy/docs/cli.md#bin-tailscale-set) | [L](../../linux/docs/cli.md#bin-tailscale-set) | [S](../../server/docs/cli.md#bin-tailscale-set) |
| `tailscale up` | Conecta esta máquina à tailnet com as configurações salvas. | [R](../../remote/docs/cli.md#tailscale-up) | – | – | – | [O](../../omarchy/docs/cli.md#bin-tailscale-up) | [L](../../linux/docs/cli.md#bin-tailscale-up) | [S](../../server/docs/cli.md#bin-tailscale-up) |
| `tailscale down` | Desconecta esta máquina da tailnet sem sair da conta. | [R](../../remote/docs/cli.md#tailscale-down) | – | – | – | [O](../../omarchy/docs/cli.md#bin-tailscale-down) | [L](../../linux/docs/cli.md#bin-tailscale-down) | [S](../../server/docs/cli.md#bin-tailscale-down) |
| `tailscale logout` | Sai da tailnet; a máquina precisa de um novo login. | [R](../../remote/docs/cli.md#tailscale-logout) | – | – | – | [O](../../omarchy/docs/cli.md#bin-tailscale-logout) | [L](../../linux/docs/cli.md#bin-tailscale-logout) | [S](../../server/docs/cli.md#bin-tailscale-logout) |

### `list`

| Command | Descrição | R | M | W | WS | O | L | S |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `list` | Show the inventory with the status of each item on this system. | [R](../../remote/docs/cli.md#list) | [M](../../platforms/macos/docs/cli.md#bin-list) | [W](../../platforms/windows/docs/cli.md#bin-list) | [WS](../../platforms/wsl/docs/cli.md#bin-list) | [O](../../omarchy/docs/cli.md#bin-list) | [L](../../linux/docs/cli.md#bin-list) | [S](../../server/docs/cli.md#bin-list) |

### `show`

| Command | Descrição | R | M | W | WS | O | L | S |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `show` | Show the sheet of one inventory item: long description, versions, install date, program, links, relations and bundles. | [R](../../remote/docs/cli.md#show) | [M](../../platforms/macos/docs/cli.md#bin-show) | [W](../../platforms/windows/docs/cli.md#bin-show) | – | [O](../../omarchy/docs/cli.md#bin-show) | [L](../../linux/docs/cli.md#bin-show) | [S](../../server/docs/cli.md#bin-show) |

### `install`

| Command | Descrição | R | M | W | WS | O | L | S |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `install` | Install inventory items, or an app outside the inventory with --external. | [R](../../remote/docs/cli.md#install) | [M](../../platforms/macos/docs/cli.md#bin-install) | [W](../../platforms/windows/docs/cli.md#bin-install) | – | [O](../../omarchy/docs/cli.md#bin-install) | [L](../../linux/docs/cli.md#bin-install) | [S](../../server/docs/cli.md#bin-install) |

### `remove`

| Command | Descrição | R | M | W | WS | O | L | S |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `remove` | Remove inventory items, or an app installed with install --external. | [R](../../remote/docs/cli.md#remove) | [M](../../platforms/macos/docs/cli.md#bin-remove) | [W](../../platforms/windows/docs/cli.md#bin-remove) | – | [O](../../omarchy/docs/cli.md#bin-remove) | [L](../../linux/docs/cli.md#bin-remove) | [S](../../server/docs/cli.md#bin-remove) |

### `update`

| Command | Descrição | R | M | W | WS | O | L | S |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `update` | Update the selected items whose pinned version changed in this SetupVibe's inventory. | [R](../../remote/docs/cli.md#update) | [M](../../platforms/macos/docs/cli.md#bin-update) | [W](../../platforms/windows/docs/cli.md#bin-update) | – | [O](../../omarchy/docs/cli.md#bin-update) | [L](../../linux/docs/cli.md#bin-update) | [S](../../server/docs/cli.md#bin-update) |

### `check`

| Command | Descrição | R | M | W | WS | O | L | S |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `check` | Verify that the selected inventory items are installed with the pinned versions. | [R](../../remote/docs/cli.md#check) | [M](../../platforms/macos/docs/cli.md#bin-check) | [W](../../platforms/windows/docs/cli.md#bin-check) | [WS](../../platforms/wsl/docs/cli.md#bin-check) | [O](../../omarchy/docs/cli.md#bin-check) | [L](../../linux/docs/cli.md#bin-check) | [S](../../server/docs/cli.md#bin-check) |

### `bundle`

| Command | Descrição | R | M | W | WS | O | L | S |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `bundle` | Install bundles: named groups of inventory items, such as base, laravel or ai. | [R](../../remote/docs/cli.md#bundle) | [M](../../platforms/macos/docs/cli.md#bin-bundle) | – | – | [O](../../omarchy/docs/cli.md#bin-bundle) | [L](../../linux/docs/cli.md#bin-bundle) | [S](../../server/docs/cli.md#bin-bundle) |
| `bundle list` | Show the install bundles of this edition with the progress of each one. | [R](../../remote/docs/cli.md#bundle-list) | [M](../../platforms/macos/docs/cli.md#bin-bundle-list) | – | – | [O](../../omarchy/docs/cli.md#bin-bundle-list) | [L](../../linux/docs/cli.md#bin-bundle-list) | [S](../../server/docs/cli.md#bin-bundle-list) |
| `bundle show` | Show the items of one bundle, in order, with the status of each one. | [R](../../remote/docs/cli.md#bundle-show) | [M](../../platforms/macos/docs/cli.md#bin-bundle-show) | – | – | [O](../../omarchy/docs/cli.md#bin-bundle-show) | [L](../../linux/docs/cli.md#bin-bundle-show) | [S](../../server/docs/cli.md#bin-bundle-show) |
| `bundle install` | Install the items of a bundle that are still missing, through the inventory install. | [R](../../remote/docs/cli.md#bundle-install) | [M](../../platforms/macos/docs/cli.md#bin-bundle-install) | – | – | [O](../../omarchy/docs/cli.md#bin-bundle-install) | [L](../../linux/docs/cli.md#bin-bundle-install) | [S](../../server/docs/cli.md#bin-bundle-install) |

### `languages`

| Command | Descrição | R | M | W | WS | O | L | S |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `languages` | Choose the version of the languages installed by mise (Node.js, Python, Go, Ruby, PHP, Rust, .NET...). | [R](../../remote/docs/cli.md#languages) | [M](../../platforms/macos/docs/cli.md#bin-languages) | – | – | [O](../../omarchy/docs/cli.md#bin-languages) | [L](../../linux/docs/cli.md#bin-languages) | [S](../../server/docs/cli.md#bin-languages) |
| `languages list` | Show each language installed by mise with its version choice, the recommended version and the version this machine has or will get. | [R](../../remote/docs/cli.md#languages-list) | [M](../../platforms/macos/docs/cli.md#bin-languages-list) | – | – | [O](../../omarchy/docs/cli.md#bin-languages-list) | [L](../../linux/docs/cli.md#bin-languages-list) | [S](../../server/docs/cli.md#bin-languages-list) |
| `languages versions` | Show the stable lines mise knows for one language, newest first, each with its newest patch. | [R](../../remote/docs/cli.md#languages-versions) | [M](../../platforms/macos/docs/cli.md#bin-languages-versions) | – | – | [O](../../omarchy/docs/cli.md#bin-languages-versions) | [L](../../linux/docs/cli.md#bin-languages-versions) | [S](../../server/docs/cli.md#bin-languages-versions) |
| `languages set` | Choose the version of one language: recommended, latest, one line or one exact version. Installs nothing; install or update brings it. | [R](../../remote/docs/cli.md#languages-set) | [M](../../platforms/macos/docs/cli.md#bin-languages-set) | – | – | [O](../../omarchy/docs/cli.md#bin-languages-set) | [L](../../linux/docs/cli.md#bin-languages-set) | [S](../../server/docs/cli.md#bin-languages-set) |

### `shell`

| Command | Descrição | R | M | W | WS | O | L | S |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `shell` | Apply or remove the SetupVibe shell configuration. | [R](../../remote/docs/cli.md#shell) | [M](../../platforms/macos/docs/cli.md#bin-shell) | – | – | [O](../../omarchy/docs/cli.md#bin-shell) | [L](../../linux/docs/cli.md#bin-shell) | [S](../../server/docs/cli.md#bin-shell) |
| `shell apply` | Write the SetupVibe shell block, aliases, Starship preset and tmux settings. | [R](../../remote/docs/cli.md#shell-apply) | [M](../../platforms/macos/docs/cli.md#bin-shell-apply) | – | – | [O](../../omarchy/docs/cli.md#bin-shell-apply) | [L](../../linux/docs/cli.md#bin-shell-apply) | [S](../../server/docs/cli.md#bin-shell-apply) |
| `shell remove` | Remove the SetupVibe blocks from ~/.zshrc, ~/.bashrc and ~/.tmux.conf, keeping everything else. | [R](../../remote/docs/cli.md#shell-remove) | [M](../../platforms/macos/docs/cli.md#bin-shell-remove) | – | – | [O](../../omarchy/docs/cli.md#bin-shell-remove) | [L](../../linux/docs/cli.md#bin-shell-remove) | [S](../../server/docs/cli.md#bin-shell-remove) |

### `migrate`

| Command | Descrição | R | M | W | WS | O | L | S |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `migrate` | Move a machine set up by SetupVibe 1 to SetupVibe 2, keeping your settings. | [R](../../remote/docs/cli.md#migrate) | [M](../../platforms/macos/docs/cli.md#bin-migrate) | [W](../../platforms/windows/docs/cli.md#bin-migrate) | – | – | [L](../../linux/docs/cli.md#bin-migrate) | [S](../../server/docs/cli.md#bin-migrate) |

### `upgrade`

| Command | Descrição | R | M | W | WS | O | L | S |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `upgrade` | Replace this binary with the newest release from the root SEMVER file on v2 (falling back to version.json), verified against SHA256SUMS and, when cosign is installed, its Sigstore signature. | [R](../../remote/docs/cli.md#upgrade) | [M](../../platforms/macos/docs/cli.md#bin-upgrade) | [W](../../platforms/windows/docs/cli.md#bin-upgrade) | [WS](../../platforms/wsl/docs/cli.md#bin-upgrade) | [O](../../omarchy/docs/cli.md#bin-upgrade) | [L](../../linux/docs/cli.md#bin-upgrade) | [S](../../server/docs/cli.md#bin-upgrade) |

### `skill`

| Command | Descrição | R | M | W | WS | O | L | S |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `skill` | Manage skills by agent and scope. Use -- to forward arguments to Vercel Skills. | [R](../../remote/docs/cli.md#skill) | [M](../../platforms/macos/docs/cli.md#bin-skill) | [W](../../platforms/windows/docs/cli.md#bin-skill) | – | [O](../../omarchy/docs/cli.md#bin-skill) | [L](../../linux/docs/cli.md#bin-skill) | [S](../../server/docs/cli.md#bin-skill) |
| `skill list` | List catalog skills, revisions and destinations. | [R](../../remote/docs/cli.md#skill-list) | [M](../../platforms/macos/docs/cli.md#bin-skill-list) | [W](../../platforms/windows/docs/cli.md#bin-skill-list) | – | [O](../../omarchy/docs/cli.md#bin-skill-list) | – | – |
| `skill install` | Install a catalog skill or group. | [R](../../remote/docs/cli.md#skill-install) | [M](../../platforms/macos/docs/cli.md#bin-skill-install) | [W](../../platforms/windows/docs/cli.md#bin-skill-install) | – | [O](../../omarchy/docs/cli.md#bin-skill-install) | – | – |
| `skill update` | Update managed skills in the selected scope. | [R](../../remote/docs/cli.md#skill-update) | [M](../../platforms/macos/docs/cli.md#bin-skill-update) | [W](../../platforms/windows/docs/cli.md#bin-skill-update) | – | [O](../../omarchy/docs/cli.md#bin-skill-update) | – | – |
| `skill remove` | Remove the managed skill or group. | [R](../../remote/docs/cli.md#skill-remove) | [M](../../platforms/macos/docs/cli.md#bin-skill-remove) | [W](../../platforms/windows/docs/cli.md#bin-skill-remove) | – | [O](../../omarchy/docs/cli.md#bin-skill-remove) | – | – |

### `report`

| Command | Descrição | R | M | W | WS | O | L | S |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `report` | Print a Markdown report of this machine for a GitHub issue, without secrets. | [R](../../remote/docs/cli.md#report) | [M](../../platforms/macos/docs/cli.md#bin-report) | [W](../../platforms/windows/docs/cli.md#bin-report) | [WS](../../platforms/wsl/docs/cli.md#bin-report) | [O](../../omarchy/docs/cli.md#bin-report) | [L](../../linux/docs/cli.md#bin-report) | [S](../../server/docs/cli.md#bin-report) |

### `self`

| Command | Descrição | R | M | W | WS | O | L | S |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `self` | Manage the SetupVibe installation itself. | [R](../../remote/docs/cli.md#self) | [M](../../platforms/macos/docs/cli.md#bin-self) | [W](../../platforms/windows/docs/cli.md#bin-self) | – | [O](../../omarchy/docs/cli.md#bin-self) | [L](../../linux/docs/cli.md#bin-self) | [S](../../server/docs/cli.md#bin-self) |
| `self uninstall` | Remove SetupVibe: shell blocks, its sudo rule, the binary and its state; backups and Portainer data stay. --items also removes the user-space items. | [R](../../remote/docs/cli.md#self-uninstall) | [M](../../platforms/macos/docs/cli.md#bin-self-uninstall) | [W](../../platforms/windows/docs/cli.md#bin-self-uninstall) | – | [O](../../omarchy/docs/cli.md#bin-self-uninstall) | [L](../../linux/docs/cli.md#bin-self-uninstall) | [S](../../server/docs/cli.md#bin-self-uninstall) |

### `ssh`

| Command | Descrição | R | M | W | WS | O | L | S |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `ssh` | SSH helpers. | [R](../../remote/docs/cli.md#ssh) | [M](../../platforms/macos/docs/cli.md#bin-ssh) | [W](../../platforms/windows/docs/cli.md#bin-ssh) | – | [O](../../omarchy/docs/cli.md#bin-ssh) | [L](../../linux/docs/cli.md#bin-ssh) | [S](../../server/docs/cli.md#bin-ssh) |
| `ssh copy-id` | Install your SSH public key on a remote server, once, with safe file modes. | [R](../../remote/docs/cli.md#ssh-copy-id) | [M](../../platforms/macos/docs/cli.md#bin-ssh-copy-id) | [W](../../platforms/windows/docs/cli.md#bin-ssh-copy-id) | – | [O](../../omarchy/docs/cli.md#bin-ssh-copy-id) | [L](../../linux/docs/cli.md#bin-ssh-copy-id) | [S](../../server/docs/cli.md#bin-ssh-copy-id) |
| `ssh key` | Manage the local keys. | – | [M](../../platforms/macos/docs/cli.md#bin-ssh-key) | [W](../../platforms/windows/docs/cli.md#bin-ssh-key) | – | – | – | – |
| `ssh key list` | List public keys and their SHA-256 fingerprints. | – | [M](../../platforms/macos/docs/cli.md#bin-ssh-key-list) | [W](../../platforms/windows/docs/cli.md#bin-ssh-key-list) | – | – | – | – |
| `ssh key create` | Create an Ed25519 pair with a name of your choice. | – | [M](../../platforms/macos/docs/cli.md#bin-ssh-key-create) | [W](../../platforms/windows/docs/cli.md#bin-ssh-key-create) | – | – | – | – |
| `ssh test` | Test a key-based connection without asking for a password. | – | [M](../../platforms/macos/docs/cli.md#bin-ssh-test) | [W](../../platforms/windows/docs/cli.md#bin-ssh-test) | – | – | – | – |

### `user`

| Command | Descrição | R | M | W | WS | O | L | S |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `user` | List Linux accounts, create users and manage sudo. | [R](../../remote/docs/cli.md#user) | – | – | – | [O](../../omarchy/docs/cli.md#bin-user) | [L](../../linux/docs/cli.md#bin-user) | [S](../../server/docs/cli.md#bin-user) |
| `user list` | List Linux accounts from NSS or inspect one account by name. | [R](../../remote/docs/cli.md#user-list) | – | – | – | [O](../../omarchy/docs/cli.md#bin-user-list) | [L](../../linux/docs/cli.md#bin-user-list) | [S](../../server/docs/cli.md#bin-user-list) |
| `user create` | Create a Linux account, optionally with sudo or an SSH public key. | [R](../../remote/docs/cli.md#user-create) | – | – | – | [O](../../omarchy/docs/cli.md#bin-user-create) | [L](../../linux/docs/cli.md#bin-user-create) | [S](../../server/docs/cli.md#bin-user-create) |
| `user sudo` | Grant an existing Linux account sudo, with or without a password. | [R](../../remote/docs/cli.md#user-sudo) | – | – | – | [O](../../omarchy/docs/cli.md#bin-user-sudo) | [L](../../linux/docs/cli.md#bin-user-sudo) | [S](../../server/docs/cli.md#bin-user-sudo) |
| `user nopasswd` | Add or remove the SetupVibe passwordless sudo rule. | [R](../../remote/docs/cli.md#user-nopasswd) | – | – | – | [O](../../omarchy/docs/cli.md#bin-user-nopasswd) | [L](../../linux/docs/cli.md#bin-user-nopasswd) | [S](../../server/docs/cli.md#bin-user-nopasswd) |

### `service`

| Command | Descrição | R | M | W | WS | O | L | S |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `service` | Run, install and inspect the SetupVibe service (HTTP, statistics and web interface). | [R](../../remote/docs/cli.md#service) | – | – | – | [O](../../omarchy/docs/cli.md#bin-service) | [L](../../linux/docs/cli.md#bin-service) | [S](../../server/docs/cli.md#bin-service) |
| `service run` | Run the service in the foreground: HTTP server, statistics collector and database. | [R](../../remote/docs/cli.md#service-run) | – | – | – | [O](../../omarchy/docs/cli.md#bin-service-run) | [L](../../linux/docs/cli.md#bin-service-run) | [S](../../server/docs/cli.md#bin-service-run) |
| `service install` | Install the systemd unit setupvibe.service, enable it at boot and start it. | [R](../../remote/docs/cli.md#service-install) | – | – | – | [O](../../omarchy/docs/cli.md#bin-service-install) | [L](../../linux/docs/cli.md#bin-service-install) | [S](../../server/docs/cli.md#bin-service-install) |
| `service uninstall` | Stop and remove the systemd unit; service.db and the account data stay. | [R](../../remote/docs/cli.md#service-uninstall) | – | – | – | [O](../../omarchy/docs/cli.md#bin-service-uninstall) | [L](../../linux/docs/cli.md#bin-service-uninstall) | [S](../../server/docs/cli.md#bin-service-uninstall) |
| `service status` | Show the unit, the address, the last collection, each source and the database. | [R](../../remote/docs/cli.md#service-status) | – | – | – | [O](../../omarchy/docs/cli.md#bin-service-status) | [L](../../linux/docs/cli.md#bin-service-status) | [S](../../server/docs/cli.md#bin-service-status) |
| `service url` | List the addresses to open the service: the Panel in the tailnet when Tailscale Serve publishes it, one per useful interface, marking Tailscale, plus the API screen and the OpenAPI document. | [R](../../remote/docs/cli.md#service-url) | – | – | – | [O](../../omarchy/docs/cli.md#bin-service-url) | [L](../../linux/docs/cli.md#bin-service-url) | [S](../../server/docs/cli.md#bin-service-url) |
| `service openapi` | Print the OpenAPI 3.1 document of the service API of this edition, without the service running. | [R](../../remote/docs/cli.md#service-openapi) | – | – | – | [O](../../omarchy/docs/cli.md#bin-service-openapi) | [L](../../linux/docs/cli.md#bin-service-openapi) | [S](../../server/docs/cli.md#bin-service-openapi) |
| `service reset-pin` | Set a new 6-digit PIN for the service account from the terminal of the machine; every session ends and the entry unlocks. | [R](../../remote/docs/cli.md#service-reset-pin) | – | – | – | [O](../../omarchy/docs/cli.md#bin-service-reset-pin) | [L](../../linux/docs/cli.md#bin-service-reset-pin) | [S](../../server/docs/cli.md#bin-service-reset-pin) |
| `service mcp-url` | Show, generate (--rotate) or revoke (--revoke) the URL of the MCP over HTTP; the hash appears only when generated. | [R](../../remote/docs/cli.md#service-mcp-url) | – | – | – | [O](../../omarchy/docs/cli.md#bin-service-mcp-url) | [L](../../linux/docs/cli.md#bin-service-mcp-url) | [S](../../server/docs/cli.md#bin-service-mcp-url) |
| `service api-key` | Generate (create) or revoke (revoke) the API key of the service. | [R](../../remote/docs/cli.md#service-api-key) | – | – | – | [O](../../omarchy/docs/cli.md#bin-service-api-key) | [L](../../linux/docs/cli.md#bin-service-api-key) | [S](../../server/docs/cli.md#bin-service-api-key) |
| `service api-key create` | Generate the API key of the service and print it once; the previous key stops working. | [R](../../remote/docs/cli.md#service-api-key-create) | – | – | – | [O](../../omarchy/docs/cli.md#bin-service-api-key-create) | [L](../../linux/docs/cli.md#bin-service-api-key-create) | [S](../../server/docs/cli.md#bin-service-api-key-create) |
| `service api-key revoke` | Revoke the API key of the service; requests with it get 401 at once. | [R](../../remote/docs/cli.md#service-api-key-revoke) | – | – | – | [O](../../omarchy/docs/cli.md#bin-service-api-key-revoke) | [L](../../linux/docs/cli.md#bin-service-api-key-revoke) | [S](../../server/docs/cli.md#bin-service-api-key-revoke) |
| `service settings` | Show or change the permissions of the service: the API and the access to the Docker socket. | [R](../../remote/docs/cli.md#service-settings) | – | – | – | [O](../../omarchy/docs/cli.md#bin-service-settings) | [L](../../linux/docs/cli.md#bin-service-settings) | [S](../../server/docs/cli.md#bin-service-settings) |

### `docker`

| Command | Descrição | R | M | W | WS | O | L | S |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `docker` | Containers, services, networks, volumes and images of the local Docker. | [R](../../remote/docs/cli.md#docker) | – | – | – | [O](../../omarchy/docs/cli.md#bin-docker) | [L](../../linux/docs/cli.md#bin-docker) | [S](../../server/docs/cli.md#bin-docker) |
| `docker info` | Engine version, counts and the disk use measured by the service. | [R](../../remote/docs/cli.md#docker-info) | – | – | – | [O](../../omarchy/docs/cli.md#bin-docker-info) | [L](../../linux/docs/cli.md#bin-docker-info) | [S](../../server/docs/cli.md#bin-docker-info) |
| `docker containers` | Containers with short ID, image, state, ports, CPU, memory and creation. | [R](../../remote/docs/cli.md#docker-containers) | – | – | – | [O](../../omarchy/docs/cli.md#bin-docker-containers) | [L](../../linux/docs/cli.md#bin-docker-containers) | [S](../../server/docs/cli.md#bin-docker-containers) |
| `docker services` | Swarm services with mode, replicas and image (empty outside a Swarm manager). | [R](../../remote/docs/cli.md#docker-services) | – | – | – | [O](../../omarchy/docs/cli.md#bin-docker-services) | [L](../../linux/docs/cli.md#bin-docker-services) | [S](../../server/docs/cli.md#bin-docker-services) |
| `docker networks` | Networks with driver, scope and attached containers. | [R](../../remote/docs/cli.md#docker-networks) | – | – | – | [O](../../omarchy/docs/cli.md#bin-docker-networks) | [L](../../linux/docs/cli.md#bin-docker-networks) | [S](../../server/docs/cli.md#bin-docker-networks) |
| `docker volumes` | Volumes with driver, mount point and the size of the last measurement. | [R](../../remote/docs/cli.md#docker-volumes) | – | – | – | [O](../../omarchy/docs/cli.md#bin-docker-volumes) | [L](../../linux/docs/cli.md#bin-docker-volumes) | [S](../../server/docs/cli.md#bin-docker-volumes) |
| `docker images` | Images with tags, size, creation and the containers that use them. | [R](../../remote/docs/cli.md#docker-images) | – | – | – | [O](../../omarchy/docs/cli.md#bin-docker-images) | [L](../../linux/docs/cli.md#bin-docker-images) | [S](../../server/docs/cli.md#bin-docker-images) |
| `docker stacks` | Swarm stacks with service count, replicas, file origin and last update. | [R](../../remote/docs/cli.md#docker-stacks) | – | – | – | [O](../../omarchy/docs/cli.md#bin-docker-stacks) | [L](../../linux/docs/cli.md#bin-docker-stacks) | [S](../../server/docs/cli.md#bin-docker-stacks) |
| `docker stack` | Inspect, discover, adopt, release, map, save, deploy or remove a Docker Swarm stack. | [R](../../remote/docs/cli.md#docker-stack) | – | – | – | [O](../../omarchy/docs/cli.md#bin-docker-stack) | [L](../../linux/docs/cli.md#bin-docker-stack) | [S](../../server/docs/cli.md#bin-docker-stack) |
| `docker stack show` | Show services, networks, configs, secrets and registered source file of a stack. | [R](../../remote/docs/cli.md#docker-stack-show) | – | – | – | [O](../../omarchy/docs/cli.md#bin-docker-stack-show) | [L](../../linux/docs/cli.md#bin-docker-stack-show) | [S](../../server/docs/cli.md#bin-docker-stack-show) |
| `docker stack candidates` | Discover candidate Compose source files on disk for Swarm stacks. | [R](../../remote/docs/cli.md#docker-stack-candidates) | – | – | – | [O](../../omarchy/docs/cli.md#bin-docker-stack-candidates) | [L](../../linux/docs/cli.md#bin-docker-stack-candidates) | [S](../../server/docs/cli.md#bin-docker-stack-candidates) |
| `docker stack adopt` | Bind a Swarm stack to its Compose source file in managed_stacks. | [R](../../remote/docs/cli.md#docker-stack-adopt) | – | – | – | [O](../../omarchy/docs/cli.md#bin-docker-stack-adopt) | [L](../../linux/docs/cli.md#bin-docker-stack-adopt) | [S](../../server/docs/cli.md#bin-docker-stack-adopt) |
| `docker stack release` | Stop managing a stack in managed_stacks without touching the source file or Swarm. | [R](../../remote/docs/cli.md#docker-stack-release) | – | – | – | [O](../../omarchy/docs/cli.md#bin-docker-stack-release) | [L](../../linux/docs/cli.md#bin-docker-stack-release) | [S](../../server/docs/cli.md#bin-docker-stack-release) |
| `docker stack graph` | Build the visual topology graph and file-vs-Swarm diff of a stack. | [R](../../remote/docs/cli.md#docker-stack-graph) | – | – | – | [O](../../omarchy/docs/cli.md#bin-docker-stack-graph) | [L](../../linux/docs/cli.md#bin-docker-stack-graph) | [S](../../server/docs/cli.md#bin-docker-stack-graph) |
| `docker stack save` | Validate and save a stack YAML source file with SHA-256 lock and version retention. | [R](../../remote/docs/cli.md#docker-stack-save) | – | – | – | [O](../../omarchy/docs/cli.md#bin-docker-stack-save) | [L](../../linux/docs/cli.md#bin-docker-stack-save) | [S](../../server/docs/cli.md#bin-docker-stack-save) |
| `docker stack deploy` | Deploy a Swarm stack from its saved YAML file. | [R](../../remote/docs/cli.md#docker-stack-deploy) | – | – | – | [O](../../omarchy/docs/cli.md#bin-docker-stack-deploy) | [L](../../linux/docs/cli.md#bin-docker-stack-deploy) | [S](../../server/docs/cli.md#bin-docker-stack-deploy) |
| `docker stack remove` | Remove a Swarm stack and optionally delete its saved files. | [R](../../remote/docs/cli.md#docker-stack-remove) | – | – | – | [O](../../omarchy/docs/cli.md#bin-docker-stack-remove) | [L](../../linux/docs/cli.md#bin-docker-stack-remove) | [S](../../server/docs/cli.md#bin-docker-stack-remove) |
| `docker logs` | Read or follow logs of a container or Swarm service. | [R](../../remote/docs/cli.md#docker-logs) | – | – | – | [O](../../omarchy/docs/cli.md#bin-docker-logs) | [L](../../linux/docs/cli.md#bin-docker-logs) | [S](../../server/docs/cli.md#bin-docker-logs) |
| `docker container` | Start, stop, restart or remove a container. | [R](../../remote/docs/cli.md#docker-container) | – | – | – | [O](../../omarchy/docs/cli.md#bin-docker-container) | [L](../../linux/docs/cli.md#bin-docker-container) | [S](../../server/docs/cli.md#bin-docker-container) |
| `docker container start` | Start a container. | [R](../../remote/docs/cli.md#docker-container-start) | – | – | – | [O](../../omarchy/docs/cli.md#bin-docker-container-start) | [L](../../linux/docs/cli.md#bin-docker-container-start) | [S](../../server/docs/cli.md#bin-docker-container-start) |
| `docker container stop` | Stop a running container. | [R](../../remote/docs/cli.md#docker-container-stop) | – | – | – | [O](../../omarchy/docs/cli.md#bin-docker-container-stop) | [L](../../linux/docs/cli.md#bin-docker-container-stop) | [S](../../server/docs/cli.md#bin-docker-container-stop) |
| `docker container restart` | Restart a container. | [R](../../remote/docs/cli.md#docker-container-restart) | – | – | – | [O](../../omarchy/docs/cli.md#bin-docker-container-restart) | [L](../../linux/docs/cli.md#bin-docker-container-restart) | [S](../../server/docs/cli.md#bin-docker-container-restart) |
| `docker container remove` | Remove a stopped container, without force. | [R](../../remote/docs/cli.md#docker-container-remove) | – | – | – | [O](../../omarchy/docs/cli.md#bin-docker-container-remove) | [L](../../linux/docs/cli.md#bin-docker-container-remove) | [S](../../server/docs/cli.md#bin-docker-container-remove) |
| `docker service` | Scale, restart or remove a Swarm service. | [R](../../remote/docs/cli.md#docker-service) | – | – | – | [O](../../omarchy/docs/cli.md#bin-docker-service) | [L](../../linux/docs/cli.md#bin-docker-service) | [S](../../server/docs/cli.md#bin-docker-service) |
| `docker service scale` | Scale a replicated Swarm service to a target replica count. | [R](../../remote/docs/cli.md#docker-service-scale) | – | – | – | [O](../../omarchy/docs/cli.md#bin-docker-service-scale) | [L](../../linux/docs/cli.md#bin-docker-service-scale) | [S](../../server/docs/cli.md#bin-docker-service-scale) |
| `docker service restart` | Restart a Swarm service by incrementing ForceUpdate. | [R](../../remote/docs/cli.md#docker-service-restart) | – | – | – | [O](../../omarchy/docs/cli.md#bin-docker-service-restart) | [L](../../linux/docs/cli.md#bin-docker-service-restart) | [S](../../server/docs/cli.md#bin-docker-service-restart) |
| `docker service remove` | Remove a standalone Swarm service (refuses services belonging to a stack). | [R](../../remote/docs/cli.md#docker-service-remove) | – | – | – | [O](../../omarchy/docs/cli.md#bin-docker-service-remove) | [L](../../linux/docs/cli.md#bin-docker-service-remove) | [S](../../server/docs/cli.md#bin-docker-service-remove) |
| `docker image` | Remove an image. | [R](../../remote/docs/cli.md#docker-image) | – | – | – | [O](../../omarchy/docs/cli.md#bin-docker-image) | [L](../../linux/docs/cli.md#bin-docker-image) | [S](../../server/docs/cli.md#bin-docker-image) |
| `docker image remove` | Remove an image that no container uses, without force. | [R](../../remote/docs/cli.md#docker-image-remove) | – | – | – | [O](../../omarchy/docs/cli.md#bin-docker-image-remove) | [L](../../linux/docs/cli.md#bin-docker-image-remove) | [S](../../server/docs/cli.md#bin-docker-image-remove) |
| `docker volume` | Remove a volume. | [R](../../remote/docs/cli.md#docker-volume) | – | – | – | [O](../../omarchy/docs/cli.md#bin-docker-volume) | [L](../../linux/docs/cli.md#bin-docker-volume) | [S](../../server/docs/cli.md#bin-docker-volume) |
| `docker volume remove` | Remove a volume that no container uses, without force. | [R](../../remote/docs/cli.md#docker-volume-remove) | – | – | – | [O](../../omarchy/docs/cli.md#bin-docker-volume-remove) | [L](../../linux/docs/cli.md#bin-docker-volume-remove) | [S](../../server/docs/cli.md#bin-docker-volume-remove) |
| `docker network` | Remove a network. | [R](../../remote/docs/cli.md#docker-network) | – | – | – | [O](../../omarchy/docs/cli.md#bin-docker-network) | [L](../../linux/docs/cli.md#bin-docker-network) | [S](../../server/docs/cli.md#bin-docker-network) |
| `docker network remove` | Remove a network without attached containers. | [R](../../remote/docs/cli.md#docker-network-remove) | – | – | – | [O](../../omarchy/docs/cli.md#bin-docker-network-remove) | [L](../../linux/docs/cli.md#bin-docker-network-remove) | [S](../../server/docs/cli.md#bin-docker-network-remove) |

### `proxmox`

| Command | Descrição | R | M | W | WS | O | L | S |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `proxmox` | Nodes, VMs, containers, snapshots, backups, images and storage of Proxmox VE servers, with creation, power actions, resources, clone, migration and removal. | [R](../../remote/docs/cli.md#proxmox) | – | – | – | [O](../../omarchy/docs/cli.md#bin-proxmox) | [L](../../linux/docs/cli.md#bin-proxmox) | [S](../../server/docs/cli.md#bin-proxmox) |
| `proxmox connection` | List, add, test or remove the registered Proxmox servers. | [R](../../remote/docs/cli.md#proxmox-connection) | – | – | – | [O](../../omarchy/docs/cli.md#bin-proxmox-connection) | [L](../../linux/docs/cli.md#bin-proxmox-connection) | [S](../../server/docs/cli.md#bin-proxmox-connection) |
| `proxmox connection list` | Registered connections with address, token id, last test and version. | [R](../../remote/docs/cli.md#proxmox-connection-list) | – | – | – | [O](../../omarchy/docs/cli.md#bin-proxmox-connection-list) | [L](../../linux/docs/cli.md#bin-proxmox-connection-list) | [S](../../server/docs/cli.md#bin-proxmox-connection-list) |
| `proxmox connection add` | Add a server by its API and a token, or this machine when it is a Proxmox node. | [R](../../remote/docs/cli.md#proxmox-connection-add) | – | – | – | [O](../../omarchy/docs/cli.md#bin-proxmox-connection-add) | [L](../../linux/docs/cli.md#bin-proxmox-connection-add) | [S](../../server/docs/cli.md#bin-proxmox-connection-add) |
| `proxmox connection test` | Read the version and the nodes of a connection. | [R](../../remote/docs/cli.md#proxmox-connection-test) | – | – | – | [O](../../omarchy/docs/cli.md#bin-proxmox-connection-test) | [L](../../linux/docs/cli.md#bin-proxmox-connection-test) | [S](../../server/docs/cli.md#bin-proxmox-connection-test) |
| `proxmox connection remove` | Remove a connection and its token secret; the server is not changed. | [R](../../remote/docs/cli.md#proxmox-connection-remove) | – | – | – | [O](../../omarchy/docs/cli.md#bin-proxmox-connection-remove) | [L](../../linux/docs/cli.md#bin-proxmox-connection-remove) | [S](../../server/docs/cli.md#bin-proxmox-connection-remove) |
| `proxmox nodes` | Nodes with state, CPU, memory, root disk and uptime. | [R](../../remote/docs/cli.md#proxmox-nodes) | – | – | – | [O](../../omarchy/docs/cli.md#bin-proxmox-nodes) | [L](../../linux/docs/cli.md#bin-proxmox-nodes) | [S](../../server/docs/cli.md#bin-proxmox-nodes) |
| `proxmox node` | Shell of a node, in this terminal or by its address. | [R](../../remote/docs/cli.md#proxmox-node) | – | – | – | [O](../../omarchy/docs/cli.md#bin-proxmox-node) | [L](../../linux/docs/cli.md#bin-proxmox-node) | [S](../../server/docs/cli.md#bin-proxmox-node) |
| `proxmox node console` | Open the shell of a node in this terminal, or show the address of its shell. | [R](../../remote/docs/cli.md#proxmox-node-console) | – | – | – | [O](../../omarchy/docs/cli.md#bin-proxmox-node-console) | [L](../../linux/docs/cli.md#bin-proxmox-node-console) | [S](../../server/docs/cli.md#bin-proxmox-node-console) |
| `proxmox guests` | VMs and containers with node, state, CPU, memory, disk and uptime. | [R](../../remote/docs/cli.md#proxmox-guests) | – | – | – | [O](../../omarchy/docs/cli.md#bin-proxmox-guests) | [L](../../linux/docs/cli.md#bin-proxmox-guests) | [S](../../server/docs/cli.md#bin-proxmox-guests) |
| `proxmox guest` | Show, open the console of, change, clone, migrate or remove a VM or container, its disks, media, boot order, network cards and cloud-init, or change its power state. | [R](../../remote/docs/cli.md#proxmox-guest) | – | – | – | [O](../../omarchy/docs/cli.md#bin-proxmox-guest) | [L](../../linux/docs/cli.md#bin-proxmox-guest) | [S](../../server/docs/cli.md#bin-proxmox-guest) |
| `proxmox guest show` | State, node, cores, memory, disks, networks, system and uptime of a VM or container. | [R](../../remote/docs/cli.md#proxmox-guest-show) | – | – | – | [O](../../omarchy/docs/cli.md#bin-proxmox-guest-show) | [L](../../linux/docs/cli.md#bin-proxmox-guest-show) | [S](../../server/docs/cli.md#bin-proxmox-guest-show) |
| `proxmox guest console` | Open the text console of a container, or of a VM with a serial port, in this terminal, or show the address of its console. | [R](../../remote/docs/cli.md#proxmox-guest-console) | – | – | – | [O](../../omarchy/docs/cli.md#bin-proxmox-guest-console) | [L](../../linux/docs/cli.md#bin-proxmox-guest-console) | [S](../../server/docs/cli.md#bin-proxmox-guest-console) |
| `proxmox guest start` | Start a VM or container. | [R](../../remote/docs/cli.md#proxmox-guest-start) | – | – | – | [O](../../omarchy/docs/cli.md#bin-proxmox-guest-start) | [L](../../linux/docs/cli.md#bin-proxmox-guest-start) | [S](../../server/docs/cli.md#bin-proxmox-guest-start) |
| `proxmox guest shutdown` | Ask the guest system to shut down cleanly. | [R](../../remote/docs/cli.md#proxmox-guest-shutdown) | – | – | – | [O](../../omarchy/docs/cli.md#bin-proxmox-guest-shutdown) | [L](../../linux/docs/cli.md#bin-proxmox-guest-shutdown) | [S](../../server/docs/cli.md#bin-proxmox-guest-shutdown) |
| `proxmox guest stop` | Cut the power of a VM or container at once; unsaved data is lost. | [R](../../remote/docs/cli.md#proxmox-guest-stop) | – | – | – | [O](../../omarchy/docs/cli.md#bin-proxmox-guest-stop) | [L](../../linux/docs/cli.md#bin-proxmox-guest-stop) | [S](../../server/docs/cli.md#bin-proxmox-guest-stop) |
| `proxmox guest reboot` | Reboot a VM or container cleanly. | [R](../../remote/docs/cli.md#proxmox-guest-reboot) | – | – | – | [O](../../omarchy/docs/cli.md#bin-proxmox-guest-reboot) | [L](../../linux/docs/cli.md#bin-proxmox-guest-reboot) | [S](../../server/docs/cli.md#bin-proxmox-guest-reboot) |
| `proxmox guest suspend` | Pause a VM in memory. | [R](../../remote/docs/cli.md#proxmox-guest-suspend) | – | – | – | [O](../../omarchy/docs/cli.md#bin-proxmox-guest-suspend) | [L](../../linux/docs/cli.md#bin-proxmox-guest-suspend) | [S](../../server/docs/cli.md#bin-proxmox-guest-suspend) |
| `proxmox guest resume` | Resume a paused VM. | [R](../../remote/docs/cli.md#proxmox-guest-resume) | – | – | – | [O](../../omarchy/docs/cli.md#bin-proxmox-guest-resume) | [L](../../linux/docs/cli.md#bin-proxmox-guest-resume) | [S](../../server/docs/cli.md#bin-proxmox-guest-resume) |
| `proxmox guest set` | Change cores, memory, name, description or start on boot of a VM or container; only what is different is sent. | [R](../../remote/docs/cli.md#proxmox-guest-set) | – | – | – | [O](../../omarchy/docs/cli.md#bin-proxmox-guest-set) | [L](../../linux/docs/cli.md#bin-proxmox-guest-set) | [S](../../server/docs/cli.md#bin-proxmox-guest-set) |
| `proxmox guest resize` | Make a disk of a VM or container larger; it cannot be made smaller afterwards. | [R](../../remote/docs/cli.md#proxmox-guest-resize) | – | – | – | [O](../../omarchy/docs/cli.md#bin-proxmox-guest-resize) | [L](../../linux/docs/cli.md#bin-proxmox-guest-resize) | [S](../../server/docs/cli.md#bin-proxmox-guest-resize) |
| `proxmox guest disk` | Add, move or remove disks of a VM or container. | [R](../../remote/docs/cli.md#proxmox-guest-disk) | – | – | – | [O](../../omarchy/docs/cli.md#bin-proxmox-guest-disk) | [L](../../linux/docs/cli.md#bin-proxmox-guest-disk) | [S](../../server/docs/cli.md#bin-proxmox-guest-disk) |
| `proxmox guest disk add` | Add a disk to a VM, or a mount point to a container. | [R](../../remote/docs/cli.md#proxmox-guest-disk-add) | – | – | – | [O](../../omarchy/docs/cli.md#bin-proxmox-guest-disk-add) | [L](../../linux/docs/cli.md#bin-proxmox-guest-disk-add) | [S](../../server/docs/cli.md#bin-proxmox-guest-disk-add) |
| `proxmox guest disk move` | Move a disk of a VM or container to another storage of the same node. | [R](../../remote/docs/cli.md#proxmox-guest-disk-move) | – | – | – | [O](../../omarchy/docs/cli.md#bin-proxmox-guest-disk-move) | [L](../../linux/docs/cli.md#bin-proxmox-guest-disk-move) | [S](../../server/docs/cli.md#bin-proxmox-guest-disk-move) |
| `proxmox guest disk remove` | Detach a disk of a VM or container and keep its volume, or delete it too. | [R](../../remote/docs/cli.md#proxmox-guest-disk-remove) | – | – | – | [O](../../omarchy/docs/cli.md#bin-proxmox-guest-disk-remove) | [L](../../linux/docs/cli.md#bin-proxmox-guest-disk-remove) | [S](../../server/docs/cli.md#bin-proxmox-guest-disk-remove) |
| `proxmox guest media` | Put an ISO in the CD drive of a VM, or eject it. | [R](../../remote/docs/cli.md#proxmox-guest-media) | – | – | – | [O](../../omarchy/docs/cli.md#bin-proxmox-guest-media) | [L](../../linux/docs/cli.md#bin-proxmox-guest-media) | [S](../../server/docs/cli.md#bin-proxmox-guest-media) |
| `proxmox guest boot` | Show the boot order of a VM or, with --order, change it. | [R](../../remote/docs/cli.md#proxmox-guest-boot) | – | – | – | [O](../../omarchy/docs/cli.md#bin-proxmox-guest-boot) | [L](../../linux/docs/cli.md#bin-proxmox-guest-boot) | [S](../../server/docs/cli.md#bin-proxmox-guest-boot) |
| `proxmox guest nic` | Add, change or remove network cards of a VM or container. | [R](../../remote/docs/cli.md#proxmox-guest-nic) | – | – | – | [O](../../omarchy/docs/cli.md#bin-proxmox-guest-nic) | [L](../../linux/docs/cli.md#bin-proxmox-guest-nic) | [S](../../server/docs/cli.md#bin-proxmox-guest-nic) |
| `proxmox guest nic add` | Add a network card to a VM or container. | [R](../../remote/docs/cli.md#proxmox-guest-nic-add) | – | – | – | [O](../../omarchy/docs/cli.md#bin-proxmox-guest-nic-add) | [L](../../linux/docs/cli.md#bin-proxmox-guest-nic-add) | [S](../../server/docs/cli.md#bin-proxmox-guest-nic-add) |
| `proxmox guest nic set` | Change a network card of a VM or container; the MAC and what is not mentioned stay. | [R](../../remote/docs/cli.md#proxmox-guest-nic-set) | – | – | – | [O](../../omarchy/docs/cli.md#bin-proxmox-guest-nic-set) | [L](../../linux/docs/cli.md#bin-proxmox-guest-nic-set) | [S](../../server/docs/cli.md#bin-proxmox-guest-nic-set) |
| `proxmox guest nic remove` | Remove a network card of a VM or container. | [R](../../remote/docs/cli.md#proxmox-guest-nic-remove) | – | – | – | [O](../../omarchy/docs/cli.md#bin-proxmox-guest-nic-remove) | [L](../../linux/docs/cli.md#bin-proxmox-guest-nic-remove) | [S](../../server/docs/cli.md#bin-proxmox-guest-nic-remove) |
| `proxmox guest cloudinit` | Show the cloud-init of a VM: drive, user, SSH keys, addresses, DNS and what is not in the image yet. | [R](../../remote/docs/cli.md#proxmox-guest-cloudinit) | – | – | – | [O](../../omarchy/docs/cli.md#bin-proxmox-guest-cloudinit) | [L](../../linux/docs/cli.md#bin-proxmox-guest-cloudinit) | [S](../../server/docs/cli.md#bin-proxmox-guest-cloudinit) |
| `proxmox guest cloudinit set` | Change the user, SSH keys, addresses and DNS that cloud-init gives to a VM. | [R](../../remote/docs/cli.md#proxmox-guest-cloudinit-set) | – | – | – | [O](../../omarchy/docs/cli.md#bin-proxmox-guest-cloudinit-set) | [L](../../linux/docs/cli.md#bin-proxmox-guest-cloudinit-set) | [S](../../server/docs/cli.md#bin-proxmox-guest-cloudinit-set) |
| `proxmox guest cloudinit drive` | Add the cloud-init drive to a VM, or remove it with its volume. | [R](../../remote/docs/cli.md#proxmox-guest-cloudinit-drive) | – | – | – | [O](../../omarchy/docs/cli.md#bin-proxmox-guest-cloudinit-drive) | [L](../../linux/docs/cli.md#bin-proxmox-guest-cloudinit-drive) | [S](../../server/docs/cli.md#bin-proxmox-guest-cloudinit-drive) |
| `proxmox guest cloudinit regenerate` | Make the cloud-init image of a VM again, from the saved fields. | [R](../../remote/docs/cli.md#proxmox-guest-cloudinit-regenerate) | – | – | – | [O](../../omarchy/docs/cli.md#bin-proxmox-guest-cloudinit-regenerate) | [L](../../linux/docs/cli.md#bin-proxmox-guest-cloudinit-regenerate) | [S](../../server/docs/cli.md#bin-proxmox-guest-cloudinit-regenerate) |
| `proxmox guest cloudinit dump` | Show the configuration that cloud-init gives to a VM, with the password masked. | [R](../../remote/docs/cli.md#proxmox-guest-cloudinit-dump) | – | – | – | [O](../../omarchy/docs/cli.md#bin-proxmox-guest-cloudinit-dump) | [L](../../linux/docs/cli.md#bin-proxmox-guest-cloudinit-dump) | [S](../../server/docs/cli.md#bin-proxmox-guest-cloudinit-dump) |
| `proxmox guest clone` | Copy a VM, container or template to a new one. | [R](../../remote/docs/cli.md#proxmox-guest-clone) | – | – | – | [O](../../omarchy/docs/cli.md#bin-proxmox-guest-clone) | [L](../../linux/docs/cli.md#bin-proxmox-guest-clone) | [S](../../server/docs/cli.md#bin-proxmox-guest-clone) |
| `proxmox guest migrate` | Move a VM or container to another node of the cluster. | [R](../../remote/docs/cli.md#proxmox-guest-migrate) | – | – | – | [O](../../omarchy/docs/cli.md#bin-proxmox-guest-migrate) | [L](../../linux/docs/cli.md#bin-proxmox-guest-migrate) | [S](../../server/docs/cli.md#bin-proxmox-guest-migrate) |
| `proxmox guest remove` | Delete a stopped VM or container with its disks; it cannot be undone. | [R](../../remote/docs/cli.md#proxmox-guest-remove) | – | – | – | [O](../../omarchy/docs/cli.md#bin-proxmox-guest-remove) | [L](../../linux/docs/cli.md#bin-proxmox-guest-remove) | [S](../../server/docs/cli.md#bin-proxmox-guest-remove) |
| `proxmox vm` | Create a VM. | [R](../../remote/docs/cli.md#proxmox-vm) | – | – | – | [O](../../omarchy/docs/cli.md#bin-proxmox-vm) | [L](../../linux/docs/cli.md#bin-proxmox-vm) | [S](../../server/docs/cli.md#bin-proxmox-vm) |
| `proxmox vm create` | Create a VM with a new disk, and an ISO to install from. | [R](../../remote/docs/cli.md#proxmox-vm-create) | – | – | – | [O](../../omarchy/docs/cli.md#bin-proxmox-vm-create) | [L](../../linux/docs/cli.md#bin-proxmox-vm-create) | [S](../../server/docs/cli.md#bin-proxmox-vm-create) |
| `proxmox ct` | Create a container. | [R](../../remote/docs/cli.md#proxmox-ct) | – | – | – | [O](../../omarchy/docs/cli.md#bin-proxmox-ct) | [L](../../linux/docs/cli.md#bin-proxmox-ct) | [S](../../server/docs/cli.md#bin-proxmox-ct) |
| `proxmox ct create` | Create a container from a template. | [R](../../remote/docs/cli.md#proxmox-ct-create) | – | – | – | [O](../../omarchy/docs/cli.md#bin-proxmox-ct-create) | [L](../../linux/docs/cli.md#bin-proxmox-ct-create) | [S](../../server/docs/cli.md#bin-proxmox-ct-create) |
| `proxmox snapshot` | List, create, go back to or remove snapshots of a VM or container. | [R](../../remote/docs/cli.md#proxmox-snapshot) | – | – | – | [O](../../omarchy/docs/cli.md#bin-proxmox-snapshot) | [L](../../linux/docs/cli.md#bin-proxmox-snapshot) | [S](../../server/docs/cli.md#bin-proxmox-snapshot) |
| `proxmox snapshot list` | Snapshots with description, date, parent and whether they keep the memory, newest first. | [R](../../remote/docs/cli.md#proxmox-snapshot-list) | – | – | – | [O](../../omarchy/docs/cli.md#bin-proxmox-snapshot-list) | [L](../../linux/docs/cli.md#bin-proxmox-snapshot-list) | [S](../../server/docs/cli.md#bin-proxmox-snapshot-list) |
| `proxmox snapshot create` | Take a snapshot of a VM or container. | [R](../../remote/docs/cli.md#proxmox-snapshot-create) | – | – | – | [O](../../omarchy/docs/cli.md#bin-proxmox-snapshot-create) | [L](../../linux/docs/cli.md#bin-proxmox-snapshot-create) | [S](../../server/docs/cli.md#bin-proxmox-snapshot-create) |
| `proxmox snapshot rollback` | Take a VM or container back to a snapshot; what changed after it is lost. | [R](../../remote/docs/cli.md#proxmox-snapshot-rollback) | – | – | – | [O](../../omarchy/docs/cli.md#bin-proxmox-snapshot-rollback) | [L](../../linux/docs/cli.md#bin-proxmox-snapshot-rollback) | [S](../../server/docs/cli.md#bin-proxmox-snapshot-rollback) |
| `proxmox snapshot remove` | Delete a snapshot; the VM or container keeps its present state. | [R](../../remote/docs/cli.md#proxmox-snapshot-remove) | – | – | – | [O](../../omarchy/docs/cli.md#bin-proxmox-snapshot-remove) | [L](../../linux/docs/cli.md#bin-proxmox-snapshot-remove) | [S](../../server/docs/cli.md#bin-proxmox-snapshot-remove) |
| `proxmox backup` | List, create, update, remove or restore backups of VMs and containers, and schedule them. | [R](../../remote/docs/cli.md#proxmox-backup) | – | – | – | [O](../../omarchy/docs/cli.md#bin-proxmox-backup) | [L](../../linux/docs/cli.md#bin-proxmox-backup) | [S](../../server/docs/cli.md#bin-proxmox-backup) |
| `proxmox backup list` | Backups with guest, date, size, storage, protection and notes, newest first. | [R](../../remote/docs/cli.md#proxmox-backup-list) | – | – | – | [O](../../omarchy/docs/cli.md#bin-proxmox-backup-list) | [L](../../linux/docs/cli.md#bin-proxmox-backup-list) | [S](../../server/docs/cli.md#bin-proxmox-backup-list) |
| `proxmox backup create` | Back up a VM or container. | [R](../../remote/docs/cli.md#proxmox-backup-create) | – | – | – | [O](../../omarchy/docs/cli.md#bin-proxmox-backup-create) | [L](../../linux/docs/cli.md#bin-proxmox-backup-create) | [S](../../server/docs/cli.md#bin-proxmox-backup-create) |
| `proxmox backup update` | Change the notes or the protection of a backup. | [R](../../remote/docs/cli.md#proxmox-backup-update) | – | – | – | [O](../../omarchy/docs/cli.md#bin-proxmox-backup-update) | [L](../../linux/docs/cli.md#bin-proxmox-backup-update) | [S](../../server/docs/cli.md#bin-proxmox-backup-update) |
| `proxmox backup remove` | Delete a backup; it cannot be undone. | [R](../../remote/docs/cli.md#proxmox-backup-remove) | – | – | – | [O](../../omarchy/docs/cli.md#bin-proxmox-backup-remove) | [L](../../linux/docs/cli.md#bin-proxmox-backup-remove) | [S](../../server/docs/cli.md#bin-proxmox-backup-remove) |
| `proxmox backup restore` | Restore a backup to a new VM or container, or over a stopped one. | [R](../../remote/docs/cli.md#proxmox-backup-restore) | – | – | – | [O](../../omarchy/docs/cli.md#bin-proxmox-backup-restore) | [L](../../linux/docs/cli.md#bin-proxmox-backup-restore) | [S](../../server/docs/cli.md#bin-proxmox-backup-restore) |
| `proxmox backup job` | List, show, create, update, run or remove the backup jobs of the cluster. | [R](../../remote/docs/cli.md#proxmox-backup-job) | – | – | – | [O](../../omarchy/docs/cli.md#bin-proxmox-backup-job) | [L](../../linux/docs/cli.md#bin-proxmox-backup-job) | [S](../../server/docs/cli.md#bin-proxmox-backup-job) |
| `proxmox backup job list` | Backup jobs with schedule, state, storage, guests, retention and next run. | [R](../../remote/docs/cli.md#proxmox-backup-job-list) | – | – | – | [O](../../omarchy/docs/cli.md#bin-proxmox-backup-job-list) | [L](../../linux/docs/cli.md#bin-proxmox-backup-job-list) | [S](../../server/docs/cli.md#bin-proxmox-backup-job-list) |
| `proxmox backup job show` | One backup job with the VMs and containers it covers. | [R](../../remote/docs/cli.md#proxmox-backup-job-show) | – | – | – | [O](../../omarchy/docs/cli.md#bin-proxmox-backup-job-show) | [L](../../linux/docs/cli.md#bin-proxmox-backup-job-show) | [S](../../server/docs/cli.md#bin-proxmox-backup-job-show) |
| `proxmox backup job create` | Schedule automatic backups of VMs and containers. | [R](../../remote/docs/cli.md#proxmox-backup-job-create) | – | – | – | [O](../../omarchy/docs/cli.md#bin-proxmox-backup-job-create) | [L](../../linux/docs/cli.md#bin-proxmox-backup-job-create) | [S](../../server/docs/cli.md#bin-proxmox-backup-job-create) |
| `proxmox backup job update` | Change a backup job, or turn it on or off; only what is different is sent. | [R](../../remote/docs/cli.md#proxmox-backup-job-update) | – | – | – | [O](../../omarchy/docs/cli.md#bin-proxmox-backup-job-update) | [L](../../linux/docs/cli.md#bin-proxmox-backup-job-update) | [S](../../server/docs/cli.md#bin-proxmox-backup-job-update) |
| `proxmox backup job run` | Run a backup job now, with one backup per node. | [R](../../remote/docs/cli.md#proxmox-backup-job-run) | – | – | – | [O](../../omarchy/docs/cli.md#bin-proxmox-backup-job-run) | [L](../../linux/docs/cli.md#bin-proxmox-backup-job-run) | [S](../../server/docs/cli.md#bin-proxmox-backup-job-run) |
| `proxmox backup job remove` | Delete a backup job; the backups already made are kept. | [R](../../remote/docs/cli.md#proxmox-backup-job-remove) | – | – | – | [O](../../omarchy/docs/cli.md#bin-proxmox-backup-job-remove) | [L](../../linux/docs/cli.md#bin-proxmox-backup-job-remove) | [S](../../server/docs/cli.md#bin-proxmox-backup-job-remove) |
| `proxmox backup uncovered` | VMs and containers that are in no backup job. | [R](../../remote/docs/cli.md#proxmox-backup-uncovered) | – | – | – | [O](../../omarchy/docs/cli.md#bin-proxmox-backup-uncovered) | [L](../../linux/docs/cli.md#bin-proxmox-backup-uncovered) | [S](../../server/docs/cli.md#bin-proxmox-backup-uncovered) |
| `proxmox image` | List, download or remove the ISOs and container templates of the storage. | [R](../../remote/docs/cli.md#proxmox-image) | – | – | – | [O](../../omarchy/docs/cli.md#bin-proxmox-image) | [L](../../linux/docs/cli.md#bin-proxmox-image) | [S](../../server/docs/cli.md#bin-proxmox-image) |
| `proxmox image list` | ISOs and container templates with volume, kind, storage, node and size. | [R](../../remote/docs/cli.md#proxmox-image-list) | – | – | – | [O](../../omarchy/docs/cli.md#bin-proxmox-image-list) | [L](../../linux/docs/cli.md#bin-proxmox-image-list) | [S](../../server/docs/cli.md#bin-proxmox-image-list) |
| `proxmox image catalog` | Container templates that Proxmox offers to download, with version, section, system and where each one already is. | [R](../../remote/docs/cli.md#proxmox-image-catalog) | – | – | – | [O](../../omarchy/docs/cli.md#bin-proxmox-image-catalog) | [L](../../linux/docs/cli.md#bin-proxmox-image-catalog) | [S](../../server/docs/cli.md#bin-proxmox-image-catalog) |
| `proxmox image download` | Have a node download an ISO or a container template, by URL or from the catalog. | [R](../../remote/docs/cli.md#proxmox-image-download) | – | – | – | [O](../../omarchy/docs/cli.md#bin-proxmox-image-download) | [L](../../linux/docs/cli.md#bin-proxmox-image-download) | [S](../../server/docs/cli.md#bin-proxmox-image-download) |
| `proxmox image remove` | Delete an ISO or a container template; it cannot be undone. | [R](../../remote/docs/cli.md#proxmox-image-remove) | – | – | – | [O](../../omarchy/docs/cli.md#bin-proxmox-image-remove) | [L](../../linux/docs/cli.md#bin-proxmox-image-remove) | [S](../../server/docs/cli.md#bin-proxmox-image-remove) |
| `proxmox bridges` | Network bridges of the nodes with state, address and comment. | [R](../../remote/docs/cli.md#proxmox-bridges) | – | – | – | [O](../../omarchy/docs/cli.md#bin-proxmox-bridges) | [L](../../linux/docs/cli.md#bin-proxmox-bridges) | [S](../../server/docs/cli.md#bin-proxmox-bridges) |
| `proxmox network` | Read, create, change or remove the network interfaces of a node, and apply or discard the pending changes. | [R](../../remote/docs/cli.md#proxmox-network) | – | – | – | [O](../../omarchy/docs/cli.md#bin-proxmox-network) | [L](../../linux/docs/cli.md#bin-proxmox-network) | [S](../../server/docs/cli.md#bin-proxmox-network) |
| `proxmox network list` | Network interfaces of the nodes with type, state, address, ports and start, and the changes not applied yet. | [R](../../remote/docs/cli.md#proxmox-network-list) | – | – | – | [O](../../omarchy/docs/cli.md#bin-proxmox-network-list) | [L](../../linux/docs/cli.md#bin-proxmox-network-list) | [S](../../server/docs/cli.md#bin-proxmox-network-list) |
| `proxmox network show` | One network interface of a node, with the guests, bridges and VLANs that use it. | [R](../../remote/docs/cli.md#proxmox-network-show) | – | – | – | [O](../../omarchy/docs/cli.md#bin-proxmox-network-show) | [L](../../linux/docs/cli.md#bin-proxmox-network-show) | [S](../../server/docs/cli.md#bin-proxmox-network-show) |
| `proxmox network create` | Create a bridge, a VLAN or a bond on a node; it is only in use after `proxmox network apply`. | [R](../../remote/docs/cli.md#proxmox-network-create) | – | – | – | [O](../../omarchy/docs/cli.md#bin-proxmox-network-create) | [L](../../linux/docs/cli.md#bin-proxmox-network-create) | [S](../../server/docs/cli.md#bin-proxmox-network-create) |
| `proxmox network set` | Change a network interface of a node; the change is only in use after `proxmox network apply`. | [R](../../remote/docs/cli.md#proxmox-network-set) | – | – | – | [O](../../omarchy/docs/cli.md#bin-proxmox-network-set) | [L](../../linux/docs/cli.md#bin-proxmox-network-set) | [S](../../server/docs/cli.md#bin-proxmox-network-set) |
| `proxmox network remove` | Remove a bridge, a VLAN or a bond of a node; it is only gone after `proxmox network apply`. | [R](../../remote/docs/cli.md#proxmox-network-remove) | – | – | – | [O](../../omarchy/docs/cli.md#bin-proxmox-network-remove) | [L](../../linux/docs/cli.md#bin-proxmox-network-remove) | [S](../../server/docs/cli.md#bin-proxmox-network-remove) |
| `proxmox network apply` | Put the pending network changes of a node in use, reloading its network. | [R](../../remote/docs/cli.md#proxmox-network-apply) | – | – | – | [O](../../omarchy/docs/cli.md#bin-proxmox-network-apply) | [L](../../linux/docs/cli.md#bin-proxmox-network-apply) | [S](../../server/docs/cli.md#bin-proxmox-network-apply) |
| `proxmox network revert` | Discard the pending network changes of a node; the network in use stays as it is. | [R](../../remote/docs/cli.md#proxmox-network-revert) | – | – | – | [O](../../omarchy/docs/cli.md#bin-proxmox-network-revert) | [L](../../linux/docs/cli.md#bin-proxmox-network-revert) | [S](../../server/docs/cli.md#bin-proxmox-network-revert) |
| `proxmox storage` | Storage of each node with type, content, usage and state; its subcommands read and change the definitions. | [R](../../remote/docs/cli.md#proxmox-storage) | – | – | – | [O](../../omarchy/docs/cli.md#bin-proxmox-storage) | [L](../../linux/docs/cli.md#bin-proxmox-storage) | [S](../../server/docs/cli.md#bin-proxmox-storage) |
| `proxmox storage list` | Defined storages with type, content, nodes and state, and the usage on each node. | [R](../../remote/docs/cli.md#proxmox-storage-list) | – | – | – | [O](../../omarchy/docs/cli.md#bin-proxmox-storage-list) | [L](../../linux/docs/cli.md#bin-proxmox-storage-list) | [S](../../server/docs/cli.md#bin-proxmox-storage-list) |
| `proxmox storage show` | One defined storage with the fields of its type, its usage and what uses it. | [R](../../remote/docs/cli.md#proxmox-storage-show) | – | – | – | [O](../../omarchy/docs/cli.md#bin-proxmox-storage-show) | [L](../../linux/docs/cli.md#bin-proxmox-storage-show) | [S](../../server/docs/cli.md#bin-proxmox-storage-show) |
| `proxmox storage create` | Define a storage over a folder, an NFS or CIFS server, a Proxmox Backup Server, LVM, LVM thin or ZFS. | [R](../../remote/docs/cli.md#proxmox-storage-create) | – | – | – | [O](../../omarchy/docs/cli.md#bin-proxmox-storage-create) | [L](../../linux/docs/cli.md#bin-proxmox-storage-create) | [S](../../server/docs/cli.md#bin-proxmox-storage-create) |
| `proxmox storage set` | Change a defined storage, its password or whether it is on. | [R](../../remote/docs/cli.md#proxmox-storage-set) | – | – | – | [O](../../omarchy/docs/cli.md#bin-proxmox-storage-set) | [L](../../linux/docs/cli.md#bin-proxmox-storage-set) | [S](../../server/docs/cli.md#bin-proxmox-storage-set) |
| `proxmox storage remove` | Take the definition of a storage out of Proxmox; its data stays where it is. | [R](../../remote/docs/cli.md#proxmox-storage-remove) | – | – | – | [O](../../omarchy/docs/cli.md#bin-proxmox-storage-remove) | [L](../../linux/docs/cli.md#bin-proxmox-storage-remove) | [S](../../server/docs/cli.md#bin-proxmox-storage-remove) |
| `proxmox access` | Users, groups, roles, API tokens and permissions of Proxmox, and what someone can do on a path. | [R](../../remote/docs/cli.md#proxmox-access) | – | – | – | [O](../../omarchy/docs/cli.md#bin-proxmox-access) | [L](../../linux/docs/cli.md#bin-proxmox-access) | [S](../../server/docs/cli.md#bin-proxmox-access) |
| `proxmox access user` | List, show, create, change or remove the users of Proxmox. | [R](../../remote/docs/cli.md#proxmox-access-user) | – | – | – | [O](../../omarchy/docs/cli.md#bin-proxmox-access-user) | [L](../../linux/docs/cli.md#bin-proxmox-access-user) | [S](../../server/docs/cli.md#bin-proxmox-access-user) |
| `proxmox access user list` | Users with realm, name, e-mail, groups, state, expiration and number of tokens. | [R](../../remote/docs/cli.md#proxmox-access-user-list) | – | – | – | [O](../../omarchy/docs/cli.md#bin-proxmox-access-user-list) | [L](../../linux/docs/cli.md#bin-proxmox-access-user-list) | [S](../../server/docs/cli.md#bin-proxmox-access-user-list) |
| `proxmox access user show` | One user with its groups, tokens and the permissions given to it and to its groups. | [R](../../remote/docs/cli.md#proxmox-access-user-show) | – | – | – | [O](../../omarchy/docs/cli.md#bin-proxmox-access-user-show) | [L](../../linux/docs/cli.md#bin-proxmox-access-user-show) | [S](../../server/docs/cli.md#bin-proxmox-access-user-show) |
| `proxmox access user create` | Create a user, with or without a password. | [R](../../remote/docs/cli.md#proxmox-access-user-create) | – | – | – | [O](../../omarchy/docs/cli.md#bin-proxmox-access-user-create) | [L](../../linux/docs/cli.md#bin-proxmox-access-user-create) | [S](../../server/docs/cli.md#bin-proxmox-access-user-create) |
| `proxmox access user set` | Change a user, its groups, its expiration or whether it is on. | [R](../../remote/docs/cli.md#proxmox-access-user-set) | – | – | – | [O](../../omarchy/docs/cli.md#bin-proxmox-access-user-set) | [L](../../linux/docs/cli.md#bin-proxmox-access-user-set) | [S](../../server/docs/cli.md#bin-proxmox-access-user-set) |
| `proxmox access user remove` | Remove a user, with its tokens and permissions. | [R](../../remote/docs/cli.md#proxmox-access-user-remove) | – | – | – | [O](../../omarchy/docs/cli.md#bin-proxmox-access-user-remove) | [L](../../linux/docs/cli.md#bin-proxmox-access-user-remove) | [S](../../server/docs/cli.md#bin-proxmox-access-user-remove) |
| `proxmox access group` | List, create, change or remove the groups of users. | [R](../../remote/docs/cli.md#proxmox-access-group) | – | – | – | [O](../../omarchy/docs/cli.md#bin-proxmox-access-group) | [L](../../linux/docs/cli.md#bin-proxmox-access-group) | [S](../../server/docs/cli.md#bin-proxmox-access-group) |
| `proxmox access group list` | Groups with their members and comment. | [R](../../remote/docs/cli.md#proxmox-access-group-list) | – | – | – | [O](../../omarchy/docs/cli.md#bin-proxmox-access-group-list) | [L](../../linux/docs/cli.md#bin-proxmox-access-group-list) | [S](../../server/docs/cli.md#bin-proxmox-access-group-list) |
| `proxmox access group create` | Create an empty group; its members are set in each user. | [R](../../remote/docs/cli.md#proxmox-access-group-create) | – | – | – | [O](../../omarchy/docs/cli.md#bin-proxmox-access-group-create) | [L](../../linux/docs/cli.md#bin-proxmox-access-group-create) | [S](../../server/docs/cli.md#bin-proxmox-access-group-create) |
| `proxmox access group set` | Change the comment of a group. | [R](../../remote/docs/cli.md#proxmox-access-group-set) | – | – | – | [O](../../omarchy/docs/cli.md#bin-proxmox-access-group-set) | [L](../../linux/docs/cli.md#bin-proxmox-access-group-set) | [S](../../server/docs/cli.md#bin-proxmox-access-group-set) |
| `proxmox access group remove` | Remove a group and its permissions; its members stay. | [R](../../remote/docs/cli.md#proxmox-access-group-remove) | – | – | – | [O](../../omarchy/docs/cli.md#bin-proxmox-access-group-remove) | [L](../../linux/docs/cli.md#bin-proxmox-access-group-remove) | [S](../../server/docs/cli.md#bin-proxmox-access-group-remove) |
| `proxmox access role` | List, show, create, change or remove the roles, which are sets of privileges. | [R](../../remote/docs/cli.md#proxmox-access-role) | – | – | – | [O](../../omarchy/docs/cli.md#bin-proxmox-access-role) | [L](../../linux/docs/cli.md#bin-proxmox-access-role) | [S](../../server/docs/cli.md#bin-proxmox-access-role) |
| `proxmox access role list` | Roles with their privileges, and whether they come with Proxmox. | [R](../../remote/docs/cli.md#proxmox-access-role-list) | – | – | – | [O](../../omarchy/docs/cli.md#bin-proxmox-access-role-list) | [L](../../linux/docs/cli.md#bin-proxmox-access-role-list) | [S](../../server/docs/cli.md#bin-proxmox-access-role-list) |
| `proxmox access role show` | One role with its privileges, and the paths and who has it there. | [R](../../remote/docs/cli.md#proxmox-access-role-show) | – | – | – | [O](../../omarchy/docs/cli.md#bin-proxmox-access-role-show) | [L](../../linux/docs/cli.md#bin-proxmox-access-role-show) | [S](../../server/docs/cli.md#bin-proxmox-access-role-show) |
| `proxmox access role create` | Create a role with the privileges given. | [R](../../remote/docs/cli.md#proxmox-access-role-create) | – | – | – | [O](../../omarchy/docs/cli.md#bin-proxmox-access-role-create) | [L](../../linux/docs/cli.md#bin-proxmox-access-role-create) | [S](../../server/docs/cli.md#bin-proxmox-access-role-create) |
| `proxmox access role set` | Change the privileges of a role, for everyone who has it. | [R](../../remote/docs/cli.md#proxmox-access-role-set) | – | – | – | [O](../../omarchy/docs/cli.md#bin-proxmox-access-role-set) | [L](../../linux/docs/cli.md#bin-proxmox-access-role-set) | [S](../../server/docs/cli.md#bin-proxmox-access-role-set) |
| `proxmox access role remove` | Remove a role that no permission has. | [R](../../remote/docs/cli.md#proxmox-access-role-remove) | – | – | – | [O](../../omarchy/docs/cli.md#bin-proxmox-access-role-remove) | [L](../../linux/docs/cli.md#bin-proxmox-access-role-remove) | [S](../../server/docs/cli.md#bin-proxmox-access-role-remove) |
| `proxmox access token` | List, create, change or remove the API tokens of the users. | [R](../../remote/docs/cli.md#proxmox-access-token) | – | – | – | [O](../../omarchy/docs/cli.md#bin-proxmox-access-token) | [L](../../linux/docs/cli.md#bin-proxmox-access-token) | [S](../../server/docs/cli.md#bin-proxmox-access-token) |
| `proxmox access token list` | API tokens of every user, without their secrets, which Proxmox does not give. | [R](../../remote/docs/cli.md#proxmox-access-token-list) | – | – | – | [O](../../omarchy/docs/cli.md#bin-proxmox-access-token-list) | [L](../../linux/docs/cli.md#bin-proxmox-access-token-list) | [S](../../server/docs/cli.md#bin-proxmox-access-token-list) |
| `proxmox access token create` | Create an API token and show its secret once, or save it as a connection. | [R](../../remote/docs/cli.md#proxmox-access-token-create) | – | – | – | [O](../../omarchy/docs/cli.md#bin-proxmox-access-token-create) | [L](../../linux/docs/cli.md#bin-proxmox-access-token-create) | [S](../../server/docs/cli.md#bin-proxmox-access-token-create) |
| `proxmox access token set` | Change the comment, the expiration or the separation of the privileges of a token; its secret stays. | [R](../../remote/docs/cli.md#proxmox-access-token-set) | – | – | – | [O](../../omarchy/docs/cli.md#bin-proxmox-access-token-set) | [L](../../linux/docs/cli.md#bin-proxmox-access-token-set) | [S](../../server/docs/cli.md#bin-proxmox-access-token-set) |
| `proxmox access token remove` | Remove a token and its permissions; what uses it stops working. | [R](../../remote/docs/cli.md#proxmox-access-token-remove) | – | – | – | [O](../../omarchy/docs/cli.md#bin-proxmox-access-token-remove) | [L](../../linux/docs/cli.md#bin-proxmox-access-token-remove) | [S](../../server/docs/cli.md#bin-proxmox-access-token-remove) |
| `proxmox access acl` | List, give or take the permissions: a role on a path for a user, a group or a token. | [R](../../remote/docs/cli.md#proxmox-access-acl) | – | – | – | [O](../../omarchy/docs/cli.md#bin-proxmox-access-acl) | [L](../../linux/docs/cli.md#bin-proxmox-access-acl) | [S](../../server/docs/cli.md#bin-proxmox-access-acl) |
| `proxmox access acl list` | Permissions as they were given, with path, who has it, role and whether it goes to what is below. | [R](../../remote/docs/cli.md#proxmox-access-acl-list) | – | – | – | [O](../../omarchy/docs/cli.md#bin-proxmox-access-acl-list) | [L](../../linux/docs/cli.md#bin-proxmox-access-acl-list) | [S](../../server/docs/cli.md#bin-proxmox-access-acl-list) |
| `proxmox access acl grant` | Give a role on a path to a user, a group or a token. | [R](../../remote/docs/cli.md#proxmox-access-acl-grant) | – | – | – | [O](../../omarchy/docs/cli.md#bin-proxmox-access-acl-grant) | [L](../../linux/docs/cli.md#bin-proxmox-access-acl-grant) | [S](../../server/docs/cli.md#bin-proxmox-access-acl-grant) |
| `proxmox access acl revoke` | Take a role on a path from a user, a group or a token. | [R](../../remote/docs/cli.md#proxmox-access-acl-revoke) | – | – | – | [O](../../omarchy/docs/cli.md#bin-proxmox-access-acl-revoke) | [L](../../linux/docs/cli.md#bin-proxmox-access-acl-revoke) | [S](../../server/docs/cli.md#bin-proxmox-access-acl-revoke) |
| `proxmox access permissions` | Privileges in effect, as Proxmox adds up groups, roles and paths. | [R](../../remote/docs/cli.md#proxmox-access-permissions) | – | – | – | [O](../../omarchy/docs/cli.md#bin-proxmox-access-permissions) | [L](../../linux/docs/cli.md#bin-proxmox-access-permissions) | [S](../../server/docs/cli.md#bin-proxmox-access-permissions) |

### `about`

| Command | Descrição | R | M | W | WS | O | L | S |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `about` | Show version, executable, runtime, platform and credits. | [R](../../remote/docs/cli.md#about) | [M](../../platforms/macos/docs/cli.md#bin-about) | [W](../../platforms/windows/docs/cli.md#bin-about) | [WS](../../platforms/wsl/docs/cli.md#bin-about) | [O](../../omarchy/docs/cli.md#bin-about) | [L](../../linux/docs/cli.md#bin-about) | [S](../../server/docs/cli.md#bin-about) |

### `config`

| Command | Descrição | R | M | W | WS | O | L | S |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `config` | Read and write preferences in ~/.setupvibe/settings.json. | [R](../../remote/docs/cli.md#config) | [M](../../platforms/macos/docs/cli.md#bin-config) | [W](../../platforms/windows/docs/cli.md#bin-config) | [WS](../../platforms/wsl/docs/cli.md#bin-config) | [O](../../omarchy/docs/cli.md#bin-config) | [L](../../linux/docs/cli.md#bin-config) | [S](../../server/docs/cli.md#bin-config) |
| `config list` | List every key with its effective value (file merged with defaults). | [R](../../remote/docs/cli.md#config-list) | [M](../../platforms/macos/docs/cli.md#bin-config-list) | [W](../../platforms/windows/docs/cli.md#bin-config-list) | [WS](../../platforms/wsl/docs/cli.md#bin-config-list) | [O](../../omarchy/docs/cli.md#bin-config-list) | [L](../../linux/docs/cli.md#bin-config-list) | [S](../../server/docs/cli.md#bin-config-list) |
| `config get` | Show the value of a key. | [R](../../remote/docs/cli.md#config-get) | [M](../../platforms/macos/docs/cli.md#bin-config-get) | [W](../../platforms/windows/docs/cli.md#bin-config-get) | [WS](../../platforms/wsl/docs/cli.md#bin-config-get) | [O](../../omarchy/docs/cli.md#bin-config-get) | [L](../../linux/docs/cli.md#bin-config-get) | [S](../../server/docs/cli.md#bin-config-get) |
| `config set` | Write a value to settings.json, converting the type according to the schema. | [R](../../remote/docs/cli.md#config-set) | [M](../../platforms/macos/docs/cli.md#bin-config-set) | [W](../../platforms/windows/docs/cli.md#bin-config-set) | [WS](../../platforms/wsl/docs/cli.md#bin-config-set) | [O](../../omarchy/docs/cli.md#bin-config-set) | [L](../../linux/docs/cli.md#bin-config-set) | [S](../../server/docs/cli.md#bin-config-set) |
| `config unset` | Remove a key from the file. The key falls back to its default, if any. | [R](../../remote/docs/cli.md#config-unset) | [M](../../platforms/macos/docs/cli.md#bin-config-unset) | [W](../../platforms/windows/docs/cli.md#bin-config-unset) | [WS](../../platforms/wsl/docs/cli.md#bin-config-unset) | [O](../../omarchy/docs/cli.md#bin-config-unset) | [L](../../linux/docs/cli.md#bin-config-unset) | [S](../../server/docs/cli.md#bin-config-unset) |
| `config path` | Print the data directory and file paths. | [R](../../remote/docs/cli.md#config-path) | [M](../../platforms/macos/docs/cli.md#bin-config-path) | [W](../../platforms/windows/docs/cli.md#bin-config-path) | [WS](../../platforms/wsl/docs/cli.md#bin-config-path) | [O](../../omarchy/docs/cli.md#bin-config-path) | [L](../../linux/docs/cli.md#bin-config-path) | [S](../../server/docs/cli.md#bin-config-path) |
| `config schema` | List the known keys with type, default and description. | [R](../../remote/docs/cli.md#config-schema) | [M](../../platforms/macos/docs/cli.md#bin-config-schema) | [W](../../platforms/windows/docs/cli.md#bin-config-schema) | [WS](../../platforms/wsl/docs/cli.md#bin-config-schema) | [O](../../omarchy/docs/cli.md#bin-config-schema) | [L](../../linux/docs/cli.md#bin-config-schema) | [S](../../server/docs/cli.md#bin-config-schema) |
| `config export` | Write the selection and identity as an answers file for config import and auto --config. | [R](../../remote/docs/cli.md#config-export) | [M](../../platforms/macos/docs/cli.md#bin-config-export) | [W](../../platforms/windows/docs/cli.md#bin-config-export) | – | [O](../../omarchy/docs/cli.md#bin-config-export) | [L](../../linux/docs/cli.md#bin-config-export) | [S](../../server/docs/cli.md#bin-config-export) |
| `config import` | Install the items and Git identity of an answers file exported from another machine. | [R](../../remote/docs/cli.md#config-import) | [M](../../platforms/macos/docs/cli.md#bin-config-import) | [W](../../platforms/windows/docs/cli.md#bin-config-import) | – | [O](../../omarchy/docs/cli.md#bin-config-import) | [L](../../linux/docs/cli.md#bin-config-import) | [S](../../server/docs/cli.md#bin-config-import) |

### `credentials`

| Command | Descrição | R | M | W | WS | O | L | S |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `credentials` | Store encrypted secrets (AES-256-GCM) in ~/.setupvibe/credentials.json. | [R](../../remote/docs/cli.md#credentials) | [M](../../platforms/macos/docs/cli.md#bin-credentials) | [W](../../platforms/windows/docs/cli.md#bin-credentials) | [WS](../../platforms/wsl/docs/cli.md#bin-credentials) | [O](../../omarchy/docs/cli.md#bin-credentials) | [L](../../linux/docs/cli.md#bin-credentials) | [S](../../server/docs/cli.md#bin-credentials) |
| `credentials set` | Save or replace a credential. The value is read without echo or from stdin. | [R](../../remote/docs/cli.md#credentials-set) | [M](../../platforms/macos/docs/cli.md#bin-credentials-set) | [W](../../platforms/windows/docs/cli.md#bin-credentials-set) | [WS](../../platforms/wsl/docs/cli.md#bin-credentials-set) | [O](../../omarchy/docs/cli.md#bin-credentials-set) | [L](../../linux/docs/cli.md#bin-credentials-set) | [S](../../server/docs/cli.md#bin-credentials-set) |
| `credentials get` | Show a masked credential. Use --reveal for the full value. | [R](../../remote/docs/cli.md#credentials-get) | [M](../../platforms/macos/docs/cli.md#bin-credentials-get) | [W](../../platforms/windows/docs/cli.md#bin-credentials-get) | [WS](../../platforms/wsl/docs/cli.md#bin-credentials-get) | [O](../../omarchy/docs/cli.md#bin-credentials-get) | [L](../../linux/docs/cli.md#bin-credentials-get) | [S](../../server/docs/cli.md#bin-credentials-get) |
| `credentials list` | List saved names. Never shows values. | [R](../../remote/docs/cli.md#credentials-list) | [M](../../platforms/macos/docs/cli.md#bin-credentials-list) | [W](../../platforms/windows/docs/cli.md#bin-credentials-list) | [WS](../../platforms/wsl/docs/cli.md#bin-credentials-list) | [O](../../omarchy/docs/cli.md#bin-credentials-list) | [L](../../linux/docs/cli.md#bin-credentials-list) | [S](../../server/docs/cli.md#bin-credentials-list) |
| `credentials remove` | Remove a credential from the vault. | [R](../../remote/docs/cli.md#credentials-remove) | [M](../../platforms/macos/docs/cli.md#bin-credentials-remove) | [W](../../platforms/windows/docs/cli.md#bin-credentials-remove) | [WS](../../platforms/wsl/docs/cli.md#bin-credentials-remove) | [O](../../omarchy/docs/cli.md#bin-credentials-remove) | [L](../../linux/docs/cli.md#bin-credentials-remove) | [S](../../server/docs/cli.md#bin-credentials-remove) |
| `credentials status` | Show file, master key source and number of credentials. | [R](../../remote/docs/cli.md#credentials-status) | [M](../../platforms/macos/docs/cli.md#bin-credentials-status) | [W](../../platforms/windows/docs/cli.md#bin-credentials-status) | [WS](../../platforms/wsl/docs/cli.md#bin-credentials-status) | [O](../../omarchy/docs/cli.md#bin-credentials-status) | [L](../../linux/docs/cli.md#bin-credentials-status) | [S](../../server/docs/cli.md#bin-credentials-status) |
| `credentials clear` | Delete credentials.json entirely. Keeps master.key. Asks for confirmation on a terminal. | [R](../../remote/docs/cli.md#credentials-clear) | [M](../../platforms/macos/docs/cli.md#bin-credentials-clear) | [W](../../platforms/windows/docs/cli.md#bin-credentials-clear) | [WS](../../platforms/wsl/docs/cli.md#bin-credentials-clear) | [O](../../omarchy/docs/cli.md#bin-credentials-clear) | [L](../../linux/docs/cli.md#bin-credentials-clear) | [S](../../server/docs/cli.md#bin-credentials-clear) |
| `credentials rotate-key` | Re-encrypt the existing vault with a new master key and write master.key with mode 0600. | [R](../../remote/docs/cli.md#credentials-rotate-key) | [M](../../platforms/macos/docs/cli.md#bin-credentials-rotate-key) | [W](../../platforms/windows/docs/cli.md#bin-credentials-rotate-key) | [WS](../../platforms/wsl/docs/cli.md#bin-credentials-rotate-key) | [O](../../omarchy/docs/cli.md#bin-credentials-rotate-key) | [L](../../linux/docs/cli.md#bin-credentials-rotate-key) | [S](../../server/docs/cli.md#bin-credentials-rotate-key) |

### `mcp`

| Command | Descrição | R | M | W | WS | O | L | S |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `mcp` | Start the MCP server (stdio) with tools, resources and prompts for agents. | [R](../../remote/docs/cli.md#mcp) | [M](../../platforms/macos/docs/cli.md#bin-mcp) | [W](../../platforms/windows/docs/cli.md#bin-mcp) | [WS](../../platforms/wsl/docs/cli.md#bin-mcp) | [O](../../omarchy/docs/cli.md#bin-mcp) | [L](../../linux/docs/cli.md#bin-mcp) | [S](../../server/docs/cli.md#bin-mcp) |
| `mcp install` | Configure the SetupVibe MCP server in Claude Code, Codex and OpenCode. | [R](../../remote/docs/cli.md#mcp-install) | [M](../../platforms/macos/docs/cli.md#bin-mcp-install) | [W](../../platforms/windows/docs/cli.md#bin-mcp-install) | [WS](../../platforms/wsl/docs/cli.md#bin-mcp-install) | [O](../../omarchy/docs/cli.md#bin-mcp-install) | [L](../../linux/docs/cli.md#bin-mcp-install) | [S](../../server/docs/cli.md#bin-mcp-install) |

### `docs`

| Command | Descrição | R | M | W | WS | O | L | S |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `docs` | Print the embedded documentation, whole or by topic. Same effect as --skill. | [R](../../remote/docs/cli.md#docs) | [M](../../platforms/macos/docs/cli.md#bin-docs) | [W](../../platforms/windows/docs/cli.md#bin-docs) | [WS](../../platforms/wsl/docs/cli.md#bin-docs) | [O](../../omarchy/docs/cli.md#bin-docs) | [L](../../linux/docs/cli.md#bin-docs) | [S](../../server/docs/cli.md#bin-docs) |

### `doctor`

| Command | Descrição | R | M | W | WS | O | L | S |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `doctor` | Check the runtime, SetupVibe state, pending prerequisites, items and SetupVibe 1 leftovers; --fix applies the safe fixes. | [R](../../remote/docs/cli.md#doctor) | [M](../../platforms/macos/docs/cli.md#bin-doctor) | [W](../../platforms/windows/docs/cli.md#bin-doctor) | [WS](../../platforms/wsl/docs/cli.md#bin-doctor) | [O](../../omarchy/docs/cli.md#bin-doctor) | [L](../../linux/docs/cli.md#bin-doctor) | [S](../../server/docs/cli.md#bin-doctor) |

### `completion`

| Command | Descrição | R | M | W | WS | O | L | S |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `completion` | Print a registry-generated completion script for bash, zsh, fish or PowerShell. | [R](../../remote/docs/cli.md#completion) | [M](../../platforms/macos/docs/cli.md#bin-completion) | [W](../../platforms/windows/docs/cli.md#bin-completion) | [WS](../../platforms/wsl/docs/cli.md#bin-completion) | [O](../../omarchy/docs/cli.md#bin-completion) | [L](../../linux/docs/cli.md#bin-completion) | [S](../../server/docs/cli.md#bin-completion) |

### `distro`

| Command | Descrição | R | M | W | WS | O | L | S |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `distro` | Manage the WSL 2 distributions of this Windows user. | – | – | – | [WS](../../platforms/wsl/docs/cli.md#bin-distro) | – | – | – |
| `distro list` | List registered distributions or the images offered online. | – | – | – | [WS](../../platforms/wsl/docs/cli.md#bin-distro-list) | – | – | – |
| `distro install` | Install Debian or adopt the Debian distribution with this name. | – | – | – | [WS](../../platforms/wsl/docs/cli.md#bin-distro-install) | – | – | – |
| `distro status` | Show the registration and the guest state. | – | – | – | [WS](../../platforms/wsl/docs/cli.md#bin-distro-status) | – | – | – |
| `distro start` | Start the distribution. | – | – | – | [WS](../../platforms/wsl/docs/cli.md#bin-distro-start) | – | – | – |
| `distro stop` | Shut the distribution down. | – | – | – | [WS](../../platforms/wsl/docs/cli.md#bin-distro-stop) | – | – | – |
| `distro shell` | Open a terminal in the distribution. | – | – | – | [WS](../../platforms/wsl/docs/cli.md#bin-distro-shell) | – | – | – |
| `distro provision` | Prepare the Remote edition inside the Debian distribution. | – | – | – | [WS](../../platforms/wsl/docs/cli.md#bin-distro-provision) | – | – | – |
| `distro export` | Export the distribution to a new file. | – | – | – | [WS](../../platforms/wsl/docs/cli.md#bin-distro-export) | – | – | – |
| `distro import` | Import an export file as a new WSL 2 distribution. | – | – | – | [WS](../../platforms/wsl/docs/cli.md#bin-distro-import) | – | – | – |
| `distro remove` | Unregister the distribution and erase its data after confirmation. | – | – | – | [WS](../../platforms/wsl/docs/cli.md#bin-distro-remove) | – | – | – |

### `qemu`

| Command | Descrição | R | M | W | WS | O | L | S |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `qemu` | Debian virtual machines on Omarchy. | – | – | – | – | [O](../../omarchy/docs/cli.md#bin-qemu) | – | – |
| `qemu doctor` | Check KVM, the required programs, memory and disk. | – | – | – | – | [O](../../omarchy/docs/cli.md#bin-qemu-doctor) | – | – |
| `qemu init` | Install the virtualization programs and check KVM. | – | – | – | – | [O](../../omarchy/docs/cli.md#bin-qemu-init) | – | – |
| `qemu iso` | Debian installation media for QEMU. | – | – | – | – | [O](../../omarchy/docs/cli.md#bin-qemu-iso) | – | – |
| `qemu iso list` | List the cached Debian media. | – | – | – | – | [O](../../omarchy/docs/cli.md#bin-qemu-iso-list) | – | – |
| `qemu iso fetch` | Download the Debian netinst image and verify its signature and SHA-256. | – | – | – | – | [O](../../omarchy/docs/cli.md#bin-qemu-iso-fetch) | – | – |
| `qemu vm` | Debian virtual machines with KVM. | – | – | – | – | [O](../../omarchy/docs/cli.md#bin-qemu-vm) | – | – |
| `qemu vm list` | List the active definitions and the state of each VM. | – | – | – | – | [O](../../omarchy/docs/cli.md#bin-qemu-vm-list) | – | – |
| `qemu vm status` | Show the process, the medium, the SSH port and the disk. | – | – | – | – | [O](../../omarchy/docs/cli.md#bin-qemu-vm-status) | – | – |
| `qemu vm create` | Create a definition with a persistent disk. | – | – | – | – | [O](../../omarchy/docs/cli.md#bin-qemu-vm-create) | – | – |
| `qemu vm start` | Start QEMU with KVM and a private network. | – | – | – | – | [O](../../omarchy/docs/cli.md#bin-qemu-vm-start) | – | – |
| `qemu vm stop` | Request an ACPI shutdown and check that the process exits. | – | – | – | – | [O](../../omarchy/docs/cli.md#bin-qemu-vm-stop) | – | – |
| `qemu vm eject` | Remove the medium from the definition for the next boot. | – | – | – | – | [O](../../omarchy/docs/cli.md#bin-qemu-vm-eject) | – | – |
| `qemu vm console` | Open the graphical console through the private socket. | – | – | – | – | [O](../../omarchy/docs/cli.md#bin-qemu-vm-console) | – | – |
| `qemu vm provision` | Check the pinned SSH host identity and prepare the Remote edition in the guest. | – | – | – | – | [O](../../omarchy/docs/cli.md#bin-qemu-vm-provision) | – | – |
| `qemu vm rekey` | Replace the SSH host key pinned for the VM after showing the old and the new fingerprint. | – | – | – | – | [O](../../omarchy/docs/cli.md#bin-qemu-vm-rekey) | – | – |
| `qemu vm remove` | Remove the definition; the disk is kept unless --delete-disk is given. | – | – | – | – | [O](../../omarchy/docs/cli.md#bin-qemu-vm-remove) | – | – |

### `pack`

| Command | Descrição | R | M | W | WS | O | L | S |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `pack` | Inspect and manage the Promovaweb pack for Omarchy. | – | – | – | – | [O](../../omarchy/docs/cli.md#bin-pack) | – | – |
| `pack list` | List packs and their components. | – | – | – | – | [O](../../omarchy/docs/cli.md#bin-pack-list) | – | – |
| `pack show` | Inspect files, dependencies, authorship and license. | – | – | – | – | [O](../../omarchy/docs/cli.md#bin-pack-show) | – | – |
| `pack install` | Install the selected components. | – | – | – | – | [O](../../omarchy/docs/cli.md#bin-pack-install) | – | – |
| `pack update` | Update managed files that retain their installed contents. | – | – | – | – | [O](../../omarchy/docs/cli.md#bin-pack-update) | – | – |
| `pack remove` | Remove the selected components and restore backups. | – | – | – | – | [O](../../omarchy/docs/cli.md#bin-pack-remove) | – | – |

### `security`

| Command | Descrição | R | M | W | WS | O | L | S |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `security` | Manage the shared security module. | – | – | – | – | – | [L](../../linux/docs/cli.md#bin-security) | [S](../../server/docs/cli.md#bin-security) |
| `security apply` | Apply the firewall, fail2ban, automatic updates, SSH key-only login and time sync. | – | – | – | – | – | [L](../../linux/docs/cli.md#bin-security-apply) | [S](../../server/docs/cli.md#bin-security-apply) |
| `security remove` | Undo the security module from the state recorded before it was applied; packages stay installed. | – | – | – | – | – | [L](../../linux/docs/cli.md#bin-security-remove) | [S](../../server/docs/cli.md#bin-security-remove) |

### `swarm`

| Command | Descrição | R | M | W | WS | O | L | S |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `swarm` | Docker Swarm helpers for managers. | – | – | – | – | – | – | [S](../../server/docs/cli.md#bin-swarm) |
| `swarm token` | Print the join token of this Swarm manager for workers or managers. | – | – | – | – | – | – | [S](../../server/docs/cli.md#bin-swarm-token) |

<!-- setupvibe:catalog:end -->

Voltar para a [documentação principal](../README.md).
