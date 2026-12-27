# Remote edition TUI

The TUI uses the same executable as the CLI and serves to operate the machine
over SSH with an interactive terminal. It opens on the Home, a bento grid with
one card per module, and shows the version, the detected system and the saved
edition in the header.

```bash
{{bin}}
{{bin}} tui --tab tailscale
```

Without a TTY, the command exits with code 8. For automation, use the CLI with
`--json`.

## First use

On the first launch on a headless Debian or Ubuntu machine, the menu suggests
the Remote edition and saves the choice in `~/.setupvibe/edition.json`. Press
`E` to change the edition later. The choice applies to the TUI and to commands
without a prefix. On a VPS, log in over SSH with an interactive terminal: the
TUI runs where the binary runs.

## Home and modules

| Number and module | What it shows |
| --- | --- |
| 1 Inventory | installed, available and failing items, by category |
| 2 Users | Linux accounts and the working account checklist |
| 3 Doctor | problems, warnings and passing items, the same as `doctor` |
| 4 Logs | runs and events from `~/.setupvibe/logs` |
| 5 Tailscale | device, IP, tailnet, published services and network check |
| 6 System | CPU, memory, disk, network, load and processes |
| 7 About | version, edition, update, system and language |
| 8 Proxmox | running guests over the total and up to four servers with their state, version and the highest RAM use among the nodes, or the cause of the failure |
| 9 Docker | containers, how many run, volumes and images from the last read of the module; with the access off, the warning |
| 0 Service | state of the web service, its addresses, the API and Docker accesses, the API key, the MCP URL by prefix and the active color theme; a restart notice with the command when the binary on disk is newer than the service |

The Home card summarises the state and the recommended next step. A click or
`Enter` opens the matching module.

![Remote TUI Home: module cards with a live summary and the next step](../../../docs/images/tui/en/remote-inicio.png)

## Keys

| Key | Action |
| --- | --- |
| `←` `↑` `↓` `→`, `h` `j` `k` `l` | move between the Home cards; `u` reloads the cards |
| `Enter`, `space` | open the selected card |
| `1` to `9`, `0` | open the module with that number; `0` opens the tenth, Service |
| `Esc`, `Backspace` | back to the Home; on the Home, `Esc` quits |
| `L` | switch the language between Portuguese and English |
| `T` | switch the brightness mode (`night`, `day` and `terminal`) without changing `tui.palette` |
| `P` | open the selector for the 21 truecolor themes and save to `tui.palette` (independent from `T`) |
| `E` | open the edition menu: `↑` `↓` choose, `Enter` saves, `Esc` closes |
| `M` | opens the Migration screen while the migration from SetupVibe 1 is possible; otherwise it does nothing |
| `?` | show or hide the help |
| `q`, `Ctrl+C` | quit |

![Edition picker opened with E, with Remote suggested](../../../docs/images/tui/en/remote-edicao.png)

With the help open, only `?`, `Esc` and `Backspace`, which close it, and `q` act.

![Help open on the Remote Home, listing the global keys](../../../docs/images/tui/en/remote-inicio-ajuda.png)

