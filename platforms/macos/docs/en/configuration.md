# Configuration and credentials

Everything `{{bin}}` persists lives in `~/.setupvibe/`, in the macOS session account. The folder is created with mode 0700 and the data files with 0600. The editions share the folder and the `SETUPVIBE_` prefix; on a Mac that used another edition before, the state stays valid.

## Files in `~/.setupvibe/`

| Path | What it holds | Who writes it |
| --- | --- | --- |
| `settings.json` | plain-text preferences, with keys in dot notation | `config set`, `config unset` and the TUI when you switch language, mode or color theme |
| `credentials.json` | AES-256-GCM envelope with the secrets | `credentials set`, `remove`, `clear` and `rotate-key` |
| `master.key` | 32 bytes in hexadecimal, created on the first vault write | `credentials set` and `credentials rotate-key` |
| `edition.json` | edition saved for the account | `setupvibe edition set macos` and the TUI edition menu |
| `config.json` | edition, system, account, `init` record, `nativeHost` findings, Git identity, channel and `network` | `init`, `doctor --fix`, `auto` and `migrate` |
| `selection.json` | chosen items, installed version, status and origin (installed or adopted) | `init`, `install`, `remove`, `update`, `auto`, `check` and `doctor` |
| `external.json` | mise tools outside the inventory | `install --external` and `remove --external` |
| `last-run.json` | result of the last `auto`, step by step | `auto` |
| `run.lock` | PID of the run that is changing the machine | `init`, `doctor --fix`, `auto` and `skill` |
| `logs/` | one NDJSON event per line, with secrets masked | every command that runs a plan |
| `backups/` | copy of one of your files before the first change | `shell apply`, `migrate` and `edition set` |
| `state/update-check.json` | six-hour cache of the version check | `system`, `upgrade` and the version notice |
| `shell/` | `aliases.sh`, `aliases-agents.sh`, `tmux.conf` and `starship.toml` loaded by `~/.zshrc` | `shell apply` |

Outside `~/.setupvibe/`, `init` writes marked blocks in `~/.zshenv` and `~/.zshrc` (or in `$ZDOTDIR`), creates `~/.local/bin/mise` and, with `--allow-elevation`, leaves Homebrew in `/opt/homebrew` (Apple Silicon) or `/usr/local` (Intel).

### `config.json`

| Field | Content |
| --- | --- |
| `edition` | `macos` after the `init` of this edition |
| `system` | `macos` |
| `user` | the session account |
| `init` | `done`, `at`, `version`, `system` and `prerequisites` |
| `nativeHost` | `target` (host, account, architecture and home) and the `findings` of the last `init` or `doctor --fix` |
| `git` | `name` and `email` written when global Git was empty |
| `channel` | channel read by `upgrade`: `stable` or `beta`; only changes by editing the file |
| `network` | fixed `caFile` and `cacheDir` for this machine |
| `migratedFromV1` | date and source edition written by `migrate` |

```json
{ "network": { "caFile": "/Library/Certificates/corp.pem", "cacheDir": "/Users/Shared/setupvibe-cache" } }
```

## `settings.json`

A key outside the schema is accepted as text.

