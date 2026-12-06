# Remote edition CLI

The Remote CLI prepares the machine, chooses items and diagnoses the base.
Every command starts with `{{bin}}`; without the prefix, the binary uses the
saved edition. The full tree, with every option and exit code, comes from
`{{bin}} --help` and `{{bin}} --skill reference`.

## Conventions

- Options accept `--key value` and `--key=value`.
- `--` ends option parsing; what follows is an argument.
- Output for a consumer goes to stdout; progress and errors go to stderr.
- `--json` returns the envelope `{ ok, command, data }` or `{ ok, command, error }`.
- For commands with `--dry-run`, see the command section for the scope of the preview.
- Enter account passwords at the hidden prompt or use `--password-stdin`.
  `--ssh-key` accepts a public key or the path to its file.

The edition is saved once and applies to the next sessions:

```bash
setupvibe edition set remote
{{bin}} system
```

## Preparing the machine

`init` is the entry point of the edition. It requires Debian or Ubuntu without
a graphical session, including a Debian guest in WSL 2 or QEMU. Root must name
the working account with `--user`; a regular user only prepares their own
account.

```bash
{{bin}} init --user dev --ssh-key ./dev.pub --dry-run
{{bin}} init --user dev --ssh-key ./dev.pub
{{bin}} init --user dev --ssh-key ./dev.pub --password-stdin
{{bin}} init --user dev --ssh-key ./dev.pub --nopasswd
{{bin}} init --user dev --config ./respostas.json --non-interactive --yes
```

The plan lists the packages that already exist, the ones that are missing and
the steps. Without `--dry-run`, the command installs the base through APT,
creates or adopts the account, authorizes the key, verifies sudo, installs mise
and Starship, writes the shell blocks, sets the login shell to Zsh and runs
`doctor` as the working user. `--password-stdin` reads one stdin line.
`--nopasswd` only applies to a new key-only account and never changes an
existing policy. The `next` field says how to continue when an external step is
pending.

Automatic installation follows the same path:

```bash
{{bin}} auto --dry-run
{{bin}} auto --profile essencial
```

## Choosing items

```bash
{{bin}} list
{{bin}} list --category ai --check
{{bin}} install node php --dry-run
{{bin}} install node php
{{bin}} check
{{bin}} update --dry-run
{{bin}} remove php --yes
```

`list` shows each item status on the system. `install` resolves dependencies,
installs through the inventory method and checks the binary on the target user
PATH. `check` compares with the pinned version. `update` replaces the versions
that changed in the binary inventory. `remove` takes out what SetupVibe
installed; add `--include-native` to also remove a system package and
`--force` when another item depends on it.

For a tool outside the inventory:

```bash
{{bin}} install --external terraform@1.13.4
{{bin}} remove --external terraform --yes
```

## Diagnosing

```bash
{{bin}} doctor
{{bin}} doctor --json
{{bin}} doctor --fix
{{bin}} report --output ./setupvibe-report.md
```

The Remote `doctor` checks runtime, init, the base (Git, Zsh, mise, Starship and
Tailscale), the chosen items and SetupVibe 1 leftovers. It tells a stopped
daemon, a pending pairing and a device waiting for tailnet approval apart.
`--fix` applies only the safe fixes. `report` writes a Markdown file without
secrets to attach to an issue.

## Private network

```bash
{{bin}} tailscale status
{{bin}} tailscale netcheck
{{bin}} tailscale login
{{bin}} tailscale serve add --port 3000 --path /app
{{bin}} tailscale serve list
{{bin}} tailscale serve remove --path /app
```

`login` shows the URL and QR on the connected terminal. Without a TTY or with
`--json`, it returns the state and the instruction to continue. `serve add`
publishes a loopback HTTP service on a private route and checks the rule read
back from the client; `--http` uses the tailnet port 80. `serve remove` deletes
only the given route.

## Account, access and shell

```bash
{{bin}} user list --json
{{bin}} user list dev --json
{{bin}} user create dev --sudo --ssh-key ~/.ssh/id_ed25519.pub
{{bin}} user sudo dev --nopasswd --dry-run
{{bin}} user nopasswd dev --remove
{{bin}} ssh copy-id dev@203.0.113.10 --port 2222
{{bin}} shell apply --dry-run
{{bin}} migrate --dry-run
```

Run account commands as a regular user. `user list` returns all NSS accounts, including services and root, in `data.users`. With an exact name it returns `data.account`. Fields restricted by Linux are omitted.

`user create NAME` creates an ordinary login. For administrative access, scripts that relied on implicit sudo must add `--sudo` or choose `--nopasswd` for passwordless sudo. All three modes require a local password. Enter and confirm it at the prompt, or pipe one line with `--password-stdin`. `--ssh-key` accepts a public key or its file. Preview changes with `--dry-run`.

A new login requires an unused home directory and no existing SetupVibe sudo rule for its name.

For an existing login, `user sudo NAME` adds ordinary sudo and removes the SetupVibe passwordless rule. Add `--nopasswd` to grant passwordless sudo. `user nopasswd NAME --remove` removes only that rule. Other groups and policies are preserved.

`ssh copy-id` authorizes your key
on another server. `shell apply` reapplies the shell blocks and `shell remove`
takes them out. For a machine that came from SetupVibe 1, see
[migration.md](migration.md).

## Maintaining the program

```bash
{{bin}} upgrade --check
{{bin}} upgrade
{{bin}} self uninstall --dry-run
{{bin}} self uninstall --yes
{{bin}} docs cli --lang en
{{bin}} mcp --list --json
{{bin}} mcp install --dry-run
```

`upgrade` replaces the binary with the channel version, verified against
SHA256SUMS and, when cosign is installed, its signature. `self uninstall`
removes only the parts SetupVibe controls. `docs` prints the embedded topics and
`mcp install` registers the server in the agent clients.

## Global options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--help` | `-h` | flag | `false` | no | R, M, W, WS, O, L, S | Show help for the current command and exit with code 0. |
| `--version` | `-V` | flag | `false` | no | R, M, W, WS, O, L, S | Print the version and exit with code 0. |
| `--json` | – | flag | `output.format` / `text` | no | R, M, W, WS, O, L, S | Return JSON output with the envelope { ok, command, data } or { ok, command, error }. Errors are JSON too. |
| `--skill` `[topic]` | – | `cli`, `tui`, `mcp`, `config`, `exit-codes`, `troubleshooting`, `migration`, `inventory`, `reference` | all topics if used alone | no | R, M, W, WS, O, L, S | Print the full documentation embedded in the binary, written for AI agents. With a topic, print only that section. |
| `--opencli` | – | flag | `false` | no | R, M, W, WS, O, L, S | Print the OpenCLI description (JSON) of the whole command tree. |
| `--no-color` | – | flag | `NO_COLOR` | no | R, M, W, WS, O, L, S | Disable ANSI colors in text output. Same as `NO_COLOR=1`. |

Topics: `cli`, `tui`, `mcp`, `config`, `exit-codes`, `troubleshooting`, `migration`, `inventory`, `reference`.

In the tables, the Editions column lists the editions that accept the parameter: R means Remote, M macOS, W Windows, WS WSL, O Omarchy, L Linux and S Server. The default column gives a value or its source.

## Commands

### `edition`

Show the edition saved for your account.

#### Syntax

```bash
setupvibe edition [options]
```

#### Arguments and options

Only global options apply.

#### Output

Prints the saved edition. With `--json`, `data.edition` is the saved value
or `null` when no choice has been saved. An `edition.json` with a value
outside the seven editions, such as the `desktop` of an earlier SetupVibe 2
build, counts as no saved edition.

#### Persistent effects

Reads `~/.setupvibe/edition.json`.

#### Permissions

Requires read access to the user's state directory.

#### Refusals and exit codes

Unreadable `~/.setupvibe/edition.json` or invalid JSON: `CONFIG` (3).
Exit codes `0`, `1`, `2`, `3`. See the [exit code table](exit-codes.md).

#### Limits

The `edition` field in `config.json` records the last initialization. The
saved preference lives in `edition.json`.

#### Examples

```bash
setupvibe edition
```

```bash
setupvibe edition --json
```

```bash
setupvibe edition set remote
```

```bash
setupvibe edition --help
```

```bash
setupvibe edition --no-color
```

### `edition set`

Choose the edition for the TUI and commands without a prefix.

#### Syntax

```bash
setupvibe edition set <edition> [options]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `edition` | – | `remote`, `macos`, `windows`, `wsl`, `omarchy`, `linux`, `server` | – | yes | R, M, W, WS, O, L, S | Edition used by the TUI and by commands that omit the edition. |

#### Output

Prints the planned change to stderr. In JSON, `data.previous` and
`data.edition` contain the previous and new choices.

#### Persistent effects

Writes `~/.setupvibe/edition.json` for the current user.

#### Permissions

Run as the working account to save Remote as the default.

#### Refusals and exit codes

An edition that does not run on this system (for example, `remote` outside Debian or Ubuntu): `UNSUPPORTED_SYSTEM` (11).
Root saving an edition other than `server`: `ROOT` (12). Unknown edition:
`USAGE` (2). Exit codes `0`, `1`, `2`, `11`, `12`. See the [exit code table](exit-codes.md).

#### Limits

The new value changes only this account’s default edition.

#### Examples

```bash
setupvibe edition set remote
```

```bash
setupvibe edition set remote --json
```

```bash
setupvibe edition set --help
```

```bash
setupvibe edition set remote --no-color
```

```bash
setupvibe edition --json
```

### `tui`

Open the terminal interface at the module you need.

#### Syntax

```bash
{{bin}} tui [options]
```

#### Arguments and options

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--tab` `<tab>` | – | `overview`, `inventory`, `user`, `doctor`, `logs`, `tailscale`, `machine`, `about` | `tui.initialTab` / `overview` | no | R, M, W, WS, O, L, S | Initial tab. Overrides `tui.initialTab` from `settings.json`. |

#### Output

Text: the interface. Nothing is printed on close. With `--json`,
the final envelope carries `data = { "closed": true }`.

#### Persistent effects

The first edition selection writes `edition.json`. The modules can write
`settings.json` and the state files when you change a preference or run an
action there.

#### Permissions

Requires a TTY on stdin and stdout. No sudo is needed.

#### Refusals and exit codes

Exit codes `0`, `1`, `2`, `8`. See the [exit code table](exit-codes.md).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside the Debian and Ubuntu versions in the inventory, and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

It is the same mode opened by `{{bin}}` with no arguments. `--tab`
overrides the preference for this run only.

#### Examples

```bash
{{bin}} tui
```

```bash
{{bin}} tui --tab inventory
```

```bash
{{bin}} tui --tab doctor
```

```bash
{{bin}} tui --tab user
```

```bash
{{bin}} tui --tab machine
```

### `system`

Inspect the detected system and check for a newer release.

#### Syntax

```bash
{{bin}} system [options]
```

#### Arguments and options

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--no-update-check` | – | flag | `false` | no | R, M, W, WS, O, L, S | Skip the update check. |

#### Output

Text: the `System` and `Update` tables. `data` carries `edition`,
`system`, `id`, `name`, `version`, `arch`, `wsl`, `headless`, `publicIp`,
`variant`, `distro` when present, `unsupportedReason` when present, `update` when
the check runs and `setupvibe1`. `update` carries `current`, `latest`, `minimum`, `changelog`,
`updateAvailable`, `updateRequired`, `checkedAt` and `source` (`network`,
`cache` or `offline`).

#### Persistent effects

The update check writes its six-hour cache to
`~/.setupvibe/state/update-check.json`. Nothing else changes.

#### Permissions

Run as a regular user.

#### Refusals and exit codes

Exit codes `0`, `1`, `2`, `11`. See the [exit code table](exit-codes.md).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside the Debian and Ubuntu versions in the inventory, and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

The network check has a short timeout and never interrupts the
command. Offline, `source` is `offline` and `latest` is absent.

#### Examples

```bash
{{bin}} system
```

```bash
{{bin}} system --no-update-check
```

```bash
{{bin}} system --json
```

```bash
{{bin}} system | grep SetupVibe
```

```bash
{{bin}} system --json | jq '.data.update.updateAvailable'
```

### `init`

Prepare a working account, SSH, Tailscale and the development shell on a headless Debian or Ubuntu machine.

#### Syntax

```bash
{{bin}} init [options]
```

#### Arguments and options

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--user` `<login>` | – | text | `SETUPVIBE_USER` / JSON / current login or prompt | root, without another login source | R | Working login (required for root). Existing accounts retain their password and sudo policy. |
| `--ssh-key` `<key-or-file>` | – | text | `SETUPVIBE_SSH_KEY` | new account with `--nopasswd` | R | One OpenSSH public key or its file. |
| `--password-stdin` | – | flag | `false` | new password-based account without TTY when applying | R | Read the new Linux account password as one line from a pipe. |
| `--nopasswd` | – | flag | `false` | no | R | Create a new key-only account with passwordless sudo. Never changes an existing sudo policy. |
| `--git-name` `<name>` | – | text | `SETUPVIBE_GIT_NAME` | no | R | Default Git name when the account has none. |
| `--git-email` `<email>` | – | text | `SETUPVIBE_GIT_EMAIL` | no | R | Default Git email when the account has none. |
| `--config` `<file>` | – | text | – | no | R, M, W | Read the working user, SSH public key and Git identity from an answers file. |
| `--yes` | – | flag | `false` | no | R | Confirm adoption of the selected working user. |
| `--non-interactive` | – | flag | `false` | no | R, M, W | Use supplied answers without prompting. |
| `--dry-run` | – | flag | `false` | no | R, M, W, WS, O, L, S | Show what would run without changing anything. |
| `--work-environment` | – | flag | `false` | no | R | Internal. The command starts this phase to prepare the working account’s environment. |

