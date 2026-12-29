# Remote configuration and credentials

Everything `{{bin}}` persists lives in `~/.setupvibe/`. The folder is created
with 0700 and the data files with 0600. The Remote edition shares the folder
and the `SETUPVIBE_` prefix with the core.

## Files in `~/.setupvibe/`

| Path | What it stores | Who writes it |
| --- | --- | --- |
| `settings.json` | preferences in plain text | `config set`, `config unset`, the TUI and `PATCH /api/v1/settings` (`tui.palette`) |
| `credentials.json` | AES-256-GCM envelope with the secrets | `credentials set` and the other subcommands |
| `master.key` | 32 bytes in hexadecimal | `credentials set`, `credentials rotate-key` |
| `edition.json` | edition saved for the current user | `setupvibe edition set remote`, TUI menu |
| `config.json` | user, system, `init` record, Git and `network` | `init`, `auto`, `user create`, `user sudo`, `user nopasswd`, `migrate` |
| `selection.json` | chosen items, installed version and check status | `init`, `auto`, `install`, `remove`, `update`, `check` and `doctor` |
| `external.json` | mise apps outside the inventory | `install --external` |
| `last-run.json` | full result of the last `auto` | `auto` |
| `run.lock` | PID of the run changing the machine | `auto` and the user phase of `init` |
| `logs/<date>-<command>.log` | one NDJSON event per line, with masked secrets | every command that runs a plan |
| `backups/` | copy of a file before the first change | `shell apply`, `migrate` |
| `state/update-check.json` | six-hour cache of the version check | a run that announces a new version |
| `state/service-runtime.json` | PID, version, executable and edition of the running service, for the restart notice of the TUI Service module | `service run` when it starts |
| `shell/` | aliases, `aliases-agents.sh` and `tmux.conf` loaded by the shell | `shell apply` |
| `tmp/` | temporary download of an install method | `installer` and `archive` methods |

`doctor` lists SetupVibe 1 leftovers in that folder, such as
`bin/ssh_copy_id` and `portainer-compose.yml`. `migrate` handles both.

## `config.json`

The file is state, not preference. Use the commands; `channel` is the exception
and today only changes by editing the file.

| Field | Content |
| --- | --- |
| `schemaVersion` | format version; an older binary refuses a newer file |
| `user` | working account created or adopted |
| `edition` | `remote` after `init` |
| `system` | `debian`, `ubuntu` or `wsl` |
| `init` | `done`, `at`, the version that finished and the prerequisites |
| `git` | `name` and `email` used when the global Git was empty |
| `channel` | channel read by `upgrade`: `stable` or `beta` |
| `network` | `caFile` and `cacheDir` fixed for the machine |
| `migratedFromV1` | date and origin edition written by `migrate` |
| `nopasswd` | passwordless sudo recorded for the working login. Managing another account preserves this value |

The `network` block avoids repeating the option in every run. Write it to
`~/.setupvibe/config.json`; no command writes that field.

```json
{ "network": { "caFile": "/etc/ssl/certs/corp.pem", "cacheDir": "/srv/setupvibe-cache" } }
```

## `settings.json`

