# Remote configuration and credentials

Everything `{{bin}}` persists lives in `~/.setupvibe/`. The folder is created
with 0700 and the data files with 0600. The Remote edition shares the folder
and the `SETUPVIBE_` prefix with the core.

## Files in `~/.setupvibe/`

| Path | What it stores | Who writes it |
| --- | --- | --- |
| `settings.json` | preferences in plain text | `config set`, `config unset` and the TUI |
| `credentials.json` | AES-256-GCM envelope with the secrets | `credentials set` and the other subcommands |
| `master.key` | 32 bytes in hexadecimal | `credentials set`, `credentials rotate-key` |
| `edition.json` | edition saved for the current user | `setupvibe edition set remote`, TUI menu |
| `config.json` | user, system, `init` record, Git and `network` | `init`, `auto`, `user create`, `user sudo`, `user nopasswd`, `migrate` |
| `selection.json` | chosen items, installed version and check status | `init`, `auto`, `install`, `remove`, `update` |
| `external.json` | mise apps outside the inventory | `install --external` |
| `last-run.json` | full result of the last `auto` | `auto` |
| `run.lock` | PID of the run changing the machine | `auto` and the user phase of `init` |
| `logs/<date>-<command>.log` | one NDJSON event per line, with masked secrets | every command that runs a plan |
| `backups/` | copy of a file before the first change | `shell apply`, `migrate` |
| `state/update-check.json` | six-hour cache of the version check | a run that announces a new version |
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
| `tui.initialTab` | enum | `overview` | `overview`, `inventory`, `user`, `doctor`, `logs`, `tailscale`, `machine`, `about`, `wsl`, `qemu` | module opened when the TUI starts; on Remote, `wsl` and `qemu` open the Home |
| `tui.language` | enum | `pt-BR` | `pt-BR`, `en` | TUI and documentation language |
| `tui.icons` | boolean | `true` | `true`, `false` | Nerd Font icons |
| `tui.mouse` | boolean | `true` | `true`, `false` | click and wheel in the TUI |
| `tui.theme` | enum | `night` | `night`, `day`, `terminal` | TUI palette |
| `shell.agentAliases` | boolean | `true` | `true`, `false` | `cco`, `cxo`, `oco`, `cx` and `oc` aliases; run `shell apply` afterwards |
| `telemetry.enabled` | boolean | `false` | `true`, `false` | reserved; the binary sends nothing |

For boolean, `config set` accepts `true`/`false`, `yes`/`no`, `1`/`0` and
`on`/`off`. For enum, it accepts only a value from the values column. Any other
text returns exit code 3 (`CONFIG`). A key outside the schema is stored as text
and the output says so.

### `config set`

```bash
{{bin}} config set output.format json                 # scripts that already read --json
{{bin}} config set tui.theme day                      # terminal with a light background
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
| `SETUPVIBE_EDITION` | edition the installer saves: `remote`, `macos`, `windows`, `wsl`, `omarchy`, `desktop` or `server`; an edition given as argument wins |
| `SETUPVIBE_CHANNEL` | installer channel, `stable` (default) or `beta` |
| `SETUPVIBE_VERSION` | exact version to install, instead of the latest of the channel |
| `SETUPVIBE_INSTALL_DIR` | binary folder; default `~/.local/bin`, or `/usr/local/bin` as root |
| `SETUPVIBE_INSTALL_DRY_RUN` | `1` shows what the installer would do, without downloading or writing |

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
