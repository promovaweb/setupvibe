# TUI

The terminal interface of the WSL edition opens with `{{bin}}` without arguments or with `{{bin}} tui`, on an interactive terminal such as Windows Terminal. Outside a TTY, the process exits with exit code 8. Outside a Windows x64 client, it exits with 11.

```powershell
{{bin}}   # opens the TUI on the Home
{{bin}} tui --tab wsl   # opens straight on the WSL module
{{bin}} config set tui.initialTab wsl   # the WSL module becomes the initial one
```

## Home and modules

The TUI opens on the **Home** (`overview`), a bento grid with one card per module. The numbers follow the module order, not the grid position.

| Number and module | Id | What the card summarizes |
| --- | --- | --- |
| 1 Logs | `logs` | the last run and the failed events |
| 2 Tailscale | `tailscale` | state, IP, tailnet and online machines of the Windows client |
| 3 System | `machine` | host CPU, RAM and processes |
| 4 About | `about` | version, edition, update, system and language |
| 5 WSL | `wsl` | registered distributions, how many are running and up to five names; it sits on the first row, next to Machine, twice as wide |
| 6 Ansible | `ansible` | how many projects are registered and the state of the key of each one, with the ones that have a problem first |

WSL does not have the Inventory, Users and Doctor modules of the other editions: the host has no `install` or `remove`, the accounts live inside the distribution and the WSL diagnosis is in the WSL module. The first grid row holds Machine, WSL and Ansible; the second, Tailscale, Logs and About. The next step strip points to the WSL module.

With no registered distribution, the WSL card shows `○ No distribution. Open to install Debian.`

![WSL TUI Home: module cards with a live summary and the next step](../../../../docs/images/tui/en/wsl-inicio.png)

**Header.** The first line shows the `▲ SetupVibe` badge, the version, the `[wsl]` edition, where you are, the `PT · EN` switch, the theme button and a clock. Inside a module, the top shows **← Back**, the module name and what it shows.

**Footer.** The bottom bar shows the module keys and, after a `│`, the global ones. When the width does not fit them all, `?` and `q` always stay. Each key in the bar is also a button.

**Icons, language, themes and mouse.** Icons use the Nerd Font; on a terminal without it, use `{{bin}} config set tui.icons false` or `SETUPVIBE_ICONS=0`. The `L` key switches the language and writes `tui.language`; `SETUPVIBE_LANG` pins the language. `T` switches the brightness mode (`night` default, `day` or `terminal` in ANSI) and writes `tui.theme`; `P` opens the selector for the 21 truecolor themes and writes `tui.palette`, independently. With `tui.mouse` on, a click on a card opens the module and the wheel scrolls lists.

The 21 themes, in selector order:

| Id | Name | Idea |
| --- | --- | --- |
| `marinho` | Navy | Default. Deep navy, slate and lime. |
| `petroleo` | Petrol | The previous theme, kept for existing users. |
| `marca` | SetupVibe | The official colors from the brand/ folder. |
| `monocromo` | Monochrome | High contrast, without an accent hue. |
| `ambar` | Amber | Warm amber phosphor monitor. |
| `fosforo` | Phosphor | Classic green phosphor terminal. |
| `floresta` | Forest | Deep forest green with sand. |
| `oceano` | Ocean | Deep ocean teal with coral. |
| `ameixa` | Plum | Dark plum with rose. |
| `vinho` | Wine | Burgundy with gold. |
| `cobre` | Copper | Warm charcoal with copper. |
| `promovaweb` | Promovaweb | Official Promovaweb brand colors, deep petrol and turquoise. |
| `tokyonight` | Tokyo Night | The classic SetupVibe TUI palette, in night and Tokyo Day modes. |
| `indigo` | Indigo | Deep slate with electric indigo. |
| `ametista` | Amethyst | Dark stone with mineral violet. |
| `carmim` | Crimson | Dark obsidian with crimson red. |
| `brasa` | Ember | Forge charcoal with vivid orange. |
| `farol` | Beacon | Dark basalt with signal yellow. |
| `fucsia` | Fuchsia | Cool night with vivid magenta. |
| `jade` | Jade | Green slate with mineral jade. |
| `linho` | Linen | Warm cream paper with olive and a light sidebar, crafted for light mode. |

## Global keys

| Key | Action |
| --- | --- |
| `←` `↑` `↓` `→`, `h` `j` `k` `l` | on the Home, moves between cards |
| `enter` | on the Home, opens the selected card |
| `u` | on the Home, rereads the state and refreshes the cards |
| `1` to `6` | opens the module with that number, from anywhere |
| `esc` | back to the Home; does nothing on the Home |
| `E` | opens the edition menu |
| `L` | switches the language (PT · EN) |
| `T` | switches the brightness mode (`night`, `day` and `terminal`) without changing `tui.palette` |
| `P` | opens the selector for the 21 truecolor themes and saves to `tui.palette` (independent from `T`) |
| `?` | shows or hides the key help |
| `q` | quits |

