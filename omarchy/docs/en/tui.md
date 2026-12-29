# TUI

Open `setupvibe` in an interactive terminal. On first launch, the
menu suggests Omarchy when it finds `/usr/share/omarchy`, Linux with a
graphical session, Remote on headless Debian or Ubuntu, and Server on other
supported headless Linux systems. Use the arrows and press
Enter to save. On later launches, the saved edition appears in the header.
Press `E` or click the edition to change the preference.

The terminal interface opens with `{{bin}}` without arguments or with
`{{bin}} tui`. It requires stdin and stdout in a TTY; outside one the process
exits with code 8.

## Home and modules

The TUI has no tabs. It opens on the **Home**, a bento grid with one card per
module. The numbers follow the module order, not the grid position. Omarchy
has twelve modules and ten number keys: open Proxmox and Ansible with the arrows
and `Enter`, with a click or with `--tab proxmox` and `--tab ansible`.

| Number and module | Grid position | What the card sums up |
| --- | --- | --- |
| 1 Inventory | first row, left | progress bar, items by status and one bar per category |
| 2 Users | second row | user, checklist pendings and the sudo state |
| 3 Doctor | first row, centre | problems, warnings, `init` state and the first three findings, the same as the module and translated |
| 4 Logs | second row | last run, failed events, a strip with the last 16 runs and the list of the previous ones |
| 5 Tailscale | second row | state, IP, tailnet and the online machines, refreshed every 15 seconds |
| 6 System | first row, right | CPU, RAM, root disk, load, network per second and CPU history, refreshed every 2 seconds |
| 7 About | second row, right | version, edition, update status, outdated items, system and language |
| 8 QEMU | first row, right | host, meter of running VMs, running and stopped counts and up to five names, refreshed every 15 seconds |
| 9 Docker | third row, centre | containers, how many run, volumes and images from the last read of the module; with the access off, the warning |
| Proxmox (no number) | third row, left | running guests over the total and up to four servers with their state, version and the highest RAM use among the nodes, or the cause of the failure |
| Ansible (no number) | third row, beside Proxmox | how many projects are registered and the state of the key of each one, with the ones that have a problem first |
| Machines (no number) | third row, after Ansible | how many machines answered in the last read against the total and how many have no confirmed identity; it reads only the saved list, never opens SSH; open it with the arrows, a click or `--tab machines` |
| 0 Service | third row, right | state of the web service, its addresses, the API and Docker accesses, the API key, the MCP URL by prefix and the active color theme; a restart notice with the command when the binary on disk is newer than the service |

Above the cards, the recommended **next step**: migrate SetupVibe 1, finish
`init`, fix items with a failure, update versions or install items. A
click on it opens the module where the step is solved.

![Omarchy TUI Home: module cards with a live summary and the next step](../../../docs/images/tui/en/omarchy-inicio.png)

**Header.** The first line is a band with the `▲ SetupVibe` pill, the version,
where you are (`Home` or `› module`, with its icon), the detected system, the
`PT · EN` switch, the theme button (moon or sun) and a clock refreshed every
15 seconds.

Inside a module, the top shows the **← Back** button, the icon, the module name
and what it shows. The button, the `SetupVibe` pill, `Esc` or `Backspace` go
back to the Home.

**Footer.** The bottom bar shows the module keys first and, after a `│`, the
global ones. When the width cannot hold all of them, the last ones leave, but
`?` (help, which lists the keys of the open module first and then the global
ones) and `q` always stay. Each key in the bar is also a button.

**Icons.** Modules, categories, panels and states use Nerd Font icons, installed
by SetupVibe. In a terminal without that font, turn them off with `config set
tui.icons false` or `SETUPVIBE_ICONS=0`: the TUI switches to symbols every font
has.

**Language.** The interface speaks Portuguese by default. The `PT · EN` switch
in the header (click) or the `L` key changes it to English and back; the choice
goes to `tui.language` in `settings.json` and the open module stays open. When
`SETUPVIBE_LANG` is set, it pins the language for later runs; the switch still
applies to the current session and the choice is stored.

**Mouse.** With `tui.mouse` on (the default), click a card to open the module, a
category, an item, the `◻` marker, a tailnet machine, a run name or a button. The
wheel scrolls the lists and a click outside closes the help. To select text,
hold `Shift` while dragging. The keyboard stays complete.

The TUI opens on the Home, or on the module of `tui.initialTab` in
`settings.json` or of `--tab` (`overview` is the Home; `inventory`, `user`,
`doctor`, `logs`, `tailscale`, `machine`, `about`, `qemu`, `proxmox`,
`ansible`, `machines`, `docker` or `service`). In a terminal
with fewer than 110 columns or 32 rows, the Inventory narrows the columns, shortens the
detail panel and reduces the spacing; the lists scroll when they do not fit.

With icons disabled and `TERM=dumb`, module icons use ASCII.

## Global keys

| Key | Action |
| --- | --- |
| `←` `↑` `↓` `→`, `h` `j` `k` `l` | on the Home, move between the cards |
| `Enter`, `space` | open the selected card |
| `1` to `9`, `0` | open the module with that number; `0` opens the tenth, Service, from anywhere |
| `Esc`, `Backspace` | go back to the Home; on the Home, `Esc` quits |
| `L` | switch the language (PT · EN) |
| `T` | switch the brightness mode (`night`, `day` and `terminal`) without changing `tui.palette` |
| `P` | open the selector for the 21 truecolor themes and save to `tui.palette` (independent from `T`) |
| `E` | open the edition menu: `↑` `↓` choose, `Enter` saves and `Esc` or `Backspace` closes |
| `?` | show or hide the key help |
| `q`, `Ctrl+C` | quit |

![Edition picker opened with E, with Omarchy suggested](../../../docs/images/tui/en/omarchy-edicao.png)

With the help open, only `?`, `Esc` and `Backspace`, which close it, and `q` act.
The bottom bar follows the mode of the module: in a field or the filter it shows
`Enter` and `Esc`; in the plan, the confirmation key, `Esc` and `PgUp/Dn`.

![Help open on the Omarchy Home, listing the global keys](../../../docs/images/tui/en/omarchy-inicio-ajuda.png)

## Keys per module