| Key | Type | Default | Accepted values | Effect |
| --- | --- | --- | --- | --- |
| `output.format` | enum | `text` | `text`, `json` | default format when `--json` is not passed |
| `output.colors` | boolean | `true` | `true`, `false` | ANSI colours in text output |
| `tui.initialTab` | enum | `overview` | `overview`, `inventory`, `user`, `doctor`, `logs`, `tailscale`, `machine`, `about`, `wsl`, `qemu`, `proxmox`, `ansible`, `machines`, `docker`, `service` | module opened when the TUI starts; on Remote, `wsl` and `qemu` open the Home |
| `tui.language` | enum | `pt-BR` | `pt-BR`, `en` | TUI and documentation language |
| `tui.icons` | boolean | `true` | `true`, `false` | Nerd Font icons |
| `tui.mouse` | boolean | `true` | `true`, `false` | click and wheel in the TUI |
| `tui.theme` | enum | `night` | `night`, `day`, `terminal` | TUI brightness mode, independent from `tui.palette`; `T` and the header icon write here |
| `tui.palette` | enum | `marinho` | `marinho`, `petroleo`, `marca`, `monocromo`, `ambar`, `fosforo`, `floresta`, `oceano`, `ameixa`, `vinho`, `cobre`, `promovaweb`, `tokyonight`, `indigo`, `ametista`, `carmim`, `brasa`, `farol`, `fucsia`, `jade`, `linho` | machine color theme shared by the TUI and the web (`GET`/`PATCH /api/v1/settings`, `GET /api/v1/system`), independent from `tui.theme`; `marinho` is the default and `petroleo` preserves the previous theme |
| `shell.agentAliases` | boolean | `true` | `true`, `false` | `cco`, `cxo`, `oco`, `cx` and `oc` aliases; run `shell apply` afterwards |
| `omarchy.exposePhp` | boolean | `true` | `true`, `false` | acts only in the Omarchy edition, where it links `php`, `composer` and `laravel` into `~/.local/bin`; no effect in this edition |
| `service.host` | string | `0.0.0.0` | IP address or host name | address of `service run`; `127.0.0.1` keeps the service local, with no TLS of its own. |
| `service.port` | number | `7373` | 1 to 65535 | TCP port of `service run`; a value outside the range exits with `CONFIG` (3). |
| `service.directories` | string | `""` (empty) | absolute paths separated by commas | folders whose size the service measures every 10 minutes; a relative path exits with `CONFIG` (3). |
| `service.docker_logs_max_mb` | number | `500` | integer from 1 | total disk space, in MB, of the saved Docker log history of all sources; past it, the oldest days are deleted first; a value below 1 exits with `CONFIG` (3). |
| `docker.stackSearchPaths` | string | `~/stacks*,~/stacks-internos,/opt/stacks,/srv,~` | absolute or `~` paths separated by commas | directories or `~/` patterns scanned (up to depth 3) by `docker stack candidates` when looking for Swarm stack source files; a relative path exits with `CONFIG` (3). |
| `telemetry.enabled` | boolean | `false` | `true`, `false` | reserved; the binary sends nothing |

For boolean, `config set` accepts `true`/`false`, `yes`/`no`, `1`/`0` and
`on`/`off`. For enum, it accepts only a value from the values column. Any other
text returns exit code 3 (`CONFIG`). A key outside the schema is stored as text
and the output says so.

### `config set`

```bash
{{bin}} config set output.format json                 # scripts that already read --json
{{bin}} config set tui.theme day                      # terminal with a light background
{{bin}} config set tui.palette petroleo               # picks one of the 21 machine color themes
{{bin}} config set tui.initialTab inventory           # opens directly on Inventory
{{bin}} config set shell.agentAliases false           # no aliases that skip confirmation
{{bin}} config set output.colors off                  # no ANSI in a pipe
```

### `config get`

```bash
{{bin}} config get tui.language                       # pt-BR
{{bin}} config get tui.initialTab --json              # {"key":"tui.initialTab","value":"overview"}
{{bin}} config get output.format                      # text, when never written
{{bin}} config get shell.agentAliases                 # true
{{bin}} config get editor.preferred                   # exit 3 when the key does not exist
```

### `config unset`

```bash
{{bin}} config unset output.format                    # removes the stored json
{{bin}} config unset tui.theme                        # back to night
{{bin}} config unset telemetry.enabled                # removes the reserved key
{{bin}} config unset shell.agentAliases               # aliases are enabled again
{{bin}} config unset editor.preferred                 # exit 0, says it was not stored
```

`config export` writes the selection and Git to an answers file;
`config import` repeats the selection on another machine. The file carries no
secret.

```bash
{{bin}} config export /tmp/selecao.json
{{bin}} config import /tmp/selecao.json --dry-run
```

## Credentials

The vault encrypts the file with AES-256-GCM and uses a 32-byte master key from
`SETUPVIBE_MASTER_KEY` (64 hexadecimal characters) or from `master.key`.
Generate a key with `openssl rand -hex 32`. The value never goes through an
argument: `credentials set` reads from stdin or the terminal.

```bash
{{bin}} credentials set github.token
{{bin}} credentials get github.token
{{bin}} credentials status --json
{{bin}} credentials rotate-key
```

