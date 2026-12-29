# Configuration and credentials

The Windows edition keeps preferences, state and the vault in
`%USERPROFILE%\.setupvibe`, which the manuals write as `~/.setupvibe/`.
`SETUPVIBE_HOME` changes this folder. `{{bin}} config path` shows the
effective paths.

## Files in `~/.setupvibe/`

| File | Content | Who writes it |
| --- | --- | --- |
| `settings.json` | plain-text preferences, keys in dot notation | `config set`, `config unset` and the TUI when you change language, mode, color theme, mouse or icons |
| `credentials.json` | AES-256-GCM envelope with the secrets | `credentials set`, `credentials remove`, `credentials clear`, `credentials rotate-key` |
| `master.key` | 32 bytes in hexadecimal, created on the first vault write | `credentials set` and `credentials rotate-key` |
| `edition.json` | edition saved for the current user | `edition set` and the TUI edition menu |
| `config.json` | edition, system, user, `init` record, `nativeHost`, channel and `migratedFromV1` | `init`, `auto`, `install`, `doctor --fix`, `migrate` |
| `selection.json` | chosen items, with `adopted` for what already existed | `init`, `auto`, `install`, `check` and `doctor --fix` |
| `run.lock` | PID of the run repairing the kit | `init`, `auto`, `install`, `doctor --fix` |
| `logs/` | one file per run, with secrets masked | every command that runs a plan |
| `backups/` | copies of the files taken before a change | `migrate` |
| `ecosystem/skills/` | receipts of the installed skills | `skill install`, `skill update`, `skill remove` |
| `state/update-check.json` | six-hour cache of the version check | every run that announces a new version |

### `config.json`

| Field | Content |
| --- | --- |
| `edition` | edition that ran `init`, here `windows` |
| `system` | detected system, here `windows` |
| `user` | Windows account that ran the kit |
| `init` | `done`, `at`, `version`, `system` and `prerequisites` |
| `nativeHost` | target (`host`, `user`, `arch`, `home`) and the findings of the last reconciliation |
| `channel` | channel read by `upgrade`: `stable` or `beta` |
| `migratedFromV1` | date and source written by `migrate` |

## `settings.json`

The keys are the same in all seven editions. Some accept values that only
serve another edition; the Effect column says what applies on Windows.

| Key | Type | Default | Values | Effect |
| --- | --- | --- | --- | --- |
| `output.format` | `enum` | `text` | `text`, `json` | default output format when `--json` is not passed |
| `output.colors` | `boolean` | `true` | `true`, `false` | ANSI colors in text output; `NO_COLOR` always turns them off |
| `tui.initialTab` | `enum` | `overview` | `overview`, `inventory`, `user`, `doctor`, `logs`, `tailscale`, `machine`, `about`, `wsl`, `qemu`, `proxmox`, `ansible`, `machines`, `docker`, `service` | module opened when the TUI starts; `qemu` only exists on Omarchy, `proxmox` and `machines` on Remote, Omarchy, Linux and Server, and `ansible` on all except Windows; here, all of them open the Home |
| `tui.language` | `enum` | `pt-BR` | `pt-BR`, `en` | language of the TUI and of `docs` without `--lang` |
| `tui.icons` | `boolean` | `true` | `true`, `false` | Nerd Font icons; turn them off without a Nerd Font in the terminal |
| `tui.mouse` | `boolean` | `true` | `true`, `false` | mouse click and wheel in the TUI |
| `shell.agentAliases` | `boolean` | `true` | `true`, `false` | agent aliases of the Unix editions; no effect on Windows, which has no `shell apply` |
| `omarchy.exposePhp` | `boolean` | `true` | `true`, `false` | acts only in the Omarchy edition, where it links `php`, `composer` and `laravel` into `~/.local/bin`; no effect in this edition |
| `tui.theme` | `enum` | `night` | `night`, `day`, `terminal` | TUI brightness mode, independent from `tui.palette`; the `T` key writes here |
| `tui.palette` | `enum` | `marinho` | `marinho`, `petroleo`, `marca`, `monocromo`, `ambar`, `fosforo`, `floresta`, `oceano`, `ameixa`, `vinho`, `cobre`, `promovaweb`, `tokyonight`, `indigo`, `ametista`, `carmim`, `brasa`, `farol`, `fucsia`, `jade`, `linho` | machine truecolor theme in the TUI, independent from `tui.theme`; `marinho` is the default and `petroleo` preserves the previous theme |
| `service.host` | `string` | `0.0.0.0` | IP address or host name | address of `service run`; `127.0.0.1` keeps the service local, with no TLS of its own. Used only by the Remote, Omarchy, Linux and Server editions. |
| `service.port` | `number` | `7373` | 1 to 65535 | TCP port of `service run`; a value outside the range exits with `CONFIG` (3). Used only by the Remote, Omarchy, Linux and Server editions. |
| `service.directories` | `string` | `""` (empty) | absolute paths separated by commas | folders whose size the service measures every 10 minutes; a relative path exits with `CONFIG` (3). Used only by the Remote, Omarchy, Linux and Server editions. |
| `service.docker_logs_max_mb` | `number` | `500` | integer from 1 | total disk space, in MB, of the saved Docker log history of all sources; past it, the oldest days are deleted first; a value below 1 exits with `CONFIG` (3). Used only by the Remote, Omarchy, Linux and Server editions. |
| `docker.stackSearchPaths` | `string` | `~/stacks*,~/stacks-internos,/opt/stacks,/srv,~` | absolute or `~` paths separated by commas | directories or `~/` patterns scanned (up to depth 3) by `docker stack candidates`; a relative path exits with `CONFIG` (3). Used only by the Remote, Omarchy, Linux and Server editions. |
| `telemetry.enabled` | `boolean` | `false` | `true`, `false` | reserved; the binary sends nothing |