| Module | Keys | Action |
| --- | --- | --- |
| Inventory | `v` | switches between the bundles view, which opens first, and the categories and tools view |
| Inventory (Bundles) | `h` `l` `j` `k`, `←` `→` `↑` `↓` | move between the bundle cards |
| Inventory (Bundles) | `Enter` | opens the kit sheet: table of items in order, with status, installed version and method |
| Inventory (Bundles) | `d` | inside an open kit sheet, switches between the tools table and the full kit guide (purpose, what it does on the machine, audience, what is included, what SetupVibe configures and first steps) |
| Inventory (Bundles) | `space` | in an open bundle, leaves out or brings back a missing or outdated item |
| Inventory (Bundles) | `i` | installs the bundle, only the items not installed yet (`bundle install <id> --exclude ...`): the first press builds the plan, the second confirms |
| Inventory (Bundles) | `U` | updates the outdated items of the bundle, with plan and confirmation |
| Inventory | `c`, `f`, `Tab` | focus on categories, on tools or alternate |
| Inventory | `j` `k`, `↓` `↑`, `h` `l`, `g`, `End` | move in the panel, switch category, first and last item |
| Inventory | `space`, `a`, `s` | mark the item, mark the visible ones, cycle the filter |
| Inventory | `e` | show or hide the status legend: what each status means and what to do; `j` `k` scroll it |
| Inventory | `Enter` | open the item detail screen in place of the tool list, with the long description, explained status, versions, install date (Installed on), method, program (Binary), Verify, site, Documentation, Requires, Required by, Kits, Command, embedded guide sections (What it is for, What it does, How to use, Quick start guide, Tips and Links) and allowed actions (specs 0052 and 0072); `j` `k` scroll and `Esc` or `Backspace` return to the list on the same item |
| Inventory | `V` | on the detail screen of a language installed by mise, opens the version choice list (`recommended`, `latest`, line or exact version) and saves it to `settings.json` (`languages set <item> <choice>`, spec 0077); `j` `k` move, `Enter` applies and `Esc` or `Backspace` cancel |
| Inventory | `i`, `r` | install or remove; the first key builds the plan and the second runs it |
| Inventory | `U` | updates the marked items, or the current item, with `update <ids>`; the first press builds the plan with `--dry-run` and the second runs it |
| Users | `↑` `↓`, `/`, `n`, `s`, `u` | select, filter, create an account, grant sudo and reload |
| Doctor | `f`, `u` | apply the safe fixes and run the check again |
| Logs | `j` `k`, `↓` `↑` | switch the run shown |
| Tailscale | `Tab`, `j` `k`, `↓` `↑`, `n`, `u`, `l`, `c`, `d`, `o`, `a`, `x`, `f`, `space`, `e` | switch the view (This machine, Services, Funnel, Panel, Settings, Machines and Diagnosis); choose the item; run `netcheck`; reload; `l` login with a QR, `c` connect, `d` disconnect, `o` sign out; `a` publish and `x` remove a service; `f` open or close the address to the internet; `space` toggle and `e` edit a setting |
| System | `[` `]` | switch section (Overview, CPU and load, Memory, Disk, Network, Containers) |
| System | `p` | cycle history period (24 h, 48 h, 72 h, Week) and 48 h forecast, with data points marked (`•` for history, `◦` for forecast) and per-item last, min and max summary (interactive tooltip on the web) |
| System | `u` | read the system again |
| About | `U` | upgrades the binary from the root `SEMVER` file (`--dry-run` plan, `s` confirmation, progress and result) |
| About | `u` | refreshes the version check from the `SEMVER` file |
| Proxmox | `c`, `g`, `p`, `o`, `h`, `y`, `Tab`, `↑` `↓`, `j` `k`, `PgUp` `PgDn` | `c` moves the focus to the servers, `g` to the guests, `p` to the snapshots of the guest, `o` to its backups, `h` to the backup jobs of the server, `y` to its images and `Tab` between the first five; the arrows and `j` `k` choose the item; `PgUp` `PgDn` scroll the details, the snapshots, the backups, the backup jobs or the plan |
| Proxmox | `/`, `f`, `e`, `a`, `t`, `u` | `/` filters the guests by text (`Enter` applies, `Esc` clears), `f` by type and `e` by state; `a` opens the **Add server** form, `t`, on servers, tests the selected one at once and `u` reads the servers again (it also happens every 15 seconds) |
| Proxmox | `S`, `s`, `R`, `z`, `v`, `x`, `n`, `b`, `d`, `l`, `r`, `m`, `i`, `w`, `M`, `t`, `U`, `,`, `.`, `;`, `=`, `-`, `[`, `]`, `\`, `'`, `` ` `` | `S` starts, `s` shuts down, `R` reboots, `z` suspends and `v` resumes (the last two only for VMs), with plan and confirmation; `x` force stops the guest and requires typing its ID or, on servers, removes the connection and requires typing its name; `n` creates a snapshot and `l` clones the guest, with form and plan; `b` goes back to the snapshot and `d` deletes the snapshot, typing its name; on guests, `d` removes a stopped one, typing the ID, and `Tab` in the plan turns on the cleanup of the references; on backups, `n` makes a backup, `r` restores and `d` deletes, typing the volume, and `i` changes the notes and the protection; on backup jobs, `n` creates, `i` edits, `w` turns on or off, `r` runs now and `d` deletes, typing the ID; on images, `n` downloads one, `e` uploads a file of this machine, `t` creates a VM template from a disk image, `f` filters by type and `d` deletes, typing the volume, and `x` cancels an upload in progress; `M` creates a VM or container, with form and plan; on guests, `t` changes the CD media of a VM, `U` changes its boot order, `,` opens its cloud-init, `.` opens the console of the guest or, on servers, the shell of a node, `b` adds, moves or removes a disk, `w` adds, changes or removes a network card, `i` changes cores, memory, swap, name, description and automatic start and `r` grows a disk; `m` migrates the guest to another node, and `Tab` in the plan accepts the copy of the local disks; `;` opens the network of the node: interfaces, pending changes and management; in it, `n` creates, `i` edits, `d` removes, `a` applies, `x` discards, `f` filters by type and `←` `→` change the node, with plan and confirmation on the changes; `=` opens the storages of the server; in it, `n` creates, `i` edits, `d` removes, `f` filters by type and `Tab` changes the panel, with plan and confirmation on the changes; `-` opens the access of the server; in it, `←` `→` change the list, `n` creates, `i` edits, `d` removes, `p` shows the effective permissions and `/` filters, with plan and confirmation on the changes; `[` opens the firewall of the server; in it, `←` `→` change the list, `l` changes the level, `o` changes the node, `n` creates, `i` edits, `d` removes, `w` turns on or off, `<` moves the rule up and `>` down, `e` puts an entry in the IP set and `x` takes one out, `r` shows the log, `Enter` opens the rules of the group and `/` filters, with plan and confirmation on the changes; `\` opens the cloud-init files of the server; in it, `n` saves a new file, `i` updates, `d` removes and `/` filters, with plan and confirmation on the changes; `'` opens the physical disks and the pools of the server; in it, `←` and `→` switch between **Physical disks** and **Pools**, `n` creates a pool, `i` initializes a disk, `d` wipes the disk or removes the pool, typing the path or the name, `f` shows only the unused disks and `/` filters, with plan and confirmation on the changes; `` ` `` opens the node of the selected guest or, on servers, the first one online; in it, `←` `→` change the part, `o` goes to another node, `b` restarts and `d` shuts down the node, typing its name, `s`, `x`, `r` and `e` start, stop, restart and reload a service, `r` refreshes the list of packages, `i` shows how to install or edits the DNS, `z` edits the time zone, `f` filters the logs or shows only the failed tasks, `/` filters the services and `.` opens the shell of the node, with plan and confirmation on the changes; `]` opens the cluster of the server; in it, `←` `→` change the list, `n` creates or adds, `i` edits, `d` takes out or removes, `m` migrates, `r` relocates, `e` shows the entry in a cluster or the data to join and `/` filters, with plan and confirmation on the changes |
| Docker | `Tab`, `j` `k`, `↓` `↑` | `Tab` switches the collection (containers, services, stacks, networks, volumes and images); the others choose the item |
| Docker | `Enter`, `l` | in the Stacks collection, `Enter` opens the stack detail; `l` opens live logs for the selected container or service (including inside a stack detail; `p` pauses, `/` filters, `Esc` goes back) |
| Docker | `f`, `m`, `n`, `e`, `d` | in the Stacks collection, `f` opens **Select stacks** (`Space` toggles, `Enter` picks a candidate, `o` enters another path, `s` saves with plan), `m` toggles the **Map** panel in the detail view, `n` creates, `e` edits the source file in the terminal editor (`$VISUAL`, `$EDITOR`, `nano` or `vi`) with `--base-sha256` and `d` deploys (`p` toggles `--prune`) |
| Docker | `s` | stops the selected container or scales the selected replicated service; the first press builds the plan and the second runs it |
| Docker | `S`, `R`, `r` | `S` starts and `R` restarts the selected container; `r` restarts the selected Swarm service (`ForceUpdate`); all with plan and confirmation |
| Docker | `x` | removes the selected container, standalone Swarm service, stack (requires typing its name; `Tab` toggles deleting the saved file), image, volume or network, without force, with plan and confirmation |
| Docker | `u` | reads the collections again; the module also reads them every 5 seconds |
| Service | `k`, `m` | `k` creates a new API key and `m` a new MCP URL: the first key shows the plan, `s` runs it and the key or the URL appears once |
| Service | `p` | changes the 6-digit PIN of the account: typed twice, sent to `{{bin}} service reset-pin --pin-stdin` by standard input, and every session ends |
| Service | `c`, `u` | `c` opens the selector for the 21 machine color themes and saves to `tui.palette`; `u` reads the state of the service again |