A missing name, unreadable vault or missing key returns 4. No MCP tool returns
a credential value.

## Environment variables

| Variable | Effect |
| --- | --- |
| `SETUPVIBE_HOME` | replaces `~/.setupvibe/`, including the state files |
| `SETUPVIBE_LANG` | pins the language to `pt-BR` or `en` |
| `SETUPVIBE_ICONS` | `0` replaces the TUI icons with common symbols |
| `NO_COLOR` | disables colours in text output |
| `HTTPS_PROXY`, `HTTP_PROXY`, `NO_PROXY`, `ALL_PROXY` | proxy for every download |
| `SETUPVIBE_CA_FILE` | corporate CA bundle |
| `SETUPVIBE_CACHE_DIR` | single download folder |
| `SETUPVIBE_VERBOSE` | `1` shows the full output of each command |
| `SETUPVIBE_SUDO_FD` | internal to the web service of the `remote`, `linux` and `omarchy` editions (spec 0036): number of the inherited descriptor that carries the sudo password typed in the web; the binary reads it once, closes it and removes the variable, which never carries the password; only 3 or higher is accepted; do not set it by hand |
| `SETUPVIBE_OPERATION_ACTOR` | internal to the web service and MCP to record the actor of Ansible executions in history (`session`, `key:<prefix>` or `mcp`; defaults to `cli` outside the service); do not set it by hand |
| `SETUPVIBE_USER` | working account |
| `SETUPVIBE_SSH_KEY` | public key or a file with it |
| `SETUPVIBE_GIT_NAME`, `SETUPVIBE_GIT_EMAIL` | Git identity |
| `SETUPVIBE_PROFILE` | inventory profile |
| `SETUPVIBE_ONLY`, `SETUPVIBE_EXCLUDE` | items to add or leave out |
| `SETUPVIBE_TIMEZONE` | time zone |
| `SETUPVIBE_REBOOT` | `1` restarts and resumes `auto` |
| `SETUPVIBE_KEEP_NOPASSWD` | `1` keeps the sudo rule created by `auto` |
| `SETUPVIBE_PM2_AUTOSTART` | `1` starts PM2 and its saved apps at boot |
| `SETUPVIBE_TAILSCALE_SSH` | `1` enables Tailscale SSH after joining the tailnet |
| `TAILSCALE_AUTHKEY` | Tailscale enrollment key, read and discarded |
| `GH_TOKEN`, `GITHUB_TOKEN` | token inherited by tools that read it |
| `SSHPASS` | password used by `ssh copy-id` when `--password-stdin` is not passed |
| `SETUPVIBE_AUTO_CREATED_NOPASSWD` | internal: the second `auto` process knows the sudo rule is temporary |
| `SETUPVIBE_SWARM_MANAGER`, `SETUPVIBE_SWARM_TOKEN`, `SETUPVIBE_SWARM_ADVERTISE_ADDR`, `SETUPVIBE_SWARM_ENCRYPTED` | read by the `auto` of every edition, no effect on Remote |
| `SETUPVIBE_EDITION` | edition the installer saves: `remote`, `macos`, `windows`, `wsl`, `omarchy`, `linux` or `server`; an edition given as argument wins |
| `SETUPVIBE_CHANNEL` | installer channel, `stable` (default) or `beta` |
| `SETUPVIBE_VERSION` | exact version to install, instead of the latest of the channel |
| `SETUPVIBE_INSTALL_DIR` | binary folder; default `~/.local/bin`, or `/usr/local/bin` as root |
| `SETUPVIBE_INSTALL_DRY_RUN` | `1` shows what the installer would do, without downloading or writing |
| `SETUPVIBE_OS_RELEASE` | read by `install.sh`: path of another `os-release` file used instead of `/etc/os-release`, for installer tests; on the Arch family (Arch, CachyOS, EndeavourOS, Manjaro, BigLinux, Garuda) and on Bluefin, Aurora and Bazzite the installer accepts only the `linux` edition |

Answers apply when the matching option was not passed. The order is option,
then variable, then the `--config` file. Secrets never go into `argv`; the log
replaces the value with `***`.

## Network and cache

Proxy, CA and cache apply to every download and every plan command. On a
corporate network, point the bundle and the cache folder once:

