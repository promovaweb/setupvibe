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

## Keys

| Key | Action |
| --- | --- |
| `←` `↑` `↓` `→` | move between the Home cards |
| `Enter`, `space` | open the selected card |
| `1` to `7` | open the module with that number |
| `Esc`, `Backspace` | back to the Home; on the Home, `Esc` quits |
| `L` | switch the language between Portuguese and English |
| `T` | switch the `night`, `day` and `terminal` palettes |
| `?` | show or hide the help |
| `q`, `Ctrl+C` | quit |

In the Inventory, `c` and `f` change the focus between categories and tools,
`space` marks the item, `a` marks every visible item, `s` cycles the filter, `i`
installs and `r` removes. The first key builds the plan; the second runs it.

In Tailscale, `j` and `k` choose the tailnet machine, `n` runs `netcheck` and
`u` reloads the state. When the client is installed and the device is waiting
for connection, `l` opens the login with URL and QR. Approval in the tailnet is
still an administration step.

## Linux accounts

Filter by name or UID with `/`. Click a row or use the arrow keys to select it. Enter or a double-click opens its details, including groups, home, shell, sudo rules and password expiry when readable. Esc closes the details and preserves the filter and selection.

Press `n` to create an account. Enter the name, access mode and local password twice. You can paste a public SSH key. Tab moves between fields and Enter on **Create user** submits the form. To grant sudo to an existing login, press `s`, select ordinary or passwordless sudo and confirm. Press `u` to reload.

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
