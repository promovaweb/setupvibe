# SetupVibe 2 commands

Put the edition first. Save your preference with `setupvibe edition set <edition>` to omit it on later runs.

```bash
setupvibe <edition> <command> [subcommand] [arguments] [options]
```

Pass values as `--name value` or `--name=value`. Put `--` before positional arguments that start with a hyphen. A group invoked without a subcommand prints help and exits with 2. Explicit `--help` exits with 0. Both `edition` and `mcp` can also run on their own.

## Global options

The six options below work before or after any command. `--lang` belongs to `docs`. Use `--yes`, `--dry-run` and `--non-interactive` only where listed.

¹ The default column gives the fallback value or its source. “–” means no fixed default. For `auto` and `remote init`, command-line values take precedence over environment variables and the answers file. Edition letters show which parsers accept an option. Runtime restrictions appear on the same row.

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--help` | `-h` | flag | `false` | no | D, S, O, R | Show help for the current command and exit with code 0. |
| `--version` | `-V` | flag | `false` | no | D, S, O, R | Print the version and exit with code 0. |
| `--json` | – | flag | `output.format` / `text` | no | D, S, O, R | Return JSON output with the envelope { ok, command, data } or { ok, command, error }. Errors are JSON too. |
| `--skill` `[topic]` | – | `cli`, `tui`, `mcp`, `config`, `exit-codes`, `troubleshooting`, `migration`, `inventory`, `reference` | all topics if used alone | no | D, S, O, R | Print the full documentation embedded in the binary, written for AI agents. With a topic, print only that section. |
| `--opencli` | – | flag | `false` | no | D, S, O, R | Print the OpenCLI description (JSON) of the whole command tree. |
| `--no-color` | – | flag | `NO_COLOR` | no | D, S, O, R | Disable ANSI colors in text output. Same as `NO_COLOR=1`. |

## Availability by edition

D = Desktop, S = Server, O = Omarchy, R = Remote. A check mark means the edition registers that path.

| Command | D | S | O | R |
| --- | --- | --- | --- | --- |
| [`edition`](#edition) | ✓ | ✓ | ✓ | ✓ |
| [`edition set`](#edition-set) | ✓ | ✓ | ✓ | ✓ |
| [`tui`](#tui) | ✓ | ✓ | ✓ | ✓ |
| [`system`](#system) | ✓ | ✓ | ✓ | ✓ |
| [`init`](#init) | ✓ | ✓ | ✓ | ✓ |
| [`auto`](#auto) | ✓ | ✓ | ✓ | ✓ |
| [`list`](#list) | ✓ | ✓ | ✓ | ✓ |
| [`install`](#install) | ✓ | ✓ | ✓ | ✓ |
| [`remove`](#remove) | ✓ | ✓ | ✓ | ✓ |
| [`update`](#update) | ✓ | ✓ | ✓ | ✓ |
| [`check`](#check) | ✓ | ✓ | ✓ | ✓ |
| [`shell`](#shell) | ✓ | ✓ | ✓ | ✓ |
| [`shell apply`](#shell-apply) | ✓ | ✓ | ✓ | ✓ |
| [`shell remove`](#shell-remove) | ✓ | ✓ | ✓ | ✓ |
| [`migrate`](#migrate) | ✓ | ✓ | – | ✓ |
| [`upgrade`](#upgrade) | ✓ | ✓ | ✓ | ✓ |
| [`skill`](#skill) | ✓ | ✓ | ✓ | ✓ |
| [`skill list`](#skill-list) | – | – | ✓ | ✓ |
| [`skill install`](#skill-install) | – | – | ✓ | ✓ |
| [`skill update`](#skill-update) | – | – | ✓ | ✓ |
| [`skill remove`](#skill-remove) | – | – | ✓ | ✓ |
| [`skill vercel`](#skill-vercel) | – | – | ✓ | ✓ |
| [`report`](#report) | ✓ | ✓ | ✓ | ✓ |
| [`self`](#self) | ✓ | ✓ | ✓ | ✓ |
| [`self uninstall`](#self-uninstall) | ✓ | ✓ | ✓ | ✓ |
| [`ssh`](#ssh) | ✓ | ✓ | ✓ | ✓ |
| [`ssh copy-id`](#ssh-copy-id) | ✓ | ✓ | ✓ | ✓ |
| [`qemu`](#qemu) | – | – | ✓ | – |
| [`qemu doctor`](#qemu-doctor) | – | – | ✓ | – |
| [`qemu init`](#qemu-init) | – | – | ✓ | – |
| [`qemu iso`](#qemu-iso) | – | – | ✓ | – |
| [`qemu iso list`](#qemu-iso-list) | – | – | ✓ | – |
| [`qemu iso fetch`](#qemu-iso-fetch) | – | – | ✓ | – |
| [`qemu vm`](#qemu-vm) | – | – | ✓ | – |
| [`qemu vm list`](#qemu-vm-list) | – | – | ✓ | – |
| [`qemu vm status`](#qemu-vm-status) | – | – | ✓ | – |
| [`qemu vm create`](#qemu-vm-create) | – | – | ✓ | – |
| [`qemu vm start`](#qemu-vm-start) | – | – | ✓ | – |
| [`qemu vm stop`](#qemu-vm-stop) | – | – | ✓ | – |
| [`qemu vm eject`](#qemu-vm-eject) | – | – | ✓ | – |
| [`qemu vm console`](#qemu-vm-console) | – | – | ✓ | – |
| [`qemu vm provision`](#qemu-vm-provision) | – | – | ✓ | – |
| [`qemu vm remove`](#qemu-vm-remove) | – | – | ✓ | – |
| [`pack`](#pack) | – | – | ✓ | – |
| [`pack list`](#pack-list) | – | – | ✓ | – |
| [`pack show`](#pack-show) | – | – | ✓ | – |
| [`pack install`](#pack-install) | – | – | ✓ | – |
| [`pack update`](#pack-update) | – | – | ✓ | – |
| [`pack remove`](#pack-remove) | – | – | ✓ | – |
| [`user`](#user) | ✓ | ✓ | ✓ | ✓ |
| [`user list`](#user-list) | ✓ | ✓ | ✓ | ✓ |
| [`user create`](#user-create) | ✓ | ✓ | ✓ | ✓ |
| [`user sudo`](#user-sudo) | ✓ | ✓ | ✓ | ✓ |
| [`user nopasswd`](#user-nopasswd) | ✓ | ✓ | ✓ | ✓ |
| [`security`](#security) | ✓ | ✓ | – | – |
| [`security apply`](#security-apply) | ✓ | ✓ | – | – |
| [`security remove`](#security-remove) | ✓ | ✓ | – | – |
| [`about`](#about) | ✓ | ✓ | ✓ | ✓ |
| [`config`](#config) | ✓ | ✓ | ✓ | ✓ |
| [`config list`](#config-list) | ✓ | ✓ | ✓ | ✓ |
| [`config get`](#config-get) | ✓ | ✓ | ✓ | ✓ |
| [`config set`](#config-set) | ✓ | ✓ | ✓ | ✓ |
| [`config unset`](#config-unset) | ✓ | ✓ | ✓ | ✓ |
| [`config path`](#config-path) | ✓ | ✓ | ✓ | ✓ |
| [`config schema`](#config-schema) | ✓ | ✓ | ✓ | ✓ |
| [`config export`](#config-export) | ✓ | ✓ | ✓ | ✓ |
| [`config import`](#config-import) | ✓ | ✓ | ✓ | ✓ |
| [`credentials`](#credentials) | ✓ | ✓ | ✓ | ✓ |
| [`credentials set`](#credentials-set) | ✓ | ✓ | ✓ | ✓ |
| [`credentials get`](#credentials-get) | ✓ | ✓ | ✓ | ✓ |
| [`credentials list`](#credentials-list) | ✓ | ✓ | ✓ | ✓ |
| [`credentials remove`](#credentials-remove) | ✓ | ✓ | ✓ | ✓ |
| [`credentials status`](#credentials-status) | ✓ | ✓ | ✓ | ✓ |
| [`credentials clear`](#credentials-clear) | ✓ | ✓ | ✓ | ✓ |
| [`credentials rotate-key`](#credentials-rotate-key) | ✓ | ✓ | ✓ | ✓ |
| [`mcp`](#mcp) | ✓ | ✓ | ✓ | ✓ |
| [`mcp install`](#mcp-install) | ✓ | ✓ | ✓ | ✓ |
| [`docs`](#docs) | ✓ | ✓ | ✓ | ✓ |
| [`doctor`](#doctor) | ✓ | ✓ | ✓ | ✓ |
| [`completion`](#completion) | ✓ | ✓ | ✓ | ✓ |
| [`swarm`](#swarm) | – | ✓ | – | – |
| [`swarm token`](#swarm-token) | – | ✓ | – | – |
| [`tailscale`](#tailscale) | – | – | – | ✓ |
| [`tailscale status`](#tailscale-status) | – | – | – | ✓ |
| [`tailscale netcheck`](#tailscale-netcheck) | – | – | – | ✓ |
| [`tailscale login`](#tailscale-login) | – | – | – | ✓ |
| [`tailscale serve`](#tailscale-serve) | – | – | – | ✓ |
| [`tailscale serve list`](#tailscale-serve-list) | – | – | – | ✓ |
| [`tailscale serve add`](#tailscale-serve-add) | – | – | – | ✓ |
| [`tailscale serve remove`](#tailscale-serve-remove) | – | – | – | ✓ |

Remote provides its own `init` and the `tailscale` namespace. Server adds `swarm`. Desktop and Server provide `security`. On Omarchy, `shell apply` uses Bash and preserves the distribution’s tmux settings. With `--preset`, Starship uses a separate SetupVibe file.

## Exit codes

Each section lists the exit codes for the command. Before running the command, the binary can reject the edition state (3), platform (11), root (12) or a missing edition (15). Ctrl+C exits with 130.

| Code | Meaning |
| --- | --- |
| 0 | Success |
| 1 | General failure |
| 2 | Invalid usage |
| 3 | Configuration or diagnostic failure |
| 4 | Credentials error |
| 5 | Network or API failure |
| 6 | Missing resource |
| 7 | Permission denied |
| 8 | TTY required |
| 9 | MCP server failure |
| 10 | Partial completion |
| 11 | Unsupported system |
| 12 | Root refused |
| 13 | Sudo unavailable |
| 14 | Insufficient disk space |
| 15 | Edition required |
| 20 | Restart pending |
| 30 | Another run holds the lock |
| 130 | Interrupted |

## Command reference

Global options are listed once. Use the availability table to check the edition for a command with no local parameters.

### `edition`

Show the edition saved for your account.

```bash
setupvibe edition [options]
```

Only global options apply.

Exit codes `0`, `1`, `2`.

#### Example

```bash
setupvibe edition
```

### `edition set`

Choose the edition for the TUI and commands without a prefix.

```bash
setupvibe edition set <edition> [options]
```

#### Positional arguments

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `edition` | – | `desktop`, `server`, `omarchy`, `remote` | – | yes | D, S, O, R | Edition used by the TUI and by commands that omit the edition. |

Exit codes `0`, `1`, `2`, `11`, `12`.

#### Example

```bash
setupvibe edition set desktop
```

### `tui`

Open the terminal interface at the module you need.

```bash
setupvibe <edition> tui [options]
```

![Desktop home screen with seven module cards and the suggested next step](../images/tui/desktop-inicio.png)

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--tab` `<tab>` | – | `overview`, `inventory`, `user`, `doctor`, `logs`, `tailscale`, `machine`, `about` | `tui.initialTab` / `overview` | no | D, S, O, R | Initial tab. Overrides `tui.initialTab` from `settings.json`. |