| Module | Key | Action |
| --- | --- | --- |
| Home | `u` | read the local state again and refresh the cards |
| Inventory | `v` | switches between the bundles view, which opens first, and the categories and tools view |
| Inventory (Bundles) | `h` `l` `j` `k`, `←` `→` `↑` `↓` | move between the bundle cards |
| Inventory (Bundles) | `Enter` | opens the kit sheet: table of items in order, with status, installed version and method |
| Inventory (Bundles) | `d` | inside an open kit sheet, switches between the tools table and the full kit guide (purpose, what it does on the machine, audience, what is included, what SetupVibe configures and first steps) |
| Inventory (Bundles) | `space` | in an open bundle, leaves out or brings back a missing or outdated item |
| Inventory (Bundles) | `i` | installs the bundle, only the items not installed yet (`bundle install <id> --exclude ...`): the first press builds the plan, the second confirms |
| Inventory (Bundles) | `U` | updates the outdated items of the bundle, with plan and confirmation |
| Inventory | `c` | move the focus to the category panel |
| Inventory | `f` | move the focus to the tool panel |
| Inventory | `Tab` | switch the focus between categories and tools |
| Inventory | `j` `k`, `↓` `↑` | move in the focused panel; in the category panel, change category |
| Inventory | `h` `l`, `[` `]`, `←` `→` | change category |
| Inventory | `g`, `Home` | go to the first item |
| Inventory | `End` | go to the last item |
| Inventory | `space` | mark or unmark the item |
| Inventory | `a` | mark every visible item that can be installed or fixed; again, unmark them |
| Inventory | `s` | cycle the filter: all, actionable, installed, problems |
| Inventory | `e` | show or hide the status legend in place of the tool list: symbol, word, what each status means and what to do; `j` `k` scroll it |
| Inventory | `Enter` | open the item detail screen in place of the tool list, with the long description, explained status, versions, install date (Installed on), method, program (Binary), Verify, site, Documentation, Requires, Required by, Kits, Command, embedded guide sections (What it is for, What it does, How to use, Quick start guide, Tips and Links) and allowed actions (specs 0052 and 0072); `j` `k` scroll and `Esc` or `Backspace` return to the list on the same item |
| Inventory | `V` | on the detail screen of a language installed by mise, opens the version choice list (`recommended`, `latest`, line or exact version) and saves it to `settings.json` (`languages set <item> <choice>`, spec 0077); `j` `k` move, `Enter` applies and `Esc` or `Backspace` cancel |
| Inventory | `i` | install the marked items, or the current item when nothing is marked |
| Inventory | `r` | remove the marked items, or the current item when nothing is marked |
| Inventory | `U` | updates the marked items, or the current item, with `update <ids>`; the first press builds the plan with `--dry-run` and the second runs it |
| Users | ↑/↓, n, s, u | select an account, create a user, grant sudo and refresh the list |
| Doctor | `f` | apply the safe fixes |
| Doctor | `u` | run the check again |
| Logs | `j` `k`, `↓` `↑` | change the run shown on the right |
| Tailscale | `Tab`, `j` `k`, `↓` `↑`, `n`, `u`, `l`, `c`, `d`, `o`, `a`, `x`, `f`, `space`, `e` | switch the view (This machine, Services, Funnel, Panel, Settings, Machines and Diagnosis); choose the item; run `netcheck`; reload; `l` login with a QR, `c` connect, `d` disconnect, `o` sign out; `a` publish and `x` remove a service; `f` open or close the address to the internet; `space` toggle and `e` edit a setting |
| Tailscale | `n` | run the network check (`netcheck`) |
| Tailscale | `u` | reload the local client state |
| System | `[` `]` | switch section (Overview, CPU and load, Memory, Disk, Network, Containers) |
| System | `p` | cycle history period (24 h, 48 h, 72 h, Week) and 48 h forecast, with data points marked (`•` for history, `◦` for forecast) and per-item last, min and max summary (interactive tooltip on the web) |
| System | `u` | reload the system reading |
| About | `U` | upgrades the binary from the `SEMVER` file on branch `v2` (`--dry-run` plan, `s` confirmation, progress and result) |
| About | `u` | refreshes the version check from the `SEMVER` file |
| QEMU | `↑` `↓`, `j` `k` | choose the VM or the action |
| QEMU | `Tab` | switch the focus between the VM list and the actions |
| QEMU | `Enter` | open the actions of the VM or the chosen action |
| QEMU | `/` | filter the VMs by name |
| QEMU | `u` | read the VM list again |
| QEMU | `y` | in the plan, confirm the action |
| QEMU | `Esc`, `n`, `Backspace` | in the plan, cancel |
| QEMU | `Enter`, `Esc` | in a field or the filter, confirm or cancel |
| QEMU | `Enter`, `Esc`, `u` | in the result, go back to the list |
| QEMU | `PgUp` `PgDn` | scroll the detail panel |
| Proxmox | `c` | moves the focus to the servers |
| Proxmox | `g` | moves the focus to the guests (VMs and LXC containers) |
| Proxmox | `Tab` | switches the focus between servers, guests, snapshots, backups and backup jobs |
| Proxmox | `↑` `↓`, `j` `k` | chooses the server, the guest, the snapshot, the backup or the job in the focused panel |
| Proxmox | `PgUp` `PgDn` | scrolls the detail panel, the snapshots, the backups, the backup jobs, the images or the plan |
| Proxmox | `/` | filters the guests by text; `Enter` applies and `Esc` clears |
| Proxmox | `f` | switches the type filter: all, VMs and containers |
| Proxmox | `e` | switches the state filter |
| Proxmox | `a` | opens the **Add server** form |
| Proxmox | `t` | on servers, tests the selected one at once and records the version and the date; on guests, changes the media in the CD drive of a VM, with form, plan and confirmation |
| Proxmox | `U` | changes the boot order of the VM, with form, plan and confirmation |
| Proxmox | `,` | opens the cloud-init of the VM: edit, add or remove the drive, choose the own files, regenerate the image and see the configuration, with plan and confirmation |
| Proxmox | `.` | on guests, opens the console of the selected one; on servers, opens the shell of a node; `Enter` gives the terminal to the session |
| Proxmox | `;` | opens the network of the node: interfaces, pending changes and management; in it, `n` creates, `i` edits, `d` removes, `a` applies, `x` discards, `f` filters by type and `←` `→` change the node, with plan and confirmation on the changes |
| Proxmox | `=` | opens the storages of the server; in it, `n` creates, `i` edits, `d` removes, `f` filters by type and `Tab` changes the panel, with plan and confirmation on the changes |
| Proxmox | `-` | opens the access of the server; in it, `←` `→` change the list, `n` creates, `i` edits, `d` removes, `p` shows the effective permissions and `/` filters, with plan and confirmation on the changes |
| Proxmox | `S` | starts the selected guest, with plan and confirmation |
| Proxmox | `s` | shuts the guest down through its system, with plan and confirmation |
| Proxmox | `R` | reboots the guest, with plan and confirmation |
| Proxmox | `z` | suspends the VM, with plan and confirmation |
| Proxmox | `[` | opens the firewall of the server; in it, `←` `→` change the list, `l` changes the level, `o` changes the node, `n` creates, `i` edits, `d` removes, `w` turns on or off, `<` moves the rule up and `>` down, `e` puts an entry in the IP set and `x` takes one out, `r` shows the log, `Enter` opens the rules of the group and `/` filters, with plan and confirmation on the changes |
| Proxmox | `]` | opens the cluster of the server; in it, `←` `→` change the list, `n` creates or adds, `i` edits, `d` takes out or removes, `m` migrates, `r` relocates, `e` shows the entry in a cluster or the data to join and `/` filters, with plan and confirmation on the changes |
| Proxmox | `v` | resumes the suspended or paused VM, with plan and confirmation |
| Proxmox | `x` | on guests, force stops and requires typing the ID; on servers, removes the connection and requires typing its name; during the upload of an image, asks whether to cancel, and another `x` cancels |
| Proxmox | `p` | moves the focus to the snapshots of the selected guest |
| Proxmox | `o` | moves the focus to the backups of the selected guest |
| Proxmox | `h` | moves the focus to the backup jobs of the server |
| Proxmox | `y` | opens the images of the server, with the ISOs, the container templates and the disk images; in it, `n` downloads, `e` uploads a file of this machine, `t` creates a VM template from a disk image, `f` filters by type and `d` deletes, with plan and confirmation |
| Proxmox | `\` | opens the cloud-init files of the server; in it, `n` saves a new file, `i` updates, `d` removes and `/` filters, with plan and confirmation on the changes |
| Proxmox | `'` | opens the physical disks and the pools of the server; in it, `←` and `→` switch between **Physical disks** and **Pools**, `n` creates a pool, `i` initializes a disk, `d` wipes the disk or removes the pool, typing the path or the name, `f` shows only the unused disks and `/` filters, with plan and confirmation on the changes |
| Proxmox | `` ` `` | opens the node of the selected guest or, on servers, the first one online; in it, `←` and `→` change the part, `o` goes to another node, `b` restarts and `d` shuts down the node, typing its name, `s`, `x`, `r` and `e` start, stop, restart and reload a service, `r` refreshes the list of packages, `i` shows how to install or edits the DNS, `z` edits the time zone, `f` filters the logs or shows only the failed tasks, `/` filters the services and `.` opens the shell of the node, with plan and confirmation on the changes |
| Proxmox | `%` | opens the history of use of what is selected: guest, storage or node; in it, `←` and `→` change the part, `p` changes the period, `v` switches between average and highest, `m` changes the measure of the top consumers, `n` switches between one node and all, `o` goes to another node or storage and `Enter` opens the guest or the use of the storage |
| Proxmox | `#` | opens the **Groups** screen (Pools and Tags); in it, `←` and `→` switch tabs, `n` creates a pool, `i` edits comment, `e` adds members, `r` drops members, `d` removes an empty pool with the typed name, `t` and `w` add and remove tags and `S`, `s`, `x`, `R`, `z` act on the selected pool or tag |
| Proxmox | `Space`, `*`, `@` | in the guest list, `Space` marks or unmarks a guest, `*` marks or unmarks all visible guests, `Esc` clears selection and `@` adds or removes tags on the multi-selection or focused guest |
| Proxmox | `i` | on servers, opens the **Edit server** form filled in, with the name fixed and the secret empty to keep the stored one; the new data is tested before saving, and a failed test offers **Save anyway**; on guests, changes cores, memory, swap, name, description and automatic start; on backups, changes the notes and the protection; on backup jobs, edits the job, with form, plan and confirmation |
| Proxmox | `w` | on guests, adds, changes or removes a network card; on backup jobs, turns the job on or off, with plan and confirmation |
| Proxmox | `M` | on servers and guests, creates a VM or container, with form, plan and confirmation |
| Proxmox | `n` | creates a snapshot of the guest; on backups, makes a backup; on backup jobs, creates a job; on images, downloads an image, with form, plan and confirmation |
| Proxmox | `r` | on guests, grows a disk; on backups, restores the selected backup, with form, plan and confirmation; on backup jobs, runs the job now, with plan and confirmation |
| Proxmox | `b` | on guests, adds, moves or removes a disk, with form and plan; on snapshots, takes the guest back to the snapshot and requires typing its name |
| Proxmox | `d` | on guests, removes the stopped guest and requires typing the ID; on snapshots, deletes the snapshot and requires typing its name; on backups, deletes the backup and requires typing its volume; on backup jobs, deletes the job and requires typing its ID; on images, deletes the image and requires typing its volume |
| Proxmox | `l` | clones the guest or the template, with form, plan and confirmation |
| Proxmox | `m` | migrates the guest to another node, with form, plan and confirmation |
| Proxmox | `Tab` in the migration plan | accepts or refuses the copy of the local disks and makes the plan again |
| Proxmox | `Tab` in the removal plan | turns the cleanup of backup jobs, replication and loose disks on or off |
| Proxmox | `u` | reads the servers again; the module also reads them every 15 seconds |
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
| Docker | `Tab` | switches the collection: containers, services, stacks, networks, volumes, images, nodes, secrets and configs |
| Docker | `j` `k`, `↓` `↑` | chooses the item of the collection |
| Docker | `Enter` | in the Stacks collection, opens the stack detail (services, networks, configs, secrets and source file) |
| Docker | `f` | in the Stacks collection, opens **Select stacks** (`Space` toggles, `Enter` picks a candidate, `o` enters another path, `s` saves with plan) |
| Docker | `m` | in the stack detail, toggles the **Map** panel (services, resources and diffs) |
| Docker | `l` | opens the live logs panel for the selected container or service (including inside a stack detail; `p` pauses, `/` filters, `Esc` goes back) |
| Docker | `n` | in the Stacks collection, creates a new stack in the terminal editor (`$VISUAL`, `$EDITOR`, `nano` or `vi`) and validates on save |
| Docker | `e` | in the Stacks collection, edits the stack source file in the terminal editor and saves with `--base-sha256` after validating with `docker stack config` |
| Docker | `d` | in the Stacks collection, builds the plan and deploys from the source file (`p` toggles `--prune` in the plan) |
| Docker | `s` | stops the selected container or scales the selected replicated service; the first press builds the plan and the second runs it |
| Docker | `S` | starts the selected container, with plan and confirmation |
| Docker | `R` | restarts the selected container, with plan and confirmation |
| Docker | `r` | restarts the selected Swarm service (`ForceUpdate`), with plan and confirmation |
| Docker | `x` | removes the selected container, standalone Swarm service, stack (requires typing its name; `Tab` toggles deleting the saved file), image, volume or network, without force, with plan and confirmation |
| Docker | `H` | opens the log history kept by the service: the sources with retention and space used; `Enter` opens the source and reads the lines, `e` turns the source on or changes the retention, `d` turns it off and `x` clears it (needs the source name typed) |
| Docker | `a`, `p`, `D` | in the Nodes collection, `a` changes the availability (`drain` needs the hostname typed), `p` promotes to manager and `D` demotes to worker (needs the hostname typed) |
| Docker | `e`, `x`, `J` | in the Nodes collection, `e` adds or removes a label, `x` removes a `down` node (needs the hostname typed) and `J` opens the machine join (`Tab` switches `worker` and `manager`, `r` changes the token without showing it) |
| Docker | `n`, `x`, `Enter` | in the Networks, Volumes, Secrets and Configs collections, `n` creates an item with a plan; in Secrets and Configs, `x` removes an unused item; `Enter` shows who uses the network or the volume, the secret without its value and the content of the config |
| Docker | `u` | reads the collections again; the module also reads them every 5 seconds |
| Service | `k` | creates a new API key: the first key shows the plan, `s` runs it and the key appears once |
| Service | `m` | creates a new MCP URL, with the same plan and confirmation; the URL appears once |
| Service | `p` | changes the 6-digit PIN of the account: typed twice, sent to `{{bin}} service reset-pin --pin-stdin` by standard input, and every session ends |
| Service | `c` | opens the selector for the 21 machine color themes and saves to `tui.palette` |
| Service | `u` | reads the state of the service again |