![Edition picker opened with E, with WSL suggested](../../../../docs/images/tui/en/wsl-edicao.png)

With the help open, only `?`, `esc` and `q` act. While a WSL action runs, only the global keys act.

![Help open on the WSL Home, listing the global keys](../../../../docs/images/tui/en/wsl-inicio-ajuda.png)

## Keys by module

| Module | Key | Action |
| --- | --- | --- |
| Logs | `j` `k` | changes the run shown |
| Tailscale | `Tab`, `j` `k`, `↓` `↑`, `n`, `u` | switch the view (This machine, Machines and Diagnosis), choose the machine, run `netcheck` and reload the state |
| Tailscale | `n` | runs the network test (`netcheck`) |
| Tailscale | `u` | reloads the local client state |
| System | `[` `]` | switch section (Overview, CPU and load, Memory, Disk, Network, Containers) |
| System | `p` | cycle history period (24 h, 48 h, 72 h, Week) |
| System | `u` | reloads the system reading |
| About | `U` | upgrades the binary from the `SEMVER` file on branch `v2` (`--dry-run` plan, `s` confirmation, progress and result) |
| About | `u` | refreshes the version check from the `SEMVER` file |
| WSL | `Tab` | switches focus between the distributions and the actions |
| WSL | `Enter` | opens the distribution actions or the chosen action |
| WSL | `u` | rereads the distributions |
| WSL | `/` | filters the distributions by name |
| WSL | `↑` `↓`, `j` `k` | picks the distribution or the action |
| WSL | `PgUp` `PgDn` | scrolls the details panel |
| WSL | `Enter`, `Esc` | in a field or the filter, continues or cancels |
| WSL | `s` | in the plan, confirms and runs |
| WSL | `Esc`, `n`, `Backspace` | in the plan, cancels |
| WSL | `Enter`, `u`, `Esc` | in the result, back to the list |
| Ansible | `↑` `↓`, `j` `k` | chooses the project, the machine, the group, the secret or the environment |
| Ansible | `Enter` | opens the project; in **Diagnosis**, opens the key that is missing; in **Playbooks** and **History**, loads the details of the selected item |
| Ansible | `←` `→`, `h` `l` | change the part: **Machines**, **Secrets**, **Keys**, **Diagnosis**, **Playbooks** and **History** |
| Ansible | `n` | on projects, registers a folder; in **Machines**, creates a machine; in **Secrets**, creates a secret |
| Ansible | `i` | on projects, creates a project; in **Keys**, imports a copy of the key |
| Ansible | `e` | on projects, points to the new folder when the old one is gone; in **Machines**, edits; in **Secrets**, changes the value |
| Ansible | `d` | takes the project out of the list or removes the machine, the group, the secret or the key |
| Ansible | `g` | in **Machines**, creates a group; in **Secrets** and **Keys**, generates a random value |
| Ansible | `v`, `x` | in **Machines**, `v` sets a variable and `x` takes one out; in **Playbooks**, `v` checks syntax |
| Ansible | `t` | in **Machines**, tests the connection of what is chosen; in **Keys**, changes the key or finishes a change |
| Ansible | `f` | in **Machines**, reads the system, the memory, the disks and the addresses of the machine |
| Ansible | `p` | in **Secrets**, encrypts an open value found in the files |
| Ansible | `r`, `s` | in **Keys**, `r` saves the key your team already uses and `s` exports a copy; in **Playbooks**, `s` simulates and `r` runs; in **History**, `r` retries failed machines |
| Ansible | `a`, `c` | in **Playbooks**, `a` opens the ad-hoc command form; during a live execution, `c` asks for confirmation to cancel |
| Ansible | `o` | in **Machines**, **Secrets** and **Playbooks**, changes the environment |
| Ansible | `/` | filters projects, machines, secrets, playbooks or executions; `Enter` applies and `Esc` clears |
| Ansible | `u` | reads again |
| Ansible | `PgUp` `PgDn` | scroll the panel or the plan |
| Ansible | `Esc` | goes back to the list of projects; in the plan, cancels |

## The WSL module

The module shows the WSL 2 distributions of this Windows user: state, actions and Remote preparation. On the left is the distribution list, with the `running` or `stopped` state; on the right, the details panel of the chosen one: instance, state, distribution, WSL version, default user and network, and, for the host, virtualization, hypervisor, WSL installed, ready and pending restart. With no distribution, the list shows `○ No distribution registered.` and a hint that `Tab` opens the actions to install or adopt Debian, or to import an exported distribution.

![WSL WSL screen: list on the left and details of the selected instance](../../../../docs/images/tui/en/wsl-wsl.png)

![WSL WSL screen with no instances](../../../../docs/images/tui/en/wsl-wsl-vazio.png)

![WSL WSL screen filtered by name](../../../../docs/images/tui/en/wsl-wsl-filtro.png)

`Tab` leads to the actions. The actions of a distribution are:

