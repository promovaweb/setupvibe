# MCP

`{{bin}} mcp` turns the process into a Model Context Protocol server over stdio. Nothing but the protocol goes to stdout; diagnostics go to stderr. The same executable holds the TUI, the CLI and the MCP server.

In the WSL edition, the server exposes 21 tools, 6 resources and 1 prompt. The edition's own tool is `wsl_distro`, which manages WSL 2 on the host with a dry run by default and confirmation before applying. Generic tools that run the CLI follow this edition's commands. Started as `setupvibe wsl mcp`, the server does not register `install`, `remove`, `update` and `migrate`, which WSL does not have, and `list`, `check` and `init` show only the fields the WSL commands accept. Started without an edition, as `setupvibe mcp`, every tool is registered; a call that resolves to WSL and asks for a command it does not have, or a field the command does not accept, returns `exitCode` 2 before the CLI runs.

Every tool accepts the optional `edition` field. Without it, the edition the `mcp` was started with applies; `setupvibe wsl mcp` pins WSL. Started as `setupvibe mcp`, the server uses the saved edition and, without one, `windows` on Windows, which also registers `wsl_distro`.

```json
{ "name": "wsl_distro", "arguments": { "edition": "wsl", "operation": { "action": "status", "name": "Debian" } } }
```

## How the server responds

A tool returns `content[0].text` with JSON and, when the output is structured, `structuredContent` with the same object.

Tools that run the CLI return the envelope `{ exitCode, ok, command, data }` or `{ exitCode, ok: false, error }`. `wsl_distro` returns `{ ok, edition, exitCode, dryRun, data }`. Native tools (`about`, `exit_codes`, `skill`, `config_list`, `config_get`, `credentials_status`, `logs`, `tailscale`, `machine`) return the object described in each section.

`isError: true` shows when the exit code is not zero or when the tool refuses the call. Read `exitCode` before `isError`.

No tool returns a credential value or writes `settings.json`. No tool opens a distribution shell: `distro shell` needs a terminal and exits with 8 outside one.

## Client configuration

```json
{ "mcpServers": { "setupvibe": { "command": "setupvibe", "args": ["wsl", "mcp"] } } }
```

`{{bin}} mcp install` registers the server in Claude Code, Codex and OpenCode with the `wsl mcp` arguments, as in the block above, so the client stays on WSL even without a saved edition.

## List without starting

```powershell
{{bin}} mcp --list
{{bin}} mcp --list --json
```

The list shows each tool's name and description, each resource URI and the prompt, in the order the server registers them.

## Tools

### Tool `about`

**Purpose.** Identify the binary serving the session: name, edition, version, runtime, platform, data folder and credits.

**Input.**

| Field | Type | Required | Default | Effect |
| --- | --- | --- | --- | --- |
| `edition` | enum | no | edition the `mcp` was started with, then the saved one, then `windows` on Windows | `remote`, `macos`, `windows`, `wsl`, `omarchy`, `linux` or `server`. Edition of this call. |

**Output.** `bin`, `title`, `version`, `description`, `author`, `site`, `repository`, `license`, `executable`, `runtime`, `platform`, `system`, `pid`, `dataDir` and `credits`.

**Effects and permissions.** Read-only, no network.

**Refusals and limits.** No edition resolved (none saved, outside Windows and macOS): `exitCode` 15.

**Examples.**

- `about {}`: checks the version before suggesting a command.
- `about { "edition": "wsl" }`: title `SetupVibe WSL`.
- `about { "edition": "windows" }`: identity through the native edition.
- `about {}` com `SETUPVIBE_HOME` definida: `dataDir` shows the alternate folder.
- `about {}` e o campo `platform`: `win32-x64` on the host.

### Tool `exit_codes`

**Purpose.** Return the fixed exit-code table.

**Input.**

| Field | Type | Required | Default | Effect |
| --- | --- | --- | --- | --- |
| `edition` | enum | no | edition the `mcp` was started with, then the saved one, then `windows` on Windows | `remote`, `macos`, `windows`, `wsl`, `omarchy`, `linux` or `server`. Edition of this call. |

**Output.** `codes`, with the `code`, `name` and `description` of each code.

**Effects and permissions.** Read-only. `edition` is accepted and does not change the result.

**Refusals and limits.** No refusal of its own.

**Examples.**

- `exit_codes {}`: 20 is `REBOOT_PENDING`: restart Windows.
- `exit_codes { "edition": "wsl" }`: same table.
- `exit_codes {}` para o código 30: `LOCKED`: another WSL operation.
- `exit_codes {}` para o código 10: `PARTIAL`: `check` with a pending host.
- `exit_codes {}` para o código 11: `UNSUPPORTED_SYSTEM`: outside a Windows client.

### Tool `skill`

**Purpose.** Return the edition's embedded documentation in Markdown, whole or by topic.

**Input.**

| Field | Type | Required | Default | Effect |
| --- | --- | --- | --- | --- |
| `edition` | enum | no | edition the `mcp` was started with, then the saved one, then `windows` on Windows | `remote`, `macos`, `windows`, `wsl`, `omarchy`, `linux` or `server`. Edition of this call. |
| `topic` | enum | no | everything | `cli`, `tui`, `mcp`, `config`, `exit-codes`, `troubleshooting`, `migration`, `inventory` or `reference`. |

**Output.** Text in `content[0].text`, without `structuredContent`.

**Effects and permissions.** Read-only.

**Refusals and limits.** A topic outside the list: a protocol validation error.

**Examples.**

- `skill { "topic": "cli" }`: commands before suggesting one.
- `skill { "edition": "wsl", "topic": "mcp" }`: this manual.
- `skill { "topic": "troubleshooting" }`: symptom and fix.
- `skill { "topic": "inventory" }`: the single item, `wsl`.
- `skill {}`: everything.

### Tool `config_list`

**Purpose.** List the effective `settings.json` keys and the schema.

**Input.**

| Field | Type | Required | Default | Effect |
| --- | --- | --- | --- | --- |
| `edition` | enum | no | edition the `mcp` was started with, then the saved one, then `windows` on Windows | `remote`, `macos`, `windows`, `wsl`, `omarchy`, `linux` or `server`. Edition of this call. |

**Output.** `file`, `values` (dot-notation key and value) and `schema`.

**Effects and permissions.** Read-only. No tool writes configuration.

