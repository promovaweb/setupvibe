# TUI

The terminal interface opens with `{{bin}}` without arguments or with
`{{bin}} tui`, in Windows Terminal or another terminal that PowerShell
reaches. It needs stdin and stdout on a terminal; otherwise the process exits
with exit code 8.

On first use, without a saved edition, the binary on Windows uses the
`windows` edition. The edition shows in the header; press `E` or click it to
change the preference.

## Home and modules

The TUI has no tabs. It opens on the **Home** (`overview`), a grid with one
card per module. The numbers follow the module order, not the position in the
grid. On Windows, the eighth module is **WSL**.

| Number and module | `--tab` | What the card sums up |
| --- | --- | --- |
| 1 Inventory | `inventory` | progress bar, items by state and one bar per kit category |
| 2 Users | `user` | user, edition, system and pending checklist entries |
| 3 Doctor | `doctor` | problems, warnings, `init` state and the first findings |
| 4 Logs | `logs` | last run, failed events and the earlier runs |
| 5 Tailscale | `tailscale` | state, IP, tailnet and the online machines, every 15 seconds |
| 6 System | `machine` | CPU, RAM, disk, network per second and CPU history, every 2 seconds |
| 7 About | `about` | version, edition, update state, system and language |
| 8 WSL | `wsl` | host, running and stopped distributions and up to five names, every 15 seconds |

The WSL card sits on the first row of the grid. Above the cards, the
recommended **next step**: migrate SetupVibe 1, complete `init`, fix failed
items or install items. A click opens the module where the step is
solved.

![Windows TUI Home: module cards with a live summary and the next step](../../../../docs/images/tui/en/windows-inicio.png)

**Header.** A band with the `▲ SetupVibe` badge, the version, where you are
(`Home` or `› module`), the detected system, the `PT · EN` selector, the theme
button and a clock. Inside a module, the top shows **← Back**, the icon, the
name and what the module shows.

**Footer.** The bar shows the module keys first and, after a `│`, the global
ones. When the width does not fit them all, the last ones go, but `?` and `q`
always stay. Each key on the bar is also a button.

**Icons.** Modules, panels and states use Nerd Font icons. SetupVibe does not
install fonts on Windows: without a Nerd Font in the terminal profile, turn
them off with `{{bin}} config set tui.icons false` or `SETUPVIBE_ICONS=0`.

**Language.** Portuguese by default. The `PT · EN` selector or the `L` key
switches to English and back; the choice goes to `tui.language`.
`SETUPVIBE_LANG` pins the language for the next runs.

**Mouse.** With `tui.mouse` on (default), click a card, an item, a
distribution, a tailnet machine or a button. The wheel scrolls the lists. To
select text, hold `Shift` while dragging.

The TUI opens on the Home, on the `tui.initialTab` module or on the `--tab`
one. The values accepted by `--tab` are in the table above, plus `overview`.

## Global keys

| Key | Action |
| --- | --- |
| `←` `↑` `↓` `→`, `h` `j` `k` `l` | on the Home, moves between cards |
| `enter`, `space` | on the Home, opens the selected card |
| `1` to `8` | opens the module with the same number, from anywhere |
| `esc`, `Backspace` | back to the Home; on the Home, `esc` quits |
| `L` | switches the language (PT · EN) |
| `T` | switches the brightness mode (`night`, `day` and `terminal`) without changing `tui.palette` |
| `P` | opens the selector for the 21 truecolor themes and saves to `tui.palette` (independent from `T`) |
| `E` | opens the edition menu: `↑` `↓` choose, `enter` saves and `esc` closes |
| `M` | opens the Migration screen while the migration from SetupVibe 1 is possible; otherwise it does nothing |
| `?` | shows or hides the key help |
| `q`, `Ctrl+C` | quits |

![Edition picker opened with E, with Windows suggested](../../../../docs/images/tui/en/windows-edicao.png)

![Help open on the Windows Home, listing the global keys](../../../../docs/images/tui/en/windows-inicio-ajuda.png)

## Keys per module