In Tailscale, `Tab` switches the view (spec 0049). **Services** lists what Serve publishes and `a` opens the publish form (local port, path, protocol and port in the tailnet); `x` stops publishing the chosen address. **Funnel** says whether the tailnet allows Funnel and shows each HTTPS address; `f` opens or closes the address to the internet, with a warning that names the URL and the port. **Panel** (spec 0054) publishes SetupVibe by the name of this machine in the tailnet with Tailscale Serve, only inside the tailnet: it shows the state, the address, the target and the local port, and each impediment with the next step; `space` turns it on or off, and with another target at the address it plans the replacement with `--replace`. **Settings** shows the options of `tailscale set`; `space` toggles and `e` edits the name, the exit node and the routes. In **This machine**, `c` connects, `d` disconnects and `o` signs out, with the warning that the tailnet access drops. Every action goes through the plan of `--dry-run`: the same key confirms and any other key cancels. The auth key never shows on the screen.

The **Credential** and **Network** views (spec 0117) sit at the end of Tailscale, after the diagnosis. In Credential, `C` connects or replaces the credential and `X` removes it, with the tailnet name typed; the secret goes into a hidden field and never comes back to the screen. In **This machine**, `e` puts this machine in the tailnet with the credential (`tailscale enroll --yes --after 5`). In Network, `enter` shows the chosen machine, `A` approves it, `V` turns its key expiry on or off, `R` removes it with the name typed, `t` prepares the `tag:setupvibe` tag and `N` only shows the `tailscale key create --reveal` command, because the key shows up only in the terminal. `u` reads again, `j` and `k` walk the list and `Tab` switches the view.

![Omarchy Inventory help, with the screen keys](../../../docs/images/tui/en/omarchy-ajuda.png)

In the Inventory, the first `i` or `r` press builds the plan with `--dry-run`
and shows the steps; the second press runs it. Any other key cancels the plan.
The actions run the CLI in another process, so the TUI and the CLI share one
code path.

![Omarchy install plan: --dry-run steps before confirming](../../../docs/images/tui/en/omarchy-plano.png)

![Omarchy install in progress, with the meter and the log steps](../../../docs/images/tui/en/omarchy-progresso.png)

![Omarchy install result, done](../../../docs/images/tui/en/omarchy-resultado.png)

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

**Inventory.** Categories with a name, an `installed/total` count and a thin bar
on the left; tools in two-line blocks on the right, with alternating bands: a
marker, the name in bold and the status on the right; below, the description and
the pinned version (or installed → pinned). Installed, outdated and failed paint
the left edge of the block, and only outdated and failed get a filled tag. Above
the list are the category counts and how many items are marked. The `s` filter
narrows the list to `all`, `to install`, `installed` or `with problems`, and the title
shows `visible/total` when the filter is not `all`. The focused
panel has the accent border and its selection gets a tinted background; `c`, `f`
and `Tab` switch the focus. The detail panel shows name, id, description, pinned
version, installed version, method, status and the item site, or the path of the
other copy when the tool comes from another manager. The detail panel shows only
the buttons of the actions the status allows: **Install** for available,
failed and other manager, **Update** for outdated, **Remove** for installed,
outdated and failed, plus the **Enter Details** button; with items marked, the three stay, because the keys act on
the marked items. `Enter` (or clicking **Enter Details**) opens the item detail in place of the list, with name, id, description, explained status, pinned and installed versions, explained method, site, other copy and the buttons of the allowed actions; `j` `k` scroll it, `i`/`U`/`r` build the plan in the panel below and `Esc` or `Backspace` return to the list with the same item selected. Next to the counts above the list, **Mark visible** and
**Filter** do with the mouse what `a` and `s` do. During `i` or `r`, the same panel
becomes the run progress: a bar with finished and total steps, elapsed seconds,
the last steps with `✓` (ok), `✗` (failure) and `↷` (skipped), and the error
message of each failure, read from the run log. When it ends, the border turns
green or red; any key goes back to the details.