### `config set` examples

```powershell
{{bin}} config set tui.language en
{{bin}} config set tui.initialTab wsl
{{bin}} config set output.format json
{{bin}} config set tui.icons false
{{bin}} config set tui.theme terminal
{{bin}} config set tui.palette petroleo
```

### `config get` examples

```powershell
{{bin}} config get tui.language
{{bin}} config get tui.initialTab
{{bin}} config get output.format
{{bin}} config get tui.icons
{{bin}} config get tui.theme
```

### `config unset` examples

```powershell
{{bin}} config unset tui.language
{{bin}} config unset tui.initialTab
{{bin}} config unset output.format
{{bin}} config unset tui.icons
{{bin}} config unset tui.theme
```

### The other subcommands

| Command | What it does |
| --- | --- |
| `config list` (alias `ls`) | each key with its effective value |
| `config path` | the data folder and the path of each file |
| `config schema` | the keys with type, default and description |
| `config export [file]` | the selection and the Git identity as an answers file |
| `config import <file>` | installs the file items through the shared plan; on Windows, prefer `auto --config` |

The answers file used by `auto --config` accepts `profile`, `only`,
`exclude` and `git` (`name`, `email`). A file holding credentials is refused
with 3.

## `credentials.json`

The vault keeps secrets encrypted with AES-256-GCM. The master key comes from
`SETUPVIBE_MASTER_KEY`, when set, or from `master.key`. No command prints a
value without `--reveal`, and no MCP tool returns values.

| Command | What it does |
| --- | --- |
| `credentials set <name>` | saves a value; without `--stdin`, typed without echo |
| `credentials get <name>` | shows the masked value; `--reveal` shows it in clear |
| `credentials list` | lists the names, without values |
| `credentials remove <name>` | deletes a name |
| `credentials status` | shows the key source and how many names exist |
| `credentials clear --yes` | deletes the whole vault |
| `credentials rotate-key` | creates a new key, re-encrypts the vault and writes `master.key` |

```powershell
$env:GH_TOKEN | {{bin}} credentials set github.token --stdin
{{bin}} credentials status
```

## Environment variables

The binary and `install.ps1` read the variables below in the code that runs
in the Windows edition. The Effect on Windows column separates those that
change this edition from those the shared code reads and the native kit
ignores.

