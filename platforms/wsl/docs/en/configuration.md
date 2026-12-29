# Configuration and credentials

The WSL edition keeps what it persists in `~/.setupvibe/`, which on Windows is `%USERPROFILE%\.setupvibe`. The folder is created with 0700 and data files are written with 0600. Editions share the data folder and the `SETUPVIBE_` prefix; for the same user, the Windows and WSL editions read the same `settings.json`.

## Files in `~/.setupvibe/`

| Path | What it holds | Who writes it |
| --- | --- | --- |
| `settings.json` | plain-text preferences, with dot-notation keys | `config set`, `config unset` and the TUI when you change language, mode, color theme, mouse or icons |
| `credentials.json` | AES-256-GCM envelope with the secrets | `credentials set`, `credentials remove`, `credentials clear` and `credentials rotate-key` |
| `master.key` | 32 bytes in hex, created on the first vault write | `credentials set` and `credentials rotate-key` |
| `edition.json` | edition saved for the current user | `setupvibe edition set` and the TUI edition menu |
| `virtualization/wsl/<GUID>.json` | receipt of each managed distribution: `distro`, `distroVersion`, `user`, `version`, `arch`, `sha256`, `signature`, `binary`, `provisionedAt` and `imported` | `init`, `distro install`, `distro provision` and `distro import`; `distro remove` deletes it |
| `virtualization/wsl/lock.sqlite` | exclusive lock of the operations that change WSL | `init` and the `distro` subcommands that write |
| `logs/<date>-<command>.log` | one NDJSON event per line, with secrets masked | `mcp install` |
| `state/update-check.json` | six-hour cache of the version check | `system` and `upgrade` |

The receipt `<GUID>` is the identifier of the distribution registration in `HKCU:\Software\Microsoft\Windows\CurrentVersion\Lxss`. The distribution files (the virtual disk) stay with WSL, not in this folder.

## `settings.json`

| Key | Type | Default | Accepted values | Effect in WSL |
| --- | --- | --- | --- | --- |
| `output.format` | `enum` | `text` | `text`, `json` | default output format; `json` equals `--json` on every command |
| `output.colors` | `boolean` | `true` | `true`, `false` | ANSI colors in the text output |
| `tui.initialTab` | `enum` | `overview` | `overview`, `logs`, `tailscale`, `machine`, `about`, `wsl`, `ansible` | module the TUI opens; in this edition, `config set` refuses `inventory`, `user`, `doctor`, `qemu`, `proxmox`, `machines`, `docker` and `service` with `CONFIG` (3) |
| `tui.language` | `enum` | `pt-BR` | `pt-BR`, `en` | TUI language, when `SETUPVIBE_LANG` is not set |
| `tui.icons` | `boolean` | `true` | `true`, `false` | Nerd Font icons in the TUI |
| `tui.mouse` | `boolean` | `true` | `true`, `false` | mouse clicks and scrolling in the TUI |
| `shell.agentAliases` | `boolean` | `true` | `true`, `false` | no effect on the host: the WSL edition writes no shell configuration; it applies to Remote inside the distribution |
| `omarchy.exposePhp` | `boolean` | `true` | `true`, `false` | acts only in the Omarchy edition, where it links `php`, `composer` and `laravel` into `~/.local/bin`; no effect in this edition |
| `tui.theme` | `enum` | `night` | `night`, `day`, `terminal` | TUI brightness mode, independent from `tui.palette` |
| `tui.palette` | `enum` | `marinho` | `marinho`, `petroleo`, `marca`, `monocromo`, `ambar`, `fosforo`, `floresta`, `oceano`, `ameixa`, `vinho`, `cobre`, `promovaweb`, `tokyonight`, `indigo`, `ametista`, `carmim`, `brasa`, `farol`, `fucsia`, `jade`, `linho` | machine truecolor theme in the TUI, independent from `tui.theme`; `marinho` is the default and `petroleo` preserves the previous theme |
| `service.host` | `string` | `0.0.0.0` | IP address or host name | address of `service run`; `127.0.0.1` keeps the service local, with no TLS of its own. Used only by the Remote, Omarchy, Linux and Server editions. |
| `service.port` | `number` | `7373` | 1 to 65535 | TCP port of `service run`; a value outside the range exits with `CONFIG` (3). Used only by the Remote, Omarchy, Linux and Server editions. |
| `service.directories` | `string` | `""` (empty) | absolute paths separated by commas | folders whose size the service measures every 10 minutes; a relative path exits with `CONFIG` (3). Used only by the Remote, Omarchy, Linux and Server editions. |
| `service.docker_logs_max_mb` | `number` | `500` | integer from 1 | total disk space, in MB, of the saved Docker log history of all sources; past it, the oldest days are deleted first; a value below 1 exits with `CONFIG` (3). Used only by the Remote, Omarchy, Linux and Server editions. |
| `docker.stackSearchPaths` | `string` | `~/stacks*,~/stacks-internos,/opt/stacks,/srv,~` | absolute or `~` paths separated by commas | directories or `~/` patterns scanned (up to depth 3) by `docker stack candidates`; a relative path exits with `CONFIG` (3). Used only by the Remote, Omarchy, Linux and Server editions. |
| `telemetry.enabled` | `boolean` | `false` | `true`, `false` | kept for future use; no data is sent |

For booleans, `config set` accepts `true`/`false`, `yes`/`no`, `1`/`0` and `on`/`off`. A key outside the table is stored as text, with a notice.