The module bar says what the Inventory is: what SetupVibe installs on this
machine, at pinned versions. `e` swaps the tool list for the status legend, with
the five statuses always explained (installed, outdated, failed, available and
other manager) and graphical, system, init and unavailable when the category has
them, each with the count of items. The detail adds the meaning of the item
status and a plain sentence of its install method (mise, system package,
official installer and the others). An empty list says why it is empty and that
`s` changes the filter.

![Omarchy Inventory: categories on the left, tools and item details](../../../docs/images/tui/en/omarchy-inventario-categorias.png)

![Omarchy Inventory with one item marked to install](../../../docs/images/tui/en/omarchy-inventario.png)

![Omarchy Inventory with the status filter on to install](../../../docs/images/tui/en/omarchy-inventario-filtro.png)

![Shell category of the Omarchy Inventory](../../../docs/images/tui/en/omarchy-shell.png)

**Users.** The top bar shows the summary of accounts, active shells and
checklist pendings. On Linux, filter by name or UID with `/`. Press `n` to open
**Create user** with the FAQ panel beside the form (or below it on narrow
terminals). Enter the name, choose ordinary access, sudo with a password
or passwordless sudo, then enter and confirm the local password.
Paste a public SSH key in the optional field to authorize SSH login. Tab moves between
fields, the arrow keys select access and Enter activates **Create user**.
Esc cancels. To grant sudo to an existing user, select the name and press `s`.
Double-click the name or press Enter to see account details, groups, sudo rules
and trigger `s` (grant sudo) or `r` (remove passwordless sudo after confirmation).
Esc closes the dialog and returns to the selected account.

![Omarchy Users: Linux accounts and the working user checklist](../../../docs/images/tui/en/omarchy-usuarios.png)

![Account details of ana on Omarchy: groups, sudo and password](../../../docs/images/tui/en/omarchy-ficha.png)

![Create user dialog on Omarchy](../../../docs/images/tui/en/omarchy-criar-usuario.png)

**Doctor.** The same findings as `doctor`, grouped into problems, warnings and
passing items, with the command that fixes each one. The finding and fix text
follows the TUI language. `f` applies the safe fixes
(folders and the shell block) and leaves the rest for you to decide; an `[f]`
next to the command marks a safe fix.

![Omarchy Doctor: problems, warnings and the command that fixes each](../../../docs/images/tui/en/omarchy-doctor.png)

**Logs.** The runs in `~/.setupvibe/logs`, newest first, and the events of each
one, with time, status, item and action. The error message appears below each
failure. Without a run, the events panel explains that every run that changes
the machine writes a log with one event per step and asks you to pick a run on
the left.

![Omarchy Logs: runs and the events of the selected one](../../../docs/images/tui/en/omarchy-logs.png)

**Tailscale.** This machine (translated state, name, DNS, IPs, tailnet, MagicDNS, version,
key expiry, exit node, tags, routes and capabilities); services published with
serve and Funnel; health warnings; network check with `n` (UDP, IPv4, IPv6,
UPnP, NAT-PMP, PCP, hard NAT, captive portal and latency per relay); tailnet
machines with system, IP, direct or relay connection and last contact; details
of the chosen machine (IPs, user, direct address, traffic and expiry). Everything
comes from the local client, without the Tailscale API.

![Omarchy Tailscale: tailnet state and online machines](../../../docs/images/tui/en/omarchy-tailscale.png)

**System.** Live, every second: system (host, distribution, kernel,
virtualization, variant, uptime, user, shell, time zone and processes); total
CPU, the last 60 seconds of history, load, temperature when there is a sensor and
one bar per core; RAM and swap with history; network per interface (received and
sent per second, totals and addresses); disks with usage, free space and read and
write per second; the processes using the most CPU (PID, name, CPU, memory and
RSS). The Home card refreshes every 2 seconds; the module, every second.

The History panel shows the CPU and the memory of the last 6 hours and of the
last 7 days, read from `service.db` with the same points as the web charts.
Without the service installed, the panel shows the command
`setupvibe omarchy service install`.

![Omarchy Machine: live CPU, memory, disks and network](../../../docs/images/tui/en/omarchy-maquina.png)

**About.** Binary, project, license, credits in two lines (name and link; the
role below) and the standards the binary follows (OpenCLI, MCP, fixed exit
codes, data file format). The description and the standards follow the TUI
language.

![Omarchy About: version, executable and credits](../../../docs/images/tui/en/omarchy-sobre.png)

### Proxmox

Open the Proxmox card or run `{{bin}} tui --tab proxmox`. The module shows the Proxmox VE servers registered with `{{bin}} proxmox connection add <name>` or with the `a` key, in nineteen panels: **Summary** (running VMs and containers, CPU and RAM of each node), **Storage** (use per node, in its own panel from 130 columns and inside the Summary below that), **Servers**, **Guests** (grouped by node), **Details**, **Snapshots**, **Backups**, **Backup jobs**, **Images**, **Network**, **Storages** (the definitions), **Access**, **Firewall**, **Cluster**, **Cloud-init files**, **Disks**, **Node**, **History** and **Groups**. The state of each guest has a symbol and a word: `●` running, `○` stopped, `◐` paused, `◌` suspended, `?` unknown and `◇` template.

The detail of a server shows one state only: **connected**, **! no permission** or the cause of the failure. Without permission, it carries the commands with the token ID and the role (**PVEAuditor** to view, **PVEAdmin** to manage). The buttons sit in five groups, the same as the web: **Machines**, **Storage**, **Backups**, **Network** and **Advanced**. The VM where SetupVibe runs, recognized by its MAC, carries **· this machine** on its line, and shutting it down, stopping, rebooting or suspending it asks for its name typed.

`a` opens the **Add server** form: where Proxmox is (**Over the network** or **This machine**), name, address, token ID, token secret and certificate (**Verify** or **Accept unverified**). The secret shows as a mask and goes encrypted to the vault. With an unverified certificate, the server shows the warning `! TLS not verified`.

`p` opens the **Snapshots** panel of the guest, with the name, the date in UTC, the description and the **with memory** mark. In a short terminal it takes the place of the details, and `Esc` goes back. `n` asks for a name and a description and, on a running VM, offers to keep the memory. `b` takes the guest back to the snapshot and discards what changed after it; `d` deletes the snapshot. Both ask for the name typed.

`l` opens the clone form: name, ID (already with the next free one), type (**Full** or **Linked to the template**), node and storage. At the end, the new guest is selected. `d` on a stopped guest shows the disks that will be deleted and asks for the ID. In the plan, `Tab` turns on the cleanup of backup jobs, replication and loose disks.

`M` creates a machine. The screen asks **What to create**, VM or container, and opens the form. The node comes first, only among the online ones, because it sets the storage, the images and the bridges on offer. Both kinds ask for name, ID (empty uses the next free one), cores, memory, storage, disk size, bridge, **Automatic start** and **Start after creating**. The VM also has **ISO**, **System**, **Firmware** and **QEMU agent**. The container has **Template**, swap, address (**DHCP** or **Fixed**, with gateway), **Public key**, **Privileged** and **Nesting**. Use `PgUp` and `PgDn` to scroll the form.

If the node has no container template, the screen says to download one in **Images**, on the `y` key, and `Enter` reads again. The plan tells when the VM has no installation media and when the container has no public key. `Esc` in the plan goes back to the form with what you typed. After a failure, `Enter` goes back too, except when the task is still running in Proxmox. At the end, the new machine is selected.

`i` on a guest changes cores, memory, swap (containers only), name, description and automatic start, and sends only what changed. If the guest is not off, cores and memory may only take effect after a restart, and the plan says so. A description with several lines becomes a single one when you change it here. `r` grows a disk: `+10` adds 10 GiB and `50` is the final size. The disk does not shrink afterwards and, in a VM, the partition inside is grown apart.