| Key | Type | Default | Accepted values | Effect |
| --- | --- | --- | --- | --- |
| `output.format` | enum | `text` | `text`, `json` | default output format when `--json` is not passed |
| `output.colors` | boolean | `true` | `true`, `false` | ANSI colors in text; `NO_COLOR` always turns them off |
| `tui.initialTab` | enum | `overview` | `overview`, `inventory`, `user`, `doctor`, `logs`, `tailscale`, `machine`, `about`, `wsl`, `qemu`, `proxmox`, `ansible`, `machines`, `docker`, `service` | module opened when the TUI starts; `wsl`, `qemu`, `proxmox`, `machines`, `docker` and `service` open Home on macOS; `--tab` wins |
| `tui.language` | enum | `pt-BR` | `pt-BR`, `en` | TUI language; `L` and the `PT · EN` selector write here |
| `tui.icons` | boolean | `true` | `true`, `false` | Nerd Font icons; `false` switches to common symbols |
| `tui.mouse` | boolean | `true` | `true`, `false` | mouse clicks and wheel in the TUI |
| `tui.theme` | enum | `night` | `night`, `day`, `terminal` | TUI brightness mode, independent from `tui.palette`; `T` writes here |
| `tui.palette` | enum | `marinho` | `marinho`, `petroleo`, `marca`, `monocromo`, `ambar`, `fosforo`, `floresta`, `oceano`, `ameixa`, `vinho`, `cobre`, `promovaweb`, `tokyonight`, `indigo`, `ametista`, `carmim`, `brasa`, `farol`, `fucsia`, `jade`, `linho` | machine truecolor theme in the TUI, independent from `tui.theme`; `marinho` is the default and `petroleo` preserves the previous theme |
| `shell.agentAliases` | boolean | `true` | `true`, `false` | writes `cco`, `cxo`, `oco`, `cx` and `oc`, which open the agents without confirmation; run `{{bin}} shell apply` afterwards |
| `omarchy.exposePhp` | boolean | `true` | `true`, `false` | acts only in the Omarchy edition, where it links `php`, `composer` and `laravel` into `~/.local/bin`; no effect in this edition |
| `service.host` | string | `0.0.0.0` | IP address or host name | address of `service run`; `127.0.0.1` keeps the service local, with no TLS of its own. Used only by the Remote, Omarchy, Linux and Server editions. |
| `service.port` | number | `7373` | 1 to 65535 | TCP port of `service run`; a value outside the range exits with `CONFIG` (3). Used only by the Remote, Omarchy, Linux and Server editions. |
| `service.directories` | string | `""` (empty) | absolute paths separated by commas | folders whose size the service measures every 10 minutes; a relative path exits with `CONFIG` (3). Used only by the Remote, Omarchy, Linux and Server editions. |
| `service.docker_logs_max_mb` | number | `500` | integer from 1 | total disk space, in MB, of the saved Docker log history of all sources; past it, the oldest days are deleted first; a value below 1 exits with `CONFIG` (3). Used only by the Remote, Omarchy, Linux and Server editions. |
| `docker.stackSearchPaths` | string | `~/stacks*,~/stacks-internos,/opt/stacks,/srv,~` | absolute or `~` paths separated by commas | directories or `~/` patterns scanned (up to depth 3) by `docker stack candidates`; a relative path exits with `CONFIG` (3). Used only by the Remote, Omarchy, Linux and Server editions. |
| `telemetry.enabled` | boolean | `false` | `true`, `false` | reserved; the binary sends nothing |

For booleans, `config set` accepts `true`/`false`, `yes`/`no`, `1`/`0` and `on`/`off`. For enums, only a listed value. Any other text exits with `CONFIG` (3).

### `config set` examples

```bash
{{bin}} config set output.format json        # scripts that already read JSON
{{bin}} config set tui.theme day             # terminal with a light background
{{bin}} config set tui.palette petroleo      # picks one of the 21 machine color themes
{{bin}} config set tui.mouse false           # keyboard only
{{bin}} config set shell.agentAliases false  # no aliases that skip confirmation
{{bin}} config set output.colors off         # output without ANSI in a pipe
```

### `config get` examples

```bash
{{bin}} config get tui.language              # pt-BR
{{bin}} config get tui.initialTab --json     # key and value as JSON
{{bin}} config get output.format             # text when it was never written
{{bin}} config get shell.agentAliases        # true
{{bin}} config get editor.preferred          # exits with 3 when the key does not exist
```

### `config unset` examples

```bash
{{bin}} config unset output.format           # back to text
{{bin}} config unset tui.theme               # back to night
{{bin}} config unset telemetry.enabled       # back to false
{{bin}} config unset shell.agentAliases      # the aliases are on again
{{bin}} config unset editor.preferred --json # removed: false, exits with 0
```

### The other subcommands

| Subcommand | What it does |
| --- | --- |
| `config list` | lists each key with its effective value |
| `config path` | shows the data folder and the files |
| `config schema` | lists the keys with type, default and description |
| `config export [file]` | writes the selection and the Git identity as an answers file |
| `config import <file>` | installs the items and the identity from an exported file |

The MCP exposes `config_list` and `config_get` for reading; no tool writes `settings.json`.

## `credentials.json`

The file holds the `{ version, algorithm, iv, tag, data }` envelope, with `data` encrypted. Names follow `[a-z0-9][a-z0-9_.-]{0,63}`, such as `tailscale.authkey`. The master key comes from `SETUPVIBE_MASTER_KEY` (64 hex characters) or, without it, from `master.key`. The macOS Keychain is not used.

```bash
{{bin}} credentials set tailscale.authkey             # asks for the value without echo
{{bin}} credentials get tailscale.authkey             # masked value
{{bin}} credentials status --json                     # file, key source and names
```

The encryption protects against casual reading and backup copies, such as Time Machine. Anyone using the same account can read `master.key`. For a step up, inject `SETUPVIBE_MASTER_KEY` from a secret manager and do not write `master.key`.

## Environment variables

### Data, language and interface

| Variable | Effect |
| --- | --- |
| `SETUPVIBE_HOME` | replaces `~/.setupvibe/` with another folder |
| `SETUPVIBE_LANG` | pins the language to `pt-BR` or `en` in the TUI and `--skill` |
| `SETUPVIBE_ICONS` | `0` replaces the Nerd Font icons with common symbols |
| `NO_COLOR` | any value turns colors off |

### Network and cache