In Tailscale, `Tab` switches the view (spec 0049). **Services** lists what Serve publishes and `a` opens the publish form (local port, path, protocol and port in the tailnet); `x` stops publishing the chosen address. **Funnel** says whether the tailnet allows Funnel and shows each HTTPS address; `f` opens or closes the address to the internet, with a warning that names the URL and the port. **Panel** (spec 0054) publishes SetupVibe by the name of this machine in the tailnet with Tailscale Serve, only inside the tailnet: it shows the state, the address, the target and the local port, and each impediment with the next step; `space` turns it on or off, and with another target at the address it plans the replacement with `--replace`. **Settings** shows the options of `tailscale set`; `space` toggles and `e` edits the name, the exit node and the routes. In **This machine**, `c` connects, `d` disconnects and `o` signs out, with the warning that the tailnet access drops. Every action goes through the plan of `--dry-run`: the same key confirms and any other key cancels. The auth key never shows on the screen.

![Remote Inventory help, with the screen keys](../../../docs/images/tui/en/remote-ajuda.png)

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

In the **Inventory**, the module bar explains what SetupVibe installs on this
machine, at pinned versions, and `e` swaps the tool list for the status legend
with item counts. The detail panel shows only the buttons of the actions the
status allows plus **Enter Details**, while **Mark visible** and **Filter** do
with the mouse what `a` and `s` do. Pressing `Enter` (or clicking **Enter
Details**) opens the full item detail in place of the list, with explained
status and method, pinned and installed versions, site, other copy and the
allowed actions; `j` `k` scroll it, `i`/`U`/`r` build the plan in the panel
below and `Esc` or `Backspace` return to the list on the same item.

![Remote Inventory: categories on the left, tools and item details](../../../docs/images/tui/en/remote-inventario-categorias.png)

![Remote Inventory with one item marked to install](../../../docs/images/tui/en/remote-inventario.png)

![Remote Inventory with the status filter on to install](../../../docs/images/tui/en/remote-inventario-filtro.png)

![Shell category of the Remote Inventory](../../../docs/images/tui/en/remote-shell.png)

![Remote install plan: --dry-run steps before confirming](../../../docs/images/tui/en/remote-plano.png)

![Remote install in progress, with the meter and the log steps](../../../docs/images/tui/en/remote-progresso.png)

![Remote install result, done](../../../docs/images/tui/en/remote-resultado.png)

![Remote Doctor: problems, warnings and the command that fixes each](../../../docs/images/tui/en/remote-doctor.png)

![Remote Logs: runs and the events of the selected one](../../../docs/images/tui/en/remote-logs.png)

![Remote Machine: live CPU, memory, disks and network](../../../docs/images/tui/en/remote-maquina.png)

![Remote About: version, executable and credits](../../../docs/images/tui/en/remote-sobre.png)

In Tailscale, when the client is installed and the device is waiting for
connection, `l` opens the login with URL and QR. Approval in the tailnet is
still an administration step.

![Remote Tailscale: tailnet state and online machines](../../../docs/images/tui/en/remote-tailscale.png)