`b` on a guest opens the disks. The screen asks **What to do**. **Add** asks for the storage and the size in GiB. The VM also has **Bus**, **SSD** and **Discard**, and the container, **Mount path** and **Goes in the backup**. **Move** asks for the disk and the target storage, on the same node. The VM also has **Format**. The old volume is kept as an unused disk, unless you choose to delete it. A VM can stay on, but a container has to be off. **Remove** lists the disks that can leave, without the boot one, the main one of the container and the CD drive. The volume is kept as an unused disk. With **Delete the volume**, or on an unused disk, the data is deleted and the screen asks for the ID of the guest.

`t` on a VM opens the media of the CD drive. Choose an ISO of the node or **No media**, which leaves the drive empty. If the VM has more than one drive, the screen asks which one. If it has none, the drive is made, and on a VM that is not off it may show only after a restart. With no ISO on the node, the screen shows how to bring one through **Images**.

`U` on a VM opens the boot order, with disks, CD, network, USB and PCI. `Space` puts a device in or takes it out, `+` moves it up and `-` moves it down. With the mouse, a click on the row puts it in or takes it out, and the `▲` `▼` arrows move it. The new order applies at the next start, and the plan warns when no disk is in it. The details of a VM show the media and the boot order.

`,` on a VM, or the **[,] Cloud-init** button of the details, opens the cloud-init. The panel shows the drive, the user, whether there is a password, the keys, the network of each card, the DNS, the domain and what is missing from the image. The actions are **Edit**, **Regenerate image**, **View configuration** and **Remove drive**; on a VM without a drive, **Edit** and **Add drive**. In the form, `Space` marks a key, `a` marks all, `n` none, and **New key** takes the text of a `.pub` file. Each card has its IPv4 and IPv6, with address and gateway when they are fixed. There is no field to create a password, only **Take password out**, which shows when one is stored. At the end, there is a field for each own file: `user`, `network`, `meta` and `vendor`. The `user` file replaces the user, the password and the keys of the fields above, and **none** goes back to the values Proxmox generates. The image is made again after saving, and the VM reads it at the next start. **View configuration** shows the generated user, network and metadata, with the password hidden.

`.` on a guest, or the **[.] Console** button of the details, opens its console. On the servers, `.` or **[.] Node shell** opens the shell of a node and, when there is more than one, asks which. The screen first shows the key that leaves, the state, the command and the address for the browser. `Enter` gives the whole terminal to the session, and at the end the TUI comes back with the same selection and the result. The key that leaves is `Ctrl+]` through the API; on a local connection, `Ctrl+O` on a VM and `Ctrl+A` and then `q` on a container, or `exit` when it uses `cmode: shell`. On a container that asks for a login, the screen says that, if it was created without a password, the way in is the node, with `pct enter <vmid>`. When there is no text console, as on a stopped guest, a template or a VM without a serial port, the screen gives the reason and what to do. The **Console** line of the details says what the guest offers.

`w` on a guest opens the network cards, with **Add**, **Change** and **Remove**. The form has the bridge, the VLAN and the firewall. The VM also has the model, and the container, the address and the gateway. A change sends only what is different, and the MAC stays. On a guest that is not off, the change may cut the access to it, and the plan says so.

`;` opens the **Network** of a node, in the place of the guests, with the interfaces grouped by type, the detail of the chosen one and the **Pending** panel, with the difference Proxmox worked out. The list already carries the pending values. `◆ management` marks the interface the node is reached through, `! pending`, the one with a change to apply, and `◇ read only`, Open vSwitch and SDN. `←` and `→` change the node, `f` filters by type and `Tab` switches between the interfaces and what is pending. `n` creates a bridge, a VLAN or a bond, `i` edits and `d` removes. These three only save the change: `a` applies everything that is pending on the node, and `x` discards it, also what was changed in Proxmox itself. The plan of both shows the whole difference, and, if it changes before the confirmation, nothing is sent. Editing or applying something that touches the management asks for the name of the node typed, and the management has no **Remove**. A physical card only changes comment, MTU and start, and nothing changes on it when it gets its address by DHCP. When the connection cannot tell what is pending, as on a local connection with another node of the cluster, apply and discard do not show. Below 110 columns, the detail stays inside the list.

`=` opens the **Storages** of the server, in the place of the guests, with the type, the content, the nodes, the state and the use of each one. The detail shows the use on each node, the fields and what uses it: guests, volumes and backup jobs. `◆ system` marks `local`, `◇ shared`, the one the nodes share, and `▪ read only`, types such as Ceph. `n` asks for the type and opens its form, `i` edits and `d` removes only the definition: the data stays where it is. The password of a Proxmox Backup Server or of a CIFS with a user shows as dots, goes only to Proxmox and is asked for again after a failure. A local connection takes no password, so on it a CIFS connects as a guest and a Proxmox Backup Server is refused. Turning a storage off, or taking it from a node, with running guests that have disks in it asks for its name typed. `local` and the ones with a disk of a guest are not removed. `f` filters by type, `u` reads again and `Esc` clears the filter or goes back to the guests. In a narrow terminal, the bar may not show `=`, but the key works and is in the help, under `?`.

`-` opens the **Access** of the server, in the place of the guests, with five lists: **Users**, **Groups**, **Roles**, **Tokens** and **Permissions**. `←` and `→` change the list. `n` creates, `i` edits and `d` removes or, on the permissions, takes. On a permission, `i` only changes **Propagate**. `◆ this connection` marks the user and the token SetupVibe uses, which are not removed. On a user or a token, `p` opens the **Effective permissions**, with the sum of groups, roles and paths; in it, `/` asks for a path. A password only exists at the creation of a user of the realm `pve` and shows as dots. The **Secret of the token** shows only once, in the result, and is gone when you leave the screen: copy it right away or use **Keep as connection**, which takes it straight to the vault. A change that may take the access of SetupVibe away asks for the name of the connection typed. `/` filters the list, `u` reads again and `Esc` clears the filter or goes back to the guests. In a narrow terminal, the bar may not show `-`, but the key works and is in the help, under `?`.

`[` opens the **Firewall** of the server, in the place of the guests. It starts at the datacenter: `l` goes to the node and to the guest that was selected, and `o`, to another node. The datacenter has the lists **Rules**, **Groups**, **Aliases**, **IP sets** and **Options**; a guest has no groups, and a node only has rules and options. `←` and `→` change the list. The top says whether the firewall is on, the policies and whether the management is covered, and warns when the rules are not in effect. `◆ covers the management` marks the rule that lets SetupVibe in by port 8006. `n` creates, `i` edits and `d` removes. `w` turns the rule on or off or, in **Options**, the firewall itself. The first rule that matches decides: `<` moves the rule up and `>` moves it down. On a group, `Enter` opens its rules, and `Esc` goes back. On an IP set, `e` puts an address in and `x` takes one out. `r` shows the log of the node or of the guest. If the list changed after it was read, nothing is sent and it is read again. A change that may close port 8006 shows the reason and asks for the name of the connection typed; on `Tab`, the screen offers the management rule already filled in. In a narrow terminal, the bar may not show `[`, but the key works and shows in the help, under `?`.

`]` opens the **Cluster** of the server, in the place of the guests. The top has the name, whether there is quorum and how many votes are present. There are four lists: **Nodes**, **High availability**, **Groups** and **Options**, and `←` and `→` change from one to another. A server on its own only has **Nodes** and **Options**. Without quorum, the screen warns that the high availability is stopped and that Proxmox refuses the changes.

In **Nodes**, `n` creates a cluster and `e` opens **Join a cluster**. On a server that is already in one, `e` shows the **Data to join** for another node. The entry is never sent: the plan has the warnings and the `pvecm add` to run on the node, and no screen asks for its password. `d` removes a node that is off. The node of the connection and a node that is online are not removed, and the screen says why. Creating a cluster and removing a node only run through a local connection and ask you to type the name; through a token, the screen shows the `pvecm` that does the same.

In **High availability**, each machine shows the state asked for and the present one. `n` adds a machine, `i` changes the state, the group and the limits, `m` migrates, `r` relocates and `d` takes it out. Relocating turns the machine off and starts it on the other node. Proxmox queues the move: follow it by the present state. In **Groups**, `n` creates, `i` changes and `d` removes a group that nothing uses. Proxmox VE 9 no longer has groups, and the list says where to see the affinity rules. In **Options**, `i` opens the options of the datacenter, and an empty field goes back to the default.