| Variable | Effect |
| --- | --- |
| `SETUPVIBE_CA_FILE` | corporate CA PEM bundle, exported to `NODE_EXTRA_CA_CERTS`, `SSL_CERT_FILE`, `CURL_CA_BUNDLE` and `GIT_SSL_CAINFO` |
| `SETUPVIBE_CACHE_DIR` | single download folder, exported to `MISE_CACHE_DIR`, `npm_config_cache`, `UV_CACHE_DIR` and `HOMEBREW_CACHE` |
| `SETUPVIBE_VERBOSE` | `1` shows the full output of each command, same as `--verbose` |
| `SETUPVIBE_SUDO_FD` | internal to the web service of the `remote`, `linux` and `omarchy` editions (spec 0036): number of the inherited descriptor that carries the sudo password typed in the web; the binary reads it once, closes it and removes the variable, which never carries the password; only 3 or higher is accepted; do not set it by hand |
| `SETUPVIBE_OPERATION_ACTOR` | internal to the web service and MCP to record the actor of Ansible executions in history (`session`, `key:<prefix>` or `mcp`; defaults to `cli` outside the service); do not set it by hand |

### Credential vault

| Variable | Effect |
| --- | --- |
| `SETUPVIBE_MASTER_KEY` | vault master key; when set, `master.key` is ignored and `credentials rotate-key --from-env` uses it as the new key |

### Installer

`install.sh` reads these variables before downloading the binary. On a Mac, it refuses the macOS edition below version 12, removes the quarantine attribute from the binary and checks `SHA256SUMS` (and the signature, with cosign installed).

| Variable | Effect |
| --- | --- |
| `SETUPVIBE_EDITION` | edition passed to the binary; the first argument wins |
| `SETUPVIBE_CHANNEL` | channel: `stable` (default) or `beta` |
| `SETUPVIBE_VERSION` | exact version to download |
| `SETUPVIBE_INSTALL_DIR` | binary folder; default `~/.local/bin`, or `/usr/local/bin` as root |
| `SETUPVIBE_INSTALL_DRY_RUN` | `1` prints version, URLs and destination and exits without downloading |
| `SETUPVIBE_OS_RELEASE` | read by `install.sh`: path of another `os-release` file used instead of `/etc/os-release`, for installer tests; on the Arch family (Arch, CachyOS, EndeavourOS, Manjaro, BigLinux, Garuda) and on Bluefin, Aurora and Bazzite the installer accepts only the `linux` edition |

```bash
curl --proto '=https' --tlsv1.2 -fsSL https://raw.githubusercontent.com/promovaweb/setupvibe/v2/install.sh | sh -s -- macos
```

### `auto` answers

They apply when the matching option is not passed.

| Variable | Answer | On macOS |
| --- | --- | --- |
| `SETUPVIBE_GIT_NAME`, `SETUPVIBE_GIT_EMAIL` | Git identity | applied |
| `SETUPVIBE_PROFILE` | inventory profile (`essencial` or `remoto`) | applied |
| `SETUPVIBE_ONLY`, `SETUPVIBE_EXCLUDE` | IDs to add or drop, comma-separated | applied |
| `SETUPVIBE_TAILSCALE_SSH` | `1` turns on Tailscale SSH when joining the tailnet | applied |
| `SETUPVIBE_REBOOT` | `1` restarts and resumes | no effect: the restart request is not detected on a Mac |
| `SETUPVIBE_USER`, `SETUPVIBE_SSH_KEY` | account and key of the phase started by root | no effect: root is refused |
| `SETUPVIBE_KEEP_NOPASSWD` | keeps the sudo rule of the root phase | no effect |
| `SETUPVIBE_TIMEZONE` | time zone of the security module | no effect |
| `SETUPVIBE_PM2_AUTOSTART` | PM2 at boot through systemd | no effect |
| `SETUPVIBE_SWARM_MANAGER`, `SETUPVIBE_SWARM_TOKEN`, `SETUPVIBE_SWARM_ADVERTISE_ADDR`, `SETUPVIBE_SWARM_ENCRYPTED` | Docker Swarm of the Server edition | no effect |
| `TAILSCALE_AUTHKEY` | Tailscale auth key; the log masks it | applied |

### Internal

| Variable | Who reads it |
| --- | --- |
| `SETUPVIBE_AUTO_CREATED_NOPASSWD` | the second `auto` process started by the root phase, which does not run on macOS |
| `HOME`, `USER`, `SHELL`, `PATH` | folder, account, shell and command lookup |
| `ZDOTDIR` | Zsh files folder used by the `init` blocks |

## Network and cache

The order is the option, then the variable, then the `network` block of `config.json`.

```bash
{{bin}} auto --ca-file /Library/Certificates/corp.pem --cache-dir /Users/Shared/setupvibe-cache
{{bin}} install node --verbose
```

## Limits

The effect of proxy and CA on graphical installers (Command Line Tools through `softwareupdate`, the Tailscale cask) depends on the macOS network settings and is only confirmed on a real machine.