**Refusals and limits.** Invalid `settings.json`: a tool error with the message.

**Examples.**

- `config_list {}`: values and schema.
- `config_list { "edition": "wsl" }`: same file for every edition.
- `config_list {}` e `values["tui.initialTab"]`: initial module.
- `config_list {}` e `file`: path in the Windows profile.
- `config_list {}` e `schema`: types and defaults.

### Tool `config_get`

**Purpose.** Read the value of a key.

**Input.**

| Field | Type | Required | Default | Effect |
| --- | --- | --- | --- | --- |
| `edition` | enum | no | edition the `mcp` was started with, then the saved one, then `windows` on Windows | `remote`, `macos`, `windows`, `wsl`, `omarchy`, `linux` or `server`. Edition of this call. |
| `key` | string | yes | – | Dot-notation key, such as `output.format`. |

**Output.** `key`, `value` (or `null`) and `exists`.

**Effects and permissions.** Read-only.

**Refusals and limits.** A missing key: `isError: true` with `exists: false`.

**Examples.**

- `config_get { "key": "tui.initialTab" }`: initial module.
- `config_get { "key": "output.format" }`: default format.
- `config_get { "key": "tui.theme" }`: palette.
- `config_get { "edition": "wsl", "key": "tui.language" }`: language.
- `config_get { "key": "nao.existe" }`: `exists: false`.

### Tool `credentials_status`

**Purpose.** Report the vault without revealing values.

**Input.**

| Field | Type | Required | Default | Effect |
| --- | --- | --- | --- | --- |
| `edition` | enum | no | edition the `mcp` was started with, then the saved one, then `windows` on Windows | `remote`, `macos`, `windows`, `wsl`, `omarchy`, `linux` or `server`. Edition of this call. |

**Output.** `file`, `exists`, `masterKeySource`, `count` and `names`.

**Effects and permissions.** Read-only. No tool returns a credential value.

**Refusals and limits.** No refusal of its own.

**Examples.**

- `credentials_status {}`: names and key source.
- `credentials_status { "edition": "wsl" }`: same vault.
- `credentials_status {}` e `count`: how many exist.
- `credentials_status {}` e `masterKeySource`: `env`, `file` or `none`.
- `credentials_status {}` antes de pedir `credentials set`: checks whether the name exists.

### Tool `wsl_distro`

**Purpose.** Manage WSL 2 on the host: `doctor`, `init` and the distribution actions. Writes start from a dry run.

**Input.**

| Field | Type | Required | Default | Effect |
| --- | --- | --- | --- | --- |
| `edition` | enum | no | `mcp` edition, then the saved one, then `windows` | `windows` or `wsl`. Both run the WSL edition CLI. |
| `operation` | object | yes | – | The operation, picked by `operation.action`; the fields depend on the action, in the table below. |

`operation.action` picks the action:

| `action` | Fields | What it does |
| --- | --- | --- |
| `doctor` | – | host diagnosis |
| `list` | `available` | registered distributions, or the online catalog with `available: true` |
| `status` | `name` | registration and guest state |
| `init` | `name` (optional), `dry_run`, `confirm` | enables WSL 2 and creates or adopts Debian |
| `install` | `name`, `dry_run`, `confirm` | installs or adopts Debian |
| `start` | `name`, `dry_run`, `confirm` | starts the distribution |
| `stop` | `name`, `dry_run`, `confirm` | shuts the distribution down |
| `export` | `name`, `file`, `dry_run`, `confirm` | exports to a new file |
| `import` | `name`, `file`, `dir`, `dry_run`, `confirm` | imports as a new distribution |
| `provision` | `name`, `user`, `ssh_key`, `nopasswd`, `dry_run`, `confirm` | prepares Remote in the guest |
| `remove` | `name`, `confirm_name`, `dry_run`, `confirm` | erases the distribution |

Fields of `operation`:

| `operation` field | Type | Effect |
| --- | --- | --- |
| `action` | enum, required | one of the actions above |
| `name` | string | distribution name: a letter or digit, then letters, digits, `_`, `.`, `-` or spaces, up to 128 characters, no leading or trailing space |
| `available` | boolean | in `list`, queries the online catalog |
| `file` | string | absolute path on a Windows drive |
| `dir` | string | import target folder, on a Windows drive |
| `user` | string | personal Linux login in the guest |
| `ssh_key` | string | public key file on a Windows drive; MCP does not accept the key as text |
| `nopasswd` | boolean | passwordless sudo during the preparation |
| `confirm_name` | string | in `remove`, repeats the exact name |
| `dry_run` | boolean, default `true` | returns the plan without changes |
| `confirm` | boolean, default `false` | the person saw the plan and confirmed |

**Output.** `{ ok, edition, exitCode, dryRun, data }`, with `dryRun` only for writes; `data` is the command's `data`. On error, `{ ok: false, exitCode, error: { code, name, message }, edition }`, without `details`, which may carry guest diagnostics.

**Effects and permissions.** `dry_run: true` (default) runs the command's `--dry-run` and returns the plan. `start`, `stop` and `export` have no CLI preview: the dry run returns one `run` step with the argv, running nothing. Applying needs `dry_run: false` and `confirm: true`; `remove` also needs `confirm_name` equal to `name`. Reads (`doctor`, `list`, `status`) run at once. There is no shell action.

**Refusals and limits.** An edition other than `windows` and `wsl`, no `confirm` when applying, or a different `confirm_name`: `exitCode` 2. A host other than a Windows x64 client: `exitCode` 11. Other codes come from the command, such as 6, 20 and 30.

**Examples.**

- `wsl_distro { "operation": { "action": "doctor" } }`: host diagnosis.
- `wsl_distro { "operation": { "action": "init" } }`: `init` plan with `Debian`.
- `wsl_distro { "operation": { "action": "provision", "name": "Debian", "user": "ana", "dry_run": false, "confirm": true } }`: prepares Remote after the approved plan.
- `wsl_distro { "edition": "windows", "operation": { "action": "list", "available": true } }`: online catalog through the Windows edition.
- `wsl_distro { "operation": { "action": "remove", "name": "Lab", "confirm_name": "Lab", "dry_run": false, "confirm": true } }`: removes the confirmed distribution.

### Tool `system`

**Purpose.** Run the edition's `system --no-update-check`.