#### Output

The preview distinguishes installed and missing packages. The result reports the working account, SSH, pairing state and doctor findings.

#### Persistent effects

Installs APT packages, prepares the account, configures its public key, Zsh, mise and Starship, and checks the environment as that account.

#### Permissions

Root supplies the working login with `--user`. A regular user with sudo can prepare their own account.

#### Refusals and exit codes

Exit codes `0`, `1`, `2`, `3`, `5`, `7`, `10`, `11`, `12`, `13`, `30`, `130`. See the [exit code table](exit-codes.md).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside the Debian and Ubuntu versions in the inventory, and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

Use headless Debian or Ubuntu. Supply a public key for a new account with `--nopasswd`. Use `--password-stdin` to supply a new password through a pipe.

#### Examples

```bash
{{bin}} init --user dev --dry-run
```

```bash
{{bin}} init --user dev --ssh-key ./dev.pub --dry-run
```

```bash
{{bin}} init --user dev --config ./respostas.json --non-interactive --yes
```

```bash
{{bin}} init --user dev --ssh-key ./dev.pub --password-stdin
```

```bash
{{bin}} init --user dev --ssh-key ./dev.pub --nopasswd --dry-run
```

### `auto`

Install a profile and its dependencies using answers from the command line, environment or a file.

#### Syntax

```bash
{{bin}} auto [options]
```

#### Arguments and options

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--user` `<name>` | – | text | `SETUPVIBE_USER` | no | R, M, O, L, S (effect in S) | Optional working user for root Server runs: created with sudo, then auto continues as that user. |
| `--password-stdin` | – | flag | `false` | no | R, M, O, L, S (effect in S) | Read the new Linux account password as one line from a pipe. |
| `--ssh-key` `<key-or-file>` | – | text | `SETUPVIBE_SSH_KEY` | no | R, M, O, L, S (effect in S) | SSH public key for the working user. |
| `--git-name` `<name>` | – | text | `SETUPVIBE_GIT_NAME` | no | R, M, O, L, S | Git `user.name`. |
| `--git-email` `<email>` | – | text | `SETUPVIBE_GIT_EMAIL` | no | R, M, O, L, S | Git `user.email`. |
| `--profile` `<name>` | – | text | `SETUPVIBE_PROFILE` / all items | no | R, M, W, O, L, S | Inventory profile; the whole inventory when omitted. |
| `--only` `<ids>` | – | text | `SETUPVIBE_ONLY` / `[]` | no | R, M, W, O, L, S | Comma-separated items to add. |
| `--exclude` `<ids>` | – | text | `SETUPVIBE_EXCLUDE` / `[]` | no | R, M, W, O, L, S | Comma-separated items to leave out. |
| `--tailscale-authkey` `<key>` | – | text | `TAILSCALE_AUTHKEY` | no | R, M, O, L, S | Tailscale auth key; prefer the `TAILSCALE_AUTHKEY` variable. |
| `--manager` | – | flag | `SETUPVIBE_SWARM_MANAGER` | no | R, O, L, S | Accepted by the parser. No effect on Remote. On Server, initialize Docker Swarm as a manager. |
| `--join` `<token>` | – | text | `SETUPVIBE_SWARM_TOKEN` | no | R, O, L, S | Accepted by the parser. No effect on Remote. On Server, join a swarm with the token supplied in `SETUPVIBE_SWARM_TOKEN` or on the command line. |
| `--advertise-addr` `<address>` | – | text | `SETUPVIBE_SWARM_ADVERTISE_ADDR` | with `--join` on Server | R, O, L, S | Accepted by the parser. No effect on Remote. On Server, set the advertised address or the manager address for `--join`. |
| `--timezone` `<zone>` | – | text | `SETUPVIBE_TIMEZONE` | no | R, M, O, L, S | Time zone, such as America/Sao_Paulo. |
| `--reboot` | – | flag | `SETUPVIBE_REBOOT` | no | R, M, O, L, S | Restart when needed and resume automatically. |
| `--keep-nopasswd` | – | flag | `SETUPVIBE_KEEP_NOPASSWD` | no | R, M, O, L, S (effect in S) | Keep the sudo rule without password created by auto. |
| `--encrypted-network` | – | flag | `SETUPVIBE_SWARM_ENCRYPTED` | no | R, O, L, S | Accepted by the parser. No effect on Remote. On Server, encrypt overlay network traffic. |
| `--pm2-autostart` | – | flag | `SETUPVIBE_PM2_AUTOSTART` | no | R, M, O, L, S | Start PM2 and its saved apps at boot. |
| `--tailscale-ssh` | – | flag | `SETUPVIBE_TAILSCALE_SSH` | no | R, M, O, L, S | Turn on Tailscale SSH after joining the tailnet. |
| `--config` `<file>` | – | text | – | no | R, M, W, O, L, S | Answers file in the `config export` format, without secrets. |
| `--plan` `<file>` | – | text | – | no | R, M, W, O, L, S | Write the plan as JSON to a file and exit without changes. |
| `--dry-run` | – | flag | `false` | no | R, M, W, O, L, S | Print the plan without changing anything. |
| `--confirm-security` | – | flag | `false` | no | R, M, O, L, S (effect in S) | Confirm Server firewall, fail2ban and SSH changes on a machine with a graphical session. |
| `--verbose` | – | flag | `SETUPVIBE_VERBOSE` | no | R, M, O, L, S | Show the full output of every command as it runs. |
| `--cache-dir` `<dir>` | – | text | `SETUPVIBE_CACHE_DIR` / `network.cacheDir` | no | R, M, O, L, S | Reuse downloads from this folder across runs and machines. |
| `--ca-file` `<file>` | – | text | `SETUPVIBE_CA_FILE` / `network.caFile` | no | R, M, O, L, S | Extra CA bundle for corporate networks. |
| `--skip-network-check` | – | flag | `false` | no | R, M, O, L, S | Skips the network and clock check, for offline mirrors and caches; the downloads still need their sources. |

#### Output

The preview lists items and steps. The final result includes the log, checks and skipped items.

#### Persistent effects

Installs the selection and records results. Depending on the items selected, it also configures the shell and Git identity.

#### Permissions

Run as the working user after the initial `init`. Some steps use sudo.

#### Refusals and exit codes

Exit codes `0`, `1`, `2`, `5`, `10`, `11`, `12`, `13`, `14`, `20`, `30`, `130`. See the [exit code table](exit-codes.md).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside the Debian and Ubuntu versions in the inventory, and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

Choose a profile or start with `--profile none` and add IDs with `--only`. The shared parser accepts Server flags whose effects are specific to that edition.

#### Examples

```bash
{{bin}} auto --dry-run
```

```bash
{{bin}} auto --profile essencial --dry-run
```

```bash
{{bin}} auto --profile none --only node --dry-run
```

```bash
{{bin}} auto --plan plano.json
```

```bash
{{bin}} auto --config respostas.json --dry-run
```

### `tailscale`

Inspect the connection and manage private services on your tailnet.

#### Syntax

```bash
{{bin}} tailscale <subcommand> [options]
```

#### Arguments and options

Only global options apply.

#### Output

Without a subcommand, prints help and exits with 2. `--help` exits with 0.

#### Persistent effects

Displaying help only reads the command tree.

#### Permissions

You can display help as a regular user.

#### Refusals and exit codes

Exit codes `0`, `1`, `2`. See the [exit code table](exit-codes.md).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside the Debian and Ubuntu versions in the inventory, and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

Choose a subcommand (`status`, `netcheck`, `login`, `serve`).

#### Examples

```bash
{{bin}} tailscale --help
```

```bash
{{bin}} tailscale status
```

```bash
{{bin}} tailscale netcheck
```

```bash
{{bin}} tailscale login
```

```bash
{{bin}} tailscale serve list
```

### `tailscale status`

Inspect the device, local client and published routes.

#### Syntax

```bash
{{bin}} tailscale status [options]
```

#### Arguments and options

Only global options apply.

#### Output

Returns the device state, health information and Serve routes.

#### Persistent effects

Queries the local client.

#### Permissions

The account needs access to query the Tailscale client.

#### Refusals and exit codes

Exit codes `0`, `1`, `2`, `3`, `6`. See the [exit code table](exit-codes.md).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside the Debian and Ubuntu versions in the inventory, and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

If the client is missing, prepare the base with `init`.

#### Examples

```bash
{{bin}} tailscale status --json
```

```bash
{{bin}} tailscale status --help
```

```bash
{{bin}} tailscale status --json --json
```

```bash
{{bin}} tailscale status --json --no-color
```

```bash
{{bin}} tailscale status --help --json
```

### `tailscale netcheck`

Run the Tailscale client’s connectivity diagnostics.

#### Syntax

```bash
{{bin}} tailscale netcheck [options]
```

#### Arguments and options

Only global options apply.

#### Output

Returns the Tailscale connectivity diagnostic.

#### Persistent effects

Runs the client’s network check.

#### Permissions

The account needs access to the local client and the network.

#### Refusals and exit codes

Exit codes `0`, `1`, `2`, `5`. See the [exit code table](exit-codes.md).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside the Debian and Ubuntu versions in the inventory, and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

Code 5 means the client did not return a diagnostic.

#### Examples

```bash
{{bin}} tailscale netcheck
```

```bash
{{bin}} tailscale netcheck --help
```

```bash
{{bin}} tailscale netcheck --json
```

```bash
{{bin}} tailscale netcheck --no-color
```

```bash
{{bin}} tailscale netcheck --help --json
```

### `tailscale login`

Pair the device using a URL and QR code in the terminal.

#### Syntax

```bash
{{bin}} tailscale login [options]
```

#### Arguments and options

Only global options apply.

#### Output

Shows a URL and QR code in an interactive session. JSON returns the state and next action.

#### Persistent effects

Starts pairing when the device still needs to join the tailnet.

#### Permissions

Pairing needs an interactive terminal and may require sudo.

#### Refusals and exit codes

Exit codes `0`, `1`, `2`, `3`, `6`. See the [exit code table](exit-codes.md).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside the Debian and Ubuntu versions in the inventory, and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

Device approval depends on tailnet policy.

#### Examples

```bash
{{bin}} tailscale login
```

```bash
{{bin}} tailscale login --json
```

```bash
{{bin}} tailscale status
```

```bash
{{bin}} tailscale netcheck
```

```bash
{{bin}} tailscale login --help
```

### `tailscale serve`

Manage private routes to local services.

#### Syntax

```bash
{{bin}} tailscale serve <subcommand> [options]
```

#### Arguments and options

Only global options apply.

#### Output

Without a subcommand, prints help and exits with 2. `--help` exits with 0.

#### Persistent effects

Displaying help only reads the command tree.

#### Permissions

You can display help as a regular user.

#### Refusals and exit codes

Exit codes `0`, `1`, `2`. See the [exit code table](exit-codes.md).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside the Debian and Ubuntu versions in the inventory, and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

Choose a subcommand (`list`, `add`, `remove`).

#### Examples

```bash
{{bin}} tailscale serve --help
```

```bash
{{bin}} tailscale serve list
```

```bash
{{bin}} tailscale serve add --port 3000 --dry-run
```

```bash
{{bin}} tailscale serve remove --path /app --dry-run
```

```bash
{{bin}} tailscale serve list --json
```

### `tailscale serve list`

List routes published with Tailscale Serve.

#### Syntax

```bash
{{bin}} tailscale serve list [options]
```

#### Arguments and options

Only global options apply.

#### Output

Lists the local client’s published private routes in `data.routes`.

#### Persistent effects

Reads the Serve configuration.

#### Permissions

The account needs access to query the client.

#### Refusals and exit codes

Exit codes `0`, `1`, `2`, `3`. See the [exit code table](exit-codes.md).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside the Debian and Ubuntu versions in the inventory, and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

An empty list means the client has no published routes.

#### Examples

```bash
{{bin}} tailscale serve list
```

```bash
{{bin}} tailscale serve list --help
```

```bash
{{bin}} tailscale serve list --json
```

```bash
{{bin}} tailscale serve list --no-color
```

```bash
{{bin}} tailscale serve list --help --json
```

### `tailscale serve add`

Forward a private route to a local HTTP port.

#### Syntax

```bash
{{bin}} tailscale serve add --port <porta> [options]
```

#### Arguments and options

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--path` `<rota>` | – | text | `/` | no | R | Private service path on the tailnet. |
| `--http` | – | flag | `false` | no | R | Use HTTP on port 80 of the tailnet. The default listener uses HTTPS on port 443. |
| `--port` `<porta>` | – | text | – | yes | R | Local HTTP service port on `127.0.0.1`, from 1 to 65535. |
| `--dry-run` | – | flag | `false` | no | R | Show what would run without changing anything. |

