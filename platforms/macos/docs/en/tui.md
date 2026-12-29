# TUI

Open `setupvibe` in an interactive Mac terminal, such as Terminal, iTerm2 or Ghostty. On the first run without a saved edition, the edition menu suggests macOS; pick it with the arrows and press `Enter` to save. On later runs the saved edition shows in the header. `E` or a click on the edition changes the preference.

The interface opens with `{{bin}}` without arguments or with `{{bin}} tui`. It requires stdin and stdout on a TTY; otherwise the process exits with `NO_TTY` (8).

## Home and modules

The TUI has no tabs. It opens on **Home** (`overview`), a grid with one card per module. Numbers follow the module order.

| Number and module | Id | What the card sums up |
| --- | --- | --- |
| 1 Inventory | `inventory` | progress bar, items by status and one bar per category |
| 2 Users | `user` | the session account and the pending checklist items |
| 3 Doctor | `doctor` | problems, warnings, `init` status and the first findings |
| 4 Logs | `logs` | last run, failed events and the strip of recent runs |
| 5 Tailscale | `tailscale` | state, IP, tailnet and online machines, refreshed every 15 seconds |
| 6 System | `machine` | CPU, RAM, disk, load and CPU history, refreshed every 2 seconds |
| 7 About | `about` | version, edition, update status, outdated items, system and language |
| 8 Ansible | `ansible` | how many projects are registered and the state of the key of each one, with the ones that have a problem first |

Above the cards sits the recommended **next step**: migrate SetupVibe 1, finish `init`, fix failed items, update versions or install items. A click on it opens the module where the step is solved.

![macOS TUI Home: module cards with a live summary and the next step](../../../../docs/images/tui/en/macos-inicio.png)

**Header.** The top strip holds the `▲ SetupVibe` badge, the version, where you are (`Home` or `› module`), the detected system (`macOS` with its version), the `PT · EN` selector, the theme button and a clock.

Inside a module, the top shows **← Back**, the icon, the name and what the module shows. The button, the badge, `Esc` or `Backspace` go back to Home.

**Footer.** The bottom bar shows the module keys and, after a `│`, the global ones. When the width does not fit them all, the last ones drop, but `?` and `q` always stay. Every key in the bar is also a button.

**Icons.** Modules, panels and states use Nerd Font icons. In a terminal without that font, turn them off with `config set tui.icons false` or `SETUPVIBE_ICONS=0`.

**Language.** The `PT · EN` selector or the `L` key switches the language and writes `tui.language`. With `SETUPVIBE_LANG` set, it pins the language on the next runs.

**Mouse.** With `tui.mouse` on (default), click a card, a category, an item, the `◻` marker, a tailnet machine, a run or a button. The wheel scrolls the lists. In macOS Terminal, hold `Option` (or `Fn` in iTerm2, depending on its settings) while dragging to select text. The keyboard stays complete.

The TUI opens on Home, on the `tui.initialTab` module or on the `--tab` one: `overview`, `inventory`, `user`, `doctor`, `logs`, `tailscale`, `machine`, `about` or `ansible`. `wsl` and `qemu` are accepted in `tui.initialTab`, but open Home on macOS. Below 110 columns or 32 rows, Inventory narrows its columns and the lists scroll.

## Global keys

| Key | Action |
| --- | --- |
| `←` `↑` `↓` `→`, `h` `j` `k` `l` | on Home, moves between the cards |
| `Enter`, `space` | on Home, opens the selected card |
| `u` | on Home, rereads the local state and refreshes the cards |
| `1` to `8` | opens the module with that number, from anywhere |
| `esc`, `Backspace` | goes back to Home; on Home, `esc` quits |
| `L` | switches the language (PT · EN) |
| `T` | switches the brightness mode (`night`, `day` and `terminal`) without changing `tui.palette` |
| `P` | opens the selector for the 21 truecolor themes and saves to `tui.palette` (independent from `T`) |
| `E` | opens the edition menu: `↑` `↓` choose, `Enter` saves and `esc` closes |
| `M` | opens the Migration screen while the migration from SetupVibe 1 is possible; otherwise it does nothing |
| `?` | shows or hides the key help |
| `q`, `Ctrl+C` | quits |

