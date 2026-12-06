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
| 1 Inventory | `inventory` | the edition's single item, `wsl`, with its status |
| 2 Users | `user` | the current account and the sudo state, read with Linux tools |
| 3 Doctor | `doctor` | the general SetupVibe findings |
| 4 Logs | `logs` | the last run and the failed events |
| 5 Tailscale | `tailscale` | state, IP, tailnet and online machines of the Windows client |
| 6 Machine | `machine` | host CPU, RAM and processes |
| 7 About | `about` | version, edition, update, system and language |
| 8 WSL | `wsl` | registered distributions, how many are running and up to five names; it sits on the first row, twice as wide |

With no registered distribution, the WSL card shows `○ No distribution. Open to install Debian.`

![WSL TUI Home: module cards with a live summary and the next step](../../../../docs/images/tui/en/wsl-inicio.png)

**Header.** The first line shows the `▲ SetupVibe` badge, the version, the `[wsl]` edition, where you are, the `PT · EN` switch, the theme button and a clock. Inside a module, the top shows **← Back**, the module name and what it shows.

**Footer.** The bottom bar shows the module keys and, after a `│`, the global ones. When the width does not fit them all, `?` and `q` always stay. Each key in the bar is also a button.

**Icons, language and mouse.** Icons use the Nerd Font; on a terminal without it, use `{{bin}} config set tui.icons false` or `SETUPVIBE_ICONS=0`. The `L` key switches the language and writes `tui.language`; `SETUPVIBE_LANG` pins the language. With `tui.mouse` on, a click on a card opens the module and the wheel scrolls lists.

## Global keys

| Key | Action |
| --- | --- |
| `←` `↑` `↓` `→`, `h` `j` `k` `l` | on the Home, moves between cards |
| `enter` | on the Home, opens the selected card |
| `u` | on the Home, rereads the state and refreshes the cards |
| `1` to `8` | opens the module with that number, from anywhere |
| `esc` | back to the Home; does nothing on the Home |
| `E` | opens the edition menu |
| `L` | switches the language (PT · EN) |
| `T` | switches between the `night`, `day` and `terminal` palettes |
| `?` | shows or hides the key help |
| `q` | quits |

![Edition picker opened with E, with WSL suggested](../../../../docs/images/tui/en/wsl-edicao.png)

With the help open, only `?`, `esc` and `q` act. While a WSL action runs, only the global keys act.

![Help open on the WSL Home, listing the global keys](../../../../docs/images/tui/en/wsl-inicio-ajuda.png)

## Keys by module

| Module | Key | Action |
| --- | --- | --- |
| Inventory | `c` | moves focus to the categories panel |
| Inventory | `f` | moves focus to the tools panel |
| Inventory | `j` `k` | moves in the focused panel |
| Inventory | `space` | marks or unmarks the item |
| Inventory | `a` | marks every visible item |
| Inventory | `s` | cycles the filter between all, to install, installed and problems |
| Inventory | `i` | builds the install plan; in WSL, the edition refuses with 2 |
| Inventory | `r` | builds the removal plan; in WSL, the edition refuses with 2 |
| Users | `↑` `↓` | picks a user |
| Users | `n` | opens the new user form |
| Users | `s` | grants sudo to the picked user |
| Users | `u` | rereads the list |
| Doctor | `f` | applies the safe fixes |
| Doctor | `u` | runs the check again |
| Logs | `j` `k` | changes the run shown |
| Tailscale | `j` `k` | picks the tailnet machine |
| Tailscale | `n` | runs the network test (`netcheck`) |
| Tailscale | `u` | reloads the local client state |
| Machine | `u` | reloads the system reading |
| About | none | read-only module |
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

![WSL Inventory help, with the screen keys](../../../../docs/images/tui/en/wsl-ajuda.png)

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

**Inventory.** Shows the `wsl` item, in the `system` category. The `i` and `r` keys call this edition's `install` and `remove`, which do not exist on the host: the result is the refusal with 2. To enable WSL, use `init` or the WSL module.

![WSL Inventory: categories on the left, tools and item details](../../../../docs/images/tui/en/wsl-inventario-categorias.png)

![WSL Inventory with one item marked to install](../../../../docs/images/tui/en/wsl-inventario.png)

![WSL Inventory with the status filter on to install](../../../../docs/images/tui/en/wsl-inventario-filtro.png)

![WSL install plan: --dry-run steps before confirming](../../../../docs/images/tui/en/wsl-plano.png)

![WSL install in progress, with the meter and the log steps](../../../../docs/images/tui/en/wsl-progresso.png)

![WSL install result, done](../../../../docs/images/tui/en/wsl-resultado.png)

**Users.** Reads accounts with `getent`, `id` and `sudo`, Linux tools that Windows lacks; on the host, the list stays empty or shows an error. Distribution accounts are created by `distro provision`.

![WSL Users: Linux accounts and the working user checklist](../../../../docs/images/tui/en/wsl-usuarios.png)

![Account details of ana on WSL: groups, sudo and password](../../../../docs/images/tui/en/wsl-ficha.png)

![Create user dialog on WSL](../../../../docs/images/tui/en/wsl-criar-usuario.png)

**Doctor.** Shows the general SetupVibe findings, not the WSL diagnosis. For the WSL state, use the WSL module (Diagnose host) or `{{bin}} doctor`.

![WSL Doctor: problems, warnings and the command that fixes each](../../../../docs/images/tui/en/wsl-doctor.png)

**Logs.** The runs in `~/.setupvibe/logs`, such as those of `mcp install`.

![WSL Logs: runs and the events of the selected one](../../../../docs/images/tui/en/wsl-logs.png)

**Tailscale.** The Tailscale client for Windows, when installed, without the API.

![WSL Tailscale: tailnet state and online machines](../../../../docs/images/tui/en/wsl-tailscale.png)

**Machine.** Host CPU, RAM and processes. Disks, swap and network rates depend on `/proc` and `df` and stay empty on Windows.

![WSL Machine: live CPU, memory, disks and network](../../../../docs/images/tui/en/wsl-maquina.png)

**About.** Binary, project, license and credits.

![WSL About: version, executable and credits](../../../../docs/images/tui/en/wsl-sobre.png)

## Limits

TUI behavior in Windows Terminal, with mouse, icons and resizing, is confirmed only on a real machine: SetupVibe tests draw the frames without a Windows console.