`/` filters the list, `u` reads it again and `Esc` clears the filter or goes back to the guests. The bar of the servers only shows `]` above 200 columns, but the key works at any width and is in the help, on `?`.

`y` opens the **Images** panel of the server, in the place of the guests, with the ISOs, the templates and the disk images. `Tab` goes back to the servers, and `f` filters by **Type**. `n` downloads an image: in **Source**, choose **URL** or **Catalog**, and the node downloads the file through its own network. A URL that ends in `.qcow2`, `.raw` or `.vmdk` downloads a disk image, and only the storages that take it show. For an `.img` of a disk, choose **Disk** in **Type** and give a name with the extension of its format. A template the node already has does not show in the catalog. If the catalog is empty, the screen says to run `pveam update` on the node. `d` deletes the image and asks for the volume typed; the plan names the VMs that have it in the CD drive and the templates made from it. In the download, the checksum only exists on the web, in the CLI and in MCP. `e` opens **Upload image**, which takes a file of this machine to the storage: give the **File**, the node, the storage, the type, the **Name on the server** and, if you want, the **Check** by checksum. The plan shows the free space and warns when the file already exists: type the name to replace it. The upload shows the percentage and the bytes. `x` asks whether to cancel, and another `x` cancels. The copy of a local connection does not tell its progress and cannot be cancelled. `t`, on a disk image, opens **Create template**, with name, ID, storage, memory, cores, bridge and **Disk (GiB)**. If a step fails, the result shows what to run to finish or to delete the VM.

`\` opens the **Cloud-init files** of the server, in the place of the guests, with the size and who uses each one. The detail shows the path on the node and the content, with the passwords and the private keys hidden. No key reveals them: for that, use `{{bin}} proxmox snippet show <volume> --reveal` in the terminal. `n` opens **New file**, `i` updates and `d` removes. The content comes from a file of this machine, up to 1 MiB, and does not show on the screen. Replacing a file that exists and removing one in use ask for the name typed. With a token, the content does not show and the `n` and `i` keys are off, with the path where to save the file on the node. An empty list with a token can be a missing `Datastore.Allocate` on the storage. `/` filters, `u` reads again and `Esc` clears the filter or goes back to the guests.

`'` opens the **Disks** of the server, in the place of the guests. In **Physical disks**, each line has the model, size, type, use, health and wear, and the detail, the serial number, the partitions and the SMART. The wear is the part of the life of the disk already spent: the warning shows from 75% on, and the error, at 90%. The disk of the system shows with `◆` and without actions. `←` and `→` go to the **Pools**, with the space, the health and the storage over each one and, for ZFS, the state of each disk. `n` opens **New pool**: choose the kind, the unused disks, which never come marked, and, for ZFS, the **ZFS level**. **Storage** registers the pool in Proxmox with the same name. The plan shows the serial of each disk, and the run is refused if it changes. `i` writes a GPT on an unused disk, which a new pool does not need. `d` wipes a disk and asks for its path typed, or removes a pool and asks for its name. In the removal, **Take storage out** takes its record out of Proxmox, and **Wipe the disks** frees the disks. With a token, the wipe only shows the warning and the command to run on the node, because Proxmox only takes it from `root@pam` itself. `f` shows only the unused disks, `/` filters, `u` reads again and `Esc` clears the filter or goes back to the guests.

`` ` `` opens the **Node**, in the place of the guests: the one of the selected guest or, on servers, the first one online. `←` and `→` change between seven parts, and `o` goes to another node. The **Summary** has the meters of CPU, memory, swap and system disk and the notices: failed service, certificate close to its end, kernel waiting for the restart, pending updates and enterprise repository without a subscription. In it, `b` restarts and `d` shuts down the node. The plan shows the machines that are on, what happens to them and the quorum, and the screen asks for the name of the node typed. In **Services**, `s` starts, `x` stops, `r` restarts, `e` reloads and `/` filters. The ones marked with `◆ essential` never stop, and the plan of the other requests on them only goes on after `Tab`, which accepts the drop of the connection. `Tab` also accepts the loss of the quorum, in the plan of the power. In **Updates**, `r` reads the list again and `i` shows how to install; the screen installs nothing. The detail has the notes of the package. In **Network and time**, `i` edits the DNS and `z`, the time zone. **Certificates** shows the days left, with a warning below 30. **Logs** has the last lines, with the secrets masked: `f` chooses lines, period and service, and only `u` reads them again. In **Tasks**, the detail has the log of the chosen one, and `f` shows only the failed ones. `.` opens the shell of the node, where you install the updates. If the connection goes through the node that restarted, the screen says **Connection lost** and waits for it to answer. On a keyboard with dead accents, press `` ` `` and then space. `u` reads again and `Esc` goes back to the guests.

`%` opens the **History** of what is selected, over the full width and in the place of the guests: the guest, the storage or the node. `←` and `→` change between three parts. **Use** has a chart of each metric, with the last value, the trend, the lowest, the average and the highest. A `·` on the base is a stretch without data, such as the one of a guest that was off, and does not count as zero. `p` changes the period (**Hour**, **Day**, **Week**, **Month** and **Year**), `v` switches between **Average** and **Highest**, and `o` goes to another node or storage. **Top consumers** orders the guests: `m` chooses CPU, memory, network or disk, `n` switches between all nodes and a single one, and `Enter` opens the guest on the list. **Forecast** tells when each storage fills, always by the pace of the last month. It is an estimate, and with less than a week of readings the screen says **not enough history**. `Enter` opens the use of the storage. The screen only reads: `u` reads again and `Esc` goes back to the guests.

`#` opens the **Groups** panel, in the place of the guests, with two tabs switched by `←` and `→`: **Pools** and **Tags**. In **Pools**, each line shows the name, comment and counts of VMs, containers and storages, and the detail lists members and summed CPU, memory and disk usage. `n` creates a pool, `i` edits the comment, `e` adds members (with `Tab` in the plan to move a guest that already belongs to another pool), `r` drops members and `d` removes an empty pool after typing its name. In **Tags**, each tag shows its count and the datacenter color in text, along with the usage rules; `Enter` filters the guest list by the tag, `t` adds and `w` removes. On any pool or tag, `S` starts, `s` shuts down, `x` force stops, `R` reboots and `z` suspends in bulk.