#### Output

Returns the private URL, path, local target and `enabled` state.

#### Persistent effects

Writes the Serve route and reads it back. A preview returns the proposed arguments.

#### Permissions

Requires a connected device with a DNS name and permission to change Serve. The command may request sudo.

#### Refusals and exit codes

Exit codes `0`, `1`, `2`, `3`, `7`. See the [exit code table](exit-codes.md).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside the Debian and Ubuntu versions in the inventory, and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

Targets an HTTP service on loopback. An existing route to another service or an active Funnel on this listener prevents publication.

#### Examples

```bash
{{bin}} tailscale serve add --port 3000 --dry-run
```

```bash
{{bin}} tailscale serve add --port 3000 --path /app --dry-run
```

```bash
{{bin}} tailscale serve add --port 8080 --http --dry-run
```

```bash
{{bin}} tailscale serve add --port 3000 --path /app
```

```bash
{{bin}} tailscale serve list
```

### `tailscale serve remove`

Remove the specified private route.

#### Syntax

```bash
{{bin}} tailscale serve remove --path <rota> [options]
```

#### Arguments and options

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--path` `<rota>` | – | text | – | yes | R | Private path to remove. |
| `--http` | – | flag | `false` | no | R | Select the route on the HTTP listener on port 80. |
| `--dry-run` | – | flag | `false` | no | R | Show what would run without changing anything. |

#### Output

Returns the private URL, path and `enabled: false`.

#### Persistent effects

Removes the specified route from its listener and verifies the configuration.

#### Permissions

Requires access to the connected client and permission to change Serve. The command may request sudo.

#### Refusals and exit codes

Exit codes `0`, `1`, `2`, `3`, `7`. See the [exit code table](exit-codes.md).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside the Debian and Ubuntu versions in the inventory, and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

Pass `--http` if the route was created on the port 80 listener.

#### Examples

```bash
{{bin}} tailscale serve remove --path /app --dry-run
```

```bash
{{bin}} tailscale serve remove --path /app --http --dry-run
```

```bash
{{bin}} tailscale serve remove --path /app --dry-run --json
```

```bash
{{bin}} tailscale serve remove --path /app
```

```bash
{{bin}} tailscale serve list
```

### `list`

List available items and their status on this machine.

#### Syntax

```bash
{{bin}} list [options]
```

#### Arguments and options

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--category` `<id>` | – | text | all | no | R, M, W, O, L, S | Only one category. |
| `--check` | – | flag | `false` | no | R, M, O, L, S | Also run each selected item's check. |

#### Output

Text: one section per category, with a marker, id, version and
status. `data` carries `system` and `items`, and each item carries `id`,
`name`, `category`, `version`, `default`, `status`, `elsewhere` when the copy
came from another manager and `check` with `--check`.

With `--category promovaweb`, the list shows the official Promovaweb CLIs and the text ends with the line of projects shipped only as skills and the notice `Private distributions are excluded from the public catalog.`. `data` gains `projects` (`ids`, `kind`, `reason`), `distributions` (`id`, `version`, `package`, `source`, `license`, `owner`, `nativeWindows`) and `notice`.

#### Persistent effects

None. `--check` runs the verify commands of the
selected items, without installing or removing.

#### Permissions

None. It does not require init.

#### Refusals and exit codes

Exit codes `0`, `1`, `2`, `3`, `6`, `11`. See the [exit code table](exit-codes.md).

`--category promovaweb` on an edition or system without catalog support: `UNSUPPORTED_SYSTEM` (11), before the inventory is read.

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside the Debian and Ubuntu versions in the inventory, and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

The `other` status means a copy outside the mise folders; the path
appears next to it. `gui` marks a graphical item skipped on a headless
machine. `--check` verifies only items already selected.

The `promovaweb` category holds `clickupfy` 1.2.0, `designfy` 0.2.5, `discordfy` 0.1.5, `inboundfy` 1.0.0, `pagespeedfy` 1.0.3, `specsfy` 0.41.4, `astrofy` 0.14.8, `ebookfy` 0.6.0, `mvpfy` 0.7.6, `stacksfy` 0.2.5, each through mise as `npm:@promovaweb/<id>@<version>` with the `node` item as a dependency. `brandfy`, `companify`, `termfy` and `herdrfy` come through `skill install`.

#### Examples

```bash
{{bin}} list
```

```bash
{{bin}} list --category ai
```

```bash
{{bin}} list --check
```

```bash
{{bin}} list --json
```

```bash
{{bin}} list | grep outdated
```

```bash
{{bin}} list --category promovaweb   # official Promovaweb CLIs
```

### `install`

Install selected items and dependencies, or an external tool through mise.

#### Syntax

```bash
{{bin}} install <items>... [options]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `items` | – | text (repeatable) | – | yes | R, M, W, O, L, S | Item ids, or one mise tool with `--external` (tool or tool@version). |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--external` | – | flag | `false` | no | R, M, L, S | Install a mise tool that is not in the inventory; the version is pinned and recorded in `external.json`. |
| `--force` | – | flag | `false` | no | R, M, O, L, S | Reinstall items that already pass their check. |
| `--dry-run` | – | flag | `false` | no | R, M, W, O, L, S | Show what would run without changing anything. |
| `--confirm-security` | – | flag | `false` | no | R, M, O, L, S (effect in S) | Confirm Server firewall, fail2ban and SSH changes on a machine with a graphical session. |
| `--verbose` | – | flag | `SETUPVIBE_VERBOSE` | no | R, M, O, L, S | Show the full output of every command as it runs. |
| `--cache-dir` `<dir>` | – | text | `SETUPVIBE_CACHE_DIR` / `network.cacheDir` | no | R, M, O, L, S | Reuse downloads from this folder across runs and machines. |
| `--ca-file` `<file>` | – | text | `SETUPVIBE_CA_FILE` / `network.caFile` | no | R, M, O, L, S | Extra CA bundle for corporate networks. |

#### Output

Text: each step and, in the run, the log path. `data` carries `dryRun`, `items` and `skipped` in the plan; `log` and `results`
in the run, with `checks` when a check fails. With
`--external`, it carries `tool` and `version`.

Items in the `promovaweb` category follow the same output as the other items.

#### Persistent effects

Installs dependencies and records the selection. External tools are recorded in `external.json`.

#### Permissions

Run as the working account. The plan may require sudo for system packages.

#### Refusals and exit codes

Exit codes `0`, `1`, `2`, `3`, `6`, `10`, `11`, `13`. See the [exit code table](exit-codes.md).

In the `promovaweb` category: `brandfy`, `companify`, `termfy` or `herdrfy` exit with `NOT_FOUND` (6) and the hint to use the skills catalog; an edition, system or method without support exits with `UNSUPPORTED_SYSTEM` (11); a catalog item missing from the inventory exits with `CONFIG` (3).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside the Debian and Ubuntu versions in the inventory, and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

An item that already passes its check is skipped unless `--force`.
Dependencies come in even when not named. A copy installed by another manager
is preserved and the warning shows its path. `--external` accepts one tool per
run.

The CLIs in the `promovaweb` category have an exact version and are installed through mise, with the `node` item as a dependency. The catalog checks do not apply with `--external`.

#### Examples

```bash
{{bin}} install node --dry-run
```

```bash
{{bin}} install docker
```

```bash
{{bin}} install go rust --dry-run
```

```bash
{{bin}} install --external terraform@1.13.4
```

```bash
{{bin}} install docker --force
```

```bash
{{bin}} install clickupfy specsfy --dry-run   # two catalog CLIs
```

### `remove`

Remove selected items or an external tool installed through mise.

#### Syntax

```bash
{{bin}} remove <items>... [options]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `items` | – | text (repeatable) | – | yes | R, M, W, O, L, S | Item ids, or one tool with `--external`. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--external` | – | flag | `false` | no | R, M, W, L, S | Remove an app installed outside the inventory. |
| `--include-native` | – | flag | `false` | no | R, M, W, O, L, S | Also remove packages installed by the system package manager. |
| `--force` | – | flag | `false` | no | R, M, W, O, L, S | Remove even when other selected items require it, or when init found the item on the machine before SetupVibe. |
| `--yes` | `-y` | flag | `false` | without interactive confirmation when applying | R, M, W, O, L, S | Do not ask for confirmation. |
| `--dry-run` | – | flag | `false` | no | R, M, W, O, L, S | Show what would run without changing anything. |

#### Output

Text: each step and the refused items with the reason. `data`
carries `dryRun` and `refused` in the plan; `log` and `results` in the run.

#### Persistent effects

Removes what was installed in the user space and
updates `selection.json`. With `--external`, it removes the entry from
`external.json`. Native packages leave only with `--include-native`.

#### Permissions

Uses sudo for system packages. Asks for confirmation in a
terminal; without one, it requires `--yes`.

#### Refusals and exit codes

Exit codes `0`, `1`, `2`, `6`, `10`, `11`, `13`, `130`. See the [exit code table](exit-codes.md).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside the Debian and Ubuntu versions in the inventory, and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

An item adopted by init stays on the machine unless `--force`. An
item required by another selected item does not leave without `--force`. An
item installed by init or shipped by the system is not removed; the reason
appears in the text. `--dry-run` shows the plan and skips the confirmation.

#### Examples

```bash
{{bin}} remove node --dry-run
```

```bash
{{bin}} remove go --yes
```

```bash
{{bin}} remove docker --include-native --dry-run
```

```bash
{{bin}} remove --external terraform --yes
```

```bash
{{bin}} remove node --force --yes
```

### `update`

Update selected items whose pinned version has changed in this edition.

#### Syntax

```bash
{{bin}} update [options]
```

#### Arguments and options

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--dry-run` | – | flag | `false` | no | R, M, W, O, L, S | Show what would run without changing anything. |
| `--confirm-security` | – | flag | `false` | no | R, M, W, O, L, S (effect in S) | Confirm Server firewall, fail2ban and SSH changes on a machine with a graphical session. |
| `--verbose` | – | flag | `SETUPVIBE_VERBOSE` | no | R, M, W, O, L, S | Show the full output of every command as it runs. |
| `--cache-dir` `<dir>` | – | text | `SETUPVIBE_CACHE_DIR` / `network.cacheDir` | no | R, M, W, O, L, S | Reuse downloads from this folder across runs and machines. |
| `--ca-file` `<file>` | – | text | `SETUPVIBE_CA_FILE` / `network.caFile` | no | R, M, W, O, L, S | Extra CA bundle for corporate networks. |

#### Output

Text: each item that changes, from which version to which, and the
steps. `data` carries `outdated`, with `id`, `from` and `to`, and, in the run, `log` and
`results`, with `checks` when a check fails.

#### Persistent effects

Reinstalls the outdated items and updates
`selection.json`. Writes a run log.

#### Permissions

Run as the working account. The plan may require sudo for system packages.

#### Refusals and exit codes

Exit codes `0`, `1`, `2`, `3`, `10`, `11`, `13`. See the [exit code table](exit-codes.md).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside the Debian and Ubuntu versions in the inventory, and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

It does not query new versions on the internet: it compares the
selection with the inventory embedded in the binary. To update the binary, use
`upgrade`. Apps outside the inventory do not enter `update`.

#### Examples

```bash
{{bin}} update --dry-run
```

```bash
{{bin}} update
```

```bash
{{bin}} update --json
```

```bash
{{bin}} update --cache-dir /var/cache/setupvibe
```

```bash
{{bin}} update --dry-run | grep '↑'
```

### `check`

Check installed items against their pinned versions.

#### Syntax

```bash
{{bin}} check [items]... [options]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `items` | – | text (repeatable) | selection / `essencial` | no | R, M, W, O, L, S | Item ids to check; the selection when omitted. |

#### Output

Text: one line per item, with ✓ or ✗, the check output and the
expected version. `data` carries `system` and `results`, and each result
carries `id`, `status`, `output` and `expected`.