```bash
{{bin}} auto --ca-file /etc/ssl/certs/corp.pem --cache-dir /srv/setupvibe-cache
{{bin}} install node --verbose
```

With a warm cache, a download pinned in the inventory installs without network.
`--verbose` shows every `argv` and the full output. To investigate a network
failure, start with `doctor`.

## Service account and permissions

The service (`{{bin}} service run`) has a single account per installation,
kept in `~/.setupvibe/service.db`, not in `settings.json`. That is why the
permissions do not appear in `config list` and do not change with
`config set`.

On the first start without an account, the service creates a setup code of 10
characters in two groups (`K7Q2M-9XH4P`) and shows it once on standard output;
`{{bin}} service status` repeats the code while the account does not exist. The account creation screen asks for that code, a PIN of exactly 6 digits and both permissions; the account has no username. A weak PIN is refused: six equal digits, ascending or descending runs (`123456`, `654321`, `012345`) and common PINs (`121212`, `112233`). The
code never appears in an HTTP answer or in the log, and it is gone once the
account exists.

| Permission | Default | Where it changes | Effect |
| --- | --- | --- | --- |
| `apiEnabled` | off until the account exists | account creation and the web settings (`PATCH /api/v1/settings`) | on, the API accepts `Authorization: Bearer svk_...`; off, every call with the key gets 403 `api_disabled` and the web keeps working through the session. |
| `dockerEnabled` | off until the account exists | account creation and the web settings | on, the collector and the Docker routes use the socket from the next cycle; off, the socket gets no connection at all. |

What the database keeps: the argon2id hash of the PIN, the SHA-256 digest of each session and of the API key, the 8-character key prefix and the access events (`auth_events`, 30 days). The PIN, the session token and the full key are never stored. A session lasts 7 days without use and 30 days at most, in the `setupvibe_session` cookie (`HttpOnly`, `SameSite=Strict`).

Two limits protect the PIN. Five failures from the same address in 15 minutes lead to HTTP 429 `too_many_attempts`. Twenty wrong PINs in one hour, adding every address, lock the entry for everybody for 15 minutes: the login and the PIN change answer HTTP 423 `login_locked`, with `Retry-After`, and the `login_locked` event goes to the log and to `auth_events`. With both limits, going through the million PINs takes years. `{{bin}} service status` shows the lock. Forgotten PIN or locked entry: `{{bin}} service reset-pin`, on the terminal of the machine, sets a new PIN, ends the sessions and unlocks the entry.

When upgrading from a version with username and password, migration 0004 of `service.db` deletes the password and the sessions and takes the service back to the first run: a new setup code appears on the terminal and in `{{bin}} service status`, and the creation screen asks for the PIN. The API key, the MCP URL, the permissions and the statistics stay.

## Update notice on the web

Every web screen after sign-in shows a strip at the top when an update needs
something from you. The strip never appears on the sign-in screen nor on the
account creation, and without network (`source: "offline"`) nothing appears.

| Moment | What the strip shows | What to do |
| --- | --- | --- |
| New version published | "New version X available", the changelog link and the installer | copy it and run it in a terminal: `curl --proto '=https' --tlsv1.2 -fsSL https://raw.githubusercontent.com/promovaweb/setupvibe/v2/install.sh \| sh` |
| New binary on disk, service on the old version | "SetupVibe X installed; restart the service to use the new version" and the restart command | with the unit, `sudo systemctl restart setupvibe`; without it, stop `{{bin}} service run` (Ctrl+C) and start it again |
| Service restarted, old tab | "The interface was updated to X" and the Reload button | reload the page when no form is open |

The first two strips have "Dismiss notice": the choice stays in the browser,
per version, and the strip comes back when another version is out. The web
never restarts the service nor reloads the page by itself.

The service reads the version of its own executable once a minute: it checks
the file and runs `<binary> --version`, with a 3 s limit, only when the file
changed. The API exposes the result in `GET /api/v1/system`, in the
`update.installed` field (`version`, `restartRequired`, `restartCommand`
and `restartMode`), next to `update.changelog` and `update.installCommand`.
The Service module of the TUI shows the same restart notice, reading
`state/service-runtime.json`.