Exit codes `0`, `1`, `2`, `8`.

#### Example

```bash
setupvibe desktop tui --tab inventory
```

### `system`

Inspect the detected system and check for a newer release.

```bash
setupvibe <edition> system [options]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--no-update-check` | – | flag | `false` | no | D, S, O, R | Skip the update check. |

Exit codes `0`, `1`, `2`, `11`.

#### Example

```bash
setupvibe desktop system
```

### `init`

#### Desktop, Server, Omarchy

Check the requirements and install build dependencies and mise.

```bash
setupvibe <edition> init [options]
```

##### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--dry-run` | – | flag | `false` | no | D, S, O | Show what would run without changing anything. |
| `--verbose` | – | flag | `SETUPVIBE_VERBOSE` | no | D, S, O | Show the full output of every command as it runs. |
| `--cache-dir` `<dir>` | – | text | `SETUPVIBE_CACHE_DIR` / `network.cacheDir` | no | D, S, O | Reuse downloads from this folder across runs and machines. |
| `--ca-file` `<file>` | – | text | `SETUPVIBE_CA_FILE` / `network.caFile` | no | D, S, O | Extra CA bundle for corporate networks. |
| `--skip-network-check` | – | flag | `false` | no | D, S, O | Internal. Skip the network and clock check. |

Exit codes `0`, `1`, `2`, `5`, `10`, `11`, `12`, `13`, `14`.

##### Example

```bash
setupvibe desktop init --dry-run
```

#### Remote

Prepare a working account, SSH, Tailscale and the development shell on a headless Debian or Ubuntu machine.

```bash
setupvibe remote init [options]
```

##### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--user` `<login>` | – | text | `SETUPVIBE_USER` / JSON / current login or prompt | root, without another login source | R | Working login (required for root). Existing accounts retain their password and sudo policy. |
| `--ssh-key` `<key-or-file>` | – | text | `SETUPVIBE_SSH_KEY` | new account with `--nopasswd` | R | One OpenSSH public key or its file. |
| `--password-stdin` | – | flag | `false` | new password-based account without TTY when applying | R | Read the new Linux account password as one line from a pipe. |
| `--nopasswd` | – | flag | `false` | no | R | Create a new key-only account with passwordless sudo. Never changes an existing sudo policy. |
| `--git-name` `<name>` | – | text | `SETUPVIBE_GIT_NAME` | no | R | Default Git name when the account has none. |
| `--git-email` `<email>` | – | text | `SETUPVIBE_GIT_EMAIL` | no | R | Default Git email when the account has none. |
| `--config` `<file>` | – | text | – | no | R | Read the working user, SSH public key and Git identity from an answers file. |
| `--yes` | – | flag | `false` | no | R | Confirm adoption of the selected working user. |
| `--non-interactive` | – | flag | `false` | no | R | Use supplied answers without prompting. |
| `--dry-run` | – | flag | `false` | no | R | Show what would run without changing anything. |
| `--work-environment` | – | flag | `false` | no | R | Internal. The command starts this phase to prepare the working account’s environment. |

Exit codes `0`, `1`, `2`, `3`, `5`, `7`, `10`, `11`, `12`, `13`, `30`, `130`.

##### Example

```bash
setupvibe remote init --user dev --ssh-key ./dev.pub --dry-run
```

### `auto`

Install a profile and its dependencies using answers from the command line, environment or a file.