**Input.**

| Field | Type | Required | Default | Effect |
| --- | --- | --- | --- | --- |
| `edition` | enum | no | edition the `mcp` was started with, then the saved one, then `windows` on Windows | `remote`, `macos`, `windows`, `wsl`, `omarchy`, `linux` or `server`. Edition of this call. |

**Output.** The CLI envelope with `exitCode`: `{ exitCode, ok, command, data }` or `{ exitCode, ok: false, error }`. `data` holds the detected Windows, as in the CLI.

**Effects and permissions.** Read-only.

**Refusals and limits.** Outside a Windows x64 client, the WSL edition refuses with `exitCode` 11.

**Examples.**

- `system {}`: Windows and variant.
- `system { "edition": "wsl" }`: through the WSL edition.
- `system {}` e `data.windowsProduct`: `WinNT` on a client.
- `system {}` e `data.version`: Windows build.
- `system {}` e `data.modules`: `["wsl"]`.

### Tool `list`

**Purpose.** Run the edition's `list`. In WSL, it lists the registered distributions.

**Input.**

| Field | Type | Required | Default | Effect |
| --- | --- | --- | --- | --- |
| `edition` | enum | no | edition the `mcp` was started with, then the saved one, then `windows` on Windows | `remote`, `macos`, `windows`, `wsl`, `omarchy`, `linux` or `server`. Edition of this call. |

**Output.** The CLI envelope with `exitCode`: `{ exitCode, ok, command, data }` or `{ exitCode, ok: false, error }`. In WSL, `data` holds `source` and `items`, like `distro list`.

**Effects and permissions.** Read-only.

**Refusals and limits.** The WSL `list` has no `--category`, so the tool has no `category` field when the server is started by `setupvibe wsl mcp`. With the server started without an edition, `category` in a WSL call returns `exitCode` 2. Outside a Windows x64 client, the WSL edition refuses with `exitCode` 11.

**Examples.**

- `list {}`: registered distributions.
- `list { "edition": "wsl" }`: same list, explicit edition.
- `list { "edition": "wsl", "category": "system" }` with the server started without an edition: `exitCode` 2.
- `list {}` and `data.items[].state`: `running` or `stopped`.
- `list { "edition": "windows" }`: native inventory of the Windows edition.

### Tool `check`

**Purpose.** Run the edition's `check`. In WSL, it checks whether the host is ready.

**Input.**

| Field | Type | Required | Default | Effect |
| --- | --- | --- | --- | --- |
| `edition` | enum | no | edition the `mcp` was started with, then the saved one, then `windows` on Windows | `remote`, `macos`, `windows`, `wsl`, `omarchy`, `linux` or `server`. Edition of this call. |

**Output.** The CLI envelope with `exitCode`: `{ exitCode, ok, command, data }` or `{ exitCode, ok: false, error }`. In WSL, `data` is the `doctor` one, with `ready`.

**Effects and permissions.** Read-only.

**Refusals and limits.** A pending host: `exitCode` 10 and `isError: true`. The WSL `check` takes no IDs, so the tool has no `items` field when the server is started by `setupvibe wsl mcp`; without an edition at startup, `items` in a WSL call returns `exitCode` 2. Outside a Windows x64 client, the WSL edition refuses with `exitCode` 11.

**Examples.**

- `check {}`: 0 ready, 10 pending.
- `check { "edition": "wsl" }`: explicit edition.
- `check { "edition": "wsl", "items": ["wsl"] }` with the server started without an edition: `exitCode` 2.
- `check {}` e `data.reboot`: pending restart.
- `check {}` e `data.installed`: `wsl.exe` present.

### Tool `upgrade`

**Purpose.** Reads the root `SEMVER` file on the `v2` branch on GitHub (with `version.json` as fallback for `minimum` and `changelog`), previews the upgrade plan in `dry_run`, and replaces the compiled binary with the `v<SEMVER>` release verified against `SHA256SUMS`.

**Input.**

| Field | Type | Required | Default | Effect |
| --- | --- | --- | --- | --- |
| `edition` | enum | no | the `mcp` edition, then the saved one, then the native one | Edition for this call: `remote`, `macos`, `windows`, `wsl`, `omarchy`, `linux` or `server`. |
| `dry_run` | boolean | no | `true` | `true` returns the plan (`--dry-run`) without downloading or modifying the binary; `false` performs the upgrade when `confirm: true`. |
| `confirm` | boolean | no | `false` | Confirms replacing the binary when `dry_run` is `false`. |
| `check` | boolean | no | `false` | Forwards `--check` to the CLI and only reports whether `SEMVER` has a newer version. |
| `channel` | enum | no | none | Fallback channel in `version.json` (`stable` or `beta`). |

**Output.** Envelope with `data.current`, `data.latest`, `data.updateAvailable`, `data.source` and `data.steps` in the plan, or `data.upgraded`, `data.path` and `data.signature` after replacing the binary.

**Effects and permissions.** With `dry_run: true` or `check: true`, only queries the network and updates the check cache. With `dry_run: false` and `confirm: true`, downloads the `v<SEMVER>` release binary, verifies `SHA256SUMS` (and Sigstore when `cosign` is installed) and atomically replaces the executable; needs write permission on the binary directory.

**Refusals and limits.** Without `confirm: true` for `dry_run: false` returns 2 (`USAGE`). Running from source returns 2 (`USAGE`). Network failure, checksum mismatch or invalid signature returns 5 (`NETWORK_OR_API`). Missing write permission returns 7 (`PERMISSION`). Platform without an asset returns 11 (`UNSUPPORTED_SYSTEM`).

**Examples.**

- **Check for a newer version:** `upgrade { "check": true }` reads `SEMVER` and returns `current`, `latest` and `updateAvailable`.
- **Preview the plan without changing the binary:** `upgrade {}` runs with `dry_run: true` and returns the download, verify and replace steps.
- **Apply a confirmed upgrade:** `upgrade { "dry_run": false, "confirm": true }` downloads the `v<SEMVER>` release, verifies `SHA256SUMS` and replaces the executable.
- **Observe refusal without confirmation:** `upgrade { "dry_run": false }` returns a usage error asking for `confirm: true`.
- **Use beta as fallback channel:** `upgrade { "check": true, "channel": "beta" }` passes `--channel beta` for `version.json`.