In the guest list, `Space` marks or unmarks a guest, `*` marks or unmarks all visible guests and `Esc` clears the selection. With guests marked, the bar offers `S`, `s`, `x`, `R`, `z` and `@`, which opens the add or remove tag form (also available without marking for the focused guest). The plan lists each target and each excluded guest with the reason; paused guests stay out of `S` (start) and templates never enter. Shutting down, stopping, rebooting and suspending in bulk require typing the exact target count, and progress and results appear per guest. In the **Summary** tab of the **Node** panel (`` ` ``), `S` starts all guests on the node (with `Tab` for `--force`, since without it Proxmox starts only start-at-boot guests), `x` stops all and `m` migrates all to another node; `x` and `m` require typing the node name.

![Proxmox Groups in the TUI: resource pools, members and summed usage](../../../docs/images/tui/en/linux-proxmox-grupos.png)

![Proxmox Tags in the TUI: tags in use, colors and datacenter rules](../../../docs/images/tui/en/linux-proxmox-etiquetas.png)

![Proxmox bulk action plan in the TUI: multi-select, targets and excluded guests](../../../docs/images/tui/en/linux-proxmox-grupo-plano.png)

`o` opens the **Backups** panel of the guest, with the date in UTC, the size, the storage, the notes, the volume and the mark `✓ protected` or `○ not protected`. In a short terminal it also takes the place of the details. With the focus on it, `n` opens the backup form: storage, how to copy (**Non-stop**, **Pause** or **Shut down**), compression, notes and **Protect**. `r` restores to a new guest or, with **Replace**, over the present one, which must be stopped, loses its disks and has its ID asked for. `i` changes the notes and the protection; taking the protection off asks for the volume typed. `d` deletes the backup and asks for the volume typed. The list is read again every 60 seconds at most, with `u` and after each action.

`h` opens the **Backup jobs** panel of the server, in the place of the guests. Each job shows the ID, the schedule in words, the machines, the retention, the next run in UTC and the state, `●` on or `○` off. The line `! Without a scheduled backup` names the machines outside every job, and the detail has **Covers today**, with the machines of the chosen job. The list is read again with the servers.

In the **Backup jobs** panel, `n` creates, `i` edits, `w` turns on or off and `r` runs now. `d` deletes and asks for the ID typed; the backups already made are kept. The form asks for the schedule, on the clock of the server (the arrows bring examples), the storage and the machines: **Choose**, **All** or **Pool**. When creating, the ones without a scheduled backup come marked. `Space` marks, `a` marks all and `n` clears. The retention can be **Of the storage**, **All** or **By quantity**, with numbers for Last, Hours, Days, Weeks, Months and Years. What goes beyond it is deleted at each run, except the protected backups. There are also the node, how to copy, the compression, the notes template, the comment and **On**. A text with several lines becomes a single one when you change it here.

`r` on a job makes its backups at once, without changing the schedule. The plan shows the machines of each node, what is left out and whether the retention deletes old backups. The nodes run one at a time, and a failure does not stop the next ones. At the end, the screen shows the result of each node, as in `failed on 1 of 2 nodes`.

`m` on the guests opens the migration: target node and storage. A running VM moves without stopping, and a running container restarts. When the VM has local disks, the plan shows them, and `Tab` accepts their copy.

All actions except the console run the `proxmox` command with `--dry-run` and show the plan: the same key confirms and any other key cancels. A force stop asks for the ID of the guest, and removing a server asks for its name, because the first cuts the power and the second deletes the kept token. Only the actions the state allows appear: a template has no power action and takes no new snapshot, but it can be cloned, edited and removed, only without changing disks, cards, media or boot order, and a container has no `z`, `v`, media, boot order or cloud-init. The action goes on if you leave the screen, and the result carries the identifier of the task in Proxmox.

A failing server shows the cause and what to do, and the others stay visible. The web has the same module at `/proxmox`, with the same data and actions; the text console only opens in the terminal, and the web gives the address and the command.

### Ansible

Open card **Ansible** or run `{{bin}} tui --tab ansible`. The module takes care of the Ansible projects registered in this edition: machines, encrypted secrets, keys, diagnosis, playbooks, history, Galaxy, modules, check and templates. If you never used Ansible, the Ansible concept page has the terms and a full example.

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

### Docker

Open card 0 or run `{{bin}} tui --tab service`. The **Service** module (`service`) shows what `{{bin}} service status` and `{{bin}} service url` answer: whether the service is installed and running, its addresses (the ones of the running service; with it stopped, the ones of the `service.host` and `service.port` keys, with the note `from the settings: the service is not running`), whether the account exists (with the setup code while it does not), the API and Docker accesses, the API key and the MCP URL by their prefix only, and the active machine color theme with its truecolor swatch. `k` runs `{{bin}} service api-key create` and `m` runs `{{bin}} service mcp-url --rotate`: the first key shows the plan, `s` confirms and any other key cancels. The new key or URL stays on screen until `Enter`, and is erased from it then. `p` asks for the new 6-digit PIN twice, refuses on the screen what does not have 6 digits and hands it to `{{bin}} service reset-pin --pin-stdin` by standard input, never on the command line; a weak PIN comes back with the message of the command. `c` opens the selector for the 21 color themes and saves to `tui.palette`. On a version without one of these commands, its key does not appear. The web has the same data and actions in **Settings** (`/settings`, including **Appearance** at `/settings/appearance`).

Open card 9 or run `{{bin}} tui --tab docker`. The module shows the local Docker in nine collections, switched with `Tab`: **Containers** (short ID, name, image, state with a symbol, status, ports, CPU, memory and creation), Swarm **Services** (mode, replicas and image), Swarm **Stacks** (services, replicas, file origin and last update), **Networks** (driver, scope and containers), **Volumes** (driver, mount point and the size measured by the service, or `measuring`), **Images** (tags, size, creation and use), Swarm **Nodes** (role, availability, state and leader), **Secrets** (name and services, never the value) and **Configs** (size and services). The `H` key opens the log history kept by the service. The bottom panel shows the fields of the selected item.

Actions follow the Inventory pattern: the first press (`s`, `S`, `R`, `r`, `d` or `x`) runs the `docker` command with `--dry-run` and shows the plan; the same key again runs it; any other key cancels. On containers, `s` stops, `S` starts and `R` restarts. On Swarm services, `s` asks for the desired replica count to scale (refuses global services), `r` restarts by incrementing `ForceUpdate` and `x` removes standalone services (refuses services belonging to a stack). On Swarm stacks, `f` opens **Select stacks** (`Space` toggles selection, `Enter` lists candidate source files, `o` prompts for another path and `s` saves the selection with plan and confirmation), `Enter` opens the stack detail (with `m` to toggle the **Map** panel and `l` for the selected service logs), `n` creates a new stack, `e` edits the source file in the terminal editor (`$VISUAL`, `$EDITOR`, `nano` or `vi`) validating with `docker stack config` in the source directory and saving with `--base-sha256` (offering to reload on conflict), `d` deploys from the source file (`p` toggles `--prune` in the plan) and `x` removes requiring you to type the stack name (`Tab` toggles deleting the SetupVibe folder; adopted source files are never deleted). `x` also removes a container, image, volume or network, never with force. On containers and services, `l` opens live logs in the details panel, with `p` to pause or resume, `/` to filter text and `Esc` to return to the list. Actions run the CLI in another process, the same path as the web and `{{bin}} docker`.

With the Docker access off in the service settings, the module shows the warning of the web and does not open the socket. Without Docker on the machine, it shows the `{{bin}} install docker` command of the edition. The web has the same module, at `/docker`, with the same data and actions, including **Select server stacks** (`/docker/stacks/fontes`) and **Stack map** (`/docker/stacks/:name/mapa`), plus the **Services**, **Map** and **Source file** tabs in the detail view.

![Docker module of the Omarchy edition: containers with state, ports and the details of the selected one](../../../docs/images/tui/en/omarchy-docker.png)

![Plan to stop a container in the Docker module of the Omarchy edition, before confirming](../../../docs/images/tui/en/omarchy-docker-plano.png)

![Docker module of the Omarchy edition with the Docker access off in the service](../../../docs/images/tui/en/omarchy-docker-desligado.png)

![Swarm nodes in the Docker module of the Omarchy edition, with role, availability and leader](../../../docs/images/tui/en/omarchy-docker-nos.png)

![Plan to drain a Swarm node in the Omarchy edition, with the hostname to type](../../../docs/images/tui/en/omarchy-docker-esvaziar.png)

![Form of a new Swarm secret in the Omarchy edition](../../../docs/images/tui/en/omarchy-docker-segredo.png)

![Docker log history in the Omarchy edition: sources, retention and disk use](../../../docs/images/tui/en/omarchy-docker-historico.png)

![Saved lines of a day in the Omarchy edition, filtered by text and output](../../../docs/images/tui/en/omarchy-docker-historico-dia.png)

### Machines

Open the **Machines** card, run `{{bin}} tui --tab machines` or store the start screen with `{{bin}} config set tui.initialTab machines`. The Machines module (`machines`, specs 0118, 0119 and 0122) shows the other machines you administer over SSH, in two views switched with `Tab`, **List** and **Keys**. Without any machine saved, the screen opens a guided start explaining what the module is for, what to have at hand and how to add (`n`) or import (`i`). In the list, each machine shows state with a symbol and a word, address, user, tags, origins and a second line with the next step (`nextStep`); from 100 columns on, the detail and the plan stay beside the list. In the Machines list, `n` adds (the first field **Paste a command or address** accepts `ssh user@address -p port -i key`, `user@address:port`, `ssh://` and IPv6 without running anything, refuses shell signs, reports what it ignored, and help follows the focused field), `i` imports (the preview first, then the choice), `e` edits, `R` takes a machine out of the list with the name typed, `c` confirms the SSH identity, `u` reads the state now, `space` marks, `a` marks all, `t` installs Tailscale on the marked ones, `w` moves to the tailnet address, `k` installs a key, `s` opens the SSH terminal, `x` runs a command on the marked ones (with a plan and a scrollable output panel), `U` updates packages on Debian and Ubuntu, `B` reboots requiring each machine name typed and protecting Swarm quorum, `I` installs SetupVibe remote, `G` generates the Ansible inventory with the diff, `h` opens the action history and `Enter` opens the detail; in the detail, the next step appears with its explanation and the key that resolves it (`c`, `k`, `u`, `Enter`, `s`, `U` or `t`), `j` walks the links and `g` opens the module of the link (Docker, Ansible, Proxmox or Tailscale).

In the Machines keys, `n` creates a new key and `X` takes a key off a machine. Opening the terminal (`s`), creating a key and installing a key on a machine that only takes a password suspend the screen and hand the terminal to `ssh` or `ssh-keygen`, which ask for the passphrase and the password; the TUI comes back when the program ends and never sees either value. The sudo password and the new account password of `remote init` go into hidden fields and leave memory when the action ends.

Every action shows the `--dry-run` plan first: the same key confirms and any other one cancels. A changed identity stops the action, with no option to ignore it ([Machine with a changed SSH identity](troubleshooting.md#machine-with-a-changed-ssh-identity)). Taking a machine out of the list changes nothing on the server. The web has the same module at `/machines` (including `/machines/runs`, `/machines/update`, `/machines/reboot` and `/machines/ansible-inventory`, with the CLI command to copy where there is no terminal).

## Virtual machines

Open card 8 or run `{{bin}} tui --tab qemu`. The module exists in the Omarchy
edition; in the Windows and WSL editions the same module appears as **WSL**,
with the distributions of the host, and opens with `--tab wsl`. In the other
editions, `--tab qemu` opens the Home.

![Omarchy QEMU screen: list on the left and details of the selected instance](../../../docs/images/tui/en/omarchy-qemu.png)

The status line shows the host: KVM available, missing tools or the `init`
command that prepares the machine. Below, two panels with the title inside the
border. On the left, the VMs in two-line blocks: bold name, state as symbol,
color and word (`● running`, `○ stopped`), vCPUs and memory. On the right,
the details of the chosen VM: phase, vCPUs, memory, ISO, disk, PID and the local
SSH port. The focused panel has the accent border.

![Omarchy QEMU screen with no instances](../../../docs/images/tui/en/omarchy-qemu-vazio.png)

![Omarchy QEMU screen filtered by name](../../../docs/images/tui/en/omarchy-qemu-filtro.png)

`Tab` or `Enter` opens the actions of the VM: status, start, stop, console,
provision, eject the ISO, remove the VM and remove the VM with its disk,
followed by doctor, `init`, list and fetch ISOs and create a VM. Reads run at
once. Actions that change the machine ask for the fields they need and show the
**plan**: the real `--dry-run` steps, the equivalent command and the warning of
the action. `y` confirms; `Esc` or `n` cancels without running anything.
While it runs, only the global keys act and the panel shows the progress with the elapsed time; at the end,
the result with `✓` or `✗`, and the list is read again. The console suspends
the TUI and comes back to it when you leave.

![Actions of the stopped instance on the Omarchy QEMU screen](../../../docs/images/tui/en/omarchy-qemu-acoes.png)

![Create VM form on the Omarchy QEMU screen, field 1 of 5](../../../docs/images/tui/en/omarchy-qemu-criar.png)

![--dry-run plan of an action on the Omarchy QEMU screen, before confirming](../../../docs/images/tui/en/omarchy-qemu-plano.png)

![Action in progress on the Omarchy QEMU screen](../../../docs/images/tui/en/omarchy-qemu-progresso.png)

![Action result on the Omarchy QEMU screen](../../../docs/images/tui/en/omarchy-qemu-resultado.png)

![Help of the Omarchy QEMU screen](../../../docs/images/tui/en/omarchy-qemu-ajuda.png)

Removing the VM keeps the disk. Erasing the disk is a separate action, with its
own warning. Without permission, with another run in progress or with a pending
restart, the panel explains the reason and what to do.

![Removal confirmation on the Omarchy QEMU screen, with the warning and --confirm](../../../docs/images/tui/en/omarchy-qemu-confirmacao.png)

![Omarchy QEMU screen with insufficient permission](../../../docs/images/tui/en/omarchy-qemu-erro.png)

```text
 ╭─ VMs · 2/2 ──────────────────╮ ╭─ Details · dev ────────────────────╮
 │ ▌ dev                        │ │ Instance          dev              │
 │   ● running · 2 vCPU · 4 GiB │ │ State             ● running        │
 │   lab                        │ │ Phase             disk boot        │
 │   ○ stopped · 1 vCPU · 2 GiB │ │ SSH               127.0.0.1:2222   │
 ╰──────────────────────────────╯ ╰────────────────────────────────────╯
```

## Theme

The TUI separates **brightness mode** (`tui.theme`: `night` default, `day` or `terminal` in ANSI) from **color theme** (`tui.palette`, default `marinho`). The `T` key or the header button switch the mode and write `tui.theme`; `P` (or `c` in the Service module) opens the selector for the 21 truecolor themes and writes `tui.palette`, shared with the web interface. In `terminal` mode, the palette is still saved and `T` switches to dark or light truecolor. Colors have role names (`accent`, `textDim`, `border`), not hue names, so a theme change does not require editing the screens.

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

Visual principles, in the modern unix style:

- rounded borders with the title on the border itself;
- dim labels on the left and full-color values on the right;
- one accent color for what is active, a secondary for links and external
  origins; green, amber and red only for state;
- status bar with inverted key blocks;
- two columns of breathing room between neighbouring panels and one row between
  bands; one cell of internal padding and one empty line before the content;
- wrapped text stays aligned with the text, not with the line symbol;
- nothing blinks, nothing scrolls on its own.

## Creating a module

1. Copy `shared/tests/template/screen/example.ts` to a new file in `shared/tui/`
   or `shared/core/tui/screens/`.
2. Fill in `id`, `title`, `description` and `mount(ctx)`. Use the components from
   `shared/core/tui/components.ts` (`panel`, `keyValueTable`, `list`, `heading`,
   `dim`, `spacer`) and the colors from `ctx.theme`.
3. Declare the module keys in `keys` and handle them in `onKey`. They appear in
   the bottom bar before the global ones. Return `true` only for the key you
   handled.
4. If the module needs periodic refresh, start the timer in `onEnter` and clear
   it in `onLeave`. `onLeave` also runs when the TUI closes.
5. Register the module in `shared/core/tui/screens/index.ts`. The list order
   defines the number of each module.
6. Add the module to `BENTO` in `shared/tui/home.ts`, otherwise it gets a number
   and a key but no card on the Home.
7. Add the texts in `shared/tui/i18n.ts`, including `sub.<id>` for the module
   subtitle, in both languages.
8. If the `id` is a valid initial module, add it to `tui.initialTab`
   (`shared/core/config/settings.ts`) and to `--tab`
   (`shared/core/cli/commands/tui.ts`).

The TUI runs on OpenTUI (`@opentui/core`). Use `BoxRenderable`,
`TextRenderable` and `ScrollBoxRenderable`, plus the other renderables of the
package. Always hand the terminal back with `renderer.destroy()`; `mountTui()`
already does it for `q`, `Esc` and `Ctrl+C`.

The interface has no tabs: `tui.initialTab` and `--tab` keep the name `tab`, and
the help text calls each screen a module. `Tab` still switches the focus between
categories and tools in the Inventory.

## Testing without a terminal

`shared/tests/tui.test.ts` mounts the interface with `createTestRenderer` from
`@opentui/core/testing`, presses keys with `mockInput.pressKey` and checks the
frame with `captureCharFrame`. `mountTui` accepts any renderer; `startTui`
creates the real one.

## List with selection

`listPanel(renderer, theme, { title, items, onSelect })` builds a list with
`ScrollBoxRenderable`. The current item gets `theme.surfaceHigh` as background
and `theme.accent` as text, and the scroll follows the selected item.

| Return | Use |
| --- | --- |
| `box` | add it to the layout; `handleKeyPress` handles up/down, j/k and Enter |
| `move(delta)` | moves the highlight without calling `onSelect`; respects the limits |
| `selected()` | returns the current index, or -1 for an empty list |
| `select(index)` | highlights the index and calls `onSelect(index)` |

In the screen, handle up/k with `move(-1)`, down/j with `move(1)` and Enter with
`select(selected())` inside `onKey`. The `r` key can go back to the first item
with `move(-selected())`. Declare those keys in `keys` so they appear in the
bottom bar. The complete example is in
`shared/tests/template/screen/example.ts`. Do not forward the same key through
the `box` focus and through `onKey` at the same time.