```bash
setupvibe <edition> auto [options]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--user` `<name>` | – | text | `SETUPVIBE_USER` | no | D, S, O, R (effect in S) | Optional working user for root Server runs: created with sudo, then auto continues as that user. |
| `--password-stdin` | – | flag | `false` | no | D, S, O, R (effect in S) | Read the new Linux account password as one line from a pipe. |
| `--ssh-key` `<key-or-file>` | – | text | `SETUPVIBE_SSH_KEY` | no | D, S, O, R (effect in S) | SSH public key for the working user. |
| `--git-name` `<name>` | – | text | `SETUPVIBE_GIT_NAME` | no | D, S, O, R | Git `user.name`. |
| `--git-email` `<email>` | – | text | `SETUPVIBE_GIT_EMAIL` | no | D, S, O, R | Git `user.email`. |
| `--profile` `<name>` | – | text | `SETUPVIBE_PROFILE` / all items | no | D, S, O, R | Inventory profile; the whole inventory when omitted. |
| `--only` `<ids>` | – | text | `SETUPVIBE_ONLY` / `[]` | no | D, S, O, R | Comma-separated items to add. |
| `--exclude` `<ids>` | – | text | `SETUPVIBE_EXCLUDE` / `[]` | no | D, S, O, R | Comma-separated items to leave out. |
| `--tailscale-authkey` `<key>` | – | text | `TAILSCALE_AUTHKEY` | no | D, S, O, R | Tailscale auth key; prefer the `TAILSCALE_AUTHKEY` variable. |
| `--manager` | – | flag | `SETUPVIBE_SWARM_MANAGER` | no | D, S, O, R (effect in S) | initialize Docker Swarm as manager. |
| `--join` `<token>` | – | text | `SETUPVIBE_SWARM_TOKEN` | no | D, S, O, R (effect in S) | join a swarm; prefer `SETUPVIBE_SWARM_TOKEN`. |
| `--advertise-addr` `<address>` | – | text | `SETUPVIBE_SWARM_ADVERTISE_ADDR` | with `--join` on Server | D, S, O, R (effect in S) | Swarm advertise address, or the manager address with `--join`. |
| `--timezone` `<zone>` | – | text | `SETUPVIBE_TIMEZONE` | no | D, S, O, R | Time zone, such as America/Sao_Paulo. |
| `--reboot` | – | flag | `SETUPVIBE_REBOOT` | no | D, S, O, R | Restart when needed and resume automatically. |
| `--keep-nopasswd` | – | flag | `SETUPVIBE_KEEP_NOPASSWD` | no | D, S, O, R (effect in S) | Keep the sudo rule without password created by auto. |
| `--encrypted-network` | – | flag | `SETUPVIBE_SWARM_ENCRYPTED` | no | D, S, O, R (effect in S) | encrypt the traffic of the overlay network. |
| `--pm2-autostart` | – | flag | `SETUPVIBE_PM2_AUTOSTART` | no | D, S, O, R | Start PM2 and its saved apps at boot. |
| `--tailscale-ssh` | – | flag | `SETUPVIBE_TAILSCALE_SSH` | no | D, S, O, R | Turn on Tailscale SSH after joining the tailnet. |
| `--config` `<file>` | – | text | – | no | D, S, O, R | Answers file in the `config export` format, without secrets. |
| `--plan` `<file>` | – | text | – | no | D, S, O, R | Write the plan as JSON to a file and exit without changes. |
| `--dry-run` | – | flag | `false` | no | D, S, O, R | Print the plan without changing anything. |
| `--confirm-security` | – | flag | `false` | no | D, S, O, R (effect in S) | Confirm Server firewall, fail2ban and SSH changes on a machine with a graphical session. |
| `--verbose` | – | flag | `SETUPVIBE_VERBOSE` | no | D, S, O, R | Show the full output of every command as it runs. |
| `--cache-dir` `<dir>` | – | text | `SETUPVIBE_CACHE_DIR` / `network.cacheDir` | no | D, S, O, R | Reuse downloads from this folder across runs and machines. |
| `--ca-file` `<file>` | – | text | `SETUPVIBE_CA_FILE` / `network.caFile` | no | D, S, O, R | Extra CA bundle for corporate networks. |
| `--skip-network-check` | – | flag | `false` | no | D, S, O, R | Internal. Skip the network and clock check. |

Exit codes `0`, `1`, `2`, `5`, `10`, `11`, `12`, `13`, `14`, `20`, `30`, `130`.

#### Example

```bash
setupvibe desktop auto --profile essencial --dry-run
```

### `list`

List available items and their status on this machine.

```bash
setupvibe <edition> list [options]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--category` `<id>` | – | text | all | no | D, S, O, R | Only one category. |
| `--check` | – | flag | `false` | no | D, S, O, R | Also run each selected item's check. |

Exit codes `0`, `1`, `2`, `11`.

#### Example

```bash
setupvibe desktop list
```

### `install`

Install selected items and dependencies, or an external tool through mise.

```bash
setupvibe <edition> install <items>... [options]
```

#### Positional arguments

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `items` | – | text (repeatable) | – | yes | D, S, O, R | Item ids, or one mise tool with `--external` (tool or tool@version). |

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--external` | – | flag | `false` | no | D, S, R | Install a mise tool that is not in the inventory; the version is pinned and recorded in `external.json`. |
| `--force` | – | flag | `false` | no | D, S, O, R | Reinstall items that already pass their check. |
| `--dry-run` | – | flag | `false` | no | D, S, O, R | Show what would run without changing anything. |
| `--confirm-security` | – | flag | `false` | no | D, S, O, R (effect in S) | Confirm Server firewall, fail2ban and SSH changes on a machine with a graphical session. |
| `--verbose` | – | flag | `SETUPVIBE_VERBOSE` | no | D, S, O, R | Show the full output of every command as it runs. |
| `--cache-dir` `<dir>` | – | text | `SETUPVIBE_CACHE_DIR` / `network.cacheDir` | no | D, S, O, R | Reuse downloads from this folder across runs and machines. |
| `--ca-file` `<file>` | – | text | `SETUPVIBE_CA_FILE` / `network.caFile` | no | D, S, O, R | Extra CA bundle for corporate networks. |

Exit codes `0`, `1`, `2`, `3`, `6`, `10`, `11`, `13`, `130`.

#### Example

```bash
setupvibe desktop install node --dry-run
```

### `remove`

Remove selected items or an external tool installed through mise.

```bash
setupvibe <edition> remove <items>... [options]
```

#### Positional arguments

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `items` | – | text (repeatable) | – | yes | D, S, O, R | Item ids, or one tool with `--external`. |

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--external` | – | flag | `false` | no | D, S, R | Remove an app installed outside the inventory. |
| `--include-native` | – | flag | `false` | no | D, S, O, R | Also remove packages installed by the system package manager. |
| `--force` | – | flag | `false` | no | D, S, O, R | Remove even when other selected items require it, or when init found the item on the machine before SetupVibe. |
| `--yes` | `-y` | flag | `false` | without interactive confirmation when applying | D, S, O, R | Do not ask for confirmation. |
| `--dry-run` | – | flag | `false` | no | D, S, O, R | Show what would run without changing anything. |

Exit codes `0`, `1`, `2`, `6`, `10`, `11`, `13`, `130`.

#### Example

```bash
setupvibe desktop remove node --dry-run
```

### `update`

Update selected items whose pinned version has changed in this edition.