![Edition picker opened with E, with macOS suggested](../../../../docs/images/tui/en/macos-edicao.png)

With the help open, only `?`, `esc`, `Backspace` and `q` act.

![Help open on the macOS Home, listing the global keys](../../../../docs/images/tui/en/macos-inicio-ajuda.png)

## Keys per module

| Module | Key | Action |
| --- | --- | --- |
| Inventory | `v` | switches between the bundles view, which opens first, and the categories and tools view |
| Inventory (Bundles) | `h` `l` `j` `k`, `←` `→` `↑` `↓` | move between the bundle cards |
| Inventory (Bundles) | `Enter` | opens the kit sheet: table of items in order, with status, installed version and method |
| Inventory (Bundles) | `d` | inside an open kit sheet, switches between the tools table and the full kit guide (purpose, what it does on the machine, audience, what is included, what SetupVibe configures and first steps) |
| Inventory (Bundles) | `space` | in an open bundle, leaves out or brings back a missing or outdated item |
| Inventory (Bundles) | `i` | installs the bundle, only the items not installed yet (`bundle install <id> --exclude ...`): the first press builds the plan, the second confirms |
| Inventory (Bundles) | `U` | updates the outdated items of the bundle, with plan and confirmation |
| Inventory | `c` | moves focus to the categories panel |
| Inventory | `f` | moves focus to the tools panel |
| Inventory | `Tab` | toggles focus between categories and tools |
| Inventory | `j` `k`, `↓` `↑` | moves in the focused panel |
| Inventory | `h` `l`, `[` `]`, `←` `→` | changes category |
| Inventory | `space` | marks or unmarks the item |
| Inventory | `a` | marks every visible item that can be installed or fixed; again, unmarks |
| Inventory | `s` | cycles the filter between all, to install, installed and with problems |
| Inventory | `e` | show or hide the status legend in place of the tool list: symbol, word, what each status means and what to do; `j` `k` scroll it |
| Inventory | `Enter` | open the item detail screen in place of the tool list, with the long description, explained status, versions, install date (Installed on), method, program (Binary), Verify, site, Documentation, Requires, Required by, Kits, Command, embedded guide sections (What it is for, What it does, How to use, Quick start guide, Tips and Links) and allowed actions (specs 0052 and 0072); `j` `k` scroll and `Esc` or `Backspace` return to the list on the same item |
| Inventory | `V` | on the detail screen of a language installed by mise, opens the version choice list (`recommended`, `latest`, line or exact version) and saves it to `settings.json` (`languages set <item> <choice>`, spec 0077); `j` `k` move, `Enter` applies and `Esc` or `Backspace` cancel |
| Inventory | `i` | installs the marked items, or the current one |
| Inventory | `r` | removes the marked items, or the current one |
| Inventory | `U` | updates the marked items, or the current item, with `update <ids>`; the first press builds the plan with `--dry-run` and the second runs it |
| Users | `n`, `s`, `↑`, `↓`, `u` | Linux only: create an account, grant sudo, choose the account and refresh. On macOS the module has no keys of its own |
| Doctor | `f` | asks for confirmation; the second `f` runs `{{bin}} doctor --fix --allow-elevation --json` |
| Doctor | `u` | runs the check again |
| Logs | `j` `k`, `↓` `↑` | changes the run shown on the right |
| Tailscale | `Tab`, `j` `k`, `↓` `↑`, `n`, `u` | switch the view (This machine, Machines and Diagnosis), choose the machine, run `netcheck` and reload the state |
| Tailscale | `n` | runs the network test (`netcheck`) |
| Tailscale | `u` | reloads the local client state |
| System | `[` `]` | switch section (Overview, CPU and load, Memory, Disk, Network, Containers) |
| System | `p` | cycle history period (24 h, 48 h, 72 h, Week) |
| System | `u` | reloads the system reading |
| About | `U` | upgrades the binary from the `SEMVER` file on branch `v2` (`--dry-run` plan, `s` confirmation, progress and result) |
| About | `u` | refreshes the version check from the `SEMVER` file |
| Ansible | `↑` `↓`, `j` `k` | chooses the project, the machine, the group, the secret or the environment |
| Ansible | `Enter` | opens the project; in **Diagnosis**, opens the key that is missing; in **Playbooks** and **History**, loads the details of the selected item; in **Modules** and **Templates**, opens or closes the details |
| Ansible | `←` `→`, `h` `l` | change the part: **Machines**, **Secrets**, **Keys**, **Diagnosis**, **Playbooks**, **History**, **Galaxy**, **Modules**, **Check** and **Templates** |
| Ansible | `n` | on projects, registers a folder; in **Machines**, creates a machine; in **Secrets**, creates a secret; in **Modules**, goes to the next page |
| Ansible | `i` | on projects, creates a project; in **Keys**, imports a copy of the key; in **Galaxy**, installs what the project asks for |
| Ansible | `e` | on projects, points to the new folder when the old one is gone; in **Machines**, edits; in **Secrets**, changes the value |
| Ansible | `d` | takes the project out of the list or removes the machine, the group, the secret or the key; in **Galaxy**, removes the chosen role or collection |
| Ansible | `g` | in **Machines**, creates a group; in **Secrets** and **Keys**, generates a random value; in **Check** and after applying a template, opens **Galaxy** when collections are missing |
| Ansible | `v`, `x` | in **Machines**, `v` sets a variable and `x` takes one out; in **Playbooks**, `v` checks syntax; in **Check**, `v` checks the project; in the plan and in the result of a template, `x` opens **Secrets** |
| Ansible | `t` | in **Machines**, tests the connection of what is chosen; in **Keys**, changes the key or finishes a change |
| Ansible | `f` | in **Machines**, reads the system, the memory, the disks and the addresses of the machine; in **Check**, corrects the rules you mark |
| Ansible | `p` | in **Secrets**, encrypts an open value found in the files; in **Modules**, goes back one page |
| Ansible | `r`, `s` | in **Keys**, `r` saves the key your team already uses and `s` exports a copy; in **Playbooks**, `s` simulates and `r` runs; in **History**, `r` retries failed machines; after applying a template, `s` simulates the new playbook |
| Ansible | `a`, `c` | in **Playbooks**, `a` opens the ad-hoc command form; in **Galaxy**, `a` upgrades; in **Templates**, `a` applies; during a live execution, an installation or a correction, `c` asks for confirmation to cancel |
| Ansible | `o` | in **Machines**, **Secrets**, **Playbooks** and **Templates**, changes the environment |
| Ansible | `/` | filters projects, machines, secrets, playbooks, executions, roles and collections, modules, findings or templates; `Enter` applies and `Esc` clears |
| Ansible | `u` | reads again |
| Ansible | `PgUp` `PgDn` | scroll the panel or the plan |
| Ansible | `Esc` | goes back to the list of projects; in the plan and during a check, cancels |

