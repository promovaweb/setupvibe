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
| 6 Machine | CPU, memory, disk, network, load and processes |
| 7 About | version, edition, update, system and language |

The Home card summarises the state and the recommended next step. A click or
`Enter` opens the matching module.

![Remote TUI Home: module cards with a live summary and the next step](../../../docs/images/tui/en/remote-inicio.png)

## Keys

| Key | Action |
| --- | --- |
| `←` `↑` `↓` `→`, `h` `j` `k` `l` | move between the Home cards; `u` reloads the cards |
| `Enter`, `space` | open the selected card |
| `1` to `7` | open the module with that number |
| `Esc`, `Backspace` | back to the Home; on the Home, `Esc` quits |
| `L` | switch the language between Portuguese and English |
| `T` | switch the `night`, `day` and `terminal` palettes |
| `E` | open the edition menu: `↑` `↓` choose, `Enter` saves, `Esc` closes |
| `?` | show or hide the help |
| `q`, `Ctrl+C` | quit |

![Edition picker opened with E, with Remote suggested](../../../docs/images/tui/en/remote-edicao.png)

With the help open, only `?`, `Esc` and `Backspace`, which close it, and `q` act.

![Help open on the Remote Home, listing the global keys](../../../docs/images/tui/en/remote-inicio-ajuda.png)

| Module | Keys | Action |
| --- | --- | --- |
| Inventory | `c`, `f`, `Tab` | focus on categories, on tools or alternate |
| Inventory | `j` `k`, `↓` `↑`, `h` `l`, `g`, `End` | move in the panel, switch category, first and last item |
| Inventory | `space`, `a`, `s` | mark the item, mark the visible ones, cycle the filter |
| Inventory | `i`, `r` | install or remove; the first key builds the plan and the second runs it |
| Users | `↑` `↓`, `/`, `n`, `s`, `u` | select, filter, create an account, grant sudo and reload |
| Doctor | `f`, `u` | apply the safe fixes and run the check again |
| Logs | `j` `k`, `↓` `↑` | switch the run shown |
| Tailscale | `j` `k`, `n`, `u` | choose the machine, run `netcheck` and reload the state |
| Machine | `u` | read the system again |
| About | none | read-only module |

![Remote Inventory help, with the screen keys](../../../docs/images/tui/en/remote-ajuda.png)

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

## Linux accounts

Filter by name or UID with `/`. Click a row or use the arrow keys to select it. Enter or a double-click opens its details, including groups, home, shell, sudo rules and password expiry when readable. Esc closes the details and preserves the filter and selection.

![Remote Users: Linux accounts and the working user checklist](../../../docs/images/tui/en/remote-usuarios.png)

![Account details of ana on Remote: groups, sudo and password](../../../docs/images/tui/en/remote-ficha.png)

Press `n` to create an account. Enter the name, access mode and local password twice. You can paste a public SSH key. Tab moves between fields and Enter on **Create user** submits the form. To grant sudo to an existing login, press `s`, select ordinary or passwordless sudo and confirm. Press `u` to reload.

![Create user dialog on Remote](../../../docs/images/tui/en/remote-criar-usuario.png)

## Language, theme and icons

The `PT · EN` selector in the header and the `L` key switch the language; the
choice goes to `tui.language`. `T` switches the theme and saves it in
`tui.theme`. Icons use the Nerd Font, which is an inventory item and does not
come from `init`. On a terminal without that font, run
`{{bin}} config set tui.icons false` or export `SETUPVIBE_ICONS=0`.

With icons disabled and `TERM=dumb`, module icons use ASCII.

## Settings

TUI preferences live in the same `settings.json` as the CLI. The most useful
ones on a VPS:

```bash
{{bin}} config set tui.initialTab inventory
{{bin}} config set tui.theme day
{{bin}} config set tui.mouse false
```

`tui.initialTab` accepts `overview`, `inventory`, `user`, `doctor`, `logs`,
`tailscale`, `machine` and `about`. `--tab` takes priority over the preference.
With `tui.mouse false`, the interface answers only to the keyboard, which helps
in SSH clients that forward clicks unevenly.

## Limits

The TUI does not replace the CLI in provisioning: it runs the same commands in
another process, and a repeatable provisioning uses `auto` with `--json`. The
screen never stores a secret or shows a credential value. The Tailscale login
only opens in an interactive terminal; in a session without a TTY, use the CLI.

The details of each module, the mouse behaviour and the Home design follow the
shared core. The edition CLI is in [cli.md](cli.md).