```bash
setupvibe <edition> update [options]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--dry-run` | – | flag | `false` | no | D, S, O, R | Show what would run without changing anything. |
| `--confirm-security` | – | flag | `false` | no | D, S, O, R (effect in S) | Confirm Server firewall, fail2ban and SSH changes on a machine with a graphical session. |
| `--verbose` | – | flag | `SETUPVIBE_VERBOSE` | no | D, S, O, R | Show the full output of every command as it runs. |
| `--cache-dir` `<dir>` | – | text | `SETUPVIBE_CACHE_DIR` / `network.cacheDir` | no | D, S, O, R | Reuse downloads from this folder across runs and machines. |
| `--ca-file` `<file>` | – | text | `SETUPVIBE_CA_FILE` / `network.caFile` | no | D, S, O, R | Extra CA bundle for corporate networks. |

Exit codes `0`, `1`, `2`, `3`, `10`, `11`, `13`, `130`.

#### Example

```bash
setupvibe desktop update --dry-run
```

### `check`

Check installed items against their pinned versions.

```bash
setupvibe <edition> check [items]... [options]
```

#### Positional arguments

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `items` | – | text (repeatable) | selection / `essencial` | no | D, S, O, R | Item ids to check; the selection when omitted. |

Exit codes `0`, `1`, `2`, `10`, `11`.

#### Example

```bash
setupvibe desktop check
```

### `shell`

Manage the shell configuration written by SetupVibe.

```bash
setupvibe <edition> shell <subcommand> [options]
```

Only global options apply.

Exit codes `0`, `1`, `2`.

#### Example

```bash
setupvibe desktop shell --help
```

### `shell apply`

Apply shell blocks and prompt settings supported by the edition.

```bash
setupvibe <edition> shell apply [options]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--dry-run` | – | flag | `false` | no | D, S, O, R | Show what would run without changing anything. |
| `--preset` `<name>` | – | text | existing settings or edition default | no | D, S, O, R | Apply a preset from starship preset `--list`. |

Exit codes `0`, `1`, `2`, `10`, `11`, `13`.

#### Example

```bash
setupvibe desktop shell apply --dry-run
```

### `shell remove`

Remove SetupVibe blocks from shell and tmux startup files.

```bash
setupvibe <edition> shell remove [options]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--dry-run` | – | flag | `false` | no | D, S, O, R | Show what would run without changing anything. |

Exit codes `0`, `1`, `2`, `10`.

#### Example

```bash
setupvibe desktop shell remove --dry-run
```

### `migrate`

Migrate a SetupVibe 1 environment to SetupVibe 2.

```bash
setupvibe <edition> migrate [options]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--dry-run` | – | flag | `false` | no | D, S, R | Show what would run without changing anything. |
| `--remove-legacy` `<items>` | – | text | – | no | D, S, R | Without a terminal, SetupVibe 1 duplicates to remove: go, rbenv, npm-global, nodesource or all. |

Exit codes `0`, `1`, `2`, `10`, `11`, `13`.

#### Example

```bash
setupvibe desktop migrate --dry-run
```

### `upgrade`

Check the release channel or replace the binary with a verified release.

```bash
setupvibe <edition> upgrade [options]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--check` | – | flag | `false` | no | D, S, O, R | Only report whether an upgrade exists. |
| `--channel` `<channel>` | – | `stable`, `beta` | `config.json` / `stable` | no | D, S, O, R | Release channel; stable by default. |

Exit codes `0`, `1`, `2`, `5`, `7`, `11`.

#### Example

```bash
setupvibe desktop upgrade --check
```

### `skill`

Run the Vercel skills CLI. Pass its arguments after `--`.

On Omarchy and Remote, the group also manages the skills catalog by agent and scope, with `skill list`, `skill install`, `skill update` and `skill remove`; forwarding to the Vercel CLI still uses `skill --`.

```bash
setupvibe <edition> skill -- [args]... [options]
```

#### Positional arguments

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `args` | – | text (repeatable) | – | no | D, S, O, R | Arguments for skills, after --, such as: -- add owner/repo -g |

Exit codes `0`, `1`, `2`.

#### Example

```bash
setupvibe desktop skill -- list
```

### `skill list`

List catalog skills with revision, state and destination for one agent and scope.

```bash
setupvibe <edition> skill list [id] [options]
```

#### Positional arguments

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | – | text | whole catalog | no | O, R | ID of a catalog skill or of the `promovaweb` and `recommended` groups. |

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--agent` `<agent>` | – | `codex`, `claude-code`, `opencode`, `antigravity-cli` | `codex` | no | O, R | Agent that reads the skill. |
| `--scope` `<scope>` | – | `project`, `user` | `project` | no | O, R | Project of the current folder or the session account. |

Exit codes `0`, `1`, `2`, `3`, `6`, `7`, `10`, `11`.

#### Example

```bash
setupvibe omarchy skill list --agent claude-code
```

### `skill install`

Install a catalog skill or group for one agent and scope.

```bash
setupvibe <edition> skill install <id> [options]
```

#### Positional arguments

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | – | text | – | yes | O, R | ID of a catalog skill or of the `promovaweb` and `recommended` groups. |

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--agent` `<agent>` | – | `codex`, `claude-code`, `opencode`, `antigravity-cli` | `codex` | no | O, R | Agent that reads the skill after installation. |
| `--scope` `<scope>` | – | `project`, `user` | `project` | no | O, R | Project of the current folder or the session account. |
| `--dry-run` | – | flag | `false` | no | O, R | Show the plan without writing anything. |

Exit codes `0`, `1`, `2`, `3`, `5`, `6`, `7`, `10`, `11`, `12`, `14`, `30`.

#### Example

```bash
setupvibe omarchy skill install promovaweb --dry-run
```

### `skill update`

Update the skills the agent keeps in the scope to the catalog revision.

```bash
setupvibe <edition> skill update [id] [options]
```

#### Positional arguments

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | – | text | whole catalog | no | O, R | ID of a catalog skill or of the `promovaweb` and `recommended` groups. |

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--agent` `<agent>` | – | `codex`, `claude-code`, `opencode`, `antigravity-cli` | `codex` | no | O, R | Agent that reads the skill. |
| `--scope` `<scope>` | – | `project`, `user` | `project` | no | O, R | Project of the current folder or the session account. |
| `--dry-run` | – | flag | `false` | no | O, R | Show the plan without writing anything. |

Exit codes `0`, `1`, `2`, `3`, `5`, `6`, `7`, `10`, `11`, `12`, `14`, `30`.

#### Example

```bash
setupvibe omarchy skill update --dry-run
```

### `skill remove`

Remove the skill or group SetupVibe manages from the agent.

```bash
setupvibe <edition> skill remove <id> [options]
```

#### Positional arguments

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | – | text | – | yes | O, R | ID of a catalog skill or of the `promovaweb` and `recommended` groups. |

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--agent` `<agent>` | – | `codex`, `claude-code`, `opencode`, `antigravity-cli` | `codex` | no | O, R | Agent that reads the skill. |
| `--scope` `<scope>` | – | `project`, `user` | `project` | no | O, R | Project of the current folder or the session account. |
| `--dry-run` | – | flag | `false` | no | O, R | Show the plan without writing anything. |

Exit codes `0`, `1`, `2`, `3`, `5`, `6`, `7`, `10`, `11`, `12`, `14`, `30`.

#### Example

```bash
setupvibe omarchy skill remove herdrfy --dry-run
```

### `skill vercel`

Internal form of `skill -- <args>`: runs the Vercel skills CLI with the arguments after `--`. It is not shown in the help.

```bash
setupvibe <edition> skill -- <args>...
```

#### Positional arguments

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `args` | – | text (repeatable) | – | no | O, R | Skills CLI arguments, after `--`. |