![macOS Inventory help, with the screen keys](../../../../docs/images/tui/en/macos-ajuda.png)

In Inventory, the first `i` or `r` builds the plan with `--dry-run` and shows the steps; the second runs it. Any other key cancels the plan. Actions run the CLI in another process.

![macOS install plan: --dry-run steps before confirming](../../../../docs/images/tui/en/macos-plano.png)

![macOS install in progress, with the meter and the log steps](../../../../docs/images/tui/en/macos-progresso.png)

![macOS install result, done](../../../../docs/images/tui/en/macos-resultado.png)

## Inside each module

**Kits.** The Inventory opens on the Kits view (spec 0051, updated in
spec 0058): one card per install kit, such as Base, Laravel, AI or Docker
and DevOps, with a distinct icon and name in the border, a short description,
the tools of the kit by id ("N more" when they do not fit) and a summarized
state with symbol, colour, word and `installed/total` count, without a meter.
The header of the view shows figures (kits, complete, needing attention and
not installed) instead of a bar. `Enter` opens the kit screen with a table
of its tools (tool name, installed version, status with symbol and word, and
install method); `space` leaves an item out before installing. `i` (install)
and `U` (update) show the plan (dry run), ask for the same key to confirm,
follow the progress through the log and end on the result; installing a kit
installs only the items not installed yet. `v` switches to the categories and
tools described below.