Open card 8 or run `{{bin}} tui --tab proxmox`. The module shows the Proxmox VE servers registered with `{{bin}} proxmox connection add <name>` or with the `a` key, in eighteen panels: **Summary** (running VMs and containers, CPU and RAM of each node), **Storage** (use per node, in its own panel from 130 columns and inside the Summary below that), **Servers**, **Guests** (grouped by node), **Details**, **Snapshots**, **Backups**, **Backup jobs**, **Images**, **Network**, **Storages** (the definitions), **Access**, **Firewall**, **Cluster**, **Cloud-init files**, **Disks**, **Node** and **History**. The state of each guest has a symbol and a word: `●` running, `○` stopped, `◐` paused, `◌` suspended, `?` unknown and `◇` template. `a` opens the **Add server** form: where Proxmox is (**Over the network** or **This machine**), name, address, token ID, token secret and certificate (**Verify** or **Accept unverified**). The secret shows as a mask and goes encrypted to the vault. With an unverified certificate, the server shows the warning `! TLS not verified`. `p` opens the **Snapshots** panel of the guest, with the name, the date in UTC, the description and the **with memory** mark. In a short terminal it takes the place of the details, and `Esc` goes back. `n` asks for a name and a description and, on a running VM, offers to keep the memory. `b` takes the guest back to the snapshot and discards what changed after it; `d` deletes the snapshot. Both ask for the name typed. `l` opens the clone form: name, ID (already with the next free one), type (**Full** or **Linked to the template**), node and storage. At the end, the new guest is selected. `d` on a stopped guest shows the disks that will be deleted and asks for the ID. In the plan, `Tab` turns on the cleanup of backup jobs, replication and loose disks. `M` creates a machine. The screen asks **What to create**, VM or container, and opens the form. The node comes first, only among the online ones, because it sets the storage, the images and the bridges on offer. Both kinds ask for name, ID (empty uses the next free one), cores, memory, storage, disk size, bridge, **Automatic start** and **Start after creating**. The VM also has **ISO**, **System**, **Firmware** and **QEMU agent**. The container has **Template**, swap, address (**DHCP** or **Fixed**, with gateway), **Public key**, **Privileged** and **Nesting**. Use `PgUp` and `PgDn` to scroll the form. If the node has no container template, the screen says to download one in **Images**, on the `y` key, and `Enter` reads again. The plan tells when the VM has no installation media and when the container has no public key. `Esc` in the plan goes back to the form with what you typed. After a failure, `Enter` goes back too, except when the task is still running in Proxmox. At the end, the new machine is selected. `i` on a guest changes cores, memory, swap (containers only), name, description and automatic start, and sends only what changed. If the guest is not off, cores and memory may only take effect after a restart, and the plan says so. A description with several lines becomes a single one when you change it here. `r` grows a disk: `+10` adds 10 GiB and `50` is the final size. The disk does not shrink afterwards and, in a VM, the partition inside is grown apart. `b` on a guest opens the disks. The screen asks **What to do**. **Add** asks for the storage and the size in GiB. The VM also has **Bus**, **SSD** and **Discard**, and the container, **Mount path** and **Goes in the backup**. **Move** asks for the disk and the target storage, on the same node. The VM also has **Format**. The old volume is kept as an unused disk, unless you choose to delete it. A VM can stay on, but a container has to be off. **Remove** lists the disks that can leave, without the boot one, the main one of the container and the CD drive. The volume is kept as an unused disk. With **Delete the volume**, or on an unused disk, the data is deleted and the screen asks for the ID of the guest. `t` on a VM opens the media of the CD drive. Choose an ISO of the node or **No media**, which leaves the drive empty. If the VM has more than one drive, the screen asks which one. If it has none, the drive is made, and on a VM that is not off it may show only after a restart. With no ISO on the node, the screen shows how to bring one through **Images**. `U` on a VM opens the boot order, with disks, CD, network, USB and PCI. `Space` puts a device in or takes it out, `+` moves it up and `-` moves it down. With the mouse, a click on the row puts it in or takes it out, and the `▲` `▼` arrows move it. The new order applies at the next start, and the plan warns when no disk is in it. The details of a VM show the media and the boot order. `,` on a VM, or the **[,] Cloud-init** button of the details, opens the cloud-init. The panel shows the drive, the user, whether there is a password, the keys, the network of each card, the DNS, the domain and what is missing from the image. The actions are **Edit**, **Regenerate image**, **View configuration** and **Remove drive**; on a VM without a drive, **Edit** and **Add drive**. In the form, `Space` marks a key, `a` marks all, `n` none, and **New key** takes the text of a `.pub` file. Each card has its IPv4 and IPv6, with address and gateway when they are fixed. There is no field to create a password, only **Take password out**, which shows when one is stored. At the end, there is a field for each own file: `user`, `network`, `meta` and `vendor`. The `user` file replaces the user, the password and the keys of the fields above, and **none** goes back to the values Proxmox generates. The image is made again after saving, and the VM reads it at the next start. **View configuration** shows the generated user, network and metadata, with the password hidden. `.` on a guest, or the **[.] Console** button of the details, opens its console. On the servers, `.` or **[.] Node shell** opens the shell of a node and, when there is more than one, asks which. The screen first shows the key that leaves, the state, the command and the address for the browser. `Enter` gives the whole terminal to the session, and at the end the TUI comes back with the same selection and the result. The key that leaves is `Ctrl+]` through the API; on a local connection, `Ctrl+O` on a VM and `Ctrl+A` and then `q` on a container, or `exit` when it uses `cmode: shell`. On a container that asks for a login, the screen says that, if it was created without a password, the way in is the node, with `pct enter <vmid>`. When there is no text console, as on a stopped guest, a template or a VM without a serial port, the screen gives the reason and what to do. The **Console** line of the details says what the guest offers. `w` on a guest opens the network cards, with **Add**, **Change** and **Remove**. The form has the bridge, the VLAN and the firewall. The VM also has the model, and the container, the address and the gateway. A change sends only what is different, and the MAC stays. On a guest that is not off, the change may cut the access to it, and the plan says so. `;` opens the **Network** of a node, in the place of the guests, with the interfaces grouped by type, the detail of the chosen one and the **Pending** panel, with the difference Proxmox worked out. The list already carries the pending values. `◆ management` marks the interface the node is reached through, `! pending`, the one with a change to apply, and `◇ read only`, Open vSwitch and SDN. `←` and `→` change the node, `f` filters by type and `Tab` switches between the interfaces and what is pending. `n` creates a bridge, a VLAN or a bond, `i` edits and `d` removes. These three only save the change: `a` applies everything that is pending on the node, and `x` discards it, also what was changed in Proxmox itself. The plan of both shows the whole difference, and, if it changes before the confirmation, nothing is sent. Editing or applying something that touches the management asks for the name of the node typed, and the management has no **Remove**. A physical card only changes comment, MTU and start, and nothing changes on it when it gets its address by DHCP. When the connection cannot tell what is pending, as on a local connection with another node of the cluster, apply and discard do not show. Below 110 columns, the detail stays inside the list. `=` opens the **Storages** of the server, in the place of the guests, with the type, the content, the nodes, the state and the use of each one. The detail shows the use on each node, the fields and what uses it: guests, volumes and backup jobs. `◆ system` marks `local`, `◇ shared`, the one the nodes share, and `▪ read only`, types such as Ceph. `n` asks for the type and opens its form, `i` edits and `d` removes only the definition: the data stays where it is. The password of a Proxmox Backup Server or of a CIFS with a user shows as dots, goes only to Proxmox and is asked for again after a failure. A local connection takes no password, so on it a CIFS connects as a guest and a Proxmox Backup Server is refused. Turning a storage off, or taking it from a node, with running guests that have disks in it asks for its name typed. `local` and the ones with a disk of a guest are not removed. `f` filters by type, `u` reads again and `Esc` clears the filter or goes back to the guests. In a narrow terminal, the bar may not show `=`, but the key works and is in the help, under `?`. `-` opens the **Access** of the server, in the place of the guests, with five lists: **Users**, **Groups**, **Roles**, **Tokens** and **Permissions**. `←` and `→` change the list. `n` creates, `i` edits and `d` removes or, on the permissions, takes. On a permission, `i` only changes **Propagate**. `◆ this connection` marks the user and the token SetupVibe uses, which are not removed. On a user or a token, `p` opens the **Effective permissions**, with the sum of groups, roles and paths; in it, `/` asks for a path. A password only exists at the creation of a user of the realm `pve` and shows as dots. The **Secret of the token** shows only once, in the result, and is gone when you leave the screen: copy it right away or use **Keep as connection**, which takes it straight to the vault. A change that may take the access of SetupVibe away asks for the name of the connection typed. `/` filters the list, `u` reads again and `Esc` clears the filter or goes back to the guests. In a narrow terminal, the bar may not show `-`, but the key works and is in the help, under `?`. `[` opens the **Firewall** of the server, in the place of the guests. It starts at the datacenter: `l` goes to the node and to the guest that was selected, and `o`, to another node. The datacenter has the lists **Rules**, **Groups**, **Aliases**, **IP sets** and **Options**; a guest has no groups, and a node only has rules and options. `←` and `→` change the list. The top says whether the firewall is on, the policies and whether the management is covered, and warns when the rules are not in effect. `◆ covers the management` marks the rule that lets SetupVibe in by port 8006. `n` creates, `i` edits and `d` removes. `w` turns the rule on or off or, in **Options**, the firewall itself. The first rule that matches decides: `<` moves the rule up and `>` moves it down. On a group, `Enter` opens its rules, and `Esc` goes back. On an IP set, `e` puts an address in and `x` takes one out. `r` shows the log of the node or of the guest. If the list changed after it was read, nothing is sent and it is read again. A change that may close port 8006 shows the reason and asks for the name of the connection typed; on `Tab`, the screen offers the management rule already filled in. In a narrow terminal, the bar may not show `[`, but the key works and shows in the help, under `?`. `]` opens the **Cluster** of the server, in the place of the guests. The top has the name, whether there is quorum and how many votes are present. There are four lists: **Nodes**, **High availability**, **Groups** and **Options**, and `←` and `→` change from one to another. A server on its own only has **Nodes** and **Options**. Without quorum, the screen warns that the high availability is stopped and that Proxmox refuses the changes. In **Nodes**, `n` creates a cluster and `e` opens **Join a cluster**. On a server that is already in one, `e` shows the **Data to join** for another node. The entry is never sent: the plan has the warnings and the `pvecm add` to run on the node, and no screen asks for its password. `d` removes a node that is off. The node of the connection and a node that is online are not removed, and the screen says why. Creating a cluster and removing a node only run through a local connection and ask you to type the name; through a token, the screen shows the `pvecm` that does the same. In **High availability**, each machine shows the state asked for and the present one. `n` adds a machine, `i` changes the state, the group and the limits, `m` migrates, `r` relocates and `d` takes it out. Relocating turns the machine off and starts it on the other node. Proxmox queues the move: follow it by the present state. In **Groups**, `n` creates, `i` changes and `d` removes a group that nothing uses. Proxmox VE 9 no longer has groups, and the list says where to see the affinity rules. In **Options**, `i` opens the options of the datacenter, and an empty field goes back to the default. `/` filters the list, `u` reads it again and `Esc` clears the filter or goes back to the guests. The bar of the servers only shows `]` above 200 columns, but the key works at any width and is in the help, on `?`. `y` opens the **Images** panel of the server, in the place of the guests, with the ISOs, the templates and the disk images. `Tab` goes back to the servers, and `f` filters by **Type**. `n` downloads an image: in **Source**, choose **URL** or **Catalog**, and the node downloads the file through its own network. A URL that ends in `.qcow2`, `.raw` or `.vmdk` downloads a disk image, and only the storages that take it show. For an `.img` of a disk, choose **Disk** in **Type** and give a name with the extension of its format. A template the node already has does not show in the catalog. If the catalog is empty, the screen says to run `pveam update` on the node. `d` deletes the image and asks for the volume typed; the plan names the VMs that have it in the CD drive and the templates made from it. In the download, the checksum only exists on the web, in the CLI and in MCP. `e` opens **Upload image**, which takes a file of this machine to the storage: give the **File**, the node, the storage, the type, the **Name on the server** and, if you want, the **Check** by checksum. The plan shows the free space and warns when the file already exists: type the name to replace it. The upload shows the percentage and the bytes. `x` asks whether to cancel, and another `x` cancels. The copy of a local connection does not tell its progress and cannot be cancelled. `t`, on a disk image, opens **Create template**, with name, ID, storage, memory, cores, bridge and **Disk (GiB)**. If a step fails, the result shows what to run to finish or to delete the VM. `\` opens the **Cloud-init files** of the server, in the place of the guests, with the size and who uses each one. The detail shows the path on the node and the content, with the passwords and the private keys hidden. No key reveals them: for that, use `{{bin}} proxmox snippet show <volume> --reveal` in the terminal. `n` opens **New file**, `i` updates and `d` removes. The content comes from a file of this machine, up to 1 MiB, and does not show on the screen. Replacing a file that exists and removing one in use ask for the name typed. With a token, the content does not show and the `n` and `i` keys are off, with the path where to save the file on the node. An empty list with a token can be a missing `Datastore.Allocate` on the storage. `/` filters, `u` reads again and `Esc` clears the filter or goes back to the guests. `'` opens the **Disks** of the server, in the place of the guests. In **Physical disks**, each line has the model, size, type, use, health and wear, and the detail, the serial number, the partitions and the SMART. The wear is the part of the life of the disk already spent: the warning shows from 75% on, and the error, at 90%. The disk of the system shows with `◆` and without actions. `←` and `→` go to the **Pools**, with the space, the health and the storage over each one and, for ZFS, the state of each disk. `n` opens **New pool**: choose the kind, the unused disks, which never come marked, and, for ZFS, the **ZFS level**. **Storage** registers the pool in Proxmox with the same name. The plan shows the serial of each disk, and the run is refused if it changes. `i` writes a GPT on an unused disk, which a new pool does not need. `d` wipes a disk and asks for its path typed, or removes a pool and asks for its name. In the removal, **Take storage out** takes its record out of Proxmox, and **Wipe the disks** frees the disks. With a token, the wipe only shows the warning and the command to run on the node, because Proxmox only takes it from `root@pam` itself. `f` shows only the unused disks, `/` filters, `u` reads again and `Esc` clears the filter or goes back to the guests. `` ` `` opens the **Node**, in the place of the guests: the one of the selected guest or, on servers, the first one online. `←` and `→` change between seven parts, and `o` goes to another node. The **Summary** has the meters of CPU, memory, swap and system disk and the notices: failed service, certificate close to its end, kernel waiting for the restart, pending updates and enterprise repository without a subscription. In it, `b` restarts and `d` shuts down the node. The plan shows the machines that are on, what happens to them and the quorum, and the screen asks for the name of the node typed. In **Services**, `s` starts, `x` stops, `r` restarts, `e` reloads and `/` filters. The ones marked with `◆ essential` never stop, and the plan of the other requests on them only goes on after `Tab`, which accepts the drop of the connection. `Tab` also accepts the loss of the quorum, in the plan of the power. In **Updates**, `r` reads the list again and `i` shows how to install; the screen installs nothing. The detail has the notes of the package. In **Network and time**, `i` edits the DNS and `z`, the time zone. **Certificates** shows the days left, with a warning below 30. **Logs** has the last lines, with the secrets masked: `f` chooses lines, period and service, and only `u` reads them again. In **Tasks**, the detail has the log of the chosen one, and `f` shows only the failed ones. `.` opens the shell of the node, where you install the updates. If the connection goes through the node that restarted, the screen says **Connection lost** and waits for it to answer. On a keyboard with dead accents, press `` ` `` and then space. `u` reads again and `Esc` goes back to the guests. `%` opens the **History** of what is selected, over the full width and in the place of the guests: the guest, the storage or the node. `←` and `→` change between three parts. **Use** has a chart of each metric, with the last value, the trend, the lowest, the average and the highest. A `·` on the base is a stretch without data, such as the one of a guest that was off, and does not count as zero. `p` changes the period (**Hour**, **Day**, **Week**, **Month** and **Year**), `v` switches between **Average** and **Highest**, and `o` goes to another node or storage. **Top consumers** orders the guests: `m` chooses CPU, memory, network or disk, `n` switches between all nodes and a single one, and `Enter` opens the guest on the list. **Forecast** tells when each storage fills, always by the pace of the last month. It is an estimate, and with less than a week of readings the screen says **not enough history**. `Enter` opens the use of the storage. The screen only reads: `u` reads again and `Esc` goes back to the guests. `o` opens the **Backups** panel of the guest, with the date in UTC, the size, the storage, the notes, the volume and the mark `✓ protected` or `○ not protected`. In a short terminal it also takes the place of the details. With the focus on it, `n` opens the backup form: storage, how to copy (**Non-stop**, **Pause** or **Shut down**), compression, notes and **Protect**. `r` restores to a new guest or, with **Replace**, over the present one, which must be stopped, loses its disks and has its ID asked for. `i` changes the notes and the protection; taking the protection off asks for the volume typed. `d` deletes the backup and asks for the volume typed. The list is read again every 60 seconds at most, with `u` and after each action. `h` opens the **Backup jobs** panel of the server, in the place of the guests. Each job shows the ID, the schedule in words, the machines, the retention, the next run in UTC and the state, `●` on or `○` off. The line `! Without a scheduled backup` names the machines outside every job, and the detail has **Covers today**, with the machines of the chosen job. The list is read again with the servers. In the **Backup jobs** panel, `n` creates, `i` edits, `w` turns on or off and `r` runs now. `d` deletes and asks for the ID typed; the backups already made are kept. The form asks for the schedule, on the clock of the server (the arrows bring examples), the storage and the machines: **Choose**, **All** or **Pool**. When creating, the ones without a scheduled backup come marked. `Space` marks, `a` marks all and `n` clears. The retention can be **Of the storage**, **All** or **By quantity**, with numbers for Last, Hours, Days, Weeks, Months and Years. What goes beyond it is deleted at each run, except the protected backups. There are also the node, how to copy, the compression, the notes template, the comment and **On**. A text with several lines becomes a single one when you change it here. `r` on a job makes its backups at once, without changing the schedule. The plan shows the machines of each node, what is left out and whether the retention deletes old backups. The nodes run one at a time, and a failure does not stop the next ones. At the end, the screen shows the result of each node, as in `failed on 1 of 2 nodes`. `m` on the guests opens the migration: target node and storage. A running VM moves without stopping, and a running container restarts. When the VM has local disks, the plan shows them, and `Tab` accepts their copy. All actions except the console run the `proxmox` command with `--dry-run` and show the plan: the same key confirms and any other key cancels. A force stop asks for the ID of the guest, and removing a server asks for its name, because the first cuts the power and the second deletes the kept token. Only the actions the state allows appear: a template has no power action and takes no new snapshot, but it can be cloned, edited and removed, only without changing disks, cards, media or boot order, and a container has no `z`, `v`, media, boot order or cloud-init. The action goes on if you leave the screen, and the result carries the identifier of the task in Proxmox. A failing server shows the cause and what to do, and the others stay visible. The web has the same module at `/proxmox`, with the same data and actions; the text console only opens in the terminal, and the web gives the address and the command.