#### Persistent effects

None. It only runs the verify commands.

#### Permissions

None beyond what the item itself requires.

#### Refusals and exit codes

Exit codes `0`, `1`, `2`, `10`, `11`. See the [exit code table](exit-codes.md).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside the Debian and Ubuntu versions in the inventory, and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

Without arguments it uses the selection; without a selection it
uses the `essencial` profile. `initOnly` items, security module items and
items not installable on the system are left out.

#### Examples

```bash
{{bin}} check
```

```bash
{{bin}} check node php --json
```

```bash
{{bin}} check docker
```

```bash
{{bin}} check --json | jq '.data.results[] | select(.status=="fail")'
```

```bash
{{bin}} check node || echo "run: {{bin}} install node"
```

### `shell`

Manage the shell configuration written by SetupVibe.

#### Syntax

```bash
{{bin}} shell <subcommand> [options]
```

#### Arguments and options

Only global options apply.

#### Output

Without a subcommand, prints help and exits with 2. `--help` exits with 0.

#### Persistent effects

Displaying help only reads the command tree.

#### Permissions

You can display help as a regular user.

#### Refusals and exit codes

Exit codes `0`, `1`, `2`. See the [exit code table](exit-codes.md).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside the Debian and Ubuntu versions in the inventory, and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

Choose a subcommand (`apply`, `remove`).

#### Examples

```bash
{{bin}} shell --help
```

```bash
{{bin}} shell apply --dry-run
```

```bash
{{bin}} shell remove --dry-run
```

```bash
{{bin}} shell apply
```

```bash
{{bin}} shell remove
```

### `shell apply`

Apply shell blocks and prompt settings supported by the edition.

#### Syntax

```bash
{{bin}} shell apply [options]
```

#### Arguments and options

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--dry-run` | – | flag | `false` | no | R, M, O, L, S | Show what would run without changing anything. |
| `--preset` `<name>` | – | text | existing settings or edition default | no | R, M, O, L, S | Apply a preset from starship preset `--list`. |

#### Output

Text: each step with the result and the log path. `data` carries
`dryRun` and `steps` in the plan; `log` and `results` in the run.

#### Persistent effects

Writes the block between `# >>> setupvibe >>>` and
`# <<< setupvibe <<<`, the aliases in `~/.setupvibe/shell/aliases.sh` and
`aliases-agents.sh`, the `gruvbox-rainbow` preset when no Starship
configuration exists, `~/.setupvibe/shell/tmux.conf` and the empty `.local`
files. Backs up the files before the first change. On Linux, it changes the
login shell to ZSH with `chsh`.

An explicit `--preset` writes `~/.setupvibe/shell/starship.toml`. A preconfigured `STARSHIP_CONFIG` takes precedence.

#### Permissions

Uses sudo for `chsh` when needed. Does not require a TTY.

#### Refusals and exit codes

Exit codes `0`, `1`, `2`, `10`, `11`, `13`. See the [exit code table](exit-codes.md).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside the Debian and Ubuntu versions in the inventory, and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

Open a new terminal to load the changes. Check skipped aliases with `doctor`.

#### Examples

```bash
{{bin}} shell apply --dry-run
```

```bash
{{bin}} shell apply
```

```bash
{{bin}} config set shell.agentAliases false && {{bin}} shell apply
```

```bash
{{bin}} shell apply --json
```

```bash
{{bin}} shell apply && exec $SHELL -l
```

### `shell remove`

Remove SetupVibe blocks from shell and tmux startup files.

#### Syntax

```bash
{{bin}} shell remove [options]
```

#### Arguments and options

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--dry-run` | – | flag | `false` | no | R, M, O, L, S | Show what would run without changing anything. |

#### Output

Text: each step and, in the run, the log path. `data` carries `dryRun` and `steps` in the plan; `log` and `results` in the run.

#### Persistent effects

Deletes only the content between the markers. The
`.local` files, the backups and the installed items stay.

#### Permissions

None beyond writing to the files in your home.

#### Refusals and exit codes

Exit codes `0`, `1`, `2`, `10`. See the [exit code table](exit-codes.md).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside the Debian and Ubuntu versions in the inventory, and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

It does not uninstall packages, delete `~/.setupvibe/` or undo the
login shell change. For that, use `self uninstall`.

#### Examples

```bash
{{bin}} shell remove --dry-run
```

```bash
{{bin}} shell remove
```

```bash
{{bin}} shell remove && exec $SHELL -l
```

```bash
{{bin}} shell remove --json
```

```bash
{{bin}} shell remove && {{bin}} shell apply
```

### `migrate`

Migrate a SetupVibe 1 environment to SetupVibe 2.

#### Syntax

```bash
{{bin}} migrate [options]
```

#### Arguments and options

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--dry-run` | – | flag | `false` | no | R, M, W, L, S | Show what would run without changing anything. |
| `--remove-legacy` `<items>` | – | text | – | no | R, M, W, L, S | Without a terminal, SetupVibe 1 duplicates to remove: go, rbenv, npm-global, nodesource or all. |

#### Output

Text: the plan, the lines that move between files and the kept
duplicates. `data` carries `v1`, `moved`, `removeLegacy` and `keptLegacy`; in the plan,
`dryRun` and `steps`; in the run, `log` and `results`; `linuxbrewUninstall`
appears when Linuxbrew is present.

#### Persistent effects

Backs up the old `.zshrc` and `.tmux.conf`, moves the
personal lines to the `.local` files, writes the SetupVibe 2 blocks, keeps
`ssh_copy_id` as a shortcut, records `migratedFromV1` in `config.json` and
adopts the installed items in `selection.json`. Removes the confirmed
duplicates.

#### Permissions

In a terminal, it asks once per duplicate. Without a
terminal, it removes only the ids passed to `--remove-legacy`. Uses sudo when
a removal requires it.

#### Refusals and exit codes

Exit codes `0`, `1`, `2`, `10`, `11`, `13`. See the [exit code table](exit-codes.md).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside the Debian and Ubuntu versions in the inventory, and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

Linuxbrew is never removed, because other formulas may depend on
it; the text shows the uninstall command. Secrets in moved lines appear masked
in the plan. Without SetupVibe 1 traces, the command exits with 0 and changes
nothing.

#### Examples

```bash
{{bin}} migrate --dry-run
```

```bash
{{bin}} migrate
```

```bash
{{bin}} migrate --remove-legacy go,rbenv
```

```bash
{{bin}} migrate --remove-legacy all
```

```bash
{{bin}} migrate --json --dry-run
```

### `upgrade`

Check the release channel or replace the binary with a verified release.

#### Syntax

```bash
{{bin}} upgrade [options]
```

