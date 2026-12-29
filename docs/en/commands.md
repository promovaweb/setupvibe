# SetupVibe 2 commands

Put the edition first: `remote`, `macos`, `windows`, `wsl`, `omarchy`, `linux` or `server`. Save your preference with `setupvibe edition set <edition>` to omit it on later runs.

```bash
setupvibe [edition] <command> [subcommand] [arguments] [options]
```

The command line follows this order:

1. **edition**: the edition that registers the command. Without it, the binary uses the edition saved with `edition set`. Without a saved edition, macOS uses the `macos` edition, Windows uses `windows`, and other systems refuse the command with code 15.
2. **command**: the top-level action, such as `tui`, `install` or `distro`.
3. **subcommand**: the action inside a group, such as `distro list` or `config get`. A group invoked without a subcommand prints help and exits with 2.
4. **arguments**: positional values, in the order of the command syntax. Put `--` before an argument that starts with a hyphen.
5. **options**: named values, such as `--dry-run` or `--tab inventory`. Pass them as `--name value` or `--name=value`.

Explicit `--help` exits with 0. Both `edition` and `mcp` also run their own actions.

Each section below says in which editions the path exists. The same word can do different things in different editions, such as `list` on WSL and `list` on Windows: the reference of each edition, in `<edition>/docs/en/cli.md`, is the source of the full text.

## Global options

The six options below work before or after any command. `--lang` belongs to `docs`. Use `--yes`, `--dry-run` and `--non-interactive` only where listed.

¹ The default column gives the fallback value or its source. “–” means no fixed default. For `auto` and `remote init`, command-line values take precedence over environment variables and the answers file. Edition letters show which parsers accept an option. Runtime restrictions appear on the same row.

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--help` | `-h` | flag | `false` | no | R, M, W, WS, O, L, S | Show help for the current command and exit with code 0. |
| `--version` | `-V` | flag | `false` | no | R, M, W, WS, O, L, S | Print the version and exit with code 0. |
| `--json` | – | flag | `output.format` / `text` | no | R, M, W, WS, O, L, S | Return JSON output with the envelope { ok, command, data } or { ok, command, error }. Errors are JSON too. |
| `--skill` `[topic]` | – | `cli`, `tui`, `mcp`, `config`, `exit-codes`, `troubleshooting`, `migration`, `inventory`, `reference` | all topics if used alone | no | R, M, W, WS, O, L, S | Print the full documentation embedded in the binary, written for AI agents. With a topic, print only that section. |
| `--opencli` | – | flag | `false` | no | R, M, W, WS, O, L, S | Print the OpenCLI description (JSON) of the whole command tree. |
| `--no-color` | – | flag | `NO_COLOR` | no | R, M, W, WS, O, L, S | Disable ANSI colors in text output. Same as `NO_COLOR=1`. |
| `--service` | – | flag | `false` | no | R, O, L, S | Start the SetupVibe service in the foreground, the same as `service run`. |

## Availability by edition

R = Remote, M = macOS, W = Windows, WS = WSL, O = Omarchy, L = Linux, S = Server. A check mark means the edition registers that path. Columns follow the order R, M, W, WS, O, L and S.

| Command | R | M | W | WS | O | L | S |
| --- | --- | --- | --- | --- | --- | --- | --- |
| [`edition`](#edition) | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| [`edition set`](#edition-set) | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| [`tui`](#tui) | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| [`system`](#system) | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| [`init`](#init) | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| [`auto`](#auto) | ✓ | ✓ | ✓ | – | ✓ | ✓ | ✓ |
| [`tailscale`](#tailscale) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`tailscale status`](#tailscale-status) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`tailscale netcheck`](#tailscale-netcheck) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`tailscale login`](#tailscale-login) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`tailscale serve`](#tailscale-serve) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`tailscale serve list`](#tailscale-serve-list) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`tailscale serve add`](#tailscale-serve-add) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`tailscale serve remove`](#tailscale-serve-remove) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`tailscale funnel`](#tailscale-funnel) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`tailscale funnel list`](#tailscale-funnel-list) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`tailscale funnel on`](#tailscale-funnel-on) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`tailscale funnel off`](#tailscale-funnel-off) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`tailscale panel`](#tailscale-panel) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`tailscale panel status`](#tailscale-panel-status) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`tailscale panel on`](#tailscale-panel-on) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`tailscale panel off`](#tailscale-panel-off) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`tailscale prefs`](#tailscale-prefs) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`tailscale set`](#tailscale-set) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`tailscale up`](#tailscale-up) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`tailscale down`](#tailscale-down) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`tailscale logout`](#tailscale-logout) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`tailscale credential`](#tailscale-credential) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`tailscale credential show`](#tailscale-credential-show) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`tailscale credential connect`](#tailscale-credential-connect) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`tailscale credential remove`](#tailscale-credential-remove) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`tailscale network`](#tailscale-network) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`tailscale network prepare`](#tailscale-network-prepare) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`tailscale enroll`](#tailscale-enroll) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`tailscale key`](#tailscale-key) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`tailscale key create`](#tailscale-key-create) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`tailscale devices`](#tailscale-devices) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`tailscale device`](#tailscale-device) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`tailscale device show`](#tailscale-device-show) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`tailscale device approve`](#tailscale-device-approve) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`tailscale device expiry`](#tailscale-device-expiry) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`tailscale device remove`](#tailscale-device-remove) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`machines`](#machines) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`machines list`](#machines-list) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`machines show`](#machines-show) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`machines add`](#machines-add) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`machines edit`](#machines-edit) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`machines remove`](#machines-remove) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`machines import`](#machines-import) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`machines trust`](#machines-trust) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`machines status`](#machines-status) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`machines keys`](#machines-keys) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`machines keys list`](#machines-keys-list) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`machines keys create`](#machines-keys-create) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`machines keys install`](#machines-keys-install) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`machines keys remove`](#machines-keys-remove) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`machines tailscale`](#machines-tailscale) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`machines tailscale install`](#machines-tailscale-install) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`machines tailscale use-address`](#machines-tailscale-use-address) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`machines ssh`](#machines-ssh) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`machines run`](#machines-run) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`machines update`](#machines-update) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`machines reboot`](#machines-reboot) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`machines remote-init`](#machines-remote-init) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`machines ansible-inventory`](#machines-ansible-inventory) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`machines runs`](#machines-runs) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`list`](#list) | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| [`show`](#show) | ✓ | ✓ | ✓ | – | ✓ | ✓ | ✓ |
| [`install`](#install) | ✓ | ✓ | ✓ | – | ✓ | ✓ | ✓ |
| [`remove`](#remove) | ✓ | ✓ | ✓ | – | ✓ | ✓ | ✓ |
| [`update`](#update) | ✓ | ✓ | ✓ | – | ✓ | ✓ | ✓ |
| [`check`](#check) | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| [`bundle`](#bundle) | ✓ | ✓ | – | – | ✓ | ✓ | ✓ |
| [`bundle list`](#bundle-list) | ✓ | ✓ | – | – | ✓ | ✓ | ✓ |
| [`bundle show`](#bundle-show) | ✓ | ✓ | – | – | ✓ | ✓ | ✓ |
| [`bundle install`](#bundle-install) | ✓ | ✓ | – | – | ✓ | ✓ | ✓ |
| [`languages`](#languages) | ✓ | ✓ | – | – | ✓ | ✓ | ✓ |
| [`languages list`](#languages-list) | ✓ | ✓ | – | – | ✓ | ✓ | ✓ |
| [`languages versions`](#languages-versions) | ✓ | ✓ | – | – | ✓ | ✓ | ✓ |
| [`languages set`](#languages-set) | ✓ | ✓ | – | – | ✓ | ✓ | ✓ |
| [`shell`](#shell) | ✓ | ✓ | – | – | ✓ | ✓ | ✓ |
| [`shell apply`](#shell-apply) | ✓ | ✓ | – | – | ✓ | ✓ | ✓ |
| [`shell remove`](#shell-remove) | ✓ | ✓ | – | – | ✓ | ✓ | ✓ |
| [`migrate`](#migrate) | ✓ | ✓ | ✓ | – | – | ✓ | ✓ |
| [`upgrade`](#upgrade) | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| [`skill`](#skill) | ✓ | ✓ | ✓ | – | ✓ | ✓ | ✓ |
| [`skill list`](#skill-list) | ✓ | ✓ | ✓ | – | ✓ | – | – |
| [`skill install`](#skill-install) | ✓ | ✓ | ✓ | – | ✓ | – | – |
| [`skill update`](#skill-update) | ✓ | ✓ | ✓ | – | ✓ | – | – |
| [`skill remove`](#skill-remove) | ✓ | ✓ | ✓ | – | ✓ | – | – |
| [`report`](#report) | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| [`self`](#self) | ✓ | ✓ | ✓ | – | ✓ | ✓ | ✓ |
| [`self uninstall`](#self-uninstall) | ✓ | ✓ | ✓ | – | ✓ | ✓ | ✓ |
| [`ssh`](#ssh) | ✓ | ✓ | ✓ | – | ✓ | ✓ | ✓ |
| [`ssh copy-id`](#ssh-copy-id) | ✓ | ✓ | ✓ | – | ✓ | ✓ | ✓ |
| [`user`](#user) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`user list`](#user-list) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`user create`](#user-create) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`user sudo`](#user-sudo) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`user nopasswd`](#user-nopasswd) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`about`](#about) | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| [`config`](#config) | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| [`config list`](#config-list) | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| [`config get`](#config-get) | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| [`config set`](#config-set) | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| [`config unset`](#config-unset) | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| [`config path`](#config-path) | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| [`config schema`](#config-schema) | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| [`config export`](#config-export) | ✓ | ✓ | ✓ | – | ✓ | ✓ | ✓ |
| [`config import`](#config-import) | ✓ | ✓ | ✓ | – | ✓ | ✓ | ✓ |
| [`credentials`](#credentials) | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| [`credentials set`](#credentials-set) | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| [`credentials get`](#credentials-get) | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| [`credentials list`](#credentials-list) | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| [`credentials remove`](#credentials-remove) | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| [`credentials status`](#credentials-status) | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| [`credentials clear`](#credentials-clear) | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| [`credentials rotate-key`](#credentials-rotate-key) | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| [`mcp`](#mcp) | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| [`mcp install`](#mcp-install) | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| [`docs`](#docs) | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| [`doctor`](#doctor) | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| [`completion`](#completion) | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| [`ssh key`](#ssh-key) | – | ✓ | ✓ | – | – | – | – |
| [`ssh key list`](#ssh-key-list) | – | ✓ | ✓ | – | – | – | – |
| [`ssh key create`](#ssh-key-create) | – | ✓ | ✓ | – | – | – | – |
| [`ssh test`](#ssh-test) | – | ✓ | ✓ | – | – | – | – |
| [`distro`](#distro) | – | – | – | ✓ | – | – | – |
| [`distro list`](#distro-list) | – | – | – | ✓ | – | – | – |
| [`distro install`](#distro-install) | – | – | – | ✓ | – | – | – |
| [`distro status`](#distro-status) | – | – | – | ✓ | – | – | – |
| [`distro start`](#distro-start) | – | – | – | ✓ | – | – | – |
| [`distro stop`](#distro-stop) | – | – | – | ✓ | – | – | – |
| [`distro shell`](#distro-shell) | – | – | – | ✓ | – | – | – |
| [`distro provision`](#distro-provision) | – | – | – | ✓ | – | – | – |
| [`distro export`](#distro-export) | – | – | – | ✓ | – | – | – |
| [`distro import`](#distro-import) | – | – | – | ✓ | – | – | – |
| [`distro remove`](#distro-remove) | – | – | – | ✓ | – | – | – |
| [`qemu`](#qemu) | – | – | – | – | ✓ | – | – |
| [`qemu doctor`](#qemu-doctor) | – | – | – | – | ✓ | – | – |
| [`qemu init`](#qemu-init) | – | – | – | – | ✓ | – | – |
| [`qemu iso`](#qemu-iso) | – | – | – | – | ✓ | – | – |
| [`qemu iso list`](#qemu-iso-list) | – | – | – | – | ✓ | – | – |
| [`qemu iso fetch`](#qemu-iso-fetch) | – | – | – | – | ✓ | – | – |
| [`qemu vm`](#qemu-vm) | – | – | – | – | ✓ | – | – |
| [`qemu vm list`](#qemu-vm-list) | – | – | – | – | ✓ | – | – |
| [`qemu vm status`](#qemu-vm-status) | – | – | – | – | ✓ | – | – |
| [`qemu vm create`](#qemu-vm-create) | – | – | – | – | ✓ | – | – |
| [`qemu vm start`](#qemu-vm-start) | – | – | – | – | ✓ | – | – |
| [`qemu vm stop`](#qemu-vm-stop) | – | – | – | – | ✓ | – | – |
| [`qemu vm eject`](#qemu-vm-eject) | – | – | – | – | ✓ | – | – |
| [`qemu vm console`](#qemu-vm-console) | – | – | – | – | ✓ | – | – |
| [`qemu vm provision`](#qemu-vm-provision) | – | – | – | – | ✓ | – | – |
| [`qemu vm rekey`](#qemu-vm-rekey) | – | – | – | – | ✓ | – | – |
| [`qemu vm remove`](#qemu-vm-remove) | – | – | – | – | ✓ | – | – |
| [`pack`](#pack) | – | – | – | – | ✓ | – | – |
| [`pack list`](#pack-list) | – | – | – | – | ✓ | – | – |
| [`pack show`](#pack-show) | – | – | – | – | ✓ | – | – |
| [`pack install`](#pack-install) | – | – | – | – | ✓ | – | – |
| [`pack update`](#pack-update) | – | – | – | – | ✓ | – | – |
| [`pack remove`](#pack-remove) | – | – | – | – | ✓ | – | – |
| [`security`](#security) | – | – | – | – | – | ✓ | ✓ |
| [`security apply`](#security-apply) | – | – | – | – | – | ✓ | ✓ |
| [`security remove`](#security-remove) | – | – | – | – | – | ✓ | ✓ |
| [`service`](#service) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`service run`](#service-run) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`service install`](#service-install) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`service uninstall`](#service-uninstall) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`service status`](#service-status) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`service url`](#service-url) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`service openapi`](#service-openapi) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`service reset-pin`](#service-reset-pin) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`service mcp-url`](#service-mcp-url) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`service api-key`](#service-api-key) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`service api-key create`](#service-api-key-create) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`service api-key revoke`](#service-api-key-revoke) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`service settings`](#service-settings) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`docker`](#docker) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`docker info`](#docker-info) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`docker containers`](#docker-containers) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`docker services`](#docker-services) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`docker stacks`](#docker-stacks) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`docker networks`](#docker-networks) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`docker volumes`](#docker-volumes) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`docker images`](#docker-images) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`docker logs`](#docker-logs) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`docker logs history`](#docker-logs-history) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`docker logs history sources`](#docker-logs-history-sources) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`docker logs history show`](#docker-logs-history-show) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`docker logs history enable`](#docker-logs-history-enable) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`docker logs history disable`](#docker-logs-history-disable) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`docker logs history read`](#docker-logs-history-read) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`docker logs history export`](#docker-logs-history-export) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`docker logs history clear`](#docker-logs-history-clear) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`docker container`](#docker-container) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`docker container start`](#docker-container-start) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`docker container stop`](#docker-container-stop) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`docker container restart`](#docker-container-restart) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`docker container remove`](#docker-container-remove) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`docker service`](#docker-service) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`docker service scale`](#docker-service-scale) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`docker service restart`](#docker-service-restart) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`docker service remove`](#docker-service-remove) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`docker stack`](#docker-stack) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`docker stack show`](#docker-stack-show) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`docker stack candidates`](#docker-stack-candidates) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`docker stack adopt`](#docker-stack-adopt) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`docker stack release`](#docker-stack-release) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`docker stack graph`](#docker-stack-graph) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`docker stack save`](#docker-stack-save) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`docker stack deploy`](#docker-stack-deploy) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`docker stack remove`](#docker-stack-remove) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`docker image`](#docker-image) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`docker image remove`](#docker-image-remove) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`docker volume`](#docker-volume) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`docker volume remove`](#docker-volume-remove) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`docker volume show`](#docker-volume-show) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`docker volume create`](#docker-volume-create) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`docker network`](#docker-network) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`docker network remove`](#docker-network-remove) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`docker network show`](#docker-network-show) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`docker network create`](#docker-network-create) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`docker nodes`](#docker-nodes) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`docker node`](#docker-node) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`docker node show`](#docker-node-show) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`docker node availability`](#docker-node-availability) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`docker node promote`](#docker-node-promote) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`docker node demote`](#docker-node-demote) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`docker node label`](#docker-node-label) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`docker node label add`](#docker-node-label-add) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`docker node label remove`](#docker-node-label-remove) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`docker node remove`](#docker-node-remove) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`docker swarm`](#docker-swarm) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`docker swarm join`](#docker-swarm-join) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`docker swarm rotate`](#docker-swarm-rotate) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`docker secrets`](#docker-secrets) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`docker secret`](#docker-secret) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`docker secret show`](#docker-secret-show) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`docker secret create`](#docker-secret-create) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`docker secret remove`](#docker-secret-remove) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`docker configs`](#docker-configs) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`docker config`](#docker-config) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`docker config show`](#docker-config-show) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`docker config create`](#docker-config-create) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`docker config remove`](#docker-config-remove) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox`](#proxmox) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox connection`](#proxmox-connection) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox connection list`](#proxmox-connection-list) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox connection add`](#proxmox-connection-add) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox connection edit`](#proxmox-connection-edit) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox connection test`](#proxmox-connection-test) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox connection remove`](#proxmox-connection-remove) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox nodes`](#proxmox-nodes) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox node`](#proxmox-node) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox node show`](#proxmox-node-show) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox node service`](#proxmox-node-service) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox node service list`](#proxmox-node-service-list) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox node service start`](#proxmox-node-service-start) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox node service stop`](#proxmox-node-service-stop) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox node service restart`](#proxmox-node-service-restart) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox node service reload`](#proxmox-node-service-reload) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox node update`](#proxmox-node-update) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox node update list`](#proxmox-node-update-list) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox node update refresh`](#proxmox-node-update-refresh) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox node update changelog`](#proxmox-node-update-changelog) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox node update plan`](#proxmox-node-update-plan) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox node dns`](#proxmox-node-dns) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox node dns show`](#proxmox-node-dns-show) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox node dns set`](#proxmox-node-dns-set) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox node time`](#proxmox-node-time) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox node time show`](#proxmox-node-time-show) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox node time set`](#proxmox-node-time-set) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox node certificate`](#proxmox-node-certificate) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox node certificate list`](#proxmox-node-certificate-list) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox node log`](#proxmox-node-log) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox node task`](#proxmox-node-task) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox node task list`](#proxmox-node-task-list) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox node task show`](#proxmox-node-task-show) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox node power`](#proxmox-node-power) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox node power reboot`](#proxmox-node-power-reboot) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox node power shutdown`](#proxmox-node-power-shutdown) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox node console`](#proxmox-node-console) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox guests`](#proxmox-guests) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox guest`](#proxmox-guest) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox guest show`](#proxmox-guest-show) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox guest console`](#proxmox-guest-console) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox guest start`](#proxmox-guest-start) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox guest shutdown`](#proxmox-guest-shutdown) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox guest stop`](#proxmox-guest-stop) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox guest reboot`](#proxmox-guest-reboot) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox guest suspend`](#proxmox-guest-suspend) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox guest resume`](#proxmox-guest-resume) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox guest set`](#proxmox-guest-set) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox guest resize`](#proxmox-guest-resize) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox guest disk`](#proxmox-guest-disk) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox guest disk add`](#proxmox-guest-disk-add) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox guest disk move`](#proxmox-guest-disk-move) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox guest disk remove`](#proxmox-guest-disk-remove) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox guest media`](#proxmox-guest-media) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox guest boot`](#proxmox-guest-boot) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox guest cloudinit`](#proxmox-guest-cloudinit) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox guest cloudinit set`](#proxmox-guest-cloudinit-set) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox guest cloudinit drive`](#proxmox-guest-cloudinit-drive) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox guest cloudinit regenerate`](#proxmox-guest-cloudinit-regenerate) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox guest cloudinit dump`](#proxmox-guest-cloudinit-dump) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox guest nic`](#proxmox-guest-nic) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox guest nic add`](#proxmox-guest-nic-add) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox guest nic set`](#proxmox-guest-nic-set) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox guest nic remove`](#proxmox-guest-nic-remove) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox guest clone`](#proxmox-guest-clone) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox guest migrate`](#proxmox-guest-migrate) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox guest remove`](#proxmox-guest-remove) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox vm`](#proxmox-vm) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox vm create`](#proxmox-vm-create) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox ct`](#proxmox-ct) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox ct create`](#proxmox-ct-create) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox snapshot`](#proxmox-snapshot) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox snapshot list`](#proxmox-snapshot-list) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox snapshot create`](#proxmox-snapshot-create) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox snapshot rollback`](#proxmox-snapshot-rollback) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox snapshot remove`](#proxmox-snapshot-remove) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox backup`](#proxmox-backup) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox backup list`](#proxmox-backup-list) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox backup create`](#proxmox-backup-create) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox backup update`](#proxmox-backup-update) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox backup remove`](#proxmox-backup-remove) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox backup restore`](#proxmox-backup-restore) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox backup job`](#proxmox-backup-job) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox backup job list`](#proxmox-backup-job-list) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox backup job show`](#proxmox-backup-job-show) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox backup job create`](#proxmox-backup-job-create) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox backup job update`](#proxmox-backup-job-update) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox backup job run`](#proxmox-backup-job-run) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox backup job remove`](#proxmox-backup-job-remove) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox backup uncovered`](#proxmox-backup-uncovered) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox image`](#proxmox-image) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox image list`](#proxmox-image-list) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox image targets`](#proxmox-image-targets) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox image catalog`](#proxmox-image-catalog) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox image download`](#proxmox-image-download) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox image upload`](#proxmox-image-upload) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox image template`](#proxmox-image-template) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox image remove`](#proxmox-image-remove) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox snippet`](#proxmox-snippet) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox snippet list`](#proxmox-snippet-list) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox snippet show`](#proxmox-snippet-show) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox snippet write`](#proxmox-snippet-write) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox snippet remove`](#proxmox-snippet-remove) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox bridges`](#proxmox-bridges) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox network`](#proxmox-network) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox network list`](#proxmox-network-list) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox network show`](#proxmox-network-show) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox network create`](#proxmox-network-create) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox network set`](#proxmox-network-set) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox network remove`](#proxmox-network-remove) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox network apply`](#proxmox-network-apply) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox network revert`](#proxmox-network-revert) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox storage`](#proxmox-storage) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox storage list`](#proxmox-storage-list) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox storage show`](#proxmox-storage-show) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox storage create`](#proxmox-storage-create) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox storage set`](#proxmox-storage-set) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox storage remove`](#proxmox-storage-remove) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox access`](#proxmox-access) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox access user`](#proxmox-access-user) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox access user list`](#proxmox-access-user-list) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox access user show`](#proxmox-access-user-show) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox access user create`](#proxmox-access-user-create) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox access user set`](#proxmox-access-user-set) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox access user remove`](#proxmox-access-user-remove) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox access group`](#proxmox-access-group) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox access group list`](#proxmox-access-group-list) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox access group create`](#proxmox-access-group-create) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox access group set`](#proxmox-access-group-set) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox access group remove`](#proxmox-access-group-remove) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox access role`](#proxmox-access-role) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox access role list`](#proxmox-access-role-list) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox access role show`](#proxmox-access-role-show) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox access role create`](#proxmox-access-role-create) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox access role set`](#proxmox-access-role-set) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox access role remove`](#proxmox-access-role-remove) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox access token`](#proxmox-access-token) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox access token list`](#proxmox-access-token-list) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox access token create`](#proxmox-access-token-create) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox access token set`](#proxmox-access-token-set) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox access token remove`](#proxmox-access-token-remove) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox access acl`](#proxmox-access-acl) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox access acl list`](#proxmox-access-acl-list) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox access acl grant`](#proxmox-access-acl-grant) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox access acl revoke`](#proxmox-access-acl-revoke) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox access permissions`](#proxmox-access-permissions) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox firewall`](#proxmox-firewall) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox firewall show`](#proxmox-firewall-show) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox firewall rule`](#proxmox-firewall-rule) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox firewall rule list`](#proxmox-firewall-rule-list) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox firewall rule add`](#proxmox-firewall-rule-add) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox firewall rule set`](#proxmox-firewall-rule-set) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox firewall rule move`](#proxmox-firewall-rule-move) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox firewall rule remove`](#proxmox-firewall-rule-remove) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox firewall group`](#proxmox-firewall-group) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox firewall group list`](#proxmox-firewall-group-list) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox firewall group show`](#proxmox-firewall-group-show) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox firewall group create`](#proxmox-firewall-group-create) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox firewall group set`](#proxmox-firewall-group-set) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox firewall group remove`](#proxmox-firewall-group-remove) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox firewall alias`](#proxmox-firewall-alias) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox firewall alias list`](#proxmox-firewall-alias-list) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox firewall alias create`](#proxmox-firewall-alias-create) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox firewall alias set`](#proxmox-firewall-alias-set) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox firewall alias remove`](#proxmox-firewall-alias-remove) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox firewall ipset`](#proxmox-firewall-ipset) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox firewall ipset list`](#proxmox-firewall-ipset-list) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox firewall ipset show`](#proxmox-firewall-ipset-show) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox firewall ipset create`](#proxmox-firewall-ipset-create) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox firewall ipset remove`](#proxmox-firewall-ipset-remove) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox firewall ipset add`](#proxmox-firewall-ipset-add) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox firewall ipset delete`](#proxmox-firewall-ipset-delete) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox firewall options`](#proxmox-firewall-options) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox firewall options set`](#proxmox-firewall-options-set) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox firewall macros`](#proxmox-firewall-macros) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox firewall log`](#proxmox-firewall-log) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox cluster`](#proxmox-cluster) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox cluster status`](#proxmox-cluster-status) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox cluster options`](#proxmox-cluster-options) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox cluster options show`](#proxmox-cluster-options-show) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox cluster options set`](#proxmox-cluster-options-set) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox cluster create`](#proxmox-cluster-create) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox cluster join-info`](#proxmox-cluster-join-info) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox cluster join`](#proxmox-cluster-join) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox cluster node`](#proxmox-cluster-node) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox cluster node remove`](#proxmox-cluster-node-remove) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox ha`](#proxmox-ha) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox ha status`](#proxmox-ha-status) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox ha resource`](#proxmox-ha-resource) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox ha resource list`](#proxmox-ha-resource-list) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox ha resource show`](#proxmox-ha-resource-show) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox ha resource add`](#proxmox-ha-resource-add) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox ha resource set`](#proxmox-ha-resource-set) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox ha resource remove`](#proxmox-ha-resource-remove) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox ha resource migrate`](#proxmox-ha-resource-migrate) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox ha resource relocate`](#proxmox-ha-resource-relocate) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox ha group`](#proxmox-ha-group) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox ha group list`](#proxmox-ha-group-list) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox ha group show`](#proxmox-ha-group-show) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox ha group create`](#proxmox-ha-group-create) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox ha group set`](#proxmox-ha-group-set) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox ha group remove`](#proxmox-ha-group-remove) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox disk`](#proxmox-disk) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox disk list`](#proxmox-disk-list) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox disk show`](#proxmox-disk-show) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox disk init`](#proxmox-disk-init) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox disk wipe`](#proxmox-disk-wipe) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox disk pool`](#proxmox-disk-pool) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox disk pool list`](#proxmox-disk-pool-list) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox disk pool show`](#proxmox-disk-pool-show) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox disk pool create`](#proxmox-disk-pool-create) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox disk pool remove`](#proxmox-disk-pool-remove) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox metrics`](#proxmox-metrics) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox metrics node`](#proxmox-metrics-node) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox metrics guest`](#proxmox-metrics-guest) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox metrics storage`](#proxmox-metrics-storage) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox metrics top`](#proxmox-metrics-top) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox metrics forecast`](#proxmox-metrics-forecast) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox node guests`](#proxmox-node-guests) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox node guests start`](#proxmox-node-guests-start) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox node guests stop`](#proxmox-node-guests-stop) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox node guests migrate`](#proxmox-node-guests-migrate) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox pool`](#proxmox-pool) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox pool list`](#proxmox-pool-list) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox pool show`](#proxmox-pool-show) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox pool create`](#proxmox-pool-create) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox pool set`](#proxmox-pool-set) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox pool add`](#proxmox-pool-add) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox pool drop`](#proxmox-pool-drop) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox pool remove`](#proxmox-pool-remove) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox tag`](#proxmox-tag) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox tag list`](#proxmox-tag-list) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox tag show`](#proxmox-tag-show) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox tag add`](#proxmox-tag-add) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox tag remove`](#proxmox-tag-remove) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox bulk`](#proxmox-bulk) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox bulk plan`](#proxmox-bulk-plan) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox bulk start`](#proxmox-bulk-start) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox bulk shutdown`](#proxmox-bulk-shutdown) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox bulk stop`](#proxmox-bulk-stop) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox bulk reboot`](#proxmox-bulk-reboot) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`proxmox bulk suspend`](#proxmox-bulk-suspend) | ✓ | – | – | – | ✓ | ✓ | ✓ |
| [`ansible`](#ansible) | ✓ | ✓ | – | ✓ | ✓ | ✓ | ✓ |
| [`ansible project`](#ansible-project) | ✓ | ✓ | – | ✓ | ✓ | ✓ | ✓ |
| [`ansible project add`](#ansible-project-add) | ✓ | ✓ | – | ✓ | ✓ | ✓ | ✓ |
| [`ansible project init`](#ansible-project-init) | ✓ | ✓ | – | ✓ | ✓ | ✓ | ✓ |
| [`ansible project list`](#ansible-project-list) | ✓ | ✓ | – | ✓ | ✓ | ✓ | ✓ |
| [`ansible project show`](#ansible-project-show) | ✓ | ✓ | – | ✓ | ✓ | ✓ | ✓ |
| [`ansible project remove`](#ansible-project-remove) | ✓ | ✓ | – | ✓ | ✓ | ✓ | ✓ |
| [`ansible inventory`](#ansible-inventory) | ✓ | ✓ | – | ✓ | ✓ | ✓ | ✓ |
| [`ansible inventory show`](#ansible-inventory-show) | ✓ | ✓ | – | ✓ | ✓ | ✓ | ✓ |
| [`ansible host`](#ansible-host) | ✓ | ✓ | – | ✓ | ✓ | ✓ | ✓ |
| [`ansible host show`](#ansible-host-show) | ✓ | ✓ | – | ✓ | ✓ | ✓ | ✓ |
| [`ansible host add`](#ansible-host-add) | ✓ | ✓ | – | ✓ | ✓ | ✓ | ✓ |
| [`ansible host set`](#ansible-host-set) | ✓ | ✓ | – | ✓ | ✓ | ✓ | ✓ |
| [`ansible host remove`](#ansible-host-remove) | ✓ | ✓ | – | ✓ | ✓ | ✓ | ✓ |
| [`ansible group`](#ansible-group) | ✓ | ✓ | – | ✓ | ✓ | ✓ | ✓ |
| [`ansible group add`](#ansible-group-add) | ✓ | ✓ | – | ✓ | ✓ | ✓ | ✓ |
| [`ansible group remove`](#ansible-group-remove) | ✓ | ✓ | – | ✓ | ✓ | ✓ | ✓ |
| [`ansible var`](#ansible-var) | ✓ | ✓ | – | ✓ | ✓ | ✓ | ✓ |
| [`ansible var set`](#ansible-var-set) | ✓ | ✓ | – | ✓ | ✓ | ✓ | ✓ |
| [`ansible var remove`](#ansible-var-remove) | ✓ | ✓ | – | ✓ | ✓ | ✓ | ✓ |
| [`ansible secret`](#ansible-secret) | ✓ | ✓ | – | ✓ | ✓ | ✓ | ✓ |
| [`ansible secret list`](#ansible-secret-list) | ✓ | ✓ | – | ✓ | ✓ | ✓ | ✓ |
| [`ansible secret show`](#ansible-secret-show) | ✓ | ✓ | – | ✓ | ✓ | ✓ | ✓ |
| [`ansible secret set`](#ansible-secret-set) | ✓ | ✓ | – | ✓ | ✓ | ✓ | ✓ |
| [`ansible secret generate`](#ansible-secret-generate) | ✓ | ✓ | – | ✓ | ✓ | ✓ | ✓ |
| [`ansible secret remove`](#ansible-secret-remove) | ✓ | ✓ | – | ✓ | ✓ | ✓ | ✓ |
| [`ansible secret scan`](#ansible-secret-scan) | ✓ | ✓ | – | ✓ | ✓ | ✓ | ✓ |
| [`ansible secret protect`](#ansible-secret-protect) | ✓ | ✓ | – | ✓ | ✓ | ✓ | ✓ |
| [`ansible playbook`](#ansible-playbook) | ✓ | ✓ | – | ✓ | ✓ | ✓ | ✓ |
| [`ansible playbook list`](#ansible-playbook-list) | ✓ | ✓ | – | ✓ | ✓ | ✓ | ✓ |
| [`ansible playbook show`](#ansible-playbook-show) | ✓ | ✓ | – | ✓ | ✓ | ✓ | ✓ |
| [`ansible playbook syntax`](#ansible-playbook-syntax) | ✓ | ✓ | – | ✓ | ✓ | ✓ | ✓ |
| [`ansible playbook simulate`](#ansible-playbook-simulate) | ✓ | ✓ | – | ✓ | ✓ | ✓ | ✓ |
| [`ansible playbook run`](#ansible-playbook-run) | ✓ | ✓ | – | ✓ | ✓ | ✓ | ✓ |
| [`ansible playbook retry`](#ansible-playbook-retry) | ✓ | ✓ | – | ✓ | ✓ | ✓ | ✓ |
| [`ansible playbook cancel`](#ansible-playbook-cancel) | ✓ | ✓ | – | ✓ | ✓ | ✓ | ✓ |
| [`ansible adhoc`](#ansible-adhoc) | ✓ | ✓ | – | ✓ | ✓ | ✓ | ✓ |
| [`ansible history`](#ansible-history) | ✓ | ✓ | – | ✓ | ✓ | ✓ | ✓ |
| [`ansible history list`](#ansible-history-list) | ✓ | ✓ | – | ✓ | ✓ | ✓ | ✓ |
| [`ansible history show`](#ansible-history-show) | ✓ | ✓ | – | ✓ | ✓ | ✓ | ✓ |
| [`ansible galaxy`](#ansible-galaxy) | ✓ | ✓ | – | ✓ | ✓ | ✓ | ✓ |
| [`ansible galaxy list`](#ansible-galaxy-list) | ✓ | ✓ | – | ✓ | ✓ | ✓ | ✓ |
| [`ansible galaxy install`](#ansible-galaxy-install) | ✓ | ✓ | – | ✓ | ✓ | ✓ | ✓ |
| [`ansible galaxy upgrade`](#ansible-galaxy-upgrade) | ✓ | ✓ | – | ✓ | ✓ | ✓ | ✓ |
| [`ansible galaxy remove`](#ansible-galaxy-remove) | ✓ | ✓ | – | ✓ | ✓ | ✓ | ✓ |
| [`ansible module`](#ansible-module) | ✓ | ✓ | – | ✓ | ✓ | ✓ | ✓ |
| [`ansible module list`](#ansible-module-list) | ✓ | ✓ | – | ✓ | ✓ | ✓ | ✓ |
| [`ansible module show`](#ansible-module-show) | ✓ | ✓ | – | ✓ | ✓ | ✓ | ✓ |
| [`ansible lint`](#ansible-lint) | ✓ | ✓ | – | ✓ | ✓ | ✓ | ✓ |
| [`ansible lint run`](#ansible-lint-run) | ✓ | ✓ | – | ✓ | ✓ | ✓ | ✓ |
| [`ansible lint fix`](#ansible-lint-fix) | ✓ | ✓ | – | ✓ | ✓ | ✓ | ✓ |
| [`ansible template`](#ansible-template) | ✓ | ✓ | – | ✓ | ✓ | ✓ | ✓ |
| [`ansible template list`](#ansible-template-list) | ✓ | ✓ | – | ✓ | ✓ | ✓ | ✓ |
| [`ansible template show`](#ansible-template-show) | ✓ | ✓ | – | ✓ | ✓ | ✓ | ✓ |
| [`ansible template apply`](#ansible-template-apply) | ✓ | ✓ | – | ✓ | ✓ | ✓ | ✓ |
| [`ansible ping`](#ansible-ping) | ✓ | ✓ | – | ✓ | ✓ | ✓ | ✓ |
| [`ansible facts`](#ansible-facts) | ✓ | ✓ | – | ✓ | ✓ | ✓ | ✓ |
| [`ansible doctor`](#ansible-doctor) | ✓ | ✓ | – | ✓ | ✓ | ✓ | ✓ |
| [`ansible key`](#ansible-key) | ✓ | ✓ | – | ✓ | ✓ | ✓ | ✓ |
| [`ansible key list`](#ansible-key-list) | ✓ | ✓ | – | ✓ | ✓ | ✓ | ✓ |
| [`ansible key set`](#ansible-key-set) | ✓ | ✓ | – | ✓ | ✓ | ✓ | ✓ |
| [`ansible key generate`](#ansible-key-generate) | ✓ | ✓ | – | ✓ | ✓ | ✓ | ✓ |
| [`ansible key rotate`](#ansible-key-rotate) | ✓ | ✓ | – | ✓ | ✓ | ✓ | ✓ |
| [`ansible key export`](#ansible-key-export) | ✓ | ✓ | – | ✓ | ✓ | ✓ | ✓ |
| [`ansible key import`](#ansible-key-import) | ✓ | ✓ | – | ✓ | ✓ | ✓ | ✓ |
| [`ansible key remove`](#ansible-key-remove) | ✓ | ✓ | – | ✓ | ✓ | ✓ | ✓ |
| [`swarm`](#swarm) | – | – | – | – | – | – | ✓ |
| [`swarm token`](#swarm-token) | – | – | – | – | – | – | ✓ |
| [`skill vercel`](#skill-vercel) | ✓ | ✓ | ✓ | – | ✓ | – | – |

Remote provides its own `init`. Remote, Omarchy, Linux and Server have the `tailscale` namespace, which manages services, Funnel, node settings and the session (spec 0049). Server adds `swarm`. Remote, Omarchy, Linux and Server have the service (`service` and the `--service` option) and the `docker` and `proxmox` namespaces. Linux and Server provide `security`. macOS and Windows register `ssh key` and `ssh test`. WSL registers the `distro` namespace, and `init`, `list`, `check` and `doctor` have their own meaning there. On Omarchy, `shell apply` uses Bash and preserves the distribution’s tmux settings. With `--preset`, Starship uses a separate SetupVibe file.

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

Exit codes `0`, `1`, `2`, `3`.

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
| `edition` | – | `remote`, `macos`, `windows`, `wsl`, `omarchy`, `linux`, `server` | – | yes | R, M, W, WS, O, L, S | Edition used by the TUI and by commands that omit the edition. |

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--dry-run` | – | flag | `false` | no | R, M, W, WS, O, L, S | Show what would run without changing anything. |

With `--dry-run`, the command applies the same refusals, answers `data.dryRun: true` and does not write the file.

Exit codes `0`, `1`, `2`, `11`, `12`.

#### Example

```bash
setupvibe edition set linux
```

```bash
setupvibe edition set server --dry-run --json
```

### `tui`

Open the terminal interface at the module you need.

```bash
setupvibe <edition> tui [options]
```

![Linux home screen with seven module cards and the suggested next step](../images/tui/linux-inicio.png)

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--tab` `<tab>` | – | `overview`, `inventory`, `user`, `doctor`, `logs`, `tailscale`, `machine`, `about`, `ansible` (all except Windows), `wsl` (Windows and WSL), `qemu` (Omarchy), `proxmox`, `docker` and `service` (Remote, Omarchy, Linux and Server) | `tui.initialTab` / `overview` | no | R, M, W, WS, O, L, S | Initial tab. Overrides `tui.initialTab` from `settings.json`. WSL accepts only `overview`, `logs`, `tailscale`, `machine`, `about`, `wsl` and `ansible`. |

Exit codes `0`, `1`, `2`, `8`, `11`, `12`.

#### Example

```bash
setupvibe linux tui --tab inventory
```

### `system`

Inspect the detected system and check for a newer release.

```bash
setupvibe <edition> system [options]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--no-update-check` | – | flag | `false` | no | R, M, W, WS, O, L, S | Skip the update check. |

Exit codes `0`, `1`, `2`, `11`, `12`.

#### Example

```bash
setupvibe linux system
```

### `init`

#### Linux, Server, Omarchy

Check the requirements and install build dependencies and mise.

```bash
setupvibe <edition> init [options]
```

##### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--dry-run` | – | flag | `false` | no | L, S, O | Show what would run without changing anything. |
| `--verbose` | – | flag | `SETUPVIBE_VERBOSE` | no | L, S, O | Show the full output of every command as it runs. |
| `--cache-dir` `<dir>` | – | text | `SETUPVIBE_CACHE_DIR` / `network.cacheDir` | no | L, S, O | Reuse downloads from this folder across runs and machines. |
| `--ca-file` `<file>` | – | text | `SETUPVIBE_CA_FILE` / `network.caFile` | no | L, S, O | Extra CA bundle for corporate networks. |
| `--skip-network-check` | – | flag | `false` | no | L, S, O | Internal. Skip the network and clock check. |

Exit codes `0`, `1`, `2`, `5`, `10`, `11`, `12`, `13`, `14`.

##### Example

```bash
setupvibe linux init --dry-run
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

#### macOS and Windows

Prepare the current account and check the components of the native kit.

```bash
setupvibe <edition> init [options]
```

##### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--dry-run` | – | flag | `false` | no | M, W | Show what would run without changing anything. |
| `--non-interactive` | – | flag | `false` | no | M, W | Run without dialogs. |
| `--allow-elevation` | – | flag | `false` | no | M, W | Allow system operations that need sudo or UAC. |
| `--config` `<file>` | – | text | – | no | M, W | JSON answers with optional git.name and git.email. |

Exit codes `0`, `1`, `2`, `3`, `5`, `6`, `10`, `11`, `12`, `13`, `20`, `30`.

##### Example

```bash
setupvibe macos init --dry-run
```

#### WSL

Enable WSL 2 and create or adopt the Debian distribution.

```bash
setupvibe wsl init [name] [options]
```

##### Positional arguments

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | text | `Debian` | no | WS | Distribution name. Default: Debian. |

##### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--dry-run` | – | flag | `false` | no | WS | Show what would run without changing anything. |

Exit codes `0`, `1`, `2`, `3`, `6`, `7`, `10`, `11`, `20`, `30`.

##### Example

```bash
setupvibe wsl init --dry-run
```

### `auto`

Install a profile and its dependencies using answers from the command line, environment or a file.

On Windows, `auto` prepares the selection without dialogs. `--profile` starts from the `essencial` kit or the empty `none` profile, and `--config` reads the answers exported by `config export`.

```bash
setupvibe <edition> auto [options]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--user` `<name>` | – | text | `SETUPVIBE_USER` | no | R, O, L, S (effect in S) | Optional working user for root Server runs: created with sudo, then auto continues as that user. |
| `--password-stdin` | – | flag | `false` | no | R, O, L, S (effect in S) | Read the new Linux account password as one line from a pipe. |
| `--ssh-key` `<key-or-file>` | – | text | `SETUPVIBE_SSH_KEY` | no | R, O, L, S (effect in S) | SSH public key for the working user. |
| `--git-name` `<name>` | – | text | `SETUPVIBE_GIT_NAME` | no | R, M, O, L, S | Git `user.name`. |
| `--git-email` `<email>` | – | text | `SETUPVIBE_GIT_EMAIL` | no | R, M, O, L, S | Git `user.email`. |
| `--profile` `<name>` | – | text | `SETUPVIBE_PROFILE` / all items | no | R, M, W, O, L, S | Inventory profile; the whole inventory when omitted. |
| `--only` `<ids>` | – | text | `SETUPVIBE_ONLY` / `[]` | no | R, M, W, O, L, S | Comma-separated items to add. |
| `--exclude` `<ids>` | – | text | `SETUPVIBE_EXCLUDE` / `[]` | no | R, M, W, O, L, S | Comma-separated items to leave out. |
| `--tailscale-authkey` `<key>` | – | text | `TAILSCALE_AUTHKEY` | no | R, M, O, L, S | Tailscale auth key; prefer the `TAILSCALE_AUTHKEY` variable. |
| `--manager` | – | flag | `SETUPVIBE_SWARM_MANAGER` | no | R, O, L, S (effect in S) | initialize Docker Swarm as manager. |
| `--join` `<token>` | – | text | `SETUPVIBE_SWARM_TOKEN` | no | R, O, L, S (effect in S) | join a swarm; prefer `SETUPVIBE_SWARM_TOKEN`. |
| `--advertise-addr` `<address>` | – | text | `SETUPVIBE_SWARM_ADVERTISE_ADDR` | with `--join` on Server | R, O, L, S (effect in S) | Swarm advertise address, or the manager address with `--join`. |
| `--timezone` `<zone>` | – | text | `SETUPVIBE_TIMEZONE` | no | R, M, O, L, S | Time zone, such as America/Sao_Paulo. |
| `--reboot` | – | flag | `SETUPVIBE_REBOOT` | no | R, M, O, L, S | Restart when needed and resume automatically. |
| `--keep-nopasswd` | – | flag | `SETUPVIBE_KEEP_NOPASSWD` | no | R, O, L, S (effect in S) | Keep the sudo rule without password created by auto. |
| `--encrypted-network` | – | flag | `SETUPVIBE_SWARM_ENCRYPTED` | no | R, O, L, S (effect in S) | encrypt the traffic of the overlay network. |
| `--pm2-autostart` | – | flag | `SETUPVIBE_PM2_AUTOSTART` | no | R, M, O, L, S | Start PM2 and its saved apps at boot. |
| `--tailscale-ssh` | – | flag | `SETUPVIBE_TAILSCALE_SSH` | no | R, M, O, L, S | Turn on Tailscale SSH after joining the tailnet. |
| `--config` `<file>` | – | text | – | no | R, M, W, O, L, S | Answers file in the `config export` format, without secrets. |
| `--plan` `<file>` | – | text | – | no | R, M, W, O, L, S | Write the plan as JSON to a file and exit without changes. |
| `--dry-run` | – | flag | `false` | no | R, M, W, O, L, S | Print the plan without changing anything. |
| `--confirm-security` | – | flag | `false` | no | R, M, O, L, S (effect in S) | Confirm Server firewall, fail2ban and SSH changes on a machine with a graphical session. |
| `--verbose` | – | flag | `SETUPVIBE_VERBOSE` | no | R, M, O, L, S | Show the full output of every command as it runs. |
| `--cache-dir` `<dir>` | – | text | `SETUPVIBE_CACHE_DIR` / `network.cacheDir` | no | R, M, O, L, S | Reuse downloads from this folder across runs and machines. |
| `--ca-file` `<file>` | – | text | `SETUPVIBE_CA_FILE` / `network.caFile` | no | R, M, O, L, S | Extra CA bundle for corporate networks. |
| `--skip-network-check` | – | flag | `false` | no | L, S, O, R, M | Skips the network and clock check, for offline mirrors and caches; the downloads still need their sources. |
| `--non-interactive` | – | flag | `false` | no | W | Run without dialogs. |
| `--allow-elevation` | – | flag | `false` | no | W | Allow system operations that need sudo or UAC. |

Exit codes `0`, `1`, `2`, `3`, `5`, `6`, `10`, `11`, `12`, `13`, `14`, `20`, `30`, `130`.

#### Example

```bash
setupvibe linux auto --profile essencial --dry-run
```

### `list`

List available items and their status on this machine.

On Windows, `list` shows the kit and the optional CLIs. On WSL, `list` shows the distributions registered on the Windows host; see [`distro list`](#distro-list).

```bash
setupvibe <edition> list [options]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--category` `<id>` | – | text | all | no | R, M, W, O, L, S | Only one category. |
| `--check` | – | flag | `false` | no | R, M, O, L, S | Also run each selected item's check. |
| `--available` | – | flag | `false` | no | WS | List the images offered for installation. |

Exit codes `0`, `1`, `2`, `3`, `6`, `11`, `12`.

#### Example

```bash
setupvibe linux list
```

### `show`

Show the sheet of one inventory item: long description, versions, install date, method, program, site, documentation, dependencies, what requires it, bundles and the terminal command. It is the same sheet as the item screen of the TUI, the Inventory drawer of the web, the route `GET /api/v1/inventory/{id}` and the `item` tool of the MCP.

```bash
setupvibe <edition> show <item> [--json]
```

#### Positional arguments

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `item` | – | text | – | yes | R, M, W, O, L, S | Id of the item in the inventory of the edition. |

Exit codes `0`, `1`, `2`, `6`, `11`, `12`.

#### Example

```bash
setupvibe linux show composer
```

### `install`

Install selected items and dependencies, or an external tool through mise.

On Windows, `install` installs or adopts items from the Windows catalog.

```bash
setupvibe <edition> install <items>... [options]
```

#### Positional arguments

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `items` | – | text (repeatable) | – | yes | R, M, W, O, L, S | Item ids, or one mise tool with `--external` (tool or tool@version). |

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--external` | – | flag | `false` | no | R, M, L, S | Install a mise tool that is not in the inventory; the version is pinned and recorded in `external.json`. |
| `--force` | – | flag | `false` | no | R, M, O, L, S | Reinstall items that already pass their check. |
| `--dry-run` | – | flag | `false` | no | R, M, W, O, L, S | Show what would run without changing anything. |
| `--confirm-security` | – | flag | `false` | no | R, M, O, L, S (effect in S) | Confirm Server firewall, fail2ban and SSH changes on a machine with a graphical session. |
| `--verbose` | – | flag | `SETUPVIBE_VERBOSE` | no | R, M, O, L, S | Show the full output of every command as it runs. |
| `--cache-dir` `<dir>` | – | text | `SETUPVIBE_CACHE_DIR` / `network.cacheDir` | no | R, M, O, L, S | Reuse downloads from this folder across runs and machines. |
| `--ca-file` `<file>` | – | text | `SETUPVIBE_CA_FILE` / `network.caFile` | no | R, M, O, L, S | Extra CA bundle for corporate networks. |
| `--non-interactive` | – | flag | `false` | no | W | Run without dialogs. |
| `--allow-elevation` | – | flag | `false` | no | W | Allow system operations that need sudo or UAC. |

Exit codes `0`, `1`, `2`, `3`, `5`, `6`, `10`, `11`, `12`, `13`, `20`, `30`, `130`.

#### Example

```bash
setupvibe linux install node --dry-run
```

### `remove`

Remove selected items or an external tool installed through mise.

On Windows, `remove` is not available yet for the Windows catalog.

```bash
setupvibe <edition> remove <items>... [options]
```

#### Positional arguments

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `items` | – | text (repeatable) | – | yes | R, M, W, O, L, S | Item ids, or one tool with `--external`. |

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--external` | – | flag | `false` | no | R, M, W, L, S | Remove an app installed outside the inventory. |
| `--include-native` | – | flag | `false` | no | R, M, W, O, L, S | Also remove packages installed by the system package manager. |
| `--force` | – | flag | `false` | no | R, M, W, O, L, S | Remove even when other selected items require it, or when init found the item on the machine before SetupVibe. |
| `--yes` | `-y` | flag | `false` | without interactive confirmation when applying | R, M, W, O, L, S | Do not ask for confirmation. |
| `--dry-run` | – | flag | `false` | no | R, M, W, O, L, S | Show what would run without changing anything. |

Exit codes `0`, `1`, `2`, `6`, `10`, `11`, `12`, `13`, `130`.

#### Example

```bash
setupvibe linux remove node --dry-run
```

### `update`

Update selected items whose pinned version has changed in this edition.

On Windows, `update` is not available yet for the Windows catalog.

```bash
setupvibe <edition> update [options]
```

#### Positional arguments

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `items` | – | text (repeatable) | outdated items | no | R, M, W, O, L, S | IDs of the items to update; without them, every selected item whose pinned version changed. |

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--dry-run` | – | flag | `false` | no | R, M, W, O, L, S | Show what would run without changing anything. |
| `--confirm-security` | – | flag | `false` | no | R, M, W, O, L, S (effect in S) | Confirm Server firewall, fail2ban and SSH changes on a machine with a graphical session. |
| `--verbose` | – | flag | `SETUPVIBE_VERBOSE` | no | R, M, W, O, L, S | Show the full output of every command as it runs. |
| `--cache-dir` `<dir>` | – | text | `SETUPVIBE_CACHE_DIR` / `network.cacheDir` | no | R, M, W, O, L, S | Reuse downloads from this folder across runs and machines. |
| `--ca-file` `<file>` | – | text | `SETUPVIBE_CA_FILE` / `network.caFile` | no | R, M, W, O, L, S | Extra CA bundle for corporate networks. |

Exit codes `0`, `1`, `2`, `3`, `10`, `11`, `12`, `13`, `130`.

#### Example

```bash
setupvibe linux update --dry-run
```

### `check`

Check installed items against their pinned versions.

On Windows, `check` checks the version and the executable of each selected item. On WSL, `check` confirms that Windows can run WSL 2 distributions and exits with 10 when it cannot.

```bash
setupvibe <edition> check [items]... [options]
```

#### Positional arguments

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `items` | – | text (repeatable) | selection / `essencial` | no | R, M, W, O, L, S | Item ids to check; the selection when omitted. |

Exit codes `0`, `1`, `2`, `3`, `6`, `10`, `11`, `12`.

#### Example

```bash
setupvibe linux check
```

### `bundle`

Manage the install bundles: named groups of inventory items that install together (spec 0051).

```bash
setupvibe <edition> bundle <subcommand> [options]
```

Accepts only the global options.

Exit codes `0`, `1`, `2`, `11`, `12`.

### `bundle list`

Show the bundles of the edition with installed/total, the state and what is missing.

```bash
setupvibe <edition> bundle list [options]
```

Accepts only the global options.

Exit codes `0`, `1`, `11`, `12`.

### `bundle show`

Show the items of one bundle, in order, with the status of each one.

```bash
setupvibe <edition> bundle show <id> [options]
```

#### Positional arguments

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | – | text | – | yes | R, M, O, L, S | Bundle id, as `bundle list` shows it. |

Exit codes `0`, `1`, `6`, `11`, `12`.

### `bundle install`

Install a bundle, only the items not installed yet, through the inventory `install`, with plan and confirmation.

```bash
setupvibe <edition> bundle install <id> [--exclude <items>] [options]
```

#### Positional arguments

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | – | text | – | yes | R, M, O, L, S | Bundle id. |

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--exclude` | – | text (commas) | – | no | R, M, O, L, S | Items of the bundle to leave out. |
| `--force` | – | flag | `false` | no | R, M, O, L, S | Reinstall items that already pass their check. |
| `--dry-run` | – | flag | `false` | no | R, M, O, L, S | Show the plan before running. |
| `--confirm-security` | – | flag | `false` | no | R, M, O, L, S | Confirm firewall and SSH of the Security bundle. |

Exit codes `0`, `1`, `2`, `3`, `6`, `10`, `11`, `12`, `13`, `130`.

#### Example

```bash
setupvibe linux bundle install laravel --exclude pnpm --dry-run
```

### `languages`

Choose the version of the languages mise installs (spec 0077).

```bash
setupvibe <edition> languages <subcommand> [options]
```

Accepts only the global options.

Exit codes `0`, `1`, `2`, `11`, `12`.

### `languages list`

Show the version choice of each language, the recommended one and the effective one.

```bash
setupvibe <edition> languages list [options]
```

Accepts only the global options.

Exit codes `0`, `1`, `11`, `12`.

### `languages versions`

Show the stable lines mise knows for one language.

```bash
setupvibe <edition> languages versions <item> [--limit <n>] [options]
```

Accepts only the global options.

Exit codes `0`, `1`, `5`, `6`, `11`, `12`.

### `languages set`

Store the version choice of one language: `recommended`, `latest`, `line:<line>` or `exact:<version>`.

```bash
setupvibe <edition> languages set <item> <choice> [options]
```

Accepts only the global options.

Exit codes `0`, `1`, `2`, `5`, `6`, `11`, `12`.

### `shell`

Manage the shell configuration written by SetupVibe.

```bash
setupvibe <edition> shell <subcommand> [options]
```

Only global options apply.

Exit codes `0`, `1`, `2`, `11`, `12`.

#### Example

```bash
setupvibe linux shell --help
```

### `shell apply`

Apply shell blocks and prompt settings supported by the edition.

```bash
setupvibe <edition> shell apply [options]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--dry-run` | – | flag | `false` | no | R, M, O, L, S | Show what would run without changing anything. |
| `--preset` `<name>` | – | text | existing settings or edition default | no | R, M, O, L, S | Apply a preset from starship preset `--list`. |

Exit codes `0`, `1`, `2`, `10`, `11`, `12`, `13`.

#### Example

```bash
setupvibe linux shell apply --dry-run
```

### `shell remove`

Remove SetupVibe blocks from shell and tmux startup files.

```bash
setupvibe <edition> shell remove [options]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--dry-run` | – | flag | `false` | no | R, M, O, L, S | Show what would run without changing anything. |

Exit codes `0`, `1`, `2`, `10`, `11`, `12`.

#### Example

```bash
setupvibe linux shell remove --dry-run
```

### `migrate`

Migrate a SetupVibe 1 environment to SetupVibe 2.

```bash
setupvibe <edition> migrate [options]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--dry-run` | – | flag | `false` | no | R, M, W, L, S | Show what would run without changing anything. |
| `--remove-legacy` `<items>` | – | text | – | no | R, M, W, L, S | Without a terminal, SetupVibe 1 duplicates to remove: go, rbenv, npm-global, nodesource or all. |

Exit codes `0`, `1`, `2`, `10`, `11`, `12`, `13`.

#### Example

```bash
setupvibe linux migrate --dry-run
```

In the TUI, the Migration screen (key `M`) and, in the web, the `/migrate` page run the same command while the migration is possible. They read `GET /api/v1/migration` and the read-only `migration_status` MCP tool, present in the seven editions, which answers `reason: "no-capability"` on WSL and Omarchy. See `<edition>/docs/tui.md` and `<edition>/docs/mcp.md`.

### `upgrade`

Check the release channel or replace the binary with a verified release.

```bash
setupvibe <edition> upgrade [options]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--check` | – | flag | `false` | no | R, M, W, WS, O, L, S | Only report whether an upgrade exists. |
| `--channel` `<channel>` | – | `stable`, `beta` | `config.json` / `stable` | no | R, M, W, WS, O, L, S | Release channel; stable by default. |

Exit codes `0`, `1`, `2`, `5`, `7`, `11`, `12`.

#### Example

```bash
setupvibe linux upgrade --check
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
| `args` | – | text (repeatable) | – | no | L, S | Arguments for skills, after --, such as: -- add owner/repo -g |

Exit codes `0`, `1`, `2`, `11`, `12`.

#### Example

```bash
setupvibe linux skill -- list
```

### `skill list`

List catalog skills with revision, state and destination for one agent and scope.

```bash
setupvibe <edition> skill list [id] [options]
```

#### Positional arguments

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | – | text | whole catalog | no | R, M, W, O | ID of a catalog skill or of the `promovaweb` and `recommended` groups. |

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--agent` `<agent>` | – | `codex`, `claude-code`, `opencode`, `antigravity-cli` | `codex` | no | R, M, W, O | Agent that reads the skill. |
| `--scope` `<scope>` | – | `project`, `user` | `project` | no | R, M, W, O | Project of the current folder or the session account. |

Exit codes `0`, `1`, `2`, `3`, `6`, `7`, `10`, `11`, `12`.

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
| `id` | – | text | – | yes | R, M, W, O | ID of a catalog skill or of the `promovaweb` and `recommended` groups. |

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--agent` `<agent>` | – | `codex`, `claude-code`, `opencode`, `antigravity-cli` | `codex` | no | R, M, W, O | Agent that reads the skill after installation. |
| `--scope` `<scope>` | – | `project`, `user` | `project` | no | R, M, W, O | Project of the current folder or the session account. |
| `--dry-run` | – | flag | `false` | no | R, M, W, O | Show the plan without writing anything. |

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
| `id` | – | text | whole catalog | no | R, M, W, O | ID of a catalog skill or of the `promovaweb` and `recommended` groups. |

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--agent` `<agent>` | – | `codex`, `claude-code`, `opencode`, `antigravity-cli` | `codex` | no | R, M, W, O | Agent that reads the skill. |
| `--scope` `<scope>` | – | `project`, `user` | `project` | no | R, M, W, O | Project of the current folder or the session account. |
| `--dry-run` | – | flag | `false` | no | R, M, W, O | Show the plan without writing anything. |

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
| `id` | – | text | – | yes | R, M, W, O | ID of a catalog skill or of the `promovaweb` and `recommended` groups. |

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--agent` `<agent>` | – | `codex`, `claude-code`, `opencode`, `antigravity-cli` | `codex` | no | R, M, W, O | Agent that reads the skill. |
| `--scope` `<scope>` | – | `project`, `user` | `project` | no | R, M, W, O | Project of the current folder or the session account. |
| `--dry-run` | – | flag | `false` | no | R, M, W, O | Show the plan without writing anything. |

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

Exit codes .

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
| `--output` `<file>` | – | text | stdout | no | R, M, W, WS, O, L, S | Write the report to a file. |

Exit codes `0`, `1`, `2`, `11`, `12`.

#### Example

```bash
setupvibe linux report --output setupvibe-report.md
```

### `self`

Manage SetupVibe itself.

```bash
setupvibe <edition> self <subcommand> [options]
```

Only global options apply.

Exit codes `0`, `1`, `2`, `11`, `12`.

#### Example

```bash
setupvibe linux self --help
```

### `self uninstall`

Remove the SetupVibe binary, shell blocks and state files.

```bash
setupvibe <edition> self uninstall [options]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--items` | – | flag | `false` | no | R, M, W, O, L, S | Also remove the selected items installed in the user's space. |
| `--keep-data` | – | flag | `false` | no | R, M, W, O, L, S | Keep ~/.setupvibe (state, logs and backups). |
| `--yes` | `-y` | flag | `false` | without interactive confirmation when applying | R, M, W, O, L, S | Do not ask for confirmation. |
| `--dry-run` | – | flag | `false` | no | R, M, W, O, L, S | Show what would run without changing anything. |

Exit codes `0`, `1`, `2`, `10`, `11`, `12`, `13`, `130`.

#### Example

```bash
setupvibe linux self uninstall --dry-run
```

### `ssh`

Manage SSH public key access.

On macOS and Windows, `ssh key` creates and lists local keys, and `ssh test` checks key-based access.

```bash
setupvibe <edition> ssh <subcommand> [options]
```

Only global options apply.

Exit codes `0`, `1`, `2`, `11`, `12`.

#### Example

```bash
setupvibe linux ssh --help
```

### `ssh copy-id`

Authorize your OpenSSH public key on the target account.

```bash
setupvibe <edition> ssh copy-id <target> [options]
```

#### Positional arguments

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `target` | – | text | – | yes | R, M, W, O, L, S | user@host or host. |

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--port` `<port>` | – | text | `22` | no | R, M, W, O, L, S | SSH port; 22 by default. |
| `--key` `<file>` | – | text | `~/.ssh/id_ed25519.pub` / `~/.ssh/id_ecdsa.pub` / `~/.ssh/id_rsa.pub` | no | R, M, W, O, L, S | Public key file; the first of `~/.ssh/id_ed25519.pub`, id_ecdsa.pub, id_rsa.pub by default. |
| `--password-stdin` | – | flag | `false` | no | R, O, L, S | Read the remote password from `stdin` and answer with sshpass. |

Exit codes `0`, `1`, `2`, `6`, `10`, `11`, `12`.

#### Example

```bash
setupvibe linux ssh copy-id deploy@203.0.113.10
```

### `ssh key`

Manage the local SSH keys on macOS and Windows.

```bash
setupvibe <edition> ssh key <subcommand> [options]
```

Only global options apply.

Exit codes `0`, `1`, `2`, `11`, `12`.

#### Example

```bash
setupvibe macos ssh key list
```

### `ssh key list`

List public keys and their SHA-256 fingerprints.

```bash
setupvibe <edition> ssh key list [options]
```

Only global options apply.

Exit codes `0`, `1`, `2`, `6`, `10`, `11`, `12`.

#### Example

```bash
setupvibe macos ssh key list --json
```

### `ssh key create`

Create an Ed25519 pair with a name of your choice.

```bash
setupvibe <edition> ssh key create --name <name> [options]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--name` `<name>` | – | text | – | yes | M, W | Name of the new key in ~/.ssh. |
| `--no-passphrase` | – | flag | `false` | no | M, W | Allow a private key without a passphrase. |

Exit codes `0`, `1`, `2`, `4`, `6`, `11`, `12`.

#### Example

```bash
setupvibe macos ssh key create --name deploy
```

### `ssh test`

Test a key-based connection without asking for a password.

```bash
setupvibe <edition> ssh test <target> [options]
```

#### Positional arguments

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `target` | – | text | – | yes | M, W | Account and address of the SSH server. |

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--key` `<file.pub>` | – | text | – | no | M, W | Public key of the identity to use. |
| `--port` `<port>` | – | text | `22` | no | M, W | SSH server port (22 by default). |

Exit codes `0`, `1`, `2`, `6`, `10`, `11`, `12`.

#### Example

```bash
setupvibe macos ssh test deploy@203.0.113.10 --port 2222
```

### `distro`

Manage the WSL 2 distributions of this Windows user.

```bash
setupvibe wsl distro <subcommand> [options]
```

Only global options apply.

Exit codes `0`, `1`, `2`, `11`.

#### Example

```bash
setupvibe wsl distro list
```

### `distro list`

List registered distributions or the images offered online.

```bash
setupvibe wsl distro list [options]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--available` | – | flag | `false` | no | WS | Query the online catalog. |

Exit codes `0`, `1`, `2`, `3`, `6`, `11`.

#### Example

```bash
setupvibe wsl distro list --available
```

### `distro install`

Install Debian or adopt the Debian distribution with this name.

```bash
setupvibe wsl distro install <name> [options]
```

#### Positional arguments

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | text | – | yes | WS | WSL distribution name. |

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--dry-run` | – | flag | `false` | no | WS | Show what would run without changing anything. |

Exit codes `0`, `1`, `2`, `3`, `6`, `10`, `11`, `20`, `30`.

#### Example

```bash
setupvibe wsl distro install Debian --dry-run
```

### `distro status`

Show the registration and the guest state.

```bash
setupvibe wsl distro status <name> [options]
```

#### Positional arguments

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | text | – | yes | WS | WSL distribution name. |

Exit codes `0`, `1`, `2`, `3`, `6`, `11`.

#### Example

```bash
setupvibe wsl distro status Debian --json
```

### `distro start`

Start the distribution.

```bash
setupvibe wsl distro start <name> [options]
```

#### Positional arguments

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | text | – | yes | WS | WSL distribution name. |

Exit codes `0`, `1`, `2`, `3`, `6`, `11`, `30`.

#### Example

```bash
setupvibe wsl distro start Debian
```

### `distro stop`

Shut the distribution down.

```bash
setupvibe wsl distro stop <name> [options]
```

#### Positional arguments

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | text | – | yes | WS | WSL distribution name. |

Exit codes `0`, `1`, `2`, `3`, `6`, `11`, `30`.

#### Example

```bash
setupvibe wsl distro stop Debian
```

### `distro shell`

Open a terminal in the distribution.

```bash
setupvibe wsl distro shell <name> [options]
```

#### Positional arguments

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | text | – | yes | WS | WSL distribution name. |

Exit codes `0`, `1`, `2`, `3`, `6`, `8`, `11`.

#### Example

```bash
setupvibe wsl distro shell Debian
```

### `distro provision`

Prepare the Remote edition inside the Debian distribution.

```bash
setupvibe wsl distro provision <name> --user <login> [options]
```

#### Positional arguments

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | text | – | yes | WS | WSL distribution name. |

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--user` `<login>` | – | text | – | yes | WS | Personal Linux login in the guest. |
| `--ssh-key` `<key-or-file>` | – | text | – | no | WS | User public key, or the path of its file. |
| `--nopasswd` | – | flag | `false` | no | WS | Grant passwordless sudo while preparing the Remote edition. |
| `--dry-run` | – | flag | `false` | no | WS | Show what would run without changing anything. |

Exit codes `0`, `1`, `2`, `3`, `5`, `6`, `7`, `10`, `11`, `12`, `13`, `30`, `130`.

#### Example

```bash
setupvibe wsl distro provision Debian --user ana --ssh-key ./ana.pub --dry-run
```

### `distro export`

Export the distribution to a new file.

```bash
setupvibe wsl distro export <name> <file> [options]
```

#### Positional arguments

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | text | – | yes | WS | WSL distribution name. |
| `file` | – | text | – | yes | WS | Absolute path of the export file on a Windows drive. |

Exit codes `0`, `1`, `2`, `3`, `6`, `7`, `11`, `30`.

#### Example

```bash
setupvibe wsl distro export Debian C:\Backups\debian.tar
```

### `distro import`

Import an export file as a new WSL 2 distribution.

```bash
setupvibe wsl distro import <name> <file> --dir <folder> [options]
```

#### Positional arguments

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | text | – | yes | WS | WSL distribution name. |
| `file` | – | text | – | yes | WS | Absolute path of the export file on a Windows drive. |

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--dir` `<folder>` | – | text | – | yes | WS | Empty Windows folder for the imported disk. |
| `--dry-run` | – | flag | `false` | no | WS | Show what would run without changing anything. |

Exit codes `0`, `1`, `2`, `3`, `6`, `7`, `11`, `30`.

#### Example

```bash
setupvibe wsl distro import Debian-copia C:\Backups\debian.tar --dir C:\WSL\Debian-copia --dry-run
```

### `distro remove`

Unregister the distribution and erase its data after confirmation.

```bash
setupvibe wsl distro remove <name> --confirm <name> [options]
```

#### Positional arguments

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | text | – | yes | WS | WSL distribution name. |

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--confirm` `<name>` | – | text | – | yes | WS | Exact name of the target to remove. |
| `--dry-run` | – | flag | `false` | no | WS | Show what would run without changing anything. |

Exit codes `0`, `1`, `2`, `3`, `6`, `11`, `30`.

#### Example

```bash
setupvibe wsl distro remove Debian --confirm Debian --dry-run
```

### `qemu`

Create and run Debian virtual machines with KVM on Omarchy.

```bash
setupvibe <edition> qemu <subcommand> [options]
```

Exit codes `0`, `1`, `2`, `11`, `12`.

#### Example

```bash
setupvibe omarchy qemu doctor
```

### `qemu doctor`

Check KVM, the required programs, memory and disk.

```bash
setupvibe <edition> qemu doctor
```

Exit codes `0`, `1`, `2`, `3`, `11`, `12`.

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

Exit codes `0`, `1`, `2`, `3`, `6`, `10`, `11`, `12`, `30`.

#### Example

```bash
setupvibe omarchy qemu init
```

### `qemu iso`

Query and download the Debian installation media for QEMU.

```bash
setupvibe <edition> qemu iso <subcommand>
```

Exit codes `0`, `1`, `2`, `11`, `12`.

#### Example

```bash
setupvibe omarchy qemu iso list
```

### `qemu iso list`

List the cached Debian media.

```bash
setupvibe <edition> qemu iso list
```

Exit codes `0`, `1`, `2`, `3`, `11`, `12`.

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

Exit codes `0`, `1`, `2`, `3`, `6`, `11`, `12`, `14`, `30`.

#### Example

```bash
setupvibe omarchy qemu iso fetch debian
```

### `qemu vm`

Manage the Debian virtual machines with KVM.

```bash
setupvibe <edition> qemu vm <subcommand> [options]
```

Exit codes `0`, `1`, `2`, `11`, `12`.

#### Example

```bash
setupvibe omarchy qemu vm list
```

### `qemu vm list`

List the active definitions and the state of each VM.

```bash
setupvibe <edition> qemu vm list
```

Exit codes `0`, `1`, `2`, `3`, `6`, `11`, `12`.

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

Exit codes `0`, `1`, `2`, `3`, `6`, `11`, `12`.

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

Exit codes `0`, `1`, `2`, `3`, `6`, `11`, `12`, `14`, `30`.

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

Exit codes `0`, `1`, `2`, `3`, `6`, `7`, `11`, `12`, `30`.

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

Exit codes `0`, `1`, `2`, `3`, `6`, `10`, `11`, `12`, `30`.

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

Exit codes `0`, `1`, `2`, `3`, `6`, `11`, `12`, `30`.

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

Exit codes `0`, `1`, `2`, `3`, `6`, `8`, `11`, `12`.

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

### `qemu vm rekey`

Replace the SSH host key pinned for a VM, after showing the old and the new fingerprint (spec 0078).

```bash
setupvibe <edition> qemu vm rekey <name> --host-key <key> --confirm <name> [options]
```

#### Positional arguments

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | text | – | yes | O | VM name: up to 40 letters, digits, hyphens or underscores. |

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--host-key` `<key>` | – | text or path | – | yes | O | New host public key, read on the VM console, or the path of its `.pub` file. |
| `--confirm` `<name>` | – | text | – | yes | O | Exact VM name. |
| `--dry-run` | – | flag | `false` | no | O | Show the plan without writing anything. |

Exit codes `0`, `1`, `2`, `3`, `6`, `11`, `12`, `30`.

#### Example

```bash
setupvibe omarchy qemu vm rekey dev --host-key /home/ana/dev_host.pub --confirm dev --dry-run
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

Exit codes `0`, `1`, `2`, `3`, `6`, `11`, `12`, `30`.

#### Example

```bash
setupvibe omarchy qemu vm remove dev --confirm dev
```

### `pack`

Inspect and manage the Promovaweb pack for Omarchy.

```bash
setupvibe <edition> pack <subcommand> [options]
```

Exit codes `0`, `1`, `2`, `11`, `12`.

#### Example

```bash
setupvibe omarchy pack list
```

### `pack list`

List the packs and their components.

```bash
setupvibe <edition> pack list
```

Exit codes `0`, `1`, `2`, `11`, `12`.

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

Exit codes `0`, `1`, `2`, `6`, `11`, `12`.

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

Exit codes `0`, `1`, `2`, `3`, `6`, `7`, `11`, `12`, `14`, `30`.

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

Exit codes `0`, `1`, `2`, `3`, `6`, `7`, `11`, `12`, `14`, `30`.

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

Exit codes `0`, `1`, `2`, `3`, `6`, `7`, `11`, `12`, `14`, `30`.

#### Example

```bash
setupvibe omarchy pack remove promovaweb
```

### `user`

Inspect Linux accounts and manage their privileges.

```bash
setupvibe <edition> user <subcommand> [options]
```

![User list output with UID, GID, home directory and shell for each account](../images/cli/linux-user-list.png)

Only global options apply.

Exit codes `0`, `1`, `2`, `11`, `12`.

#### Example

```bash
setupvibe linux user --help
```

### `user list`

List NSS accounts or inspect one by its exact name.

```bash
setupvibe <edition> user list [name] [options]
```

#### Positional arguments

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | text | all accounts | no | R, O, L, S | Linux account name. |

Exit codes `0`, `1`, `2`, `6`, `11`, `12`.

#### Example

```bash
setupvibe linux user list --json
```

### `user create`

Create a Linux account and choose how it can access the machine.

```bash
setupvibe <edition> user create [name] [options]
```

#### Positional arguments

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | text | prompt in a TTY | outside a prompt | R, O, L, S | Linux account name. |

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--ssh-key` `<key-or-file>` | – | text | – | no | R, O, L, S | SSH public key or file. |
| `--sudo` | – | flag | `false` | no | R, O, L, S | Grant ordinary sudo. |
| `--nopasswd` | – | flag | `false` | no | R, O, L, S | Grant sudo without a password. |
| `--password-stdin` | – | flag | `false` | no | R, O, L, S | Read the new Linux account password as one line from a pipe. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Show what would run without changing anything. |

Exit codes `0`, `1`, `2`, `10`, `11`, `12`, `13`, `130`.

#### Example

```bash
setupvibe linux user create dev --dry-run
```

### `user sudo`

Grant sudo privileges to an existing account.

```bash
setupvibe <edition> user sudo <name> [options]
```

#### Positional arguments

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | text | – | yes | R, O, L, S | Linux account name. |

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--nopasswd` | – | flag | `false` | no | R, O, L, S | Grant sudo without a password. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Show what would run without changing anything. |

Exit codes `0`, `1`, `2`, `10`, `11`, `12`, `13`.

#### Example

```bash
setupvibe linux user sudo dev --dry-run
```

### `user nopasswd`

Add or remove the SetupVibe passwordless sudo rule.

```bash
setupvibe <edition> user nopasswd <name> [options]
```

#### Positional arguments

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | text | – | yes | R, O, L, S | Linux account name. |

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--remove` | – | flag | `false` | no | R, O, L, S | Remove the rule. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Show what would run without changing anything. |

Exit codes `0`, `1`, `2`, `10`, `11`, `12`, `13`.

#### Example

```bash
setupvibe linux user nopasswd dev --remove --dry-run
```

### `security`

Manage the edition’s security module.

```bash
setupvibe <edition> security <subcommand> [options]
```

Only global options apply.

Exit codes `0`, `1`, `2`, `11`, `12`.

#### Example

```bash
setupvibe linux security --help
```

### `security apply`

Apply the firewall, SSH, fail2ban, update and time synchronization plan.

```bash
setupvibe <edition> security apply [options]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--timezone` `<zone>` | – | text | – | no | L, S | Time zone, such as America/Sao_Paulo. |
| `--swarm` | – | flag | `false` | no | L, S (effect in S) | Open the Docker Swarm ports (server only). |
| `--dry-run` | – | flag | `false` | no | L, S | Show what would run without changing anything. |
| `--confirm-security` | – | flag | `false` | no | L, S (effect in S) | Confirm Server firewall, fail2ban and SSH changes on a machine with a graphical session. |

Exit codes `0`, `1`, `2`, `10`, `11`, `12`, `13`, `130`.

#### Example

```bash
setupvibe linux security apply --dry-run
```

### `security remove`

Restore security settings from the recorded state. Installed packages stay in place.

```bash
setupvibe <edition> security remove [options]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--dry-run` | – | flag | `false` | no | L, S | Show what would run without changing anything. |

Exit codes `0`, `1`, `2`, `3`, `10`, `11`, `12`, `13`.

#### Example

```bash
setupvibe linux security remove --dry-run
```

### `about`

Inspect the version, executable, runtime, platform and credits.

```bash
setupvibe <edition> about [options]
```

Only global options apply.

Exit codes `0`, `1`, `2`, `11`, `12`.

#### Example

```bash
setupvibe linux about
```

### `config`

Read or change user preferences.

```bash
setupvibe <edition> config <subcommand> [options]
```

Only global options apply.

Exit codes `0`, `1`, `2`, `3`, `6`, `7`, `11`, `12`.

#### Example

```bash
setupvibe linux config --help
```

### `config list`

List effective settings after merging saved values with defaults. Also accepts `ls`.

```bash
setupvibe <edition> config list [options]
```

Only global options apply.

Exit codes `0`, `1`, `2`, `3`, `6`, `7`, `11`, `12`.

#### Example

```bash
setupvibe linux config list
```

### `config get`

Read one setting.

```bash
setupvibe <edition> config get <key> [options]
```

#### Positional arguments

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `key` | – | text | – | yes | R, M, W, WS, O, L, S | Key in dot notation, e.g. `output.format`. |

Exit codes `0`, `1`, `2`, `3`, `6`, `7`, `11`, `12`.

#### Example

```bash
setupvibe linux config get tui.initialTab
```

### `config set`

Write a value to `settings.json` using the type of the key.

```bash
setupvibe <edition> config set <key> <value> [options]
```

#### Positional arguments

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `key` | – | text | – | yes | R, M, W, WS, O, L, S | Key in dot notation. |
| `value` | – | text | – | yes | R, M, W, WS, O, L, S | Value as text. Booleans accept true/false, yes/no, 1/0, on/off. |

Exit codes `0`, `1`, `2`, `3`, `6`, `7`, `11`, `12`.

#### Example

```bash
setupvibe linux config set output.format json
```

### `config unset`

Remove a saved setting to restore its default, if any. Also accepts `rm`.

```bash
setupvibe <edition> config unset <key> [options]
```

#### Positional arguments

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `key` | – | text | – | yes | R, M, W, WS, O, L, S | Key in dot notation. |

Exit codes `0`, `1`, `2`, `3`, `6`, `7`, `11`, `12`.

#### Example

```bash
setupvibe linux config unset telemetry.enabled
```

### `config path`

Locate the data directory, settings and vault files.

```bash
setupvibe <edition> config path [options]
```

Only global options apply.

Exit codes `0`, `1`, `2`, `11`, `12`.

#### Example

```bash
setupvibe linux config path
```

### `config schema`

Look up known keys, types and defaults.

```bash
setupvibe <edition> config schema [options]
```

Only global options apply.

Exit codes `0`, `1`, `2`, `11`, `12`.

#### Example

```bash
setupvibe linux config schema --json
```

### `config export`

Export item selection and Git identity as an answers file.

```bash
setupvibe <edition> config export [file] [options]
```

#### Positional arguments

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `file` | – | text | stdout | no | R, M, W, O, L, S | Output file; stdout when omitted. |

Exit codes `0`, `1`, `2`, `11`, `12`.

#### Example

```bash
setupvibe linux config export setupvibe.json
```

### `config import`

Install items and apply Git identity from an exported file.

```bash
setupvibe <edition> config import <file> [options]
```

#### Positional arguments

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `file` | – | text | – | yes | R, M, W, O, L, S | Answers file from `config export`. |

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--dry-run` | – | flag | `false` | no | R, M, W, O, L, S | Show what would run without changing anything. |
| `--confirm-security` | – | flag | `false` | no | R, M, W, O, L, S (effect in S) | Confirm Server firewall, fail2ban and SSH changes on a machine with a graphical session. |

Exit codes `0`, `1`, `2`, `3`, `10`, `11`, `12`, `13`, `130`.

#### Example

```bash
setupvibe linux config import setupvibe.json --dry-run
```

### `credentials`

Manage secrets in the local AES-256-GCM vault. Also accepts `cred`.

```bash
setupvibe <edition> credentials <subcommand> [options]
```

Only global options apply.

Exit codes `0`, `1`, `2`, `4`, `6`, `7`, `11`, `12`, `130`.

#### Example

```bash
setupvibe linux credentials --help
```

### `credentials set`

Save or replace a credential read from the terminal or stdin.

```bash
setupvibe <edition> credentials set <name> [options]
```

#### Positional arguments

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | text | – | yes | R, M, W, WS, O, L, S | Credential identifier: lower-case letters, digits, dot, hyphen and underscore (e.g. openai.api_key). |

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--stdin` | – | flag | `false` | no | R, M, W, WS, O, L, S | Force reading the value from the first `stdin` line, even on an interactive terminal. |

Exit codes `0`, `1`, `2`, `3`, `4`, `6`, `7`, `11`, `12`, `130`.

#### Example

```bash
setupvibe linux credentials set openai.api_key
```

### `credentials get`

Read a masked credential or request its full value.

```bash
setupvibe <edition> credentials get <name> [options]
```

#### Positional arguments

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | text | – | yes | R, M, W, WS, O, L, S | Credential identifier. |

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--reveal` | – | flag | `false` | no | R, M, W, WS, O, L, S | Print the value in clear. In `--json` the field becomes `value`. |

Exit codes `0`, `1`, `2`, `4`, `6`, `7`, `11`, `12`, `130`.

#### Example

```bash
setupvibe linux credentials get openai.api_key
```

### `credentials list`

List names stored in the vault. Also accepts `ls`.

```bash
setupvibe <edition> credentials list [options]
```

Only global options apply.

Exit codes `0`, `1`, `2`, `4`, `6`, `7`, `11`, `12`, `130`.

#### Example

```bash
setupvibe linux credentials list --json
```

### `credentials remove`

Remove one credential by name. Also accepts `rm`.

```bash
setupvibe <edition> credentials remove <name> [options]
```

#### Positional arguments

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | text | – | yes | R, M, W, WS, O, L, S | Credential identifier. |

Exit codes `0`, `1`, `2`, `3`, `4`, `6`, `7`, `11`, `12`, `130`.

#### Example

```bash
setupvibe linux credentials remove github.token
```

### `credentials status`

Inspect the vault path, master key source and credential count.

```bash
setupvibe <edition> credentials status [options]
```

Only global options apply.

Exit codes `0`, `1`, `2`, `11`, `12`.

#### Example

```bash
setupvibe linux credentials status
```

### `credentials clear`

Delete the vault. The master key remains on disk.

```bash
setupvibe <edition> credentials clear [options]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--yes` | `-y` | flag | `false` | without interactive confirmation | R, M, W, WS, O, L, S | Skip the confirmation. |

Exit codes `0`, `1`, `2`, `4`, `6`, `7`, `11`, `12`, `130`.

#### Example

```bash
setupvibe linux credentials clear --help
```

### `credentials rotate-key`

Re-encrypt the vault with a new master key.

```bash
setupvibe <edition> credentials rotate-key [options]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--from-env` | – | flag | `false` | no | R, M, W, WS, O, L, S | Use `SETUPVIBE_MASTER_KEY` (64 hex characters) as the new key; read the current key from `master.key`. |

Exit codes `0`, `1`, `2`, `4`, `6`, `7`, `11`, `12`, `130`.

#### Example

```bash
setupvibe linux credentials rotate-key --help
```

### `mcp`

Start the stdio MCP server or inspect the agent catalog.

```bash
setupvibe <edition> mcp [options]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--list` | – | flag | `false` | no | R, M, W, WS, O, L, S | Instead of starting the server, list registered tools, resources and prompts and exit. |

Exit codes `0`, `1`, `2`, `9`.

#### Example

```bash
setupvibe linux mcp --list --json
```

### `mcp install`

Register the MCP server with detected Claude Code, Codex and OpenCode clients. The server is registered with the active edition, such as `setupvibe linux mcp`.

```bash
setupvibe <edition> mcp install [options]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--dry-run` | – | flag | `false` | no | R, M, W, WS, O, L, S | Show what would run without changing anything. |

Exit codes `0`, `1`, `2`, `10`, `11`, `12`.

#### Example

```bash
setupvibe linux mcp install --dry-run
```

### `docs`

Read the embedded documentation or one topic in your chosen language.

```bash
setupvibe <edition> docs [topic] [options]
```

#### Positional arguments

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `topic` | – | `cli`, `tui`, `mcp`, `config`, `exit-codes`, `troubleshooting`, `migration`, `inventory`, `reference` | all | no | R, M, W, WS, O, L, S | Desired section. |

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--lang` `<language>` | – | `pt-BR`, `en` | `SETUPVIBE_LANG` / locale | no | R, M, W, WS, O, L, S | Documentation language; follows `SETUPVIBE_LANG`, then LANG. |

Exit codes `0`, `1`, `2`.

#### Example

```bash
setupvibe linux docs
```

### `doctor`

Inspect the runtime, state, selected items and files left by the previous version.

On macOS and Windows, `--fix` applies the supported repairs. On WSL, `doctor` checks Windows, virtualization, the WSL backend and pending restarts.

```bash
setupvibe <edition> doctor [options]
```

![CLI diagnostics showing runtime and environment checks](../images/cli/linux-doctor.png)

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--fix` | – | flag | `false` | no | R, M, W, O, L, S | Apply the safe fixes (folders, shell block) and list the ones that need a decision. |
| `--repair-windows` | – | flag | `false` | no | R, W, O, L, S (runs on Windows) | Windows: repair the component store and system files (DISM /RestoreHealth, then sfc /scannow); needs an elevated PowerShell and takes minutes. |
| `--dry-run` | – | flag | `false` | no | R, M, W, O, L, S | Preview the steps for `--fix` or `--repair-windows` without applying them. |
| `--non-interactive` | – | flag | `false` | no | M, W | Run without dialogs. |
| `--allow-elevation` | – | flag | `false` | no | M, W | Allow system operations that need sudo or UAC. |

Exit codes `0`, `1`, `2`, `3`, `5`, `6`, `10`, `11`, `12`, `13`, `20`, `30`.

#### Example

```bash
setupvibe linux doctor --json
```

### `completion`

Generate the completion script for your shell.

```bash
setupvibe <edition> completion <shell> [options]
```

#### Positional arguments

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `shell` | – | `bash`, `zsh`, `fish`, `powershell` | – | yes | R, M, W, WS, O, L, S | Shell to generate completion for: bash, zsh, fish or powershell. |

Exit codes `0`, `1`, `2`.

#### Example

```bash
setupvibe linux completion bash
```

### `service`

Run, install and inspect the SetupVibe service (HTTP, statistics and web interface).

```bash
setupvibe linux service <subcommand> [options]
```

Accepts only the global options.

Exit codes `0`, `1`, `2`, `11`, `12`.

#### Example

```bash
setupvibe linux service --help
```

### `service run`

Run the service in the foreground; `--service` does the same.

```bash
setupvibe server service run [--host <address>] [--port <number>]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--host` `<address>` | – | text | `service.host` | no | R, O, L, S | Address the service listens on. |
| `--port` `<number>` | – | integer from 1 to 65535 | `service.port` | no | R, O, L, S | TCP port of the service. |

Exit codes `0`, `1`, `2`, `3`, `5`, `11`, `12`, `30`.

#### Example

```bash
setupvibe linux service run --host 127.0.0.1 --port 8282
```

### `service install`

Install and start the `setupvibe.service` systemd unit.

```bash
setupvibe server service install [--dry-run] [--yes]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the unit and the steps without writing. |
| `--yes` | `-y` | flag | `false` | no | R, O, L, S | Does not ask for confirmation. |

Exit codes `0`, `1`, `2`, `10`, `11`, `12`, `13`.

#### Example

```bash
setupvibe linux service install --dry-run
```

### `service uninstall`

Stop and remove the unit, keeping `service.db`.

```bash
setupvibe server service uninstall [--dry-run] [--yes]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the steps without changing anything. |
| `--yes` | `-y` | flag | `false` | no | R, O, L, S | Does not ask for confirmation. |

Exit codes `0`, `1`, `2`, `10`, `11`, `12`, `13`.

#### Example

```bash
setupvibe server service uninstall --dry-run
```

### `service status`

Show the unit, the address, the sources and the database of the service. The address is the one of the running service (`addressSource: running`) or, with it stopped, the one of the `service.host` and `service.port` keys.

```bash
setupvibe server service status
```

Accepts only the global options.

Exit codes `0`, `1`, `2`, `3`, `11`, `12`.

#### Example

```bash
setupvibe server service status --json
```

### `service url`

List the addresses of the service, marking Tailscale, on the port the running service listens on, plus the API screen (`/api-docs`) and the OpenAPI document.

```bash
setupvibe server service url
```

Accepts only the global options.

Exit codes `0`, `1`, `2`, `3`, `11`, `12`.

#### Example

```bash
setupvibe server service url
```

### `service openapi`

Print the OpenAPI 3.1 document of the service API of this edition, without the service running: the same as `/api/v1/openapi.json` and the API screen of the web (`/api-docs`).

```bash
setupvibe server service openapi
```

Accepts only the global options.

Exit codes `0`, `1`, `2`, `3`, `11`, `12`.

#### Example

```bash
setupvibe server service openapi > openapi.json
```

### `service reset-pin`

Reset from the terminal the 6-digit PIN of the service account, end every session and unlock the entry. It replaces `service reset-password`, which no longer exists.

```bash
setupvibe server service reset-pin [--pin-stdin]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--pin-stdin` | – | boolean | off | no | R, O, L, S | Reads the new PIN from the first line of stdin. |

Exit codes `0`, `1`, `2`, `3`, `6`, `7`, `11`, `12`.

#### Example

```bash
printf '%s\n' "$NOVO_PIN" | setupvibe server service reset-pin --pin-stdin
```

### `service mcp-url`

Show, generate or revoke the URL of the MCP over HTTP of the service.

```bash
setupvibe server service mcp-url [--rotate | --revoke]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--rotate` | – | boolean | off | no | R, O, L, S | Generates a new URL and shows it once. |
| `--revoke` | – | boolean | off | no | R, O, L, S | Deletes the URL and turns the MCP over HTTP off. |

Exit codes `0`, `1`, `2`, `3`, `7`, `11`, `12`.

#### Example

```bash
setupvibe server service mcp-url --rotate
```

### `service api-key`

Generate or revoke the API key of the service.

```bash
setupvibe server service api-key <create|revoke>
```

Accepts only the global options.

Exit codes `0`, `2`, `11`, `12`.

#### Example

```bash
setupvibe server service api-key create
```

### `service api-key create`

Generate the API key and see it once.

```bash
setupvibe server service api-key create [--dry-run]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--dry-run` | – | boolean | off | no | R, O, L, S | Preview without saving. |

Exit codes `0`, `1`, `3`, `6`, `7`, `11`, `12`.

#### Example

```bash
setupvibe server service api-key create --dry-run
```

### `service api-key revoke`

Revoke the API key of the service.

```bash
setupvibe server service api-key revoke [--dry-run]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--dry-run` | – | boolean | off | no | R, O, L, S | Preview without saving. |

Exit codes `0`, `1`, `3`, `6`, `7`, `11`, `12`.

#### Example

```bash
setupvibe server service api-key revoke
```

### `service settings`

See or change the API and Docker permissions of the service.

```bash
setupvibe server service settings [--api <on|off>] [--docker <on|off>] [--dry-run]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--api` | – | `on`, `off` | keeps the current value | no | R, O, L, S | Turns the API on or off. |
| `--docker` | – | `on`, `off` | keeps the current value | no | R, O, L, S | Turns the access to the Docker socket on or off. |
| `--dry-run` | – | boolean | off | no | R, O, L, S | Preview without saving. |

Exit codes `0`, `1`, `2`, `3`, `6`, `7`, `11`, `12`.

#### Example

```bash
setupvibe server service settings --api on --dry-run
```

### `docker`

Read and operate the local Docker through the Engine API, including the Swarm and the log history.

```bash
setupvibe server docker <subcommand> [options]
```

Only global options apply.

Exit codes `0`, `1`, `2`, `11`, `12`.

#### Example

```bash
setupvibe server docker info
```

### `docker info`

See the Engine version, the counts and the disk use.

```bash
setupvibe server docker info
```

Only global options apply.

Exit codes `0`, `1`, `2`, `5`, `6`, `7`, `11`, `12`.

#### Example

```bash
setupvibe server docker info --json
```

### `docker containers`

List the containers with state, ports, CPU and memory.

```bash
setupvibe server docker containers
```

Only global options apply.

Exit codes `0`, `1`, `2`, `5`, `6`, `7`, `11`, `12`.

#### Example

```bash
setupvibe server docker containers --json
```

### `docker services`

List the Swarm services with mode and replicas.

```bash
setupvibe server docker services
```

Only global options apply.

Exit codes `0`, `1`, `2`, `5`, `6`, `7`, `11`, `12`.

#### Example

```bash
setupvibe server docker services
```

### `docker networks`

List the networks with driver, scope and containers.

```bash
setupvibe server docker networks
```

Only global options apply.

Exit codes `0`, `1`, `2`, `5`, `6`, `7`, `11`, `12`.

#### Example

```bash
setupvibe server docker networks
```

### `docker volumes`

List the volumes with the size measured by the service.

```bash
setupvibe server docker volumes
```

Only global options apply.

Exit codes `0`, `1`, `2`, `5`, `6`, `7`, `11`, `12`.

#### Example

```bash
setupvibe server docker volumes --json
```

### `docker images`

List the images with size and use.

```bash
setupvibe server docker images
```

Only global options apply.

Exit codes `0`, `1`, `2`, `5`, `6`, `7`, `11`, `12`.

#### Example

```bash
setupvibe server docker images
```

### `docker logs`

Read or follow logs of a container or Swarm service.

```bash
setupvibe server docker logs <kind> <ref> [options]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--follow` | `-f` | boolean | off | no | R, O, L, S | Follows new log lines until interrupted. |
| `--tail` | `-n` | integer from 1 to 5000 | `200` | no | R, O, L, S | Number of trailing lines to read. |
| `--since` | – | text | – | no | R, O, L, S | Shows logs since a relative duration (`10m`, `1h`), Unix timestamp or ISO 8601 date. |
| `--timestamps` | `-t` | boolean | on | no | R, O, L, S | Includes line timestamps. |

Exit codes `0`, `1`, `2`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Example

```bash
setupvibe server docker logs container web-1 --tail 200
```

### `docker logs history`

Groups the local Docker log history kept by the SetupVibe service: `sources`, `show`, `enable`, `disable`, `read`, `export` and `clear`.

```bash
setupvibe server docker logs history <subcommand> [options]
```

Only global options apply.

Exit codes `0`, `1`, `2`, `11`, `12`.

#### Example

```bash
setupvibe server docker logs history sources
```

### `docker logs history sources`

Lists the sources of the local log history, with retention, lines, size, last collection and the global disk cap.

```bash
setupvibe server docker logs history sources
```

Only global options apply.

Exit codes `0`, `1`, `2`, `5`, `6`, `7`, `11`, `12`.

#### Example

```bash
setupvibe server docker logs history sources
```

### `docker logs history show`

Shows one source of the history: state, retention, saved days with lines and size, the cursor and the recorded gaps.

```bash
setupvibe server docker logs history show <kind> <ref>
```

Only global options apply.

Exit codes `0`, `1`, `2`, `5`, `6`, `7`, `11`, `12`.

#### Example

```bash
setupvibe server docker logs history show service app_web
```

### `docker logs history enable`

Turns on the local history of a container or a Swarm service, or changes the retention of a source that already exists. Saving starts when you turn it on: older logs do not come in.

```bash
setupvibe server docker logs history enable <kind> <ref> [--retention-days <days>] [--yes] [--dry-run]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--retention-days` | – | integer | `7` | no | R, O, L, S | Days kept, from 1 to 90. On a source that already exists, it changes the retention. |
| `--yes` | `-y` | boolean | off | no | R, O, L, S | Confirms without asking. Required outside an interactive terminal. |
| `--dry-run` | – | boolean | off | no | R, O, L, S | Shows the plan, with the retention, the global cap and the warning, without saving. |

Exit codes `0`, `1`, `2`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Example

```bash
setupvibe server docker logs history enable service app_web --retention-days 14 --dry-run
```

### `docker logs history disable`

Stops collecting a source and keeps what was already saved.

```bash
setupvibe server docker logs history disable <kind> <ref> [--yes] [--dry-run]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--yes` | `-y` | boolean | off | no | R, O, L, S | Confirms without asking. Required outside an interactive terminal. |
| `--dry-run` | – | boolean | off | no | R, O, L, S | Shows the plan without changing anything. |

Exit codes `0`, `1`, `2`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Example

```bash
setupvibe server docker logs history disable container web-1 --dry-run
```

### `docker logs history read`

Reads the saved lines of a source, oldest first, with period, text and output filters, in pages.

```bash
setupvibe server docker logs history read <kind> <ref> [--from <time>] [--to <time>] [--day <YYYY-MM-DD>] [--query <text>] [--stream <stream>] [--limit <lines>] [--cursor <cursor>]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--from` | – | text | start of the history | no | R, O, L, S | Start of the period: ISO 8601, Unix seconds or a duration back (`1h`, `2d`). |
| `--to` | – | text | now | no | R, O, L, S | End of the period, in the same forms as `--from`. |
| `--day` | – | text | – | no | R, O, L, S | One whole day in UTC. |
| `--query` | `-q` | text | – | no | R, O, L, S | Text searched in the line or in the task name, ignoring case. |
| `--stream` | – | `stdout`, `stderr`, `tty` | all | no | R, O, L, S | Only this output. |
| `--limit` | `-n` | integer | `200` | no | R, O, L, S | Lines per page, from 1 to 5000. |
| `--cursor` | – | text | – | no | R, O, L, S | `next_cursor` cursor of the previous page. |

Exit codes `0`, `1`, `2`, `5`, `6`, `7`, `11`, `12`.

#### Example

```bash
setupvibe server docker logs history read service app_web --day 2026-12-28 --stream stderr
```

### `docker logs history export`

Exports as plain text the saved lines that pass the filter, without paging.

```bash
setupvibe server docker logs history export <kind> <ref> [--from <time>] [--to <time>] [--day <YYYY-MM-DD>] [--query <text>] [--stream <stream>]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--from` | – | text | start of the history | no | R, O, L, S | Start of the period: ISO 8601, Unix seconds or a duration back (`1h`, `2d`). |
| `--to` | – | text | now | no | R, O, L, S | End of the period, in the same forms as `--from`. |
| `--day` | – | text | – | no | R, O, L, S | One whole day in UTC. |
| `--query` | `-q` | text | – | no | R, O, L, S | Text searched in the line or in the task name, ignoring case. |
| `--stream` | – | `stdout`, `stderr`, `tty` | all | no | R, O, L, S | Only this output. |

Exit codes `0`, `1`, `2`, `5`, `6`, `7`, `11`, `12`.

#### Example

```bash
setupvibe server docker logs history export service app_web --day 2026-12-28
```

### `docker logs history clear`

Deletes for good the files and the saved data of a source. There is no undo.

```bash
setupvibe server docker logs history clear <kind> <ref> [--confirm-name <name>] [--yes] [--dry-run]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--confirm-name` | – | text | – | yes | R, O, L, S | Exact name of the source (`source_key`). Required without `--dry-run`; without it, nothing is deleted. |
| `--yes` | `-y` | boolean | off | no | R, O, L, S | Accepted and changes nothing: the confirmation is the name in `--confirm-name`. |
| `--dry-run` | – | boolean | off | no | R, O, L, S | Shows the plan with the days, lines and size that would be deleted. |

Exit codes `0`, `1`, `2`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Example

```bash
setupvibe server docker logs history clear service app_web --dry-run
```

### `docker container`

Start, stop, restart or remove a container.

```bash
setupvibe server docker container <subcommand> [options]
```

Only global options apply.

Exit codes `0`, `1`, `2`, `11`, `12`.

#### Example

```bash
setupvibe server docker container stop web-1 --dry-run
```

### `docker container start`

Start a container.

```bash
setupvibe server docker container start <container> [--dry-run]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--dry-run` | – | boolean | off | no | R, O, L, S | Shows the plan without running. |

Exit codes `0`, `1`, `2`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Example

```bash
setupvibe server docker container start web-1
```

### `docker container stop`

Stop a running container.

```bash
setupvibe server docker container stop <container> [--dry-run]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--dry-run` | – | boolean | off | no | R, O, L, S | Shows the plan without running. |

Exit codes `0`, `1`, `2`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Example

```bash
setupvibe server docker container stop web-1 --dry-run
```

### `docker container restart`

Restart a container.

```bash
setupvibe server docker container restart <container> [--dry-run]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--dry-run` | – | boolean | off | no | R, O, L, S | Shows the plan without running. |

Exit codes `0`, `1`, `2`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Example

```bash
setupvibe server docker container restart web-1
```

### `docker container remove`

Remove a stopped container, without force.

```bash
setupvibe server docker container remove <container> [--yes] [--dry-run]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--yes` | – | boolean | off | no | R, O, L, S | Confirms the removal without asking. |
| `--dry-run` | – | boolean | off | no | R, O, L, S | Shows the plan without running. |

Exit codes `0`, `1`, `2`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Example

```bash
setupvibe server docker container remove web-1 --yes
```

### `docker service`

Scale, restart or remove a Swarm service.

```bash
setupvibe server docker service <subcommand> [options]
```

Only global options apply.

Exit codes `0`, `1`, `2`, `11`, `12`.

#### Example

```bash
setupvibe server docker service scale app_web 3 --dry-run
```

### `docker service scale`

Scale a replicated Swarm service to a target replica count.

```bash
setupvibe server docker service scale <service> <replicas> [--service-version <index>] [--dry-run]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--service-version` | – | integer greater than or equal to 0 | current version | no | R, O, L, S | Expected Swarm service version index from the plan. |
| `--dry-run` | – | boolean | off | no | R, O, L, S | Shows the plan without running. |

Exit codes `0`, `1`, `2`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Example

```bash
setupvibe server docker service scale app_web 3 --dry-run
```

### `docker service restart`

Restart a Swarm service by incrementing `ForceUpdate`.

```bash
setupvibe server docker service restart <service> [--service-version <index>] [--dry-run]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--service-version` | – | integer greater than or equal to 0 | current version | no | R, O, L, S | Expected Swarm service version index from the plan. |
| `--dry-run` | – | boolean | off | no | R, O, L, S | Shows the plan without running. |

Exit codes `0`, `1`, `2`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Example

```bash
setupvibe server docker service restart worker --dry-run
```

### `docker service remove`

Remove a standalone Swarm service (refuses services belonging to a stack).

```bash
setupvibe server docker service remove <service> [--yes] [--dry-run]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--yes` | `-y` | boolean | off | no | R, O, L, S | Confirms the removal without asking. |
| `--dry-run` | – | boolean | off | no | R, O, L, S | Shows the plan without running. |

Exit codes `0`, `1`, `2`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Example

```bash
setupvibe server docker service remove worker --yes
```

### `docker stacks`

List Docker Swarm stacks with service count, replicas, file origin and last update.

```bash
setupvibe server docker stacks
```

Only global options apply.

Exit codes `0`, `1`, `2`, `5`, `6`, `7`, `11`, `12`.

#### Example

```bash
setupvibe server docker stacks
```

### `docker stack`

Inspect, discover candidates, adopt, release, map, save, deploy or remove a Docker Swarm stack.

```bash
setupvibe server docker stack <subcommand> [options]
```

Only global options apply.

Exit codes `0`, `1`, `2`, `11`, `12`.

#### Example

```bash
setupvibe server docker stack show redis
```

### `docker stack show`

Show services, networks, configs, secrets and registered source file metadata of a stack.

```bash
setupvibe server docker stack show <name> [--yaml]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--yaml` | – | boolean | off | no | R, O, L, S | Prints only the registered source YAML file content. |

Exit codes `0`, `1`, `2`, `5`, `6`, `7`, `11`, `12`.

#### Example

```bash
setupvibe server docker stack show redis
```

### `docker stack candidates`

Discover candidate Compose source files on disk under `docker.stackSearchPaths`, ranked by similarity to running services.

```bash
setupvibe server docker stack candidates [name]
```

Only global options apply.

Exit codes `0`, `1`, `2`, `5`, `6`, `7`, `11`, `12`.

#### Example

```bash
setupvibe server docker stack candidates redis
```

### `docker stack adopt`

Bind a Swarm stack to its Compose source file in the `managed_stacks` table of `service.db`.

```bash
setupvibe server docker stack adopt <name> --file <path> [--yes] [--dry-run]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--file` | `-f` | path | – | yes | R, O, L, S | Path to the Compose source file on disk. |
| `--yes` | `-y` | boolean | off | no | R, O, L, S | Confirms adoption without asking. |
| `--dry-run` | – | boolean | off | no | R, O, L, S | Shows the plan with file-vs-Swarm comparison without writing to the database. |

Exit codes `0`, `1`, `2`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Example

```bash
setupvibe server docker stack adopt redis --file ~/stacks-internos/redis/redis.yaml --dry-run
```

### `docker stack release`

Stop managing a stack in `managed_stacks` without touching the source file or Swarm.

```bash
setupvibe server docker stack release <name> [--yes] [--dry-run]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--yes` | `-y` | boolean | off | no | R, O, L, S | Confirms release without asking. |
| `--dry-run` | – | boolean | off | no | R, O, L, S | Shows the plan without changing `service.db`. |

Exit codes `0`, `1`, `2`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Example

```bash
setupvibe server docker stack release redis --dry-run
```

### `docker stack graph`

Build the visual topology map of services, networks, volumes, secrets, configs, ports and file-vs-Swarm diff.

```bash
setupvibe server docker stack graph <name>
```

Only global options apply.

Exit codes `0`, `1`, `2`, `5`, `6`, `7`, `11`, `12`.

#### Example

```bash
setupvibe server docker stack graph redis
```

### `docker stack save`

Validate with `docker stack config` in the source file directory and save YAML with `--base-sha256` lock and up to 10 kept versions.

```bash
setupvibe server docker stack save <name> --file <path> [--base-sha256 <hex>] [--dry-run]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--file` | `-f` | path or `-` | – | yes | R, O, L, S | Path to the YAML file, or `-` to read from stdin. |
| `--base-sha256` | – | hex string | – | no | R, O, L, S | Expected SHA-256 of the current source file (required for managed stacks). |
| `--dry-run` | – | boolean | off | no | R, O, L, S | Validates the YAML without writing the file to disk. |

Exit codes `0`, `1`, `2`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Example

```bash
setupvibe server docker stack save demo --file ./stack.yml --dry-run
```

### `docker stack deploy`

Deploy a Swarm stack from its registered source file.

```bash
setupvibe server docker stack deploy <name> [--prune] [--yes] [--dry-run]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--prune` | – | boolean | off | no | R, O, L, S | Removes services no longer defined in the source file. |
| `--yes` | `-y` | boolean | off | no | R, O, L, S | Confirms the deploy without asking. |
| `--dry-run` | – | boolean | off | no | R, O, L, S | Shows the deploy plan without changing Swarm. |

Exit codes `0`, `1`, `2`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Example

```bash
setupvibe server docker stack deploy demo --dry-run
```

### `docker stack remove`

Remove a Swarm stack and optionally delete the SetupVibe-managed folder (never deletes an adopted source file).

```bash
setupvibe server docker stack remove <name> [--delete-file] [--yes] [--dry-run]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--delete-file` | – | boolean | off | no | R, O, L, S | Deletes `~/.setupvibe/stacks/<name>/` and versions; preserves adopted source files. |
| `--yes` | `-y` | boolean | off | no | R, O, L, S | Confirms the removal without asking. |
| `--dry-run` | – | boolean | off | no | R, O, L, S | Shows the removal plan without changing Swarm. |

Exit codes `0`, `1`, `2`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Example

```bash
setupvibe server docker stack remove demo --dry-run
```

### `docker image`

Remove an image.

```bash
setupvibe server docker image <subcommand> [options]
```

Only global options apply.

Exit codes `0`, `1`, `2`, `11`, `12`.

#### Example

```bash
setupvibe server docker image remove nginx:1.27 --dry-run
```

### `docker image remove`

Remove an unused image, without force.

```bash
setupvibe server docker image remove <image> [--yes] [--dry-run]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--yes` | – | boolean | off | no | R, O, L, S | Confirms the removal without asking. |
| `--dry-run` | – | boolean | off | no | R, O, L, S | Shows the plan without running. |

Exit codes `0`, `1`, `2`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Example

```bash
setupvibe server docker image remove nginx:1.27 --yes
```

### `docker volume`

Show, create or remove a volume.

```bash
setupvibe server docker volume <subcommand> [options]
```

Only global options apply.

Exit codes `0`, `1`, `2`, `11`, `12`.

#### Example

```bash
setupvibe server docker volume remove pgdata --dry-run
```

### `docker volume remove`

Remove an unused volume, without force.

```bash
setupvibe server docker volume remove <name> [--yes] [--dry-run]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--yes` | – | boolean | off | no | R, O, L, S | Confirms the removal without asking. |
| `--dry-run` | – | boolean | off | no | R, O, L, S | Shows the plan without running. |

Exit codes `0`, `1`, `2`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Example

```bash
setupvibe server docker volume remove pgdata --yes
```

### `docker volume show`

Shows a volume with driver, mount point, size measured by the service, labels and the containers that use it.

```bash
setupvibe server docker volume show <name>
```

Only global options apply.

Exit codes `0`, `1`, `2`, `5`, `6`, `7`, `11`, `12`.

#### Example

```bash
setupvibe server docker volume show pgdata
```

### `docker volume create`

Creates a Docker volume, with driver and labels.

```bash
setupvibe server docker volume create <name> [--driver <driver>] [--label <key=value>] [--yes] [--dry-run]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--driver` | `-d` | text | `local` | no | R, O, L, S | Volume driver. |
| `--label` | `-l` | text | – | no | R, O, L, S | Label `key=value`. May be repeated. |
| `--yes` | `-y` | boolean | off | no | R, O, L, S | Confirms without asking. Required outside an interactive terminal. |
| `--dry-run` | – | boolean | off | no | R, O, L, S | Shows the plan without changing anything. |

Exit codes `0`, `1`, `2`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Example

```bash
setupvibe server docker volume create pgdata --label app=n8n --dry-run
```

### `docker network`

Show, create or remove a network.

```bash
setupvibe server docker network <subcommand> [options]
```

Only global options apply.

Exit codes `0`, `1`, `2`, `11`, `12`.

#### Example

```bash
setupvibe server docker network remove app-net --dry-run
```

### `docker network remove`

Remove a network without attached containers.

```bash
setupvibe server docker network remove <network> [--yes] [--dry-run]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--yes` | – | boolean | off | no | R, O, L, S | Confirms the removal without asking. |
| `--dry-run` | – | boolean | off | no | R, O, L, S | Shows the plan without running. |

Exit codes `0`, `1`, `2`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Example

```bash
setupvibe server docker network remove app-net --yes
```

### `docker network show`

Shows a network with driver, scope, subnets, labels, the attached containers and the Swarm services that use it.

```bash
setupvibe server docker network show <network>
```

Only global options apply.

Exit codes `0`, `1`, `2`, `5`, `6`, `7`, `11`, `12`.

#### Example

```bash
setupvibe server docker network show app
```

### `docker network create`

Creates a Swarm `overlay` network or a local `bridge` network.

```bash
setupvibe server docker network create <name> [--driver <driver>] [--attachable] [--internal] [--subnet <cidr>] [--label <key=value>] [--yes] [--dry-run]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--driver` | `-d` | `overlay`, `bridge` | `overlay` | no | R, O, L, S | Network driver. `overlay` links the Swarm machines; `bridge` stays on one machine. |
| `--attachable` | – | boolean | off | no | R, O, L, S | Lets standalone containers join the network. Only with `overlay`. |
| `--internal` | – | boolean | off | no | R, O, L, S | Network without a way out. |
| `--subnet` | – | text | picked by Docker | no | R, O, L, S | Subnet in CIDR, IPv4 or IPv6. |
| `--label` | `-l` | text | – | no | R, O, L, S | Label `key=value`. May be repeated. |
| `--yes` | `-y` | boolean | off | no | R, O, L, S | Confirms without asking. Required outside an interactive terminal. |
| `--dry-run` | – | boolean | off | no | R, O, L, S | Shows the plan without changing anything. |

Exit codes `0`, `1`, `2`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Example

```bash
setupvibe server docker network create app --driver overlay --attachable --dry-run
```

### `docker nodes`

Lists the Swarm nodes with role, availability, state, Engine version, address and leader, and sums up the quorum.

```bash
setupvibe server docker nodes
```

Only global options apply.

Exit codes `0`, `1`, `2`, `5`, `6`, `7`, `11`, `12`.

#### Example

```bash
setupvibe server docker nodes
```

### `docker node`

Groups the actions on a Swarm node: `show`, `availability`, `promote`, `demote`, `label` and `remove`.

```bash
setupvibe server docker node <subcommand> [options]
```

Only global options apply.

Exit codes `0`, `1`, `2`, `11`, `12`.

#### Example

```bash
setupvibe server docker node show web-2
```

### `docker node show`

Shows a node with role, availability, state, address, version, labels, the manager quorum and the tasks running on it.

```bash
setupvibe server docker node show <node>
```

Only global options apply.

Exit codes `0`, `1`, `2`, `5`, `6`, `7`, `11`, `12`.

#### Example

```bash
setupvibe server docker node show web-2
```

### `docker node availability`

Changes the availability of a node: `active` takes tasks, `pause` takes no new ones and keeps the ones it has, `drain` empties the node and moves the tasks to other nodes.

```bash
setupvibe server docker node availability <node> <availability> [--confirm-name <hostname>] [--node-version <index>] [--yes] [--dry-run]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--confirm-name` | – | text | – | no | R, O, L, S | Exact hostname of the node. Confirms the action without a prompt. |
| `--node-version` | – | integer | version read in the plan | no | R, O, L, S | Node version seen in the plan. If the node changed since, the Engine refuses and nothing changes. |
| `--yes` | `-y` | boolean | off | no | R, O, L, S | Confirms `active` and `pause` without asking. `drain` needs `--confirm-name`. |
| `--dry-run` | – | boolean | off | no | R, O, L, S | Shows the plan, with the tasks that would leave the node and the warnings. |

Exit codes `0`, `1`, `2`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Example

```bash
setupvibe server docker node availability web-2 drain --dry-run
```

### `docker node promote`

Promotes a worker to manager.

```bash
setupvibe server docker node promote <node> [--node-version <index>] [--yes] [--dry-run]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--node-version` | – | integer | version read in the plan | no | R, O, L, S | Node version seen in the plan. If the node changed since, the Engine refuses and nothing changes. |
| `--yes` | `-y` | boolean | off | no | R, O, L, S | Confirms without asking. Required outside an interactive terminal. |
| `--dry-run` | – | boolean | off | no | R, O, L, S | Shows the plan, with the quorum before and after and the warnings. |

Exit codes `0`, `1`, `2`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Example

```bash
setupvibe server docker node promote web-2 --dry-run
```

### `docker node demote`

Demotes a manager to worker. It refuses the last manager.

```bash
setupvibe server docker node demote <node> [--confirm-name <hostname>] [--node-version <index>] [--yes] [--dry-run]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--confirm-name` | – | text | – | no | R, O, L, S | Exact hostname of the node. Confirms the action without a prompt. |
| `--node-version` | – | integer | version read in the plan | no | R, O, L, S | Node version seen in the plan. If the node changed since, the Engine refuses and nothing changes. |
| `--yes` | `-y` | boolean | off | no | R, O, L, S | Accepted and changes nothing: the confirmation is the hostname in `--confirm-name`. |
| `--dry-run` | – | boolean | off | no | R, O, L, S | Shows the plan, with the quorum after and the warnings. |

Exit codes `0`, `1`, `2`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Example

```bash
setupvibe server docker node demote web-2 --dry-run
```

### `docker node label`

Groups the labels of a Swarm node: `add` and `remove`.

```bash
setupvibe server docker node label <subcommand> [options]
```

Only global options apply.

Exit codes `0`, `1`, `2`, `11`, `12`.

#### Example

```bash
setupvibe server docker node label add web-2 zone=sp --dry-run
```

### `docker node label add`

Adds or changes a label on a Swarm node.

```bash
setupvibe server docker node label add <node> <pair> [--node-version <index>] [--yes] [--dry-run]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--node-version` | – | integer | version read in the plan | no | R, O, L, S | Node version seen in the plan. If the node changed since, the Engine refuses and nothing changes. |
| `--yes` | `-y` | boolean | off | no | R, O, L, S | Confirms without asking. Required outside an interactive terminal. |
| `--dry-run` | – | boolean | off | no | R, O, L, S | Shows the plan without changing anything. |

Exit codes `0`, `1`, `2`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Example

```bash
setupvibe server docker node label add web-2 zone=sp --yes
```

### `docker node label remove`

Removes a label from a Swarm node.

```bash
setupvibe server docker node label remove <node> <key> [--node-version <index>] [--yes] [--dry-run]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--node-version` | – | integer | version read in the plan | no | R, O, L, S | Node version seen in the plan. If the node changed since, the Engine refuses and nothing changes. |
| `--yes` | `-y` | boolean | off | no | R, O, L, S | Confirms without asking. Required outside an interactive terminal. |
| `--dry-run` | – | boolean | off | no | R, O, L, S | Shows the plan without changing anything. |

Exit codes `0`, `1`, `2`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Example

```bash
setupvibe server docker node label remove web-2 zone --yes
```

### `docker node remove`

Takes out of the Swarm a worker that is down (`down`), without force.

```bash
setupvibe server docker node remove <node> [--confirm-name <hostname>] [--dry-run]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--confirm-name` | – | text | – | yes | R, O, L, S | Exact hostname of the node. Required without `--dry-run`; without it, nothing is removed. |
| `--dry-run` | – | boolean | off | no | R, O, L, S | Shows the plan, with the tasks still listed on the node. |

Exit codes `0`, `1`, `2`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Example

```bash
setupvibe server docker node remove web-3 --dry-run
```

### `docker swarm`

Groups how machines join the cluster: `join` explains how a machine joins and `rotate` changes the join token.

```bash
setupvibe server docker swarm <subcommand> [options]
```

Only global options apply.

Exit codes `0`, `1`, `2`, `11`, `12`.

#### Example

```bash
setupvibe server docker swarm join worker
```

### `docker swarm join`

Explains how a machine joins the Swarm: the manager address, the ports and the steps. With `--reveal`, it shows the command with the token.

```bash
setupvibe server docker swarm join <role> [--reveal]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--reveal` | – | boolean | off | no | R, O, L, S | Prints the `docker swarm join` command with the token. Only in an interactive terminal and never with `--json`. |

Exit codes `0`, `1`, `2`, `5`, `6`, `7`, `11`, `12`.

#### Example

```bash
setupvibe server docker swarm join worker --json
```

### `docker swarm rotate`

Changes the `worker` or `manager` join token without printing the new token.

```bash
setupvibe server docker swarm rotate <role> [--swarm-version <index>] [--yes] [--dry-run]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--swarm-version` | – | integer | version read in the plan | no | R, O, L, S | Swarm version seen in the plan. If the Swarm changed since, the Engine refuses. |
| `--yes` | `-y` | boolean | off | no | R, O, L, S | Confirms without asking. Required outside an interactive terminal. |
| `--dry-run` | – | boolean | off | no | R, O, L, S | Shows the plan without changing anything. |

Exit codes `0`, `1`, `2`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Example

```bash
setupvibe server docker swarm rotate worker --dry-run
```

### `docker secrets`

Lists the Swarm secrets with dates and how many services use each one. It never shows the value.

```bash
setupvibe server docker secrets
```

Only global options apply.

Exit codes `0`, `1`, `2`, `5`, `6`, `7`, `11`, `12`.

#### Example

```bash
setupvibe server docker secrets
```

### `docker secret`

Groups the actions on a Swarm secret: `show`, `create` and `remove`.

```bash
setupvibe server docker secret <subcommand> [options]
```

Only global options apply.

Exit codes `0`, `1`, `2`, `11`, `12`.

#### Example

```bash
setupvibe server docker secret show db_password
```

### `docker secret show`

Shows a secret with dates, labels and the services that use it, with the path inside the container. Never the value.

```bash
setupvibe server docker secret show <secret>
```

Only global options apply.

Exit codes `0`, `1`, `2`, `5`, `6`, `7`, `11`, `12`.

#### Example

```bash
setupvibe server docker secret show db_password --json
```

### `docker secret create`

Creates a Swarm secret from a file or from standard input. The value goes straight to the Engine.

```bash
setupvibe server docker secret create <name> [--file <path>] [--label <key=value>] [--yes] [--dry-run]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--file` | `-f` | text | – | yes | R, O, L, S | File with the value, or `-` to read from standard input. In a terminal, `-` asks for the value without showing it. |
| `--label` | `-l` | text | – | no | R, O, L, S | Label `key=value`. May be repeated. |
| `--yes` | `-y` | boolean | off | no | R, O, L, S | Confirms without asking. Required outside an interactive terminal. |
| `--dry-run` | – | boolean | off | no | R, O, L, S | Shows the plan with the size in bytes, without creating. |

Exit codes `0`, `1`, `2`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Example

```bash
setupvibe server docker secret create db_password --file ./senha.txt --dry-run
```

### `docker secret remove`

Removes a secret no service uses.

```bash
setupvibe server docker secret remove <secret> [--yes] [--dry-run]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--yes` | `-y` | boolean | off | no | R, O, L, S | Confirms without asking. Required outside an interactive terminal. |
| `--dry-run` | – | boolean | off | no | R, O, L, S | Shows the plan without changing anything. |

Exit codes `0`, `1`, `2`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Example

```bash
setupvibe server docker secret remove db_password --yes
```

### `docker configs`

Lists the Swarm configs with size and how many services use each one.

```bash
setupvibe server docker configs
```

Only global options apply.

Exit codes `0`, `1`, `2`, `5`, `6`, `7`, `11`, `12`.

#### Example

```bash
setupvibe server docker configs
```

### `docker config`

Groups the actions on a Swarm config: `show`, `create` and `remove`.

```bash
setupvibe server docker config <subcommand> [options]
```

Only global options apply.

Exit codes `0`, `1`, `2`, `11`, `12`.

#### Example

```bash
setupvibe server docker config show nginx_conf
```

### `docker config show`

Shows a config with size, date, labels, the services that use it and the content.

```bash
setupvibe server docker config show <config> [--no-content]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--no-content` | – | boolean | off | no | R, O, L, S | Shows only the metadata, without the content. |

Exit codes `0`, `1`, `2`, `5`, `6`, `7`, `11`, `12`.

#### Example

```bash
setupvibe server docker config show nginx_conf
```

### `docker config create`

Creates a Swarm config from a file or from standard input.

```bash
setupvibe server docker config create <name> [--file <path>] [--label <key=value>] [--yes] [--dry-run]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--file` | `-f` | text | – | yes | R, O, L, S | File with the content, or `-` to read from standard input. |
| `--label` | `-l` | text | – | no | R, O, L, S | Label `key=value`. May be repeated. |
| `--yes` | `-y` | boolean | off | no | R, O, L, S | Confirms without asking. Required outside an interactive terminal. |
| `--dry-run` | – | boolean | off | no | R, O, L, S | Shows the plan with the size in bytes, without creating. |

Exit codes `0`, `1`, `2`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Example

```bash
setupvibe server docker config create nginx_conf --file ./nginx.conf --dry-run
```

### `docker config remove`

Removes a config no service uses.

```bash
setupvibe server docker config remove <config> [--yes] [--dry-run]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--yes` | `-y` | boolean | off | no | R, O, L, S | Confirms without asking. Required outside an interactive terminal. |
| `--dry-run` | – | boolean | off | no | R, O, L, S | Shows the plan without changing anything. |

Exit codes `0`, `1`, `2`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Example

```bash
setupvibe server docker config remove nginx_conf --yes
```

### `proxmox`

Read and operate Proxmox VE servers.

```bash
setupvibe server proxmox <subcommand> [options]
```

Only global options apply.

Exit codes `0`, `1`, `2`, `11`, `12`.

#### Example

```bash
setupvibe server proxmox connection list
```

### `proxmox connection`

Manage the registered Proxmox servers.

```bash
setupvibe server proxmox connection <subcommand> [options]
```

Only global options apply.

Exit codes `0`, `1`, `2`, `11`, `12`.

#### Example

```bash
setupvibe server proxmox connection list
```

### `proxmox connection list`

List the registered servers.

```bash
setupvibe server proxmox connection list [--json]
```

Only global options apply.

Exit codes `0`, `1`, `2`, `3`, `11`, `12`.

#### Example

```bash
setupvibe server proxmox connection list
```

### `proxmox connection add`

Register a Proxmox server.

```bash
setupvibe server proxmox connection add <name> --url <url> --token-id <id> [--token-env <variable> | --token-stdin] [--insecure] [--dry-run]
setupvibe server proxmox connection add <name> --local [--dry-run]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--url` `<url>` | – | text | – | yes, without `--local` | R, O, L, S | Address `https://host[:port]`, without a path or a user. Without a port, 8006 applies. Required without `--local`. |
| `--token-id` `<id>` | – | text | – | yes, without `--local` | R, O, L, S | Token identifier in the form `user@realm!id`, without the secret. Required without `--local`. |
| `--token-env` `<variable>` | – | text | – | no | R, O, L, S | Name of the environment variable that holds the token secret. |
| `--token-stdin` | – | boolean | off | no | R, O, L, S | Reads the token secret from standard input. Cannot be combined with `--token-env`. |
| `--insecure` | – | boolean | off | no | R, O, L, S | Does not verify the TLS certificate of the server. The connection keeps a warning. |
| `--local` | – | boolean | off | no | R, O, L, S | Uses `pvesh` on this machine, which must be a Proxmox node. Cannot be combined with address, token or `--insecure`. |
| `--dry-run` | – | boolean | off | no | R, O, L, S | Shows the connection and the steps without writing anything. |

Exit codes `0`, `1`, `2`, `3`, `4`, `6`, `7`, `11`, `12`.

#### Example

```bash
setupvibe server proxmox connection add casa --url https://pve.example.com:8006 --token-id 'root@pam!setupvibe' --token-env PVE_TOKEN --dry-run
```

### `proxmox connection edit`

Change the address, the token or the certificate check of a Proxmox server. The name does not change.

```bash
setupvibe server proxmox connection edit <name> [--url <url>] [--token-id <id>] [--token-env <variable> | --token-stdin] [--insecure | --verify] [--no-test] [--dry-run]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--url` `<url>` | – | text | – | no | R, O, L, S | New address, `https://host[:port]`. Without a port, 8006. The stored token is sent to it from then on. |
| `--token-id` `<id>` | – | text | – | no | R, O, L, S | New token identifier, `user@realm!id`, without the secret. |
| `--token-env` `<variable>` | – | text | – | no | R, O, L, S | Name of the environment variable that holds the new token secret. |
| `--token-stdin` | – | boolean | off | no | R, O, L, S | Reads the new secret from stdin. Does not combine with `--token-env`. |
| `--insecure` | – | boolean | off | no | R, O, L, S | Stops checking the TLS certificate, for a self-signed or expired one. |
| `--verify` | – | boolean | off | no | R, O, L, S | Checks the TLS certificate again. Does not combine with `--insecure`. |
| `--no-test` | – | boolean | off | no | R, O, L, S | Saves without testing the new data. The date of the last test and the version are cleared. |
| `--dry-run` | – | boolean | off | no | R, O, L, S | Shows what changes, the test and the steps without writing anything. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`.

#### Example

```bash
setupvibe server proxmox connection edit casa --url https://pve.example.com:8006 --dry-run
```

### `proxmox connection test`

Check the access to a registered server.

```bash
setupvibe server proxmox connection test <name> [--json]
```

Only global options apply.

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`.

#### Example

```bash
setupvibe server proxmox connection test casa
```

### `proxmox connection remove`

Forget a server and its token secret.

```bash
setupvibe server proxmox connection remove <name> --confirm <name> [--dry-run]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--confirm` `<name>` | – | text | – | yes, except with `--dry-run` | R, O, L, S | The exact name of the connection again. Not needed only with `--dry-run`. |
| `--dry-run` | – | boolean | off | no | R, O, L, S | Shows what would be deleted, without deleting. |

Exit codes `0`, `1`, `2`, `3`, `4`, `6`, `7`, `11`, `12`.

#### Example

```bash
setupvibe server proxmox connection remove casa --dry-run
```

### `proxmox nodes`

See the nodes with CPU, memory and disk.

```bash
setupvibe server proxmox nodes [--connection <name>] [--json]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`.

#### Example

```bash
setupvibe server proxmox nodes --connection casa
```

### `proxmox node`

Take care of a node: state, services, updates, DNS, time, certificates, logs, tasks, power and shell.

```bash
setupvibe server proxmox node <subcommand> [options]
```

Only global options apply.

Exit codes `0`, `1`, `2`, `11`, `12`.

#### Example

```bash
setupvibe server proxmox node show pve1
```

### `proxmox node show`

Read the full state of a node, with the pending restart, the subscription and the repositories.

```bash
setupvibe server proxmox node show <node> [--connection <name>]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`.

#### Example

```bash
setupvibe server proxmox node show pve1
```

### `proxmox node service`

See and control the services of a node.

```bash
setupvibe server proxmox node service <subcommand> [options]
```

Only global options apply.

Exit codes `0`, `1`, `2`, `11`, `12`.

#### Example

```bash
setupvibe server proxmox node service list pve1
```

### `proxmox node service list`

List the services of a node, with state and essential mark.

```bash
setupvibe server proxmox node service list <node> [--connection <name>]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`.

#### Example

```bash
setupvibe server proxmox node service list pve1
```

### `proxmox node service start`

Start a service of a node.

```bash
setupvibe server proxmox node service start <service> [--connection <name>] [--node <node>] [--timeout <seconds>] [--yes] [--dry-run]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--node` `<node>` | – | text | – | no | R, O, L, S | Node to use. Not needed when the connection has only one. |
| `--timeout` `<seconds>` | – | integer from 1 to 99999 | `120` | no | R, O, L, S | Seconds to wait for the Proxmox task. |
| `--yes` | `-y` | flag | `false` | no | R, O, L, S | Does not ask before running. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan without sending anything. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Example

```bash
setupvibe server proxmox node service start chrony --node pve1 --dry-run
```

### `proxmox node service stop`

Stop a service that is not essential.

```bash
setupvibe server proxmox node service stop <service> [--connection <name>] [--node <node>] [--timeout <seconds>] [--yes] [--dry-run]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--node` `<node>` | – | text | – | no | R, O, L, S | Node to use. Not needed when the connection has only one. |
| `--timeout` `<seconds>` | – | integer from 1 to 99999 | `120` | no | R, O, L, S | Seconds to wait for the Proxmox task. |
| `--yes` | `-y` | flag | `false` | no | R, O, L, S | Does not ask before running. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan without sending anything. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Example

```bash
setupvibe server proxmox node service stop postfix --node pve1 --dry-run
```

### `proxmox node service restart`

Restart a service of a node.

```bash
setupvibe server proxmox node service restart <service> [--connection <name>] [--node <node>] [--allow-essential] [--timeout <seconds>] [--yes] [--dry-run]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--node` `<node>` | – | text | – | no | R, O, L, S | Node to use. Not needed when the connection has only one. |
| `--allow-essential` | – | flag | `false` | no | R, O, L, S | Accepts that the connection may drop, on a service it depends on. |
| `--timeout` `<seconds>` | – | integer from 1 to 99999 | `120` | no | R, O, L, S | Seconds to wait for the Proxmox task. |
| `--yes` | `-y` | flag | `false` | no | R, O, L, S | Does not ask before running. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan without sending anything. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Example

```bash
setupvibe server proxmox node service restart postfix --node pve1 --dry-run
```

### `proxmox node service reload`

Reload the configuration of a service of a node.

```bash
setupvibe server proxmox node service reload <service> [--connection <name>] [--node <node>] [--allow-essential] [--timeout <seconds>] [--yes] [--dry-run]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--node` `<node>` | – | text | – | no | R, O, L, S | Node to use. Not needed when the connection has only one. |
| `--allow-essential` | – | flag | `false` | no | R, O, L, S | Accepts that the connection may drop, on a service it depends on. |
| `--timeout` `<seconds>` | – | integer from 1 to 99999 | `120` | no | R, O, L, S | Seconds to wait for the Proxmox task. |
| `--yes` | `-y` | flag | `false` | no | R, O, L, S | Does not ask before running. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan without sending anything. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Example

```bash
setupvibe server proxmox node service reload postfix --node pve1 --dry-run
```

### `proxmox node update`

See what a node has to update and how to install it.

```bash
setupvibe server proxmox node update <subcommand> [options]
```

Only global options apply.

Exit codes `0`, `1`, `2`, `11`, `12`.

#### Example

```bash
setupvibe server proxmox node update refresh pve1 --yes
```

### `proxmox node update list`

List the packages with an update.

```bash
setupvibe server proxmox node update list <node> [--connection <name>]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`.

#### Example

```bash
setupvibe server proxmox node update list pve1
```

### `proxmox node update refresh`

Read the list of packages of the repositories again.

```bash
setupvibe server proxmox node update refresh <node> [--connection <name>] [--timeout <seconds>] [--yes] [--dry-run]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--timeout` `<seconds>` | – | integer from 1 to 99999 | `600` | no | R, O, L, S | Seconds to wait for the Proxmox task. |
| `--yes` | `-y` | flag | `false` | no | R, O, L, S | Does not ask before running. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan without sending anything. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Example

```bash
setupvibe server proxmox node update refresh pve1 --dry-run
```

### `proxmox node update changelog`

Read the notes of the new version of a package.

```bash
setupvibe server proxmox node update changelog <package> [--connection <name>] [--node <node>]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--node` `<node>` | – | text | – | no | R, O, L, S | Node to use. Not needed when the connection has only one. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`.

#### Example

```bash
setupvibe server proxmox node update changelog pve-manager --node pve1
```

### `proxmox node update plan`

See the guide to install the updates in the shell of the node.

```bash
setupvibe server proxmox node update plan <node> [--connection <name>]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`.

#### Example

```bash
setupvibe server proxmox node update plan pve1
```

### `proxmox node dns`

See or change the DNS of a node.

```bash
setupvibe server proxmox node dns <subcommand> [options]
```

Only global options apply.

Exit codes `0`, `1`, `2`, `11`, `12`.

#### Example

```bash
setupvibe server proxmox node dns show pve1
```

### `proxmox node dns show`

Read the DNS of a node.

```bash
setupvibe server proxmox node dns show <node> [--connection <name>]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`.

#### Example

```bash
setupvibe server proxmox node dns show pve1
```

### `proxmox node dns set`

Change the DNS servers and the search domain of a node.

```bash
setupvibe server proxmox node dns set <node> [--connection <name>] [--server <ip>]... [--search <domain>] [--yes] [--dry-run]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--server` `<ip>` | – | IPv4 or IPv6 address, repeatable | – | no | R, O, L, S | DNS server. Repeat it for up to three, in the order of use. The list replaces the whole present one. |
| `--search` `<domain>` | – | text | – | no | R, O, L, S | Search domain, such as `casa.lan`. |
| `--yes` | `-y` | flag | `false` | no | R, O, L, S | Does not ask before running. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan without sending anything. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Example

```bash
setupvibe server proxmox node dns set pve1 --server 1.1.1.1 --server 9.9.9.9 --dry-run
```

### `proxmox node time`

See the time of a node or change its time zone.

```bash
setupvibe server proxmox node time <subcommand> [options]
```

Only global options apply.

Exit codes `0`, `1`, `2`, `11`, `12`.

#### Example

```bash
setupvibe server proxmox node time show pve1
```

### `proxmox node time show`

Read the time zone and the time of a node.

```bash
setupvibe server proxmox node time show <node> [--connection <name>]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`.

#### Example

```bash
setupvibe server proxmox node time show pve1
```

### `proxmox node time set`

Change the time zone of a node.

```bash
setupvibe server proxmox node time set <node> [--connection <name>] [--timezone <zone>] [--yes] [--dry-run]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--timezone` `<zone>` | – | text | – | no | R, O, L, S | Name of the time zone, such as `America/Sao_Paulo` or `UTC`. Needed: without it, the command refuses. |
| `--yes` | `-y` | flag | `false` | no | R, O, L, S | Does not ask before running. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan without sending anything. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Example

```bash
setupvibe server proxmox node time set pve1 --timezone America/Sao_Paulo --dry-run
```

### `proxmox node certificate`

See the certificates of a node.

```bash
setupvibe server proxmox node certificate <subcommand> [options]
```

Only global options apply.

Exit codes `0`, `1`, `2`, `11`, `12`.

#### Example

```bash
setupvibe server proxmox node certificate list pve1
```

### `proxmox node certificate list`

List the certificates of a node, with the days left.

```bash
setupvibe server proxmox node certificate list <node> [--connection <name>]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`.

#### Example

```bash
setupvibe server proxmox node certificate list pve1
```

### `proxmox node log`

Read the last lines of the system log of a node.

```bash
setupvibe server proxmox node log <node> [--connection <name>] [--lines <count>] [--since <time>] [--service <service>]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--lines` `<count>` | – | integer from 1 to 5000 | `100` | no | R, O, L, S | How many of the last lines to show. |
| `--since` `<time>` | – | number with `m`, `h` or `d` | – | no | R, O, L, S | Only what is newer than this, such as `15m`, `2h` or `1d`. |
| `--service` `<service>` | – | text | – | no | R, O, L, S | Only the lines of this service. Without `--since`, it searches the last 5000 lines. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`.

#### Example

```bash
setupvibe server proxmox node log pve1
```

### `proxmox node task`

See the tasks of a node.

```bash
setupvibe server proxmox node task <subcommand> [options]
```

Only global options apply.

Exit codes `0`, `1`, `2`, `11`, `12`.

#### Example

```bash
setupvibe server proxmox node task list pve1
```

### `proxmox node task list`

List the tasks of a node, with filters.

```bash
setupvibe server proxmox node task list <node> [--connection <name>] [--errors] [--type <type>] [--user <user>] [--since <time>] [--limit <count>] [--vmid <vmid>]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--errors` | – | flag | `false` | no | R, O, L, S | Only the ones that failed or were cut. |
| `--type` `<type>` | – | text | – | no | R, O, L, S | Only this type, such as `vzdump` (backup) or `qmstart` (start VM). |
| `--user` `<user>` | – | text | – | no | R, O, L, S | Only the ones of the users with this text in the name. |
| `--since` `<time>` | – | number with `m`, `h` or `d` | – | no | R, O, L, S | Only what is newer than this, such as `15m`, `2h` or `1d`. |
| `--limit` `<count>` | – | integer from 1 to 500 | `50` | no | R, O, L, S | How many to show. |
| `--vmid` `<vmid>` | – | integer from 100 on | – | no | R, O, L, S | Only the ones of this VM or container. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`.

#### Example

```bash
setupvibe server proxmox node task list pve1
```

### `proxmox node task show`

Read a task and its log.

```bash
setupvibe server proxmox node task show <upid> [--connection <name>] [--lines <count>]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--lines` `<count>` | – | integer from 1 to 5000 | `100` | no | R, O, L, S | How many of the last lines to show. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`.

#### Example

```bash
setupvibe server proxmox node task show 'UPID:pve1:0001A2B3:0C0D0E0F:676E9A00:vzdump:100:root@pam:'
```

### `proxmox node power`

Restart or shut down a node.

```bash
setupvibe server proxmox node power <subcommand> [options]
```

Only global options apply.

Exit codes `0`, `1`, `2`, `11`, `12`.

#### Example

```bash
setupvibe server proxmox node power reboot pve1 --dry-run
```

### `proxmox node power reboot`

Restart a node, with its name typed.

```bash
setupvibe server proxmox node power reboot <node> [--connection <name>] [--confirm-name <name>] [--allow-quorum-loss] [--dry-run]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--confirm-name` `<name>` | – | text | – | no | R, O, L, S | The name of the node again, to confirm. Needed to run, and `--yes` does not replace it. |
| `--allow-quorum-loss` | – | flag | `false` | no | R, O, L, S | Accepts leaving the cluster without quorum. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan without sending anything. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Example

```bash
setupvibe server proxmox node power reboot pve1 --dry-run
```

### `proxmox node power shutdown`

Shut down a node, with its name typed.

```bash
setupvibe server proxmox node power shutdown <node> [--connection <name>] [--confirm-name <name>] [--allow-quorum-loss] [--dry-run]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--confirm-name` `<name>` | – | text | – | no | R, O, L, S | The name of the node again, to confirm. Needed to run, and `--yes` does not replace it. |
| `--allow-quorum-loss` | – | flag | `false` | no | R, O, L, S | Accepts leaving the cluster without quorum. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan without sending anything. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Example

```bash
setupvibe server proxmox node power shutdown pve2 --dry-run
```

### `proxmox node console`

Open the shell of a node in this terminal or see its address.

```bash
setupvibe server proxmox node console <node> [--connection <name>] [--link] [--json]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--link` | – | flag | off | no | R, O, L, S | Shows the address in the Proxmox interface instead of opening the session. With `--json`, as data. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`.

#### Example

```bash
setupvibe server proxmox node console pve1 --link
```

### `proxmox guests`

List VMs and LXC containers.

```bash
setupvibe server proxmox guests [--connection <name>] [--node <node>] [--type vm|lxc] [--status <status>] [--tag <tag>] [--json]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--node` `<node>` | – | text | – | no | R, O, L, S | Only the machines on this node. |
| `--type` `<type>` | – | `vm`, `lxc` | – | no | R, O, L, S | Only VMs or only containers. |
| `--status` `<status>` | – | `running`, `stopped`, `paused`, `suspended`, `unknown` | – | no | R, O, L, S | Only the machines in this state. |
| `--tag` `<tag>` | – | text | – | no | R, O, L, S | Only the machines carrying this tag. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`.

#### Example

```bash
setupvibe server proxmox guests --type lxc --status stopped
```

### `proxmox guest`

Read, edit, clone or remove a machine, open its console, or change its disks, media, boot order, cloud-init, network cards or power state.

```bash
setupvibe server proxmox guest <subcommand> [options]
```

Only global options apply.

Exit codes `0`, `1`, `2`, `11`, `12`.

#### Example

```bash
setupvibe server proxmox guest show 100
```

### `proxmox guest show`

See the details of a VM or container.

```bash
setupvibe server proxmox guest show <vmid> [--connection <name>] [--json]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`.

#### Example

```bash
setupvibe server proxmox guest show 100
```

### `proxmox guest console`

Open the text console of a container, or of a VM with a serial port, or see the address of the console.

```bash
setupvibe server proxmox guest console <vmid> [--connection <name>] [--link] [--json]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--link` | – | flag | off | no | R, O, L, S | Shows the address in the Proxmox interface instead of opening the session. With `--json`, as data. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`.

#### Example

```bash
setupvibe server proxmox guest console 200
```

### `proxmox guest start`

Start a VM or container.

```bash
setupvibe server proxmox guest start <vmid> [--connection <name>] [--timeout <seconds>] [--yes] [--dry-run]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--timeout` `<seconds>` | – | integer from 1 to 99999 | `120` | no | R, O, L, S | Seconds to wait for the Proxmox task. |
| `--yes` | `-y` | boolean | off | no | R, O, L, S | Confirms the action without asking. Required outside an interactive terminal. |
| `--dry-run` | – | boolean | off | no | R, O, L, S | Shows the plan, with node, state and request, without sending anything. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Example

```bash
setupvibe server proxmox guest start 100 --dry-run
```

### `proxmox guest shutdown`

Ask the guest system to shut down.

```bash
setupvibe server proxmox guest shutdown <vmid> [--connection <name>] [--timeout <seconds>] [--yes] [--dry-run]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--timeout` `<seconds>` | – | integer from 1 to 99999 | `120` | no | R, O, L, S | Seconds to wait for the Proxmox task. |
| `--yes` | `-y` | boolean | off | no | R, O, L, S | Confirms the action without asking. Required outside an interactive terminal. |
| `--dry-run` | – | boolean | off | no | R, O, L, S | Shows the plan, with node, state and request, without sending anything. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Example

```bash
setupvibe server proxmox guest shutdown 100 --dry-run
```

### `proxmox guest stop`

Cut the power of a VM or container.

```bash
setupvibe server proxmox guest stop <vmid> [--connection <name>] [--timeout <seconds>] --confirm <vmid> [--dry-run]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--timeout` `<seconds>` | – | integer from 1 to 99999 | `120` | no | R, O, L, S | Seconds to wait for the Proxmox task. |
| `--confirm` `<vmid>` | – | text | – | yes, except with `--dry-run` | R, O, L, S | The machine number again, to confirm the power cut. Not needed only with `--dry-run`. |
| `--dry-run` | – | boolean | off | no | R, O, L, S | Shows the plan, with node, state and request, without sending anything. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Example

```bash
setupvibe server proxmox guest stop 100 --dry-run
```

### `proxmox guest reboot`

Reboot a VM or container.

```bash
setupvibe server proxmox guest reboot <vmid> [--connection <name>] [--timeout <seconds>] [--yes] [--dry-run]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--timeout` `<seconds>` | – | integer from 1 to 99999 | `120` | no | R, O, L, S | Seconds to wait for the Proxmox task. |
| `--yes` | `-y` | boolean | off | no | R, O, L, S | Confirms the action without asking. Required outside an interactive terminal. |
| `--dry-run` | – | boolean | off | no | R, O, L, S | Shows the plan, with node, state and request, without sending anything. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Example

```bash
setupvibe server proxmox guest reboot 200 --dry-run
```

### `proxmox guest suspend`

Pause a VM in memory.

```bash
setupvibe server proxmox guest suspend <vmid> [--connection <name>] [--timeout <seconds>] [--yes] [--dry-run]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--timeout` `<seconds>` | – | integer from 1 to 99999 | `120` | no | R, O, L, S | Seconds to wait for the Proxmox task. |
| `--yes` | `-y` | boolean | off | no | R, O, L, S | Confirms the action without asking. Required outside an interactive terminal. |
| `--dry-run` | – | boolean | off | no | R, O, L, S | Shows the plan, with node, state and request, without sending anything. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Example

```bash
setupvibe server proxmox guest suspend 100 --dry-run
```

### `proxmox guest resume`

Resume a paused VM.

```bash
setupvibe server proxmox guest resume <vmid> [--connection <name>] [--timeout <seconds>] [--yes] [--dry-run]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--timeout` `<seconds>` | – | integer from 1 to 99999 | `120` | no | R, O, L, S | Seconds to wait for the Proxmox task. |
| `--yes` | `-y` | boolean | off | no | R, O, L, S | Confirms the action without asking. Required outside an interactive terminal. |
| `--dry-run` | – | boolean | off | no | R, O, L, S | Shows the plan, with node, state and request, without sending anything. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Example

```bash
setupvibe server proxmox guest resume 100 --dry-run
```

### `proxmox guest set`

Change cores, memory, name, description or automatic start of a machine.

```bash
setupvibe server proxmox guest set <vmid> [--connection <name>] [--cores <n>] [--memory <MiB>] [--swap <MiB>] [--name <name>] [--description <text>] [--onboot <true|false>] [--yes] [--dry-run]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--cores` `<n>` | – | integer from 1 up | – | no | R, O, L, S | New cores. On a VM with more than one socket, the value is per socket. |
| `--memory` `<MiB>` | – | integer from 16 up | – | no | R, O, L, S | New memory, in MiB. 1024 MiB is 1 GiB. |
| `--swap` `<MiB>` | – | integer from 0 up | – | no | R, O, L, S | New swap, in MiB. `0` takes the swap out. Containers only. |
| `--name` `<name>` | – | text | – | no | R, O, L, S | New name, with up to 63 letters, digits, hyphens and dots. In a container it is also the hostname. |
| `--description` `<text>` | – | text | – | no | R, O, L, S | New description. An empty text deletes the present one. |
| `--onboot` `<true\|false>` | – | `true`, `false` | – | no | R, O, L, S | Says whether the machine starts together with the node. |
| `--yes` | `-y` | boolean | off | no | R, O, L, S | Confirms the action without asking. Required outside an interactive terminal. |
| `--dry-run` | – | boolean | off | no | R, O, L, S | Shows the plan, with node, state and request, without sending anything. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Example

```bash
setupvibe server proxmox guest set 100 --memory 4096 --dry-run
```

### `proxmox guest resize`

Grow a disk of a VM or container.

```bash
setupvibe server proxmox guest resize <vmid> --disk <disk> --size <size> [--connection <name>] [--timeout <seconds>] [--yes] [--dry-run]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--disk` `<disk>` | – | text | – | yes | R, O, L, S | Disk to grow, such as `scsi0`, `rootfs` or `mp0`. See the names with `proxmox guest show`. |
| `--size` `<size>` | – | `50G` or `+10G` | – | yes | R, O, L, S | Size in whole GiB. `50G` is the final size and `+10G` adds to the present one. |
| `--timeout` `<seconds>` | – | integer from 1 to 99999 | `120` | no | R, O, L, S | Seconds to wait for the Proxmox task. |
| `--yes` | `-y` | boolean | off | no | R, O, L, S | Confirms the action without asking. Required outside an interactive terminal. |
| `--dry-run` | – | boolean | off | no | R, O, L, S | Shows the plan, with node, state and request, without sending anything. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Example

```bash
setupvibe server proxmox guest resize 100 --disk scsi0 --size +10G --dry-run
```

### `proxmox guest disk`

Add, move or remove disks of a machine.

```bash
setupvibe server proxmox guest disk <subcommand> [options]
```

Only global options apply.

Exit codes `0`, `1`, `2`, `11`, `12`.

#### Example

```bash
setupvibe server proxmox guest disk add 100 --storage local-lvm --size 50 --dry-run
```

### `proxmox guest disk add`

Add a disk to a VM or container.

```bash
setupvibe server proxmox guest disk add <vmid> --storage <storage> --size <GiB> [--connection <name>] [--bus <scsi|virtio|sata>] [--ssd] [--discard] [--path <path>] [--no-backup] [--timeout <seconds>] [--yes] [--dry-run]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--storage` `<storage>` | – | text | – | yes | R, O, L, S | Storage of the disk. It must take disks of VMs (`images`) or of containers (`rootdir`). |
| `--size` `<GiB>` | – | integer from 1 up | – | yes | R, O, L, S | Size of the disk, in GiB. |
| `--bus` `<bus>` | – | `scsi`, `virtio`, `sata` | `scsi` | no | R, O, L, S | Bus of the disk. Only for VMs. |
| `--ssd` | – | boolean | off | no | R, O, L, S | Tells the system that the disk is an SSD. Only for VMs, on `scsi` or `sata`. |
| `--discard` | – | boolean | off | no | R, O, L, S | Gives the space the system frees back to the storage. Only for VMs. |
| `--path` `<path>` | – | absolute path | – | no | R, O, L, S | Folder where the disk is mounted, such as `/data`. Only for containers, which need it. |
| `--no-backup` | – | boolean | off | no | R, O, L, S | Leaves the disk out of the backups. Only for containers. |
| `--timeout` `<seconds>` | – | integer from 1 to 99999 | `600` | no | R, O, L, S | Seconds to wait for the Proxmox task. |
| `--yes` | `-y` | boolean | off | no | R, O, L, S | Confirms the action without asking. Required outside an interactive terminal. |
| `--dry-run` | – | boolean | off | no | R, O, L, S | Shows the plan, with node, state and request, without sending anything. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Example

```bash
setupvibe server proxmox guest disk add 100 --storage local-lvm --size 50 --dry-run
```

### `proxmox guest disk move`

Move a disk of a machine to another storage of the same node.

```bash
setupvibe server proxmox guest disk move <vmid> [--connection <name>] [--disk <disk>] [--storage <storage>] [--delete-source] [--format <raw|qcow2|vmdk>] [--timeout <seconds>] [--yes] [--dry-run]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--disk` `<disk>` | – | text | – | no | R, O, L, S | Disk to move, such as `scsi1`, `rootfs` or `mp0`. Without it, the command refuses and lists the disks. |
| `--storage` `<storage>` | – | text | – | no | R, O, L, S | Target storage, which has to take disks of a VM (`images`) or of a container (`rootdir`). Without it, the command refuses. |
| `--delete-source` | – | boolean | off | no | R, O, L, S | Deletes the old volume after the copy, with no way back. |
| `--format` `<format>` | – | `raw`, `qcow2`, `vmdk` | – | no | R, O, L, S | Format of the new volume. Only for VMs. Without it, Proxmox chooses by the target. |
| `--timeout` `<seconds>` | – | integer from 1 to 99999 | `3600` | no | R, O, L, S | Seconds to wait for the Proxmox task. |
| `--yes` | `-y` | boolean | off | no | R, O, L, S | Confirms the action without asking. Required outside an interactive terminal. |
| `--dry-run` | – | boolean | off | no | R, O, L, S | Shows the plan, with node, state and request, without sending anything. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Example

```bash
setupvibe server proxmox guest disk move 100 --disk scsi1 --storage ssd --dry-run
```

### `proxmox guest disk remove`

Take a disk out of a machine and keep or delete its volume.

```bash
setupvibe server proxmox guest disk remove <vmid> [--connection <name>] [--disk <disk>] [--destroy] [--yes] [--confirm <vmid>] [--dry-run]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--disk` `<disk>` | – | text | – | no | R, O, L, S | Disk to take out, such as `scsi1`, `mp0` or `unused0`. Without it, the command refuses and lists the disks. |
| `--destroy` | – | boolean | off | no | R, O, L, S | Also deletes the volume, with no way back. |
| `--yes` | `-y` | boolean | off | no | R, O, L, S | Confirms the action without asking. Required outside an interactive terminal. |
| `--confirm` `<vmid>` | – | integer | – | no | R, O, L, S | Number of the machine again. Required when the volume is deleted, and `--yes` does not replace it. |
| `--dry-run` | – | boolean | off | no | R, O, L, S | Shows the plan, with node, state and request, without sending anything. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Example

```bash
setupvibe server proxmox guest disk remove 100 --disk scsi1 --dry-run
```

### `proxmox guest media`

Put an ISO in the CD drive of a VM or leave the drive empty.

```bash
setupvibe server proxmox guest media <vmid> [--connection <name>] [--iso <volume>] [--eject] [--drive <drive>] [--yes] [--dry-run]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--iso` `<volume>` | – | volume `storage:iso/file` | – | no | R, O, L, S | ISO to put in the drive, as shown by `proxmox image list`. Use this or `--eject`. |
| `--eject` | – | boolean | off | no | R, O, L, S | Leaves the drive empty. Use this or `--iso`. |
| `--drive` `<drive>` | – | text | – | no | R, O, L, S | Drive to change, such as `ide2`. Without it, the first one of the VM applies. On a VM without a drive, it is the position of the new one; without it, `ide2`. |
| `--yes` | `-y` | boolean | off | no | R, O, L, S | Confirms the action without asking. Required outside an interactive terminal. |
| `--dry-run` | – | boolean | off | no | R, O, L, S | Shows the plan, with node, state and request, without sending anything. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Example

```bash
setupvibe server proxmox guest media 100 --iso local:iso/debian-13.iso --dry-run
```

### `proxmox guest boot`

See or change the boot order of a VM.

```bash
setupvibe server proxmox guest boot <vmid> [--connection <name>] [--order <devices>] [--yes] [--dry-run]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--order` `<devices>` | – | comma-separated list | – | no | R, O, L, S | New order, such as `scsi0,ide2,net0`. What is not in the list leaves the order. Without it, the command only reads. |
| `--yes` | `-y` | boolean | off | no | R, O, L, S | Confirms the action without asking. Required outside an interactive terminal. |
| `--dry-run` | – | boolean | off | no | R, O, L, S | Shows the plan, with node, state and request, without sending anything. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Example

```bash
setupvibe server proxmox guest boot 100 --order scsi0,ide2 --dry-run
```

### `proxmox guest cloudinit`

Show the cloud-init of a VM: drive, user, keys, addresses, DNS and what is missing from the image.

```bash
setupvibe server proxmox guest cloudinit [<subcommand>] <vmid> [--connection <name>]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`.

#### Example

```bash
setupvibe server proxmox guest cloudinit 100
```

### `proxmox guest cloudinit set`

Change the user, the public keys, the addresses, the DNS and the own files that cloud-init gives to a VM.

```bash
setupvibe server proxmox guest cloudinit set <vmid> [--connection <name>] [--user <name>] [--ssh-key <key>]... [--no-ssh-keys] [--ip <card=value>]... [--ip6 <card=value>]... [--nameserver <addresses>] [--searchdomain <domain>] [--upgrade <on|off>] [--clear-password] [--custom-user <volume>] [--custom-network <volume>] [--custom-meta <volume>] [--custom-vendor <volume>] [--no-regenerate] [--yes] [--dry-run]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--user` `<name>` | – | text, up to 32 characters | – | no | R, O, L, S | User that receives the keys. Empty (`--user=`) goes back to the default of the image. |
| `--ssh-key` `<key>` | – | OpenSSH public key, repeatable | – | no | R, O, L, S | Key that enters over SSH, the content of a `.pub` file. The keys you send replace the whole list. |
| `--no-ssh-keys` | – | boolean | off | no | R, O, L, S | Takes all the keys out. Does not go with `--ssh-key`. |
| `--ip` `<card=value>` | – | `net0=dhcp` or `net0=192.168.1.20/24,gw=192.168.1.1`, repeatable | – | no | R, O, L, S | IPv4 of a card. `net0=` takes the address out. |
| `--ip6` `<card=value>` | – | `net0=auto`, `net0=dhcp` or `net0=2001:db8::5/64,gw=2001:db8::1`, repeatable | – | no | R, O, L, S | IPv6 of a card. `net0=` takes the address out. |
| `--nameserver` `<addresses>` | – | addresses separated by commas or spaces | – | no | R, O, L, S | Name servers. Empty (`--nameserver=`) uses the ones of the node. |
| `--searchdomain` `<domain>` | – | domain | – | no | R, O, L, S | Search domain. Empty (`--searchdomain=`) uses the one of the node. |
| `--upgrade` `<state>` | – | `on`, `off` | – | no | R, O, L, S | Whether the packages are upgraded at the first start. |
| `--clear-password` | – | boolean | off | no | R, O, L, S | Takes out the password stored in Proxmox. |
| `--custom-user` `<volume>` | – | snippet, such as `local:snippets/base-user.yaml` | – | no | R, O, L, S | File with the `user` part. It replaces the user, the password and the keys. Empty (`--custom-user=`) takes it out. |
| `--custom-network` `<volume>` | – | snippet, such as `local:snippets/base-user.yaml` | – | no | R, O, L, S | File with the `network` part. It replaces the addresses and the DNS. Empty takes it out. |
| `--custom-meta` `<volume>` | – | snippet, such as `local:snippets/base-user.yaml` | – | no | R, O, L, S | File with the `meta` part, the identification of the machine. Empty takes it out. |
| `--custom-vendor` `<volume>` | – | snippet, such as `local:snippets/base-user.yaml` | – | no | R, O, L, S | File with the `vendor` part, which adds to what the others configure. Empty takes it out. |
| `--no-regenerate` | – | boolean | off | no | R, O, L, S | Saves the fields without making the image again. |
| `--yes` | `-y` | boolean | off | no | R, O, L, S | Confirms the action without asking. Required outside an interactive terminal. |
| `--dry-run` | – | boolean | off | no | R, O, L, S | Shows the plan, with node, state and request, without sending anything. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Example

```bash
setupvibe server proxmox guest cloudinit set 100 --user deploy --ssh-key "$(cat ~/.ssh/id_ed25519.pub)" --ip net0=dhcp --dry-run
```

### `proxmox guest cloudinit drive`

Add the cloud-init drive to a VM or remove it with its volume.

```bash
setupvibe server proxmox guest cloudinit drive <vmid> [--connection <name>] [--storage <storage>] [--drive <position>] [--remove] [--yes] [--dry-run]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--storage` `<storage>` | – | text | – | no | R, O, L, S | Storage of the new drive, which has to take disks of VMs (`images`). Use this or `--remove`. |
| `--drive` `<position>` | – | `ide0` to `ide3`, `sata0` to `sata5` or `scsi0` to `scsi30` | – | no | R, O, L, S | Free position of the new drive. Without it, `ide2` or the next free one applies. |
| `--remove` | – | boolean | off | no | R, O, L, S | Takes the drive out and deletes its volume. Use this or `--storage`. |
| `--yes` | `-y` | boolean | off | no | R, O, L, S | Confirms the action without asking. Required outside an interactive terminal. |
| `--dry-run` | – | boolean | off | no | R, O, L, S | Shows the plan, with node, state and request, without sending anything. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Example

```bash
setupvibe server proxmox guest cloudinit drive 100 --storage local-lvm --dry-run
```

### `proxmox guest cloudinit regenerate`

Make the cloud-init image of a VM again with the saved fields.

```bash
setupvibe server proxmox guest cloudinit regenerate <vmid> [--connection <name>] [--yes] [--dry-run]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--yes` | `-y` | boolean | off | no | R, O, L, S | Confirms the action without asking. Required outside an interactive terminal. |
| `--dry-run` | – | boolean | off | no | R, O, L, S | Shows the plan, with node, state and request, without sending anything. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Example

```bash
setupvibe server proxmox guest cloudinit regenerate 100 --dry-run
```

### `proxmox guest cloudinit dump`

Show the configuration that cloud-init gives to a VM, with the password hidden.

```bash
setupvibe server proxmox guest cloudinit dump <vmid> [--connection <name>] [--type <user|network|meta>]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--type` `<type>` | – | `user`, `network`, `meta` | `user` | no | R, O, L, S | Part to show: user and keys, network or metadata. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`.

#### Example

```bash
setupvibe server proxmox guest cloudinit dump 100 --type network
```

### `proxmox guest nic`

Add, change or remove network cards of a machine.

```bash
setupvibe server proxmox guest nic <subcommand> [options]
```

Only global options apply.

Exit codes `0`, `1`, `2`, `11`, `12`.

#### Example

```bash
setupvibe server proxmox guest nic add 100 --bridge vmbr1 --dry-run
```

### `proxmox guest nic add`

Add a network card to a VM or container.

```bash
setupvibe server proxmox guest nic add <vmid> --bridge <bridge> [--connection <name>] [--vlan <tag>] [--firewall [state]] [--model <model>] [--ip <address>] [--gateway <address>] [--yes] [--dry-run]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--bridge` `<bridge>` | – | text | – | yes | R, O, L, S | Bridge of the node the card joins. See the existing ones with `proxmox bridges`. |
| `--vlan` `<tag>` | – | integer from 1 to 4094 | – | no | R, O, L, S | Number of the VLAN. |
| `--firewall` `[state]` | – | `true`, `false` | `false` | no | R, O, L, S | Uses the Proxmox firewall on the card. Without a value, `true` applies. |
| `--model` `<model>` | – | `virtio`, `e1000`, `rtl8139`, `vmxnet3` | `virtio` | no | R, O, L, S | Model of the card. Only for VMs. |
| `--ip` `<address>` | – | `dhcp` or IPv4 with mask | `dhcp` | no | R, O, L, S | Address of the card, such as `10.0.0.5/24`. Only for containers. |
| `--gateway` `<address>` | – | IPv4 | – | no | R, O, L, S | Router of the network. Only for containers, with a fixed address in `--ip`. |
| `--yes` | `-y` | boolean | off | no | R, O, L, S | Confirms the action without asking. Required outside an interactive terminal. |
| `--dry-run` | – | boolean | off | no | R, O, L, S | Shows the plan, with node, state and request, without sending anything. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Example

```bash
setupvibe server proxmox guest nic add 100 --bridge vmbr1 --dry-run
```

### `proxmox guest nic set`

Change a network card of a machine.

```bash
setupvibe server proxmox guest nic set <vmid> [--connection <name>] [--nic <nic>] [--bridge <bridge>] [--vlan <tag|none>] [--firewall <true|false>] [--model <model>] [--ip <address>] [--gateway <address>] [--yes] [--dry-run]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--nic` `<nic>` | – | text | – | no | R, O, L, S | Card to change, such as `net0`. Without it, the command refuses and lists the cards. |
| `--bridge` `<bridge>` | – | text | – | no | R, O, L, S | New bridge. See the existing ones with `proxmox bridges`. |
| `--vlan` `<tag\|none>` | – | integer from 1 to 4094 or `none` | – | no | R, O, L, S | New VLAN. `none` takes the present one out. |
| `--firewall` `<true\|false>` | – | `true`, `false` | – | no | R, O, L, S | Says whether the card uses the Proxmox firewall. |
| `--model` `<model>` | – | `virtio`, `e1000`, `rtl8139`, `vmxnet3` | – | no | R, O, L, S | New model. Only for VMs. |
| `--ip` `<address>` | – | `dhcp` or IPv4 with mask | – | no | R, O, L, S | New address. `dhcp` also takes the gateway out. Only for containers. |
| `--gateway` `<address>` | – | IPv4 | – | no | R, O, L, S | New router. Only for containers with a fixed address. |
| `--yes` | `-y` | boolean | off | no | R, O, L, S | Confirms the action without asking. Required outside an interactive terminal. |
| `--dry-run` | – | boolean | off | no | R, O, L, S | Shows the plan, with node, state and request, without sending anything. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Example

```bash
setupvibe server proxmox guest nic set 100 --nic net0 --vlan 20 --dry-run
```

### `proxmox guest nic remove`

Remove a network card of a machine.

```bash
setupvibe server proxmox guest nic remove <vmid> [--connection <name>] [--nic <nic>] [--yes] [--dry-run]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--nic` `<nic>` | – | text | – | no | R, O, L, S | Card to take out, such as `net1`. Without it, the command refuses and lists the cards. |
| `--yes` | `-y` | boolean | off | no | R, O, L, S | Confirms the action without asking. Required outside an interactive terminal. |
| `--dry-run` | – | boolean | off | no | R, O, L, S | Shows the plan, with node, state and request, without sending anything. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Example

```bash
setupvibe server proxmox guest nic remove 100 --nic net1 --dry-run
```

### `proxmox guest clone`

Copy a VM, container or template to a new machine.

```bash
setupvibe server proxmox guest clone <vmid> --name <name> [--connection <name>] [--newid <vmid>] [--full | --linked] [--target <node>] [--storage <storage>] [--timeout <seconds>] [--yes] [--dry-run]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--name` `<name>` | – | text | – | yes | R, O, L, S | Name of the new machine: letters, numbers, hyphens and dots, starting and ending with a letter or number. |
| `--newid` `<vmid>` | – | integer from 100 to 999999999 | next free ID | no | R, O, L, S | Number of the new machine. An ID in use is refused. |
| `--full` | – | boolean | on outside a template | no | R, O, L, S | Copies the whole disks. Does not combine with `--linked`. |
| `--linked` | – | boolean | on for a template | no | R, O, L, S | Uses the disks of the template. Only when the source is a template, and not with `--storage`. |
| `--target` `<node>` | – | text | node of the source | no | R, O, L, S | Node of the new machine. It must exist and not be offline. |
| `--storage` `<storage>` | – | text | same as the source | no | R, O, L, S | Storage of the copied disks. Only in a full clone. |
| `--timeout` `<seconds>` | – | integer from 1 to 99999 | `600` | no | R, O, L, S | Seconds to wait for the Proxmox task. |
| `--yes` | `-y` | boolean | off | no | R, O, L, S | Confirms the action without asking. Required outside an interactive terminal. |
| `--dry-run` | – | boolean | off | no | R, O, L, S | Shows the plan, with node, state and request, without sending anything. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Example

```bash
setupvibe server proxmox guest clone 100 --name web-02 --dry-run
```

### `proxmox guest migrate`

Move a VM or container to another node of the cluster.

```bash
setupvibe server proxmox guest migrate <vmid> --target <node> [--connection <name>] [--with-local-disks] [--target-storage <storage>] [--timeout <seconds>] [--yes] [--dry-run]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--target` `<node>` | – | text | – | yes | R, O, L, S | Node that receives the machine. It must exist, be online and differ from the present node. |
| `--with-local-disks` | – | boolean | off | no | R, O, L, S | Copies the disks that only exist on the present node. Only for VMs. |
| `--target-storage` `<storage>` | – | text | the one of the same name | no | R, O, L, S | Storage of the disks on the new node. |
| `--timeout` `<seconds>` | – | integer from 1 to 99999 | `1800` | no | R, O, L, S | Seconds to wait for the Proxmox task. |
| `--yes` | `-y` | boolean | off | no | R, O, L, S | Confirms the action without asking. Required outside an interactive terminal. |
| `--dry-run` | – | boolean | off | no | R, O, L, S | Shows the plan, with node, state and request, without sending anything. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Example

```bash
setupvibe server proxmox guest migrate 100 --target pve2 --dry-run
```

### `proxmox guest remove`

Delete a stopped VM or container, with its disks.

```bash
setupvibe server proxmox guest remove <vmid> --confirm <vmid> [--connection <name>] [--purge] [--timeout <seconds>] [--dry-run]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--purge` | – | boolean | off | no | R, O, L, S | Also takes the machine out of backup jobs and replication and deletes its disks that no configuration cites. |
| `--timeout` `<seconds>` | – | integer from 1 to 99999 | `120` | no | R, O, L, S | Seconds to wait for the Proxmox task. |
| `--confirm` `<vmid>` | – | text | – | yes, except with `--dry-run` | R, O, L, S | The machine number again. `--yes` does not replace it. |
| `--dry-run` | – | boolean | off | no | R, O, L, S | Shows the plan, with node, state and request, without sending anything. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Example

```bash
setupvibe server proxmox guest remove 100 --dry-run
```

### `proxmox vm`

Create VMs.

```bash
setupvibe server proxmox vm <subcommand> [options]
```

Only global options apply.

Exit codes `0`, `1`, `2`, `11`, `12`.

#### Example

```bash
setupvibe server proxmox vm create --node pve1 --name web --storage local-lvm --disk 32 --dry-run
```

### `proxmox vm create`

Create a VM with a new, empty disk.

```bash
setupvibe server proxmox vm create --node <node> --name <name> --storage <storage> --disk <GiB> [--connection <name>] [--vmid <vmid>] [--cores <n>] [--memory <MiB>] [--bridge <bridge>] [--iso <volume>] [--ostype <type>] [--bios <type>] [--agent] [--description <text>] [--onboot] [--start] [--timeout <seconds>] [--yes] [--dry-run]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--node` `<node>` | – | text | – | yes | R, O, L, S | Node that gets the machine. It must exist and be online. |
| `--name` `<name>` | – | text | – | yes | R, O, L, S | Name of the VM, with up to 63 letters, digits, hyphens and dots, starting and ending with a letter or digit. |
| `--storage` `<storage>` | – | text | – | yes | R, O, L, S | Storage of the disk. It must take VM disks (`images`). |
| `--disk` `<GiB>` | – | integer from 1 up | – | yes | R, O, L, S | Disk size, in GiB. It can grow later, but not shrink. |
| `--vmid` `<vmid>` | – | integer from 100 to 999999999 | next free ID | no | R, O, L, S | Number of the new machine. An ID in use is refused. |
| `--cores` `<n>` | – | integer from 1 up | `2` | no | R, O, L, S | Cores of the VM. |
| `--memory` `<MiB>` | – | integer from 16 up | `2048` | no | R, O, L, S | Memory, in MiB. 1024 MiB is 1 GiB. |
| `--bridge` `<bridge>` | – | text | `vmbr0` | no | R, O, L, S | Bridge of the node the machine joins. See the existing ones with `proxmox bridges`. |
| `--iso` `<volume>` | – | text | – | no | R, O, L, S | Installation ISO, such as `local:iso/debian-13.iso`. See the existing ones with `proxmox image list --kind iso`. |
| `--ostype` `<type>` | – | `other`, `l24`, `l26`, `win7`, `win8`, `win10`, `win11`, `solaris` | `l26` | no | R, O, L, S | System the VM will run. `l26` is current Linux. |
| `--bios` `<type>` | – | `seabios`, `ovmf` | `seabios` | no | R, O, L, S | Firmware. `ovmf` is UEFI, asked by systems such as Windows 11. |
| `--agent` | – | boolean | off | no | R, O, L, S | Turns on the QEMU agent in the configuration. The program is installed apart, inside the VM. |
| `--description` `<text>` | – | text | – | no | R, O, L, S | Description kept with the VM. |
| `--onboot` | – | boolean | off | no | R, O, L, S | Starts the machine together with the node. |
| `--start` | – | boolean | off | no | R, O, L, S | Starts the machine as soon as the creation ends. |
| `--timeout` `<seconds>` | – | integer from 1 to 99999 | `600` | no | R, O, L, S | Seconds to wait for the Proxmox task. |
| `--yes` | `-y` | boolean | off | no | R, O, L, S | Confirms the action without asking. Required outside an interactive terminal. |
| `--dry-run` | – | boolean | off | no | R, O, L, S | Shows the plan, with node, values and request, without sending anything. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Example

```bash
setupvibe server proxmox vm create --node pve1 --name web --storage local-lvm --disk 32 --iso local:iso/debian-13.iso --dry-run
```

### `proxmox ct`

Create LXC containers.

```bash
setupvibe server proxmox ct <subcommand> [options]
```

Only global options apply.

Exit codes `0`, `1`, `2`, `11`, `12`.

#### Example

```bash
setupvibe server proxmox ct create --node pve1 --hostname db --template local:vztmpl/debian-13-standard_13.0-1_amd64.tar.zst --storage local-lvm --disk 8 --dry-run
```

### `proxmox ct create`

Create an LXC container from a template.

```bash
setupvibe server proxmox ct create --node <node> --hostname <name> --template <volume> --storage <storage> --disk <GiB> [--connection <name>] [--vmid <vmid>] [--cores <n>] [--memory <MiB>] [--bridge <bridge>] [--ip <address>] [--gateway <address>] [--swap <MiB>] [--ssh-public-key <key>] [--privileged] [--nesting] [--onboot] [--start] [--timeout <seconds>] [--yes] [--dry-run]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--node` `<node>` | – | text | – | yes | R, O, L, S | Node that gets the machine. It must exist and be online. |
| `--hostname` `<name>` | – | text | – | yes | R, O, L, S | Name of the container, with up to 63 letters, digits, hyphens and dots, starting and ending with a letter or digit. |
| `--template` `<volume>` | – | text | – | yes | R, O, L, S | Template of the system, such as `local:vztmpl/debian-13-standard_13.0-1_amd64.tar.zst`. See the existing ones with `proxmox image list --kind template`. |
| `--storage` `<storage>` | – | text | – | yes | R, O, L, S | Storage of the disk. It must take container disks (`rootdir`). |
| `--disk` `<GiB>` | – | integer from 1 up | – | yes | R, O, L, S | Disk size, in GiB. It can grow later, but not shrink. |
| `--vmid` `<vmid>` | – | integer from 100 to 999999999 | next free ID | no | R, O, L, S | Number of the new machine. An ID in use is refused. |
| `--cores` `<n>` | – | integer from 1 up | `1` | no | R, O, L, S | Cores of the container. |
| `--memory` `<MiB>` | – | integer from 16 up | `512` | no | R, O, L, S | Memory, in MiB. 1024 MiB is 1 GiB. |
| `--bridge` `<bridge>` | – | text | `vmbr0` | no | R, O, L, S | Bridge of the node the machine joins. See the existing ones with `proxmox bridges`. |
| `--ip` `<address>` | – | `dhcp` or an IPv4 with its mask | `dhcp` | no | R, O, L, S | Address of the container, such as `192.168.1.50/24`. |
| `--gateway` `<address>` | – | IPv4 | – | no | R, O, L, S | Router of the network, such as `192.168.1.1`. Only with a fixed address in `--ip`. |
| `--swap` `<MiB>` | – | integer from 0 up | `512` | no | R, O, L, S | Swap, in MiB. `0` creates it without swap. |
| `--ssh-public-key` `<key>` | – | OpenSSH public key | – | no | R, O, L, S | Public key that logs in as root over SSH, such as the content of `~/.ssh/id_ed25519.pub`. |
| `--privileged` | – | boolean | off | no | R, O, L, S | Creates a privileged container: its root becomes the root of the node. |
| `--nesting` | – | boolean | off | no | R, O, L, S | Lets it run containers inside, as Docker needs. |
| `--onboot` | – | boolean | off | no | R, O, L, S | Starts the machine together with the node. |
| `--start` | – | boolean | off | no | R, O, L, S | Starts the machine as soon as the creation ends. |
| `--timeout` `<seconds>` | – | integer from 1 to 99999 | `600` | no | R, O, L, S | Seconds to wait for the Proxmox task. |
| `--yes` | `-y` | boolean | off | no | R, O, L, S | Confirms the action without asking. Required outside an interactive terminal. |
| `--dry-run` | – | boolean | off | no | R, O, L, S | Shows the plan, with node, values and request, without sending anything. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Example

```bash
setupvibe server proxmox ct create --node pve1 --hostname db --template local:vztmpl/debian-13-standard_13.0-1_amd64.tar.zst --storage local-lvm --disk 8 --dry-run
```

### `proxmox snapshot`

Keep the state of a machine and go back to it.

```bash
setupvibe server proxmox snapshot <subcommand> [options]
```

Only global options apply.

Exit codes `0`, `1`, `2`, `11`, `12`.

#### Example

```bash
setupvibe server proxmox snapshot list 100
```

### `proxmox snapshot list`

See the snapshots of a VM or container.

```bash
setupvibe server proxmox snapshot list <vmid> [--connection <name>] [--json]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`.

#### Example

```bash
setupvibe server proxmox snapshot list 100
```

### `proxmox snapshot create`

Take a snapshot before a change.

```bash
setupvibe server proxmox snapshot create <vmid> <name> [--connection <name>] [--description <text>] [--vmstate] [--timeout <seconds>] [--yes] [--dry-run]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--description` `<text>` | – | text | – | no | R, O, L, S | Text kept with the snapshot. If it starts with a hyphen, use the form `--description=<text>`. |
| `--vmstate` | – | boolean | off | no | R, O, L, S | Also keeps the memory. Only on a running VM. |
| `--timeout` `<seconds>` | – | integer from 1 to 99999 | `120` | no | R, O, L, S | Seconds to wait for the Proxmox task. |
| `--yes` | `-y` | boolean | off | no | R, O, L, S | Confirms the action without asking. Required outside an interactive terminal. |
| `--dry-run` | – | boolean | off | no | R, O, L, S | Shows the plan, with node, state and request, without sending anything. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Example

```bash
setupvibe server proxmox snapshot create 100 antes-upgrade --dry-run
```

### `proxmox snapshot rollback`

Take a machine back to the state of a snapshot.

```bash
setupvibe server proxmox snapshot rollback <vmid> <name> --confirm <name> [--connection <name>] [--timeout <seconds>] [--dry-run]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--timeout` `<seconds>` | – | integer from 1 to 99999 | `120` | no | R, O, L, S | Seconds to wait for the Proxmox task. |
| `--confirm` `<name>` | – | text | – | yes, except with `--dry-run` | R, O, L, S | The snapshot name again. `--yes` does not replace it. |
| `--dry-run` | – | boolean | off | no | R, O, L, S | Shows the plan, with node, state and request, without sending anything. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Example

```bash
setupvibe server proxmox snapshot rollback 100 antes-upgrade --dry-run
```

### `proxmox snapshot remove`

Delete a snapshot you no longer need.

```bash
setupvibe server proxmox snapshot remove <vmid> <name> --confirm <name> [--connection <name>] [--timeout <seconds>] [--dry-run]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--timeout` `<seconds>` | – | integer from 1 to 99999 | `120` | no | R, O, L, S | Seconds to wait for the Proxmox task. |
| `--confirm` `<name>` | – | text | – | yes, except with `--dry-run` | R, O, L, S | The snapshot name again. `--yes` does not replace it. |
| `--dry-run` | – | boolean | off | no | R, O, L, S | Shows the plan, with node, state and request, without sending anything. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Example

```bash
setupvibe server proxmox snapshot remove 100 antes-upgrade --dry-run
```

### `proxmox backup`

Make, restore, schedule and delete backups of machines.

```bash
setupvibe server proxmox backup <subcommand> [options]
```

Only global options apply.

Exit codes `0`, `1`, `2`, `11`, `12`.

#### Example

```bash
setupvibe server proxmox backup list
```

### `proxmox backup list`

See the backups of a server.

```bash
setupvibe server proxmox backup list [--connection <name>] [--vmid <vmid>] [--storage <storage>] [--json]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--vmid` `<vmid>` | – | integer | – | no | R, O, L, S | Shows only the backups of this VM or container. |
| `--storage` `<storage>` | – | text | – | no | R, O, L, S | Reads only this storage. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`.

#### Example

```bash
setupvibe server proxmox backup list --vmid 100
```

### `proxmox backup create`

Back up a VM or container.

```bash
setupvibe server proxmox backup create <vmid> [--connection <name>] [--storage <storage>] [--mode snapshot|suspend|stop] [--compress zstd|gzip|lzo|none] [--notes <text>] [--protected] [--timeout <seconds>] [--yes] [--dry-run]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--storage` `<storage>` | – | text | the only one of the node that takes backups | no | R, O, L, S | Storage of the backup. Required when the node has more than one for backups. |
| `--mode` `<mode>` | – | `snapshot`, `suspend`, `stop` | `snapshot` | no | R, O, L, S | `snapshot` copies without stopping the machine, `suspend` freezes it for a while and `stop` keeps it off during the copy. |
| `--compress` `<type>` | – | `zstd`, `gzip`, `lzo`, `none` | `zstd` | no | R, O, L, S | Compression. Not used by a Proxmox Backup Server, which compresses by itself. |
| `--notes` `<text>` | – | text | – | no | R, O, L, S | Text kept with the backup. Proxmox fills in `{{guestname}}`, `{{node}}` and `{{vmid}}`. If it starts with a hyphen, use the form `--notes=<text>`. |
| `--protected` | – | boolean | off | no | R, O, L, S | Protects the backup against removal. |
| `--timeout` `<seconds>` | – | integer from 1 to 99999 | `1800` | no | R, O, L, S | Seconds to wait for the Proxmox task. |
| `--yes` | `-y` | boolean | off | no | R, O, L, S | Confirms the action without asking. Required outside an interactive terminal. |
| `--dry-run` | – | boolean | off | no | R, O, L, S | Shows the plan, with node, state and request, without sending anything. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Example

```bash
setupvibe server proxmox backup create 100 --dry-run
```

### `proxmox backup update`

Change the notes or the protection of a backup.

```bash
setupvibe server proxmox backup update <volume> [--connection <name>] [--notes <text>] [--protected true|false] [--confirm <volume>] [--yes] [--dry-run]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--notes` `<text>` | – | text | – | one of `--notes` and `--protected` | R, O, L, S | New notes, in place of the present ones. An empty text erases them. |
| `--protected` `<state>` | – | `true`, `false` | – | one of `--notes` and `--protected` | R, O, L, S | `true` protects the backup against removal and `false` takes the protection off. |
| `--confirm` `<volume>` | – | text | – | to take the protection off, except with `--dry-run` | R, O, L, S | The volume of the backup again. `--yes` does not replace it. |
| `--yes` | `-y` | boolean | off | no | R, O, L, S | Confirms the change of the notes and the protection without asking. Required for them outside an interactive terminal. |
| `--dry-run` | – | boolean | off | no | R, O, L, S | Shows the plan, with the request, without sending anything. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Example

```bash
setupvibe server proxmox backup update local:backup/vzdump-qemu-100-2026_12_20-03_00_00.vma.zst --protected true --dry-run
```

### `proxmox backup remove`

Delete a backup you no longer need.

```bash
setupvibe server proxmox backup remove <volume> --confirm <volume> [--connection <name>] [--timeout <seconds>] [--dry-run]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--timeout` `<seconds>` | – | integer from 1 to 99999 | `120` | no | R, O, L, S | Seconds to wait for the Proxmox task. |
| `--confirm` `<volume>` | – | text | – | yes, except with `--dry-run` | R, O, L, S | The volume of the backup again. `--yes` does not replace it. |
| `--dry-run` | – | boolean | off | no | R, O, L, S | Shows the plan, with node, state and request, without sending anything. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Example

```bash
setupvibe server proxmox backup remove local:backup/vzdump-qemu-100-2026_12_20-03_00_00.vma.zst --dry-run
```

### `proxmox backup restore`

Restore a backup to a new machine or over a stopped one.

```bash
setupvibe server proxmox backup restore <volume> [--connection <name>] [--vmid <vmid>] [--storage <storage>] [--force --confirm <vmid>] [--timeout <seconds>] [--yes] [--dry-run]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--vmid` `<vmid>` | – | integer from 100 to 999999999 | next free ID | no | R, O, L, S | Number of the restored machine. Required with `--force`. |
| `--storage` `<storage>` | – | text | the one in the backup for a VM; Proxmox chooses for a container | no | R, O, L, S | Storage of the disks. Give it for a container, because the default of Proxmox may not take its disks. |
| `--force` | – | boolean | off | no | R, O, L, S | Replaces the stopped machine that has the ID. Its present disks are deleted. |
| `--timeout` `<seconds>` | – | integer from 1 to 99999 | `1800` | no | R, O, L, S | Seconds to wait for the Proxmox task. |
| `--confirm` `<vmid>` | – | text | – | with `--force`, except with `--dry-run` | R, O, L, S | The machine number again. `--yes` does not replace it. |
| `--yes` | `-y` | boolean | off | no | R, O, L, S | Confirms a restore without `--force` without asking. Required for it outside an interactive terminal. |
| `--dry-run` | – | boolean | off | no | R, O, L, S | Shows the plan, with node, state and request, without sending anything. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Example

```bash
setupvibe server proxmox backup restore local:backup/vzdump-qemu-100-2026_12_20-03_00_00.vma.zst --dry-run
```

### `proxmox backup job`

Schedule automatic backups, keep the jobs and run one of them at once.

```bash
setupvibe server proxmox backup job <subcommand> [options]
```

Only global options apply.

Exit codes `0`, `1`, `2`, `11`, `12`.

#### Example

```bash
setupvibe server proxmox backup job list
```

### `proxmox backup job list`

See the backup jobs of a server.

```bash
setupvibe server proxmox backup job list [--connection <name>] [--json]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`.

#### Example

```bash
setupvibe server proxmox backup job list
```

### `proxmox backup job show`

See a job and the machines it backs up.

```bash
setupvibe server proxmox backup job show <id> [--connection <name>] [--json]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`.

#### Example

```bash
setupvibe server proxmox backup job show backup-1a2b3c4d-5e6f
```

### `proxmox backup job create`

Schedule automatic backups of machines.

```bash
setupvibe server proxmox backup job create --schedule <event> --storage <storage> (--vmid <vmids> | --all [--exclude <vmids>] | --pool <pool>) [--connection <name>] [--node <node>] [--mode snapshot|suspend|stop] [--compress zstd|gzip|lzo|none] [--keep-all | --keep-last <n> --keep-hourly <n> --keep-daily <n> --keep-weekly <n> --keep-monthly <n> --keep-yearly <n>] [--notes-template <text>] [--comment <text>] [--disabled] [--yes] [--dry-run]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--schedule` `<event>` | – | text | – | yes | R, O, L, S | When it runs, in the calendar format of Proxmox and on the clock of the server: `'mon..fri 02:00'`, `'sat 03:00'`, `daily`. |
| `--storage` `<storage>` | – | text | – | yes | R, O, L, S | Storage of the backups. It must take backups. |
| `--vmid` `<vmids>` | – | IDs separated by commas | – | one of `--vmid`, `--all` and `--pool` | R, O, L, S | Backs up only these machines. |
| `--all` | – | boolean | off | one of `--vmid`, `--all` and `--pool` | R, O, L, S | Backs up every machine, also the ones created later. |
| `--exclude` `<vmids>` | – | IDs separated by commas | – | no | R, O, L, S | Exceptions to `--all`. |
| `--pool` `<pool>` | – | text | – | one of `--vmid`, `--all` and `--pool` | R, O, L, S | Backs up the machines that are in this Proxmox pool. |
| `--node` `<node>` | – | text | any node | no | R, O, L, S | Runs only on this node. The machines of the other nodes are left out. |
| `--mode` `<mode>` | – | `snapshot`, `suspend`, `stop` | `snapshot` | no | R, O, L, S | `snapshot` copies without stopping the machine, `suspend` freezes it for a while and `stop` keeps it off during the copy. |
| `--compress` `<type>` | – | `zstd`, `gzip`, `lzo`, `none` | `zstd` | no | R, O, L, S | Compression. Not used by a Proxmox Backup Server, which compresses by itself. |
| `--keep-last` `<n>` | – | integer, 0 or higher | – | no | R, O, L, S | Keeps the `n` newest backups of each machine. |
| `--keep-hourly` `<n>` | – | integer, 0 or higher | – | no | R, O, L, S | Keeps the newest backup of each of the `n` most recent hours that have one. |
| `--keep-daily` `<n>` | – | integer, 0 or higher | – | no | R, O, L, S | Keeps the newest backup of each of the `n` most recent days that have one. |
| `--keep-weekly` `<n>` | – | integer, 0 or higher | – | no | R, O, L, S | Keeps the newest backup of each of the `n` most recent weeks that have one. |
| `--keep-monthly` `<n>` | – | integer, 0 or higher | – | no | R, O, L, S | Keeps the newest backup of each of the `n` most recent months that have one. |
| `--keep-yearly` `<n>` | – | integer, 0 or higher | – | no | R, O, L, S | Keeps the newest backup of each of the `n` most recent years that have one. |
| `--keep-all` | – | boolean | off | no | R, O, L, S | Keeps every backup. It does not go with the other `--keep-*` rules. |
| `--notes-template` `<text>` | – | text | – | no | R, O, L, S | Notes of each backup. Proxmox fills in `{{guestname}}`, `{{node}}` and `{{vmid}}`. |
| `--comment` `<text>` | – | text | – | no | R, O, L, S | Text kept with the job. |
| `--disabled` | – | boolean | off | no | R, O, L, S | Creates the job off. It is kept and does not run. |
| `--yes` | `-y` | boolean | off | no | R, O, L, S | Confirms the action without asking. Required outside an interactive terminal. |
| `--dry-run` | – | boolean | off | no | R, O, L, S | Shows the plan, with the request, without sending anything. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Example

```bash
setupvibe server proxmox backup job create --schedule 'mon..fri 02:00' --storage pbs --vmid 100,200 --dry-run
```

### `proxmox backup job update`

Change a job, or turn it on or off.

```bash
setupvibe server proxmox backup job update <id> [--connection <name>] [--schedule <event>] [--storage <storage>] [--vmid <vmids> | --all [--exclude <vmids>] | --pool <pool>] [--node <node>] [--mode snapshot|suspend|stop] [--compress zstd|gzip|lzo|none] [--keep-all | --keep-last <n> --keep-hourly <n> --keep-daily <n> --keep-weekly <n> --keep-monthly <n> --keep-yearly <n>] [--notes-template <text>] [--comment <text>] [--enable | --disable] [--clear <options>] [--yes] [--dry-run]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--schedule` `<event>` | – | text | – | no | R, O, L, S | When it runs, in the calendar format of Proxmox and on the clock of the server: `'mon..fri 02:00'`, `'sat 03:00'`, `daily`. |
| `--storage` `<storage>` | – | text | – | no | R, O, L, S | Storage of the backups. It must take backups. |
| `--vmid` `<vmids>` | – | IDs separated by commas | – | no | R, O, L, S | Backs up only these machines from now on, in place of the present selection. |
| `--all` | – | boolean | off | no | R, O, L, S | Backs up every machine from now on, also the ones created later. |
| `--exclude` `<vmids>` | – | IDs separated by commas | – | no | R, O, L, S | Exceptions to `--all`. It works alone when the job already takes every machine. |
| `--pool` `<pool>` | – | text | – | no | R, O, L, S | Backs up the machines of this Proxmox pool from now on. |
| `--node` `<node>` | – | text | – | no | R, O, L, S | Runs only on this node. The machines of the other nodes are left out. |
| `--mode` `<mode>` | – | `snapshot`, `suspend`, `stop` | – | no | R, O, L, S | `snapshot` copies without stopping the machine, `suspend` freezes it for a while and `stop` keeps it off during the copy. |
| `--compress` `<type>` | – | `zstd`, `gzip`, `lzo`, `none` | – | no | R, O, L, S | Compression. Not used by a Proxmox Backup Server, which compresses by itself. |
| `--keep-last` `<n>` | – | integer, 0 or higher | – | no | R, O, L, S | Keeps the `n` newest backups of each machine. |
| `--keep-hourly` `<n>` | – | integer, 0 or higher | – | no | R, O, L, S | Keeps the newest backup of each of the `n` most recent hours that have one. |
| `--keep-daily` `<n>` | – | integer, 0 or higher | – | no | R, O, L, S | Keeps the newest backup of each of the `n` most recent days that have one. |
| `--keep-weekly` `<n>` | – | integer, 0 or higher | – | no | R, O, L, S | Keeps the newest backup of each of the `n` most recent weeks that have one. |
| `--keep-monthly` `<n>` | – | integer, 0 or higher | – | no | R, O, L, S | Keeps the newest backup of each of the `n` most recent months that have one. |
| `--keep-yearly` `<n>` | – | integer, 0 or higher | – | no | R, O, L, S | Keeps the newest backup of each of the `n` most recent years that have one. |
| `--keep-all` | – | boolean | off | no | R, O, L, S | Keeps every backup. It does not go with the other `--keep-*` rules. |
| `--notes-template` `<text>` | – | text | – | no | R, O, L, S | Notes of each backup. Proxmox fills in `{{guestname}}`, `{{node}}` and `{{vmid}}`. |
| `--comment` `<text>` | – | text | – | no | R, O, L, S | Text kept with the job. |
| `--enable` | – | boolean | off | no | R, O, L, S | Turns the job on. |
| `--disable` | – | boolean | off | no | R, O, L, S | Turns the job off. Its machines get no automatic backup from it. |
| `--clear` `<options>` | – | `retention`, `comment`, `notes-template`, `node`, separated by commas | – | no | R, O, L, S | Takes these options out of the job. When `retention` is taken out, the one of the storage applies again. |
| `--yes` | `-y` | boolean | off | no | R, O, L, S | Confirms the action without asking. Required outside an interactive terminal. |
| `--dry-run` | – | boolean | off | no | R, O, L, S | Shows the plan, with the request, without sending anything. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Example

```bash
setupvibe server proxmox backup job update backup-1a2b3c4d-5e6f --schedule daily --dry-run
```

### `proxmox backup job run`

Run a job now, without changing its schedule.

```bash
setupvibe server proxmox backup job run <id> [--connection <name>] [--node <node>] [--timeout <seconds>] [--yes] [--dry-run]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--node` `<node>` | – | text | – | no | R, O, L, S | Runs only on this node. |
| `--timeout` `<seconds>` | – | integer from 1 to 99999 | `14400` | no | R, O, L, S | Seconds to wait for the Proxmox task on each node. |
| `--yes` | `-y` | boolean | off | no | R, O, L, S | Confirms the action without asking. Required outside an interactive terminal. |
| `--dry-run` | – | boolean | off | no | R, O, L, S | Shows the plan, with the machines of each node, without sending anything. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Example

```bash
setupvibe server proxmox backup job run backup-1a2b3c4d-5e6f --dry-run
```

### `proxmox backup job remove`

Delete a job and keep the backups already made.

```bash
setupvibe server proxmox backup job remove <id> --confirm <id> [--connection <name>] [--dry-run]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--confirm` `<id>` | – | text | – | yes, except with `--dry-run` | R, O, L, S | The ID of the job again. `--yes` does not replace it. |
| `--dry-run` | – | boolean | off | no | R, O, L, S | Shows the plan, with the request, without sending anything. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Example

```bash
setupvibe server proxmox backup job remove backup-1a2b3c4d-5e6f --dry-run
```

### `proxmox backup uncovered`

Find the machines without a scheduled backup.

```bash
setupvibe server proxmox backup uncovered [--connection <name>] [--json]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`.

#### Example

```bash
setupvibe server proxmox backup uncovered
```

### `proxmox image`

See, download, send and delete ISOs, container templates and disk images, and create VM templates.

```bash
setupvibe server proxmox image <subcommand> [options]
```

Only global options apply.

Exit codes `0`, `1`, `2`, `11`, `12`.

#### Example

```bash
setupvibe server proxmox image list
```

### `proxmox image list`

List the ISOs, the container templates and the disk images of the storage.

```bash
setupvibe server proxmox image list [--connection <name>] [--kind <kind>] [--storage <storage>] [--node <node>] [--json]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--kind` `<kind>` | – | `iso`, `template`, `disk` | all | no | R, O, L, S | Shows only the ISOs, only the templates or only the disk images. |
| `--storage` `<storage>` | – | text | – | no | R, O, L, S | Only the images of this storage. |
| `--node` `<node>` | – | text | – | no | R, O, L, S | Only the images this node reaches. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`.

#### Example

```bash
setupvibe server proxmox image list --kind iso
```

### `proxmox image targets`

List the storages that receive files and the free space of each one.

```bash
setupvibe server proxmox image targets [--connection <name>] [--node <node>] [--json]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--node` `<node>` | – | text | – | no | R, O, L, S | Only the storages of this node. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`.

#### Example

```bash
setupvibe server proxmox image targets --node pve1
```

### `proxmox image catalog`

List the container templates that Proxmox offers to download.

```bash
setupvibe server proxmox image catalog [--connection <name>] [--node <node>] [--section <section>] [--search <text>] [--json]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--node` `<node>` | – | text | first online node | no | R, O, L, S | Node the catalog is read from. |
| `--section` `<section>` | – | text | – | no | R, O, L, S | Only this section, such as `system` or `turnkeylinux`. |
| `--search` `<text>` | – | text | – | no | R, O, L, S | Only the templates with this text in the name or the headline. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`.

#### Example

```bash
setupvibe server proxmox image catalog --section system
```

### `proxmox image download`

Download an ISO, a container template or a disk image straight to the node.

```bash
setupvibe server proxmox image download --node <node> --storage <storage> [--connection <name>] [--url <url>] [--template <name>] [--filename <name>] [--kind <iso|template|disk>] [--checksum <value>] [--checksum-algorithm <algorithm>] [--timeout <seconds>] [--yes] [--dry-run]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--node` `<node>` | – | text | – | yes | R, O, L, S | Node that downloads the file. It must exist and be online. |
| `--storage` `<storage>` | – | text | – | yes | R, O, L, S | Storage that receives the file. It must take its kind: ISO (`iso`), template (`vztmpl`) or disk image (`import`). |
| `--url` `<url>` | – | `http://` or `https://` | – | no | R, O, L, S | Address of the file, without a user or a password. |
| `--template` `<name>` | – | text | – | no | R, O, L, S | Template of the catalog, instead of `--url`. See the names with `proxmox image catalog`. |
| `--filename` `<name>` | – | text | end of the address | no | R, O, L, S | Name of the file on the storage, with letters, digits, dots, hyphens and underscores, up to 255. Only with `--url`. |
| `--kind` `<iso\|template\|disk>` | – | `iso`, `template`, `disk` | from the extension | no | R, O, L, S | Kind of image. It has to match the extension. An `.img` is an ISO, unless you pass `disk`. Only with `--url`. |
| `--checksum` `<value>` | – | text | – | no | R, O, L, S | Checksum the file must have. Goes with `--checksum-algorithm`, only with `--url`. |
| `--checksum-algorithm` `<algorithm>` | – | `md5`, `sha1`, `sha224`, `sha256`, `sha384`, `sha512` | – | no | R, O, L, S | Algorithm of the value in `--checksum`. |
| `--timeout` `<seconds>` | – | integer from 1 to 99999 | `1800` | no | R, O, L, S | Seconds to wait for the Proxmox task. |
| `--yes` | `-y` | boolean | off | no | R, O, L, S | Confirms the action without asking. Required outside an interactive terminal. |
| `--dry-run` | – | boolean | off | no | R, O, L, S | Shows the plan, with node, volume and request, without sending anything. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Example

```bash
setupvibe server proxmox image download --node pve1 --storage local --url https://cdimage.debian.org/debian-cd/current/amd64/iso-cd/debian-13.1.0-amd64-netinst.iso --dry-run
```

### `proxmox image upload`

Send an ISO, a container template or a disk image from this computer to the storage of a node.

```bash
setupvibe server proxmox image upload <file> --node <node> --storage <storage> [--connection <name>] [--filename <name>] [--kind <iso|template|disk>] [--checksum <value>] [--checksum-algorithm <algorithm>] [--overwrite] [--timeout <seconds>] [--yes] [--dry-run]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--node` `<node>` | – | text | – | yes | R, O, L, S | Node of the storage. It must exist and be online. |
| `--storage` `<storage>` | – | text | – | yes | R, O, L, S | Storage that receives the file. It must be a folder and take its kind: `iso`, `vztmpl` or `import`. |
| `--filename` `<name>` | – | text | name of the file | no | R, O, L, S | Name on the storage, with letters, digits, dots, hyphens and underscores. |
| `--kind` `<iso\|template\|disk>` | – | `iso`, `template`, `disk` | from the extension | no | R, O, L, S | Kind of image. It has to match the extension. An `.img` is an ISO, unless you pass `disk`. |
| `--checksum` `<value>` | – | text | – | no | R, O, L, S | Checksum the file must have. Goes with `--checksum-algorithm`. |
| `--checksum-algorithm` `<algorithm>` | – | `md5`, `sha1`, `sha224`, `sha256`, `sha384`, `sha512` | – | no | R, O, L, S | Algorithm of the value in `--checksum`. |
| `--overwrite` | – | boolean | off | no | R, O, L, S | Replaces a file that has the same name. |
| `--timeout` `<seconds>` | – | integer from 1 to 99999 | `1800` | no | R, O, L, S | Seconds for the upload and then for the Proxmox task. |
| `--yes` | `-y` | boolean | off | no | R, O, L, S | Confirms the action without asking. Required outside an interactive terminal. |
| `--dry-run` | – | boolean | off | no | R, O, L, S | Shows the plan, with node, volume and request, without sending anything. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Example

```bash
setupvibe server proxmox image upload ~/Downloads/debian-13.iso --node pve1 --storage local --dry-run
```

### `proxmox image template`

Create a VM template from a disk image.

```bash
setupvibe server proxmox image template <volume> --name <name> --storage <storage> [--connection <name>] [--vmid <vmid>] [--node <node>] [--memory <MiB>] [--cores <number>] [--bridge <bridge>] [--disk-size <GiB>] [--no-agent] [--no-template] [--timeout <seconds>] [--yes] [--dry-run]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--name` `<name>` | – | text | – | yes | R, O, L, S | Name of the template. |
| `--storage` `<storage>` | – | text | – | yes | R, O, L, S | Storage of the disk and of the cloud-init drive. It must take VM disks (`images`). |
| `--vmid` `<vmid>` | – | integer | next free one | no | R, O, L, S | ID of the template, 100 or higher. |
| `--node` `<node>` | – | text | – | no | R, O, L, S | Node of the image. Needed when more than one node has the same volume. |
| `--memory` `<MiB>` | – | integer | `2048` | no | R, O, L, S | Memory in MiB. |
| `--cores` `<number>` | – | integer | `2` | no | R, O, L, S | CPU cores. |
| `--bridge` `<bridge>` | – | text | `vmbr0` | no | R, O, L, S | Bridge of the network card. |
| `--disk-size` `<GiB>` | – | integer | size of the image | no | R, O, L, S | Size of the disk in whole GiB. It only grows. |
| `--no-agent` | – | boolean | off | no | R, O, L, S | Leaves the QEMU guest agent off. |
| `--no-template` | – | boolean | off | no | R, O, L, S | Leaves it as an ordinary VM, without converting it into a template. |
| `--timeout` `<seconds>` | – | integer from 1 to 99999 | `600` | no | R, O, L, S | Seconds to wait for each Proxmox task. |
| `--yes` | `-y` | boolean | off | no | R, O, L, S | Confirms the action without asking. Required outside an interactive terminal. |
| `--dry-run` | – | boolean | off | no | R, O, L, S | Shows the plan, with node, volume and request, without sending anything. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Example

```bash
setupvibe server proxmox image template local:import/debian-13-genericcloud-amd64.qcow2 --name debian-13 --storage local-lvm --dry-run
```

### `proxmox image remove`

Delete an ISO, a container template or a disk image.

```bash
setupvibe server proxmox image remove <volume> [--connection <name>] [--node <node>] [--confirm <volume>] [--dry-run]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--node` `<node>` | – | text | – | no | R, O, L, S | Node of the image. Needed when more than one node has the same volume. |
| `--confirm` `<volume>` | – | text | – | no | R, O, L, S | The volume again, to confirm. Required to delete, and `--yes` does not replace it. |
| `--dry-run` | – | boolean | off | no | R, O, L, S | Shows the plan, with node, volume and request, without sending anything. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Example

```bash
setupvibe server proxmox image remove local:iso/debian-13.iso --dry-run
```

### `proxmox snippet`

Take care of your own cloud-init files.

```bash
setupvibe server proxmox snippet <subcommand> [options]
```

Only global options apply.

Exit codes `0`, `1`, `2`, `11`, `12`.

#### Example

```bash
setupvibe server proxmox snippet list
```

### `proxmox snippet list`

List the cloud-init files and the VMs that use each one.

```bash
setupvibe server proxmox snippet list [--connection <name>] [--storage <storage>] [--node <node>] [--json]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--storage` `<storage>` | – | text | – | no | R, O, L, S | Only the files of this storage. |
| `--node` `<node>` | – | text | – | no | R, O, L, S | Only the files of this node. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`.

#### Example

```bash
setupvibe server proxmox snippet list --storage local
```

### `proxmox snippet show`

Show the content of a cloud-init file, with the passwords hidden. Only on a local connection.

```bash
setupvibe server proxmox snippet show <volume> [--connection <name>] [--node <node>] [--reveal]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--node` `<node>` | – | text | node of the connection | no | R, O, L, S | Node of the file. Only the one of the local connection works. |
| `--reveal` | – | boolean | off | no | R, O, L, S | Shows the passwords too. Only in a terminal, and it does not go with `--json`. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`.

#### Example

```bash
setupvibe server proxmox snippet show local:snippets/base-user.yaml
```

### `proxmox snippet write`

Save a file of this computer as a cloud-init file of the node. Only on a local connection.

```bash
setupvibe server proxmox snippet write <name> --storage <storage> --from <file> [--connection <name>] [--node <node>] [--overwrite] [--yes] [--dry-run]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--storage` `<storage>` | – | text | – | yes | R, O, L, S | Storage that receives the file. It must take `snippets`. |
| `--from` `<file>` | – | path | – | yes | R, O, L, S | File with the content, up to 1 MiB. |
| `--node` `<node>` | – | text | node of the connection | no | R, O, L, S | Node of the storage. Only the one of the local connection works. |
| `--overwrite` | – | boolean | off | no | R, O, L, S | Replaces a file that has the same name. |
| `--yes` | `-y` | boolean | off | no | R, O, L, S | Confirms the action without asking. Required outside an interactive terminal. |
| `--dry-run` | – | boolean | off | no | R, O, L, S | Shows the plan, with node, volume and request, without sending anything. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Example

```bash
setupvibe server proxmox snippet write base-user.yaml --storage local --from ./base-user.yaml --dry-run
```

### `proxmox snippet remove`

Delete a cloud-init file.

```bash
setupvibe server proxmox snippet remove <volume> [--connection <name>] [--node <node>] [--force] [--yes] [--dry-run]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--node` `<node>` | – | text | – | no | R, O, L, S | Node of the file. Needed when more than one node has the same volume. |
| `--force` | – | boolean | off | no | R, O, L, S | Deletes it even when a VM uses the file. |
| `--yes` | `-y` | boolean | off | no | R, O, L, S | Confirms the action without asking. Required outside an interactive terminal. |
| `--dry-run` | – | boolean | off | no | R, O, L, S | Shows the plan, with node, volume and request, without sending anything. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Example

```bash
setupvibe server proxmox snippet remove local:snippets/base-user.yaml --dry-run
```

### `proxmox bridges`

List the network bridges of the nodes.

```bash
setupvibe server proxmox bridges [--connection <name>] [--node <node>] [--json]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--node` `<node>` | – | text | – | no | R, O, L, S | Only the bridges of this node. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`.

#### Example

```bash
setupvibe server proxmox bridges --node pve1
```

### `proxmox network`

Read, create, change or remove the network interfaces of a node, and apply or discard the pending changes.

```bash
setupvibe server proxmox network <subcommand> [options]
```

Only global options apply.

Exit codes `0`, `1`, `2`, `11`, `12`.

#### Example

```bash
setupvibe server proxmox network list
```

### `proxmox network list`

List the network interfaces of the nodes, with type, state, address, ports and start, and see what is not applied yet.

```bash
setupvibe server proxmox network list [--connection <name>] [--node <node>] [--type <type>] [--json]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--node` `<node>` | – | text | – | no | R, O, L, S | Only this node. |
| `--type` `<type>` | – | `eth`, `bridge`, `bond`, `vlan`, `other` | – | no | R, O, L, S | Only this type. `other` holds what is only read, such as Open vSwitch and SDN. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`.

#### Example

```bash
setupvibe server proxmox network list
```

### `proxmox network show`

See a network interface of a node and what uses it: guests, bridge, bond and VLANs.

```bash
setupvibe server proxmox network show <interface> [--connection <name>] [--node <node>] [--json]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--node` `<node>` | – | text | – | no | R, O, L, S | Node of the interface. Not needed when the connection has only one. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`.

#### Example

```bash
setupvibe server proxmox network show vmbr0 --node pve1
```

### `proxmox network create`

Create a bridge, a VLAN or a bond on a node. The interface is only in use after `proxmox network apply`.

```bash
setupvibe server proxmox network create [--connection <name>] [--node <node>] --type <type> --name <name> [--ports <interfaces>] [--vlan-aware] [--members <interfaces>] [--bond-mode <mode>] [--bond-primary <interface>] [--vlan-device <interface>] [--vlan-id <number>] [--address <address>] [--gateway <address>] [--address6 <address>] [--gateway6 <address>] [--mtu <bytes>] [--no-autostart] [--comment <text>] [--yes] [--dry-run]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--node` `<node>` | – | text | – | no | R, O, L, S | Node of the interface. Not needed when the connection has only one. |
| `--type` `<type>` | – | `bridge`, `vlan`, `bond` | – | yes | R, O, L, S | Type of the interface. |
| `--name` `<name>` | – | text | – | yes | R, O, L, S | Name: `vmbr1` for a bridge, `bond1` for a bond, `vmbr0.30` or `vlan30` for a VLAN. |
| `--ports` `<interfaces>` | – | comma-separated list | – | no | R, O, L, S | Ports of a bridge. Without it, the bridge only connects the guests of the node. |
| `--vlan-aware` | – | flag | `false` | no | R, O, L, S | The bridge carries the VLANs of the guests. |
| `--members` `<interfaces>` | – | comma-separated list | – | no | R, O, L, S | Members of a bond, two or more. Required for a bond. |
| `--bond-mode` `<mode>` | – | `balance-rr`, `active-backup`, `balance-xor`, `broadcast`, `802.3ad`, `balance-tlb`, `balance-alb` | `balance-rr` | no | R, O, L, S | Mode of the bond. |
| `--bond-primary` `<interface>` | – | text | – | no | R, O, L, S | Preferred member, only in the `active-backup` mode. |
| `--vlan-device` `<interface>` | – | text | – | no | R, O, L, S | Interface that carries a VLAN with its own name, such as `vlan30`. |
| `--vlan-id` `<number>` | – | integer from 1 to 4094 | – | no | R, O, L, S | Number of a VLAN with its own name. |
| `--address` `<address>` | – | IPv4 with mask | – | no | R, O, L, S | IPv4 address of the node on this interface, such as `10.0.1.1/24`. |
| `--gateway` `<address>` | – | IPv4 | – | no | R, O, L, S | IPv4 gateway. The node takes only one, and it needs an address. |
| `--address6` `<address>` | – | IPv6 with size | – | no | R, O, L, S | IPv6 address, such as `fd00::1/64`. |
| `--gateway6` `<address>` | – | IPv6 | – | no | R, O, L, S | IPv6 gateway. The node takes only one. |
| `--mtu` `<bytes>` | – | integer from 1280 to 65520 | – | no | R, O, L, S | Largest packet size. |
| `--no-autostart` | – | flag | `false` | no | R, O, L, S | The interface does not start with the node. Without it, it does. |
| `--comment` `<text>` | – | text | – | no | R, O, L, S | Comment, also shown in Proxmox. |
| `--yes` | `-y` | flag | `false` | no | R, O, L, S | Confirms the action without asking. Required outside an interactive terminal. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan without sending anything. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Example

```bash
setupvibe server proxmox network create --node pve1 --type bridge --name vmbr1 --address 10.0.1.1/24 --dry-run
```

### `proxmox network set`

Change a network interface of a node. What you do not mention stays as it is, and the change is only in use after `proxmox network apply`.

```bash
setupvibe server proxmox network set <interface> [--connection <name>] [--node <node>] [--ports <interfaces>] [--vlan-aware | --no-vlan-aware] [--members <interfaces>] [--bond-mode <mode>] [--bond-primary <interface>] [--vlan-device <interface>] [--vlan-id <number>] [--address <address>] [--gateway <address>] [--address6 <address>] [--gateway6 <address>] [--mtu <bytes>] [--autostart | --no-autostart] [--comment <text>] [--allow-management] [--yes] [--dry-run]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--node` `<node>` | – | text | – | no | R, O, L, S | Node of the interface. Not needed when the connection has only one. |
| `--ports` `<interfaces>` | – | comma-separated list | – | no | R, O, L, S | All the ports of a bridge, in the place of the present ones. An empty value takes it out. |
| `--vlan-aware` | – | flag | `false` | no | R, O, L, S | The bridge carries the VLANs of the guests. |
| `--no-vlan-aware` | – | flag | `false` | no | R, O, L, S | The bridge no longer carries the VLANs of the guests. |
| `--members` `<interfaces>` | – | comma-separated list | – | no | R, O, L, S | All the members of a bond, two or more, in the place of the present ones. |
| `--bond-mode` `<mode>` | – | `balance-rr`, `active-backup`, `balance-xor`, `broadcast`, `802.3ad`, `balance-tlb`, `balance-alb` | – | no | R, O, L, S | New mode of the bond. Leaving `active-backup` takes the primary out. |
| `--bond-primary` `<interface>` | – | text | – | no | R, O, L, S | Preferred member, only in the `active-backup` mode. An empty value takes it out. |
| `--vlan-device` `<interface>` | – | text | – | no | R, O, L, S | Interface that carries a VLAN with its own name, such as `vlan30`. |
| `--vlan-id` `<number>` | – | integer from 1 to 4094 | – | no | R, O, L, S | Number of a VLAN with its own name. |
| `--address` `<address>` | – | IPv4 with mask | – | no | R, O, L, S | IPv4 address of the node on this interface, such as `10.0.1.1/24`. An empty value takes it out. |
| `--gateway` `<address>` | – | IPv4 | – | no | R, O, L, S | IPv4 gateway. The node takes only one, and it needs an address. An empty value takes it out. |
| `--address6` `<address>` | – | IPv6 with size | – | no | R, O, L, S | IPv6 address, such as `fd00::1/64`. An empty value takes it out. |
| `--gateway6` `<address>` | – | IPv6 | – | no | R, O, L, S | IPv6 gateway. The node takes only one. An empty value takes it out. |
| `--mtu` `<bytes>` | – | integer from 1280 to 65520 | – | no | R, O, L, S | Largest packet size. An empty value takes it out. |
| `--autostart` | – | flag | `false` | no | R, O, L, S | The interface starts with the node. |
| `--no-autostart` | – | flag | `false` | no | R, O, L, S | The interface does not start with the node. |
| `--comment` `<text>` | – | text | – | no | R, O, L, S | Comment, also shown in Proxmox. An empty value takes it out. |
| `--allow-management` | – | flag | `false` | no | R, O, L, S | Accepts a change that touches the interface the node is reached through and may take it off the network. |
| `--yes` | `-y` | flag | `false` | no | R, O, L, S | Confirms the action without asking. Required outside an interactive terminal. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan without sending anything. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Example

```bash
setupvibe server proxmox network set vmbr1 --node pve1 --address 10.0.2.1/24 --dry-run
```

### `proxmox network remove`

Remove a bridge, a VLAN or a bond of a node. The interface only leaves use after `proxmox network apply`.

```bash
setupvibe server proxmox network remove <interface> [--connection <name>] [--node <node>] [--yes] [--dry-run]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--node` `<node>` | – | text | – | no | R, O, L, S | Node of the interface. Not needed when the connection has only one. |
| `--yes` | `-y` | flag | `false` | no | R, O, L, S | Confirms the action without asking. Required outside an interactive terminal. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan without sending anything. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Example

```bash
setupvibe server proxmox network remove vmbr1 --node pve1 --dry-run
```

### `proxmox network apply`

Put the pending network changes of a node in use, reloading its network.

```bash
setupvibe server proxmox network apply [--connection <name>] [--node <node>] [--allow-management] [--expect <digest>] [--yes] [--dry-run]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--node` `<node>` | – | text | – | no | R, O, L, S | Node of the interface. Not needed when the connection has only one. |
| `--allow-management` | – | flag | `false` | no | R, O, L, S | Accepts a change that touches the interface the node is reached through and may take it off the network. |
| `--expect` `<digest>` | – | 64 hexadecimal digits | – | no | R, O, L, S | Digest of the plan that was read, the `pendingDigest` of `--dry-run --json`. The run only goes on if the pending changes are still the same. |
| `--yes` | `-y` | flag | `false` | no | R, O, L, S | Confirms the action without asking. Required outside an interactive terminal. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan without sending anything. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Example

```bash
setupvibe server proxmox network apply --node pve1 --dry-run
```

### `proxmox network revert`

Discard the pending network changes of a node. The network in use does not change.

```bash
setupvibe server proxmox network revert [--connection <name>] [--node <node>] [--expect <digest>] [--yes] [--dry-run]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--node` `<node>` | – | text | – | no | R, O, L, S | Node of the interface. Not needed when the connection has only one. |
| `--expect` `<digest>` | – | 64 hexadecimal digits | – | no | R, O, L, S | Digest of the plan that was read, the `pendingDigest` of `--dry-run --json`. The run only goes on if the pending changes are still the same. |
| `--yes` | `-y` | flag | `false` | no | R, O, L, S | Confirms the action without asking. Required outside an interactive terminal. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan without sending anything. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Example

```bash
setupvibe server proxmox network revert --node pve1 --dry-run
```

### `proxmox storage`

See the storage and the used space.

```bash
setupvibe server proxmox storage [--connection <name>] [--node <node>] [--json]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--node` `<node>` | – | text | – | no | R, O, L, S | Only the storage of this node. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`.

#### Example

```bash
setupvibe server proxmox storage --node pve1
```

### `proxmox storage list`

List the storages defined on the server, with type, content, nodes, state and use on each node.

```bash
setupvibe server proxmox storage list [--connection <name>] [--type <type>] [--content <content>] [--node <node>] [--json]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--type` `<type>` | – | `dir`, `nfs`, `cifs`, `pbs`, `lvm`, `lvmthin`, `zfspool`, `other` | – | no | R, O, L, S | Only this type. `other` holds what is only read, such as Ceph and iSCSI. |
| `--content` `<content>` | – | `images`, `rootdir`, `iso`, `vztmpl`, `backup`, `snippets`, `import`, `none` | – | no | R, O, L, S | Only the ones that take this content. |
| `--node` `<node>` | – | text | – | no | R, O, L, S | Only the ones that apply to this node, with the use on it. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`.

#### Example

```bash
setupvibe server proxmox storage list
```

### `proxmox storage show`

See one defined storage, with the fields of its type, the use and what uses it.

```bash
setupvibe server proxmox storage show <storage> [--connection <name>] [--json]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`.

#### Example

```bash
setupvibe server proxmox storage show local
```

### `proxmox storage create`

Define a storage over a folder, an NFS or CIFS server, a Proxmox Backup Server, LVM, LVM-thin or ZFS that already exists. Nothing is formatted, and the password never goes as the value of an option.

```bash
setupvibe server proxmox storage create <storage> --type <type> [--connection <name>] [--content <list>] [--nodes <nodes>] [--path <path>] [--server <host>] [--export <path>] [--mount-options <options>] [--share <share>] [--username <user>] [--domain <domain>] [--smb-version <version>] [--datastore <datastore>] [--namespace <namespace>] [--fingerprint <fingerprint>] [--vgname <group>] [--thinpool <pool>] [--pool <pool>] [--prune-backups <rules>] [--password-stdin | --password-env <variable>] [--disable] [--yes] [--dry-run]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--type` `<type>` | – | `dir`, `nfs`, `cifs`, `pbs`, `lvm`, `lvmthin`, `zfspool` | – | yes | R, O, L, S | Type of the storage. |
| `--content` `<list>` | – | comma-separated list | – | no | R, O, L, S | What it takes: `images`, `rootdir`, `iso`, `vztmpl`, `backup`, `snippets`, `import`, `none`. Without it, the default of the type applies, under Limits. |
| `--nodes` `<nodes>` | – | comma-separated list | – | no | R, O, L, S | Only these nodes. Without it, it applies to all. |
| `--path` `<path>` | – | absolute path | – | no | R, O, L, S | Folder of a `dir`. Required for it. |
| `--server` `<host>` | – | text | – | no | R, O, L, S | Address or name of the server of an `nfs`, `cifs` or `pbs`, without a protocol. Required for the three. |
| `--export` `<path>` | – | absolute path | – | no | R, O, L, S | Path the NFS server exports. Required for an `nfs`. |
| `--mount-options` `<options>` | – | comma-separated list | – | no | R, O, L, S | Mount options of an `nfs` or `cifs`. It takes no password. |
| `--share` `<share>` | – | text | – | no | R, O, L, S | Share of the CIFS server. Required for a `cifs`. |
| `--username` `<user>` | – | text | – | no | R, O, L, S | User of a `cifs`, which then needs a password, or `user@realm` of a `pbs`. |
| `--domain` `<domain>` | – | text | – | no | R, O, L, S | Domain of the user of a `cifs`. |
| `--smb-version` `<version>` | – | `default`, `2.0`, `2.1`, `3`, `3.0`, `3.11` | – | no | R, O, L, S | Version of the SMB protocol of a `cifs`. |
| `--datastore` `<datastore>` | – | text | – | no | R, O, L, S | Datastore of the Proxmox Backup Server. Required for a `pbs`. |
| `--namespace` `<namespace>` | – | text | – | no | R, O, L, S | Namespace of the datastore, such as `lab/web`. |
| `--fingerprint` `<fingerprint>` | – | text | – | no | R, O, L, S | SHA-256 fingerprint of the certificate of a `pbs`, with 32 hexadecimal pairs. Needed when the certificate is not from a trusted authority. |
| `--vgname` `<group>` | – | text | – | no | R, O, L, S | Volume group of an `lvm` or `lvmthin`. Required for both. |
| `--thinpool` `<pool>` | – | text | – | no | R, O, L, S | Thin pool of an `lvmthin`. Required for it. |
| `--pool` `<pool>` | – | text | – | no | R, O, L, S | Pool or dataset of a `zfspool`. Required for it. |
| `--prune-backups` `<rules>` | – | text | – | no | R, O, L, S | Backups to keep, such as `keep-last=3,keep-daily=7`, or `keep-all=1` alone. For `dir`, `nfs`, `cifs` and `pbs`. |
| `--password-stdin` | – | flag | `false` | no | R, O, L, S | Reads the password of a `cifs` or `pbs` from standard input. It takes no value and does not go with `--password-env`. |
| `--password-env` `<variable>` | – | text | – | no | R, O, L, S | Name of the environment variable that holds the password of a `cifs` or `pbs`. Never write the password here. |
| `--disable` | – | flag | `false` | no | R, O, L, S | Creates it turned off. |
| `--yes` | `-y` | flag | `false` | no | R, O, L, S | Confirms the action without asking. Required outside an interactive terminal. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan without sending anything. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Example

```bash
setupvibe server proxmox storage create nas --type nfs --server 10.0.0.5 --export /volume1/pve --content backup,iso --dry-run
```

### `proxmox storage set`

Change a defined storage, replace its password or turn it on and off. What is not mentioned stays.

```bash
setupvibe server proxmox storage set <storage> [--connection <name>] [--content <list>] [--nodes <nodes>] [--mount-options <options>] [--username <user>] [--domain <domain>] [--smb-version <version>] [--namespace <namespace>] [--fingerprint <fingerprint>] [--prune-backups <rules>] [--password-stdin | --password-env <variable>] [--enable | --disable] [--force] [--yes] [--dry-run]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--content` `<list>` | – | comma-separated list | – | no | R, O, L, S | What it takes. The list replaces the present one. |
| `--nodes` `<nodes>` | – | comma-separated list | – | no | R, O, L, S | Only these nodes. The list replaces the present one, and an empty value is all of them. |
| `--mount-options` `<options>` | – | comma-separated list | – | no | R, O, L, S | Mount options of an `nfs` or `cifs`, without a password. An empty value takes them out. |
| `--username` `<user>` | – | text | – | no | R, O, L, S | User of a `cifs` or `user@realm` of a `pbs`. It can be replaced, but not taken out. |
| `--domain` `<domain>` | – | text | – | no | R, O, L, S | Domain of the user of a `cifs`. An empty value takes it out. |
| `--smb-version` `<version>` | – | `default`, `2.0`, `2.1`, `3`, `3.0`, `3.11` | – | no | R, O, L, S | Version of the SMB protocol of a `cifs`. `default` goes back to the automatic choice. |
| `--namespace` `<namespace>` | – | text | – | no | R, O, L, S | Namespace of the datastore of a `pbs`. An empty value takes it out. |
| `--fingerprint` `<fingerprint>` | – | text | – | no | R, O, L, S | SHA-256 fingerprint of the certificate of a `pbs`. An empty value takes it out. |
| `--prune-backups` `<rules>` | – | text | – | no | R, O, L, S | Backups to keep, such as `keep-last=3,keep-daily=7`, or `keep-all=1` alone. An empty value takes it out. |
| `--password-stdin` | – | flag | `false` | no | R, O, L, S | Reads the password of a `cifs` or `pbs` from standard input. It takes no value and does not go with `--password-env`. |
| `--password-env` `<variable>` | – | text | – | no | R, O, L, S | Name of the environment variable that holds the password of a `cifs` or `pbs`. Never write the password here. |
| `--enable` | – | flag | `false` | no | R, O, L, S | Turns it on. It does not go with `--disable`. |
| `--disable` | – | flag | `false` | no | R, O, L, S | Turns it off. The data stays where it is. |
| `--force` | – | flag | `false` | no | R, O, L, S | Turns it off, or takes it from a node, even when running guests have disks in it. |
| `--yes` | `-y` | flag | `false` | no | R, O, L, S | Confirms the action without asking. Required outside an interactive terminal. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan without sending anything. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Example

```bash
setupvibe server proxmox storage set nas --content backup,iso,vztmpl --dry-run
```

### `proxmox storage remove`

Take the definition of a storage out of Proxmox. The data stays where it is.

```bash
setupvibe server proxmox storage remove <storage> [--connection <name>] [--yes] [--dry-run]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--yes` | `-y` | flag | `false` | no | R, O, L, S | Confirms the action without asking. Required outside an interactive terminal. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan without sending anything. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Example

```bash
setupvibe server proxmox storage remove nas --dry-run
```

### `proxmox access`

Read or change the users, groups, roles, tokens and permissions of Proxmox.

```bash
setupvibe server proxmox access <subcommand> [options]
```

Only global options apply.

Exit codes `0`, `1`, `2`, `11`, `12`.

#### Example

```bash
setupvibe server proxmox access user list
```

### `proxmox access user`

Read, create, change or remove the users of Proxmox.

```bash
setupvibe server proxmox access user <subcommand> [options]
```

Only global options apply.

Exit codes `0`, `1`, `2`, `11`, `12`.

#### Example

```bash
setupvibe server proxmox access user list
```

### `proxmox access user list`

List the users of Proxmox.

```bash
setupvibe server proxmox access user list [--connection <name>]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`.

#### Example

```bash
setupvibe server proxmox access user list
```

### `proxmox access user show`

See one user of Proxmox with its groups, tokens and permissions.

```bash
setupvibe server proxmox access user show <user> [--connection <name>]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`.

#### Example

```bash
setupvibe server proxmox access user show ana@pve
```

### `proxmox access user create`

Create a user of Proxmox, with or without a password.

```bash
setupvibe server proxmox access user create <user> [--connection <name>] [--email <address>] [--firstname <name>] [--lastname <name>] [--comment <text>] [--groups <groups>] [--expire <date>] [--password-stdin | --password-env <variable>] [--disable] [--yes] [--dry-run]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--email` `<address>` | – | text | – | no | R, O, L, S | E-mail address, up to 254 characters. |
| `--firstname` `<name>` | – | text | – | no | R, O, L, S | First name. |
| `--lastname` `<name>` | – | text | – | no | R, O, L, S | Last name. |
| `--comment` `<text>` | – | text | – | no | R, O, L, S | Comment, seen by everyone who reads the access. Do not write a password or a secret. |
| `--groups` `<groups>` | – | comma-separated list | – | no | R, O, L, S | Groups of the user, which must exist. |
| `--expire` `<date>` | – | `YYYY-MM-DD`, `never` | – | no | R, O, L, S | Date it stops working, at the start of the day in UTC. `never` or an empty value means no expiration. |
| `--password-stdin` | – | flag | `false` | no | R, O, L, S | Reads the password from standard input, only in the realm `pve`. It takes no value and does not go with `--password-env`. |
| `--password-env` `<variable>` | – | text | – | no | R, O, L, S | Name of the environment variable that holds the password, only in the realm `pve`. Never write the password here. |
| `--disable` | – | flag | `false` | no | R, O, L, S | Creates the user turned off. |
| `--yes` | `-y` | flag | `false` | no | R, O, L, S | Confirms the action without asking. Required outside an interactive terminal. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan without sending anything. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Example

```bash
setupvibe server proxmox access user create ana@pve --email ana@exemplo.com --groups ops --dry-run
```

### `proxmox access user set`

Change the data, the groups, the expiration or the state of a user.

```bash
setupvibe server proxmox access user set <user> [--connection <name>] [--email <address>] [--firstname <name>] [--lastname <name>] [--comment <text>] [--groups <groups>] [--expire <date>] [--enable | --disable] [--allow-self] [--yes] [--dry-run]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--email` `<address>` | – | text | – | no | R, O, L, S | E-mail address. An empty value takes it out. |
| `--firstname` `<name>` | – | text | – | no | R, O, L, S | First name. An empty value takes it out. |
| `--lastname` `<name>` | – | text | – | no | R, O, L, S | Last name. An empty value takes it out. |
| `--comment` `<text>` | – | text | – | no | R, O, L, S | Comment, without a password or a secret. An empty value takes it out. |
| `--groups` `<groups>` | – | comma-separated list | – | no | R, O, L, S | Groups of the user. The list replaces the present one, and an empty value takes the user out of all. |
| `--expire` `<date>` | – | `YYYY-MM-DD`, `never` | – | no | R, O, L, S | Date it stops working, at the start of the day in UTC. `never` or an empty value means no expiration. |
| `--enable` | – | flag | `false` | no | R, O, L, S | Turns the user on. It does not go with `--disable`. |
| `--disable` | – | flag | `false` | no | R, O, L, S | Turns the user and its tokens off. |
| `--allow-self` | – | flag | `false` | no | R, O, L, S | Goes on even when SetupVibe may lose its access to the server. |
| `--yes` | `-y` | flag | `false` | no | R, O, L, S | Confirms the action without asking. Required outside an interactive terminal. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan without sending anything. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Example

```bash
setupvibe server proxmox access user set ana@pve --groups ops --dry-run
```

### `proxmox access user remove`

Remove a user of Proxmox, with its tokens and permissions.

```bash
setupvibe server proxmox access user remove <user> [--connection <name>] [--yes] [--dry-run]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--yes` | `-y` | flag | `false` | no | R, O, L, S | Confirms the action without asking. Required outside an interactive terminal. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan without sending anything. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Example

```bash
setupvibe server proxmox access user remove ana@pve --dry-run
```

### `proxmox access group`

Read, create, change or remove the groups of users of Proxmox.

```bash
setupvibe server proxmox access group <subcommand> [options]
```

Only global options apply.

Exit codes `0`, `1`, `2`, `11`, `12`.

#### Example

```bash
setupvibe server proxmox access group list
```

### `proxmox access group list`

List the groups of users of Proxmox.

```bash
setupvibe server proxmox access group list [--connection <name>]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`.

#### Example

```bash
setupvibe server proxmox access group list
```

### `proxmox access group create`

Create an empty group of users.

```bash
setupvibe server proxmox access group create <group> [--connection <name>] [--comment <text>] [--yes] [--dry-run]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--comment` `<text>` | – | text | – | no | R, O, L, S | Comment, seen by everyone who reads the access. Do not write a password or a secret. |
| `--yes` | `-y` | flag | `false` | no | R, O, L, S | Confirms the action without asking. Required outside an interactive terminal. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan without sending anything. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Example

```bash
setupvibe server proxmox access group create ops --dry-run
```

### `proxmox access group set`

Change the comment of a group.

```bash
setupvibe server proxmox access group set <group> [--connection <name>] [--comment <text>] [--yes] [--dry-run]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--comment` `<text>` | – | text | – | no | R, O, L, S | Comment, without a password or a secret. An empty value takes it out. |
| `--yes` | `-y` | flag | `false` | no | R, O, L, S | Confirms the action without asking. Required outside an interactive terminal. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan without sending anything. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Example

```bash
setupvibe server proxmox access group set ops --comment Plantao --dry-run
```

### `proxmox access group remove`

Remove a group and its permissions. The members stay.

```bash
setupvibe server proxmox access group remove <group> [--connection <name>] [--allow-self] [--yes] [--dry-run]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--allow-self` | – | flag | `false` | no | R, O, L, S | Goes on even when SetupVibe may lose its access to the server. |
| `--yes` | `-y` | flag | `false` | no | R, O, L, S | Confirms the action without asking. Required outside an interactive terminal. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan without sending anything. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Example

```bash
setupvibe server proxmox access group remove ops --dry-run
```

### `proxmox access role`

Read, create, change or remove the roles of Proxmox.

```bash
setupvibe server proxmox access role <subcommand> [options]
```

Only global options apply.

Exit codes `0`, `1`, `2`, `11`, `12`.

#### Example

```bash
setupvibe server proxmox access role list
```

### `proxmox access role list`

List the roles of Proxmox and the privileges of each one.

```bash
setupvibe server proxmox access role list [--connection <name>]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`.

#### Example

```bash
setupvibe server proxmox access role list
```

### `proxmox access role show`

See the privileges of a role and where it is used.

```bash
setupvibe server proxmox access role show <role> [--connection <name>]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`.

#### Example

```bash
setupvibe server proxmox access role show PVEAuditor
```

### `proxmox access role create`

Create a role with the chosen privileges.

```bash
setupvibe server proxmox access role create <role> --privs <privileges> [--connection <name>] [--yes] [--dry-run]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--privs` `<privileges>` | – | comma-separated list | – | yes | R, O, L, S | Privileges of the role, at least one, as in `proxmox access role list --json`. |
| `--yes` | `-y` | flag | `false` | no | R, O, L, S | Confirms the action without asking. Required outside an interactive terminal. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan without sending anything. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Example

```bash
setupvibe server proxmox access role create Operador --privs VM.Audit,VM.PowerMgmt --dry-run
```

### `proxmox access role set`

Change the privileges of a role, for everyone who has it.

```bash
setupvibe server proxmox access role set <role> [--connection <name>] [--privs <privileges> | --add-privs <privileges> --remove-privs <privileges>] [--allow-self] [--yes] [--dry-run]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--privs` `<privileges>` | – | comma-separated list | – | no | R, O, L, S | New privileges, in the place of all the present ones. |
| `--add-privs` `<privileges>` | – | comma-separated list | – | no | R, O, L, S | Privileges to add. It does not go with `--privs`. |
| `--remove-privs` `<privileges>` | – | comma-separated list | – | no | R, O, L, S | Privileges to take out. It does not go with `--privs`. |
| `--allow-self` | – | flag | `false` | no | R, O, L, S | Goes on even when SetupVibe may lose its access to the server. |
| `--yes` | `-y` | flag | `false` | no | R, O, L, S | Confirms the action without asking. Required outside an interactive terminal. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan without sending anything. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Example

```bash
setupvibe server proxmox access role set Operador --add-privs VM.Console --dry-run
```

### `proxmox access role remove`

Remove a role that no permission uses.

```bash
setupvibe server proxmox access role remove <role> [--connection <name>] [--yes] [--dry-run]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--yes` | `-y` | flag | `false` | no | R, O, L, S | Confirms the action without asking. Required outside an interactive terminal. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan without sending anything. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Example

```bash
setupvibe server proxmox access role remove Operador --dry-run
```

### `proxmox access token`

Read, create, change or remove the API tokens of Proxmox.

```bash
setupvibe server proxmox access token <subcommand> [options]
```

Only global options apply.

Exit codes `0`, `1`, `2`, `11`, `12`.

#### Example

```bash
setupvibe server proxmox access token list
```

### `proxmox access token list`

List the API tokens of Proxmox, without the secrets.

```bash
setupvibe server proxmox access token list [--connection <name>]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`.

#### Example

```bash
setupvibe server proxmox access token list
```

### `proxmox access token create`

Create an API token and see its secret only once, or save it as a connection.

```bash
setupvibe server proxmox access token create <user> <token> [--connection <name>] [--comment <text>] [--expire <date>] [--no-privsep] [--save-connection <name>] [--yes] [--dry-run]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--comment` `<text>` | – | text | – | no | R, O, L, S | Comment, seen by everyone who reads the access. Do not write a password or a secret. |
| `--expire` `<date>` | – | `YYYY-MM-DD`, `never` | – | no | R, O, L, S | Date it stops working, at the start of the day in UTC. `never` or an empty value means no expiration. |
| `--no-privsep` | – | flag | `false` | no | R, O, L, S | Gives the token every privilege of the user, instead of only the ones given to it. |
| `--save-connection` `<name>` | – | text | – | no | R, O, L, S | Saves the secret in the vault, as a new connection to the same server, and does not show it. |
| `--yes` | `-y` | flag | `false` | no | R, O, L, S | Confirms the action without asking. Required outside an interactive terminal. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan without sending anything. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Example

```bash
setupvibe server proxmox access token create ana@pve painel --dry-run
```

### `proxmox access token set`

Change the comment, the expiration or the separation of privileges of a token.

```bash
setupvibe server proxmox access token set <user> <token> [--connection <name>] [--comment <text>] [--expire <date>] [--privsep | --no-privsep] [--allow-self] [--yes] [--dry-run]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--comment` `<text>` | – | text | – | no | R, O, L, S | Comment, without a password or a secret. An empty value takes it out. |
| `--expire` `<date>` | – | `YYYY-MM-DD`, `never` | – | no | R, O, L, S | Date it stops working, at the start of the day in UTC. `never` or an empty value means no expiration. |
| `--privsep` | – | flag | `false` | no | R, O, L, S | Leaves the token only the privileges given to it. It does not go with `--no-privsep`. |
| `--no-privsep` | – | flag | `false` | no | R, O, L, S | Gives the token every privilege of the user. |
| `--allow-self` | – | flag | `false` | no | R, O, L, S | Goes on even when SetupVibe may lose its access to the server. |
| `--yes` | `-y` | flag | `false` | no | R, O, L, S | Confirms the action without asking. Required outside an interactive terminal. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan without sending anything. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Example

```bash
setupvibe server proxmox access token set ana@pve painel --expire 2027-12-31 --dry-run
```

### `proxmox access token remove`

Remove an API token and its permissions.

```bash
setupvibe server proxmox access token remove <user> <token> [--connection <name>] [--yes] [--dry-run]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--yes` | `-y` | flag | `false` | no | R, O, L, S | Confirms the action without asking. Required outside an interactive terminal. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan without sending anything. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Example

```bash
setupvibe server proxmox access token remove ana@pve painel --dry-run
```

### `proxmox access acl`

Read, give or take the permissions of Proxmox.

```bash
setupvibe server proxmox access acl <subcommand> [options]
```

Only global options apply.

Exit codes `0`, `1`, `2`, `11`, `12`.

#### Example

```bash
setupvibe server proxmox access acl list
```

### `proxmox access acl list`

List the permissions of Proxmox as they were given.

```bash
setupvibe server proxmox access acl list [--connection <name>] [--path <path>] [--subject <subject>]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--path` `<path>` | – | text | – | no | R, O, L, S | Only the ones given on this exact path, without the ones above or below. |
| `--subject` `<subject>` | – | text | – | no | R, O, L, S | Only the ones of this `user@realm`, `@group` or `user@realm!token`. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`.

#### Example

```bash
setupvibe server proxmox access acl list
```

### `proxmox access acl grant`

Give a role, on a path, to a user, a group or a token.

```bash
setupvibe server proxmox access acl grant --path <path> --role <role> (--user <user> | --group <group> | --token <token>) [--connection <name>] [--no-propagate] [--yes] [--dry-run]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--path` `<path>` | – | text | – | yes | R, O, L, S | Path of the permission, such as `/`, `/vms/100`, `/storage/local` or `/pool/web`. |
| `--role` `<role>` | – | text | – | yes | R, O, L, S | Role, as in `proxmox access role list`. |
| `--user` `<user>` | – | text | – | no | R, O, L, S | User who gets it. Use only one of `--user`, `--group` and `--token`. |
| `--group` `<group>` | – | text | – | no | R, O, L, S | Group that gets it, without `@`. |
| `--token` `<token>` | – | text | – | no | R, O, L, S | Token that gets it, as `user@realm!token`. |
| `--no-propagate` | – | flag | `false` | no | R, O, L, S | Only on the path, not on what is below it. |
| `--yes` | `-y` | flag | `false` | no | R, O, L, S | Confirms the action without asking. Required outside an interactive terminal. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan without sending anything. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Example

```bash
setupvibe server proxmox access acl grant --path /vms/100 --role Operador --user ana@pve --dry-run
```

### `proxmox access acl revoke`

Take a role, on a path, from a user, a group or a token.

```bash
setupvibe server proxmox access acl revoke --path <path> --role <role> (--user <user> | --group <group> | --token <token>) [--connection <name>] [--allow-self] [--yes] [--dry-run]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--path` `<path>` | – | text | – | yes | R, O, L, S | Exact path where the permission was given. |
| `--role` `<role>` | – | text | – | yes | R, O, L, S | Role to take. |
| `--user` `<user>` | – | text | – | no | R, O, L, S | User who loses it. Use only one of `--user`, `--group` and `--token`. |
| `--group` `<group>` | – | text | – | no | R, O, L, S | Group that loses it, without `@`. |
| `--token` `<token>` | – | text | – | no | R, O, L, S | Token that loses it, as `user@realm!token`. |
| `--allow-self` | – | flag | `false` | no | R, O, L, S | Goes on even when SetupVibe may lose its access to the server. |
| `--yes` | `-y` | flag | `false` | no | R, O, L, S | Confirms the action without asking. Required outside an interactive terminal. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan without sending anything. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Example

```bash
setupvibe server proxmox access acl revoke --path /vms/100 --role Operador --user ana@pve --dry-run
```

### `proxmox access permissions`

See the privileges in effect for a user or a token.

```bash
setupvibe server proxmox access permissions [--connection <name>] [--subject <subject>] [--path <path>]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--subject` `<subject>` | – | text | – | no | R, O, L, S | User `user@realm` or token `user@realm!token`. Without it, the access of the connection itself. |
| `--path` `<path>` | – | text | – | no | R, O, L, S | Only this path, such as `/vms/100`. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`.

#### Example

```bash
setupvibe server proxmox access permissions
```

### `proxmox firewall`

Read or change the firewall of the datacenter, of a node or of a machine of Proxmox.

```bash
setupvibe server proxmox firewall <subcommand> [options]
```

Only global options apply.

Exit codes `0`, `1`, `2`, `11`, `12`.

#### Example

```bash
setupvibe server proxmox firewall show
```

### `proxmox firewall show`

See the state of a firewall and whether the management is covered.

```bash
setupvibe server proxmox firewall show [--connection <name>] [--node <node> | --guest <vmid>]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--node` `<node>` | – | text | – | no | R, O, L, S | Firewall of this node, instead of the one of the datacenter. |
| `--guest` `<vmid>` | – | text | – | no | R, O, L, S | Firewall of this VM or container, instead of the one of the datacenter. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`.

#### Example

```bash
setupvibe server proxmox firewall show
```

### `proxmox firewall rule`

Read, create, change, move or remove the rules of the firewall.

```bash
setupvibe server proxmox firewall rule <subcommand> [options]
```

Only global options apply.

Exit codes `0`, `1`, `2`, `11`, `12`.

#### Example

```bash
setupvibe server proxmox firewall rule list
```

### `proxmox firewall rule list`

List the rules of the firewall in the order they apply.

```bash
setupvibe server proxmox firewall rule list [--connection <name>] [--node <node> | --guest <vmid> | --group <group>]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--node` `<node>` | – | text | – | no | R, O, L, S | Firewall of this node, instead of the one of the datacenter. |
| `--guest` `<vmid>` | – | text | – | no | R, O, L, S | Firewall of this VM or container, instead of the one of the datacenter. |
| `--group` `<group>` | – | text | – | no | R, O, L, S | Rules of this security group. Use only one of `--node`, `--guest` and `--group`. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`.

#### Example

```bash
setupvibe server proxmox firewall rule list
```

### `proxmox firewall rule add`

Create a rule of the firewall.

```bash
setupvibe server proxmox firewall rule add (--direction <direction> --action <action> | --use-group <group>) [--connection <name>] [--node <node> | --guest <vmid> | --group <group>] [--macro <macro>] [--proto <protocol>] [--source <address>] [--dest <address>] [--sport <port>] [--dport <port>] [--iface <interface>] [--log <level>] [--comment <text>] [--enable | --disable] [--pos <position>] [--allow-lockout] [--yes] [--dry-run]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--node` `<node>` | – | text | – | no | R, O, L, S | Firewall of this node, instead of the one of the datacenter. |
| `--guest` `<vmid>` | – | text | – | no | R, O, L, S | Firewall of this VM or container, instead of the one of the datacenter. |
| `--group` `<group>` | – | text | – | no | R, O, L, S | Rules of this security group. Use only one of `--node`, `--guest` and `--group`. |
| `--direction` `<direction>` | – | `in`, `out` | – | no | R, O, L, S | Direction of the traffic: `in` comes in and `out` goes out. Required without `--use-group`. |
| `--action` `<action>` | – | `ACCEPT`, `DROP`, `REJECT` | – | no | R, O, L, S | `ACCEPT` accepts, `DROP` drops in silence and `REJECT` refuses with an answer. Required without `--use-group`. |
| `--use-group` `<group>` | – | text | – | no | R, O, L, S | Uses the rules of this security group, instead of `--direction` and `--action`. |
| `--macro` `<macro>` | – | text | – | no | R, O, L, S | Service Proxmox knows, such as `SSH` or `HTTPS`, with its own protocol and ports. |
| `--proto` `<protocol>` | – | text | – | no | R, O, L, S | Protocol, such as `tcp`, `udp` or `icmp`. |
| `--source` `<address>` | – | text | – | no | R, O, L, S | Where it comes from: address, network, range, list, `+name` of an IP set or name of an alias. Without it, anywhere. |
| `--dest` `<address>` | – | text | – | no | R, O, L, S | Where it goes to, in the same forms of `--source`. |
| `--sport` `<port>` | – | text | – | no | R, O, L, S | Source port: number, range `8000:8100` or list of up to 15. |
| `--dport` `<port>` | – | text | – | no | R, O, L, S | Destination port, in the same forms. Needs `--proto`. |
| `--iface` `<interface>` | – | text | – | no | R, O, L, S | Interface of the node, such as `vmbr0`, or card of the machine, such as `net0`. Not in the rules of a group. |
| `--log` `<level>` | – | `emerg`, `alert`, `crit`, `err`, `warning`, `notice`, `info`, `debug`, `nolog` | – | no | R, O, L, S | Level at which the use of the rule goes to the firewall log. |
| `--comment` `<text>` | – | text | – | no | R, O, L, S | Comment, without a password or a secret. |
| `--enable` | – | flag | `false` | no | R, O, L, S | Creates the rule on, which is the default. It does not go with `--disable`. |
| `--disable` | – | flag | `false` | no | R, O, L, S | Creates the rule off. |
| `--pos` `<position>` | – | text | `0` | no | R, O, L, S | Position of the new rule. `0` is the first. |
| `--allow-lockout` | – | flag | `false` | no | R, O, L, S | Goes on even when SetupVibe and the web interface of Proxmox may become unreachable. |
| `--yes` | `-y` | flag | `false` | no | R, O, L, S | Confirms the action without asking. Required outside an interactive terminal. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan without sending anything. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Example

```bash
setupvibe server proxmox firewall rule add --direction in --action ACCEPT --proto tcp --dport 8006 --source +gerencia --comment Gerencia --dry-run
```

### `proxmox firewall rule set`

Change a rule of the firewall, or turn it on or off.

```bash
setupvibe server proxmox firewall rule set <position> [--connection <name>] [--node <node> | --guest <vmid> | --group <group>] [--direction <direction>] [--action <action>] [--use-group <group>] [--macro <macro>] [--proto <protocol>] [--source <address>] [--dest <address>] [--sport <port>] [--dport <port>] [--iface <interface>] [--log <level>] [--comment <text>] [--enable | --disable] [--expect <digest>] [--allow-lockout] [--yes] [--dry-run]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--node` `<node>` | – | text | – | no | R, O, L, S | Firewall of this node, instead of the one of the datacenter. |
| `--guest` `<vmid>` | – | text | – | no | R, O, L, S | Firewall of this VM or container, instead of the one of the datacenter. |
| `--group` `<group>` | – | text | – | no | R, O, L, S | Rules of this security group. Use only one of `--node`, `--guest` and `--group`. |
| `--direction` `<direction>` | – | `in`, `out` | – | no | R, O, L, S | Direction of the traffic: `in` comes in and `out` goes out. |
| `--action` `<action>` | – | `ACCEPT`, `DROP`, `REJECT` | – | no | R, O, L, S | `ACCEPT` accepts, `DROP` drops in silence and `REJECT` refuses with an answer. |
| `--use-group` `<group>` | – | text | – | no | R, O, L, S | Changes the security group of a rule that already uses one. |
| `--macro` `<macro>` | – | text | – | no | R, O, L, S | Service Proxmox knows, such as `SSH` or `HTTPS`, with its own protocol and ports. An empty value takes it out. |
| `--proto` `<protocol>` | – | text | – | no | R, O, L, S | Protocol, such as `tcp`, `udp` or `icmp`. An empty value takes it out. |
| `--source` `<address>` | – | text | – | no | R, O, L, S | Where it comes from: address, network, range, list, `+name` of an IP set or name of an alias. An empty value takes it from anywhere. |
| `--dest` `<address>` | – | text | – | no | R, O, L, S | Where it goes to, in the same forms of `--source`. An empty value takes it out. |
| `--sport` `<port>` | – | text | – | no | R, O, L, S | Source port: number, range `8000:8100` or list of up to 15. An empty value takes it out. |
| `--dport` `<port>` | – | text | – | no | R, O, L, S | Destination port, in the same forms. Needs `--proto`. An empty value takes it out. |
| `--iface` `<interface>` | – | text | – | no | R, O, L, S | Interface of the node, such as `vmbr0`, or card of the machine, such as `net0`. Not in the rules of a group. An empty value takes it out. |
| `--log` `<level>` | – | `emerg`, `alert`, `crit`, `err`, `warning`, `notice`, `info`, `debug`, `nolog` | – | no | R, O, L, S | Level at which the use of the rule goes to the firewall log. An empty value takes it out. |
| `--comment` `<text>` | – | text | – | no | R, O, L, S | Comment, without a password or a secret. An empty value takes it out. |
| `--enable` | – | flag | `false` | no | R, O, L, S | Turns the rule on. It does not go with `--disable`. |
| `--disable` | – | flag | `false` | no | R, O, L, S | Turns the rule off, without removing it. |
| `--expect` `<digest>` | – | text | – | no | R, O, L, S | Digest of the list you read, from the field `digest` of `rule list --json`. The change only goes on if the rules are still the same. |
| `--allow-lockout` | – | flag | `false` | no | R, O, L, S | Goes on even when SetupVibe and the web interface of Proxmox may become unreachable. |
| `--yes` | `-y` | flag | `false` | no | R, O, L, S | Confirms the action without asking. Required outside an interactive terminal. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan without sending anything. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Example

```bash
setupvibe server proxmox firewall rule set 2 --dport 8443 --dry-run
```

### `proxmox firewall rule move`

Change the order of the rules of the firewall.

```bash
setupvibe server proxmox firewall rule move <position> --to <position> [--connection <name>] [--node <node> | --guest <vmid> | --group <group>] [--expect <digest>] [--allow-lockout] [--yes] [--dry-run]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--node` `<node>` | – | text | – | no | R, O, L, S | Firewall of this node, instead of the one of the datacenter. |
| `--guest` `<vmid>` | – | text | – | no | R, O, L, S | Firewall of this VM or container, instead of the one of the datacenter. |
| `--group` `<group>` | – | text | – | no | R, O, L, S | Rules of this security group. Use only one of `--node`, `--guest` and `--group`. |
| `--to` `<position>` | – | text | – | yes | R, O, L, S | Position the rule ends in. `0` is the first. |
| `--expect` `<digest>` | – | text | – | no | R, O, L, S | Digest of the list you read, from the field `digest` of `rule list --json`. The change only goes on if the rules are still the same. |
| `--allow-lockout` | – | flag | `false` | no | R, O, L, S | Goes on even when SetupVibe and the web interface of Proxmox may become unreachable. |
| `--yes` | `-y` | flag | `false` | no | R, O, L, S | Confirms the action without asking. Required outside an interactive terminal. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan without sending anything. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Example

```bash
setupvibe server proxmox firewall rule move 4 --to 0 --dry-run
```

### `proxmox firewall rule remove`

Remove a rule of the firewall.

```bash
setupvibe server proxmox firewall rule remove <position> [--connection <name>] [--node <node> | --guest <vmid> | --group <group>] [--expect <digest>] [--allow-lockout] [--yes] [--dry-run]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--node` `<node>` | – | text | – | no | R, O, L, S | Firewall of this node, instead of the one of the datacenter. |
| `--guest` `<vmid>` | – | text | – | no | R, O, L, S | Firewall of this VM or container, instead of the one of the datacenter. |
| `--group` `<group>` | – | text | – | no | R, O, L, S | Rules of this security group. Use only one of `--node`, `--guest` and `--group`. |
| `--expect` `<digest>` | – | text | – | no | R, O, L, S | Digest of the list you read, from the field `digest` of `rule list --json`. The change only goes on if the rules are still the same. |
| `--allow-lockout` | – | flag | `false` | no | R, O, L, S | Goes on even when SetupVibe and the web interface of Proxmox may become unreachable. |
| `--yes` | `-y` | flag | `false` | no | R, O, L, S | Confirms the action without asking. Required outside an interactive terminal. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan without sending anything. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Example

```bash
setupvibe server proxmox firewall rule remove 3 --dry-run
```

### `proxmox firewall group`

Read, create, change or remove the security groups.

```bash
setupvibe server proxmox firewall group <subcommand> [options]
```

Only global options apply.

Exit codes `0`, `1`, `2`, `11`, `12`.

#### Example

```bash
setupvibe server proxmox firewall group list
```

### `proxmox firewall group list`

List the security groups and where they are used.

```bash
setupvibe server proxmox firewall group list [--connection <name>]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`.

#### Example

```bash
setupvibe server proxmox firewall group list
```

### `proxmox firewall group show`

See one security group with its rules.

```bash
setupvibe server proxmox firewall group show <group> [--connection <name>]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`.

#### Example

```bash
setupvibe server proxmox firewall group show web
```

### `proxmox firewall group create`

Create a security group.

```bash
setupvibe server proxmox firewall group create <group> [--connection <name>] [--comment <text>] [--yes] [--dry-run]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--comment` `<text>` | – | text | – | no | R, O, L, S | Comment, without a password or a secret. |
| `--yes` | `-y` | flag | `false` | no | R, O, L, S | Confirms the action without asking. Required outside an interactive terminal. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan without sending anything. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Example

```bash
setupvibe server proxmox firewall group create web --dry-run
```

### `proxmox firewall group set`

Change the comment or the name of a security group.

```bash
setupvibe server proxmox firewall group set <group> [--connection <name>] [--comment <text>] [--rename <name>] [--yes] [--dry-run]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--comment` `<text>` | – | text | – | no | R, O, L, S | Comment, without a password or a secret. An empty value takes it out. |
| `--rename` `<name>` | – | text | – | no | R, O, L, S | New name of the group, in the same format of the creation. |
| `--yes` | `-y` | flag | `false` | no | R, O, L, S | Confirms the action without asking. Required outside an interactive terminal. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan without sending anything. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Example

```bash
setupvibe server proxmox firewall group set web --comment Sites --dry-run
```

### `proxmox firewall group remove`

Remove a security group that is not in use.

```bash
setupvibe server proxmox firewall group remove <group> [--connection <name>] [--yes] [--dry-run]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--yes` | `-y` | flag | `false` | no | R, O, L, S | Confirms the action without asking. Required outside an interactive terminal. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan without sending anything. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Example

```bash
setupvibe server proxmox firewall group remove web --dry-run
```

### `proxmox firewall alias`

Read, create, change or remove the aliases of the firewall.

```bash
setupvibe server proxmox firewall alias <subcommand> [options]
```

Only global options apply.

Exit codes `0`, `1`, `2`, `11`, `12`.

#### Example

```bash
setupvibe server proxmox firewall alias list
```

### `proxmox firewall alias list`

List the aliases of the firewall.

```bash
setupvibe server proxmox firewall alias list [--connection <name>] [--guest <vmid>]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--guest` `<vmid>` | – | text | – | no | R, O, L, S | Firewall of this VM or container, instead of the one of the datacenter. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`.

#### Example

```bash
setupvibe server proxmox firewall alias list
```

### `proxmox firewall alias create`

Create an alias for an address or a network.

```bash
setupvibe server proxmox firewall alias create <name> --cidr <cidr> [--connection <name>] [--guest <vmid>] [--comment <text>] [--yes] [--dry-run]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--guest` `<vmid>` | – | text | – | no | R, O, L, S | Firewall of this VM or container, instead of the one of the datacenter. |
| `--cidr` `<cidr>` | – | text | – | yes | R, O, L, S | Address or network, such as `203.0.113.0/24`. |
| `--comment` `<text>` | – | text | – | no | R, O, L, S | Comment, without a password or a secret. |
| `--yes` | `-y` | flag | `false` | no | R, O, L, S | Confirms the action without asking. Required outside an interactive terminal. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan without sending anything. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Example

```bash
setupvibe server proxmox firewall alias create escritorio --cidr 203.0.113.0/24 --dry-run
```

### `proxmox firewall alias set`

Change the address or the comment of an alias.

```bash
setupvibe server proxmox firewall alias set <name> [--connection <name>] [--guest <vmid>] [--cidr <cidr>] [--comment <text>] [--allow-lockout] [--yes] [--dry-run]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--guest` `<vmid>` | – | text | – | no | R, O, L, S | Firewall of this VM or container, instead of the one of the datacenter. |
| `--cidr` `<cidr>` | – | text | – | no | R, O, L, S | Address or network, such as `203.0.113.0/24`. |
| `--comment` `<text>` | – | text | – | no | R, O, L, S | Comment, without a password or a secret. An empty value takes it out. |
| `--allow-lockout` | – | flag | `false` | no | R, O, L, S | Goes on even when SetupVibe and the web interface of Proxmox may become unreachable. |
| `--yes` | `-y` | flag | `false` | no | R, O, L, S | Confirms the action without asking. Required outside an interactive terminal. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan without sending anything. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Example

```bash
setupvibe server proxmox firewall alias set escritorio --cidr 203.0.113.128/25 --dry-run
```

### `proxmox firewall alias remove`

Remove an alias that is not in use.

```bash
setupvibe server proxmox firewall alias remove <name> [--connection <name>] [--guest <vmid>] [--yes] [--dry-run]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--guest` `<vmid>` | – | text | – | no | R, O, L, S | Firewall of this VM or container, instead of the one of the datacenter. |
| `--yes` | `-y` | flag | `false` | no | R, O, L, S | Confirms the action without asking. Required outside an interactive terminal. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan without sending anything. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Example

```bash
setupvibe server proxmox firewall alias remove escritorio --dry-run
```

### `proxmox firewall ipset`

Read, create, fill or remove the IP sets.

```bash
setupvibe server proxmox firewall ipset <subcommand> [options]
```

Only global options apply.

Exit codes `0`, `1`, `2`, `11`, `12`.

#### Example

```bash
setupvibe server proxmox firewall ipset list
```

### `proxmox firewall ipset list`

List the IP sets of the firewall.

```bash
setupvibe server proxmox firewall ipset list [--connection <name>] [--guest <vmid>]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--guest` `<vmid>` | – | text | – | no | R, O, L, S | Firewall of this VM or container, instead of the one of the datacenter. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`.

#### Example

```bash
setupvibe server proxmox firewall ipset list
```

### `proxmox firewall ipset show`

See the addresses of an IP set.

```bash
setupvibe server proxmox firewall ipset show <name> [--connection <name>] [--guest <vmid>]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--guest` `<vmid>` | – | text | – | no | R, O, L, S | Firewall of this VM or container, instead of the one of the datacenter. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`.

#### Example

```bash
setupvibe server proxmox firewall ipset show gerencia
```

### `proxmox firewall ipset create`

Create an IP set.

```bash
setupvibe server proxmox firewall ipset create <name> [--connection <name>] [--guest <vmid>] [--comment <text>] [--yes] [--dry-run]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--guest` `<vmid>` | – | text | – | no | R, O, L, S | Firewall of this VM or container, instead of the one of the datacenter. |
| `--comment` `<text>` | – | text | – | no | R, O, L, S | Comment, without a password or a secret. |
| `--yes` | `-y` | flag | `false` | no | R, O, L, S | Confirms the action without asking. Required outside an interactive terminal. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan without sending anything. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Example

```bash
setupvibe server proxmox firewall ipset create gerencia --dry-run
```

### `proxmox firewall ipset remove`

Remove an IP set that is not in use.

```bash
setupvibe server proxmox firewall ipset remove <name> [--connection <name>] [--guest <vmid>] [--force] [--yes] [--dry-run]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--guest` `<vmid>` | – | text | – | no | R, O, L, S | Firewall of this VM or container, instead of the one of the datacenter. |
| `--force` | – | flag | `false` | no | R, O, L, S | Removes the IP set with its entries. It does not apply to an IP set in use. |
| `--yes` | `-y` | flag | `false` | no | R, O, L, S | Confirms the action without asking. Required outside an interactive terminal. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan without sending anything. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Example

```bash
setupvibe server proxmox firewall ipset remove gerencia --dry-run
```

### `proxmox firewall ipset add`

Put an address in an IP set.

```bash
setupvibe server proxmox firewall ipset add <name> <cidr> [--connection <name>] [--guest <vmid>] [--nomatch] [--comment <text>] [--allow-lockout] [--yes] [--dry-run]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--guest` `<vmid>` | – | text | – | no | R, O, L, S | Firewall of this VM or container, instead of the one of the datacenter. |
| `--nomatch` | – | flag | `false` | no | R, O, L, S | Leaves this address out of the IP set, inside a larger network that is in it. |
| `--comment` `<text>` | – | text | – | no | R, O, L, S | Comment, without a password or a secret. |
| `--allow-lockout` | – | flag | `false` | no | R, O, L, S | Goes on even when SetupVibe and the web interface of Proxmox may become unreachable. |
| `--yes` | `-y` | flag | `false` | no | R, O, L, S | Confirms the action without asking. Required outside an interactive terminal. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan without sending anything. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Example

```bash
setupvibe server proxmox firewall ipset add gerencia 10.0.0.0/24 --dry-run
```

### `proxmox firewall ipset delete`

Take an address out of an IP set.

```bash
setupvibe server proxmox firewall ipset delete <name> <cidr> [--connection <name>] [--guest <vmid>] [--allow-lockout] [--yes] [--dry-run]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--guest` `<vmid>` | – | text | – | no | R, O, L, S | Firewall of this VM or container, instead of the one of the datacenter. |
| `--allow-lockout` | – | flag | `false` | no | R, O, L, S | Goes on even when SetupVibe and the web interface of Proxmox may become unreachable. |
| `--yes` | `-y` | flag | `false` | no | R, O, L, S | Confirms the action without asking. Required outside an interactive terminal. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan without sending anything. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Example

```bash
setupvibe server proxmox firewall ipset delete gerencia 10.0.0.0/24 --dry-run
```

### `proxmox firewall options`

Change the options of the firewall.

```bash
setupvibe server proxmox firewall options <subcommand> [options]
```

Only global options apply.

Exit codes `0`, `1`, `2`, `11`, `12`.

#### Example

```bash
setupvibe server proxmox firewall options set --enable --dry-run
```

### `proxmox firewall options set`

Turn a firewall on or off and change the policies.

```bash
setupvibe server proxmox firewall options set [--connection <name>] [--node <node> | --guest <vmid>] [--enable | --disable] [--policy-in <policy>] [--policy-out <policy>] [--dhcp | --no-dhcp] [--ipfilter | --no-ipfilter] [--macfilter | --no-macfilter] [--ndp | --no-ndp] [--radv | --no-radv] [--allow-lockout] [--yes] [--dry-run]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--node` `<node>` | – | text | – | no | R, O, L, S | Firewall of this node, instead of the one of the datacenter. |
| `--guest` `<vmid>` | – | text | – | no | R, O, L, S | Firewall of this VM or container, instead of the one of the datacenter. |
| `--enable` | – | flag | `false` | no | R, O, L, S | Turns the firewall of the level on. It does not go with `--disable`. |
| `--disable` | – | flag | `false` | no | R, O, L, S | Turns the firewall of the level off. |
| `--policy-in` `<policy>` | – | `ACCEPT`, `DROP`, `REJECT` | – | no | R, O, L, S | What to do with what comes in and no rule decides. Not with `--node`. |
| `--policy-out` `<policy>` | – | `ACCEPT`, `DROP`, `REJECT` | – | no | R, O, L, S | What to do with what goes out and no rule decides. Not with `--node`. |
| `--dhcp` | – | flag | `false` | no | R, O, L, S | Lets the machine get its address by DHCP. Only with `--guest`. |
| `--no-dhcp` | – | flag | `false` | no | R, O, L, S | Turns `--dhcp` off. Only with `--guest`. |
| `--ipfilter` | – | flag | `false` | no | R, O, L, S | Only lets the machine use its own addresses. Only with `--guest`. |
| `--no-ipfilter` | – | flag | `false` | no | R, O, L, S | Turns `--ipfilter` off. Only with `--guest`. |
| `--macfilter` | – | flag | `false` | no | R, O, L, S | Only lets the machine use its own MAC address. Only with `--guest`. |
| `--no-macfilter` | – | flag | `false` | no | R, O, L, S | Turns `--macfilter` off. Only with `--guest`. |
| `--ndp` | – | flag | `false` | no | R, O, L, S | Lets the machine find its neighbors by IPv6 (NDP). Only with `--guest`. |
| `--no-ndp` | – | flag | `false` | no | R, O, L, S | Turns `--ndp` off. Only with `--guest`. |
| `--radv` | – | flag | `false` | no | R, O, L, S | Lets the machine announce itself as an IPv6 router. Only with `--guest`. |
| `--no-radv` | – | flag | `false` | no | R, O, L, S | Turns `--radv` off. Only with `--guest`. |
| `--allow-lockout` | – | flag | `false` | no | R, O, L, S | Goes on even when SetupVibe and the web interface of Proxmox may become unreachable. |
| `--yes` | `-y` | flag | `false` | no | R, O, L, S | Confirms the action without asking. Required outside an interactive terminal. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan without sending anything. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Example

```bash
setupvibe server proxmox firewall options set --enable --dry-run
```

### `proxmox firewall macros`

List the macros of the firewall, such as `SSH` and `HTTPS`.

```bash
setupvibe server proxmox firewall macros [--connection <name>]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`.

#### Example

```bash
setupvibe server proxmox firewall macros
```

### `proxmox firewall log`

Read the firewall log of a node or of a machine.

```bash
setupvibe server proxmox firewall log (--node <node> | --guest <vmid>) [--connection <name>] [--lines <count>]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--node` `<node>` | – | text | – | no | R, O, L, S | Firewall of this node, instead of the one of the datacenter. |
| `--guest` `<vmid>` | – | text | – | no | R, O, L, S | Firewall of this VM or container, instead of the one of the datacenter. |
| `--lines` `<count>` | – | text | `50` | no | R, O, L, S | How many lines to show, from `1`. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`.

#### Example

```bash
setupvibe server proxmox firewall log --node pve1
```

### `proxmox cluster`

Read the cluster, change the options of the datacenter, create a cluster and remove a node.

```bash
setupvibe server proxmox cluster <subcommand> [options]
```

Only global options apply.

Exit codes `0`, `1`, `2`, `11`, `12`.

#### Example

```bash
setupvibe server proxmox cluster status
```

### `proxmox cluster status`

Check the quorum, the votes and the nodes of the cluster.

```bash
setupvibe server proxmox cluster status [--connection <name>]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`.

#### Example

```bash
setupvibe server proxmox cluster status
```

### `proxmox cluster options`

Read or change the options of the datacenter.

```bash
setupvibe server proxmox cluster options <subcommand> [options]
```

Only global options apply.

Exit codes `0`, `1`, `2`, `11`, `12`.

#### Example

```bash
setupvibe server proxmox cluster options show
```

### `proxmox cluster options show`

Read the options of the datacenter.

```bash
setupvibe server proxmox cluster options show [--connection <name>]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`.

#### Example

```bash
setupvibe server proxmox cluster options show
```

### `proxmox cluster options set`

Change the options of the datacenter.

```bash
setupvibe server proxmox cluster options set [--connection <name>] [--keyboard <layout>] [--language <language>] [--console <viewer>] [--migration-type <type>] [--migration-network <cidr>] [--bwlimit <limits>] [--mac-prefix <prefix>] [--email-from <address>] [--http-proxy <url>] [--ha-shutdown-policy <policy>] [--description <text>] [--max-workers <count>] [--yes] [--dry-run]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--keyboard` `<layout>` | – | text | – | no | R, O, L, S | Keyboard layout of the console of the VMs, such as `pt-br` or `en-us`. |
| `--language` `<language>` | – | text | – | no | R, O, L, S | Language of the Proxmox web interface, such as `pt_BR` or `en`. |
| `--console` `<viewer>` | – | `html5`, `vv`, `xtermjs` | – | no | R, O, L, S | Console the Proxmox web interface opens: noVNC, SPICE or xterm.js. |
| `--migration-type` `<type>` | – | `secure`, `insecure` | – | no | R, O, L, S | How the memory of a machine goes from one node to another. `insecure` is not encrypted. |
| `--migration-network` `<cidr>` | – | text | – | no | R, O, L, S | Network used by the migrations, such as `10.10.0.0/24`. |
| `--bwlimit` `<limits>` | – | text | – | no | R, O, L, S | Limits in KiB/s for `default`, `restore`, `migration`, `clone` and `move`, separated by commas. |
| `--mac-prefix` `<prefix>` | – | text | – | no | R, O, L, S | Start of the MAC address of new network cards. The Proxmox default is `BC:24:11`. |
| `--email-from` `<address>` | – | text | – | no | R, O, L, S | Address the notifications come from. The Proxmox default is `root` with the name of the node. |
| `--http-proxy` `<url>` | – | text | – | no | R, O, L, S | Proxy of the downloads, as `http://host:port`, without a user or a password. |
| `--ha-shutdown-policy` `<policy>` | – | `conditional`, `failover`, `freeze`, `migrate` | – | no | R, O, L, S | What the high availability does with the machines of a node that is turned off. The Proxmox default is `conditional`. |
| `--description` `<text>` | – | text | – | no | R, O, L, S | Notes of the datacenter, up to 65536 characters. |
| `--max-workers` `<count>` | – | integer from 1 to 9999 | – | no | R, O, L, S | How many machines a node starts, stops or moves at the same time. The Proxmox default is `4`. |
| `--yes` | `-y` | flag | `false` | no | R, O, L, S | Confirms the action without asking. Required outside an interactive terminal. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan without sending anything. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Example

```bash
setupvibe server proxmox cluster options set --migration-network 10.10.0.0/24 --migration-type secure --dry-run
```

### `proxmox cluster create`

Create a cluster with the node of the local connection.

```bash
setupvibe server proxmox cluster create <name> [--connection <name>] [--link0 <address>] [--link1 <address>] [--confirm-name <name>] [--timeout <seconds>] [--yes] [--dry-run]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--link0` `<address>` | – | text | – | no | R, O, L, S | IP address of this node for the traffic of the cluster. Without the option, Proxmox uses the main address of the node. |
| `--link1` `<address>` | – | text | – | no | R, O, L, S | IP address of this node on a second network, used when the first one fails. Requires `--link0`. |
| `--confirm-name` `<name>` | – | text | – | no | R, O, L, S | The name of the cluster again, to confirm. `--yes` does not replace this option. |
| `--timeout` `<seconds>` | – | integer from 1 to 99999 | `120` | no | R, O, L, S | Seconds to wait for the Proxmox task. |
| `--yes` | `-y` | flag | `false` | no | R, O, L, S | Confirms the action without asking. Required outside an interactive terminal. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan without sending anything. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Example

```bash
setupvibe server proxmox cluster create lab --dry-run
```

### `proxmox cluster join-info`

Read the data another node uses to join the cluster.

```bash
setupvibe server proxmox cluster join-info [--connection <name>]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`.

#### Example

```bash
setupvibe server proxmox cluster join-info
```

### `proxmox cluster join`

Check the entry of a node in a cluster and see the `pvecm add`.

```bash
setupvibe server proxmox cluster join --hostname <address> --fingerprint <fingerprint> [--connection <name>] [--link0 <address>] [--link1 <address>] [--dry-run]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--hostname` `<address>` | – | text | – | yes | R, O, L, S | Address or name of a node that is already in the cluster. |
| `--fingerprint` `<fingerprint>` | – | text | – | yes | R, O, L, S | SHA-256 fingerprint of the certificate of that node, with 32 pairs, as in `proxmox cluster join-info`. |
| `--link0` `<address>` | – | text | – | no | R, O, L, S | IP address of this node for the traffic of the cluster. Without the option, Proxmox uses the main address of the node. |
| `--link1` `<address>` | – | text | – | no | R, O, L, S | IP address of this node on a second network, used when the first one fails. Requires `--link0`. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan without sending anything. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Example

```bash
setupvibe server proxmox cluster join --hostname 10.10.0.11 --fingerprint AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB --dry-run
```

### `proxmox cluster node`

Remove a node from the cluster.

```bash
setupvibe server proxmox cluster node <subcommand> [options]
```

Only global options apply.

Exit codes `0`, `1`, `2`, `11`, `12`.

#### Example

```bash
setupvibe server proxmox cluster node remove pve2 --dry-run
```

### `proxmox cluster node remove`

Remove from the cluster a node that is off.

```bash
setupvibe server proxmox cluster node remove <node> [--connection <name>] [--confirm-node <node>] [--yes] [--dry-run]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--confirm-node` `<node>` | – | text | – | no | R, O, L, S | The name of the node again, to confirm. `--yes` does not replace this option. |
| `--yes` | `-y` | flag | `false` | no | R, O, L, S | Confirms the action without asking. Required outside an interactive terminal. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan without sending anything. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Example

```bash
setupvibe server proxmox cluster node remove pve2 --dry-run
```

### `proxmox ha`

Read and change the high availability.

```bash
setupvibe server proxmox ha <subcommand> [options]
```

Only global options apply.

Exit codes `0`, `1`, `2`, `11`, `12`.

#### Example

```bash
setupvibe server proxmox ha status
```

### `proxmox ha status`

Check the quorum, the master node and the managers of the high availability.

```bash
setupvibe server proxmox ha status [--connection <name>]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`.

#### Example

```bash
setupvibe server proxmox ha status
```

### `proxmox ha resource`

List, add, change, move or take out the machines of the high availability.

```bash
setupvibe server proxmox ha resource <subcommand> [options]
```

Only global options apply.

Exit codes `0`, `1`, `2`, `11`, `12`.

#### Example

```bash
setupvibe server proxmox ha resource list
```

### `proxmox ha resource list`

List the machines of the high availability.

```bash
setupvibe server proxmox ha resource list [--connection <name>]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`.

#### Example

```bash
setupvibe server proxmox ha resource list
```

### `proxmox ha resource show`

Read one machine of the high availability.

```bash
setupvibe server proxmox ha resource show <vmid> [--connection <name>]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`.

#### Example

```bash
setupvibe server proxmox ha resource show 100
```

### `proxmox ha resource add`

Put a machine in the high availability.

```bash
setupvibe server proxmox ha resource add <vmid> [--connection <name>] [--state <state>] [--group <group>] [--max-restart <count>] [--max-relocate <count>] [--comment <text>] [--yes] [--dry-run]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--state` `<state>` | – | `started`, `stopped`, `disabled`, `ignored` | `started` | no | R, O, L, S | State asked for. `stopped` and `disabled` turn the machine off, and `ignored` stops watching it. |
| `--group` `<group>` | – | text | – | no | R, O, L, S | Group of nodes the machine runs on. It does not exist in Proxmox VE 9. |
| `--max-restart` `<count>` | – | integer from 0 | `1` | no | R, O, L, S | Attempts to start on the same node. |
| `--max-relocate` `<count>` | – | integer from 0 | `1` | no | R, O, L, S | Attempts on other nodes, when the machine does not start on its own. |
| `--comment` `<text>` | – | text | – | no | R, O, L, S | Comment, also shown in Proxmox. |
| `--yes` | `-y` | flag | `false` | no | R, O, L, S | Confirms the action without asking. Required outside an interactive terminal. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan without sending anything. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Example

```bash
setupvibe server proxmox ha resource add 100 --dry-run
```

### `proxmox ha resource set`

Change a machine of the high availability.

```bash
setupvibe server proxmox ha resource set <vmid> [--connection <name>] [--state <state>] [--group <group>] [--max-restart <count>] [--max-relocate <count>] [--comment <text>] [--yes] [--dry-run]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--state` `<state>` | – | `started`, `stopped`, `disabled`, `ignored` | – | no | R, O, L, S | State asked for. `stopped` and `disabled` turn the machine off, and `ignored` stops watching it. |
| `--group` `<group>` | – | text | – | no | R, O, L, S | Group of nodes the machine runs on. An empty value takes the machine out of the group. It does not exist in Proxmox VE 9. |
| `--max-restart` `<count>` | – | integer from 0 | – | no | R, O, L, S | Attempts to start on the same node. |
| `--max-relocate` `<count>` | – | integer from 0 | – | no | R, O, L, S | Attempts on other nodes, when the machine does not start on its own. |
| `--comment` `<text>` | – | text | – | no | R, O, L, S | Comment, also shown in Proxmox. An empty value takes it out. |
| `--yes` | `-y` | flag | `false` | no | R, O, L, S | Confirms the action without asking. Required outside an interactive terminal. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan without sending anything. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Example

```bash
setupvibe server proxmox ha resource set 100 --state stopped --dry-run
```

### `proxmox ha resource remove`

Take a machine out of the high availability.

```bash
setupvibe server proxmox ha resource remove <vmid> [--connection <name>] [--yes] [--dry-run]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--yes` | `-y` | flag | `false` | no | R, O, L, S | Confirms the action without asking. Required outside an interactive terminal. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan without sending anything. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Example

```bash
setupvibe server proxmox ha resource remove 100 --dry-run
```

### `proxmox ha resource migrate`

Migrate a machine of the high availability to another node.

```bash
setupvibe server proxmox ha resource migrate <vmid> --target <node> [--connection <name>] [--yes] [--dry-run]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--target` `<node>` | – | text | – | yes | R, O, L, S | Node it goes to. |
| `--yes` | `-y` | flag | `false` | no | R, O, L, S | Confirms the action without asking. Required outside an interactive terminal. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan without sending anything. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Example

```bash
setupvibe server proxmox ha resource migrate 100 --target pve2 --dry-run
```

### `proxmox ha resource relocate`

Turn off a machine of the high availability and start it on another node.

```bash
setupvibe server proxmox ha resource relocate <vmid> --target <node> [--connection <name>] [--yes] [--dry-run]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--target` `<node>` | – | text | – | yes | R, O, L, S | Node it goes to. |
| `--yes` | `-y` | flag | `false` | no | R, O, L, S | Confirms the action without asking. Required outside an interactive terminal. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan without sending anything. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Example

```bash
setupvibe server proxmox ha resource relocate 100 --target pve2 --dry-run
```

### `proxmox ha group`

Read, create, change or remove the groups of nodes.

```bash
setupvibe server proxmox ha group <subcommand> [options]
```

Only global options apply.

Exit codes `0`, `1`, `2`, `11`, `12`.

#### Example

```bash
setupvibe server proxmox ha group list
```

### `proxmox ha group list`

List the groups of the high availability.

```bash
setupvibe server proxmox ha group list [--connection <name>]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`.

#### Example

```bash
setupvibe server proxmox ha group list
```

### `proxmox ha group show`

Read one group of the high availability.

```bash
setupvibe server proxmox ha group show <group> [--connection <name>]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`.

#### Example

```bash
setupvibe server proxmox ha group show principal
```

### `proxmox ha group create`

Create a group of nodes.

```bash
setupvibe server proxmox ha group create <group> --nodes <nodes> [--connection <name>] [--restricted] [--nofailback] [--comment <text>] [--yes] [--dry-run]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--nodes` `<nodes>` | – | text | – | yes | R, O, L, S | Nodes of the group, with an optional priority, such as `pve1:2,pve2:1`. The machine prefers the highest number. |
| `--restricted` | – | flag | `false` | no | R, O, L, S | The machines of the group only run on its nodes, and stop when none is online. |
| `--nofailback` | – | flag | `false` | no | R, O, L, S | The machine stays where it is when the preferred node is back. |
| `--comment` `<text>` | – | text | – | no | R, O, L, S | Comment, also shown in Proxmox. |
| `--yes` | `-y` | flag | `false` | no | R, O, L, S | Confirms the action without asking. Required outside an interactive terminal. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan without sending anything. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Example

```bash
setupvibe server proxmox ha group create principal --nodes pve1:2,pve2:1 --dry-run
```

### `proxmox ha group set`

Change a group of nodes.

```bash
setupvibe server proxmox ha group set <group> [--connection <name>] [--nodes <nodes>] [--restricted | --no-restricted] [--nofailback | --no-nofailback] [--comment <text>] [--yes] [--dry-run]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--nodes` `<nodes>` | – | text | – | no | R, O, L, S | Full list of the nodes, such as `pve1:2,pve2:1`. It replaces the present one. |
| `--restricted` | – | flag | – | no | R, O, L, S | The machines of the group only run on its nodes, and stop when none is online. |
| `--no-restricted` | – | flag | – | no | R, O, L, S | The machines may run on another node when none of the group is online. |
| `--nofailback` | – | flag | – | no | R, O, L, S | The machine stays where it is when the preferred node is back. |
| `--no-nofailback` | – | flag | – | no | R, O, L, S | The machine goes back when the preferred node is online. |
| `--comment` `<text>` | – | text | – | no | R, O, L, S | Comment, also shown in Proxmox. An empty value takes it out. |
| `--yes` | `-y` | flag | `false` | no | R, O, L, S | Confirms the action without asking. Required outside an interactive terminal. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan without sending anything. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Example

```bash
setupvibe server proxmox ha group set principal --nodes pve1:1,pve2:2 --dry-run
```

### `proxmox ha group remove`

Remove a group of nodes that nothing uses.

```bash
setupvibe server proxmox ha group remove <group> [--connection <name>] [--yes] [--dry-run]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--yes` | `-y` | flag | `false` | no | R, O, L, S | Confirms the action without asking. Required outside an interactive terminal. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan without sending anything. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Example

```bash
setupvibe server proxmox ha group remove principal --dry-run
```

### `proxmox disk`

See the physical disks of the nodes and take care of the pools over them.

```bash
setupvibe server proxmox disk <subcommand> [options]
```

Only global options apply.

Exit codes `0`, `1`, `2`, `11`, `12`.

#### Example

```bash
setupvibe server proxmox disk list
```

### `proxmox disk list`

List the physical disks, with use, health and wear.

```bash
setupvibe server proxmox disk list [--connection <name>] [--node <node>] [--unused]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--node` `<node>` | – | text | – | no | R, O, L, S | Shows only this node. |
| `--unused` | – | flag | `false` | no | R, O, L, S | Shows only the disks without any use, which a new pool takes. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`.

#### Example

```bash
setupvibe server proxmox disk list
```

### `proxmox disk show`

Read a disk, with its partitions and its SMART.

```bash
setupvibe server proxmox disk show <disk> [--connection <name>] [--node <node>]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--node` `<node>` | – | text | – | no | R, O, L, S | Node of the disk. Not needed when the connection has only one. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`.

#### Example

```bash
setupvibe server proxmox disk show /dev/sdb --node pve1
```

### `proxmox disk init`

Write a GPT partition table on an unused disk.

```bash
setupvibe server proxmox disk init <disk> [--connection <name>] [--node <node>] [--expect-serial <serial>] [--timeout <seconds>] [--yes] [--dry-run]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--node` `<node>` | – | text | – | no | R, O, L, S | Node of the disk. Not needed when the connection has only one. |
| `--expect-serial` `<serial>` | – | text | – | no | R, O, L, S | Serial number the disk must have, as the plan showed it. If it is another, nothing is sent. |
| `--timeout` `<seconds>` | – | integer from 1 to 99999 | `600` | no | R, O, L, S | Seconds to wait for the Proxmox task. |
| `--yes` | `-y` | flag | `false` | no | R, O, L, S | Does not ask before running. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan without sending anything. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Example

```bash
setupvibe server proxmox disk init /dev/sdb --node pve1 --dry-run
```

### `proxmox disk wipe`

Erase what an old use left on a disk. Only on a local connection.

```bash
setupvibe server proxmox disk wipe <disk> [--connection <name>] [--node <node>] [--confirm <path>] [--expect-serial <serial>] [--timeout <seconds>] [--dry-run]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--node` `<node>` | – | text | – | no | R, O, L, S | Node of the disk. Not needed when the connection has only one. |
| `--confirm` `<path>` | – | text | – | no | R, O, L, S | The path of the disk again, to confirm. Needed to erase, and `--yes` does not replace it. |
| `--expect-serial` `<serial>` | – | text | – | no | R, O, L, S | Serial number the disk must have, as the plan showed it. If it is another, nothing is sent. |
| `--timeout` `<seconds>` | – | integer from 1 to 99999 | `600` | no | R, O, L, S | Seconds to wait for the Proxmox task. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan without sending anything. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Example

```bash
setupvibe server proxmox disk wipe /dev/sdd --node pve1 --dry-run
```

### `proxmox disk pool`

Read, create or remove the pools of the nodes.

```bash
setupvibe server proxmox disk pool <subcommand> [options]
```

Only global options apply.

Exit codes `0`, `1`, `2`, `11`, `12`.

#### Example

```bash
setupvibe server proxmox disk pool list
```

### `proxmox disk pool list`

List the pools, with space, health, disks and storages.

```bash
setupvibe server proxmox disk pool list [--connection <name>] [--node <node>] [--kind <kind>]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--node` `<node>` | – | text | – | no | R, O, L, S | Shows only this node. |
| `--kind` `<kind>` | – | `lvm`, `lvmthin`, `zfs`, `directory` | – | no | R, O, L, S | Shows only this kind. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`.

#### Example

```bash
setupvibe server proxmox disk pool list
```

### `proxmox disk pool show`

Read a pool and, for ZFS, the state of each disk.

```bash
setupvibe server proxmox disk pool show <name> [--connection <name>] [--node <node>] [--kind <kind>] [--volume-group <group>]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--node` `<node>` | – | text | – | no | R, O, L, S | Shows only this node. |
| `--kind` `<kind>` | – | `lvm`, `lvmthin`, `zfs`, `directory` | – | no | R, O, L, S | Kind of the pool. Needed when two kinds have the same name. |
| `--volume-group` `<group>` | – | text | – | no | R, O, L, S | Volume group of an LVM-thin pool. Needed when two groups have a pool with this name. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`.

#### Example

```bash
setupvibe server proxmox disk pool show tank
```

### `proxmox disk pool create`

Create an LVM group, an LVM-thin pool, a ZFS pool or a directory on unused disks.

```bash
setupvibe server proxmox disk pool create <name> --kind <kind> --device <path>... [--connection <name>] [--node <node>] [--expect-serial <serial>]... [--raid <level>] [--ashift <number>] [--compression <compression>] [--filesystem <filesystem>] [--no-storage] [--timeout <seconds>] [--yes] [--dry-run]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--node` `<node>` | – | text | – | no | R, O, L, S | Node of the disk. Not needed when the connection has only one. |
| `--kind` `<kind>` | – | `lvm`, `lvmthin`, `zfs`, `directory` | – | no | R, O, L, S | Kind of the pool. Needed: without it, the command refuses. |
| `--device` `<path>` | – | text, repeatable | – | no | R, O, L, S | Path of a whole disk without use, such as `/dev/sdb`. Needed. Repeat it for more disks, only with `--kind zfs`. |
| `--expect-serial` `<serial>` | – | text, repeatable | – | no | R, O, L, S | Serial number each disk must have. Repeat it in the order of `--device`, once for each disk. |
| `--raid` `<level>` | – | `single`, `mirror`, `raid10`, `raidz`, `raidz2`, `raidz3` | `single` with one disk | no | R, O, L, S | How ZFS uses the disks. Needed with two disks or more. Only with `--kind zfs`. |
| `--ashift` `<number>` | – | integer from 9 to 16 | `12` | no | R, O, L, S | Sector size of ZFS, as a power of 2: `12` is 4 KiB. It does not change later. Only with `--kind zfs`. |
| `--compression` `<compression>` | – | `on`, `off`, `lz4`, `zstd`, `gzip`, `lzjb`, `zle` | `on` | no | R, O, L, S | Compression of the data in ZFS. Only with `--kind zfs`. |
| `--filesystem` `<filesystem>` | – | `ext4`, `xfs` | `ext4` | no | R, O, L, S | File system of the directory. Only with `--kind directory`. |
| `--no-storage` | – | flag | `false` | no | R, O, L, S | Creates only the pool, without registering a storage of Proxmox over it. |
| `--timeout` `<seconds>` | – | integer from 1 to 99999 | `600` | no | R, O, L, S | Seconds to wait for the Proxmox task. |
| `--yes` | `-y` | flag | `false` | no | R, O, L, S | Does not ask before running. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan without sending anything. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Example

```bash
setupvibe server proxmox disk pool create dados --kind lvmthin --device /dev/sdb --node pve1 --dry-run
```

### `proxmox disk pool remove`

Remove a pool in which no machine has a disk.

```bash
setupvibe server proxmox disk pool remove <name> [--connection <name>] [--node <node>] [--kind <kind>] [--volume-group <group>] [--cleanup-config] [--cleanup-disks] [--confirm-name <name>] [--timeout <seconds>] [--dry-run]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--node` `<node>` | – | text | – | no | R, O, L, S | Node of the disk. Not needed when the connection has only one. |
| `--kind` `<kind>` | – | `lvm`, `lvmthin`, `zfs`, `directory` | – | no | R, O, L, S | Kind of the pool. Needed when two kinds have the same name. |
| `--volume-group` `<group>` | – | text | – | no | R, O, L, S | Volume group of an LVM-thin pool. Needed when two groups have a pool with this name. |
| `--cleanup-config` | – | flag | `false` | no | R, O, L, S | Also takes the storage of Proxmox over the pool out of this node. |
| `--cleanup-disks` | – | flag | `false` | no | R, O, L, S | Also erases the disks, which become free for another pool. |
| `--confirm-name` `<name>` | – | text | – | no | R, O, L, S | The name of the pool again, to confirm. Needed to remove, and `--yes` does not replace it. |
| `--timeout` `<seconds>` | – | integer from 1 to 99999 | `600` | no | R, O, L, S | Seconds to wait for the Proxmox task. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan without sending anything. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Example

```bash
setupvibe server proxmox disk pool remove dados --kind lvmthin --node pve1 --dry-run
```

### `proxmox metrics`

See the history of use of nodes, guests and storages.

```bash
setupvibe server proxmox metrics <subcommand> [options]
```

Only global options apply.

Exit codes `0`, `1`, `2`, `11`, `12`.

#### Example

```bash
setupvibe server proxmox metrics node pve1
```

### `proxmox metrics node`

Read the history of use of a node.

```bash
setupvibe server proxmox metrics node <node> [--connection <name>] [--timeframe <period>] [--cf <kind>] [--metric <metric>] [--points <count>]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--timeframe` `<period>` | – | `hour`, `day`, `week`, `month`, `year` | `day` | no | R, O, L, S | Period of the history. |
| `--cf` `<kind>` | – | `average`, `max` | `average` | no | R, O, L, S | What each point brings: `average`, the average of its time, or `max`, the highest value. |
| `--metric` `<metric>` | – | `cpu`, `iowait`, `load`, `memory`, `swap`, `rootfs`, `net-in`, `net-out` | all | no | R, O, L, S | Shows only this metric. Repeat it for more than one. |
| `--points` `<count>` | – | integer from 1 to 500 | `70`; in the text, the width of the terminal | no | R, O, L, S | Limit of points of each metric. When there are more, neighbors are joined, by the average or by the maximum. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`.

#### Example

```bash
setupvibe server proxmox metrics node pve1
```

### `proxmox metrics guest`

Read the history of use of a VM or container.

```bash
setupvibe server proxmox metrics guest <vmid> [--connection <name>] [--timeframe <period>] [--cf <kind>] [--metric <metric>] [--points <count>]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--timeframe` `<period>` | – | `hour`, `day`, `week`, `month`, `year` | `day` | no | R, O, L, S | Period of the history. |
| `--cf` `<kind>` | – | `average`, `max` | `average` | no | R, O, L, S | What each point brings: `average`, the average of its time, or `max`, the highest value. |
| `--metric` `<metric>` | – | `cpu`, `memory`, `rootfs`, `net-in`, `net-out`, `disk-read`, `disk-write` | all | no | R, O, L, S | Shows only this metric. Repeat it for more than one. |
| `--points` `<count>` | – | integer from 1 to 500 | `70`; in the text, the width of the terminal | no | R, O, L, S | Limit of points of each metric. When there are more, neighbors are joined, by the average or by the maximum. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`.

#### Example

```bash
setupvibe server proxmox metrics guest 100 --timeframe hour
```

### `proxmox metrics storage`

Read the history of space of a storage.

```bash
setupvibe server proxmox metrics storage <storage> [--connection <name>] [--node <node>] [--timeframe <period>] [--cf <kind>] [--metric <metric>] [--points <count>]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--node` `<node>` | – | text | – | no | R, O, L, S | Node to read it from. Needed when each node has its own storage with this name. |
| `--timeframe` `<period>` | – | `hour`, `day`, `week`, `month`, `year` | `day` | no | R, O, L, S | Period of the history. |
| `--cf` `<kind>` | – | `average`, `max` | `average` | no | R, O, L, S | What each point brings: `average`, the average of its time, or `max`, the highest value. |
| `--metric` `<metric>` | – | `usage` | all | no | R, O, L, S | Shows only this metric. Repeat it for more than one. |
| `--points` `<count>` | – | integer from 1 to 500 | `70`; in the text, the width of the terminal | no | R, O, L, S | Limit of points of each metric. When there are more, neighbors are joined, by the average or by the maximum. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`.

#### Example

```bash
setupvibe server proxmox metrics storage backups --timeframe month
```

### `proxmox metrics top`

Find the guests that used the most processor, memory, network or disk.

```bash
setupvibe server proxmox metrics top [--connection <name>] [--metric <metric>] [--by <order>] [--node <node>] [--limit <count>] [--timeframe <period>]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--metric` `<metric>` | – | `cpu`, `memory`, `network`, `disk-io` | `cpu` | no | R, O, L, S | What to compare. `network` adds what came in and went out, and `disk-io`, what was read and written. |
| `--by` `<order>` | – | `average`, `max` | `average` | no | R, O, L, S | Orders by the average of the period or by its highest point. |
| `--node` `<node>` | – | text | – | no | R, O, L, S | Shows only the guests of this node. |
| `--limit` `<count>` | – | integer from 1 to 50 | `10` | no | R, O, L, S | How many guests to show. |
| `--timeframe` `<period>` | – | `hour`, `day`, `week`, `month`, `year` | `day` | no | R, O, L, S | Period of the history. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`.

#### Example

```bash
setupvibe server proxmox metrics top
```

### `proxmox metrics forecast`

Estimate when each storage fills.

```bash
setupvibe server proxmox metrics forecast [--connection <name>] [--storage <storage>] [--node <node>] [--threshold <percent>] [--timeframe <period>]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | text | – | no | R, O, L, S | Connection to use. Not needed when only one is registered. |
| `--storage` `<storage>` | – | text | – | no | R, O, L, S | Shows only this storage. |
| `--node` `<node>` | – | text | – | no | R, O, L, S | Shows only the storages of this node. |
| `--threshold` `<percent>` | – | integer from 1 to 100 | `100` | no | R, O, L, S | Percentage of the size that counts as full. |
| `--timeframe` `<period>` | – | `hour`, `day`, `week`, `month`, `year` | `month` | no | R, O, L, S | Period of the history. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`.

#### Example

```bash
setupvibe server proxmox metrics forecast
```

### `proxmox node guests`

Groups actions on all guests of a node: `start`, `stop` and `migrate`.

```bash
setupvibe server proxmox node guests <subcommand> [options]
```

Accepts only global options.

Exit codes `0`, `1`, `2`, `11`, `12`.

#### Example

```bash
setupvibe server proxmox node guests start pve1 --dry-run
```

### `proxmox node guests start`

Start guests on a node (only start-at-boot guests by default; pass `--force` for all).

```bash
setupvibe server proxmox node guests start <node> [--connection <name>] [--force] [--timeout <seconds>] [--yes] [--dry-run]
```

#### Positional arguments

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `node` | – | string | – | yes | R, O, L, S | Node name. |

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | string | – | no | R, O, L, S | Connection to use. Optional when only one is registered. |
| `--force` | – | flag | `false` | no | R, O, L, S | Also start guests without start at boot enabled. |
| `--timeout` `<seconds>` | – | positive integer | `600` | no | R, O, L, S | Seconds to wait for the task. |
| `--yes` | `-y` | flag | `false` | no | R, O, L, S | Runs without asking for confirmation. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan without writing. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Example

```bash
setupvibe server proxmox node guests start pve1 --dry-run
```

### `proxmox node guests stop`

Stop all guests on a node, with the node name typed to confirm.

```bash
setupvibe server proxmox node guests stop <node> [--connection <name>] [--force] [--timeout <seconds>] [--confirm-name <node>] [--dry-run]
```

#### Positional arguments

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `node` | – | string | – | yes | R, O, L, S | Node name. |

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | string | – | no | R, O, L, S | Connection to use. Optional when only one is registered. |
| `--force` | – | flag | `false` | no | R, O, L, S | Force stop guests that do not shut down in time. |
| `--timeout` `<seconds>` | – | positive integer | `600` | no | R, O, L, S | Seconds to wait for the task. |
| `--confirm-name` `<node>` | – | string | – | no (required without `--dry-run`) | R, O, L, S | Exact node name to confirm. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan without writing. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Example

```bash
setupvibe server proxmox node guests stop pve2 --dry-run
```

### `proxmox node guests migrate`

Migrate all guests from one node to another, with the source node name typed to confirm.

```bash
setupvibe server proxmox node guests migrate <node> --target <node> [--connection <name>] [--max-workers <count>] [--with-local-disks] [--timeout <seconds>] [--confirm-name <node>] [--dry-run]
```

#### Positional arguments

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `node` | – | string | – | yes | R, O, L, S | Source node name. |

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | string | – | no | R, O, L, S | Connection to use. Optional when only one is registered. |
| `--target` `<node>` | – | string | – | yes | R, O, L, S | Destination node name. |
| `--max-workers` `<count>` | – | integer from 1 to 8 | – | no | R, O, L, S | Maximum parallel migrations. |
| `--with-local-disks` | – | flag | `false` | no | R, O, L, S | Allow migrating guests with local disks. |
| `--timeout` `<seconds>` | – | positive integer | `600` | no | R, O, L, S | Seconds to wait for the task. |
| `--confirm-name` `<node>` | – | string | – | no (required without `--dry-run`) | R, O, L, S | Exact source node name to confirm. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan without writing. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Example

```bash
setupvibe server proxmox node guests migrate pve1 --target pve2 --dry-run
```

### `proxmox pool`

Groups resource pool management: `list`, `show`, `create`, `set`, `add`, `drop` and `remove`.

```bash
setupvibe server proxmox pool <subcommand> [options]
```

Accepts only global options.

Exit codes `0`, `1`, `2`, `11`, `12`.

#### Example

```bash
setupvibe server proxmox pool list
```

### `proxmox pool list`

List resource pools with comment and member counts.

```bash
setupvibe server proxmox pool list [--connection <name>] [--json]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | string | – | no | R, O, L, S | Connection to use. Optional when only one is registered. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`.

#### Example

```bash
setupvibe server proxmox pool list
```

### `proxmox pool show`

Show members and summed CPU, memory and disk usage of a pool.

```bash
setupvibe server proxmox pool show <pool> [--connection <name>] [--json]
```

#### Positional arguments

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `pool` | – | string | – | yes | R, O, L, S | Pool name. |

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | string | – | no | R, O, L, S | Connection to use. Optional when only one is registered. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`.

#### Example

```bash
setupvibe server proxmox pool show producao
```

### `proxmox pool create`

Create a resource pool in Proxmox.

```bash
setupvibe server proxmox pool create <pool> [--connection <name>] [--comment <text>] [--yes] [--dry-run]
```

#### Positional arguments

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `pool` | – | string | – | yes | R, O, L, S | Name of the new pool. |

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | string | – | no | R, O, L, S | Connection to use. Optional when only one is registered. |
| `--comment` `<text>` | – | string | – | no | R, O, L, S | Comment for the pool. |
| `--yes` | `-y` | flag | `false` | no | R, O, L, S | Runs without asking for confirmation. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan without writing. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Example

```bash
setupvibe server proxmox pool create producao --comment "Clientes" --dry-run
```

### `proxmox pool set`

Edit the comment of a resource pool.

```bash
setupvibe server proxmox pool set <pool> --comment <text> [--connection <name>] [--yes] [--dry-run]
```

#### Positional arguments

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `pool` | – | string | – | yes | R, O, L, S | Pool name. |

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | string | – | no | R, O, L, S | Connection to use. Optional when only one is registered. |
| `--comment` `<text>` | – | string | – | yes | R, O, L, S | New comment for the pool. |
| `--yes` | `-y` | flag | `false` | no | R, O, L, S | Runs without asking for confirmation. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan without writing. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Example

```bash
setupvibe server proxmox pool set producao --comment "Clientes ativos" --dry-run
```

### `proxmox pool add`

Add VMs, containers or storages to a pool.

```bash
setupvibe server proxmox pool add <pool> [--connection <name>] [--vmid <vmid>] [--storage <storage>] [--move] [--yes] [--dry-run]
```

#### Positional arguments

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `pool` | – | string | – | yes | R, O, L, S | Target pool name. |

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | string | – | no | R, O, L, S | Connection to use. Optional when only one is registered. |
| `--vmid` `<vmid>` | – | integer from 100 up (repeatable) | – | no | R, O, L, S | VMID to add. |
| `--storage` `<storage>` | – | string (repeatable) | – | no | R, O, L, S | Storage to add. |
| `--move` | – | flag | `false` | no | R, O, L, S | Move guests that already belong to another pool. |
| `--yes` | `-y` | flag | `false` | no | R, O, L, S | Runs without asking for confirmation. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan without writing. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Example

```bash
setupvibe server proxmox pool add producao --vmid 100 --dry-run
```

### `proxmox pool drop`

Drop VMs, containers or storages from a pool.

```bash
setupvibe server proxmox pool drop <pool> [--connection <name>] [--vmid <vmid>] [--storage <storage>] [--yes] [--dry-run]
```

#### Positional arguments

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `pool` | – | string | – | yes | R, O, L, S | Pool name. |

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | string | – | no | R, O, L, S | Connection to use. Optional when only one is registered. |
| `--vmid` `<vmid>` | – | integer from 100 up (repeatable) | – | no | R, O, L, S | VMID to drop. |
| `--storage` `<storage>` | – | string (repeatable) | – | no | R, O, L, S | Storage to drop. |
| `--yes` | `-y` | flag | `false` | no | R, O, L, S | Runs without asking for confirmation. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan without writing. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Example

```bash
setupvibe server proxmox pool drop producao --vmid 100 --dry-run
```

### `proxmox pool remove`

Remove an empty pool, with the pool name typed to confirm.

```bash
setupvibe server proxmox pool remove <pool> [--connection <name>] [--confirm-name <pool>] [--dry-run]
```

#### Positional arguments

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `pool` | – | string | – | yes | R, O, L, S | Name of the empty pool. |

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | string | – | no | R, O, L, S | Connection to use. Optional when only one is registered. |
| `--confirm-name` `<pool>` | – | string | – | no (required without `--dry-run`) | R, O, L, S | Exact pool name to confirm. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan without writing. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Example

```bash
setupvibe server proxmox pool remove vazio --dry-run
```

### `proxmox tag`

Groups reading and editing guest tags: `list`, `show`, `add` and `remove`.

```bash
setupvibe server proxmox tag <subcommand> [options]
```

Accepts only global options.

Exit codes `0`, `1`, `2`, `11`, `12`.

#### Example

```bash
setupvibe server proxmox tag list
```

### `proxmox tag list`

List tags in use, colors and datacenter rules.

```bash
setupvibe server proxmox tag list [--connection <name>] [--json]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | string | – | no | R, O, L, S | Connection to use. Optional when only one is registered. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`.

#### Example

```bash
setupvibe server proxmox tag list
```

### `proxmox tag show`

List guests carrying a specific tag.

```bash
setupvibe server proxmox tag show <tag> [--connection <name>] [--json]
```

#### Positional arguments

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `tag` | – | string | – | yes | R, O, L, S | Tag name. |

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | string | – | no | R, O, L, S | Connection to use. Optional when only one is registered. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`.

#### Example

```bash
setupvibe server proxmox tag show web
```

### `proxmox tag add`

Add a tag to guests in a selection.

```bash
setupvibe server proxmox tag add <tag> [--connection <name>] [--tag <tag>] [--pool <pool>] [--node <node>] [--type vm|lxc] [--vmid <vmid>] [--yes] [--dry-run]
```

#### Positional arguments

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `tag` | – | string | – | yes | R, O, L, S | Tag to add. |

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | string | – | no | R, O, L, S | Connection to use. Optional when only one is registered. |
| `--tag` `<tag>` | – | string (repeatable) | – | no | R, O, L, S | Selects guests with this tag; repeat to require all. |
| `--pool` `<pool>` | – | string | – | no | R, O, L, S | Selects guests in this pool. |
| `--node` `<node>` | – | string | – | no | R, O, L, S | Selects guests on this node. |
| `--type` `<type>` | – | `vm`, `lxc` | – | no | R, O, L, S | Only VMs or only containers. |
| `--vmid` `<vmid>` | – | integer from 100 up (repeatable) | – | no | R, O, L, S | Selects this guest; a nonexistent VMID is refused. |
| `--yes` | `-y` | flag | `false` | no | R, O, L, S | Runs without asking for confirmation. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan without writing. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Example

```bash
setupvibe server proxmox tag add web --vmid 100 --dry-run
```

### `proxmox tag remove`

Remove a tag from guests in a selection.

```bash
setupvibe server proxmox tag remove <tag> [--connection <name>] [--tag <tag>] [--pool <pool>] [--node <node>] [--type vm|lxc] [--vmid <vmid>] [--yes] [--dry-run]
```

#### Positional arguments

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `tag` | – | string | – | yes | R, O, L, S | Tag to remove. |

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | string | – | no | R, O, L, S | Connection to use. Optional when only one is registered. |
| `--tag` `<tag>` | – | string (repeatable) | – | no | R, O, L, S | Selects guests with this tag; repeat to require all. |
| `--pool` `<pool>` | – | string | – | no | R, O, L, S | Selects guests in this pool. |
| `--node` `<node>` | – | string | – | no | R, O, L, S | Selects guests on this node. |
| `--type` `<type>` | – | `vm`, `lxc` | – | no | R, O, L, S | Only VMs or only containers. |
| `--vmid` `<vmid>` | – | integer from 100 up (repeatable) | – | no | R, O, L, S | Selects this guest; a nonexistent VMID is refused. |
| `--yes` | `-y` | flag | `false` | no | R, O, L, S | Runs without asking for confirmation. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan without writing. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Example

```bash
setupvibe server proxmox tag remove web --vmid 100 --dry-run
```

### `proxmox bulk`

Groups planning and bulk power actions: `plan`, `start`, `shutdown`, `stop`, `reboot` and `suspend`.

```bash
setupvibe server proxmox bulk <subcommand> [options]
```

Accepts only global options.

Exit codes `0`, `1`, `2`, `11`, `12`.

#### Example

```bash
setupvibe server proxmox bulk plan start --tag web
```

### `proxmox bulk plan`

Preview a bulk action with targets and excluded guests without changing anything.

```bash
setupvibe server proxmox bulk plan <action> [--connection <name>] [--tag <tag>] [--pool <pool>] [--node <node>] [--type vm|lxc] [--vmid <vmid>] [--parallel <count>] [--json]
```

#### Positional arguments

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `action` | – | `start`, `shutdown`, `stop`, `reboot`, `suspend` | – | yes | R, O, L, S | Action to preview. |

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | string | – | no | R, O, L, S | Connection to use. Optional when only one is registered. |
| `--tag` `<tag>` | – | string (repeatable) | – | no | R, O, L, S | Selects guests with this tag; repeat to require all. |
| `--pool` `<pool>` | – | string | – | no | R, O, L, S | Selects guests in this pool. |
| `--node` `<node>` | – | string | – | no | R, O, L, S | Selects guests on this node. |
| `--type` `<type>` | – | `vm`, `lxc` | – | no | R, O, L, S | Only VMs or only containers. |
| `--vmid` `<vmid>` | – | integer from 100 up (repeatable) | – | no | R, O, L, S | Selects this guest; a nonexistent VMID is refused. |
| `--parallel` `<count>` | – | integer from 1 to 8 | `2` | no | R, O, L, S | Concurrent task limit. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`.

#### Example

```bash
setupvibe server proxmox bulk plan start --tag web
```

### `proxmox bulk start`

Run `start` in bulk across a selection of guests.

```bash
setupvibe server proxmox bulk start [--connection <name>] [--tag <tag>] [--pool <pool>] [--node <node>] [--type vm|lxc] [--vmid <vmid>] [--parallel <count>] [--stop-on-error] [--timeout <seconds>] [--yes] [--dry-run]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | string | – | no | R, O, L, S | Connection to use. Optional when only one is registered. |
| `--tag` `<tag>` | – | string (repeatable) | – | no | R, O, L, S | Selects guests with this tag; repeat to require all. |
| `--pool` `<pool>` | – | string | – | no | R, O, L, S | Selects guests in this pool. |
| `--node` `<node>` | – | string | – | no | R, O, L, S | Selects guests on this node. |
| `--type` `<type>` | – | `vm`, `lxc` | – | no | R, O, L, S | Only VMs or only containers. |
| `--vmid` `<vmid>` | – | integer from 100 up (repeatable) | – | no | R, O, L, S | Selects this guest; a nonexistent VMID is refused. |
| `--parallel` `<count>` | – | integer from 1 to 8 | `2` | no | R, O, L, S | Maximum concurrent tasks. |
| `--stop-on-error` | – | flag | `false` | no | R, O, L, S | Stop starting new guests after the first failure. |
| `--timeout` `<seconds>` | – | positive integer | `180` | no | R, O, L, S | Seconds to wait per task. |
| `--yes` | `-y` | flag | `false` | no | R, O, L, S | Runs without asking for confirmation. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan without writing. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Example

```bash
setupvibe server proxmox bulk start --tag web --dry-run
```

### `proxmox bulk shutdown`

Run `shutdown` in bulk across a selection of guests.

```bash
setupvibe server proxmox bulk shutdown [--connection <name>] [--tag <tag>] [--pool <pool>] [--node <node>] [--type vm|lxc] [--vmid <vmid>] [--parallel <count>] [--stop-on-error] [--timeout <seconds>] [--confirm-count <count>] [--dry-run]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | string | – | no | R, O, L, S | Connection to use. Optional when only one is registered. |
| `--tag` `<tag>` | – | string (repeatable) | – | no | R, O, L, S | Selects guests with this tag; repeat to require all. |
| `--pool` `<pool>` | – | string | – | no | R, O, L, S | Selects guests in this pool. |
| `--node` `<node>` | – | string | – | no | R, O, L, S | Selects guests on this node. |
| `--type` `<type>` | – | `vm`, `lxc` | – | no | R, O, L, S | Only VMs or only containers. |
| `--vmid` `<vmid>` | – | integer from 100 up (repeatable) | – | no | R, O, L, S | Selects this guest; a nonexistent VMID is refused. |
| `--parallel` `<count>` | – | integer from 1 to 8 | `2` | no | R, O, L, S | Maximum concurrent tasks. |
| `--stop-on-error` | – | flag | `false` | no | R, O, L, S | Stop starting new guests after the first failure. |
| `--timeout` `<seconds>` | – | positive integer | `180` | no | R, O, L, S | Seconds to wait per task. |
| `--confirm-count` `<count>` | – | positive integer | – | no (required without `--dry-run`) | R, O, L, S | Exact target count in the plan. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan without writing. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Example

```bash
setupvibe server proxmox bulk shutdown --tag web --dry-run
```

### `proxmox bulk stop`

Run `stop` in bulk across a selection of guests.

```bash
setupvibe server proxmox bulk stop [--connection <name>] [--tag <tag>] [--pool <pool>] [--node <node>] [--type vm|lxc] [--vmid <vmid>] [--parallel <count>] [--stop-on-error] [--timeout <seconds>] [--confirm-count <count>] [--dry-run]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | string | – | no | R, O, L, S | Connection to use. Optional when only one is registered. |
| `--tag` `<tag>` | – | string (repeatable) | – | no | R, O, L, S | Selects guests with this tag; repeat to require all. |
| `--pool` `<pool>` | – | string | – | no | R, O, L, S | Selects guests in this pool. |
| `--node` `<node>` | – | string | – | no | R, O, L, S | Selects guests on this node. |
| `--type` `<type>` | – | `vm`, `lxc` | – | no | R, O, L, S | Only VMs or only containers. |
| `--vmid` `<vmid>` | – | integer from 100 up (repeatable) | – | no | R, O, L, S | Selects this guest; a nonexistent VMID is refused. |
| `--parallel` `<count>` | – | integer from 1 to 8 | `2` | no | R, O, L, S | Maximum concurrent tasks. |
| `--stop-on-error` | – | flag | `false` | no | R, O, L, S | Stop starting new guests after the first failure. |
| `--timeout` `<seconds>` | – | positive integer | `180` | no | R, O, L, S | Seconds to wait per task. |
| `--confirm-count` `<count>` | – | positive integer | – | no (required without `--dry-run`) | R, O, L, S | Exact target count in the plan. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan without writing. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Example

```bash
setupvibe server proxmox bulk stop --tag web --dry-run
```

### `proxmox bulk reboot`

Run `reboot` in bulk across a selection of guests.

```bash
setupvibe server proxmox bulk reboot [--connection <name>] [--tag <tag>] [--pool <pool>] [--node <node>] [--type vm|lxc] [--vmid <vmid>] [--parallel <count>] [--stop-on-error] [--timeout <seconds>] [--confirm-count <count>] [--dry-run]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | string | – | no | R, O, L, S | Connection to use. Optional when only one is registered. |
| `--tag` `<tag>` | – | string (repeatable) | – | no | R, O, L, S | Selects guests with this tag; repeat to require all. |
| `--pool` `<pool>` | – | string | – | no | R, O, L, S | Selects guests in this pool. |
| `--node` `<node>` | – | string | – | no | R, O, L, S | Selects guests on this node. |
| `--type` `<type>` | – | `vm`, `lxc` | – | no | R, O, L, S | Only VMs or only containers. |
| `--vmid` `<vmid>` | – | integer from 100 up (repeatable) | – | no | R, O, L, S | Selects this guest; a nonexistent VMID is refused. |
| `--parallel` `<count>` | – | integer from 1 to 8 | `2` | no | R, O, L, S | Maximum concurrent tasks. |
| `--stop-on-error` | – | flag | `false` | no | R, O, L, S | Stop starting new guests after the first failure. |
| `--timeout` `<seconds>` | – | positive integer | `180` | no | R, O, L, S | Seconds to wait per task. |
| `--confirm-count` `<count>` | – | positive integer | – | no (required without `--dry-run`) | R, O, L, S | Exact target count in the plan. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan without writing. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Example

```bash
setupvibe server proxmox bulk reboot --tag web --dry-run
```

### `proxmox bulk suspend`

Run `suspend` in bulk across a selection of guests.

```bash
setupvibe server proxmox bulk suspend [--connection <name>] [--tag <tag>] [--pool <pool>] [--node <node>] [--type vm|lxc] [--vmid <vmid>] [--parallel <count>] [--stop-on-error] [--timeout <seconds>] [--confirm-count <count>] [--dry-run]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--connection` `<name>` | `-c` | string | – | no | R, O, L, S | Connection to use. Optional when only one is registered. |
| `--tag` `<tag>` | – | string (repeatable) | – | no | R, O, L, S | Selects guests with this tag; repeat to require all. |
| `--pool` `<pool>` | – | string | – | no | R, O, L, S | Selects guests in this pool. |
| `--node` `<node>` | – | string | – | no | R, O, L, S | Selects guests on this node. |
| `--type` `<type>` | – | `vm`, `lxc` | – | no | R, O, L, S | Only VMs or only containers. |
| `--vmid` `<vmid>` | – | integer from 100 up (repeatable) | – | no | R, O, L, S | Selects this guest; a nonexistent VMID is refused. |
| `--parallel` `<count>` | – | integer from 1 to 8 | `2` | no | R, O, L, S | Maximum concurrent tasks. |
| `--stop-on-error` | – | flag | `false` | no | R, O, L, S | Stop starting new guests after the first failure. |
| `--timeout` `<seconds>` | – | positive integer | `180` | no | R, O, L, S | Seconds to wait per task. |
| `--confirm-count` `<count>` | – | positive integer | – | no (required without `--dry-run`) | R, O, L, S | Exact target count in the plan. |
| `--dry-run` | – | flag | `false` | no | R, O, L, S | Shows the plan without writing. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Example

```bash
setupvibe server proxmox bulk suspend --tag web --dry-run
```

### `ansible`

Takes care of Ansible projects: machines, variables, encrypted secrets, keys, playbooks, roles and collections, checks, ready templates, connection test and diagnosis.

```bash
setupvibe linux ansible <subcommand> [options]
```

Only global options apply.

Exit codes `0`, `1`, `2`, `11`, `12`.

#### Example

```bash
setupvibe linux ansible --help
```

### `ansible project`

Registers, creates, lists, shows and removes Ansible projects.

```bash
setupvibe linux ansible project <subcommand> [options]
```

Only global options apply.

Exit codes `0`, `1`, `2`, `11`, `12`.

#### Example

```bash
setupvibe linux ansible project --help
```

### `ansible project add`

Registers the folder of a project that already exists. No file of it changes.

```bash
setupvibe linux ansible project add <folder> [--name <name>] [--dry-run] [--yes]
```

#### Positional arguments

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `folder` | – | folder | – | yes | R, M, WS, O, L, S | Folder of the project. It has to have an `ansible.cfg`, an inventory, a playbook or a role. |

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--name` `<name>` | – | text | – | no | R, M, WS, O, L, S | Name of the project: up to 32 lower-case letters, digits and hyphens. Without it, the name of the folder applies. |
| `--dry-run` | – | flag | `false` | no | R, M, WS, O, L, S | Shows the plan without changing anything. |
| `--yes` | `-y` | flag | `false` | no | R, M, WS, O, L, S | Accepted to match the other commands. Registering asks for no confirmation. |

Exit codes `0`, `1`, `2`, `3`, `6`, `11`, `12`.

#### Example

```bash
setupvibe linux ansible project add ~/infra --dry-run
```

### `ansible project init`

Creates a new project, with one inventory per environment, and registers it.

```bash
setupvibe linux ansible project init <folder> [--env <name>] [--name <name>] [--dry-run] [--yes]
```

#### Positional arguments

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `folder` | – | folder | – | yes | R, M, WS, O, L, S | Folder to create, or an existing one without these files. |

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--env` `<name>` | `-e` | text | `production` | no | R, M, WS, O, L, S | Environment to create. Repeat it to create more than one. The first becomes the default inventory of `ansible.cfg`. |
| `--name` `<name>` | – | text | – | no | R, M, WS, O, L, S | Name of the project: up to 32 lower-case letters, digits and hyphens. Without it, the name of the folder applies. |
| `--dry-run` | – | flag | `false` | no | R, M, WS, O, L, S | Shows the plan without changing anything. |
| `--yes` | `-y` | flag | `false` | no | R, M, WS, O, L, S | Confirms without asking. Needed outside a terminal. |

Exit codes `0`, `1`, `2`, `3`, `6`, `11`, `12`, `130`.

#### Example

```bash
setupvibe linux ansible project init ~/infra --dry-run
```

### `ansible project list`

Lists the registered projects, with the folder and the environments.

```bash
setupvibe linux ansible project list
```

Only global options apply.

Exit codes `0`, `1`, `2`, `3`, `11`, `12`.

#### Example

```bash
setupvibe linux ansible project list
```

### `ansible project show`

Shows what a project has: configuration, environments, playbooks, roles and requested collections.

```bash
setupvibe linux ansible project show <name>
```

#### Positional arguments

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | text | – | yes | R, M, WS, O, L, S | Name of the project, as in `ansible project list`. |

Exit codes `0`, `1`, `2`, `3`, `6`, `11`, `12`.

#### Example

```bash
setupvibe linux ansible project show infra
```

### `ansible project remove`

Takes a project out of the list. The folder and the keys stay.

```bash
setupvibe linux ansible project remove <name> [--dry-run] [--yes]
```

#### Positional arguments

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | text | – | yes | R, M, WS, O, L, S | Name of the project, as in `ansible project list`. |

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--dry-run` | – | flag | `false` | no | R, M, WS, O, L, S | Shows the plan without changing anything. |
| `--yes` | `-y` | flag | `false` | no | R, M, WS, O, L, S | Confirms without asking. Needed outside a terminal. |

Exit codes `0`, `1`, `2`, `3`, `4`, `6`, `11`, `12`, `130`.

#### Example

```bash
setupvibe linux ansible project remove infra --dry-run
```

### `ansible inventory`

Reads the inventory of an environment.

```bash
setupvibe linux ansible inventory <subcommand> [options]
```

Only global options apply.

Exit codes `0`, `1`, `2`, `11`, `12`.

#### Example

```bash
setupvibe linux ansible inventory --help
```

### `ansible inventory show`

Shows the machines, the tree of groups and the names of the secrets of an environment.

```bash
setupvibe linux ansible inventory show [project] [--project <name>] [--env <name>]
```

#### Positional arguments

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `project` | – | text | – | no | R, M, WS, O, L, S | Name of the project. Not needed when only one is registered. |

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--project` `<name>` | `-p` | text | – | no | R, M, WS, O, L, S | Project to use. Not needed when only one is registered. |
| `--env` `<name>` | `-e` | text | – | no | R, M, WS, O, L, S | Environment to use. Not needed when the project has only one. |

Exit codes `0`, `1`, `2`, `3`, `4`, `6`, `7`, `11`, `12`.

#### Example

```bash
setupvibe linux ansible inventory show
```

### `ansible host`

Shows, adds, changes and removes machines of an environment.

```bash
setupvibe linux ansible host <subcommand> [options]
```

Only global options apply.

Exit codes `0`, `1`, `2`, `11`, `12`.

#### Example

```bash
setupvibe linux ansible host --help
```

### `ansible host show`

Shows the address, the groups and the variables in use of a machine, each one with the file it comes from.

```bash
setupvibe linux ansible host show <machine> [--project <name>] [--env <name>]
```

#### Positional arguments

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `machine` | – | text | – | yes | R, M, WS, O, L, S | Name of the machine in the inventory, such as `web-01`. |

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--project` `<name>` | `-p` | text | – | no | R, M, WS, O, L, S | Project to use. Not needed when only one is registered. |
| `--env` `<name>` | `-e` | text | – | no | R, M, WS, O, L, S | Environment to use. Not needed when the project has only one. |

Exit codes `0`, `1`, `2`, `3`, `4`, `6`, `7`, `11`, `12`.

#### Example

```bash
setupvibe linux ansible host show web-01
```

### `ansible host add`

Adds a machine to the inventory file.

```bash
setupvibe linux ansible host add <machine> [--address <address>] [--user <user>] [--port <port>] [--group <group>] [--project <name>] [--env <name>] [--expect <digest>] [--dry-run] [--yes]
```

#### Positional arguments

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `machine` | – | text | – | yes | R, M, WS, O, L, S | Name of the machine in the inventory, such as `web-01`. |

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--address` `<address>` | – | IP or host name | – | no | R, M, WS, O, L, S | Address of the machine. Without it, Ansible uses its name. |
| `--user` `<user>` | – | text | – | no | R, M, WS, O, L, S | Account that enters the machine by SSH. |
| `--port` `<port>` | – | integer from 1 to 65535 | – | no | R, M, WS, O, L, S | SSH port. Without it, the SSH configuration applies, usually 22. |
| `--group` `<group>` | – | text | – | no | R, M, WS, O, L, S | Existing group that receives the machine. Repeat it to use more than one. |
| `--project` `<name>` | `-p` | text | – | no | R, M, WS, O, L, S | Project to use. Not needed when only one is registered. |
| `--env` `<name>` | `-e` | text | – | no | R, M, WS, O, L, S | Environment to use. Not needed when the project has only one. |
| `--expect` `<digest>` | – | text | – | no | R, M, WS, O, L, S | Code of the plan you read, from the `Digest` line. If the files changed since then, nothing is written. |
| `--dry-run` | – | flag | `false` | no | R, M, WS, O, L, S | Shows the plan without changing anything. |
| `--yes` | `-y` | flag | `false` | no | R, M, WS, O, L, S | Confirms without asking. Needed outside a terminal. |

Exit codes `0`, `1`, `2`, `3`, `4`, `6`, `7`, `11`, `12`, `130`.

#### Example

```bash
setupvibe linux ansible host add web-01 --address 10.0.0.11 --user deploy --group web --dry-run
```

### `ansible host set`

Changes the address, the account, the port or the groups of a machine.

```bash
setupvibe linux ansible host set <machine> [--address <address>] [--user <user>] [--port <port>] [--group <group>] [--remove-group <group>] [--project <name>] [--env <name>] [--expect <digest>] [--dry-run] [--yes]
```

#### Positional arguments

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `machine` | – | text | – | yes | R, M, WS, O, L, S | Name of the machine in the inventory, such as `web-01`. |

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--address` `<address>` | – | IP or host name | – | no | R, M, WS, O, L, S | Address of the machine. Without it, Ansible uses its name. |
| `--user` `<user>` | – | text | – | no | R, M, WS, O, L, S | Account that enters the machine by SSH. |
| `--port` `<port>` | – | integer from 1 to 65535 | – | no | R, M, WS, O, L, S | SSH port. Without it, the SSH configuration applies, usually 22. |
| `--group` `<group>` | – | text | – | no | R, M, WS, O, L, S | Group that also gets the machine. Repeat it to use more than one. |
| `--remove-group` `<group>` | – | text | – | no | R, M, WS, O, L, S | Group that the machine leaves. Repeat it to use more than one. |
| `--project` `<name>` | `-p` | text | – | no | R, M, WS, O, L, S | Project to use. Not needed when only one is registered. |
| `--env` `<name>` | `-e` | text | – | no | R, M, WS, O, L, S | Environment to use. Not needed when the project has only one. |
| `--expect` `<digest>` | – | text | – | no | R, M, WS, O, L, S | Code of the plan you read, from the `Digest` line. If the files changed since then, nothing is written. |
| `--dry-run` | – | flag | `false` | no | R, M, WS, O, L, S | Shows the plan without changing anything. |
| `--yes` | `-y` | flag | `false` | no | R, M, WS, O, L, S | Confirms without asking. Needed outside a terminal. |

Exit codes `0`, `1`, `2`, `3`, `4`, `6`, `7`, `11`, `12`, `130`.

#### Example

```bash
setupvibe linux ansible host set web-01 --address 10.0.0.15 --dry-run
```

### `ansible host remove`

Takes a machine out of every group of the inventory.

```bash
setupvibe linux ansible host remove <machine> [--project <name>] [--env <name>] [--expect <digest>] [--dry-run] [--yes]
```

#### Positional arguments

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `machine` | – | text | – | yes | R, M, WS, O, L, S | Name of the machine in the inventory, such as `web-01`. |

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--project` `<name>` | `-p` | text | – | no | R, M, WS, O, L, S | Project to use. Not needed when only one is registered. |
| `--env` `<name>` | `-e` | text | – | no | R, M, WS, O, L, S | Environment to use. Not needed when the project has only one. |
| `--expect` `<digest>` | – | text | – | no | R, M, WS, O, L, S | Code of the plan you read, from the `Digest` line. If the files changed since then, nothing is written. |
| `--dry-run` | – | flag | `false` | no | R, M, WS, O, L, S | Shows the plan without changing anything. |
| `--yes` | `-y` | flag | `false` | no | R, M, WS, O, L, S | Confirms without asking. Needed outside a terminal. |

Exit codes `0`, `1`, `2`, `3`, `4`, `6`, `7`, `11`, `12`, `130`.

#### Example

```bash
setupvibe linux ansible host remove web-02 --dry-run
```

### `ansible group`

Creates and removes groups of an environment.

```bash
setupvibe linux ansible group <subcommand> [options]
```

Only global options apply.

Exit codes `0`, `1`, `2`, `11`, `12`.

#### Example

```bash
setupvibe linux ansible group --help
```

### `ansible group add`

Creates an empty group in the inventory file.

```bash
setupvibe linux ansible group add <group> [--parent <group>] [--project <name>] [--env <name>] [--expect <digest>] [--dry-run] [--yes]
```

#### Positional arguments

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `group` | – | text | – | yes | R, M, WS, O, L, S | Name of the group: letters, digits and underscores, starting with a letter. |

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--parent` `<group>` | – | text | – | no | R, M, WS, O, L, S | Existing group that will hold the new one. |
| `--project` `<name>` | `-p` | text | – | no | R, M, WS, O, L, S | Project to use. Not needed when only one is registered. |
| `--env` `<name>` | `-e` | text | – | no | R, M, WS, O, L, S | Environment to use. Not needed when the project has only one. |
| `--expect` `<digest>` | – | text | – | no | R, M, WS, O, L, S | Code of the plan you read, from the `Digest` line. If the files changed since then, nothing is written. |
| `--dry-run` | – | flag | `false` | no | R, M, WS, O, L, S | Shows the plan without changing anything. |
| `--yes` | `-y` | flag | `false` | no | R, M, WS, O, L, S | Confirms without asking. Needed outside a terminal. |

Exit codes `0`, `1`, `2`, `3`, `4`, `6`, `7`, `11`, `12`, `130`.

#### Example

```bash
setupvibe linux ansible group add web --dry-run
```

### `ansible group remove`

Removes a group that has no machines and no other groups.

```bash
setupvibe linux ansible group remove <group> [--project <name>] [--env <name>] [--expect <digest>] [--dry-run] [--yes]
```

#### Positional arguments

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `group` | – | text | – | yes | R, M, WS, O, L, S | Name of the group: letters, digits and underscores, starting with a letter. |

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--project` `<name>` | `-p` | text | – | no | R, M, WS, O, L, S | Project to use. Not needed when only one is registered. |
| `--env` `<name>` | `-e` | text | – | no | R, M, WS, O, L, S | Environment to use. Not needed when the project has only one. |
| `--expect` `<digest>` | – | text | – | no | R, M, WS, O, L, S | Code of the plan you read, from the `Digest` line. If the files changed since then, nothing is written. |
| `--dry-run` | – | flag | `false` | no | R, M, WS, O, L, S | Shows the plan without changing anything. |
| `--yes` | `-y` | flag | `false` | no | R, M, WS, O, L, S | Confirms without asking. Needed outside a terminal. |

Exit codes `0`, `1`, `2`, `3`, `4`, `6`, `7`, `11`, `12`, `130`.

#### Example

```bash
setupvibe linux ansible group remove web --dry-run
```

### `ansible var`

Sets and removes open variables of an environment, a group or a machine.

```bash
setupvibe linux ansible var <subcommand> [options]
```

Only global options apply.

Exit codes `0`, `1`, `2`, `11`, `12`.

#### Example

```bash
setupvibe linux ansible var --help
```

### `ansible var set`

Sets an open variable, in the file where it already is or in `group_vars` and `host_vars`.

```bash
setupvibe linux ansible var set <name> [value] [--value <value>] [--value-stdin] [--group <group>] [--host <machine>] [--project <name>] [--env <name>] [--expect <digest>] [--dry-run] [--yes]
```

#### Positional arguments

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | text | – | yes | R, M, WS, O, L, S | Name of the variable: letters, digits and underscores. |
| `value` | – | text | – | no | R, M, WS, O, L, S | Value. If it starts with a hyphen, it goes after `--`, with the options before it. |

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--value` `<value>` | – | text | – | no | R, M, WS, O, L, S | The value, in the place of the argument. Write `--value=<value>` when it starts with a hyphen. |
| `--value-stdin` | – | flag | `false` | no | R, M, WS, O, L, S | Reads the value from the standard input. A single line loses its final break. |
| `--group` `<group>` | – | text | – | no | R, M, WS, O, L, S | Group that owns the variable. Without `--group` and `--host`, it applies to every machine of the environment. |
| `--host` `<machine>` | – | text | – | no | R, M, WS, O, L, S | Machine that owns the variable. It does not go with `--group`. |
| `--project` `<name>` | `-p` | text | – | no | R, M, WS, O, L, S | Project to use. Not needed when only one is registered. |
| `--env` `<name>` | `-e` | text | – | no | R, M, WS, O, L, S | Environment to use. Not needed when the project has only one. |
| `--expect` `<digest>` | – | text | – | no | R, M, WS, O, L, S | Code of the plan you read, from the `Digest` line. If the files changed since then, nothing is written. |
| `--dry-run` | – | flag | `false` | no | R, M, WS, O, L, S | Shows the plan without changing anything. |
| `--yes` | `-y` | flag | `false` | no | R, M, WS, O, L, S | Confirms without asking. Needed outside a terminal. |

Exit codes `0`, `1`, `2`, `3`, `4`, `6`, `7`, `11`, `12`, `130`.

#### Example

```bash
setupvibe linux ansible var set http_port 8080 --group web --dry-run
```

### `ansible var remove`

Removes an open variable from an environment, a group or a machine.

```bash
setupvibe linux ansible var remove <name> [--group <group>] [--host <machine>] [--project <name>] [--env <name>] [--expect <digest>] [--dry-run] [--yes]
```

#### Positional arguments

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | text | – | yes | R, M, WS, O, L, S | Name of the variable. |

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--group` `<group>` | – | text | – | no | R, M, WS, O, L, S | Group that owns the variable. Without `--group` and `--host`, it applies to every machine of the environment. |
| `--host` `<machine>` | – | text | – | no | R, M, WS, O, L, S | Machine that owns the variable. It does not go with `--group`. |
| `--project` `<name>` | `-p` | text | – | no | R, M, WS, O, L, S | Project to use. Not needed when only one is registered. |
| `--env` `<name>` | `-e` | text | – | no | R, M, WS, O, L, S | Environment to use. Not needed when the project has only one. |
| `--expect` `<digest>` | – | text | – | no | R, M, WS, O, L, S | Code of the plan you read, from the `Digest` line. If the files changed since then, nothing is written. |
| `--dry-run` | – | flag | `false` | no | R, M, WS, O, L, S | Shows the plan without changing anything. |
| `--yes` | `-y` | flag | `false` | no | R, M, WS, O, L, S | Confirms without asking. Needed outside a terminal. |

Exit codes `0`, `1`, `2`, `3`, `4`, `6`, `7`, `11`, `12`, `130`.

#### Example

```bash
setupvibe linux ansible var remove http_port --group web --dry-run
```

### `ansible secret`

Creates, changes, lists, removes, finds and encrypts the secrets of an environment.

```bash
setupvibe linux ansible secret <subcommand> [options]
```

Only global options apply.

Exit codes `0`, `1`, `2`, `11`, `12`.

#### Example

```bash
setupvibe linux ansible secret --help
```

### `ansible secret list`

Lists the secrets of an environment, without the values.

```bash
setupvibe linux ansible secret list [--group <group>] [--host <machine>] [--project <name>] [--env <name>]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--group` `<group>` | – | text | – | no | R, M, WS, O, L, S | Group that owns the secret. Without `--group` and `--host`, it applies to every machine of the environment. |
| `--host` `<machine>` | – | text | – | no | R, M, WS, O, L, S | Machine that owns the secret. It does not go with `--group`. |
| `--project` `<name>` | `-p` | text | – | no | R, M, WS, O, L, S | Project to use. Not needed when only one is registered. |
| `--env` `<name>` | `-e` | text | – | no | R, M, WS, O, L, S | Environment to use. Not needed when the project has only one. |

Exit codes `0`, `1`, `2`, `3`, `4`, `6`, `7`, `11`, `12`.

#### Example

```bash
setupvibe linux ansible secret list
```

### `ansible secret show`

Shows the open value of a secret, only in a terminal and with `--reveal`.

```bash
setupvibe linux ansible secret show [name] [--reveal] [--as <use>] [--group <group>] [--host <machine>] [--project <name>] [--env <name>]
```

#### Positional arguments

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | text | – | no | R, M, WS, O, L, S | Name of the secret, such as `db_password`. Not needed with `--as`. |

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--reveal` | – | flag | `false` | yes | R, M, WS, O, L, S | Confirms that the value may appear on the screen. |
| `--as` `<use>` | – | `become`, `ssh` | – | no | R, M, WS, O, L, S | Takes the place of the name: `become` is the sudo password, and `ssh`, the one of the login. |
| `--group` `<group>` | – | text | – | no | R, M, WS, O, L, S | Group that owns the secret. Without `--group` and `--host`, it applies to every machine of the environment. |
| `--host` `<machine>` | – | text | – | no | R, M, WS, O, L, S | Machine that owns the secret. It does not go with `--group`. |
| `--project` `<name>` | `-p` | text | – | no | R, M, WS, O, L, S | Project to use. Not needed when only one is registered. |
| `--env` `<name>` | `-e` | text | – | no | R, M, WS, O, L, S | Environment to use. Not needed when the project has only one. |

Exit codes `0`, `1`, `2`, `3`, `4`, `6`, `7`, `11`, `12`.

#### Example

```bash
setupvibe linux ansible secret show db_password --reveal
```

### `ansible secret set`

Creates a secret or changes its value, encrypted with the key of the environment.

```bash
setupvibe linux ansible secret set [name] [value] [--value-stdin] [--as <use>] [--group <group>] [--host <machine>] [--project <name>] [--env <name>] [--expect <digest>] [--dry-run] [--yes]
```

#### Positional arguments

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | text | – | no | R, M, WS, O, L, S | Name of the secret, such as `db_password`. Not needed with `--as`. |
| `value` | – | text | – | no | R, M, WS, O, L, S | Always refused, because other programs would see the password. It exists to explain the right way. |

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--value-stdin` | – | flag | `false` | no | R, M, WS, O, L, S | Reads the value from the standard input. A single line loses its final break, and a text with several keeps them all. |
| `--as` `<use>` | – | `become`, `ssh` | – | no | R, M, WS, O, L, S | Takes the place of the name: `become` is the sudo password, and `ssh`, the one of the login. |
| `--group` `<group>` | – | text | – | no | R, M, WS, O, L, S | Group that owns the secret. Without `--group` and `--host`, it applies to every machine of the environment. |
| `--host` `<machine>` | – | text | – | no | R, M, WS, O, L, S | Machine that owns the secret. It does not go with `--group`. |
| `--project` `<name>` | `-p` | text | – | no | R, M, WS, O, L, S | Project to use. Not needed when only one is registered. |
| `--env` `<name>` | `-e` | text | – | no | R, M, WS, O, L, S | Environment to use. Not needed when the project has only one. |
| `--expect` `<digest>` | – | text | – | no | R, M, WS, O, L, S | Code of the plan you read, from the `Digest` line. If the files changed since then, nothing is written. |
| `--dry-run` | – | flag | `false` | no | R, M, WS, O, L, S | Shows the plan without changing anything. |
| `--yes` | `-y` | flag | `false` | no | R, M, WS, O, L, S | Confirms without asking. Needed outside a terminal. |

Exit codes `0`, `1`, `2`, `3`, `4`, `6`, `7`, `11`, `12`, `130`.

#### Example

```bash
setupvibe linux ansible secret set db_password
```

### `ansible secret generate`

Creates a secret with a random value, saved without being shown.

```bash
setupvibe linux ansible secret generate [name] [--length <number>] [--replace] [--as <use>] [--group <group>] [--host <machine>] [--project <name>] [--env <name>] [--expect <digest>] [--dry-run] [--yes]
```

#### Positional arguments

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | text | – | no | R, M, WS, O, L, S | Name of the secret, such as `db_password`. Not needed with `--as`. |

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--length` `<number>` | – | integer from 12 to 512 | `32` | no | R, M, WS, O, L, S | How many letters and digits. |
| `--replace` | – | flag | `false` | no | R, M, WS, O, L, S | Changes the value of a secret that already exists. |
| `--as` `<use>` | – | `become`, `ssh` | – | no | R, M, WS, O, L, S | Takes the place of the name: `become` is the sudo password, and `ssh`, the one of the login. |
| `--group` `<group>` | – | text | – | no | R, M, WS, O, L, S | Group that owns the secret. Without `--group` and `--host`, it applies to every machine of the environment. |
| `--host` `<machine>` | – | text | – | no | R, M, WS, O, L, S | Machine that owns the secret. It does not go with `--group`. |
| `--project` `<name>` | `-p` | text | – | no | R, M, WS, O, L, S | Project to use. Not needed when only one is registered. |
| `--env` `<name>` | `-e` | text | – | no | R, M, WS, O, L, S | Environment to use. Not needed when the project has only one. |
| `--expect` `<digest>` | – | text | – | no | R, M, WS, O, L, S | Code of the plan you read, from the `Digest` line. If the files changed since then, nothing is written. |
| `--dry-run` | – | flag | `false` | no | R, M, WS, O, L, S | Shows the plan without changing anything. |
| `--yes` | `-y` | flag | `false` | no | R, M, WS, O, L, S | Confirms without asking. Needed outside a terminal. |

Exit codes `0`, `1`, `2`, `3`, `4`, `6`, `7`, `11`, `12`, `130`.

#### Example

```bash
setupvibe linux ansible secret generate db_password --dry-run
```

### `ansible secret remove`

Removes a secret and the variable that cites it.

```bash
setupvibe linux ansible secret remove [name] [--allow-in-use] [--as <use>] [--group <group>] [--host <machine>] [--project <name>] [--env <name>] [--expect <digest>] [--dry-run] [--yes]
```

#### Positional arguments

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | text | – | no | R, M, WS, O, L, S | Name of the secret, such as `db_password`. Not needed with `--as`. |

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--allow-in-use` | – | flag | `false` | no | R, M, WS, O, L, S | Removes it even with places that still use it. They stop working. |
| `--as` `<use>` | – | `become`, `ssh` | – | no | R, M, WS, O, L, S | Takes the place of the name: `become` is the sudo password, and `ssh`, the one of the login. |
| `--group` `<group>` | – | text | – | no | R, M, WS, O, L, S | Group that owns the secret. Without `--group` and `--host`, it applies to every machine of the environment. |
| `--host` `<machine>` | – | text | – | no | R, M, WS, O, L, S | Machine that owns the secret. It does not go with `--group`. |
| `--project` `<name>` | `-p` | text | – | no | R, M, WS, O, L, S | Project to use. Not needed when only one is registered. |
| `--env` `<name>` | `-e` | text | – | no | R, M, WS, O, L, S | Environment to use. Not needed when the project has only one. |
| `--expect` `<digest>` | – | text | – | no | R, M, WS, O, L, S | Code of the plan you read, from the `Digest` line. If the files changed since then, nothing is written. |
| `--dry-run` | – | flag | `false` | no | R, M, WS, O, L, S | Shows the plan without changing anything. |
| `--yes` | `-y` | flag | `false` | no | R, M, WS, O, L, S | Confirms without asking. Needed outside a terminal. |

Exit codes `0`, `1`, `2`, `3`, `4`, `6`, `7`, `11`, `12`, `130`.

#### Example

```bash
setupvibe linux ansible secret remove db_password --dry-run
```

### `ansible secret scan`

Looks for passwords, tokens and private keys in open text in the files of a project.

```bash
setupvibe linux ansible secret scan [project] [--project <name>]
```

#### Positional arguments

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `project` | – | text | – | no | R, M, WS, O, L, S | Name of the project. Not needed when only one is registered. |

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--project` `<name>` | `-p` | text | – | no | R, M, WS, O, L, S | Project to use. Not needed when only one is registered. |

Exit codes `0`, `1`, `2`, `3`, `4`, `6`, `7`, `11`, `12`.

#### Example

```bash
setupvibe linux ansible secret scan
```

### `ansible secret protect`

Moves an open value to the encrypted file of the environment and leaves the reference in its place.

```bash
setupvibe linux ansible secret protect <name> --file <path> [--line <number>] [--to <name>] [--group <group>] [--host <machine>] [--project <name>] [--env <name>] [--expect <digest>] [--dry-run] [--yes]
```

#### Positional arguments

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | text | – | yes | R, M, WS, O, L, S | Name of the variable in the file, as `ansible secret scan` shows it. |

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--file` `<path>` | – | path | – | yes | R, M, WS, O, L, S | File with the open value, from the folder of the project or of the environment. |
| `--line` `<number>` | – | line number | – | no | R, M, WS, O, L, S | Line of the name, when it appears more than once in the file. |
| `--to` `<name>` | – | text | – | no | R, M, WS, O, L, S | Name for the secret. Without it, the one of the variable applies. |
| `--group` `<group>` | – | text | – | no | R, M, WS, O, L, S | Group that receives the secret, when the file belongs to no group or machine, such as the one of a role. |
| `--host` `<machine>` | – | text | – | no | R, M, WS, O, L, S | Machine that receives the secret, in the same case. It does not go with `--group`. |
| `--project` `<name>` | `-p` | text | – | no | R, M, WS, O, L, S | Project to use. Not needed when only one is registered. |
| `--env` `<name>` | `-e` | text | – | no | R, M, WS, O, L, S | Environment to use. Not needed when the project has only one. |
| `--expect` `<digest>` | – | text | – | no | R, M, WS, O, L, S | Code of the plan you read, from the `Digest` line. If the files changed since then, nothing is written. |
| `--dry-run` | – | flag | `false` | no | R, M, WS, O, L, S | Shows the plan without changing anything. |
| `--yes` | `-y` | flag | `false` | no | R, M, WS, O, L, S | Confirms without asking. Needed outside a terminal. |

Exit codes `0`, `1`, `2`, `3`, `4`, `6`, `7`, `11`, `12`, `130`.

#### Example

```bash
setupvibe linux ansible secret protect smtp_password --file inventory/production/group_vars/web/vars.yml --dry-run
```

### `ansible playbook`

Lists, inspects, checks syntax, simulates, runs, retries and cancels Ansible playbooks of the project.

```bash
setupvibe linux ansible playbook <subcommand> [options]
```

Subcommands: `list`, `show`, `syntax`, `simulate`, `run`, `retry` and `cancel`.

Exit codes `0`, `1`, `2`, `11`, `12`.

#### Example

```bash
setupvibe linux ansible playbook --help
```

### `ansible playbook list`

Lists playbooks of the project with plays and targets, reading only the YAML files.

```bash
setupvibe linux ansible playbook list [project] [--project <name>]
```

#### Positional arguments

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `project` | – | text | – | no | R, M, WS, O, L, S | Name of the project. Not needed when only one is registered. |

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--project` `<name>` | `-p` | text | – | no | R, M, WS, O, L, S | Project to use. Not needed when only one is registered. |

Exit codes `0`, `1`, `2`, `3`, `6`, `11`, `12`.

#### Example

```bash
setupvibe linux ansible playbook list --project infra
```

### `ansible playbook show`

Shows reached machines, tasks in order and tags of a playbook without connecting.

```bash
setupvibe linux ansible playbook show <file> [--project <name>] [--env <name>]
```

#### Positional arguments

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `file` | – | path | – | yes | R, M, WS, O, L, S | Playbook file path inside the project. |

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--project` `<name>` | `-p` | text | – | no | R, M, WS, O, L, S | Project to use. Not needed when only one is registered. |
| `--env` `<name>` | `-e`, `--environment` | text | – | no | R, M, WS, O, L, S | Environment to use. Not needed when the project has only one. |

Exit codes `0`, `1`, `2`, `3`, `4`, `6`, `7`, `11`, `12`.

#### Example

```bash
setupvibe linux ansible playbook show playbooks/site.yml --project infra --environment production
```

### `ansible playbook syntax`

Checks playbook syntax without connecting to any machine.

```bash
setupvibe linux ansible playbook syntax <file> [--project <name>] [--env <name>]
```

#### Positional arguments

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `file` | – | path | – | yes | R, M, WS, O, L, S | Playbook file path inside the project. |

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--project` `<name>` | `-p` | text | – | no | R, M, WS, O, L, S | Project to use. Not needed when only one is registered. |
| `--env` `<name>` | `-e`, `--environment` | text | – | no | R, M, WS, O, L, S | Environment to use. Not needed when the project has only one. |

Exit codes `0`, `1`, `2`, `3`, `4`, `6`, `7`, `11`, `12`.

#### Example

```bash
setupvibe linux ansible playbook syntax playbooks/site.yml --project infra
```

### `ansible playbook simulate`

Simulates a playbook in `--check --diff` mode and shows per machine what would change.

```bash
setupvibe linux ansible playbook simulate <file> [--project <name>] [--env <name>] [--limit <pattern>] [--tag <tag>] [--skip-tag <tag>] [--var <name=value>] [--start-at <task>] [--timeout <seconds>] [--dry-run] [--yes]
```

#### Positional arguments

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `file` | – | path | – | yes | R, M, WS, O, L, S | Playbook file path inside the project. |

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--project` `<name>` | `-p` | text | – | no | R, M, WS, O, L, S | Project to use. Not needed when only one is registered. |
| `--env` `<name>` | `-e`, `--environment` | text | – | no | R, M, WS, O, L, S | Environment to use. Not needed when the project has only one. |
| `--limit` `<pattern>` | `-l` | machines or groups | – | no | R, M, WS, O, L, S | Targets only these machines or groups. |
| `--tag` `<tag>` | `-t` | text | – | no | R, M, WS, O, L, S | Runs only tasks with this tag; repeat for more than one. |
| `--skip-tag` `<tag>` | – | text | – | no | R, M, WS, O, L, S | Skips tasks with this tag; repeat for more than one. |
| `--var` `<name=value>` | – | `name=value` | – | no | R, M, WS, O, L, S | Extra variable as JSON; refuses secrets. |
| `--start-at` `<task>` | – | text | – | no | R, M, WS, O, L, S | Starts at the task with this exact name. |
| `--timeout` `<seconds>` | – | integer 1 to 86400 | `3600` | no | R, M, WS, O, L, S | Timeout in seconds. |
| `--dry-run` | – | flag | `false` | no | R, M, WS, O, L, S | Shows the plan without connecting. |
| `--yes` | `-y` | flag | `false` | no | R, M, WS, O, L, S | Confirms without asking when a task disables `check_mode`. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Example

```bash
setupvibe linux ansible playbook simulate playbooks/site.yml --dry-run
```

### `ansible playbook run`

Runs a playbook with live per-machine progress and history.

```bash
setupvibe linux ansible playbook run <file> [--diff] [--project <name>] [--env <name>] [--limit <pattern>] [--tag <tag>] [--skip-tag <tag>] [--var <name=value>] [--start-at <task>] [--timeout <seconds>] [--dry-run] [--yes]
```

#### Positional arguments

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `file` | – | path | – | yes | R, M, WS, O, L, S | Playbook file path inside the project. |

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--diff` | – | flag | `false` | no | R, M, WS, O, L, S | Shows file differences during execution. |
| `--project` `<name>` | `-p` | text | – | no | R, M, WS, O, L, S | Project to use. Not needed when only one is registered. |
| `--env` `<name>` | `-e`, `--environment` | text | – | no | R, M, WS, O, L, S | Environment to use. Not needed when the project has only one. |
| `--limit` `<pattern>` | `-l` | machines or groups | – | no | R, M, WS, O, L, S | Targets only these machines or groups. |
| `--tag` `<tag>` | `-t` | text | – | no | R, M, WS, O, L, S | Runs only tasks with this tag; repeat for more than one. |
| `--skip-tag` `<tag>` | – | text | – | no | R, M, WS, O, L, S | Skips tasks with this tag; repeat for more than one. |
| `--var` `<name=value>` | – | `name=value` | – | no | R, M, WS, O, L, S | Extra variable as JSON; refuses secrets. |
| `--start-at` `<task>` | – | text | – | no | R, M, WS, O, L, S | Starts at the task with this exact name. |
| `--timeout` `<seconds>` | – | integer 1 to 86400 | `3600` | no | R, M, WS, O, L, S | Timeout in seconds. |
| `--dry-run` | – | flag | `false` | no | R, M, WS, O, L, S | Shows the plan without connecting or applying anything. |
| `--yes` | `-y` | flag | `false` | no | R, M, WS, O, L, S | Confirms without asking. Needed outside a terminal. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Example

```bash
setupvibe linux ansible playbook run playbooks/site.yml --dry-run
```

### `ansible playbook retry`

Re-runs a previous playbook execution only on the machines that failed or were unreachable.

```bash
setupvibe linux ansible playbook retry <execution> [--timeout <seconds>] [--dry-run] [--yes]
```

#### Positional arguments

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `execution` | – | identifier | – | yes | R, M, WS, O, L, S | Identifier from `ansible history list`. |

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--timeout` `<seconds>` | – | integer 1 to 86400 | `3600` | no | R, M, WS, O, L, S | New timeout in seconds. |
| `--dry-run` | – | flag | `false` | no | R, M, WS, O, L, S | Shows the plan without connecting. |
| `--yes` | `-y` | flag | `false` | no | R, M, WS, O, L, S | Confirms without asking. Needed outside a terminal. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Example

```bash
setupvibe linux ansible playbook retry 0194b1a2-0000-7000-8000-000000000001 --dry-run
```

### `ansible playbook cancel`

Cancels a running Ansible execution on this machine.

```bash
setupvibe linux ansible playbook cancel <execution>
```

#### Positional arguments

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `execution` | – | identifier | – | yes | R, M, WS, O, L, S | Identifier from `ansible history list`. |

Exit codes `0`, `1`, `2`, `3`, `6`, `11`, `12`.

#### Example

```bash
setupvibe linux ansible playbook cancel 0194b1a2-0000-7000-8000-000000000001
```

### `ansible adhoc`

Runs an Ansible ad-hoc module on a host pattern with plan, confirmation and history.

```bash
setupvibe linux ansible adhoc <target> [--module <module>] [--args <args>] [--project <name>] [--env <name>] [--timeout <seconds>] [--dry-run] [--yes]
```

#### Positional arguments

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `target` | – | machines or groups | – | yes | R, M, WS, O, L, S | Target pattern, such as `all`, `web` or `web-01`. |

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--module` `<module>` | `-m` | text | `command` | no | R, M, WS, O, L, S | Ansible module to run. |
| `--args` `<args>` | `-a` | text | – | no | R, M, WS, O, L, S | Arguments passed to the module. Refuses secrets. |
| `--project` `<name>` | `-p` | text | – | no | R, M, WS, O, L, S | Project to use. Not needed when only one is registered. |
| `--env` `<name>` | `-e`, `--environment` | text | – | no | R, M, WS, O, L, S | Environment to use. Not needed when the project has only one. |
| `--timeout` `<seconds>` | – | integer 1 to 86400 | `3600` | no | R, M, WS, O, L, S | Timeout in seconds. |
| `--dry-run` | – | flag | `false` | no | R, M, WS, O, L, S | Shows the plan without connecting. |
| `--yes` | `-y` | flag | `false` | no | R, M, WS, O, L, S | Confirms without asking. Needed outside a terminal. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Example

```bash
setupvibe linux ansible adhoc web --args uptime --dry-run
```

### `ansible history`

Lists and inspects stored Ansible executions.

```bash
setupvibe linux ansible history <subcommand> [options]
```

Subcommands: `list` and `show`.

Exit codes `0`, `1`, `2`, `11`, `12`.

#### Example

```bash
setupvibe linux ansible history --help
```

### `ansible history list`

Lists stored Ansible executions, newest first.

```bash
setupvibe linux ansible history list [--project <name>] [--status <status>] [--limit <number>]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--project` `<name>` | `-p` | text | – | no | R, M, WS, O, L, S | Filters by project. |
| `--status` `<status>` | – | `running`, `succeeded`, `failed`, `cancelled`, `timed_out`, `interrupted` | – | no | R, M, WS, O, L, S | Filters by execution status. |
| `--limit` `<number>` | – | integer 1 to 200 | `50` | no | R, M, WS, O, L, S | Maximum number of executions shown. |

Exit codes `0`, `1`, `2`, `3`, `11`, `12`.

#### Example

```bash
setupvibe linux ansible history list --project infra --status failed
```

### `ansible history show`

Shows details, per-machine totals and masked events of one execution from history.

```bash
setupvibe linux ansible history show <execution>
```

#### Positional arguments

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `execution` | – | identifier | – | yes | R, M, WS, O, L, S | Identifier from `ansible history list`. |

Exit codes `0`, `1`, `2`, `3`, `6`, `11`, `12`.

#### Example

```bash
setupvibe linux ansible history show 0194b1a2-0000-7000-8000-000000000001
```

### `ansible galaxy`

Lists, installs, upgrades and removes the roles and collections of a project, through Ansible Galaxy.

```bash
setupvibe linux ansible galaxy <subcommand> [options]
```

Only global options apply.

Exit codes `0`, `1`, `2`, `11`, `12`.

#### Example

```bash
setupvibe linux ansible galaxy --help
```

### `ansible galaxy list`

Shows the roles and collections that Ansible finds from the project, with version, folder and origin, and what `requirements.yml` asks for and is still missing.

```bash
setupvibe linux ansible galaxy list [project] [--project <name>]
```

#### Positional arguments

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `project` | – | text | – | no | R, M, WS, O, L, S | Name of the project. Not needed when only one is registered. |

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--project` `<name>` | `-p` | text | – | no | R, M, WS, O, L, S | Project to use. Not needed when only one is registered. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`.

#### Example

```bash
setupvibe linux ansible galaxy list infra
```

### `ansible galaxy install`

Installs the roles and collections that `requirements.yml` asks for and are still missing.

```bash
setupvibe linux ansible galaxy install [--project <name>] [--expect <digest>] [--dry-run] [--yes]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--project` `<name>` | `-p` | text | – | no | R, M, WS, O, L, S | Project to use. Not needed when only one is registered. |
| `--expect` `<digest>` | – | text | – | no | R, M, WS, O, L, S | Code of the plan you read, from the `Digest` line. If something changed since then, nothing is done. |
| `--dry-run` | – | flag | `false` | no | R, M, WS, O, L, S | Shows the plan without changing anything. |
| `--yes` | `-y` | flag | `false` | no | R, M, WS, O, L, S | Confirms without asking. Needed outside a terminal. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Example

```bash
setupvibe linux ansible galaxy install --project infra --dry-run
```

### `ansible galaxy upgrade`

Brings what `requirements.yml` asks for to the newest version the file allows.

```bash
setupvibe linux ansible galaxy upgrade [--project <name>] [--expect <digest>] [--dry-run] [--yes]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--project` `<name>` | `-p` | text | – | no | R, M, WS, O, L, S | Project to use. Not needed when only one is registered. |
| `--expect` `<digest>` | – | text | – | no | R, M, WS, O, L, S | Code of the plan you read, from the `Digest` line. If something changed since then, nothing is done. |
| `--dry-run` | – | flag | `false` | no | R, M, WS, O, L, S | Shows the plan without changing anything. |
| `--yes` | `-y` | flag | `false` | no | R, M, WS, O, L, S | Confirms without asking. Needed outside a terminal. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Example

```bash
setupvibe linux ansible galaxy upgrade --project infra --dry-run
```

### `ansible galaxy remove`

Deletes the folder of an installed role or collection. `requirements.yml` stays as it is.

```bash
setupvibe linux ansible galaxy remove <name> --kind <kind> [--folder <folder>] [--project <name>] [--expect <digest>] [--dry-run] [--yes]
```

#### Positional arguments

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | text | – | yes | R, M, WS, O, L, S | Name of the role or collection, as shown by `ansible galaxy list`. |

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--kind` `<kind>` | – | `role` or `collection` | – | yes | R, M, WS, O, L, S | Says whether the name is of a role or of a collection. |
| `--folder` `<folder>` | – | folder | – | no | R, M, WS, O, L, S | Folder that holds the item, from the `FOLDER` column. Needed when it is in more than one. |
| `--project` `<name>` | `-p` | text | – | no | R, M, WS, O, L, S | Project to use. Not needed when only one is registered. |
| `--expect` `<digest>` | – | text | – | no | R, M, WS, O, L, S | Code of the plan you read, from the `Digest` line. If something changed since then, nothing is done. |
| `--dry-run` | – | flag | `false` | no | R, M, WS, O, L, S | Shows the plan without changing anything. |
| `--yes` | `-y` | flag | `false` | no | R, M, WS, O, L, S | Confirms without asking. Needed outside a terminal. |

Exit codes `0`, `1`, `2`, `3`, `4`, `6`, `7`, `11`, `12`, `130`.

#### Example

```bash
setupvibe linux ansible galaxy remove community.docker --kind collection --dry-run
```

### `ansible module`

Finds the modules that a project can use and shows the options of each one.

```bash
setupvibe linux ansible module <subcommand> [options]
```

Only global options apply.

Exit codes `0`, `1`, `2`, `11`, `12`.

#### Example

```bash
setupvibe linux ansible module --help
```

### `ansible module list`

Lists the modules of Ansible and of the installed collections, with a summary of each one, in pages.

```bash
setupvibe linux ansible module list [project] [--search <text>] [--page <number>] [--limit <number>] [--project <name>]
```

#### Positional arguments

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `project` | – | text | – | no | R, M, WS, O, L, S | Name of the project. Not needed when only one is registered. |

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--search` `<text>` | – | text | – | no | R, M, WS, O, L, S | Words of the name or of the summary, in any order. The closest name comes first. |
| `--page` `<number>` | – | integer from 1 | `1` | no | R, M, WS, O, L, S | Page to show. |
| `--limit` `<number>` | – | integer from 1 to 200 | `50` | no | R, M, WS, O, L, S | Modules in a page. |
| `--project` `<name>` | `-p` | text | – | no | R, M, WS, O, L, S | Project to use. Not needed when only one is registered. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`.

#### Example

```bash
setupvibe linux ansible module list --search firewall
```

### `ansible module show`

Shows the options of a module, with type, default, accepted values and examples ready to copy.

```bash
setupvibe linux ansible module show <module> [--project <name>]
```

#### Positional arguments

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `module` | – | text | – | yes | R, M, WS, O, L, S | Full name, such as `community.general.ufw`. |

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--project` `<name>` | `-p` | text | – | no | R, M, WS, O, L, S | Project to use. Not needed when only one is registered. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`.

#### Example

```bash
setupvibe linux ansible module show ansible.builtin.user
```

### `ansible lint`

Checks the files of a project with `ansible-lint` and corrects what has an automatic correction.

```bash
setupvibe linux ansible lint <subcommand> [options]
```

Only global options apply.

Exit codes `0`, `1`, `2`, `11`, `12`.

#### Example

```bash
setupvibe linux ansible lint --help
```

### `ansible lint run`

Checks the files of a project, without the network and without writing anything in it.

```bash
setupvibe linux ansible lint run [--strict] [--project <name>]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--strict` | – | flag | `false` | no | R, M, WS, O, L, S | Ends with 1 when the project does not pass. Useful in a script or in CI. |
| `--project` `<name>` | `-p` | text | – | no | R, M, WS, O, L, S | Project to use. Not needed when only one is registered. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Example

```bash
setupvibe linux ansible lint run --project infra
```

### `ansible lint fix`

Corrects the files of a project, after showing the difference of each one.

```bash
setupvibe linux ansible lint fix [--rule <rule>] [--project <name>] [--expect <digest>] [--dry-run] [--yes]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--rule` `<rule>` | – | `command-instead-of-shell`, `deprecated-local-action`, `fqcn`, `jinja`, `key-order`, `name`, `no-free-form`, `no-jinja-when`, `no-log-password`, `partial-become` or `yaml` | all | no | R, M, WS, O, L, S | Rule to correct. Repeat it or separate with commas for more than one. |
| `--project` `<name>` | `-p` | text | – | no | R, M, WS, O, L, S | Project to use. Not needed when only one is registered. |
| `--expect` `<digest>` | – | text | – | no | R, M, WS, O, L, S | Code of the plan you read, from the `Digest` line. If something changed since then, nothing is done. |
| `--dry-run` | – | flag | `false` | no | R, M, WS, O, L, S | Shows the plan without changing anything. |
| `--yes` | `-y` | flag | `false` | no | R, M, WS, O, L, S | Confirms without asking. Needed outside a terminal. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`, `130`.

#### Example

```bash
setupvibe linux ansible lint fix --project infra --dry-run
```

### `ansible template`

Creates ready playbooks for common tasks of a server.

```bash
setupvibe linux ansible template <subcommand> [options]
```

Only global options apply.

Exit codes `0`, `1`, `2`, `11`, `12`.

#### Example

```bash
setupvibe linux ansible template --help
```

### `ansible template list`

Lists the playbook templates, with what each one does.

```bash
setupvibe linux ansible template list
```

Only global options apply.

Exit codes `0`, `1`, `2`, `3`, `11`, `12`.

#### Example

```bash
setupvibe linux ansible template list
```

### `ansible template show`

Shows the variables, secrets, tasks and warnings of a template.

```bash
setupvibe linux ansible template show <template>
```

#### Positional arguments

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `template` | – | text | – | yes | R, M, WS, O, L, S | Id of the template, as shown by `ansible template list`. |

Exit codes `0`, `1`, `2`, `6`, `11`, `12`.

#### Example

```bash
setupvibe linux ansible template show vps-setup
```

### `ansible template apply`

Writes the playbook of a template in the project. Nothing runs on the machines.

```bash
setupvibe linux ansible template apply <template> [--hosts <name>] [--var <name=value>] [--file <file>] [--project <name>] [--env <name>] [--expect <digest>] [--dry-run] [--yes]
```

#### Positional arguments

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `template` | – | text | – | yes | R, M, WS, O, L, S | Id of the template, as shown by `ansible template list`. |

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--hosts` `<name>` | – | group or machine | the only group | no | R, M, WS, O, L, S | Group or machine of the playbook. Not needed when the environment has only one group. `all` reaches every machine and has to be asked for. |
| `--var` `<name=value>` | – | `name=value` | – | no | R, M, WS, O, L, S | Variable of the template. A list goes as JSON, such as `[80,443]`. Repeat for more than one. Secrets are refused. |
| `--file` `<file>` | – | text | the id of the template | no | R, M, WS, O, L, S | Name of the playbook inside `playbooks/`, such as `web.yml`. |
| `--project` `<name>` | `-p` | text | – | no | R, M, WS, O, L, S | Project to use. Not needed when only one is registered. |
| `--env` `<name>` | `-e`, `--environment` | text | – | no | R, M, WS, O, L, S | Environment to use. Not needed when the project has only one. |
| `--expect` `<digest>` | – | text | – | no | R, M, WS, O, L, S | Code of the plan you read, from the `Digest` line. If something changed since then, nothing is done. |
| `--dry-run` | – | flag | `false` | no | R, M, WS, O, L, S | Shows the plan without changing anything. |
| `--yes` | `-y` | flag | `false` | no | R, M, WS, O, L, S | Confirms without asking. Needed outside a terminal. |

Exit codes `0`, `1`, `2`, `3`, `4`, `6`, `7`, `11`, `12`, `130`.

#### Example

```bash
setupvibe linux ansible template apply server-check --hosts web --dry-run
```

### `ansible ping`

Tests the connection with the machines and tells the reason of each failure.

```bash
setupvibe linux ansible ping [--limit <pattern>] [--project <name>] [--env <name>]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--limit` `<pattern>` | `-l` | machines or groups | – | no | R, M, WS, O, L, S | Tests only these machines or groups, such as `web` or `web:!web-02`. |
| `--project` `<name>` | `-p` | text | – | no | R, M, WS, O, L, S | Project to use. Not needed when only one is registered. |
| `--env` `<name>` | `-e` | text | – | no | R, M, WS, O, L, S | Environment to use. Not needed when the project has only one. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`.

#### Example

```bash
setupvibe linux ansible ping
```

### `ansible facts`

Reads the system, the processor, the memory, the disks, the addresses and the Python of a machine.

```bash
setupvibe linux ansible facts <machine> [--project <name>] [--env <name>]
```

#### Positional arguments

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `machine` | – | text | – | yes | R, M, WS, O, L, S | Name of the machine in the inventory, such as `web-01`. |

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--project` `<name>` | `-p` | text | – | no | R, M, WS, O, L, S | Project to use. Not needed when only one is registered. |
| `--env` `<name>` | `-e` | text | – | no | R, M, WS, O, L, S | Environment to use. Not needed when the project has only one. |

Exit codes `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `11`, `12`.

#### Example

```bash
setupvibe linux ansible facts web-01
```

### `ansible doctor`

Checks Ansible, `ansible.cfg`, the environments, the keys and the collections of a project, with the solution of each problem.

```bash
setupvibe linux ansible doctor [project] [--project <name>]
```

#### Positional arguments

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `project` | – | text | – | no | R, M, WS, O, L, S | Name of the project. Not needed when only one is registered. |

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--project` `<name>` | `-p` | text | – | no | R, M, WS, O, L, S | Project to use. Not needed when only one is registered. |

Exit codes `0`, `1`, `2`, `3`, `4`, `6`, `11`, `12`.

#### Example

```bash
setupvibe linux ansible doctor
```

### `ansible key`

Keeps the key that opens the secrets of each environment.

```bash
setupvibe linux ansible key <subcommand> [options]
```

Only global options apply.

Exit codes `0`, `1`, `2`, `11`, `12`.

#### Example

```bash
setupvibe linux ansible key --help
```

### `ansible key list`

Shows, for each environment, if the key is saved, if it opens the files and when it was copied.

```bash
setupvibe linux ansible key list [project] [--project <name>]
```

#### Positional arguments

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `project` | – | text | – | no | R, M, WS, O, L, S | Name of the project. Not needed when only one is registered. |

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--project` `<name>` | `-p` | text | – | no | R, M, WS, O, L, S | Project to use. Not needed when only one is registered. |

Exit codes `0`, `1`, `2`, `3`, `4`, `6`, `7`, `11`, `12`.

#### Example

```bash
setupvibe linux ansible key list
```

### `ansible key set`

Saves the key that an environment already uses.

```bash
setupvibe linux ansible key set [--key-stdin] [--project <name>] [--env <name>] [--dry-run] [--yes]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--key-stdin` | – | flag | `false` | no | R, M, WS, O, L, S | Reads the key from the standard input. Without it, a terminal opens a hidden field. |
| `--project` `<name>` | `-p` | text | – | no | R, M, WS, O, L, S | Project to use. Not needed when only one is registered. |
| `--env` `<name>` | `-e` | text | – | no | R, M, WS, O, L, S | Environment to use. Not needed when the project has only one. |
| `--dry-run` | – | flag | `false` | no | R, M, WS, O, L, S | Shows the plan without changing anything. |
| `--yes` | `-y` | flag | `false` | no | R, M, WS, O, L, S | Confirms without asking. Needed outside a terminal. |

Exit codes `0`, `1`, `2`, `3`, `4`, `6`, `7`, `11`, `12`, `130`.

#### Example

```bash
setupvibe linux ansible key set
```

### `ansible key generate`

Creates a random key for an environment that has no key and no encrypted file yet.

```bash
setupvibe linux ansible key generate [--project <name>] [--env <name>] [--dry-run] [--yes]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--project` `<name>` | `-p` | text | – | no | R, M, WS, O, L, S | Project to use. Not needed when only one is registered. |
| `--env` `<name>` | `-e` | text | – | no | R, M, WS, O, L, S | Environment to use. Not needed when the project has only one. |
| `--dry-run` | – | flag | `false` | no | R, M, WS, O, L, S | Shows the plan without changing anything. |
| `--yes` | `-y` | flag | `false` | no | R, M, WS, O, L, S | Confirms without asking. Needed outside a terminal. |

Exit codes `0`, `1`, `2`, `3`, `4`, `6`, `7`, `11`, `12`, `130`.

#### Example

```bash
setupvibe linux ansible key generate --dry-run
```

### `ansible key rotate`

Changes the key of an environment and encrypts all its files again, or leaves everything as it was.

```bash
setupvibe linux ansible key rotate [--confirm-name <environment>] [--project <name>] [--env <name>] [--dry-run]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--confirm-name` `<environment>` | – | text | – | no | R, M, WS, O, L, S | Name of the environment, repeated to confirm. There is no `--yes` here. |
| `--project` `<name>` | `-p` | text | – | no | R, M, WS, O, L, S | Project to use. Not needed when only one is registered. |
| `--env` `<name>` | `-e` | text | – | no | R, M, WS, O, L, S | Environment to use. Not needed when the project has only one. |
| `--dry-run` | – | flag | `false` | no | R, M, WS, O, L, S | Shows the plan without changing anything. |

Exit codes `0`, `1`, `2`, `3`, `4`, `6`, `7`, `11`, `12`.

#### Example

```bash
setupvibe linux ansible key rotate --dry-run
```

### `ansible key export`

Writes a copy of the key in a file encrypted by a phrase.

```bash
setupvibe linux ansible key export --out <file> [--passphrase-stdin] [--allow-in-repo] [--project <name>] [--env <name>] [--dry-run]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--out` `<file>` | – | path | – | yes | R, M, WS, O, L, S | File to create. The folder has to exist, and an existing file is never replaced. |
| `--passphrase-stdin` | – | flag | `false` | no | R, M, WS, O, L, S | Reads the phrase from the standard input. Without it, a terminal opens a hidden field. |
| `--allow-in-repo` | – | flag | `false` | no | R, M, WS, O, L, S | Accepts a place inside a Git repository. |
| `--project` `<name>` | `-p` | text | – | no | R, M, WS, O, L, S | Project to use. Not needed when only one is registered. |
| `--env` `<name>` | `-e` | text | – | no | R, M, WS, O, L, S | Environment to use. Not needed when the project has only one. |
| `--dry-run` | – | flag | `false` | no | R, M, WS, O, L, S | Shows the plan without changing anything. |

Exit codes `0`, `1`, `2`, `3`, `4`, `6`, `7`, `11`, `12`, `130`.

#### Example

```bash
setupvibe linux ansible key export --out ~/production.svkey
```

### `ansible key import`

Saves the key that is in an exported file.

```bash
setupvibe linux ansible key import <file> [--passphrase-stdin] [--project <name>] [--env <name>] [--dry-run] [--yes]
```

#### Positional arguments

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `file` | – | path | – | yes | R, M, WS, O, L, S | File created by `ansible key export`. |

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--passphrase-stdin` | – | flag | `false` | no | R, M, WS, O, L, S | Reads the phrase from the standard input. Without it, a terminal opens a hidden field. |
| `--project` `<name>` | `-p` | text | – | no | R, M, WS, O, L, S | Project to use. Not needed when only one is registered. |
| `--env` `<name>` | `-e` | text | – | no | R, M, WS, O, L, S | Environment to use. Not needed when the project has only one. |
| `--dry-run` | – | flag | `false` | no | R, M, WS, O, L, S | Shows the plan without changing anything. |
| `--yes` | `-y` | flag | `false` | no | R, M, WS, O, L, S | Confirms without asking. Needed outside a terminal. |

Exit codes `0`, `1`, `2`, `3`, `4`, `6`, `7`, `11`, `12`, `130`.

#### Example

```bash
setupvibe linux ansible key import ~/production.svkey
```

### `ansible key remove`

Takes the key of an environment out of the vault. The files stay encrypted.

```bash
setupvibe linux ansible key remove [--confirm-name <environment>] [--project <name>] [--env <name>] [--dry-run]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--confirm-name` `<environment>` | – | text | – | no | R, M, WS, O, L, S | Name of the environment, repeated to confirm. There is no `--yes` here. |
| `--project` `<name>` | `-p` | text | – | no | R, M, WS, O, L, S | Project to use. Not needed when only one is registered. |
| `--env` `<name>` | `-e` | text | – | no | R, M, WS, O, L, S | Environment to use. Not needed when the project has only one. |
| `--dry-run` | – | flag | `false` | no | R, M, WS, O, L, S | Shows the plan without changing anything. |

Exit codes `0`, `1`, `2`, `3`, `4`, `6`, `7`, `11`, `12`.

#### Example

```bash
setupvibe linux ansible key remove --dry-run
```

### `swarm`

Manage Docker Swarm join tokens.

```bash
setupvibe server swarm <subcommand> [options]
```

Only global options apply.

Exit codes `0`, `1`, `2`, `11`.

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

Exit codes `0`, `1`, `2`, `3`, `11`.

#### Example

```bash
setupvibe server swarm token worker --help
```

### `tailscale`

Check the connection and manage the machine in your tailnet: services, Funnel, node settings and the session.

```bash
setupvibe server tailscale <subcommand> [options]
```

Takes only the global options.

Exit codes `0`, `1`, `2`, `11`, `12`. Editions: Remote, Omarchy, Linux and Server.

#### Example

```bash
setupvibe server tailscale --help
```

### `tailscale status`

Check the device, the local client and the published routes.

```bash
setupvibe server tailscale status [options]
```

Takes only the global options.

Exit codes `0`, `1`, `2`, `3`, `11`, `12`. Editions: Remote, Omarchy, Linux and Server.

#### Example

```bash
setupvibe server tailscale status --json
```

### `tailscale netcheck`

Read the connectivity diagnosis of the Tailscale client.

```bash
setupvibe server tailscale netcheck [options]
```

Takes only the global options.

Exit codes `0`, `1`, `2`, `3`, `11`, `12`. Editions: Remote, Omarchy, Linux and Server.

#### Example

```bash
setupvibe server tailscale netcheck
```

### `tailscale login`

Open the pairing with a URL and a QR in the terminal.

```bash
setupvibe server tailscale login [options]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--url-only` | – | flag | `false` | no | R O L S | Opens the pairing and returns only the login URL, without a QR and without waiting for the approval. It is how the web draws the QR. |

Exit codes `0`, `1`, `2`, `3`, `11`, `12`. Editions: Remote, Omarchy, Linux and Server.

#### Example

```bash
setupvibe server tailscale login
```

### `tailscale serve`

Manage the services this machine publishes in the tailnet with Serve.

```bash
setupvibe server tailscale serve <subcommand> [options]
```

Takes only the global options.

Exit codes `0`, `1`, `2`, `11`, `12`. Editions: Remote, Omarchy, Linux and Server.

#### Example

```bash
setupvibe server tailscale serve --help
```

### `tailscale serve list`

List the services published with Serve.

```bash
setupvibe server tailscale serve list [options]
```

Takes only the global options.

Exit codes `0`, `1`, `2`, `3`, `11`, `12`. Editions: Remote, Omarchy, Linux and Server.

#### Example

```bash
setupvibe server tailscale serve list
```

### `tailscale serve add`

Publish a local port in the tailnet, over HTTPS, HTTP or TCP.

```bash
setupvibe server tailscale serve add --port <port> [options]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--port` `<port>` | – | text | – | yes | R O L S | Local port of the service on `127.0.0.1`, 1 to 65535. |
| `--path` `<path>` | – | text | `/` | no | R O L S | Path of the service in the tailnet, starting with `/`. Not with `--tcp`. |
| `--http` | – | flag | `false` | no | R O L S | Uses HTTP (tailnet port 80 by default) instead of HTTPS (443). |
| `--tcp` | – | flag | `false` | no | R O L S | Forwards the TCP connection without HTTP. Needs `--listen`. |
| `--listen` `<port>` | – | text | 443 / 80 | no | R O L S | Port in the tailnet. Empty uses 443 for HTTPS and 80 for HTTP. |
| `--dry-run` | – | flag | `false` | no | R O L S | Shows the plan, with the `tailscale` command it will run, without changing anything. |

Exit codes `0`, `2`, `3`, `6`, `11`, `12`, `13`. Editions: Remote, Omarchy, Linux and Server.

#### Example

```bash
setupvibe server tailscale serve add --port 3000 --dry-run
```

### `tailscale serve remove`

Stop publishing an address of Serve.

```bash
setupvibe server tailscale serve remove [options]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--path` `<path>` | – | text | `/` | no | R O L S | Path to stop publishing. Not with `--tcp`. |
| `--http` | – | flag | `false` | no | R O L S | Uses HTTP (tailnet port 80 by default) instead of HTTPS (443). |
| `--tcp` | – | flag | `false` | no | R O L S | Forwards the TCP connection without HTTP. Needs `--listen`. |
| `--listen` `<port>` | – | text | 443 / 80 | no | R O L S | Port in the tailnet. Empty uses 443 for HTTPS and 80 for HTTP. |
| `--dry-run` | – | flag | `false` | no | R O L S | Shows the plan, with the `tailscale` command it will run, without changing anything. |

Exit codes `0`, `2`, `3`, `6`, `11`, `12`, `13`. Editions: Remote, Omarchy, Linux and Server.

#### Example

```bash
setupvibe server tailscale serve remove --path /app --dry-run
```

### `tailscale funnel`

Open or close to the internet an HTTPS address Serve already publishes.

```bash
setupvibe server tailscale funnel <subcommand> [options]
```

Takes only the global options.

Exit codes `0`, `1`, `2`, `11`, `12`. Editions: Remote, Omarchy, Linux and Server.

#### Example

```bash
setupvibe server tailscale funnel --help
```

### `tailscale funnel list`

See whether the tailnet allows Funnel and which addresses are open to the internet.

```bash
setupvibe server tailscale funnel list [options]
```

Takes only the global options.

Exit codes `0`, `1`, `2`, `3`, `11`, `12`. Editions: Remote, Omarchy, Linux and Server.

#### Example

```bash
setupvibe server tailscale funnel list
```

### `tailscale funnel on`

Open an HTTPS address of this machine to the internet.

```bash
setupvibe server tailscale funnel on [options]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--listen` `<port>` | – | text | `443` | no | R O L S | HTTPS port to open or close: 443, 8443 or 10000, the ones Funnel accepts. |
| `--confirm-public` | – | flag | `false` | without `--dry-run` | R O L S | Confirms the address becomes open to anyone on the internet. Without it, the run exits with `USAGE` (2). |
| `--dry-run` | – | flag | `false` | no | R O L S | Shows the plan, with the `tailscale` command it will run, without changing anything. |

Exit codes `0`, `2`, `3`, `6`, `11`, `12`, `13`. Editions: Remote, Omarchy, Linux and Server.

#### Example

```bash
setupvibe server tailscale funnel on --dry-run
```

### `tailscale funnel off`

Close to the internet an address Funnel opened.

```bash
setupvibe server tailscale funnel off [options]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--listen` `<port>` | – | text | `443` | no | R O L S | HTTPS port to open or close: 443, 8443 or 10000, the ones Funnel accepts. |
| `--dry-run` | – | flag | `false` | no | R O L S | Shows the plan, with the `tailscale` command it will run, without changing anything. |

Exit codes `0`, `2`, `3`, `6`, `11`, `12`, `13`. Editions: Remote, Omarchy, Linux and Server.

#### Example

```bash
setupvibe server tailscale funnel off --dry-run
```

### `tailscale panel`

Publish the SetupVibe panel by the name of this machine in the tailnet, with Tailscale Serve.

```bash
setupvibe server tailscale panel <subcommand> [options]
```

Accepts only the global options.

Exit codes `0`, `1`, `2`, `11`, `12`. Editions: Remote, Omarchy, Linux and Server.

#### Example

```bash
setupvibe server tailscale panel --help
```

### `tailscale panel status`

See whether the panel is published in the tailnet, the address, the local target and what blocks turning it on.

```bash
setupvibe server tailscale panel status [options]
```

Accepts only the global options.

Exit codes `0`, `1`, `2`, `11`, `12`. Editions: Remote, Omarchy, Linux and Server.

#### Example

```bash
setupvibe server tailscale panel status
```

### `tailscale panel on`

Publish the panel at HTTPS 443 inside the tailnet; it also fixes the target when the service port changed.

```bash
setupvibe server tailscale panel on [options]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--replace` | – | flag | `false` | no | R O L S | Replaces another target already published at the address (HTTPS 443, path `/`). Without it, a conflict exits with `USAGE` (2). |
| `--dry-run` | – | flag | `false` | no | R O L S | Shows the plan, with the `tailscale` command it will run, without changing anything. |

Exit codes `0`, `2`, `3`, `6`, `11`, `12`, `13`. Editions: Remote, Omarchy, Linux and Server.

#### Example

```bash
setupvibe server tailscale panel on --dry-run
```

### `tailscale panel off`

Stop publishing the panel and keep the other Serve addresses.

```bash
setupvibe server tailscale panel off [options]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--dry-run` | – | flag | `false` | no | R O L S | Shows the plan, with the `tailscale` command it will run, without changing anything. |

Exit codes `0`, `2`, `3`, `6`, `11`, `12`, `13`. Editions: Remote, Omarchy, Linux and Server.

#### Example

```bash
setupvibe server tailscale panel off --dry-run
```

### `tailscale prefs`

Read the node settings, without secrets.

```bash
setupvibe server tailscale prefs [options]
```

Takes only the global options.

Exit codes `0`, `1`, `2`, `3`, `11`, `12`. Editions: Remote, Omarchy, Linux and Server.

#### Example

```bash
setupvibe server tailscale prefs
```

### `tailscale set`

Change the node settings with `tailscale set`.

```bash
setupvibe server tailscale set [options]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--accept-routes` `<on\|off>` | – | on, off | – | no | R O L S | Accepts the subnet routes other machines offer. |
| `--accept-dns` `<on\|off>` | – | on, off | – | no | R O L S | Uses MagicDNS and the DNS servers of the tailnet. |
| `--advertise-exit-node` `<on\|off>` | – | on, off | – | no | R O L S | Offers this machine as an exit node. Turning it on is sensitive. |
| `--exit-node` `<node>` | – | text | – | no | R O L S | Name or IP of the exit node to use, or `off`. Using a node is sensitive. |
| `--exit-node-allow-lan` `<on\|off>` | – | on, off | – | no | R O L S | Keeps the local network reachable while using an exit node. |
| `--ssh` `<on\|off>` | – | on, off | – | no | R O L S | Tailscale SSH server. Turning it off is sensitive and drops the sessions it opened. |
| `--shields-up` `<on\|off>` | – | on, off | – | no | R O L S | Refuses every incoming connection through the tailnet. Turning it on is sensitive. |
| `--hostname` `<name>` | – | text | – | no | R O L S | Name of this machine in the tailnet. |
| `--advertise-routes` `<cidrs>` | – | text | – | no | R O L S | Subnet routes to advertise, separated by commas, or `off`. |
| `--auto-update` `<on\|off>` | – | on, off | – | no | R O L S | Automatic update of the client. |
| `--confirm-sensitive` | – | flag | `false` | on sensitive changes | R O L S | Confirms a sensitive change: offering or using an exit node, turning Tailscale SSH off or turning shields up on. |
| `--dry-run` | – | flag | `false` | no | R O L S | Shows the plan, with the `tailscale` command it will run, without changing anything. |

Exit codes `0`, `2`, `3`, `6`, `11`, `12`, `13`. Editions: Remote, Omarchy, Linux and Server.

#### Example

```bash
setupvibe server tailscale set --accept-routes on --dry-run
```

### `tailscale up`

Connect this machine to the tailnet again.

```bash
setupvibe server tailscale up [options]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--dry-run` | – | flag | `false` | no | R O L S | Shows the plan, with the `tailscale` command it will run, without changing anything. |

Exit codes `0`, `2`, `3`, `6`, `11`, `12`, `13`. Editions: Remote, Omarchy, Linux and Server.

#### Example

```bash
setupvibe server tailscale up --dry-run
```

### `tailscale down`

Disconnect this machine from the tailnet without signing out.

```bash
setupvibe server tailscale down [options]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--confirm-disconnect` | – | flag | `false` | without `--dry-run` | R O L S | Confirms the tailnet access to this machine drops. Without it, the run exits with `USAGE` (2). |
| `--after` `<seconds>` | – | text | – | no | R O L S | Waits 1 to 60 seconds in the background before running, so the answer arrives before the drop. The web uses 5. |
| `--dry-run` | – | flag | `false` | no | R O L S | Shows the plan, with the `tailscale` command it will run, without changing anything. |

Exit codes `0`, `2`, `3`, `6`, `11`, `12`, `13`. Editions: Remote, Omarchy, Linux and Server.

#### Example

```bash
setupvibe server tailscale down --dry-run
```

### `tailscale logout`

Sign out of the tailnet; the machine needs a new login to come back.

```bash
setupvibe server tailscale logout [options]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--confirm-disconnect` | – | flag | `false` | without `--dry-run` | R O L S | Confirms the tailnet access to this machine drops. Without it, the run exits with `USAGE` (2). |
| `--after` `<seconds>` | – | text | – | no | R O L S | Waits 1 to 60 seconds in the background before running, so the answer arrives before the drop. The web uses 5. |
| `--dry-run` | – | flag | `false` | no | R O L S | Shows the plan, with the `tailscale` command it will run, without changing anything. |

Exit codes `0`, `2`, `3`, `6`, `11`, `12`, `13`. Editions: Remote, Omarchy, Linux and Server.

#### Example

```bash
setupvibe server tailscale logout --dry-run
```
<!-- setupvibe:d8-tailscale-machines:start -->

### `tailscale credential`

Store, read and remove the one Tailscale credential the main machine uses to talk to the API of your tailnet.

```bash
setupvibe server tailscale credential <show|connect|remove> [options]
```

Exit codes `0`, `2`, `11`. Editions: Remote, Omarchy, Linux and Server.

#### Example

```bash
setupvibe server tailscale credential show
```

### `tailscale credential show`

Show which credential is stored: the kind, the tailnet, each permission and the expiry, without the value.

```bash
setupvibe server tailscale credential show [options]
```

Exit codes `0`, `3`, `4`, `11`. Editions: Remote, Omarchy, Linux and Server.

#### Example

```bash
setupvibe server tailscale credential show --json
```

### `tailscale credential connect`

Test and store the Tailscale credential: an OAuth client (recommended) or an API token, read from a hidden field or from stdin.

```bash
setupvibe server tailscale credential connect [options]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--expires` `<YYYY-MM-DD>` | – | date | – | with an API token, without a terminal | R O L S | Expiry of the API token, the same as in the Tailscale console, 1 to 90 days from today. In a terminal the command asks for it. Refused with an OAuth client, which does not expire. |
| `--replace` | – | flag | `false` | when one is stored | R O L S | Replaces the stored credential. The new one is tested first; the old one leaves only if the test passes. |
| `--dry-run` | – | flag | `false` | no | R O L S | Tests the credential without storing anything in the vault. |

Exit codes `0`, `3`, `4`, `5`, `11`. Editions: Remote, Omarchy, Linux and Server.

#### Example

```bash
setupvibe server tailscale credential connect --dry-run < cliente-oauth.txt
```

### `tailscale credential remove`

Remove the credential from the vault of this SetupVibe and remember to revoke it in the Tailscale console.

```bash
setupvibe server tailscale credential remove --confirm-name <tailnet> [options]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--confirm-name` `<name>` | – | text | – | yes | R O L S | The tailnet name, typed, to confirm. When the tailnet is unknown the name is `tailscale`. The error shows the expected name. |
| `--yes` | `-y` | flag | `false` | no | R O L S | Skips the question and confirms the plan at once. Without a terminal it is the only way to go on. |
| `--dry-run` | – | flag | `false` | no | R O L S | Shows what leaves and the link to revoke, without deleting anything. |

Exit codes `0`, `3`, `4`, `11`. Editions: Remote, Omarchy, Linux and Server.

#### Example

```bash
setupvibe server tailscale credential remove --confirm-name minha-rede
```

### `tailscale network`

Prepare the policy of your Tailscale tailnet for SetupVibe.

```bash
setupvibe server tailscale network prepare [options]
```

Exit codes `0`, `2`, `11`. Editions: Remote, Omarchy, Linux and Server.

#### Example

```bash
setupvibe server tailscale network prepare --dry-run
```

### `tailscale network prepare`

Create the `tag:setupvibe` tag in `tagOwners` of the tailnet policy, so machines that enter with the credential get that tag.

```bash
setupvibe server tailscale network prepare [options]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--yes` | `-y` | flag | `false` | no | R O L S | Skips the question and confirms the plan at once. Without a terminal it is the only way to go on. |
| `--dry-run` | – | flag | `false` | no | R O L S | Shows the exact policy difference and the check made by Tailscale, without writing. |

Exit codes `0`, `3`, `4`, `5`, `6`, `11`, `13`. Editions: Remote, Omarchy, Linux and Server.

#### Example

```bash
setupvibe server tailscale network prepare
```

### `tailscale enroll`

Put this machine in the tailnet with the credential: it enters with the `tag:setupvibe` tag, without a personal owner, through a single use key.

```bash
setupvibe server tailscale enroll [options]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--tag` | – | flag | `false` | no | R O L S | Moves a machine already in this tailnet without the tag to `tag:setupvibe`. It needs `--confirm-disconnect`, because the machine enters again. |
| `--confirm-disconnect` | – | flag | `false` | with `--tag` or another tailnet | R O L S | Confirms that the current tailnet connection of the machine drops while it enters again. In an SSH session over the tailnet, the session drops too. |
| `--after` `<seconds>` | – | integer from 1 to 60 | – | no | R O L S | Creates the key now and enters in the background after this time, so the answer arrives before the drop. The web uses 5. The result goes to `~/.setupvibe/tailscale-enroll.json`, without the key. |
| `--yes` | `-y` | flag | `false` | no | R O L S | Skips the question and confirms the plan at once. Without a terminal it is the only way to go on. |
| `--dry-run` | – | flag | `false` | no | R O L S | Shows the key that would be created and the `tailscale up` that runs, without creating a key. |

Exit codes `0`, `3`, `4`, `5`, `6`, `11`, `13`. Editions: Remote, Omarchy, Linux and Server.

#### Example

```bash
setupvibe server tailscale enroll
```

### `tailscale key`

Make the entry key for a new server, which you use once and throw away.

```bash
setupvibe server tailscale key create --reveal [options]
```

Exit codes `0`, `2`, `11`. Editions: Remote, Omarchy, Linux and Server.

#### Example

```bash
setupvibe server tailscale key create --dry-run
```

### `tailscale key create`

Create and show once, in a terminal, a single use, pre-approved key with `tag:setupvibe`, to paste on a new server.

```bash
setupvibe server tailscale key create --reveal [options]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--hours` `<hours>` | – | integer from 1 to 24 | `1` | no | R O L S | Hours until the key expires. After that it no longer works, even unused. |
| `--reveal` | – | flag | `false` | yes, without `--dry-run` | R O L S | Required: shows the key once, only in a terminal and without `--json`. Without it no key is created. |
| `--yes` | `-y` | flag | `false` | no | R O L S | Skips the question and confirms the plan at once. Without a terminal it is the only way to go on. |
| `--dry-run` | – | flag | `false` | no | R O L S | Shows the key request and the command with `--reveal`, without creating anything. |

Exit codes `0`, `3`, `4`, `5`, `6`, `11`, `13`. Editions: Remote, Omarchy, Linux and Server.

#### Example

```bash
setupvibe server tailscale key create --hours 4 --reveal
```

### `tailscale devices`

List the machines of the tailnet through the Tailscale API, with tag, owner, connection, key expiry and approval.

```bash
setupvibe server tailscale devices [options]
```

Exit codes `0`, `3`, `4`, `5`, `11`. Editions: Remote, Omarchy, Linux and Server.

#### Example

```bash
setupvibe server tailscale devices --json
```

### `tailscale device`

Read and look after one machine of the tailnet through the API: detail, approval, key expiry and removal.

```bash
setupvibe server tailscale device <show|approve|expiry|remove> <device> [options]
```

Exit codes `0`, `2`, `11`. Editions: Remote, Omarchy, Linux and Server.

#### Example

```bash
setupvibe server tailscale device show web-1
```

### `tailscale device show`

Show one machine of the tailnet with its addresses, system and client version.

```bash
setupvibe server tailscale device show <device> [options]
```

Exit codes `0`, `3`, `4`, `5`, `6`, `11`. Editions: Remote, Omarchy, Linux and Server.

#### Example

```bash
setupvibe server tailscale device show n1a2b3c4CNTRL
```

### `tailscale device approve`

Approve a machine that waits for approval in the tailnet.

```bash
setupvibe server tailscale device approve <device> [options]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--yes` | `-y` | flag | `false` | no | R O L S | Skips the question and confirms the plan at once. Without a terminal it is the only way to go on. |
| `--dry-run` | – | flag | `false` | no | R O L S | Shows which machine would be approved, without sending anything. |

Exit codes `0`, `3`, `4`, `5`, `6`, `11`, `13`. Editions: Remote, Omarchy, Linux and Server.

#### Example

```bash
setupvibe server tailscale device approve web-1
```

### `tailscale device expiry`

Turn the key expiry of a tailnet machine on or off.

```bash
setupvibe server tailscale device expiry <device> <on|off> [options]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--yes` | `-y` | flag | `false` | no | R O L S | Skips the question and confirms the plan at once. Without a terminal it is the only way to go on. |
| `--dry-run` | – | flag | `false` | no | R O L S | Shows the notice of what changes, without sending anything. |

Exit codes `0`, `3`, `4`, `5`, `6`, `11`, `13`. Editions: Remote, Omarchy, Linux and Server.

#### Example

```bash
setupvibe server tailscale device expiry web-1 off
```

### `tailscale device remove`

Remove a machine from the tailnet through the API; this machine is never removed here.

```bash
setupvibe server tailscale device remove <device> --confirm-name <name> [options]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--confirm-name` `<name>` | – | text | – | yes | R O L S | The machine name, typed, to confirm. The error shows the expected name. |
| `--yes` | `-y` | flag | `false` | no | R O L S | Skips the question and confirms the plan at once. Without a terminal it is the only way to go on. |
| `--dry-run` | – | flag | `false` | no | R O L S | Shows the effect of the removal, without sending anything. |

Exit codes `0`, `3`, `4`, `5`, `6`, `11`, `13`. Editions: Remote, Omarchy, Linux and Server.

#### Example

```bash
setupvibe server tailscale device remove web-1 --confirm-name web-1
```

### `machines`

Keep in one list the other machines you administer over SSH from this one: add, import, confirm the identity, read the state, look after keys, install Tailscale and run daily actions.

```bash
setupvibe server machines <list|show|add|edit|remove|import|trust|status|keys|tailscale|ssh|run|update|reboot|remote-init|ansible-inventory|runs> [options]
```

Exit codes `0`, `2`, `11`. Editions: Remote, Omarchy, Linux and Server.

#### Example

```bash
setupvibe server machines list
```

### `machines list`

List the machines in the list, with address, user, port, tags, origins and the last state read.

```bash
setupvibe server machines list [options]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--tag` `<tag>` | – | text | – | no | R O L S | Shows only the machines with this tag. |

Exit codes `0`, `3`, `11`. Editions: Remote, Omarchy, Linux and Server.

#### Example

```bash
setupvibe server machines list --tag staycloud
```

### `machines show`

Show one machine with the key in use, the `~/.ssh/config` alias, the confirmed fingerprint, the origins and the links to the other modules.

```bash
setupvibe server machines show <name> [options]
```

Exit codes `0`, `3`, `6`, `11`. Editions: Remote, Omarchy, Linux and Server.

#### Example

```bash
setupvibe server machines show vps-1 --json
```

### `machines add`

Add a machine by hand, with the name you choose, the address, the SSH user and, if you want, the port, the key and tags.

```bash
setupvibe server machines add <name> --address <address> --user <user> [options]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--address` `<address>` | – | text | – | yes | R O L S | Host name, IPv4 or IPv6. It cannot start with `-`. |
| `--user` `<user>` | – | text | – | yes | R O L S | Linux user of the SSH login, such as `root` or `deploy`. |
| `--port` `<port>` | – | integer from 1 to 65535 | `22` | no | R O L S | SSH port. |
| `--key` `<file>` | – | path | – | no | R O L S | Key pair inside `~/.ssh`, with the `.pub` beside it. Without it, your `ssh` settings apply. |
| `--tag` `<tag>` | – | text, repeatable | – | no | R O L S | Tag to group machines, up to 64 letters, digits, `.`, `_`, `:` or `-`. Repeat for several. |

Exit codes `0`, `3`, `11`. Editions: Remote, Omarchy, Linux and Server.

#### Example

```bash
setupvibe server machines add vps-1 --address 192.0.2.10 --user deploy --port 2222 --key ~/.ssh/id_ed25519
```

### `machines edit`

Change the address, user, port, key or tags of a machine in the list.

```bash
setupvibe server machines edit <name> [options]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--address` `<address>` | – | text | – | no | R O L S | New host name or IP. |
| `--user` `<user>` | – | text | – | no | R O L S | New SSH user. |
| `--port` `<port>` | – | integer from 1 to 65535 | – | no | R O L S | New SSH port. |
| `--key` `<file>` | – | path | – | no | R O L S | New key pair inside `~/.ssh`. |
| `--tag` `<tag>` | – | text, repeatable | – | no | R O L S | Tag to add. |
| `--untag` `<tag>` | – | text, repeatable | – | no | R O L S | Tag to take out. |

Exit codes `0`, `3`, `6`, `11`. Editions: Remote, Omarchy, Linux and Server.

#### Example

```bash
setupvibe server machines edit vps-1 --user admin --key ~/.ssh/deploy
```

### `machines remove`

Take a machine out of the SetupVibe list, without touching the remote machine or `known_hosts`.

```bash
setupvibe server machines remove <name> --confirm-name <name> [options]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--confirm-name` `<name>` | – | text | – | yes, without `--dry-run` | R O L S | The machine name, typed again, to confirm. |
| `--dry-run` | – | flag | `false` | no | R O L S | Shows what leaves the list, without deleting. |

Exit codes `0`, `3`, `6`, `11`. Editions: Remote, Omarchy, Linux and Server.

#### Example

```bash
setupvibe server machines remove vps-1 --confirm-name vps-1
```

### `machines import`

Bring into the list the machines that already exist in another source: `~/.ssh/config`, the Tailscale tailnet, the Swarm nodes, an Ansible project or a Proxmox server. You see the preview first and choose afterwards.

```bash
setupvibe server machines import <ssh-config|tailscale|swarm|ansible|proxmox> [options]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--pick` `<names>` | – | comma separated list | – | to import | R O L S | The preview machines that come in. |
| `--all` | – | flag | `false` | to import | R O L S | Imports every machine in the preview. |
| `--yes` | `-y` | flag | `false` | no | R O L S | Confirms without asking. Outside a terminal it is what lets the command go on. |
| `--project` `<name>` | `-p` | text | – | with `ansible` | R O L S | Ansible project to read. |
| `--environment` `<name>` | `-e`, `--env` | text | – | with `ansible` | R O L S | Environment of the Ansible project. |
| `--connection` `<name>` | `-c` | text | – | with `proxmox` | R O L S | Proxmox connection stored with `proxmox connection add`. |
| `--address` `<pair>` | – | `<name>=<ip>`, repeatable | – | no | R O L S | Address for a preview machine that came without one, such as a VM without the agent. |
| `--rename` `<pair>` | – | `<old>=<new>`, repeatable | – | no | R O L S | Another name for a machine on import. |

Exit codes `0`, `3`, `6`, `11`, `130`. Editions: Remote, Omarchy, Linux and Server.

#### Example

```bash
setupvibe server machines import tailscale --all --yes
```

### `machines trust`

Read the host keys the machine presents, show the fingerprint and write to your `known_hosts` only what you confirm.

```bash
setupvibe server machines trust <name> [options]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--fingerprint` `<sha256>` | – | `SHA256:...` | – | without a terminal | R O L S | The expected fingerprint, which you checked with whoever runs the machine. It writes only if equal to the one read. |
| `--yes` | `-y` | flag | `false` | no | R O L S | Confirms without asking. Outside a terminal it is what lets the command go on. |
| `--dry-run` | – | flag | `false` | no | R O L S | Shows the keys the machine presents and does not write to `known_hosts`. |

Exit codes `0`, `3`, `5`, `6`, `11`, `130`. Editions: Remote, Omarchy, Linux and Server.

#### Example

```bash
setupvibe server machines trust vps-1 --dry-run
```

### `machines status`

Read the state of the machines now: whether they answer, system, uptime, CPU, memory, disk, updates, Docker, Swarm and Tailscale.

```bash
setupvibe server machines status [names...] [options]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--tag` `<tag>` | – | text | – | or names or `--all` | R O L S | Reads the machines with this tag. |
| `--all` | – | flag | `false` | or names or `--tag` | R O L S | Reads every machine in the list. |

Exit codes `0`, `2`, `6`, `10`, `11`, `130`. Editions: Remote, Omarchy, Linux and Server.

#### Example

```bash
setupvibe server machines status vps-1 db-1 --json
```

### `machines keys`

Look after the SSH keys of this machine: list, create, install on a machine and take off it safely.

```bash
setupvibe server machines keys <list|create|install|remove> [options]
```

Exit codes `0`, `2`, `11`. Editions: Remote, Omarchy, Linux and Server.

#### Example

```bash
setupvibe server machines keys list
```

### `machines keys list`

List the keys in `~/.ssh` with type, fingerprint, passphrase, ssh-agent presence and the machines that use each one.

```bash
setupvibe server machines keys list [options]
```

Exit codes `0`, `3`, `11`. Editions: Remote, Omarchy, Linux and Server.

#### Example

```bash
setupvibe server machines keys list --json
```

### `machines keys create`

Create an `ed25519` key pair in `~/.ssh`, in a terminal, with the passphrase asked by `ssh-keygen` itself.

```bash
setupvibe server machines keys create <name> [options]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--comment` `<text>` | `-C` | text | – | no | R O L S | Comment stored in the public key, to recognize the key on servers. |

Exit codes `0`, `3`, `11`. Editions: Remote, Omarchy, Linux and Server.

#### Example

```bash
setupvibe server machines keys create deploy --comment deploy@principal
```

### `machines keys install`

Install one of your public keys on a machine and test the login with it.

```bash
setupvibe server machines keys install <machine> --key <file> [options]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--key` `<file>` | – | path | – | yes | R O L S | The key in `~/.ssh`, by the `.pub` or the pair. |
| `--yes` | `-y` | flag | `false` | no | R O L S | Confirms without asking. Outside a terminal it is what lets the command go on. |
| `--dry-run` | – | flag | `false` | no | R O L S | Shows the plan, without connecting. |

Exit codes `0`, `3`, `5`, `6`, `11`, `130`. Editions: Remote, Omarchy, Linux and Server.

#### Example

```bash
setupvibe server machines keys install vps-1 --key ~/.ssh/deploy.pub
```

### `machines keys remove`

Take a key off a machine, after checking that another of your keys still logs in there.

```bash
setupvibe server machines keys remove <machine> --key <file> --confirm-name <machine> [options]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--key` `<file>` | – | path | – | yes | R O L S | The public key to take off. |
| `--confirm-name` `<name>` | – | text | – | yes, without `--dry-run` | R O L S | The machine name, typed again, to confirm. |
| `--dry-run` | – | flag | `false` | no | R O L S | Shows the plan, without connecting. |

Exit codes `0`, `3`, `5`, `6`, `11`. Editions: Remote, Omarchy, Linux and Server.

#### Example

```bash
setupvibe server machines keys remove vps-1 --key ~/.ssh/antiga.pub --confirm-name vps-1
```

### `machines tailscale`

Install Tailscale on the machines in the list and move each one to its tailnet address.

```bash
setupvibe server machines tailscale <install|use-address> [options]
```

Exit codes `0`, `2`, `11`. Editions: Remote, Omarchy, Linux and Server.

#### Example

```bash
setupvibe server machines tailscale install vps-1 --dry-run
```

### `machines tailscale install`

Install Tailscale on Debian and Ubuntu machines and put each one in the tailnet with a single use key, without copying the credential to them.

```bash
setupvibe server machines tailscale install [names...] [options]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--tag` `<tag>` | – | text | – | or names or `--all` | R O L S | Installs on the machines with this tag. |
| `--all` | – | flag | `false` | or names or `--tag` | R O L S | Installs on every machine in the list. |
| `--yes` | `-y` | flag | `false` | no | R O L S | Confirms without asking. Outside a terminal it is what lets the command go on. |
| `--dry-run` | – | flag | `false` | no | R O L S | Shows the plan per machine and runs nothing. |

Exit codes `0`, `2`, `4`, `6`, `10`, `11`, `13`, `130`. Editions: Remote, Omarchy, Linux and Server.

#### Example

```bash
setupvibe server machines tailscale install vps-1 db-1
```

### `machines tailscale use-address`

Move a machine to its tailnet address, after checking the same SSH identity and a real login there.

```bash
setupvibe server machines tailscale use-address <name> [options]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--dns` | – | flag | `false` | no | R O L S | Uses the MagicDNS name of the node instead of the `100.x` IPv4. |
| `--yes` | `-y` | flag | `false` | no | R O L S | Confirms without asking. Outside a terminal it is what lets the command go on. |
| `--dry-run` | – | flag | `false` | no | R O L S | Shows what will be checked, without switching. |

Exit codes `0`, `2`, `5`, `6`, `11`, `130`. Editions: Remote, Omarchy, Linux and Server.

#### Example

```bash
setupvibe server machines tailscale use-address vps-1
```

### `machines ssh`

Open an interactive SSH terminal on a machine in the list, with verified host identity.

```bash
setupvibe server machines ssh <name> [-- <command...>] [options]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--dry-run` | – | flag | `false` | no | R O L S | Shows the target and opens no SSH. |

Exit codes `0`, `2`, `5`, `6`, `11`. Editions: Remote, Omarchy, Linux and Server.

#### Example

```bash
setupvibe server machines ssh vps-1
```

### `machines run`

Run the same command on one or more machines through `sh -s` stdin, with a plan, per-machine timeout and clean output.

```bash
setupvibe server machines run [names...] [options] -- <command>
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--tag` `<tag>` | – | text | – | or names or `--all` | R O L S | Selects the machines with this tag. |
| `--all` | – | flag | `false` | or names or `--tag` | R O L S | Selects every machine in the list. |
| `--sudo` | – | flag | `false` | no | R O L S | Runs the command with each machine's sudo mode. |
| `--timeout` `<seconds>` | – | integer from 5 to 3600 | `60` | no | R O L S | Per-machine timeout in seconds. |
| `--yes` | `-y` | flag | `false` | no | R O L S | Confirms without asking. Outside a terminal it is what lets the command go on. |
| `--dry-run` | – | flag | `false` | no | R O L S | Shows the plan with targets, command, user and sudo, without running. |

Exit codes `0`, `2`, `6`, `10`, `11`, `13`, `130`. Editions: Remote, Omarchy, Linux and Server.

#### Example

```bash
setupvibe server machines run --tag staycloud --dry-run -- uptime
```

### `machines update`

Upgrade packages on Debian and Ubuntu machines with noninteractive `apt-get upgrade`, without removing packages.

```bash
setupvibe server machines update [names...] [options]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--tag` `<tag>` | – | text | – | or names or `--all` | R O L S | Selects the machines with this tag. |
| `--all` | – | flag | `false` | or names or `--tag` | R O L S | Selects every machine in the list. |
| `--yes` | `-y` | flag | `false` | no | R O L S | Confirms without asking. Outside a terminal it is what lets the command go on. |
| `--dry-run` | – | flag | `false` | no | R O L S | Shows the plan with system, pending updates and sudo, without updating. |

Exit codes `0`, `2`, `6`, `10`, `11`, `13`, `130`. Editions: Remote, Omarchy, Linux and Server.

#### Example

```bash
setupvibe server machines update --tag staycloud
```

### `machines reboot`

Reboot one or more machines with typed name confirmation and Docker Swarm manager protection.

```bash
setupvibe server machines reboot <names...> [options]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--confirm-name` `<names>` | – | comma-separated list | – | yes, without `--dry-run` | R O L S | Exact name of each machine to reboot, in any order. |
| `--wait` | – | flag | `false` | no | R O L S | Waits up to 10 minutes for each machine to return with the same SSH identity. |
| `--yes` | `-y` | flag | `false` | no | R O L S | Confirms without asking. Outside a terminal it is what lets the command go on. |
| `--dry-run` | – | flag | `false` | no | R O L S | Shows the plan with the Swarm and sudo checks, without rebooting. |

Exit codes `0`, `2`, `6`, `10`, `11`, `13`, `130`. Editions: Remote, Omarchy, Linux and Server.

#### Example

```bash
setupvibe server machines reboot vps-1 --confirm-name vps-1
```

### `machines remote-init`

Install SetupVibe remote on a Debian or Ubuntu machine through the SetupVibe 2 `install.sh` and `remote init`, without a Tailscale key.

```bash
setupvibe server machines remote-init <name> --user <login> [options]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--user` `<login>` | – | text | – | yes | R O L S | Working Linux account to create or adopt on the remote machine. |
| `--ssh-key` `<file>` | – | path to a `.pub` file | – | yes with `--nopasswd` | R O L S | Local OpenSSH public key (`.pub`) to install on the account. |
| `--nopasswd` | – | flag | `false` | no | R O L S | Creates a key-only account with passwordless sudo (requires `--ssh-key`). |
| `--password-stdin` | – | flag | `false` | no | R O L S | Reads the new account password from a hidden terminal prompt and sends it only on stdin. |
| `--reinstall` | – | flag | `false` | no | R O L S | Allows running even when `setupvibe` is already installed on the machine. |
| `--yes` | `-y` | flag | `false` | no | R O L S | Confirms without asking. Outside a terminal it is what lets the command go on. |
| `--dry-run` | – | flag | `false` | no | R O L S | Shows system, sudo, user, public key and steps, without installing. |

Exit codes `0`, `2`, `6`, `10`, `11`, `13`, `130`. Editions: Remote, Omarchy, Linux and Server.

#### Example

```bash
setupvibe server machines remote-init vps-1 --user dev --ssh-key ~/.ssh/id_ed25519.pub --nopasswd --yes
```

### `machines ansible-inventory`

Export machines from the list into an Ansible project inventory, showing the diff before writing.

```bash
setupvibe server machines ansible-inventory [names...] [options]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--project` `<name>` | `-p` | text | – | no | R O L S | Ansible project name. |
| `--environment` `<name>` | `-e`, `--env` | text | – | no | R O L S | Project environment name. |
| `--group` `<name>` | `-g` | text | `ungrouped` | no | R O L S | Target group in the inventory. |
| `--create-group` | – | flag | `false` | no | R O L S | Creates the group if it does not exist yet. |
| `--update-existing` | – | flag | `false` | no | R O L S | Updates hosts that already exist with another address or port. |
| `--with-key-path` | – | flag | `false` | no | R O L S | Includes `ansible_ssh_private_key_file` with the local key path. |
| `--tag` `<tag>` | – | text | – | or names or `--all` | R O L S | Selects the machines with this tag. |
| `--all` | – | flag | `false` | or names or `--tag` | R O L S | Selects every machine in the list. |
| `--yes` | `-y` | flag | `false` | no | R O L S | Confirms without asking. Outside a terminal it is what lets the command go on. |
| `--dry-run` | – | flag | `false` | no | R O L S | Shows the diff and warnings without writing the inventory. |

Exit codes `0`, `2`, `3`, `6`, `10`, `11`, `130`. Editions: Remote, Omarchy, Linux and Server.

#### Example

```bash
setupvibe server machines ansible-inventory --project infra --environment prod --group web vps-1 vps-2 --yes
```

### `machines runs`

List the history of actions run on managed machines, from newest to oldest.

```bash
setupvibe server machines runs [options]
```

#### Options

| Name | Alias | Type / values | Default¹ | Required | Editions | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `--machine` `<name>` | – | text | – | no | R O L S | Filters by actions on this machine. |
| `--action` `<action>` | – | `ssh`, `run`, `update`, `reboot`, `remote-init` or `ansible-inventory` | – | no | R O L S | Filters by action type. |
| `--since` `<iso>` | – | ISO 8601 date and time | – | no | R O L S | Shows only runs started at or after this date and time. |
| `--limit` `<count>` | – | integer from 1 to 5000 | `200` | no | R O L S | Maximum number of runs returned. |
| `--dry-run` | – | flag | `false` | no | R O L S | Reads the history normally and marks `dryRun: true` in JSON. |

Exit codes `0`, `2`, `3`, `6`, `11`. Editions: Remote, Omarchy, Linux and Server.

#### Example

```bash
setupvibe server machines runs --machine vps-1 --json
```

<!-- setupvibe:d8-tailscale-machines:end -->