Open card 0 or run `{{bin}} tui --tab service`. The **Service** module (`service`) shows what `{{bin}} service status` and `{{bin}} service url` answer: whether the service is installed and running, its addresses (the ones of the running service; with it stopped, the ones of the `service.host` and `service.port` keys, with the note `from the settings: the service is not running`), whether the account exists (with the setup code while it does not), the API and Docker accesses, the API key and the MCP URL by their prefix only, and the active machine color theme with its truecolor swatch. `k` runs `{{bin}} service api-key create` and `m` runs `{{bin}} service mcp-url --rotate`: the first key shows the plan, `s` confirms and any other key cancels. The new key or URL stays on screen until `Enter`, and is erased from it then. `p` asks for the new 6-digit PIN twice, refuses on the screen what does not have 6 digits and hands it to `{{bin}} service reset-pin --pin-stdin` by standard input, never on the command line; a weak PIN comes back with the message of the command. `c` opens the selector for the 21 color themes and saves to `tui.palette`. On a version without one of these commands, its key does not appear. The web has the same data and actions in **Settings** (`/settings`, including **Appearance** at `/settings/appearance`).

Open card 9 or run `{{bin}} tui --tab docker`. The module shows the local Docker in six collections, switched with `Tab`: **Containers** (short ID, name, image, state with a symbol, status, ports, CPU, memory and creation), Swarm **Services** (mode, replicas and image), Swarm **Stacks** (services, replicas, file origin and last update), **Networks** (driver, scope and containers), **Volumes** (driver, mount point and the size measured by the service, or `measuring`) and **Images** (tags, size, creation and use). The bottom panel shows the fields of the selected item.