| Action | Equivalent command | Asks for |
| --- | --- | --- |
| View state | `{{bin}} distro status <name>` | nothing |
| Start | `{{bin}} distro start <name>` | nothing |
| Stop | `{{bin}} distro stop <name>` | nothing |
| Open shell | `{{bin}} distro shell <name>` | nothing; hands the terminal to WSL |
| Prepare Remote | `{{bin}} distro provision <name> --user <login>` | the login |
| Export distribution | `{{bin}} distro export <name> <file>` | the file |
| Remove distribution | `{{bin}} distro remove <name> --confirm <name>` | the confirmation, with a data-loss warning |

![Actions of the stopped instance on the WSL WSL screen](../../../../docs/images/tui/en/wsl-wsl-acoes.png)

![Removal confirmation on the WSL WSL screen, with the warning and --confirm](../../../../docs/images/tui/en/wsl-wsl-confirmacao.png)

The host actions are:

| Action | Equivalent command | Asks for |
| --- | --- | --- |
| Diagnose host | `{{bin}} doctor` | nothing |
| Prepare host | `{{bin}} init` | nothing; warns that it makes WSL 2 the default and installs or adopts Debian |
| List online images | `{{bin}} distro list --available` | nothing |
| Install or adopt Debian | `{{bin}} distro install <name>` | the name, with `Debian` as the default |
| Import distribution | `{{bin}} distro import <name> <file> --dir <folder>` | the name, the file and the folder |

Every action that changes the host first shows the plan with the equivalent CLI line. `s` confirms; `Esc`, `n` or `Backspace` cancel. The result shows the command envelope; `Enter`, `u` or `Esc` go back to the list. Actions run the CLI itself in another process, with the same refusals and exit codes described in [cli.md](cli.md).

![--dry-run plan of an action on the WSL WSL screen, before confirming](../../../../docs/images/tui/en/wsl-wsl-plano.png)

![Action in progress on the WSL WSL screen](../../../../docs/images/tui/en/wsl-wsl-progresso.png)

![Action result on the WSL WSL screen](../../../../docs/images/tui/en/wsl-wsl-resultado.png)

![WSL WSL screen with insufficient permission](../../../../docs/images/tui/en/wsl-wsl-erro.png)

![Help of the WSL WSL screen](../../../../docs/images/tui/en/wsl-wsl-ajuda.png)

## The other modules in WSL

**Logs.** The runs in `~/.setupvibe/logs`, such as those of `mcp install`. With no run, the screen says that SetupVibe plans on this host, such as `mcp install`, write their run log there.

![WSL Logs: runs and the events of the selected one](../../../../docs/images/tui/en/wsl-logs.png)

**Tailscale.** The Tailscale client for Windows, when installed, without the API.

![WSL Tailscale: tailnet state and online machines](../../../../docs/images/tui/en/wsl-tailscale.png)

**System.** Host CPU, RAM and processes. Disks, swap and network rates depend on `/proc` and `df` and stay empty on Windows.

![WSL Machine: live CPU, memory, disks and network](../../../../docs/images/tui/en/wsl-maquina.png)

**About.** Binary, project, license and credits.

![WSL About: version, executable and credits](../../../../docs/images/tui/en/wsl-sobre.png)

**Ansible.** Open card 6 or run `{{bin}} tui --tab ansible`. The module takes care of the Ansible projects registered in this edition: machines, encrypted secrets, keys and diagnosis. If you never used Ansible, the Ansible concept page has the terms and a full example.

The first screen lists the projects, with the folder, the environments and the state of the key. `n` registers a folder that already exists and `i` creates a new project. `Enter` opens the project in four parts, changed with `←` and `→`:

- **Machines**: the groups and the machines of the environment. The chosen machine shows the address, the groups and each variable with the file it comes from.
- **Secrets**: the names, where each one is used and which environment does not have it. The open values in the files appear with the reason, and `p` encrypts the chosen one.
- **Keys**: whether the key of each environment opens the files and when the last copy was made.
- **Diagnosis**: what is missing for the project to work, with the solution of each point.

Every change shows the plan first, with the difference in each file. The same key that opened the action confirms it, the arrows scroll and any other key cancels. The connection test shows the result of each machine, with the reason of the failure and what to do. After generating or changing a key, `s` exports the copy.

The value of a secret, the key and the phrase are typed in a hidden field and leave the memory of the screen when the action ends. The TUI never shows a saved value: it points to the command `{{bin}} ansible secret show`, which runs in the terminal. From 110 columns on, the list of projects stays beside the open project.

Ansible does not run on Windows. Here, the list of projects, the secrets already saved and the keys work; reading machines, writing changes and testing the connection need Ansible. Use `setupvibe remote tui --tab ansible` inside the distribution.

## Limits

TUI behavior in Windows Terminal, with mouse, icons and resizing, is confirmed only on a real machine: SetupVibe tests draw the frames without a Windows console.