**Inventory.** Categories on the left, with an `installed/total` count; tools on the right, with marker, name, status, description and pinned version. The details panel shows name, id, pinned and installed version, method (Homebrew, mise, official installer, Git or archive), status and site, or the path of the other copy when the tool came from another manager. During `i` or `r`, the panel turns into the progress view, with `✓`, `✗` and `↷` per step.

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

![macOS Inventory: categories on the left, tools and item details](../../../../docs/images/tui/en/macos-inventario-categorias.png)

![macOS Inventory with one item marked to install](../../../../docs/images/tui/en/macos-inventario.png)

![macOS Inventory with the status filter on to install](../../../../docs/images/tui/en/macos-inventario-filtro.png)

![Shell category of the macOS Inventory](../../../../docs/images/tui/en/macos-shell.png)

**Users.** On macOS, the module shows the working account panel (the session account) and the checklist: sudo, passwordless sudo, mode 700 on `~/.setupvibe` and `~/.ssh`, `~/.local/bin` on the `PATH`, `init` completed and the agent alias state. Creating accounts and granting sudo exist only on Linux; on a Mac, use System Settings.

![macOS Users: Linux accounts and the working user checklist](../../../../docs/images/tui/en/macos-usuarios.png)

![Account details of ana on macOS: groups, sudo and password](../../../../docs/images/tui/en/macos-ficha.png)

![Create user dialog on macOS](../../../../docs/images/tui/en/macos-criar-usuario.png)

**Doctor.** The shared findings, the same as the Linux edition, grouped into problems, warnings and passed items, with the command that solves each one. The `f` key asks for confirmation, because the repairs may use sudo: the first press shows the notice, the second runs the native macOS `doctor --fix --allow-elevation` and any other key cancels. The screen list may differ from the units of `{{bin}} doctor` in the CLI, which checks the Command Line Tools, Homebrew and the Tailscale session.

![macOS Doctor: problems, warnings and the command that fixes each](../../../../docs/images/tui/en/macos-doctor.png)

**Logs.** The runs in `~/.setupvibe/logs`, newest first, with time, status, item, action and the message of each failure.

![macOS Logs: runs and the events of the selected one](../../../../docs/images/tui/en/macos-logs.png)

**Tailscale.** This machine (state, name, DNS, IPs, tailnet, version, key expiry, exit node, tags and routes), published services, health warnings, the network test with `n` and the tailnet machines with direct or relayed connection. Everything comes from the local Tailscale app CLI, without the API.

![macOS Tailscale: tailnet state and online machines](../../../../docs/images/tui/en/macos-tailscale.png)

**System.** System, total CPU and history, load, RAM, disks with use and free space, and the processes using the most CPU, read with `ps -Ao` on macOS. Readings that depend on `/proc` on Linux (swap, network and disk per second, temperature) stay empty on a Mac.

![macOS Machine: live CPU, memory, disks and network](../../../../docs/images/tui/en/macos-maquina.png)

**About.** Binary, project, license, credits and the standards the binary follows (OpenCLI, MCP, fixed exit codes).

![macOS About: version, executable and credits](../../../../docs/images/tui/en/macos-sobre.png)

**Ansible.** Open card 8 or run `{{bin}} tui --tab ansible`. The module takes care of the Ansible projects registered in this edition: machines, encrypted secrets, keys, diagnosis, playbooks, history, Galaxy, modules, check and templates. If you never used Ansible, the Ansible concept page has the terms and a full example.