Actions follow the Inventory pattern: the first press (`s`, `S`, `R`, `r`, `d` or `x`) runs the `docker` command with `--dry-run` and shows the plan; the same key again runs it; any other key cancels. On containers, `s` stops, `S` starts and `R` restarts. On Swarm services, `s` asks for the desired replica count to scale (refuses global services), `r` restarts by incrementing `ForceUpdate` and `x` removes standalone services (refuses services belonging to a stack). On Swarm stacks, `f` opens **Select stacks** (`Space` toggles selection, `Enter` lists candidate source files, `o` prompts for another path and `s` saves the selection with plan and confirmation), `Enter` opens the stack detail (with `m` to toggle the **Map** panel and `l` for the selected service logs), `n` creates a new stack, `e` edits the source file in the terminal editor (`$VISUAL`, `$EDITOR`, `nano` or `vi`) validating with `docker stack config` in the source directory and saving with `--base-sha256` (offering to reload on conflict), `d` deploys from the source file (`p` toggles `--prune` in the plan) and `x` removes requiring you to type the stack name (`Tab` toggles deleting the SetupVibe folder; adopted source files are never deleted). `x` also removes a container, image, volume or network, never with force. On containers and services, `l` opens live logs in the details panel, with `p` to pause or resume, `/` to filter text and `Esc` to return to the list. Actions run the CLI in another process, the same path as the web and `{{bin}} docker`.