### Tool `health`

**Purpose.** In WSL, run the edition's `doctor`, because the host has no SetupVibe stack of its own.

**Input.**

| Field | Type | Required | Default | Effect |
| --- | --- | --- | --- | --- |
| `edition` | enum | no | edition the `mcp` was started with, then the saved one, then `windows` on Windows | `remote`, `macos`, `windows`, `wsl`, `omarchy`, `linux` or `server`. Edition of this call. |

**Output.** The CLI envelope with `exitCode`: `{ exitCode, ok, command, data }` or `{ exitCode, ok: false, error }`. `data` holds the `doctor` fields.

**Effects and permissions.** Read-only.

**Refusals and limits.** Outside a Windows x64 client, the WSL edition refuses with `exitCode` 11.

**Examples.**

- `health {}`: WSL diagnosis.
- `health { "edition": "wsl" }`: explicit edition.
- `health {}` e `data.ready`: host ready or not.
- `health {}` e `data.firmware`: firmware virtualization.
- `health { "edition": "windows" }`: findings of the Windows edition.

### Tool `doctor`

**Purpose.** Run the edition's `doctor`.

**Input.**

| Field | Type | Required | Default | Effect |
| --- | --- | --- | --- | --- |
| `edition` | enum | no | edition the `mcp` was started with, then the saved one, then `windows` on Windows | `remote`, `macos`, `windows`, `wsl`, `omarchy`, `linux` or `server`. Edition of this call. |

**Output.** The CLI envelope with `exitCode`: `{ exitCode, ok, command, data }` or `{ exitCode, ok: false, error }`. In WSL, `data` holds `client`, `firmware`, `hypervisor`, `reboot`, `installed`, `ready`, `status` and `version`.

**Effects and permissions.** Read-only.

**Refusals and limits.** A failed Windows reading: `exitCode` 3. Outside a Windows x64 client, the WSL edition refuses with `exitCode` 11.

**Examples.**

- `doctor {}`: host state.
- `doctor { "edition": "wsl" }`: explicit edition.
- `doctor {}` e `data.status`: `wsl.exe --status` output.
- `doctor {}` e `data.reboot`: pending restart.
- `doctor {}` e `data.hypervisor`: hypervisor present.

### Tool `report`

**Purpose.** Run the edition's `report` and return the Markdown.

**Input.**

| Field | Type | Required | Default | Effect |
| --- | --- | --- | --- | --- |
| `edition` | enum | no | edition the `mcp` was started with, then the saved one, then `windows` on Windows | `remote`, `macos`, `windows`, `wsl`, `omarchy`, `linux` or `server`. Edition of this call. |

**Output.** The CLI envelope with `exitCode`: `{ exitCode, ok, command, data }` or `{ exitCode, ok: false, error }`. `data.markdown`.

**Effects and permissions.** Read-only; the tool writes no file.

**Refusals and limits.** Outside a Windows x64 client, the WSL edition refuses with `exitCode` 11.

**Examples.**

- `report {}`: report for an issue.
- `report { "edition": "wsl" }`: explicit edition.
- `report {}` junto de `doctor {}`: the report lacks the WSL diagnosis.
- `report {}` e `data.markdown`: text ready to paste.
- `report { "edition": "windows" }`: report of the Windows edition.

### Tool `init`

**Purpose.** Run the edition's `init`. In WSL, it enables WSL 2 and creates or adopts Debian under the default name.

**Input.**

| Field | Type | Required | Default | Effect |
| --- | --- | --- | --- | --- |
| `edition` | enum | no | edition the `mcp` was started with, then the saved one, then `windows` on Windows | `remote`, `macos`, `windows`, `wsl`, `omarchy`, `linux` or `server`. Edition of this call. |
| `dry_run` | boolean | no | `true` | Preview without changes. |

**Output.** The CLI envelope with `exitCode`: `{ exitCode, ok, command, data }` or `{ exitCode, ok: false, error }`. With `dry_run`, the plan; in the run, the distribution record.

**Effects and permissions.** With `dry_run: false`, the effects of the CLI `init`. It asks for no `confirm`: prefer `wsl_distro`, which requires confirmation.

**Refusals and limits.** The `user`, `ssh_key` and `nopasswd` fields exist only in the Remote `init`; with the server started without an edition, sending them in a WSL call returns `exitCode` 2. A pending restart: 20. No elevation for the Windows features: 7. Outside a Windows x64 client, the WSL edition refuses with `exitCode` 11.

**Examples.**

- `init {}`: `init` plan.
- `init { "edition": "wsl", "dry_run": true }`: explicit plan.
- `init { "dry_run": false }`: applies without confirmation.
- `init { "edition": "wsl", "user": "ana" }` with the server started without an edition: `exitCode` 2.
- `init {}` and `data.steps`: the steps `init` would run.

### Tool `migration_status`

**Purpose.** Says whether the migration from SetupVibe 1 is possible in this edition and what it would change. It is the same read of the Migration screen of the TUI, of the `/migrate` page of the web and of `GET /api/v1/migration`.

**Input.**

| Field | Type | Required | Default | Effect |
| --- | --- | --- | --- | --- |
| `edition` | enum | no | edition the `mcp` was started with, then the saved one, then `windows` on Windows | `remote`, `macos`, `windows`, `wsl`, `omarchy`, `linux` or `server`. Edition of this call. |

**Output.** `ok`, `available` and `reason` (`available`, `not-found`, `migrated` or `no-capability`), `edition`, `target` (the SetupVibe 2 edition that takes over the install), `v1` with `found`, `edition` and `traces`, `files` (path, action and how many lines move to the `.local` file), `moved` with the lines of `~/.zshrc` and `~/.tmux.conf` that move to the `.local` files, secrets as `****`, `duplicates` (what `--remove-legacy` removes), `linuxbrew`, `migrated` with the date of a previous migration and `command`, the terminal command. Paths inside the home come out as `~/`.

**Effects and permissions.** Read only. It does not run `migrate` nor write a file.

**Refusals and limits.** It does not refuse: this edition has no `migrate` command, so it returns `available: false` and `reason: "no-capability"`. The migration from SetupVibe 1 is done by the Remote, macOS, Windows, Linux and Server editions. The run is the `migrate` tool.

**Examples.**