#### Arguments and options

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--check` | – | flag | `false` | no | R, M, W, WS, O, L, S | Only report whether an upgrade exists. |
| `--channel` `<channel>` | – | `stable`, `beta` | `config.json` / `stable` | no | R, M, W, WS, O, L, S | Release channel; stable by default. |

#### Output

Text: the current version, the new one and the verification result.
`data` carries `current`, `latest`, `minimum`, `changelog`,
`updateAvailable`, `updateRequired`, `checkedAt`, `source` and, when it
replaces the binary, `upgraded`, `path` and `signature` (`verified`, `skipped`
or `invalid`).

#### Persistent effects

Downloads the release binary, checks the SHA-256 and
replaces the executable at its own path. Writes the version check cache to
`~/.setupvibe/state/update-check.json`.

#### Permissions

Needs write permission on the binary folder. It does not use
sudo on its own.

#### Refusals and exit codes

Exit codes `0`, `1`, `2`, `5`, `7`, `11`. See the [exit code table](exit-codes.md).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside the Debian and Ubuntu versions in the inventory, and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

It replaces compiled binaries only. The release must list the
platform file in `SHA256SUMS`. Without cosign, the check stays on SHA-256 and
the text says so. The channel may also come from `config.json`.

#### Examples

```bash
{{bin}} upgrade --check
```

```bash
{{bin}} upgrade
```

```bash
{{bin}} upgrade --channel beta
```

```bash
{{bin}} upgrade --check --json
```

```bash
{{bin}} upgrade --help
```

### `skill`

Manage catalog skills by agent and scope, or forward arguments to the Vercel skills CLI after `--`.

#### Syntax

```bash
{{bin}} skill <subcommand> [options]
{{bin}} skill -- <args>...
```

#### Arguments and options

No arguments or options of its own. The global options still apply.

#### Output

Without a subcommand, it shows the group help. The `list`, `install`, `update` and `remove` subcommands describe their own output; `skill -- <args>` returns the skills CLI output.

#### Persistent effects

None in the group. Each subcommand describes what it writes.

#### Permissions

None in the group.

#### Refusals and exit codes

Without a subcommand or `--`: `USAGE` (2). With `--help`: 0. Exit codes `0`, `1`, `2`. See the [exit code table](exit-codes.md).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside the Debian and Ubuntu versions in the inventory, and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

Forwarding applies when `skill` is the only word before `--`; global options such as `--json` may come first. `skill list -- ...` stays in the structured subcommand. The SetupVibe operating skill is in `docs` and `--skill`.

#### Examples

```bash
{{bin}} skill --help   # subcommands and options
```

```bash
{{bin}} skill list   # state of catalog skills for Codex
```

```bash
{{bin}} skill install promovaweb --dry-run   # plan for the promovaweb group
```

```bash
{{bin}} skill -- list   # forward to the skills CLI
```

```bash
{{bin}} skill -- find   # interactive search of the skills CLI
```

### `skill list`

List catalog skills with revision, state and destination for one agent and scope.

#### Syntax

```bash
{{bin}} skill list [id] [options]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | – | text | whole catalog | no | R, M, W, O | ID of a catalog skill or of the `promovaweb` and `recommended` groups. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--agent` `<agent>` | – | `codex`, `claude-code`, `opencode`, `antigravity-cli` | `codex` | no | R, M, W, O | Agent that reads the skill. |
| `--scope` `<scope>` | – | `project`, `user` | `project` | no | R, M, W, O | Project of the current folder or the session account. |

#### Output

Text: one line per skill with id, state and destination. `data` holds `edition`, `scope`, `agent`, `action`, `dryRun` and `results`, and each result holds `id`, `group`, `source`, `revision`, `manifestHash`, `target`, `status` and `owners`. `status` is `available` (absent), `installed`, `outdated` (older revision than the catalog), `modified` (copy changed after installation), `external` (copy SetupVibe did not create) or `failed`, with `error` and `code`.

#### Persistent effects

None. Reads each skill's destination and receipt.

#### Permissions

None. It may run as root and does not need init.

#### Refusals and exit codes

Edition or system without catalog support: `UNSUPPORTED_SYSTEM` (11). ID outside the catalog: `NOT_FOUND` (6). A destination folder that is a file or link, or an unreadable receipt: the skill shows as `failed`, with `CONFIG` (3) when it is the only one. Several skills with a failure: `PARTIAL` (10). Exit codes `0`, `1`, `2`, `3`, `6`, `7`, `10`, `11`. See the [exit code table](exit-codes.md).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside the Debian and Ubuntu versions in the inventory, and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

The catalog holds 12 skills from Promovaweb projects, in the `promovaweb` group, and `better-accessibility`, in the `recommended` group, each with a pinned commit and SHA-256. Destinations: `claude-code` uses `.claude/skills/<id>` in the project and, in the `user` scope, `$CLAUDE_CONFIG_DIR/skills/<id>` when the variable is set or `~/.claude/skills/<id>`. Codex, OpenCode and Antigravity CLI share `.agents/skills/<id>` in the project or in `~`, and the state follows the physical destination.

#### Examples

```bash
{{bin}} skill list   # whole catalog for Codex in the project
```

```bash
{{bin}} skill list --agent claude-code   # Claude Code destinations
```

```bash
{{bin}} skill list promovaweb --scope user   # promovaweb group in the account
```

```bash
{{bin}} skill list herdrfy --agent opencode --json   # one skill as JSON
```

```bash
{{bin}} skill list recommended --agent antigravity-cli   # recommended third-party skills
```

### `skill install`

Install a catalog skill or group for one agent and scope.

#### Syntax

```bash
{{bin}} skill install <id> [options]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | – | text | – | yes | R, M, W, O | ID of a catalog skill or of the `promovaweb` and `recommended` groups. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--agent` `<agent>` | – | `codex`, `claude-code`, `opencode`, `antigravity-cli` | `codex` | no | R, M, W, O | Agent that reads the skill after installation. |
| `--scope` `<scope>` | – | `project`, `user` | `project` | no | R, M, W, O | Project of the current folder or the session account. |
| `--dry-run` | – | flag | `false` | no | R, M, W, O | Show the plan without writing anything. |

#### Output

Text: one line per skill with id, state and destination; with `--dry-run`, the line ends with `→` and the fetch command or the planned effect. `data` holds `edition`, `scope`, `agent`, `action`, `dryRun` and `results`, and each result holds `id`, `group`, `source`, `revision`, `manifestHash`, `target`, `status`, `owners`, `changes`, `effect` and `argv`. `effect` is `publish revision` or `register agent in receipt`. `status` is `available` (absent), `installed`, `outdated` (older revision than the catalog), `modified` (copy changed after installation), `external` (copy SetupVibe did not create) or `failed`, with `error` and `code`.

#### Persistent effects

Fetches the pinned revision with the Vercel skills CLI at the version of the `skills` item, through `mise exec node@<version> -- npx`, in a temporary folder with telemetry off. Checks the `SKILL.md` SHA-256, writes the generation to `~/.setupvibe/ecosystem/skills/<hash>/rev-*/`, with `payload` and `receipt.json` (0600), and creates a link to the `payload` at the destination. If another agent already installed the same revision at the same destination, it only adds the agent to the receipt.

#### Permissions

Run it in the working account: as root, without `--dry-run`, the operation is refused. The fetch needs the edition's mise and the `node` item (`init` and `install node`), plus access to registry.npmjs.org and github.com.

#### Refusals and exit codes

Edition or system without catalog support (WSL, Server, refused architecture): `UNSUPPORTED_SYSTEM` (11). ID outside the catalog or missing mise, Node and npx: `NOT_FOUND` (6). A `modified` or `external` copy at the destination, a `SKILL.md` SHA-256 that differs from the catalog or a relative `CLAUDE_CONFIG_DIR`: `CONFIG` (3), with the copy preserved. Fetch failure or timeout: `NETWORK_OR_API` (5). Root without `--dry-run`: `ROOT` (12). Another run reserved the destination: `LOCKED` (30), with the PID in the `lock` file. In a group, one failed skill while the others finish: `PARTIAL` (10). Exit codes `0`, `1`, `2`, `3`, `5`, `6`, `7`, `10`, `11`, `12`, `14`, `30`. See the [exit code table](exit-codes.md).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside the Debian and Ubuntu versions in the inventory, and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

The revision is always the catalog commit. A copy SetupVibe did not create is never overwritten. The fetch has a 120-second limit. Destinations: `claude-code` uses `.claude/skills/<id>` in the project and, in the `user` scope, `$CLAUDE_CONFIG_DIR/skills/<id>` when the variable is set or `~/.claude/skills/<id>`. Codex, OpenCode and Antigravity CLI share `.agents/skills/<id>` in the project or in `~`, and the state follows the physical destination.

#### Examples

```bash
{{bin}} skill install herdrfy   # one skill for Codex in the project
```

```bash
{{bin}} skill install promovaweb --dry-run   # group plan without writing
```

```bash
{{bin}} skill install specsfy-setup --agent claude-code --scope user   # in the account, for Claude Code
```

```bash
{{bin}} skill install better-accessibility --agent opencode   # recommended skill for OpenCode
```

```bash
{{bin}} skill install designfy --agent antigravity-cli --dry-run --json   # plan as JSON
```

### `skill update`

Update the skills the agent keeps in the scope to the catalog revision.

#### Syntax

```bash
{{bin}} skill update [id] [options]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | – | text | whole catalog | no | R, M, W, O | ID of a catalog skill or of the `promovaweb` and `recommended` groups. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--agent` `<agent>` | – | `codex`, `claude-code`, `opencode`, `antigravity-cli` | `codex` | no | R, M, W, O | Agent that reads the skill. |
| `--scope` `<scope>` | – | `project`, `user` | `project` | no | R, M, W, O | Project of the current folder or the session account. |
| `--dry-run` | – | flag | `false` | no | R, M, W, O | Show the plan without writing anything. |

#### Output

Text: one line per skill with id, state and destination; with `--dry-run`, the line ends with `→` and the fetch command or the planned effect. `data` holds `edition`, `scope`, `agent`, `action`, `dryRun` and `results`, and each result holds `id`, `group`, `source`, `revision`, `manifestHash`, `target`, `status`, `owners`, `changes`, `effect` and `argv`. `effect` is `publish revision` when the skill is `outdated`. `status` is `available` (absent), `installed`, `outdated` (older revision than the catalog), `modified` (copy changed after installation), `external` (copy SetupVibe did not create) or `failed`, with `error` and `code`.

#### Persistent effects

For each `outdated` skill of the agent, fetches and checks the new revision as `install` does, swaps the destination link through an atomic rename and deletes the previous generation. Skills already at the catalog revision stay as they are.

#### Permissions

Run it in the working account: as root, without `--dry-run`, the operation is refused. The fetch needs the edition's mise and the `node` item (`init` and `install node`), plus access to registry.npmjs.org and github.com.

#### Refusals and exit codes

Edition or system without catalog support (WSL, Server, refused architecture): `UNSUPPORTED_SYSTEM` (11). ID outside the catalog or missing mise, Node and npx: `NOT_FOUND` (6). A `modified` or `external` copy at the destination, a `SKILL.md` SHA-256 that differs from the catalog or a relative `CLAUDE_CONFIG_DIR`: `CONFIG` (3), with the copy preserved. Fetch failure or timeout: `NETWORK_OR_API` (5). Root without `--dry-run`: `ROOT` (12). Another run reserved the destination: `LOCKED` (30), with the PID in the `lock` file. A skill named by ID that the agent has not installed: `NOT_FOUND` (6). In a group, one failed skill while the others finish: `PARTIAL` (10). Exit codes `0`, `1`, `2`, `3`, `5`, `6`, `7`, `10`, `11`, `12`, `14`, `30`. See the [exit code table](exit-codes.md).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside the Debian and Ubuntu versions in the inventory, and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

Without `id`, it considers only skills whose receipt names the agent; a `modified` copy in the scope shows as a failure. Destinations: `claude-code` uses `.claude/skills/<id>` in the project and, in the `user` scope, `$CLAUDE_CONFIG_DIR/skills/<id>` when the variable is set or `~/.claude/skills/<id>`. Codex, OpenCode and Antigravity CLI share `.agents/skills/<id>` in the project or in `~`, and the state follows the physical destination.

#### Examples

```bash
{{bin}} skill update   # Codex skills in the project
```

```bash
{{bin}} skill update --dry-run   # revisions that would change
```

```bash
{{bin}} skill update herdrfy --agent claude-code   # one Claude Code skill
```

```bash
{{bin}} skill update promovaweb --scope user   # promovaweb group in the account
```

```bash
{{bin}} skill update --agent opencode --json   # result as JSON
```

### `skill remove`

Remove the skill or group SetupVibe manages from the agent.

#### Syntax

```bash
{{bin}} skill remove <id> [options]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | – | text | – | yes | R, M, W, O | ID of a catalog skill or of the `promovaweb` and `recommended` groups. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--agent` `<agent>` | – | `codex`, `claude-code`, `opencode`, `antigravity-cli` | `codex` | no | R, M, W, O | Agent that reads the skill. |
| `--scope` `<scope>` | – | `project`, `user` | `project` | no | R, M, W, O | Project of the current folder or the session account. |
| `--dry-run` | – | flag | `false` | no | R, M, W, O | Show the plan without writing anything. |

#### Output

Text: one line per skill with id, state and destination; with `--dry-run`, the line ends with `→` and the fetch command or the planned effect. `data` holds `edition`, `scope`, `agent`, `action`, `dryRun` and `results`, and each result holds `id`, `group`, `source`, `revision`, `manifestHash`, `target`, `status`, `owners`, `changes`, `effect` and `argv`. `effect` is `remove agent from receipt` or `remove link and generation`. `status` is `available` (absent), `installed`, `outdated` (older revision than the catalog), `modified` (copy changed after installation), `external` (copy SetupVibe did not create) or `failed`, with `error` and `code`.

#### Persistent effects

When the agent is the only owner, deletes the destination link and the generation in `~/.setupvibe/ecosystem/skills/`. When another agent shares the destination, it only takes the agent out of the receipt.

#### Permissions

Run it in the working account: as root, without `--dry-run`, the operation is refused. It does not use the network.

#### Refusals and exit codes

Edition or system without catalog support (WSL, Server, refused architecture): `UNSUPPORTED_SYSTEM` (11). ID outside the catalog or missing mise, Node and npx: `NOT_FOUND` (6). A `modified` or `external` copy at the destination, a `SKILL.md` SHA-256 that differs from the catalog or a relative `CLAUDE_CONFIG_DIR`: `CONFIG` (3), with the copy preserved. Fetch failure or timeout: `NETWORK_OR_API` (5). Root without `--dry-run`: `ROOT` (12). Another run reserved the destination: `LOCKED` (30), with the PID in the `lock` file. In a group, one failed skill while the others finish: `PARTIAL` (10). Exit codes `0`, `1`, `2`, `3`, `5`, `6`, `7`, `10`, `11`, `12`, `14`, `30`. See the [exit code table](exit-codes.md).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside the Debian and Ubuntu versions in the inventory, and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

A skill the agent does not keep stays unchanged and exits 0. A `modified` or `external` copy stays in place. Destinations: `claude-code` uses `.claude/skills/<id>` in the project and, in the `user` scope, `$CLAUDE_CONFIG_DIR/skills/<id>` when the variable is set or `~/.claude/skills/<id>`. Codex, OpenCode and Antigravity CLI share `.agents/skills/<id>` in the project or in `~`, and the state follows the physical destination.

#### Examples

```bash
{{bin}} skill remove herdrfy   # removes the skill from Codex
```

```bash
{{bin}} skill remove herdrfy --dry-run   # planned effect
```

```bash
{{bin}} skill remove promovaweb --agent claude-code   # Claude Code group
```

```bash
{{bin}} skill remove better-accessibility --scope user   # in the account
```

```bash
{{bin}} skill remove designfy --agent antigravity-cli --json   # result as JSON
```

### `skill vercel`

Internal form of `skill -- <args>`: runs the Vercel skills CLI with the arguments after `--`. It is not shown in the help.

#### Syntax

```bash
{{bin}} skill -- <args>...
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `args` | – | text (repeatable) | – | no | R, M, W, O | Skills CLI arguments, after `--`. |

#### Output

Text: the skills CLI's own output. `data` holds `command`, `exitCode` and, with `--json`, `output` with the captured text.

#### Persistent effects

They depend on the forwarded command. Installation and removal write to the chosen agent's folders, without a SetupVibe receipt.

#### Permissions

Those of the skills CLI and the destination folder. It does not need root.

#### Refusals and exit codes

Edition or system without catalog support: `UNSUPPORTED_SYSTEM` (11). Skills CLI failure: `GENERIC_ERROR` (1). Invalid argument for the binary: `USAGE` (2). Exit codes `0`, `1`, `2`, `11`. See the [exit code table](exit-codes.md).

#### Limits

Uses the `skills` item when it is installed; without it, runs `npx skills@<pinned version>`, which needs the network. Skills installed this way skip the catalog commit and SHA-256 check.

#### Examples

```bash
{{bin}} skill -- list   # installed skills according to the CLI
```

```bash
{{bin}} skill -- --help   # skills CLI help
```

```bash
{{bin}} skill -- list -g   # global skills
```

```bash
{{bin}} skill -- find   # interactive search
```

```bash
{{bin}} skill -- list --help   # help of the CLI list subcommand
```

### `report`

Generate a Markdown machine report with secrets redacted.

#### Syntax

```bash
{{bin}} report [options]
```

#### Arguments and options

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--output` `<file>` | – | text | stdout | no | R, M, W, WS, O, L, S | Write the report to a file. |

#### Output

Text: the Markdown. `data` carries `markdown`. With `--output`,
the text is a confirmation and the file receives the report.

#### Persistent effects

Creates the given file. Does not change the SetupVibe
state.

#### Permissions

Run as a regular user. Does not require a TTY.

#### Refusals and exit codes

Exit codes `0`, `1`, `2`. See the [exit code table](exit-codes.md).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside the Debian and Ubuntu versions in the inventory, and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

The report includes the system, the doctor findings, the items,
the external apps, the last run and the latest log lines, with sensitive
variable values masked. It does not replace the full log when the problem
depends on a detail.

#### Examples

```bash
{{bin}} report --output setupvibe-report.md
```

```bash
{{bin}} report
```

```bash
{{bin}} report --output report.md
```

```bash
{{bin}} report --json
```

```bash
{{bin}} report --output report.md && gh issue create --body-file report.md
```

### `self`

Manage SetupVibe itself.

#### Syntax

```bash
{{bin}} self <subcommand> [options]
```

#### Arguments and options

Only global options apply.

#### Output

Without a subcommand, prints help and exits with 2. `--help` exits with 0.

#### Persistent effects

Displaying help only reads the command tree.

#### Permissions

You can display help as a regular user.

#### Refusals and exit codes

Exit codes `0`, `1`, `2`. See the [exit code table](exit-codes.md).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside the Debian and Ubuntu versions in the inventory, and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

Choose a subcommand (`uninstall`).

#### Examples

```bash
{{bin}} self --help
```

```bash
{{bin}} self uninstall --dry-run
```

```bash
{{bin}} self uninstall --yes
```

```bash
{{bin}} self uninstall --yes --keep-data
```

```bash
{{bin}} self uninstall --items --yes
```

### `self uninstall`

Remove the SetupVibe binary, shell blocks and state files.

#### Syntax

```bash
{{bin}} self uninstall [options]
```

#### Arguments and options

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--items` | – | flag | `false` | no | R, M, W, O, L, S | Also remove the selected items installed in the user's space. |
| `--keep-data` | – | flag | `false` | no | R, M, W, O, L, S | Keep ~/.setupvibe (state, logs and backups). |
| `--yes` | `-y` | flag | `false` | without interactive confirmation when applying | R, M, W, O, L, S | Do not ask for confirmation. |
| `--dry-run` | – | flag | `false` | no | R, M, W, O, L, S | Show what would run without changing anything. |