Exit codes `0`, `1`, `2`, `11`.

#### Example

```bash
setupvibe omarchy skill -- --help
```

### `report`

Generate a Markdown machine report with secrets redacted.

```bash
setupvibe <edition> report [options]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--output` `<file>` | – | text | stdout | no | D, S, O, R | Write the report to a file. |

Exit codes `0`, `1`, `2`.

#### Example

```bash
setupvibe desktop report --output setupvibe-report.md
```

### `self`

Manage SetupVibe itself.

```bash
setupvibe <edition> self <subcommand> [options]
```

Only global options apply.

Exit codes `0`, `1`, `2`.

#### Example

```bash
setupvibe desktop self --help
```

### `self uninstall`

Remove the SetupVibe binary, shell blocks and state files.

```bash
setupvibe <edition> self uninstall [options]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--items` | – | flag | `false` | no | D, S, O, R | Also remove the selected items installed in the user's space. |
| `--keep-data` | – | flag | `false` | no | D, S, O, R | Keep ~/.setupvibe (state, logs and backups). |
| `--yes` | `-y` | flag | `false` | without interactive confirmation when applying | D, S, O, R | Do not ask for confirmation. |
| `--dry-run` | – | flag | `false` | no | D, S, O, R | Show what would run without changing anything. |

Exit codes `0`, `1`, `2`, `10`, `13`, `130`.

#### Example

```bash
setupvibe desktop self uninstall --dry-run
```

### `ssh`

Manage SSH public key access.

```bash
setupvibe <edition> ssh <subcommand> [options]
```

Only global options apply.

Exit codes `0`, `1`, `2`.

#### Example

```bash
setupvibe desktop ssh --help
```

### `ssh copy-id`

Authorize your OpenSSH public key on the target account.

```bash
setupvibe <edition> ssh copy-id <target> [options]
```

#### Positional arguments

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `target` | – | text | – | yes | D, S, O, R | user@host or host. |

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--port` `<port>` | – | text | `22` | no | D, S, O, R | SSH port; 22 by default. |
| `--key` `<file>` | – | text | `~/.ssh/id_ed25519.pub` / `~/.ssh/id_ecdsa.pub` / `~/.ssh/id_rsa.pub` | no | D, S, O, R | Public key file; the first of `~/.ssh/id_ed25519.pub`, id_ecdsa.pub, id_rsa.pub by default. |
| `--password-stdin` | – | flag | `false` | no | D, S, O, R | Read the remote password from `stdin` and answer with sshpass. |

Exit codes `0`, `1`, `2`, `6`.

#### Example

```bash
setupvibe desktop ssh copy-id deploy@203.0.113.10
```

### `qemu`

Create and run Debian virtual machines with KVM on Omarchy.

```bash
setupvibe <edition> qemu <subcommand> [options]
```

Exit codes `0`, `1`, `2`.

#### Example

```bash
setupvibe omarchy qemu doctor
```

### `qemu doctor`

Check KVM, the required programs, memory and disk.

```bash
setupvibe <edition> qemu doctor
```

Exit codes `0`, `1`, `2`, `3`, `11`.

#### Example

```bash
setupvibe omarchy qemu doctor --json
```

### `qemu init`

Install the virtualization programs and check KVM.

```bash
setupvibe <edition> qemu init [--dry-run]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--dry-run` | – | flag | `false` | no | O | Show the plan without writing anything. |

Exit codes `0`, `1`, `2`, `3`, `6`, `10`, `11`, `30`.

#### Example

```bash
setupvibe omarchy qemu init
```

### `qemu iso`

Query and download the Debian installation media for QEMU.

```bash
setupvibe <edition> qemu iso <subcommand>
```

Exit codes `0`, `1`, `2`.

#### Example

```bash
setupvibe omarchy qemu iso list
```

### `qemu iso list`

List the cached Debian media.

```bash
setupvibe <edition> qemu iso list
```

Exit codes `0`, `1`, `2`, `3`, `11`.

#### Example

```bash
setupvibe omarchy qemu iso list --json
```

### `qemu iso fetch`

Download the Debian netinst image and check its signature and SHA-256.

```bash
setupvibe <edition> qemu iso fetch debian [--dry-run]
```

#### Positional arguments

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `medium` | – | `debian` | – | yes | O | Medium from the catalog. |

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--dry-run` | – | flag | `false` | no | O | Show the plan without writing anything. |

Exit codes `0`, `1`, `2`, `3`, `6`, `11`, `14`, `30`.

#### Example

```bash
setupvibe omarchy qemu iso fetch debian
```

### `qemu vm`

Manage the Debian virtual machines with KVM.

```bash
setupvibe <edition> qemu vm <subcommand> [options]
```

Exit codes `0`, `1`, `2`.

#### Example

```bash
setupvibe omarchy qemu vm list
```

### `qemu vm list`

List the active definitions and the state of each VM.

```bash
setupvibe <edition> qemu vm list
```

Exit codes `0`, `1`, `2`, `3`, `6`, `11`.

#### Example

```bash
setupvibe omarchy qemu vm list --json
```

### `qemu vm status`

Show the process, medium, SSH port and disk of one VM.

```bash
setupvibe <edition> qemu vm status <name>
```

#### Positional arguments

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | text | – | yes | O | VM name: up to 40 letters, digits, hyphens or underscores. |

Exit codes `0`, `1`, `2`, `3`, `6`, `11`.

#### Example

```bash
setupvibe omarchy qemu vm status dev --json
```

### `qemu vm create`

Create a VM definition with a persistent disk and the installation medium.

```bash
setupvibe <edition> qemu vm create <name> [options]
```

#### Positional arguments

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | text | – | yes | O | VM name: up to 40 letters, digits, hyphens or underscores. |

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--iso` `<iso>` | – | text | newest cached Debian | no | O | Cached medium ID. |
| `--cpus` `<count>` | – | integer from 1 to 256 | `2` | no | O | Virtual CPUs. |
| `--memory` `<size>` | – | `M` or `G`, from 512 MiB to 1 TiB | `4G` | no | O | Memory, such as `4G` or `2048M`. |
| `--disk` `<size>` | – | `G`, from 2 to 65536 | `30G` | no | O | qcow2 disk size. |
| `--ssh-port` `<port>` | – | integer from 1024 to 65535 | first free from 2222 | no | O | `127.0.0.1` port forwarded to the guest SSH. |
| `--dry-run` | – | flag | `false` | no | O | Show the plan without writing anything. |

Exit codes `0`, `1`, `2`, `3`, `6`, `11`, `14`, `30`.

#### Example

```bash
setupvibe omarchy qemu vm create dev
```

### `qemu vm start`

Start QEMU with KVM and a private network.

```bash
setupvibe <edition> qemu vm start <name> [--dry-run]
```

#### Positional arguments

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | text | – | yes | O | VM name: up to 40 letters, digits, hyphens or underscores. |

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--dry-run` | – | flag | `false` | no | O | Show the plan without writing anything. |

Exit codes `0`, `1`, `2`, `3`, `6`, `7`, `11`, `30`.

#### Example

```bash
setupvibe omarchy qemu vm start dev
```

### `qemu vm stop`

Request an ACPI shutdown and check that the process exits.

```bash
setupvibe <edition> qemu vm stop <name> [--dry-run]
```