- **Know whether there is something to migrate:** `migration_status {}` returns `available` and `reason`.
- **See the lines that change file:** `migration_status {}` returns `moved.zshrc` with `export GITHUB_TOKEN=****` masked.
- **Choose the duplicates:** `migration_status {}` lists in `duplicates` the ids accepted by `remove_legacy` of the `migrate` tool.
- **Check after migrating:** `migration_status {}` returns `reason: "migrated"` and `migrated.at`.
- **Ask about another edition:** `migration_status { "edition": "omarchy" }` returns `reason: "no-capability"`.

### Tool `logs`

**Purpose.** List the runs in `~/.setupvibe/logs` and return the events of one.

**Input.**

| Field | Type | Required | Default | Effect |
| --- | --- | --- | --- | --- |
| `edition` | enum | no | edition the `mcp` was started with, then the saved one, then `windows` on Windows | `remote`, `macos`, `windows`, `wsl`, `omarchy`, `linux` or `server`. Edition of this call. |
| `run` | string | no | the newest run | Log file name, as listed in `runs`. |

**Output.** `ok`, `runs`, `run`, `events` and `failed`.

**Effects and permissions.** Read-only.

**Refusals and limits.** An unknown `run`: `isError: true` with the list. Outside a Windows x64 client, the WSL edition refuses with `exitCode` 11.

**Examples.**

- `logs {}`: newest run.
- `logs { "edition": "wsl" }`: explicit edition.
- `logs { "run": "2026-12-06-mcp-install.log" }`: one run.
- `logs {}` e `failed`: failed events.
- `logs {}` e `runs`: available names.

### Tool `tailscale`

**Purpose.** Read the local Tailscale client, without the API.

**Input.**

| Field | Type | Required | Default | Effect |
| --- | --- | --- | --- | --- |
| `edition` | enum | no | edition the `mcp` was started with, then the saved one, then `windows` on Windows | `remote`, `macos`, `windows`, `wsl`, `omarchy`, `linux` or `server`. Edition of this call. |

**Output.** `ok`, `installed` and the client state, peers, serve and health.

**Effects and permissions.** Read-only.

**Refusals and limits.** Missing client: `installed: false`, without an error. Outside a Windows x64 client, the WSL edition refuses with `exitCode` 11.

**Examples.**

- `tailscale {}`: client state on Windows.
- `tailscale { "edition": "wsl" }`: explicit edition.
- `tailscale {}` e `installed`: client present.
- `tailscale {}` e os pares: tailnet machines.
- `tailscale {}` e a saúde: client warnings.

### Tool `machine`

**Purpose.** Take one reading of the machine, with one second between samples.

**Input.**

| Field | Type | Required | Default | Effect |
| --- | --- | --- | --- | --- |
| `edition` | enum | no | edition the `mcp` was started with, then the saved one, then `windows` on Windows | `remote`, `macos`, `windows`, `wsl`, `omarchy`, `linux` or `server`. Edition of this call. |
| `processes` | integer | no | `8` | How many processes to return, from 0 to 50. |

**Output.** `ok`, `info` and `live`.

**Effects and permissions.** Read-only. Takes about one second.

**Refusals and limits.** On Windows, fields that depend on `/proc` and `df` (disks, swap and network rates) stay empty. Outside a Windows x64 client, the WSL edition refuses with `exitCode` 11.

**Examples.**

- `machine {}`: eight processes.
- `machine { "processes": 0 }`: no processes.
- `machine { "processes": 20 }`: twenty processes.
- `machine { "edition": "wsl" }`: explicit edition.
- `machine {}` e `info`: host and uptime.

### Tool `ansible_projects`

**Purpose.** Reads the Ansible projects of this machine: environments, groups, machines, variables, names of the secrets, open passwords in the files, state of the keys, playbooks, execution history, roles and collections, modules, ready templates and diagnosis. It never brings the value of a secret or a key.

**Input.**

- `resource`: `projects`, `project`, `inventory`, `host`, `secrets`, `secret_scan`, `keys`, `doctor`, `playbooks`, `playbook`, `runs`, `run`, `galaxy`, `modules`, `module`, `templates` or `template`; required: yes; default: none. What to read.
- `project`: string; required: no; default: none. Name of the project; not needed when there is only one, except in `project`, which needs it. Not for `projects`, `run`, `templates` or `template`.
- `environment`: string; required: no; default: none. Only in `inventory`, `host`, `secrets` and `playbook`: environment of the project; not needed when it has only one.
- `host`: string; required: no; default: none. Only in `host`, required there, and in `secrets`: machine of the inventory.
- `group`: string; required: no; default: none. Only in `secrets`: group that owns the secrets. It does not go with `host`.
- `file`: string; required: no; default: none. Only in `playbook`, and required there: playbook file path inside the project.
- `status`: `running`, `succeeded`, `failed`, `cancelled`, `timed_out` or `interrupted`; required: no; default: none. Only in `runs`: filters executions by status.
- `limit`: integer; required: no; default: `50`. In `runs`, maximum number of executions returned; in `modules`, modules in a page. From 1 to 200.
- `search`: string; required: no; default: none. Only in `modules`: words of the name or of the summary, in English.
- `page`: integer; required: no; default: `1`. Only in `modules`: page, from 1.
- `module`: string; required: no; default: none. Only in `module`, and required there: full name, such as `community.general.ufw`.
- `template`: string; required: no; default: none. Only in `template`, and required there: id from `templates`.
- `execution`: string; required: no; default: none. Only in `run`, and required there: execution identifier from `runs`.
- `since`: string; required: no; default: none. Only in `runs` and `run`: filters by relative duration (`15m`, `1h`, `1d`) or ISO-8601 timestamp.
- `max_events`: integer; required: no; default: `100`. Only in `run`: maximum number of newest events returned, from 1 to 200.

Common field: `edition`, optional text with the edition of the request; without it, the edition of the connection applies.

**Output.** Envelope with the same `data` as the command: `projects` (`ansible project list`), `project` (`project show`), `inventory` (`inventory show`), `host` (`host show`), `secrets` (`secret list`), `secret_scan` (`secret scan`), `keys` (`key list`), `doctor`, `playbooks` (`playbook list`), `playbook` (`playbook show`), `runs` (`history list`), `run` (`history show`), `galaxy` (`galaxy list`), `modules` (`module list`), `module` (`module show`), `templates` (`template list`) and `template` (`template show`). In `run`, events come newest first up to `max_events` (default 100, max 200) and capped at 64 KiB; when cut, `eventsTruncated` is `true`. `(secret)` takes the place of the value of a secret.