#### Output

Text: each step and the summary. `data` carries `dryRun` and `steps` in the plan; `log` and `results` in the run.

#### Persistent effects

Removes the shell blocks, the
`/etc/sudoers.d/90-setupvibe-<user>` rule, the binaries found and, without
`--keep-data`, `~/.setupvibe/`. With `--items`, it also removes the selected
items in the user space.

#### Permissions

Uses sudo for the sudo rule and for packages. Without a
terminal, it requires `--yes`.

#### Refusals and exit codes

Exit codes `0`, `1`, `2`, `10`, `13`, `130`. See the [exit code table](exit-codes.md).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside the Debian and Ubuntu versions in the inventory, and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

Backups of your files, Portainer data and SetupVibe 1 leftovers
stay. `--keep-data` preserves state, logs and backups. User-space items leave
only with `--items`.

#### Examples

```bash
{{bin}} self uninstall --dry-run
```

```bash
{{bin}} self uninstall --yes
```

```bash
{{bin}} self uninstall --yes --keep-data
```

```bash
{{bin}} self uninstall --items --yes
```

```bash
{{bin}} self uninstall --yes --json
```

### `ssh`

Manage SSH public key access.

#### Syntax

```bash
{{bin}} ssh <subcommand> [options]
```

#### Arguments and options

Only global options apply.

#### Output

Without a subcommand, prints help and exits with 2. `--help` exits with 0.

#### Persistent effects

Displaying help only reads the command tree.

#### Permissions

You can display help as a regular user.

#### Refusals and exit codes

Exit codes `0`, `1`, `2`. See the [exit code table](exit-codes.md).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside the Debian and Ubuntu versions in the inventory, and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

Choose a subcommand (`copy-id`).

#### Examples

```bash
{{bin}} ssh --help
```

```bash
{{bin}} ssh copy-id deploy@203.0.113.10
```

```bash
{{bin}} ssh copy-id deploy@host --port 2222
```

```bash
{{bin}} ssh copy-id deploy@host --key ~/.ssh/id_ed25519.pub
```

```bash
{{bin}} ssh copy-id deploy@host --json
```

### `ssh copy-id`

Authorize your OpenSSH public key on the target account.

#### Syntax

```bash
{{bin}} ssh copy-id <target> [options]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `target` | – | text | – | yes | R, M, W, O, L, S | user@host or host. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--port` `<port>` | – | text | `22` | no | R, M, W, O, L, S | SSH port; 22 by default. |
| `--key` `<file>` | – | text | `~/.ssh/id_ed25519.pub` / `~/.ssh/id_ecdsa.pub` / `~/.ssh/id_rsa.pub` | no | R, M, W, O, L, S | Public key file; the first of `~/.ssh/id_ed25519.pub`, id_ecdsa.pub, id_rsa.pub by default. |
| `--password-stdin` | – | flag | `false` | no | R, O, L, S | Read the remote password from `stdin` and answer with sshpass. |

#### Output

Text: confirmation with the key file and the destination. `data`
carries `target`, `key` and `exitCode`.

#### Persistent effects

Appends the key to the remote server
`authorized_keys`. Nothing changes on the local machine.

#### Permissions

Needs SSH access to the destination. With
`--password-stdin`, it requires `sshpass` installed. The key travels on stdin,
never on the command line.

#### Refusals and exit codes

Exit codes `0`, `1`, `2`, `6`. See the [exit code table](exit-codes.md).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside the Debian and Ubuntu versions in the inventory, and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

Installs one key per run. It does not create a new key; use
`ssh-keygen -t ed25519`. It changes nothing on the server beyond
`authorized_keys`.

#### Examples

```bash
{{bin}} ssh copy-id deploy@203.0.113.10
```

```bash
{{bin}} ssh copy-id deploy@host --port 2222
```

```bash
{{bin}} ssh copy-id deploy@host --key ~/.ssh/id_ed25519.pub
```

```bash
{{bin}} ssh copy-id deploy@host --json
```

```bash
{{bin}} ssh copy-id --help
```

### `user`

Inspect Linux accounts and manage their privileges.

#### Syntax

```bash
{{bin}} user <subcommand> [options]
```

#### Arguments and options

Only global options apply.

#### Output

Without a subcommand, prints help and exits with 2. `--help` exits with 0.

#### Persistent effects

Displaying help only reads the command tree.

#### Permissions

You can display help as a regular user.

#### Refusals and exit codes

Exit codes `0`, `1`, `2`. See the [exit code table](exit-codes.md).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside the Debian and Ubuntu versions in the inventory, and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

Choose a subcommand (`list`, `create`, `sudo`, `nopasswd`).

#### Examples

```bash
{{bin}} user --help
```

```bash
{{bin}} user list --json
```

```bash
{{bin}} user create dev --dry-run
```

```bash
{{bin}} user sudo dev --dry-run
```

```bash
{{bin}} user nopasswd dev --remove --dry-run
```

### `user list`

List NSS accounts or inspect one by its exact name.

#### Syntax

```bash
{{bin}} user list [name] [options]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | text | all accounts | no | R, O, L, S | Linux account name. |

#### Output

Each row contains name, UID, GID, home and shell. JSON exposes `data.users`. Supply an exact name to read one record in `data.account`, including groups, sudo policy and password status. Protected fields are omitted when unavailable.

#### Persistent effects

This is a read-only query.

#### Permissions

Any user can list accounts.

#### Refusals and exit codes

Exit codes `0`, `1`, `2`, `6`, `11`. See the [exit code table](exit-codes.md).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside the Debian and Ubuntu versions in the inventory, and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

Enumeration uses the NSS sources configured for `getent passwd`.

#### Examples

```bash
{{bin}} user list
```

```bash
{{bin}} user list --json
```

```bash
{{bin}} user list dev
```

```bash
{{bin}} user list dev --json
```

```bash
{{bin}} user list --help
```

### `user create`

Create a Linux account and choose how it can access the machine.

#### Syntax

```bash
{{bin}} user create [name] [options]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | text | prompt in a TTY | outside a prompt | R, O, L, S | Linux account name. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--ssh-key` `<key-or-file>` | – | text | – | no | R, O, L, S | SSH public key or file. |
| `--sudo` | – | flag | `false` | no | R, O, L, S | Grant ordinary sudo. |
| `--nopasswd` | – | flag | `false` | no | R, O, L, S | Grant sudo without a password. |
| `--password-stdin` | – | flag | `false` | no | R, O, L, S | Read the new Linux account password as one line from a pipe. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Show what would run without changing anything. |

#### Output

The preview lists commands. Execution reports step results and the log path.

#### Persistent effects

Creates the account and home directory. The selected options control administrative group membership, the sudo rule and the public key.

#### Permissions

The working account needs sudo to change another account.

#### Refusals and exit codes

Exit codes `0`, `1`, `2`, `10`, `11`, `13`, `130`. See the [exit code table](exit-codes.md).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside the Debian and Ubuntu versions in the inventory, and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

Existing
scripts that expect an administrative account must pass `--sudo`. For an existing account,
use `user sudo`.

A new login requires an unused home directory and no existing SetupVibe sudo rule for its name.

#### Examples

```bash
{{bin}} user create dev --dry-run
```

```bash
{{bin}} user create ana
```

```bash
{{bin}} user create ana --sudo
```

```bash
{{bin}} user create deploy --nopasswd
```

```bash
{{bin}} user create deploy --sudo --ssh-key ~/.ssh/id_ed25519.pub
```

### `user sudo`

Grant sudo privileges to an existing account.

#### Syntax

```bash
{{bin}} user sudo <name> [options]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | text | – | yes | R, O, L, S | Linux account name. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--nopasswd` | – | flag | `false` | no | R, O, L, S | Grant sudo without a password. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Show what would run without changing anything. |

#### Output

Displays the plan or the result of each step.

#### Persistent effects

Adds the user to the administrative group. Ordinary sudo removes SetupVibe’s passwordless
rule. Passwordless sudo installs the rule after validation by `visudo`.

#### Permissions

The working account needs sudo to change another account.

#### Refusals and exit codes

Exit codes `0`, `1`, `2`, `10`, `11`, `13`. See the [exit code table](exit-codes.md).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside the Debian and Ubuntu versions in the inventory, and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

Log in again to refresh session groups. External sudo policies still apply.

#### Examples

```bash
{{bin}} user sudo dev --dry-run
```

```bash
{{bin}} user sudo dev --nopasswd --dry-run
```

```bash
{{bin}} user sudo dev --dry-run --json
```

```bash
{{bin}} user sudo dev
```

```bash
{{bin}} user list dev
```

### `user nopasswd`

Add or remove the SetupVibe passwordless sudo rule.

#### Syntax

```bash
{{bin}} user nopasswd <name> [options]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | text | – | yes | R, O, L, S | Linux account name. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--remove` | – | flag | `false` | no | R, O, L, S | Remove the rule. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Show what would run without changing anything. |

#### Output

Text: each step and, in the run, the log path. `data` carries `user`; in the plan,
`dryRun` and `steps`; in the run, `log` and `results`.

#### Persistent effects

Creates or deletes
`/etc/sudoers.d/90-setupvibe-<name>`. The rule is validated with `visudo -cf`
before it lands.

#### Permissions

Requires root or sudo.

#### Refusals and exit codes

Exit codes `0`, `1`, `2`, `10`, `11`, `13`. See the [exit code table](exit-codes.md).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside the Debian and Ubuntu versions in the inventory, and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

It does not create a user. It only touches the SetupVibe rule;
other rules in `/etc/sudoers.d/` stay intact.

#### Examples

```bash
{{bin}} user nopasswd dev --dry-run
```

```bash
{{bin}} user nopasswd dev --remove --dry-run
```

```bash
{{bin}} user nopasswd dev --dry-run --json
```

```bash
{{bin}} user nopasswd dev --remove
```

```bash
{{bin}} user list dev
```

### `about`

Inspect the version, executable, runtime, platform and credits.

#### Syntax

```bash
{{bin}} about [options]
```

#### Arguments and options

Only global options apply.

#### Output

Text: title, description and the `Binary`, `Project` and `Credits`
tables. `data` carries `bin`, `title`, `version`, `description`, `author`,
`site`, `repository`, `license`, `executable`, `runtime`, `platform`, `system`,
`pid`, `dataDir` and `credits`.

#### Persistent effects

None.

#### Permissions

Run as a regular user.

#### Refusals and exit codes

Exit codes `0`, `1`, `2`. See the [exit code table](exit-codes.md).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside the Debian and Ubuntu versions in the inventory, and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

`system` is a one-line summary; for the details, use `system`. The
`pid` changes on every run.

#### Examples

```bash
{{bin}} about
```

```bash
{{bin}} about --json
```

```bash
{{bin}} about | grep -i credit -A 10
```

```bash
{{bin}} about --json | jq -r '.data.executable'
```

```bash
{{bin}} about --json | jq -r '.data.version'
```

### `config`

Read or change user preferences.

#### Syntax

```bash
{{bin}} config <subcommand> [options]
```

#### Arguments and options

Only global options apply.

#### Output

Without a subcommand, prints help and exits with 2. `--help` exits with 0.

#### Persistent effects

Displaying help only reads the command tree.

#### Permissions

You can display help as a regular user.

#### Refusals and exit codes

Exit codes `0`, `1`, `2`, `3`, `6`, `7`. See the [exit code table](exit-codes.md).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside the Debian and Ubuntu versions in the inventory, and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

Choose a subcommand (`list`, `get`, `set`, `unset`, `path`, `schema`, `export`, `import`).

#### Examples

```bash
{{bin}} config --help
```

```bash
{{bin}} config list
```

```bash
{{bin}} config get tui.initialTab
```

```bash
{{bin}} config set output.format json
```

```bash
{{bin}} config unset telemetry.enabled
```

### `config list`

List effective settings after merging saved values with defaults.

#### Syntax

```bash
{{bin}} config list [options]
```

#### Arguments and options

Only global options apply.

#### Output

Text: the file path and a `key value` table. `data` carries
`file`, `exists` and `values`, an object from key to value.

#### Persistent effects

None. The file is not created.

#### Permissions

None.

#### Refusals and exit codes

Exit codes `0`, `1`, `2`, `3`, `6`, `7`. See the [exit code table](exit-codes.md).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside the Debian and Ubuntu versions in the inventory, and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

The value is the effective one, not only what is in the file.
`exists` tells whether the file has been created.

#### Examples

```bash
{{bin}} config list
```

```bash
{{bin}} config list --json
```

```bash
{{bin}} config list | grep tui
```

```bash
{{bin}} config list --json | jq -r '.data.values["output.format"]'
```

```bash
{{bin}} config list --json | jq '.data.exists'
```

### `config get`

Read one setting.

#### Syntax

```bash
{{bin}} config get <key> [options]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `key` | – | text | – | yes | R, M, W, WS, O, L, S | Key in dot notation, e.g. `output.format`. |