### `config set` examples

```powershell
{{bin}} config set tui.initialTab wsl   # the TUI opens on the distributions
{{bin}} config set output.format json   # JSON as the default output
{{bin}} config set tui.theme terminal   # Windows Terminal colors
{{bin}} config set tui.palette petroleo   # picks one of the 21 color themes
{{bin}} config set tui.language en   # TUI in English
{{bin}} config set tui.icons off   # plain symbols instead of icons
```

### `config get` examples

```powershell
{{bin}} config get tui.initialTab   # initial module
{{bin}} config get output.format   # output format
{{bin}} config get tui.theme   # palette
{{bin}} config get tui.language --json   # language as JSON
{{bin}} config get output.colors   # colors on or off
```

### `config unset` examples

```powershell
{{bin}} config unset tui.initialTab   # back to the Home
{{bin}} config unset output.format   # back to text
{{bin}} config unset tui.theme   # back to night
{{bin}} config unset tui.language   # back to pt-BR
{{bin}} config unset tui.mouse --json   # removed as JSON
```

### The other subcommands

`config list` shows the effective value of each key, `config path` shows the folder and the files and `config schema` lists the keys with type and default. This edition has neither `config import` nor `config export`, and there is no `config.json` of the host's own: `upgrade` reads the channel from `config.json` when the file exists.

## `credentials.json`

The vault uses AES-256-GCM with a 32-byte master key. The key comes from `SETUPVIBE_MASTER_KEY` (64 hex characters) or from `master.key`. No WSL edition command reads credentials today; the vault stays available to scripts and to MCP, which never returns values.

```powershell
{{bin}} credentials set github.token   # asks for the value without echo
{{bin}} credentials status   # file, key source and count
{{bin}} credentials rotate-key   # random new key
```

## Environment variables

### Data, language and interface

| Variable | Effect |
| --- | --- |
| `SETUPVIBE_HOME` | data folder instead of `~/.setupvibe`; also moves the WSL receipts and lock |
| `SETUPVIBE_LANG` | `pt-BR` or `en`; pins the language of the TUI and of `docs`, above `tui.language` |
| `SETUPVIBE_ICONS` | `0` replaces Nerd Font icons with plain symbols, above `tui.icons` |
| `SETUPVIBE_MASTER_KEY` | vault master key in 64 hex characters; masked in logs |
| `SETUPVIBE_VERBOSE` | `1` shows the full output of every external command and every host check |
| `SETUPVIBE_SUDO_FD` | internal to the web service of the `remote`, `linux` and `omarchy` editions (spec 0036): number of the inherited descriptor that carries the sudo password typed in the web; the binary reads it once, closes it and removes the variable, which never carries the password; only 3 or higher is accepted; do not set it by hand |
| `SETUPVIBE_OPERATION_ACTOR` | internal to the web service and MCP to record the actor of Ansible executions in history (`session`, `key:<prefix>` or `mcp`; defaults to `cli` outside the service); do not set it by hand |
| `NO_COLOR` | any value turns colors off, like `--no-color` |

### Network and cache

| Variable | Effect |
| --- | --- |
| `SETUPVIBE_CA_FILE` | corporate CA certificate handed to the tools that install items; no WSL command installs items on the host |
| `SETUPVIBE_CACHE_DIR` | download cache folder of the tools that install items; same caveat |

In WSL, the host downloads are the `distro provision` `SHA256SUMS` and the `upgrade` binary. The Linux binary is downloaded inside the distribution by the guest's `curl`.

### Server answers

| Variable | Effect |
| --- | --- |
| `SETUPVIBE_SWARM_TOKEN` | Docker Swarm token used by the Server `auto`; in WSL, the binary only masks it in logs |

### Installer

| Variable | Effect |
| --- | --- |
| `SETUPVIBE_EDITION` | edition passed to `install.ps1`: `windows` or `wsl`; the first argument wins |
| `SETUPVIBE_CHANNEL` | `install.ps1` channel: `stable` (default) or `beta` |
| `SETUPVIBE_VERSION` | exact version to install, instead of the newest in the channel |
| `SETUPVIBE_INSTALL_DRY_RUN` | `1` shows what `install.ps1` would do and exits without downloading |
| `SETUPVIBE_OS_RELEASE` | read by `install.sh`: path of another `os-release` file used instead of `/etc/os-release`, for installer tests; on the Arch family (Arch, CachyOS, EndeavourOS, Manjaro, BigLinux, Garuda) and on Bluefin, Aurora and Bazzite the installer accepts only the `linux` edition |
| `SETUPVIBE_INSTALL_DIR` | target folder of `install.sh`, the Linux and macOS installer; with the `wsl` edition, `install.sh` refuses with 11 and points to `install.ps1` |

`install.ps1` needs a Windows x64 client with build 22621 or newer, installs to `%LOCALAPPDATA%\Programs\SetupVibe\setupvibe.exe` and adds the folder to the user PATH.

```powershell
irm https://raw.githubusercontent.com/promovaweb/setupvibe/v2/install.ps1 | iex   # installs the stable release
$env:SETUPVIBE_INSTALL_DRY_RUN = "1"   # the next install.ps1 only shows the plan
& ([scriptblock]::Create((irm https://raw.githubusercontent.com/promovaweb/setupvibe/v2/install.ps1))) --edition wsl   # installs and saves WSL
```