| Module | Key | Action |
| --- | --- | --- |
| Home | `←` `↑` `↓` `→` | moves between cards |
| Home | `enter` | opens the card |
| Home | `u` | rereads the local state and refreshes the cards |
| Inventory | `c` | moves the focus to the categories panel |
| Inventory | `f` | moves the focus to the tools panel |
| Inventory | `j` `k` | moves in the focused panel |
| Inventory | `space` | marks or unmarks the item (never marks `revios`) |
| Inventory | `a` | marks every visible item except `revios`; again, unmarks |
| Inventory | `s` | cycles the filter through all, to install, installed and problems |
| Inventory | `e` | show or hide the status legend in place of the tool list: symbol, word, what each status means and what to do; `j` `k` scroll it |
| Inventory | `Enter` | open the item detail screen in place of the tool list, with explained status, versions, method, site and allowed actions; `j` `k` scroll and `Esc` or `Backspace` return to the list on the same item |
| Inventory | `i` | installs the marked items, or the current one; on `revios`, opens the warning and confirmation dialog |
| Inventory | `r` | asks for removal, which Windows refuses with 11 |
| Inventory | `U` | asks to update the marked items (`update <ids>`), which the Windows catalog does not offer yet |
| Users | none on Windows | the module is read-only on this host |
| Doctor | `f` | asks for confirmation; the second `f` runs `doctor --fix --allow-elevation` |
| Doctor | `u` | runs the check again |
| Logs | `j` `k` | changes the run shown |
| Tailscale | `Tab`, `j` `k`, `↓` `↑`, `n`, `u` | switch the view (This machine, Machines and Diagnosis), choose the machine, run `netcheck` and reload the state |
| Tailscale | `n` | runs `netcheck` |
| Tailscale | `u` | reloads the client state |
| System | `[` `]` | switch section (Overview, CPU and load, Memory, Disk, Network, Containers) |
| System | `p` | cycle history period (24 h, 48 h, 72 h, Week) |
| System | `u` | reloads the reading |
| About | `U` | upgrades the binary from the `SEMVER` file on branch `v2` (`--dry-run` plan, `s` confirmation, progress and result) |
| About | `u` | refreshes the version check from the `SEMVER` file |
| WSL | `Tab` | switches the focus between the distribution list and the actions |
| WSL | `Enter` | opens the distribution actions or the chosen action |
| WSL | `u` | rereads the distribution list |
| WSL | `/` | filters the distributions by name |
| WSL | `↑` `↓` | picks the distribution or the action |
| WSL | `PgUp` `PgDn` | scrolls the details panel |
| WSL | `y` | in the plan, confirms the action |
| WSL | `Esc` | in the plan, in a field or in the filter, cancels |

![Windows Inventory help, with the screen keys](../../../../docs/images/tui/en/windows-ajuda.png)

On the Users bar, the `n`, `s`, `↑`, `↓` and `u` keys only show when the host
is Linux; on Windows the Users bar stays empty.

In the Inventory, the first `i` builds the plan with `--dry-run` and shows the
steps, with the notice that confirming allows the administrator steps. The
second `i` is the confirmation and runs `install` with `--allow-elevation`, so
Git, Node.js, Tailscale and OpenSSH may open UAC. Any other key cancels the
plan.

![Windows install plan: --dry-run steps before confirming](../../../../docs/images/tui/en/windows-plano.png)

![Windows install in progress, with the meter and the log steps](../../../../docs/images/tui/en/windows-progresso.png)

![Windows install result, done](../../../../docs/images/tui/en/windows-resultado.png)

## Inside each module

**Home.** The eight cards and the next step. `u` rereads the saved state.

**Inventory.** On the left, the `system`, `languages`, `network` and
`promovaweb` categories, with the installed count; on the right, the kit items
and the CLIs, with marker, name, state and pinned version. The details panel
shows ID, description, version, method (WinGet, Chocolatey, capability or
npm), state and the path found. During `i`, the same panel shows the progress
with the completed steps and the time.

The module bar says what the Inventory is: what SetupVibe installs on this
machine, at pinned versions. `e` swaps the tool list for the status legend, with
the five statuses always explained (installed, outdated, failed, available and
other manager) and graphical, system, init and unavailable when the category has
them, each with the count of items. The detail adds the meaning of the item
status and a plain sentence of its install method (mise, system package,
official installer and the others). An empty list says why it is empty and that
`s` changes the filter. The detail shows only the buttons of the actions the
status allows plus **Enter Details**, and **Mark visible** and **Filter**, next to the counts, do with
the mouse what `a` and `s` do. Pressing `Enter` (or clicking **Enter Details**)
opens the full item detail in place of the list, with explained status and
method, versions, site, other copy and the allowed actions; `Esc` or `Backspace`
return to the list on the same item.

![Windows Inventory: categories on the left, tools and item details](../../../../docs/images/tui/en/windows-inventario-categorias.png)

![Windows Inventory with one item marked to install](../../../../docs/images/tui/en/windows-inventario.png)

![Windows Inventory with the status filter on to install](../../../../docs/images/tui/en/windows-inventario-filtro.png)