#### Output

Text: the value. Strings come without quotes; numbers, booleans
and objects come as JSON. `data` carries `key` and `value`.

#### Persistent effects

None.

#### Permissions

None.

#### Refusals and exit codes

Exit codes `0`, `1`, `2`, `3`, `6`, `7`. See the [exit code table](exit-codes.md).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside the Debian and Ubuntu versions in the inventory, and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

It returns the effective value, including the default. It does not
tell a stored value from a default; for that, read the file or use
`list --json` with `exists`.

#### Examples

```bash
{{bin}} config get tui.initialTab
```

```bash
{{bin}} config get output.format
```

```bash
{{bin}} config get tui.theme
```

```bash
{{bin}} config get tui.initialTab --json
```

```bash
{{bin}} config get missing.key
echo "$?"
```

### `config set`

Write a value to `settings.json` using the type of the key.

#### Syntax

```bash
{{bin}} config set <key> <value> [options]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `key` | – | text | – | yes | R, M, W, WS, O, L, S | Key in dot notation. |
| `value` | – | text | – | yes | R, M, W, WS, O, L, S | Value as text. Booleans accept true/false, yes/no, 1/0, on/off. |

#### Output

Text: confirmation with the converted value and a warning when the
key is outside the schema. `data` carries `key`, `value`, `file` and
`unknownKey`.

#### Persistent effects

Creates or updates `settings.json`, with mode 0600 and
two-space indentation. A key outside the schema is stored as text.

#### Permissions

None.

#### Refusals and exit codes

Exit codes `0`, `1`, `2`, `3`, `6`, `7`. See the [exit code table](exit-codes.md).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside the Debian and Ubuntu versions in the inventory, and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

It does not validate the effect of the preference on other files.
After changing `shell.agentAliases`, run `shell apply`. `output.format = json`
changes the default format of every command.

#### Examples

```bash
{{bin}} config set output.format json
```

```bash
{{bin}} config set output.colors false
```

```bash
{{bin}} config set shell.agentAliases false
```

```bash
{{bin}} config set tui.theme day
```

```bash
{{bin}} config set my.key value --json
```

### `config unset`

Remove a saved setting to restore its default, if any.

#### Syntax

```bash
{{bin}} config unset <key> [options]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `key` | – | text | – | yes | R, M, W, WS, O, L, S | Key in dot notation. |

#### Output

Text: confirmation or a warning that the key was not stored.
`data` carries `key` and `removed`.

#### Persistent effects

Rewrites `settings.json` only when something was
removed.

#### Permissions

None.

#### Refusals and exit codes

Exit codes `0`, `1`, `2`, `3`, `6`, `7`. See the [exit code table](exit-codes.md).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside the Debian and Ubuntu versions in the inventory, and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

A missing key is not an error: it returns 0 with `removed = false`.
To return to the default, remove the key instead of writing the default value.

#### Examples

```bash
{{bin}} config unset telemetry.enabled
```

```bash
{{bin}} config unset output.format
```

```bash
{{bin}} config unset tui.theme --json
```

```bash
{{bin}} config unset my.key
echo "$?"
```

```bash
{{bin}} config unset shell.agentAliases && {{bin}} shell apply
```

### `config path`

Locate the data directory, settings and vault files.

#### Syntax

```bash
{{bin}} config path [options]
```

#### Arguments and options

Only global options apply.

#### Output

Text: a table with `Directory`, `settings.json`,
`credentials.json` and `master.key`. `data` carries `base`, `settings`,
`credentials` and `masterKey`.

#### Persistent effects

None. It does not create the folder.

#### Permissions

None.

#### Refusals and exit codes

Exit codes `0`, `1`, `2`. See the [exit code table](exit-codes.md).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside the Debian and Ubuntu versions in the inventory, and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

With `SETUPVIBE_HOME`, the paths point to the alternative folder.
All editions use `~/.setupvibe/`.

#### Examples

```bash
{{bin}} config path
```

```bash
{{bin}} config path --json
```

```bash
{{bin}} config path --json | jq -r '.data.settings'
```

```bash
{{bin}} config path --json | jq -r '.data.masterKey'
```

```bash
{{bin}} config path --help
```

### `config schema`

Look up known keys, types and defaults.

#### Syntax

```bash
{{bin}} config schema [options]
```

#### Arguments and options

Only global options apply.

#### Output

Text: a table with key, description, type and default. `data`
carries `keys`, and each key carries `key`, `type`, `default`, `description`
and `values` when it is an enum.

#### Persistent effects

None.

#### Permissions

None.

#### Refusals and exit codes

Exit codes `0`, `1`, `2`. See the [exit code table](exit-codes.md).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside the Debian and Ubuntu versions in the inventory, and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

The schema covers the SetupVibe keys. Derived projects may have
their own keys; those appear in `set` with `unknownKey = true`.

#### Examples

```bash
{{bin}} config schema --json
```

```bash
{{bin}} config schema
```

```bash
{{bin}} config schema | grep -A 1 output.format
```

```bash
{{bin}} config schema --json | jq -r '.data.keys[].key'
```

```bash
{{bin}} config schema | grep enum
```

### `config export`

Export item selection and Git identity as an answers file.

#### Syntax

```bash
{{bin}} config export [file] [options]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `file` | – | text | stdout | no | R, M, W, O, L, S | Output file; stdout when omitted. |

#### Output

Without a file, the JSON of the answers file. With a file, a
confirmation with the item count. `data` carries `schemaVersion`, `edition`,
`user` when present, `git` when present, `profile`, `only` and `timezone` when
present.

#### Persistent effects

Creates the given file. Does not change the machine.

#### Permissions

None.

#### Refusals and exit codes

Exit codes `0`, `1`, `2`. See the [exit code table](exit-codes.md).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside the Debian and Ubuntu versions in the inventory, and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

The file carries no secrets. The `only` list has the ids of the
selection at that moment; apps outside the inventory do not enter. The
`profile` field is `none`; in `auto --config`, that means no profile and the
selection comes from `only`.

#### Examples

```bash
{{bin}} config export setupvibe.json
```

```bash
{{bin}} config export
```

```bash
{{bin}} config export --json
```

```bash
{{bin}} config export | jq -r '.only[]'
```

```bash
{{bin}} config export setupvibe.json && scp setupvibe.json deploy@host:
```

### `config import`

Install items and apply Git identity from an exported file.

#### Syntax

```bash
{{bin}} config import <file> [options]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `file` | – | text | – | yes | R, M, W, O, L, S | Answers file from `config export`. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--dry-run` | – | flag | `false` | no | R, M, W, O, L, S | Show what would run without changing anything. |
| `--confirm-security` | – | flag | `false` | no | R, M, W, O, L, S (effect in S) | Confirm Server firewall, fail2ban and SSH changes on a machine with a graphical session. |

#### Output

Text: each step and, in the run, the log path. `data` carries `dryRun`, `items`,
`skipped`, `log`, `results` and `checks` when a check fails.

#### Persistent effects

Installs the items from the file, writes the Git
identity with `git config --global` and updates `selection.json`.

#### Permissions

Run as the working account. The plan may require sudo for system packages.

#### Refusals and exit codes

Exit codes `0`, `1`, `2`, `3`, `10`, `11`, `13`. See the [exit code table](exit-codes.md).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside the Debian and Ubuntu versions in the inventory, and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

The file must come from `config export`; fields with
`tailscaleAuthKey`, `ghToken`, `token` or `swarmToken` are refused. Apps
installed with `--external` do not enter the import.

#### Examples

```bash
{{bin}} config import setupvibe.json --dry-run
```

```bash
{{bin}} config import setupvibe.json
```

```bash
{{bin}} config import setupvibe.json --json
```

```bash
{{bin}} config import setupvibe.json 2>/dev/null
echo "$?"
```

```bash
{{bin}} config import setupvibe.json && {{bin}} check
```

### `credentials`

Manage secrets in the local AES-256-GCM vault.

#### Syntax

```bash
{{bin}} credentials <subcommand> [options]
```

#### Arguments and options

Only global options apply.

#### Output

Without a subcommand, prints help and exits with 2. `--help` exits with 0.

#### Persistent effects

Displaying help only reads the command tree.

#### Permissions

You can display help as a regular user.

#### Refusals and exit codes

Exit codes `0`, `1`, `2`, `4`, `6`, `7`, `130`. See the [exit code table](exit-codes.md).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside the Debian and Ubuntu versions in the inventory, and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

Choose a subcommand (`set`, `get`, `list`, `remove`, `status`, `clear`, `rotate-key`).

#### Examples

```bash
{{bin}} credentials --help
```

```bash
{{bin}} credentials set openai.api_key
```

```bash
{{bin}} credentials get openai.api_key
```

```bash
{{bin}} credentials list --json
```

```bash
{{bin}} credentials remove github.token
```

### `credentials set`

Save or replace a credential read from the terminal or stdin.

#### Syntax

```bash
{{bin}} credentials set <name> [options]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | text | – | yes | R, M, W, WS, O, L, S | Credential identifier: lower-case letters, digits, dot, hyphen and underscore (e.g. openai.api_key). |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--stdin` | – | flag | `false` | no | R, M, W, WS, O, L, S | Force reading the value from the first `stdin` line, even on an interactive terminal. |

#### Output

Text: confirmation with the vault path. `data` carries `name`,
`file` and `saved`.

#### Persistent effects

Creates or updates `credentials.json`. Creates
`master.key` with mode 0600 on the first write, when there is no key in the
environment.

#### Permissions

Requires a terminal to type without echo; without a terminal
or with `--stdin`, it reads the first stdin line.

#### Refusals and exit codes

Exit codes `0`, `1`, `2`, `3`, `4`, `6`, `7`, `130`. See the [exit code table](exit-codes.md).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside the Debian and Ubuntu versions in the inventory, and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

It does not accept the value as an argument, to keep the secret out
of the history and the process list. One credential per run. The value is
stored as text and encrypted in the file.

#### Examples

```bash
{{bin}} credentials set openai.api_key
```

```bash
{{bin}} credentials set openai.api_key --json
```

```bash
{{bin}} credentials set --help
```

```bash
{{bin}} credentials set openai.api_key --no-color
```

```bash
{{bin}} credentials set --help --json
```

### `credentials get`

Read a masked credential or request its full value.

#### Syntax

```bash
{{bin}} credentials get <name> [options]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | text | – | yes | R, M, W, WS, O, L, S | Credential identifier. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--reveal` | – | flag | `false` | no | R, M, W, WS, O, L, S | Print the value in clear. In `--json` the field becomes `value`. |

#### Output

Without `--reveal`, text with the mask and `data` with `name`,
`masked` and `length`. With `--reveal`, text with the value and `data` with
`name` and `value`.

#### Persistent effects

None.

#### Permissions

None, but the full value appears in the terminal and in the
output history.

#### Refusals and exit codes

Exit codes `0`, `1`, `2`, `4`, `6`, `7`, `130`. See the [exit code table](exit-codes.md).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside the Debian and Ubuntu versions in the inventory, and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

The mask shows a few characters. `--reveal` in an agent writes the
secret to the session log; prefer consuming the value directly in the command
that needs it. There is no option to copy it to the clipboard.

#### Examples

```bash
{{bin}} credentials get openai.api_key
```

```bash
{{bin}} credentials get openai.api_key --reveal
```

```bash
{{bin}} credentials get openai.api_key --json
```

```bash
{{bin}} credentials get missing.credential
echo "$?"
```

```bash
{{bin}} credentials get --help
```

### `credentials list`

List names stored in the vault.

#### Syntax

```bash
{{bin}} credentials list [options]
```

#### Arguments and options

Only global options apply.

#### Output

Text: one name per line, or the empty vault notice. `data` carries
`count` and `names`.

#### Persistent effects

None.

#### Permissions

None.

#### Refusals and exit codes

Exit codes `0`, `1`, `2`, `4`, `6`, `7`, `130`. See the [exit code table](exit-codes.md).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside the Debian and Ubuntu versions in the inventory, and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

It lists names only. To learn the key source, use `status`. A
missing vault returns an empty list and code 0.

#### Examples

```bash
{{bin}} credentials list --json
```

```bash
{{bin}} credentials list
```

```bash
{{bin}} credentials list | wc -l
```

```bash
{{bin}} credentials list --json | jq -r '.data.names[]'
```

```bash
{{bin}} credentials list --help
```

### `credentials remove`

Remove one credential by name.

#### Syntax

```bash
{{bin}} credentials remove <name> [options]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | text | – | yes | R, M, W, WS, O, L, S | Credential identifier. |