**Effects and permissions.** Read-only. It reads the folder of the project, the SetupVibe vault and the execution history with the account that runs the server. `inventory`, `host`, `playbook`, `galaxy`, `modules` and `module` need Ansible installed; `playbooks` reads only the YAML files, and `templates` and `template` come in the binary. It does not connect to the machines or use the network.

**Refusals and limits.** The value of a secret and the key do not go through here because the agent would see them, and the conversation could keep them. To see a value, a person uses `ansible secret show --reveal` in the terminal. A field of another `resource`, a missing required field, an invalid `since` or `group` with `host` returns `2`. A short name in `module` returns `2`. A project, environment, machine, playbook, execution, module or template that does not exist, or a missing Ansible, returns `6`. The first search in `modules` may take some seconds. `doctor` returns `3` when there is a problem, with the full list.

**Examples.**

- **List the projects:** `ansible_projects { "resource": "projects" }` brings the name, the folder and the environments of each one.
- **See the machines:** `ansible_projects { "resource": "inventory", "project": "infra", "environment": "production" }` brings machines, groups and names of secrets.
- **See a machine:** `ansible_projects { "resource": "host", "host": "web-01" }` brings the variables in use and the file of each one.
- **List the playbooks:** `ansible_projects { "resource": "playbooks", "project": "infra" }` lists the playbooks and their targets without calling Ansible.
- **Inspect a playbook:** `ansible_projects { "resource": "playbook", "project": "infra", "environment": "production", "file": "playbooks/site.yml" }` brings tasks, tags and reached machines without connecting.
- **Read execution history:** `ansible_projects { "resource": "runs", "project": "infra", "status": "failed", "since": "24h" }` lists failed executions from the last 24 hours.
- **Read events of one run:** `ansible_projects { "resource": "run", "execution": "0194b1a2-0000-7000-8000-000000000001", "max_events": 50 }` returns the 50 newest masked events.
- **Find open passwords:** `ansible_projects { "resource": "secret_scan", "project": "infra" }` brings the file, the line and the reason, without the value.
- **Check the keys:** `ansible_projects { "resource": "keys", "project": "infra" }` tells if each key opens the files and when it was copied.
- **Diagnose:** `ansible_projects { "resource": "doctor", "project": "infra" }` brings the problems with the solution of each one.
- **See what is missing:** `ansible_projects { "resource": "galaxy", "project": "infra" }` brings the roles and collections, with `missing` on what was requested and is not installed.
- **Look for a module:** `ansible_projects { "resource": "modules", "project": "infra", "search": "firewall", "limit": 20 }` brings up to 20 modules with the summary of each one.
- **Read the options of a module:** `ansible_projects { "resource": "module", "module": "ansible.builtin.user" }` brings options, defaults, accepted values and examples.
- **Get to know a template:** `ansible_projects { "resource": "template", "template": "vps-setup" }` brings variables, names of the secrets, tasks and warnings.

### Tool `ansible_action`

**Purpose.** Registers or creates an Ansible project, changes machines, groups and open variables, generates a missing secret, encrypts an open value, tests the connection, reads machine data, checks syntax, simulates, runs, retries or cancels playbooks, runs ad-hoc commands, installs, upgrades or removes roles and collections, checks and corrects the files and applies a template. Returns only the plan by default.

**Input.**