**ReviOS in the Inventory.** The optional `revios` item sits in the `system`
category with no checkbox: `space` and `a` ("mark all") never select it, and
it stays out of the kit counts. Its state is `applied` (when the documented
ReviOS signals exist in the Windows Registry), `downloaded` (when the checked
AME Wizard and Playbook are in `~/.setupvibe/downloads/revios`) or `don't know`
(no signal and no checked download); it never shows as `installed`.

With the cursor on `revios` and no other item marked, `i` opens the
**ReviOS · read before you go on** box with the five plain-language warnings
(changes the whole Windows system, SetupVibe cannot undo it, make a full
backup first, ReviOS belongs to another team at [revi.cc](https://revi.cc/)
and SetupVibe only downloads, checks the SHA-256 and opens the AME Wizard) and
two fields:

- **Type REVIOS to go on:** requires exact `REVIOS` in capitals. Any other
  text keeps the box open with the reason and downloads nothing.
- **.apbx file from the official site (optional):** path to a `.apbx` Playbook
  you downloaded from the official site when the GitHub release has no direct
  file; SetupVibe copies the file and checks its SHA-256 against the official
  release.

Inside the box, `Enter` confirms when the text is `REVIOS`, `Tab` switches
between the two fields and `Esc` (or `Ctrl+C`) cancels without downloading
anything. If other items are marked, the TUI asks you to unmark them first. If
the state is already `applied`, `i` reports that ReviOS is already applied
without opening anything. After confirmation, the TUI downloads, checks the
SHA-256 and opens the AME Wizard (if Windows asks for administrator
permission, Explorer opens the same checked file and shows the prompt),
showing the path of the checked Playbook. When no checkable hash exists, the
hash mismatches or the `.apbx` file is missing, nothing is opened and the
official addresses stay in the bottom panel. This flow has not been proven on
a real Windows 11 machine yet.

**Users.** A panel with user, edition, system and variant, and the
**Checklist** with permissions, folders and SetupVibe state. Creating accounts
and granting sudo only exist on Linux hosts.

![Windows Users: Linux accounts and the working user checklist](../../../../docs/images/tui/en/windows-usuarios.png)

![Account details of ana on Windows: groups, sudo and password](../../../../docs/images/tui/en/windows-ficha.png)

![Create user dialog on Windows](../../../../docs/images/tui/en/windows-criar-usuario.png)

**Doctor.** The findings read from the saved state (`init`, selection items
and SetupVibe 1 leftovers), the same as the MCP `health` tool, grouped into
problems, warnings and passed items. The probes of the kit units stay with
`{{bin}} doctor` in PowerShell. `f` asks for confirmation, because the repairs
may need administrator rights: the first press shows the notice, the second
runs `{{bin}} doctor --fix --allow-elevation` and any other key cancels.

![Windows Doctor: problems, warnings and the command that fixes each](../../../../docs/images/tui/en/windows-doctor.png)

**Logs.** The runs in `~/.setupvibe/logs`, newest first, and the events of
each one, with time, state, item and action.

![Windows Logs: runs and the events of the selected one](../../../../docs/images/tui/en/windows-logs.png)

**Tailscale.** This machine, published services, health warnings, network
test with `n` and the tailnet machines with their connection type. Everything
comes from the local client.

![Windows Tailscale: tailnet state and online machines](../../../../docs/images/tui/en/windows-tailscale.png)

**System.** Live: system, CPU with history, RAM, network per interface,
disks and the processes using the most CPU.

![Windows Machine: live CPU, memory, disks and network](../../../../docs/images/tui/en/windows-maquina.png)

**About.** Binary, project, license, credits and the standards the binary
follows.

![Windows About: version, executable and credits](../../../../docs/images/tui/en/windows-sobre.png)

**WSL.** Described in the next section.

## WSL distributions

Open card 8 or run `{{bin}} tui --tab wsl`. The module reads the host
distributions through `wsl.exe`, by way of the `wsl` edition.

![Windows WSL screen: list on the left and details of the selected instance](../../../../docs/images/tui/en/windows-wsl.png)

The status line shows the host (`Windows · WSL 2`). Below, two panels with the
title inside the border. On the left, **Distros**: name in bold and state with
symbol, color and word (`● running`, `○ stopped`). On the right, **Details**
of the chosen distribution. Without a registered distribution, the panel
suggests opening the actions with `Tab` to install or adopt Debian, or to
import an exported distribution.

![Windows WSL screen with no instances](../../../../docs/images/tui/en/windows-wsl-vazio.png)

![Windows WSL screen filtered by name](../../../../docs/images/tui/en/windows-wsl-filtro.png)

`Tab` or `Enter` opens the **Actions**. With a distribution chosen: status,
start, stop, open the shell, provision (asks for the user), export (asks for
the file) and remove (asks for confirmation). Always available: diagnose the
host, `init`, see the available images, install (Debian by default) and import
(asks for name, file and folder). Readings run right away. Actions that change
the host ask for their fields and show the **plan**: the `--dry-run` steps, or
the command that runs when the action has no preview. `y` confirms; `Esc`
cancels without running anything. When it ends, the result shows `✓` or `✗`
and the list is read again.

![Actions of the stopped instance on the Windows WSL screen](../../../../docs/images/tui/en/windows-wsl-acoes.png)

![--dry-run plan of an action on the Windows WSL screen, before confirming](../../../../docs/images/tui/en/windows-wsl-plano.png)

![Removal confirmation on the Windows WSL screen, with the warning and --confirm](../../../../docs/images/tui/en/windows-wsl-confirmacao.png)

![Action in progress on the Windows WSL screen](../../../../docs/images/tui/en/windows-wsl-progresso.png)

![Action result on the Windows WSL screen](../../../../docs/images/tui/en/windows-wsl-resultado.png)

The actions run `setupvibe wsl distro <action>` in another process. Real WSL
is only confirmed on a real Windows 11 machine.

![Windows WSL screen with insufficient permission](../../../../docs/images/tui/en/windows-wsl-erro.png)

![Help of the Windows WSL screen](../../../../docs/images/tui/en/windows-wsl-ajuda.png)

## Migration

The **Migration** screen moves a machine set up by SetupVibe 1 to SetupVibe 2. It exists only while the migration is possible: the edition has the `{{bin}} migrate` command, SetupVibe 1 was found and `config.json` has no `migratedFromV1` yet. Then the `M` key opens the screen from anywhere, the Home bar shows `M ● Migration`, the help lists the key and the next-step band of the Home says `SetupVibe 1 found. Press M to open the Migration screen.`; a click on it also opens the screen. Otherwise `M` does nothing. The screen stays out of the numbering, so `1` to `9` do not change.

The screen has three panels:

| Panel | What it shows |
| --- | --- |
| Found | the SetupVibe 1 edition and the SetupVibe 2 edition that takes over, the traces found and your lines that move to `~/.zshrc.local` and `~/.tmux.conf.local`, with secrets as `****` |
| What changes | the backup of each file, the `.local` files that keep your lines, the `ssh_copy_id` shortcut and the SetupVibe 1 duplicates `--remove-legacy` removes |
| Plan | the steps of `{{bin}} migrate --dry-run` for the current choice; during and after the run, the events of the log |

| Key | Action |
| --- | --- |
| `j` `k` | moves between the duplicates |
| `space` | marks or unmarks the duplicate for removal |
| `m` | reads the plan of the choice again and asks to confirm; `m` again runs `{{bin}} migrate`, with `--remove-legacy` when a duplicate is marked |
| `u` | reads again what SetupVibe 1 left and the plan |

The run is the registered command, in another process. The status line shows the progress from the log (`2 of 4`) and the result: `✓ Migration finished` with the log name, or `✗ Migration failed` with the exit code and the log. When the command needs sudo (code 13), the screen shows the command to run in a terminal. After a finished migration, the screen leaves the navigation without restarting the TUI, the next step of the Home changes and the run shows in Logs. Read again with `u` after the migration, the screen says `Nothing to migrate` and the reason. The web has the same screen at `/migrate`, with the **Migration** item right under the Dashboard.

![Migration screen of the Windows edition: what SetupVibe 1 left, what changes and the plan](../../../../docs/images/tui/en/windows-migracao.png)

![Migration screen of the Windows edition after the run, with the migration log](../../../../docs/images/tui/en/windows-migracao-resultado.png)

## Theme

The TUI separates **brightness mode** (`tui.theme`: `night` default, `day` or
`terminal`, which uses the terminal ANSI colors) from **color theme**
(`tui.palette`, default `marinho`). The `T` key or the header button switch the
mode and save in `tui.theme`; `P` opens the selector for the 21 truecolor
themes and saves in `tui.palette`. In `terminal` mode, the choice is still
saved and `T` switches to dark or light truecolor.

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

## Test without a terminal

```powershell
{{bin}} tui --tab wsl
{{bin}} config set tui.initialTab wsl
{{bin}} config set tui.icons false
```

Without a terminal, `{{bin}} tui` exits with 8. To check the state without the
TUI, use `{{bin}} doctor --json` and `{{bin}} list --json`.