With the Docker access off in the service settings, the module shows the warning of the web and does not open the socket. Without Docker on the machine, it shows the `{{bin}} install docker` command of the edition. The web has the same module, at `/docker`, with the same data and actions, including **Select server stacks** (`/docker/stacks/fontes`) and **Stack map** (`/docker/stacks/:name/mapa`), plus the **Services**, **Map** and **Source file** tabs in the detail view.

![Docker module of the Remote edition: containers with state, ports and the details of the selected one](../../../docs/images/tui/en/remote-docker.png)

![Plan to stop a container in the Docker module of the Remote edition, before confirming](../../../docs/images/tui/en/remote-docker-plano.png)

![Docker module of the Remote edition with the Docker access off in the service](../../../docs/images/tui/en/remote-docker-desligado.png)

## Linux accounts

Filter by name or UID with `/`. Click a row or use the arrow keys to select it. Enter or a double-click opens its details, including groups, home, shell, sudo rules and password expiry when readable. Esc closes the details and preserves the filter and selection.

![Remote Users: Linux accounts and the working user checklist](../../../docs/images/tui/en/remote-usuarios.png)

![Account details of ana on Remote: groups, sudo and password](../../../docs/images/tui/en/remote-ficha.png)

Press `n` to create an account. Enter the name, access mode and local password twice. You can paste a public SSH key. Tab moves between fields and Enter on **Create user** submits the form. To grant sudo to an existing login, press `s`, select ordinary or passwordless sudo and confirm. Press `u` to reload.