- `resource`: `project`, `host`, `group`, `variable`, `secret`, `connection`, `playbook`, `adhoc`, `galaxy`, `lint` or `template`; required: yes; default: none. What to change, connect to or execute.
- `action`: `add`, `init`, `set`, `remove`, `generate`, `protect`, `ping`, `facts`, `syntax`, `simulate`, `run`, `retry`, `cancel`, `install`, `upgrade`, `fix` or `apply`; required: yes; default: none. What to do: `add` or `init` in `project`; `add`, `set` or `remove` in `host`; `add` or `remove` in `group`; `set` or `remove` in `variable`; `generate` or `protect` in `secret`; `ping` or `facts` in `connection`; `syntax`, `simulate`, `run`, `retry` or `cancel` in `playbook`; `run` in `adhoc`; `install`, `upgrade` or `remove` in `galaxy`; `run` or `fix` in `lint`; `apply` in `template`.
- `project`: string; required: no; default: none. Name of the project; not needed when there is only one. Not for `project`, which uses `name`.
- `environment`: string; required: no; default: none. Environment of the project; not needed when it has only one. Not for `project`, `playbook retry`, `playbook cancel`, `galaxy` or `lint`.
- `host`: string; required: no; default: none. Required in `host` and in `connection facts`: the machine. In `variable` and `secret`, the machine that owns the value.
- `group`: string; required: no; default: none. Required in `group`: the group. In `variable` and `secret`, the group that owns the value. It does not go with `host`.
- `name`: string; required: no; default: none. Name of the variable or of the secret; required in `variable` and in `secret protect`. In `project`, the name to register; without it, the one of the folder applies. Required in `galaxy remove`: the role or the collection. `galaxy install` and `upgrade` take no name.
- `path`: string; required: no; default: none. Only in `project`, and required there: the folder, starting with `/` or `~/`.
- `environments`: array; required: no; default: none. Only in `project init`: environments to create; without it, `production`.
- `address`: string; required: no; default: none. Only in `host add` and `host set`: IP address or host name.
- `user`: string; required: no; default: none. Only in `host add` and `host set`: SSH account.
- `port`: integer; required: no; default: none. Only in `host add` and `host set`: SSH port, from 1 to 65535.
- `groups`: array; required: no; default: none. Only in `host add` and `host set`: existing groups that receive the machine.
- `remove_groups`: array; required: no; default: none. Only in `host set`: groups that the machine leaves.
- `parent`: string; required: no; default: none. Only in `group add`: group that will hold the new one.
- `value`: string; required: no; default: none. Only in `variable set`, and required there: an open value, never a secret.
- `as`: `become` or `ssh`; required: no; default: none. Only in `secret generate`, in the place of `name`: the sudo password or the one of the login.
- `length`: integer; required: no; default: none. Only in `secret generate`: how many letters and digits, from 12 to 512; without it, 32.
- `file`: string; required: no; default: none. Required in `secret protect` and in `playbook syntax`, `simulate` and `run`: file path inside the project. In `template apply`, name of the playbook to create in `playbooks/`; without it, the id of the template applies.
- `line`: integer; required: no; default: none. Only in `secret protect`: line of the name, when it repeats in the file.
- `to`: string; required: no; default: none. Only in `secret protect`: name for the secret; without it, the one of the variable applies.
- `limit`: string; required: no; default: none. Only in `connection ping` and in `playbook simulate` and `run`: only these machines or groups, such as `web` or `web:!web-02`.
- `expect`: string; required: no; default: none. The `digest` of the plan that the person read: it refuses to write if the files changed since then. Not for `project`, `connection`, `playbook`, `adhoc` or `lint run`.
- `execution`: string; required: no; default: none. Required in `playbook retry` and `playbook cancel`: execution identifier from `ansible_projects` with `resource: "runs"`.
- `tags`: array; required: no; default: none. Only in `playbook simulate` and `run`: runs only tasks with these tags.
- `skip_tags`: array; required: no; default: none. Only in `playbook simulate` and `run`: skips tasks with these tags.
- `vars`: array or object; required: no; default: none. Only in `playbook simulate` and `run`: extra variables as `name=value` strings or a key-value map. Secrets are refused.
- `start_at`: string; required: no; default: none. Only in `playbook simulate` and `run`: starts at the task with this exact name.
- `timeout`: integer; required: no; default: `3600`. Only in `playbook simulate`, `run`, `retry` and `adhoc run`: timeout in seconds, from 1 to 86400.
- `diff`: boolean; required: no; default: `false`. Only in `playbook run`: shows file differences during execution.
- `target`: string; required: no; default: none. Required in `adhoc run`: machine or group pattern, such as `all`, `web` or `web-01`. In `template apply`, the group or the machine of the playbook; not needed when the environment has only one group.
- `module`: string; required: no; default: `command`. Only in `adhoc run`: Ansible module to run.
- `args`: string; required: no; default: none. Only in `adhoc run`: arguments passed to the module. Secrets are refused.
- `kind`: `role` or `collection`; required: no; default: none. Only in `galaxy remove`, and required there: what to remove.
- `folder`: string; required: no; default: none. Only in `galaxy remove`: folder that holds the item, when it is in more than one.
- `rules`: array; required: no; default: all. Only in `lint fix`: rules to correct. The YAML is always reformatted.
- `template`: string; required: no; default: none. Only in `template apply`, and required there: id from `ansible_projects` with `resource: "templates"`.
- `variables`: object; required: no; default: none. Only in `template apply`: variables of the template, by name, with lists as lists. Secrets are refused.
- `dry_run`: boolean; required: no; default: `true`. When `true` (default), returns only the plan without connecting or changing anything.
- `confirm`: boolean; required: no; default: `false`. Must be `true` together with `dry_run: false` to apply or execute (except `playbook syntax` and `lint run`, which are read-only).

Common field: `edition`, optional text with the edition of the request; without it, the edition of the connection applies.

**Output.** With `dry_run: true` (default), returns only the plan without connecting to machines: file diffs with `digest` (for local edits) or reached machines, tasks, tags, variables and warnings (for `playbook` and `adhoc`). In `galaxy`, the plan has the requests or the folders; in `lint fix` and `template apply`, the difference of each file. `lint run` always returns the result, with `ok: false` when there is something to correct. After confirming (`dry_run: false` and `confirm: true`), returns the same `data` as the command: per-machine summary, execution `id` recorded with actor `mcp` and masked events.

**Effects and permissions.** Local actions (`project`, `host`, `group`, `variable`, `secret`) never connect to machines and edit only project files or the SetupVibe registry. `galaxy install` and `upgrade` use the network and write to the folders of roles and collections; `galaxy remove` deletes a folder of this machine. `lint fix` and `template apply` write only in the project. `playbook syntax` and `lint run` are read-only locally and do not need `confirm`. `connection ping` and `facts` connect by SSH without changing anything. `playbook simulate` connects by SSH in `--check --diff` mode without applying changes (except tasks with `check_mode` disabled, warned in the plan). `playbook run` and `retry` connect by SSH and change machines. `adhoc run` connects by SSH and may change machines depending on the module. `playbook cancel` sends `SIGINT` to the local process without connecting by SSH and runs even while another execution is active. Nothing changes without `dry_run: false` and `confirm: true`.

**Refusals and limits.** Writing or showing the value of a secret, changing or removing a secret, removing a project and everything about keys stay out of this tool, because the agent would see the password or the key: a person does that in the CLI, in the TUI or in the web. `galaxy install` and `upgrade` bring only what `requirements.yml` asks for and refuse a name or an address: a person adds the request to the file first. `variable set`, `playbook` (`vars`), `template apply` (`variables`) and `adhoc` (`args`) refuse names or values that look like secrets without repeating the value, and `secret generate` refuses a secret that already exists. A combination that does not exist, a field of another action, a missing required field or `dry_run: false` without `confirm` returns `2`. A project, machine, group, playbook or execution that does not exist returns `6`; a file that changed since the plan, `3`; an environment without the right key, `4`; a machine that did not answer or failed, `5`. In `galaxy`, no network returns `5`, refused access, `4`, and any other Ansible failure, `1`. The confirmation is tied to the plan the person read only when you send its `digest` in `expect`.

**Examples.**