#### Positional arguments

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | text | – | yes | O | VM name: up to 40 letters, digits, hyphens or underscores. |

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--dry-run` | – | flag | `false` | no | O | Show the plan without writing anything. |

Exit codes `0`, `1`, `2`, `3`, `6`, `10`, `11`, `30`.

#### Example

```bash
setupvibe omarchy qemu vm stop dev
```

### `qemu vm eject`

Remove the medium from the definition so the next boot uses the disk.

```bash
setupvibe <edition> qemu vm eject <name> [--dry-run]
```

#### Positional arguments

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | text | – | yes | O | VM name: up to 40 letters, digits, hyphens or underscores. |

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--dry-run` | – | flag | `false` | no | O | Show the plan without writing anything. |

Exit codes `0`, `1`, `2`, `3`, `6`, `11`, `30`.

#### Example

```bash
setupvibe omarchy qemu vm eject dev
```

### `qemu vm console`

Open the VM graphical console through the private socket.

```bash
setupvibe <edition> qemu vm console <name>
```

#### Positional arguments

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | text | – | yes | O | VM name: up to 40 letters, digits, hyphens or underscores. |

Exit codes `0`, `1`, `2`, `3`, `6`, `8`, `11`.

#### Example

```bash
setupvibe omarchy qemu vm start dev && setupvibe omarchy qemu vm console dev
```

### `qemu vm provision`

Check the guest's pinned SSH identity and prepare the Remote edition in it.

```bash
setupvibe <edition> qemu vm provision <name> --user <login> [options]
```

#### Positional arguments

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | text | – | yes | O | VM name: up to 40 letters, digits, hyphens or underscores. |

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--user` `<login>` | – | text | – | yes | O | Personal Linux login in the guest. |
| `--host-key` `<key-or-file>` | – | text | already pinned key | no | O | SSH host public key read on the console, or the path of the `.pub` file. |
| `--identity` `<file>` | – | text | SSH agent keys | no | O | Local SSH identity file. |
| `--dry-run` | – | flag | `false` | no | O | Show the plan without writing anything. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `10`, `11`, `12`, `13`, `30`, `130`.

#### Example

```bash
setupvibe omarchy qemu vm provision dev --user ana --host-key ~/dev-host.pub
```

### `qemu vm remove`

Remove a VM definition; the disk stays unless `--delete-disk` is given.

```bash
setupvibe <edition> qemu vm remove <name> --confirm <name> [options]
```

#### Positional arguments

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | text | – | yes | O | VM name: up to 40 letters, digits, hyphens or underscores. |

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--confirm` `<name>` | – | text | – | yes | O | Exact VM name. |
| `--delete-disk` | – | flag | `false` | no | O | Also deletes the disk and the VM folder. |
| `--dry-run` | – | flag | `false` | no | O | Show the plan without writing anything. |

Exit codes `0`, `1`, `2`, `3`, `6`, `11`, `30`.

#### Example

```bash
setupvibe omarchy qemu vm remove dev --confirm dev
```

### `pack`

Inspect and manage the Promovaweb pack for Omarchy.

```bash
setupvibe <edition> pack <subcommand> [options]
```

Exit codes `0`, `1`, `2`.

#### Example

```bash
setupvibe omarchy pack list
```

### `pack list`

List the packs and their components.

```bash
setupvibe <edition> pack list
```

Exit codes `0`, `1`, `2`.

#### Example

```bash
setupvibe omarchy pack list --json
```

### `pack show`

Inspect a pack's files, dependencies, authorship and license.

```bash
setupvibe <edition> pack show <pack>
```

#### Positional arguments

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `pack` | – | `promovaweb` | – | yes | O | Pack identifier. |

Exit codes `0`, `1`, `2`, `6`.

#### Example

```bash
setupvibe omarchy pack show promovaweb --json
```

### `pack install`

Install the selected pack components.

```bash
setupvibe <edition> pack install <pack> [options]
```

#### Positional arguments

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `pack` | – | `promovaweb` | – | yes | O | Pack identifier. |

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--component` `<ids>` | – | text | all | no | O | Comma-separated component IDs: `shortcuts`, `portal`, `theme`, `wallpaper`, `plugin`, `tmux`. |
| `--dry-run` | – | flag | `false` | no | O | Show the plan and conflicts before writing. |
| `--backup-existing` | – | flag | `false` | no | O | Back up into the receipt and replace a different file at the destination. |

Exit codes `0`, `1`, `2`, `3`, `6`, `7`, `14`, `30`.

#### Example

```bash
setupvibe omarchy pack install promovaweb
```

### `pack update`

Update managed files that keep their installed contents.

```bash
setupvibe <edition> pack update <pack> [options]
```

#### Positional arguments

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `pack` | – | `promovaweb` | – | yes | O | Pack identifier. |

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--component` `<ids>` | – | text | all | no | O | Comma-separated component IDs: `shortcuts`, `portal`, `theme`, `wallpaper`, `plugin`, `tmux`. |
| `--dry-run` | – | flag | `false` | no | O | Show the plan and conflicts before writing. |

Exit codes `0`, `1`, `2`, `3`, `6`, `7`, `14`, `30`.

#### Example

```bash
setupvibe omarchy pack update promovaweb
```

### `pack remove`

Remove the selected components and restore the backups.

```bash
setupvibe <edition> pack remove <pack> [options]
```

#### Positional arguments

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `pack` | – | `promovaweb` | – | yes | O | Pack identifier. |

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--component` `<ids>` | – | text | all | no | O | Comma-separated component IDs: `shortcuts`, `portal`, `theme`, `wallpaper`, `plugin`, `tmux`. |
| `--dry-run` | – | flag | `false` | no | O | Show the plan and conflicts before writing. |

Exit codes `0`, `1`, `2`, `3`, `6`, `7`, `14`, `30`.

#### Example

```bash
setupvibe omarchy pack remove promovaweb
```

### `user`

Inspect Linux accounts and manage their privileges.

```bash
setupvibe <edition> user <subcommand> [options]
```

![User list output with UID, GID, home directory and shell for each account](../images/cli/desktop-user-list.png)

Only global options apply.

Exit codes `0`, `1`, `2`.

#### Example

```bash
setupvibe desktop user --help
```

### `user list`

List NSS accounts or inspect one by its exact name.

```bash
setupvibe <edition> user list [name] [options]
```

#### Positional arguments

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | text | all accounts | no | D, S, O, R | Linux account name. |

Exit codes `0`, `1`, `2`, `6`, `11`.

#### Example

```bash
setupvibe desktop user list --json
```

### `user create`

Create a Linux account and choose how it can access the machine.

```bash
setupvibe <edition> user create [name] [options]
```

#### Positional arguments

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | text | prompt in a TTY | outside a prompt | D, S, O, R | Linux account name. |

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--ssh-key` `<key-or-file>` | – | text | – | no | D, S, O, R | SSH public key or file. |
| `--sudo` | – | flag | `false` | no | D, S, O, R | Grant ordinary sudo. |
| `--nopasswd` | – | flag | `false` | no | D, S, O, R | Grant sudo without a password. |
| `--password-stdin` | – | flag | `false` | no | D, S, O, R | Read the new Linux account password as one line from a pipe. |
| `--dry-run` | – | flag | `false` | no | D, S, O, R | Show what would run without changing anything. |

Exit codes `0`, `1`, `2`, `10`, `11`, `13`, `130`.

#### Example

```bash
setupvibe desktop user create dev --dry-run
```

### `user sudo`

Grant sudo privileges to an existing account.

```bash
setupvibe <edition> user sudo <name> [options]
```