![Create user dialog on Remote](../../../docs/images/tui/en/remote-criar-usuario.png)

## Migration

The **Migration** screen moves a machine set up by SetupVibe 1 to SetupVibe 2. It exists only while the migration is possible: the edition has the `{{bin}} migrate` command, SetupVibe 1 was found and `config.json` has no `migratedFromV1` yet. Then the `M` key opens the screen from anywhere, the Home bar shows `M ● Migration`, the help lists the key and the next-step band of the Home says `SetupVibe 1 found. Press M to open the Migration screen.`; a click on it also opens the screen. Otherwise `M` does nothing. The screen stays out of the numbering, so `1` to `9` and `0` do not change.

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

![Migration screen of the Remote edition: what SetupVibe 1 left, what changes and the plan](../../../docs/images/tui/en/remote-migracao.png)

![Migration screen of the Remote edition after the run, with the migration log](../../../docs/images/tui/en/remote-migracao-resultado.png)

## Language, theme and icons

The `PT · EN` selector in the header and the `L` key switch the language; the
choice goes to `tui.language`. `T` switches the brightness mode (`night`, `day`
or `terminal`) and saves it in `tui.theme`. `P` (or `c` in the Service module)
opens the selector for the 21 truecolor themes and saves to `tui.palette`,
shared with the web interface. Color theme and brightness mode are
independent: in `terminal`
(ANSI) mode, `tui.palette` is still saved and `T` switches to dark or light
truecolor. Icons use the Nerd Font, which is an inventory item and does not
come from `init`. On a terminal without that font, run
`{{bin}} config set tui.icons false` or export `SETUPVIBE_ICONS=0`.

There are 21 themes in the selector, from `marinho`, the default, to `linho`,
including `marca`, `promovaweb` and `tokyonight`. The full table, in selector
order, is in [Os 21 temas](../../../docs/user/04-a-tui.md#os-21-temas).

With icons disabled and `TERM=dumb`, module icons use ASCII.

## Settings

TUI preferences live in the same `settings.json` as the CLI. The most useful
ones on a VPS:

```bash
{{bin}} config set tui.initialTab inventory
{{bin}} config set tui.theme day
{{bin}} config set tui.palette marinho
{{bin}} config set tui.mouse false
```

`tui.initialTab` accepts `overview`, `inventory`, `user`, `doctor`, `logs`,
`tailscale`, `machine`, `about`, `proxmox`, `docker` and `service`. `--tab` takes
priority over the preference. With `tui.mouse false`, the interface answers only to
the keyboard, which helps in SSH clients that forward clicks unevenly.

## Limits

The TUI does not replace the CLI in provisioning: it runs the same commands in
another process, and a repeatable provisioning uses `auto` with `--json`. The
screen never stores a secret or shows a credential value. The Tailscale login
only opens in an interactive terminal; in a session without a TTY, use the CLI.

The details of each module, the mouse behaviour and the Home design follow the
shared core. The edition CLI is in [cli.md](cli.md).
