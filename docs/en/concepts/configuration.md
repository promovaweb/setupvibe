# Configuration

All seven editions share the `~/.setupvibe/` directory (overridable with `SETUPVIBE_HOME`), the `settings.json` file, the encrypted credentials vault and the `SETUPVIBE_` environment prefix.

## Files under `~/.setupvibe/`

| Path | Contents |
| --- | --- |
| `~/.setupvibe/edition.json` | Default edition saved with `setupvibe edition set <edition>`. |
| `~/.setupvibe/settings.json` | Plain-text preferences validated against `SETTINGS_SCHEMA`. |
| `~/.setupvibe/selection.json` | Items selected for the machine. |
| `~/.setupvibe/credentials.enc` | Encrypted secrets vault managed by the `credentials` group. |
| `~/.setupvibe/service.db` | SQLite database for service mode (per-minute metrics and authentication). |
| `~/.setupvibe/logs/` | Execution logs and `service.log`. |
| `~/.setupvibe/backups/` | Original backups of shell files taken before the first edit. |
| `~/.setupvibe/shell/` | Managed aliases, `tmux.conf` and Starship preset. |

## Keys in `settings.json`

Use `config list`, `config get <key>`, `config set <key> <value>`, `config unset <key>`, `config path` and `config schema` to inspect and update preferences.

| Key | Type | Default | Purpose |
| --- | --- | --- | --- |
| `output.format` | `enum` (`text`, `json`) | `text` | Default CLI output format when `--json` is not passed. |
| `output.colors` | `boolean` | `true` | ANSI colors in text output (`NO_COLOR=1` always disables them). |
| `tui.initialTab` | `enum` | `overview` | Tab opened when the TUI starts (on `wsl`, accepts only `overview`, `logs`, `tailscale`, `machine`, `about`, `wsl` and `ansible`). |
| `tui.language` | `enum` (`pt-BR`, `en`) | `pt-BR` | TUI language (`L` key). |
| `tui.icons` | `boolean` | `true` | Nerd Font icons in the TUI (`false` switches to plain symbols). |
| `tui.mouse` | `boolean` | `true` | Mouse support in the TUI. |
| `tui.theme` | `enum` (`night`, `day`, `terminal`) | `night` | TUI brightness mode, independent from the palette. |
| `tui.palette` | `enum` (21 palettes) | `marinho` | Color palette shared by the TUI and web interface. |
| `shell.agentAliases` | `boolean` | `true` | Writes agent aliases (`cco`, `cxo`, `oco`, `cx`, `oc`); re-run `shell apply` after changing it. |
| `omarchy.exposePhp` | `boolean` | `true` | Links `php`, `composer` and `laravel` into `~/.local/bin` on Omarchy. |
| `service.host` | `string` | `0.0.0.0` | Listen address for `service run`. |
| `service.port` | `number` (1 to 65535) | `7373` | TCP port for `service run`. |
| `service.directories` | `string` | `""` | Comma-separated absolute paths measured every 10 minutes by the service. |
| `telemetry.enabled` | `boolean` | `false` | Reserved; SetupVibe sends no telemetry. |

```bash
setupvibe linux config list
setupvibe linux config set tui.theme terminal
setupvibe linux config set service.host 127.0.0.1
setupvibe linux config export > backup-config.json
```

## Main `SETUPVIBE_*` environment variables

| Variable | What it controls |
| --- | --- |
| `SETUPVIBE_HOME` | Overrides the `~/.setupvibe/` data directory. |
| `SETUPVIBE_EDITION` | Selects the edition for the installers when not passed as an argument. |
| `SETUPVIBE_LANG` | Language of embedded documentation (`pt-BR` or `en`). |
| `SETUPVIBE_CHANNEL` | Channel for installers and `upgrade` (`stable` or `beta`). |
| `SETUPVIBE_VERSION` | Exact version for installers (without the leading `v`). |
| `SETUPVIBE_INSTALL_DIR` | Binary destination folder for `install.sh`. |
| `SETUPVIBE_INSTALL_DRY_RUN` | With `1`, installers print URLs, checksums and target without writing. |
| `SETUPVIBE_CACHE_DIR` | Local cache directory for SHA-256 verified downloads. |
| `SETUPVIBE_CA_FILE` | Corporate CA certificate used for downloads. |
| `SETUPVIBE_ICONS` | Overrides Nerd Font icon rendering in the TUI. |
| `SETUPVIBE_MASTER_KEY` | Master key for the encrypted credentials vault. |
| `SETUPVIBE_VERBOSE` | Enables verbose output on commands. |

Variables specific to `auto` and `init` (such as `SETUPVIBE_PROFILE`, `SETUPVIBE_ONLY`, `SETUPVIBE_EXCLUDE`, `SETUPVIBE_USER`, `SETUPVIBE_SSH_KEY`, `SETUPVIBE_GIT_NAME`, `SETUPVIBE_GIT_EMAIL`, `SETUPVIBE_TIMEZONE` and `SETUPVIBE_SWARM_*`) are listed in full in the `configuration.md` topic of each edition's reference.

## Where to go next

- Check the complete variable list and accepted values in your edition's `configuration.md`, such as [linux/docs/en/configuration.md](../../../linux/docs/en/configuration.md) or [remote/docs/en/configuration.md](../../../remote/docs/en/configuration.md).
- See the `config` and `credentials` commands in the [commands index](../commands/README.md#config).

Back to [Concepts](README.md) or to the [documentation home](../README.md).