#### Positional arguments

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | text | – | yes | D, S, O, R | Linux account name. |

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--nopasswd` | – | flag | `false` | no | D, S, O, R | Grant sudo without a password. |
| `--dry-run` | – | flag | `false` | no | D, S, O, R | Show what would run without changing anything. |

Exit codes `0`, `1`, `2`, `10`, `11`, `13`.

#### Example

```bash
setupvibe desktop user sudo dev --dry-run
```

### `user nopasswd`

Add or remove the SetupVibe passwordless sudo rule.

```bash
setupvibe <edition> user nopasswd <name> [options]
```

#### Positional arguments

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | text | – | yes | D, S, O, R | Linux account name. |

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--remove` | – | flag | `false` | no | D, S, O, R | Remove the rule. |
| `--dry-run` | – | flag | `false` | no | D, S, O, R | Show what would run without changing anything. |

Exit codes `0`, `1`, `2`, `10`, `11`, `13`.

#### Example

```bash
setupvibe desktop user nopasswd dev --remove --dry-run
```

### `security`

Manage the edition’s security module.

```bash
setupvibe <edition> security <subcommand> [options]
```

Only global options apply.

Exit codes `0`, `1`, `2`.

#### Example

```bash
setupvibe desktop security --help
```

### `security apply`

Apply the firewall, SSH, fail2ban, update and time synchronization plan.

```bash
setupvibe <edition> security apply [options]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--timezone` `<zone>` | – | text | – | no | D, S | Time zone, such as America/Sao_Paulo. |
| `--swarm` | – | flag | `false` | no | D, S (effect in S) | Open the Docker Swarm ports (server only). |
| `--dry-run` | – | flag | `false` | no | D, S | Show what would run without changing anything. |
| `--confirm-security` | – | flag | `false` | no | D, S (effect in S) | Confirm Server firewall, fail2ban and SSH changes on a machine with a graphical session. |

Exit codes `0`, `1`, `2`, `10`, `11`, `13`, `130`.

#### Example

```bash
setupvibe desktop security apply --dry-run
```

### `security remove`

Restore security settings from the recorded state. Installed packages stay in place.

```bash
setupvibe <edition> security remove [options]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--dry-run` | – | flag | `false` | no | D, S | Show what would run without changing anything. |

Exit codes `0`, `1`, `2`, `3`, `10`, `13`.

#### Example

```bash
setupvibe desktop security remove --dry-run
```

### `about`

Inspect the version, executable, runtime, platform and credits.

```bash
setupvibe <edition> about [options]
```

Only global options apply.

Exit codes `0`, `1`, `2`.

#### Example

```bash
setupvibe desktop about
```

### `config`

Read or change user preferences.

```bash
setupvibe <edition> config <subcommand> [options]
```

Only global options apply.

Exit codes `0`, `1`, `2`, `3`, `6`, `7`.

#### Example

```bash
setupvibe desktop config --help
```

### `config list`

List effective settings after merging saved values with defaults. Also accepts `ls`.

```bash
setupvibe <edition> config list [options]
```

Only global options apply.

Exit codes `0`, `1`, `2`, `3`, `6`, `7`.

#### Example

```bash
setupvibe desktop config list
```

### `config get`

Read one setting.

```bash
setupvibe <edition> config get <key> [options]
```

#### Positional arguments

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `key` | – | text | – | yes | D, S, O, R | Key in dot notation, e.g. `output.format`. |

Exit codes `0`, `1`, `2`, `3`, `6`, `7`.

#### Example

```bash
setupvibe desktop config get tui.initialTab
```

### `config set`

Write a value to `settings.json` using the type of the key.

```bash
setupvibe <edition> config set <key> <value> [options]
```

#### Positional arguments

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `key` | – | text | – | yes | D, S, O, R | Key in dot notation. |
| `value` | – | text | – | yes | D, S, O, R | Value as text. Booleans accept true/false, yes/no, 1/0, on/off. |

Exit codes `0`, `1`, `2`, `3`, `6`, `7`.

#### Example

```bash
setupvibe desktop config set output.format json
```

### `config unset`

Remove a saved setting to restore its default, if any. Also accepts `rm`.

```bash
setupvibe <edition> config unset <key> [options]
```

#### Positional arguments

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `key` | – | text | – | yes | D, S, O, R | Key in dot notation. |

Exit codes `0`, `1`, `2`, `3`, `6`, `7`.

#### Example

```bash
setupvibe desktop config unset telemetry.enabled
```

### `config path`

Locate the data directory, settings and vault files.

```bash
setupvibe <edition> config path [options]
```

Only global options apply.

Exit codes `0`, `1`, `2`.

#### Example

```bash
setupvibe desktop config path
```

### `config schema`

Look up known keys, types and defaults.

```bash
setupvibe <edition> config schema [options]
```

Only global options apply.

Exit codes `0`, `1`, `2`.

#### Example

```bash
setupvibe desktop config schema --json
```

### `config export`

Export item selection and Git identity as an answers file.

```bash
setupvibe <edition> config export [file] [options]
```

#### Positional arguments

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `file` | – | text | stdout | no | D, S, O, R | Output file; stdout when omitted. |

Exit codes `0`, `1`, `2`.

#### Example

```bash
setupvibe desktop config export setupvibe.json
```

### `config import`

Install items and apply Git identity from an exported file.

```bash
setupvibe <edition> config import <file> [options]
```

#### Positional arguments

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `file` | – | text | – | yes | D, S, O, R | Answers file from `config export`. |

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--dry-run` | – | flag | `false` | no | D, S, O, R | Show what would run without changing anything. |
| `--confirm-security` | – | flag | `false` | no | D, S, O, R (effect in S) | Confirm Server firewall, fail2ban and SSH changes on a machine with a graphical session. |

Exit codes `0`, `1`, `2`, `3`, `10`, `11`, `13`, `130`.

#### Example

```bash
setupvibe desktop config import setupvibe.json --dry-run
```

### `credentials`

Manage secrets in the local AES-256-GCM vault. Also accepts `cred`.

```bash
setupvibe <edition> credentials <subcommand> [options]
```

Only global options apply.

Exit codes `0`, `1`, `2`, `4`, `6`, `7`, `130`.

#### Example

```bash
setupvibe desktop credentials --help
```

### `credentials set`

Save or replace a credential read from the terminal or stdin.

```bash
setupvibe <edition> credentials set <name> [options]
```

#### Positional arguments

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | text | – | yes | D, S, O, R | Credential identifier: lower-case letters, digits, dot, hyphen and underscore (e.g. openai.api_key). |

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--stdin` | – | flag | `false` | no | D, S, O, R | Force reading the value from the first `stdin` line, even on an interactive terminal. |

Exit codes `0`, `1`, `2`, `3`, `4`, `6`, `7`, `130`.

#### Example

```bash
setupvibe desktop credentials set openai.api_key
```

### `credentials get`

Read a masked credential or request its full value.

```bash
setupvibe <edition> credentials get <name> [options]
```