The first screen lists the projects, with the folder, the environments and the state of the key. `n` registers a folder that already exists and `i` creates a new project. `Enter` opens the project in ten parts, changed with `←` and `→`:

- **Machines**: the groups and the machines of the environment. The chosen machine shows the address, the groups and each variable with the file it comes from.
- **Secrets**: the names, where each one is used and which environment does not have it. The open values in the files appear with the reason, and `p` encrypts the chosen one.
- **Keys**: whether the key of each environment opens the files and when the last copy was made.
- **Diagnosis**: what is missing for the project to work, with the solution of each point.
- **Playbooks**: the playbooks of the project, with target and last run; `Enter` loads tasks, tags, reached machines and warnings. `v` checks syntax, `s` simulates, `r` runs and `a` opens an ad-hoc command, each with form (environment visible and extra options under **More options**), plan and confirmation. During live execution, the panel shows the current task, progress bar and per-machine state; `c` cancels with confirmation and `q` warns before quitting.
- **History**: recorded executions, with status, actor and duration; `Enter` opens per-machine results, events and diffs, and `r` retries failed machines.
- **Galaxy**: the roles and collections the project asks for in `requirements.yml`, with what is missing first. `i` installs what the project asks for, `a` upgrades and `d` removes the chosen one. The plan shows the origin and the folder of each one before you confirm. When the internet fails, the screen says the problem is the network.
- **Modules**: the modules of Ansible and of the installed collections, in pages (`n` and `p`). `/` searches all of them, and `Enter` opens or closes the options, the accepted values, the default and the examples. The list opens with what was already read and completes by itself.
- **Check**: `v` looks for errors in the playbooks, the roles and the variables with `ansible-lint`, without changing anything, and shows the totals by severity and the findings of each file. `f` corrects the rules you mark: before writing, the plan shows the difference, what remains and the files that are left out. Without `ansible-lint`, the screen shows the command that installs it.
- **Templates**: ready playbooks for common tasks. `Enter` shows the warnings, the variables, the secrets and the tasks, and `a` opens the form. Choose the group of machines, fill in the fields and check each file in the plan. If a secret is missing, `x` opens the **Secrets** part; a secret or a private key typed in a field is refused. After writing, `s` opens the simulation of the new playbook and `g` opens Galaxy when collections are missing.

The check and the plans that take long stop with `Esc`. When installing, upgrading or correcting, `c` asks for confirmation and cancels. The screen only comes back, or closes with `q`, after the program ends.

Every change shows the plan first, with the difference in each file. The same key that opened the action confirms it, the arrows scroll and any other key cancels. The connection test shows the result of each machine, with the reason of the failure and what to do. After generating or changing a key, `s` exports the copy.

The value of a secret, the key and the phrase are typed in a hidden field and leave the memory of the screen when the action ends. The TUI never shows a saved value: it points to the command `{{bin}} ansible secret show`, which runs in the terminal. From 110 columns on, the list of projects stays beside the open project.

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

![Migration screen of the macOS edition: what SetupVibe 1 left, what changes and the plan](../../../../docs/images/tui/en/macos-migracao.png)

![Migration screen of the macOS edition after the run, with the migration log](../../../../docs/images/tui/en/macos-migracao-resultado.png)

## Theme

The TUI separates **brightness mode** (`tui.theme`: `night` default, `day` or `terminal`, which uses the terminal's ANSI colors) from **color theme** (`tui.palette`, default `marinho`). `T` or the header button switches the mode and writes `tui.theme`; `P` opens the selector for the 21 truecolor themes and writes `tui.palette`. In `terminal` mode, the choice is still saved and `T` switches to dark or light truecolor.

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

## Limits

The layout was tested with a simulated terminal. Font, colors, mouse text selection and the behavior of the `Option` and `Fn` keys vary between Terminal, iTerm2 and Ghostty and are only confirmed on a real Mac.