| Variable | Effect on Windows |
| --- | --- |
| `SETUPVIBE_HOME` | data folder instead of `%USERPROFILE%\.setupvibe` |
| `SETUPVIBE_LANG` | language of the TUI and of `docs` (`pt-BR` or `en`) |
| `SETUPVIBE_ICONS` | `0` turns the Nerd Font icons off |
| `SETUPVIBE_VERBOSE` | `1` shows each kit probe and the full output of the steps |
| `SETUPVIBE_SUDO_FD` | internal to the web service of the `remote`, `linux` and `omarchy` editions (spec 0036): number of the inherited descriptor that carries the sudo password typed in the web; the binary reads it once, closes it and removes the variable, which never carries the password; only 3 or higher is accepted; do not set it by hand |
| `SETUPVIBE_OPERATION_ACTOR` | internal to the web service and MCP to record the actor of Ansible executions in history (`session`, `key:<prefix>` or `mcp`); no effect on Windows |
| `SETUPVIBE_MASTER_KEY` | vault master key, 64 hexadecimal characters; also the new key of `credentials rotate-key --from-env` |
| `SETUPVIBE_PROFILE` | `auto` profile (`essencial` or `none`) |
| `SETUPVIBE_ONLY` | IDs added by `auto`, comma-separated |
| `SETUPVIBE_EXCLUDE` | IDs removed by `auto`, comma-separated |
| `SETUPVIBE_CA_FILE` | PEM file with extra authorities for the binary downloads |
| `SETUPVIBE_CACHE_DIR` | cache folder for the binary downloads |
| `SETUPVIBE_EDITION` | read by `install.ps1`: edition saved at install time (`windows` or `wsl`) |
| `SETUPVIBE_CHANNEL` | read by `install.ps1`: channel (`stable` or `beta`) |
| `SETUPVIBE_VERSION` | read by `install.ps1`: exact version to install |
| `SETUPVIBE_INSTALL_DRY_RUN` | read by `install.ps1`: `1` shows what would be downloaded, without installing |
| `SETUPVIBE_GIT_NAME` | read by the shared `auto` resolver; the Windows kit only uses the `git.name` of the `--config` file |
| `SETUPVIBE_GIT_EMAIL` | read by the shared `auto` resolver; the Windows kit only uses the `git.email` of the `--config` file |
| `SETUPVIBE_USER` | read by the shared `auto` resolver; no effect on Windows |
| `SETUPVIBE_SSH_KEY` | read by the shared `auto` resolver; no effect on Windows |
| `SETUPVIBE_TIMEZONE` | read by the shared `auto` resolver; no effect on Windows |
| `SETUPVIBE_REBOOT` | read by the shared `auto` resolver; no effect on Windows, which asks for the restart with 20 |
| `SETUPVIBE_KEEP_NOPASSWD` | read by the shared `auto` resolver; no effect on Windows |
| `SETUPVIBE_AUTO_CREATED_NOPASSWD` | internal to `auto` as root on Linux; no effect on Windows |
| `SETUPVIBE_PM2_AUTOSTART` | read by the shared `auto` resolver; no effect on Windows |
| `SETUPVIBE_TAILSCALE_SSH` | read by the shared `auto` resolver; no effect on Windows |
| `SETUPVIBE_SWARM_MANAGER` | Server Docker Swarm; no effect on Windows |
| `SETUPVIBE_SWARM_TOKEN` | Server Docker Swarm, masked in the logs; no effect on Windows |
| `SETUPVIBE_SWARM_ADVERTISE_ADDR` | Server Docker Swarm; no effect on Windows |
| `SETUPVIBE_SWARM_ENCRYPTED` | Server Docker Swarm; no effect on Windows |

```powershell
$env:SETUPVIBE_LANG = "en"; {{bin}} docs troubleshooting
$env:SETUPVIBE_ONLY = "specsfy,clickupfy"; {{bin}} auto --dry-run
```

`NO_COLOR=1`, which turns colors off, and `CLAUDE_CONFIG_DIR`, which changes
the destination of the Claude Code skills in the `user` scope, also apply.