#### Positional arguments

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | text | – | yes | D, S, O, R | Credential identifier. |

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--reveal` | – | flag | `false` | no | D, S, O, R | Print the value in clear. In `--json` the field becomes `value`. |

Exit codes `0`, `1`, `2`, `4`, `6`, `7`, `130`.

#### Example

```bash
setupvibe desktop credentials get openai.api_key
```

### `credentials list`

List names stored in the vault. Also accepts `ls`.

```bash
setupvibe <edition> credentials list [options]
```

Only global options apply.

Exit codes `0`, `1`, `2`, `4`, `6`, `7`, `130`.

#### Example

```bash
setupvibe desktop credentials list --json
```

### `credentials remove`

Remove one credential by name. Also accepts `rm`.

```bash
setupvibe <edition> credentials remove <name> [options]
```

#### Positional arguments

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | text | – | yes | D, S, O, R | Credential identifier. |

Exit codes `0`, `1`, `2`, `3`, `4`, `6`, `7`, `130`.

#### Example

```bash
setupvibe desktop credentials remove github.token
```

### `credentials status`

Inspect the vault path, master key source and credential count.

```bash
setupvibe <edition> credentials status [options]
```

Only global options apply.

Exit codes `0`, `1`, `2`.

#### Example

```bash
setupvibe desktop credentials status
```

### `credentials clear`

Delete the vault. The master key remains on disk.

```bash
setupvibe <edition> credentials clear [options]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--yes` | `-y` | flag | `false` | without interactive confirmation | D, S, O, R | Skip the confirmation. |

Exit codes `0`, `1`, `2`, `4`, `6`, `7`, `130`.

#### Example

```bash
setupvibe desktop credentials clear --help
```

### `credentials rotate-key`

Re-encrypt the vault with a new master key.

```bash
setupvibe <edition> credentials rotate-key [options]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--from-env` | – | flag | `false` | no | D, S, O, R | Use `SETUPVIBE_MASTER_KEY` (64 hex characters) as the new key; read the current key from `master.key`. |

Exit codes `0`, `1`, `2`, `4`, `6`, `7`, `130`.

#### Example

```bash
setupvibe desktop credentials rotate-key --help
```

### `mcp`

Start the stdio MCP server or inspect the agent catalog.

```bash
setupvibe <edition> mcp [options]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--list` | – | flag | `false` | no | D, S, O, R | Instead of starting the server, list registered tools, resources and prompts and exit. |

Exit codes `0`, `1`, `2`, `9`.

#### Example

```bash
setupvibe desktop mcp --list --json
```

### `mcp install`

Register the MCP server with detected Claude Code, Codex and OpenCode clients.

```bash
setupvibe <edition> mcp install [options]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--dry-run` | – | flag | `false` | no | D, S, O, R | Show what would run without changing anything. |

Exit codes `0`, `1`, `2`, `10`.

#### Example

```bash
setupvibe desktop mcp install --dry-run
```

### `docs`

Read the embedded documentation or one topic in your chosen language.

```bash
setupvibe <edition> docs [topic] [options]
```

#### Positional arguments

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `topic` | – | `cli`, `tui`, `mcp`, `config`, `exit-codes`, `troubleshooting`, `migration`, `inventory`, `reference` | all | no | D, S, O, R | Desired section. |

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--lang` `<language>` | – | `pt-BR`, `en` | `SETUPVIBE_LANG` / locale | no | D, S, O, R | Documentation language; follows `SETUPVIBE_LANG`, then LANG. |

Exit codes `0`, `1`, `2`.

#### Example

```bash
setupvibe desktop docs
```

### `doctor`

Inspect the runtime, state, selected items and files left by the previous version.

```bash
setupvibe <edition> doctor [options]
```

![CLI diagnostics showing runtime and environment checks](../images/cli/desktop-doctor.png)

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--fix` | – | flag | `false` | no | D, S, O, R | Apply the safe fixes (folders, shell block) and list the ones that need a decision. |
| `--repair-windows` | – | flag | `false` | no | D, S, O, R (runs on Windows) | Windows: repair the component store and system files (DISM /RestoreHealth, then sfc /scannow); needs an elevated PowerShell and takes minutes. |
| `--dry-run` | – | flag | `false` | no | D, S, O, R | Preview the steps for `--fix` or `--repair-windows` without applying them. |

Exit codes `0`, `1`, `2`, `3`, `10`, `11`.

#### Example

```bash
setupvibe desktop doctor --json
```

### `completion`

Generate the completion script for your shell.

```bash
setupvibe <edition> completion <shell> [options]
```

#### Positional arguments

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `shell` | – | `bash`, `zsh`, `fish`, `powershell` | – | yes | D, S, O, R | Shell to generate completion for: bash, zsh, fish or powershell. |

Exit codes `0`, `1`, `2`.

#### Example

```bash
setupvibe desktop completion bash
```

### `swarm`

Manage Docker Swarm join tokens.

```bash
setupvibe server swarm <subcommand> [options]
```

Only global options apply.

Exit codes `0`, `1`, `2`.

#### Example

```bash
setupvibe server swarm --help
```

### `swarm token`

Read a join token on a Swarm manager.

```bash
setupvibe server swarm token [role] [options]
```

#### Positional arguments

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `role` | – | `worker`, `manager` | `worker` | no | S | worker (default) or manager. |

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--rotate` | – | flag | `false` | no | S | Rotate the token first; the old one stops working. |

Exit codes `0`, `1`, `2`, `3`.

#### Example

```bash
setupvibe server swarm token worker --help
```

### `tailscale`

Inspect the connection and manage private services on your tailnet.

```bash
setupvibe remote tailscale <subcommand> [options]
```

Only global options apply.

Exit codes `0`, `1`, `2`.

#### Example

```bash
setupvibe remote tailscale --help
```

### `tailscale status`

Inspect the device, local client and published routes.

```bash
setupvibe remote tailscale status [options]
```

Only global options apply.

Exit codes `0`, `1`, `2`, `3`, `6`.

#### Example

```bash
setupvibe remote tailscale status --json
```

### `tailscale netcheck`

Run the Tailscale client’s connectivity diagnostics.

```bash
setupvibe remote tailscale netcheck [options]
```

Only global options apply.

Exit codes `0`, `1`, `2`, `5`.

#### Example

```bash
setupvibe remote tailscale netcheck
```

### `tailscale login`

Pair the device using a URL and QR code in the terminal.

```bash
setupvibe remote tailscale login [options]
```

Only global options apply.

Exit codes `0`, `1`, `2`, `3`, `6`.

#### Example

```bash
setupvibe remote tailscale login
```

### `tailscale serve`

Manage private routes to local services.

```bash
setupvibe remote tailscale serve <subcommand> [options]
```

Only global options apply.

Exit codes `0`, `1`, `2`.

#### Example

```bash
setupvibe remote tailscale serve --help
```

### `tailscale serve list`

List routes published with Tailscale Serve.

```bash
setupvibe remote tailscale serve list [options]
```

Only global options apply.

Exit codes `0`, `1`, `2`, `3`.

#### Example

```bash
setupvibe remote tailscale serve list
```

### `tailscale serve add`

Forward a private route to a local HTTP port.

```bash
setupvibe remote tailscale serve add --port <porta> [options]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--path` `<rota>` | – | text | `/` | no | R | Private service path on the tailnet. |
| `--http` | – | flag | `false` | no | R | Use HTTP on port 80 of the tailnet. The default listener uses HTTPS on port 443. |
| `--port` `<porta>` | – | text | – | yes | R | Local HTTP service port on `127.0.0.1`, from 1 to 65535. |
| `--dry-run` | – | flag | `false` | no | R | Show what would run without changing anything. |

Exit codes `0`, `1`, `2`, `3`, `7`.

#### Example

```bash
setupvibe remote tailscale serve add --port 3000 --path /app --dry-run
```

### `tailscale serve remove`

Remove the specified private route.

```bash
setupvibe remote tailscale serve remove --path <rota> [options]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--path` `<rota>` | – | text | – | yes | R | Private path to remove. |
| `--http` | – | flag | `false` | no | R | Select the route on the HTTP listener on port 80. |
| `--dry-run` | – | flag | `false` | no | R | Show what would run without changing anything. |

Exit codes `0`, `1`, `2`, `3`, `7`.

#### Example

```bash
setupvibe remote tailscale serve remove --path /app --dry-run
```