#### Output

Text: confirmation or a warning that the credential did not exist.
`data` carries `name` and `removed`.

#### Persistent effects

Rewrites `credentials.json` without the credential.

#### Permissions

None beyond writing to the vault.

#### Refusals and exit codes

Exit codes `0`, `1`, `2`, `3`, `4`, `6`, `7`, `130`. See the [exit code table](exit-codes.md).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside the Debian and Ubuntu versions in the inventory, and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

A missing name is not an error: it returns 0 with
`removed = false`. The master key is not changed.

#### Examples

```bash
{{bin}} credentials remove github.token
```

```bash
{{bin}} credentials remove github.token --json
```

```bash
{{bin}} credentials remove old.key
echo "$?"
```

```bash
{{bin}} credentials remove github.token && {{bin}} credentials list
```

```bash
{{bin}} credentials remove github.token 2>/dev/null || true
```

### `credentials status`

Inspect the vault path, master key source and credential count.

#### Syntax

```bash
{{bin}} credentials status [options]
```

#### Arguments and options

Only global options apply.

#### Output

Text: a table with `File`, `Cipher`, `Master key` and
`Credentials`, followed by the names. `data` carries `file`, `exists`,
`masterKeySource`, `count`, `names`, `masterKeyVariable` and `algorithm`.

#### Persistent effects

None.

#### Permissions

None.

#### Refusals and exit codes

Exit codes `0`, `1`, `2`. See the [exit code table](exit-codes.md).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside the Debian and Ubuntu versions in the inventory, and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

`masterKeySource` is `env`, `file` or `none`. The status does not
decrypt the values; it only tries to read the names.

#### Examples

```bash
{{bin}} credentials status
```

```bash
{{bin}} credentials status --json
```

```bash
{{bin}} credentials status | grep Master
```

```bash
{{bin}} credentials status --json | jq -r '.data.masterKeySource'
```

```bash
{{bin}} credentials status --json | jq '.data.count'
```

### `credentials clear`

Delete the vault. The master key remains on disk.

#### Syntax

```bash
{{bin}} credentials clear [options]
```

#### Arguments and options

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--yes` | `-y` | flag | `false` | without interactive confirmation | R, M, W, WS, O, L, S | Skip the confirmation. |

#### Output

Text: confirmation or a warning that there was no vault. `data`
carries `file` and `deleted`.

#### Persistent effects

Deletes the encrypted vault. The master key and the
other files stay.

#### Permissions

In a terminal, it asks for confirmation. Without a terminal
and without `--yes`, it treats the answer as negative.

#### Refusals and exit codes

Exit codes `0`, `1`, `2`, `4`, `6`, `7`, `130`. See the [exit code table](exit-codes.md).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside the Debian and Ubuntu versions in the inventory, and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

It does not delete `master.key`, so a new vault uses the same key.
To change the key, use `rotate-key`. Deleted values cannot be recovered.

#### Examples

```bash
{{bin}} credentials clear --help
```

```bash
{{bin}} credentials clear
```

```bash
{{bin}} credentials clear --yes
```

```bash
{{bin}} credentials clear --yes --json
```

```bash
{{bin}} credentials clear --yes && {{bin}} credentials status
```

### `credentials rotate-key`

Re-encrypt the vault with a new master key.

#### Syntax

```bash
{{bin}} credentials rotate-key [options]
```

#### Arguments and options

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--from-env` | – | flag | `false` | no | R, M, W, WS, O, L, S | Use `SETUPVIBE_MASTER_KEY` (64 hex characters) as the new key; read the current key from `master.key`. |

#### Output

Text: confirmation. `data` carries `rotated` and `source` (`env`
or `file`).

#### Persistent effects

Replaces `master.key` and re-encrypts
`credentials.json`. With `--from-env`, the current key is read from
`master.key` and the new one comes from the variable.

#### Permissions

None beyond writing to the vault.

#### Refusals and exit codes

Exit codes `0`, `1`, `2`, `4`, `6`, `7`, `130`. See the [exit code table](exit-codes.md).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside the Debian and Ubuntu versions in the inventory, and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

The variable must have 64 hexadecimal characters. Without
`--from-env`, the new key is random and the old variable must be removed from
the shell. On failure, the original vault is preserved.

#### Examples

```bash
{{bin}} credentials rotate-key --help
```

```bash
{{bin}} credentials rotate-key
```

```bash
{{bin}} credentials rotate-key --from-env
```

```bash
{{bin}} credentials rotate-key && unset SETUPVIBE_MASTER_KEY
```

```bash
{{bin}} credentials rotate-key 2>/dev/null
echo "$?"
```

### `mcp`

Start the stdio MCP server or inspect the agent catalog.

#### Syntax

```bash
{{bin}} mcp [options]
```

#### Arguments and options

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--list` | – | flag | `false` | no | R, M, W, WS, O, L, S | Instead of starting the server, list registered tools, resources and prompts and exit. |

#### Output

With `--list`, text with `Tools`, `Resources` and `Prompts`, and
`data` with `name`, `version`, `tools`, `resources` and `prompts`. Without
`--list`, the process speaks JSON-RPC on stdin and stdout until the client
closes, and the final envelope carries `data = { "closed": true }`.

#### Persistent effects

None. The server only reads state and runs tools when
the client asks.

#### Permissions

The same as the binary. Tools that install or remove items
use sudo and require init, as in the CLI.

#### Refusals and exit codes

Exit codes `0`, `1`, `2`, `9`. See the [exit code table](exit-codes.md).

#### Limits

Nothing but JSON-RPC may go to stdout; diagnostics go to stderr.
The client configures `{ "command": "setupvibe", "args": ["mcp"] }`. No tool
returns a credential value.

#### Examples

```bash
{{bin}} mcp
```

```bash
{{bin}} mcp --list
```

```bash
{{bin}} mcp --list --json
```

```bash
{{bin}} mcp install --dry-run
```

```bash
{{bin}} mcp --help
```

### `mcp install`

Register the MCP server with detected Claude Code, Codex and OpenCode clients.

#### Syntax

```bash
{{bin}} mcp install [options]
```

#### Arguments and options

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--dry-run` | – | flag | `false` | no | R, M, W, WS, O, L, S | Show what would run without changing anything. |

#### Output

Text: each configured agent, the skipped ones and the log path.
`data` carries `dryRun`, `skipped` and `steps` in the plan; `log` and `results` in the run.

#### Persistent effects

In Claude Code, `claude mcp add --scope user`. In
Codex, `codex mcp add`. In OpenCode, the `mcp.setupvibe` block in
`~/.config/opencode/opencode.json`, with a backup at `.setupvibe.bak` before
the first change. The rest of the file is preserved.

The registered command is this executable followed by the active edition and `mcp`, such as `setupvibe remote mcp`, so the agent uses this edition even without a saved edition.

#### Permissions

None beyond writing to the agent files. Does not require a
TTY.

#### Refusals and exit codes

Exit codes `0`, `1`, `2`, `10`. See the [exit code table](exit-codes.md).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside the Debian and Ubuntu versions in the inventory, and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

An agent that is not installed is skipped, and the text says
which. Running it again does not change what is already configured. It does
not install the agents; use `install` for that.

#### Examples

```bash
{{bin}} mcp install --dry-run
```

```bash
{{bin}} mcp install
```

```bash
{{bin}} mcp install --json
```

```bash
{{bin}} mcp install 2>&1 | grep not
```

```bash
{{bin}} mcp install && claude mcp get setupvibe
```

### `docs`

Read the embedded documentation or one topic in your chosen language.

#### Syntax

```bash
{{bin}} docs [topic] [options]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `topic` | – | `cli`, `tui`, `mcp`, `config`, `exit-codes`, `troubleshooting`, `migration`, `inventory`, `reference` | all | no | R, M, W, WS, O, L, S | Desired section. |

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--lang` `<language>` | – | `pt-BR`, `en` | `SETUPVIBE_LANG` / locale | no | R, M, W, WS, O, L, S | Documentation language; follows `SETUPVIBE_LANG`, then LANG. |

Topics: `cli`, `tui`, `mcp`, `config`, `exit-codes`, `troubleshooting`, `migration`, `inventory`, `reference`.

#### Output

Text: the Markdown. `data` carries `topic` (`all` without an
argument) and `markdown`.

#### Persistent effects

None.

#### Permissions

Run as a regular user.

#### Refusals and exit codes

Exit codes `0`, `1`, `2`. See the [exit code table](exit-codes.md).

#### Limits

Every topic works in `--skill`, in `docs` and in the MCP `skill` tool. `troubleshooting` brings the
diagnostics guide and `migration` the SetupVibe 1 migration guide. `inventory`
generates the list from the embedded inventory. `reference` brings only the
registry reference, with commands, arguments, options and exit codes. The
embedded text matches the binary version.

#### Examples

```bash
{{bin}} docs inventory
```

```bash
{{bin}} docs cli --lang en
```

```bash
{{bin}} docs tui --lang pt-BR
```

```bash
{{bin}} docs migration
```

```bash
{{bin}} docs reference
```

### `doctor`

Inspect the runtime, state, selected items and files left by the previous version.

#### Syntax

```bash
{{bin}} doctor [options]
```

#### Arguments and options

##### Options

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--fix` | – | flag | `false` | no | R, M, W, O, L, S | Apply the safe fixes (folders, shell block) and list the ones that need a decision. |
| `--repair-windows` | – | flag | `false` | no | R, W, O, L, S | Accepted by the parser. No system changes on Remote. Applying the repair on Linux exits with code 11. With `--dry-run`, the command only prints the Windows repair plan. |
| `--dry-run` | – | flag | `false` | no | R, M, W, O, L, S | Preview the selected repair without applying it. |

#### Output

The result reports runtime and item checks, a stopped daemon, pending pairing and pending tailnet approval.

#### Persistent effects

The default operation reads state. With `--fix`, it adjusts permissions and reapplies components it can repair.

#### Permissions

Run as the working account to inspect its environment.

#### Refusals and exit codes

Exit codes `0`, `1`, `2`, `3`, `10`, `11`. See the [exit code table](exit-codes.md).

Before running, the startup check refuses with `UNSUPPORTED_SYSTEM` (11) outside the Debian and Ubuntu versions in the inventory, and with `ROOT` (12) when the process runs as root. `--help` skips this check.

#### Limits

Use `doctor --fix --dry-run` to review the repair steps. In JSON, `data.steps` lists the planned actions.

#### Examples

```bash
{{bin}} doctor
```

```bash
{{bin}} doctor --json
```

```bash
{{bin}} doctor --fix
```

```bash
{{bin}} doctor --help
```

```bash
{{bin}} report --output setupvibe-report.md
```

### `completion`

Generate the completion script for your shell.

#### Syntax

```bash
{{bin}} completion <shell> [options]
```

#### Arguments and options

##### Positional arguments

| Name | Alias | Type / values | Default | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `shell` | – | `bash`, `zsh`, `fish`, `powershell` | – | yes | R, M, W, WS, O, L, S | Shell to generate completion for: bash, zsh, fish or powershell. |

#### Output

Text: the script. `data` carries `shell` and `script`.

#### Persistent effects

None. The script enters the shell only when you load
it or add the line to the startup file.

#### Permissions

Run as a regular user.

#### Refusals and exit codes

Exit codes `0`, `1`, `2`. See the [exit code table](exit-codes.md).

#### Limits

The script covers commands, subcommands, local and global options
and enum values from the registry. A person who changes version must generate
the script again. Zsh uses `compdef` and `compadd`, without `bashcompinit`.

#### Examples

```bash
{{bin}} completion bash
```

```bash
{{bin}} completion zsh
```

```bash
{{bin}} completion fish
```

```bash
{{bin}} completion bash > setupvibe.bash
```

```bash
{{bin}} completion --help
```