- **Create a project:** `ansible_action { "resource": "project", "action": "init", "path": "~/infra", "environments": ["production"] }` shows the files that would be created.
- **Add a machine:** `ansible_action { "resource": "host", "action": "add", "host": "web-01", "address": "10.0.0.11", "user": "deploy", "groups": ["web"], "dry_run": false, "confirm": true }` writes the machine in the inventory.
- **Set a variable:** `ansible_action { "resource": "variable", "action": "set", "name": "http_port", "value": "8080", "group": "web" }` shows the difference in the file of the group.
- **Generate a secret:** `ansible_action { "resource": "secret", "action": "generate", "name": "db_password", "length": 40, "dry_run": false, "confirm": true }` saves a random value without showing it.
- **Encrypt an open value:** `ansible_action { "resource": "secret", "action": "protect", "name": "smtp_password", "file": "inventory/production/group_vars/web/vars.yml" }` shows the plan of the change.
- **Test the connection:** `ansible_action { "resource": "connection", "action": "ping", "limit": "web", "dry_run": false, "confirm": true }` brings the result of each machine of the group.
- **Plan a simulation:** `ansible_action { "resource": "playbook", "action": "simulate", "project": "infra", "environment": "production", "file": "playbooks/site.yml" }` returns only the plan (default `dry_run: true`), without connecting.
- **Run a playbook:** `ansible_action { "resource": "playbook", "action": "run", "project": "infra", "environment": "production", "file": "playbooks/site.yml", "diff": true, "dry_run": false, "confirm": true }` applies the playbook and records the run in history.
- **Cancel an execution:** `ansible_action { "resource": "playbook", "action": "cancel", "execution": "0194b1a2-0000-7000-8000-000000000001", "dry_run": false, "confirm": true }` stops the running execution on this machine.
- **Run an ad-hoc command:** `ansible_action { "resource": "adhoc", "action": "run", "project": "infra", "environment": "production", "target": "web", "args": "uptime", "dry_run": false, "confirm": true }` runs `uptime` on the `web` group.
- **Plan the installation of the collections:** `ansible_action { "resource": "galaxy", "action": "install", "project": "infra" }` shows what would enter, without the network.
- **Check a project:** `ansible_action { "resource": "lint", "action": "run", "project": "infra" }` brings the findings by file, without `confirm`.
- **Correct the plan that was read:** `ansible_action { "resource": "lint", "action": "fix", "project": "infra", "rules": ["fqcn"], "expect": "<digest>", "dry_run": false, "confirm": true }` writes only if nothing changed since the plan.
- **Plan a template:** `ansible_action { "resource": "template", "action": "apply", "template": "server-check", "target": "web", "variables": { "disk_warn_percent": 70 } }` shows the playbook that would be created.

### Resource `setupvibe://inventory`

**Purpose.** The inventory of the server's default edition as JSON.

**Input.**

None. The edition is the server's, not a call's.

**Output.** `application/json` with `items`, `profiles`, `categories` and `repositories`. In WSL, one item: `wsl`.

**Effects and permissions.** Read-only.

**Refusals and limits.** No edition resolved: a protocol error.

**Examples.**

- ler `setupvibe://inventory` com o servidor iniciado por `setupvibe wsl mcp`: the `wsl` item.
- ler com `setupvibe mcp` sem edição salva no Windows: Windows edition inventory.
- conferir `profiles`: `essencial` and `remoto` with `wsl`.
- conferir `items[0].install.windows`: `config` method.
- conferir `categories`: only `system`.

### Resource `setupvibe://selection`

**Purpose.** This machine's `selection.json`.

**Input.**

None.

**Output.** `application/json` with `items`; empty when nothing was selected.

**Effects and permissions.** Read-only.

**Refusals and limits.** No refusal of its own.

**Examples.**

- ler `setupvibe://selection`: current selection.
- ler num host novo: empty `items`.
- ler depois da edição Windows: selected native items.
- comparar com `setupvibe://inventory`: what is missing.
- ler antes de `report`: selection context.

### Resource `setupvibe://about`

**Purpose.** The binary identity as JSON.

**Input.**

None.

**Output.** The same fields as the `about` tool.

**Effects and permissions.** Read-only.

**Refusals and limits.** No refusal of its own.

**Examples.**

- ler `setupvibe://about`: version.
- conferir `title`: `SetupVibe WSL` with the WSL server.
- conferir `dataDir`: data folder.
- conferir `executable`: path of `setupvibe.exe`.
- conferir `platform`: `win32-x64`.

### Resource `setupvibe://exit-codes`

**Purpose.** The exit-code table as JSON.

**Input.**

None.

**Output.** The same list as the `exit_codes` tool.

**Effects and permissions.** Read-only.

**Refusals and limits.** No refusal of its own.

**Examples.**

- ler `setupvibe://exit-codes`: 19 codes.
- procurar 20: `REBOOT_PENDING`.
- procurar 30: `LOCKED`.
- procurar 8: `NO_TTY`.
- procurar 6: `NOT_FOUND`.

### Resource `setupvibe://skill`

**Purpose.** The whole documentation in Markdown.

**Input.**

None.

**Output.** `text/markdown` with the eight topics and the generated reference.

**Effects and permissions.** Read-only.

**Refusals and limits.** No refusal of its own.

**Examples.**

- ler `setupvibe://skill`: everything at once.
- ler com o servidor da WSL: WSL manuals.
- ler com `SETUPVIBE_LANG=en`: English manuals.
- procurar `distro provision`: command section.
- procurar `wsl_distro`: this tool's section.

### Resource `setupvibe://skill/{topic}`

**Purpose.** One documentation topic.

**Input.**

`topic` in the URI: `cli`, `tui`, `mcp`, `config`, `exit-codes`, `troubleshooting`, `migration`, `inventory` or `reference`.

**Output.** `text/markdown` of the topic.

**Effects and permissions.** Read-only.

**Refusals and limits.** A topic outside the list: a protocol error.

**Examples.**

- ler `setupvibe://skill/cli`: commands.
- ler `setupvibe://skill/mcp`: this manual.
- ler `setupvibe://skill/troubleshooting`: problems.
- ler `setupvibe://skill/reference`: generated reference.
- ler `setupvibe://skill/inventory`: the `wsl` item.

## Prompt

### Prompt `operate`

**Purpose.** Build the instruction for the agent to read the documentation and do a task through the CLI with `--json`.

**Input.**

`task` (string, required): what the person wants to do.

**Output.** A user message that tells the agent to call `skill` with `cli`, run commands with `--json`, handle exit codes and never ask for a credential value in chat.

**Effects and permissions.** None.

**Refusals and limits.** No `task`: a protocol validation error.

**Examples.**

- `operate { "task": "preparar a Remote no Debian para ana" }`: leads to `wsl_distro` with `provision`.
- `operate { "task": "exportar a distro Debian" }`: leads to `distro export`.
- `operate { "task": "ver por que o WSL não inicia" }`: leads to `doctor`.
- `operate { "task": "listar as imagens online" }`: leads to `list` with `available`.
- `operate { "task": "remover a distro Lab" }`: leads to the plan and the confirmation.
