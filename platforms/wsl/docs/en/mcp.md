# MCP

`{{bin}} mcp` turns the process into a Model Context Protocol server over stdio. Nothing but the protocol goes to stdout; diagnostics go to stderr. The same executable holds the TUI, the CLI and the MCP server.

In the WSL edition, the server exposes 21 tools, 6 resources and 1 prompt. The edition's own tool is `wsl_distro`, which manages WSL 2 on the host with a dry run by default and confirmation before applying. Generic tools that run the CLI call this edition's commands; those that need commands WSL does not have (`install`, `remove`, `update`, `migrate`) return `exitCode` 2.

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

`{{bin}} mcp install` registers the server in Claude Code, Codex and OpenCode with the `mcp` argument and no edition prefix. To pin WSL in the client, add `wsl` before `mcp` in the arguments, as above, or save the edition with `setupvibe edition set wsl`.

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
| `edition` | enum | no | edition the `mcp` was started with, then the saved one, then `windows` on Windows | `remote`, `macos`, `windows`, `wsl`, `omarchy`, `desktop` or `server`. Edition of this call. |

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
| `edition` | enum | no | edition the `mcp` was started with, then the saved one, then `windows` on Windows | `remote`, `macos`, `windows`, `wsl`, `omarchy`, `desktop` or `server`. Edition of this call. |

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
| `edition` | enum | no | edition the `mcp` was started with, then the saved one, then `windows` on Windows | `remote`, `macos`, `windows`, `wsl`, `omarchy`, `desktop` or `server`. Edition of this call. |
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
| `edition` | enum | no | edition the `mcp` was started with, then the saved one, then `windows` on Windows | `remote`, `macos`, `windows`, `wsl`, `omarchy`, `desktop` or `server`. Edition of this call. |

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
| `edition` | enum | no | edition the `mcp` was started with, then the saved one, then `windows` on Windows | `remote`, `macos`, `windows`, `wsl`, `omarchy`, `desktop` or `server`. Edition of this call. |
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
| `edition` | enum | no | edition the `mcp` was started with, then the saved one, then `windows` on Windows | `remote`, `macos`, `windows`, `wsl`, `omarchy`, `desktop` or `server`. Edition of this call. |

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
| `edition` | enum | no | edition the `mcp` was started with, then the saved one, then `windows` on Windows | `remote`, `macos`, `windows`, `wsl`, `omarchy`, `desktop` or `server`. Edition of this call. |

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
| `edition` | enum | no | edition the `mcp` was started with, then the saved one, then `windows` on Windows | `remote`, `macos`, `windows`, `wsl`, `omarchy`, `desktop` or `server`. Edition of this call. |
| `category` | string | no | – | One inventory category. The WSL edition does not accept it. |

**Output.** The CLI envelope with `exitCode`: `{ exitCode, ok, command, data }` or `{ exitCode, ok: false, error }`. In WSL, `data` holds `source` and `items`, like `distro list`.

**Effects and permissions.** Read-only.

**Refusals and limits.** With `category`, WSL refuses with `exitCode` 2, because its `list` has no `--category`. Outside a Windows x64 client, the WSL edition refuses with `exitCode` 11.

**Examples.**

- `list {}`: registered distributions.
- `list { "edition": "wsl" }`: same list, explicit edition.
- `list { "category": "system" }`: `exitCode` 2 in WSL.
- `list {}` e `data.items[].state`: `running` or `stopped`.
- `list { "edition": "windows" }`: native inventory of the Windows edition.

### Tool `check`

**Purpose.** Run the edition's `check`. In WSL, it checks whether the host is ready.

**Input.**

| Field | Type | Required | Default | Effect |
| --- | --- | --- | --- | --- |
| `edition` | enum | no | edition the `mcp` was started with, then the saved one, then `windows` on Windows | `remote`, `macos`, `windows`, `wsl`, `omarchy`, `desktop` or `server`. Edition of this call. |
| `items` | string[] | no | – | Item ids. The WSL edition does not accept them. |

**Output.** The CLI envelope with `exitCode`: `{ exitCode, ok, command, data }` or `{ exitCode, ok: false, error }`. In WSL, `data` is the `doctor` one, with `ready`.

**Effects and permissions.** Read-only.

**Refusals and limits.** A pending host: `exitCode` 10 and `isError: true`. With `items`, WSL refuses with `exitCode` 2. Outside a Windows x64 client, the WSL edition refuses with `exitCode` 11.

**Examples.**

- `check {}`: 0 ready, 10 pending.
- `check { "edition": "wsl" }`: explicit edition.
- `check { "items": ["wsl"] }`: `exitCode` 2 in WSL.
- `check {}` e `data.reboot`: pending restart.
- `check {}` e `data.installed`: `wsl.exe` present.

### Tool `install`

**Purpose.** Run the edition's `install`.

**Input.**

| Field | Type | Required | Default | Effect |
| --- | --- | --- | --- | --- |
| `edition` | enum | no | edition the `mcp` was started with, then the saved one, then `windows` on Windows | `remote`, `macos`, `windows`, `wsl`, `omarchy`, `desktop` or `server`. Edition of this call. |
| `items` | string[] | yes | – | Item ids. |
| `dry_run` | boolean | no | `true` | Preview without changes. |
| `force` | boolean | no | `false` | Reinstalls items that already pass their check. |
| `confirm_security` | boolean | no | – | Confirmation for the Server security module. |
| `external` | boolean | no | `false` | A mise tool outside the inventory. |

**Output.** The CLI envelope with `exitCode`: `{ exitCode, ok, command, data }` or `{ exitCode, ok: false, error }`.

**Effects and permissions.** None in WSL.

**Refusals and limits.** In the WSL edition, the tool calls `setupvibe wsl install`, which this edition does not have: the response comes with `exitCode` 2 and the message points to `setupvibe remote install` inside the distribution. With another `edition`, it runs that edition's command, which refuses with 11 on Windows when that edition does not run there.

**Examples.**

- `install { "items": ["wsl"] }`: `exitCode` 2 in WSL; use `wsl_distro` with `init`.
- `install { "edition": "windows", "items": ["git"] }`: plan of the Windows edition.
- `install { "items": ["wsl"], "dry_run": false }`: also 2 in WSL.
- `install { "items": ["node"], "force": true }`: 2 in WSL.
- `install { "items": ["terraform"], "external": true }`: 2 in WSL.

### Tool `remove`

**Purpose.** Run the edition's `remove`. Without `confirm: true`, a real removal is refused before the CLI.

**Input.**

| Field | Type | Required | Default | Effect |
| --- | --- | --- | --- | --- |
| `edition` | enum | no | edition the `mcp` was started with, then the saved one, then `windows` on Windows | `remote`, `macos`, `windows`, `wsl`, `omarchy`, `desktop` or `server`. Edition of this call. |
| `items` | string[] | yes | – | Item ids. |
| `dry_run` | boolean | no | `true` | Preview without changes. |
| `confirm` | boolean | no | `false` | The person confirmed the removal. |
| `include_native` | boolean | no | `false` | Also removes system packages. |
| `force` | boolean | no | `false` | Removes even with dependents. |
| `external` | boolean | no | `false` | An app installed as external. |

**Output.** The CLI envelope with `exitCode`: `{ exitCode, ok, command, data }` or `{ exitCode, ok: false, error }`.

**Effects and permissions.** None in WSL.

**Refusals and limits.** `dry_run: false` without `confirm: true`: `exitCode` 2 before calling the CLI. In the WSL edition, the tool calls `setupvibe wsl remove`, which this edition does not have: the response comes with `exitCode` 2 and the message points to `setupvibe remote remove` inside the distribution. With another `edition`, it runs that edition's command, which refuses with 11 on Windows when that edition does not run there.

**Examples.**

- `remove { "items": ["wsl"] }`: `exitCode` 2 in WSL; use `wsl_distro` with `remove` for a distribution.
- `remove { "items": ["wsl"], "dry_run": false }`: 2 without `confirm`.
- `remove { "items": ["wsl"], "dry_run": false, "confirm": true }`: 2 in WSL.
- `remove { "items": ["git"], "include_native": true }`: 2 in WSL.
- `remove { "items": ["node"], "force": true, "external": false }`: 2 in WSL.

### Tool `update`

**Purpose.** Run the edition's `update`.

**Input.**

| Field | Type | Required | Default | Effect |
| --- | --- | --- | --- | --- |
| `edition` | enum | no | edition the `mcp` was started with, then the saved one, then `windows` on Windows | `remote`, `macos`, `windows`, `wsl`, `omarchy`, `desktop` or `server`. Edition of this call. |
| `dry_run` | boolean | no | `true` | Preview without changes. |
| `confirm_security` | boolean | no | – | Confirmation for the Server security module. |

**Output.** The CLI envelope with `exitCode`: `{ exitCode, ok, command, data }` or `{ exitCode, ok: false, error }`.

**Effects and permissions.** None in WSL.

**Refusals and limits.** In the WSL edition, the tool calls `setupvibe wsl update`, which this edition does not have: the response comes with `exitCode` 2 and the message points to `setupvibe remote update` inside the distribution. With another `edition`, it runs that edition's command, which refuses with 11 on Windows when that edition does not run there.

**Examples.**

- `update {}`: `exitCode` 2 in WSL.
- `update { "dry_run": false }`: 2 in WSL.
- `update { "edition": "windows" }`: plan of the Windows edition.
- `update { "confirm_security": true }`: 2 in WSL.
- `update { "edition": "wsl", "dry_run": true }`: 2, pointing to Remote.

### Tool `health`

**Purpose.** In WSL, run the edition's `doctor`, because the host has no SetupVibe stack of its own.

**Input.**

| Field | Type | Required | Default | Effect |
| --- | --- | --- | --- | --- |
| `edition` | enum | no | edition the `mcp` was started with, then the saved one, then `windows` on Windows | `remote`, `macos`, `windows`, `wsl`, `omarchy`, `desktop` or `server`. Edition of this call. |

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
| `edition` | enum | no | edition the `mcp` was started with, then the saved one, then `windows` on Windows | `remote`, `macos`, `windows`, `wsl`, `omarchy`, `desktop` or `server`. Edition of this call. |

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
| `edition` | enum | no | edition the `mcp` was started with, then the saved one, then `windows` on Windows | `remote`, `macos`, `windows`, `wsl`, `omarchy`, `desktop` or `server`. Edition of this call. |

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
| `edition` | enum | no | edition the `mcp` was started with, then the saved one, then `windows` on Windows | `remote`, `macos`, `windows`, `wsl`, `omarchy`, `desktop` or `server`. Edition of this call. |
| `user` | string | no | – | Remote account. WSL does not accept it. |
| `ssh_key` | string | no | – | Remote key. WSL does not accept it. |
| `nopasswd` | boolean | no | – | Remote passwordless sudo. WSL does not accept it. |
| `dry_run` | boolean | no | `true` | Preview without changes. |

**Output.** The CLI envelope with `exitCode`: `{ exitCode, ok, command, data }` or `{ exitCode, ok: false, error }`. With `dry_run`, the plan; in the run, the distribution record.

**Effects and permissions.** With `dry_run: false`, the effects of the CLI `init`. It asks for no `confirm`: prefer `wsl_distro`, which requires confirmation.

**Refusals and limits.** With `user`, `ssh_key` or `nopasswd`, WSL refuses with `exitCode` 2. A pending restart: 20. No elevation for the Windows features: 7. Outside a Windows x64 client, the WSL edition refuses with `exitCode` 11.

**Examples.**

- `init {}`: `init` plan.
- `init { "edition": "wsl", "dry_run": true }`: explicit plan.
- `init { "dry_run": false }`: applies without confirmation.
- `init { "user": "ana" }`: `exitCode` 2 in WSL.
- `init { "ssh_key": "C:/Users/ana/.ssh/id_ed25519.pub", "nopasswd": true }`: 2 in WSL.

### Tool `migrate`

**Purpose.** Run the edition's `migrate`.

**Input.**

| Field | Type | Required | Default | Effect |
| --- | --- | --- | --- | --- |
| `edition` | enum | no | edition the `mcp` was started with, then the saved one, then `windows` on Windows | `remote`, `macos`, `windows`, `wsl`, `omarchy`, `desktop` or `server`. Edition of this call. |
| `dry_run` | boolean | no | `true` | Preview without changes. |
| `confirm` | boolean | no | `false` | The person confirmed the migration. |
| `remove_legacy` | enum[] | no | – | `go`, `rbenv`, `npm-global`, `nodesource` or `all`. |

**Output.** The CLI envelope with `exitCode`: `{ exitCode, ok, command, data }` or `{ exitCode, ok: false, error }`.

**Effects and permissions.** None in WSL.

**Refusals and limits.** `dry_run: false` without `confirm`: `exitCode` 2 before the CLI. In WSL, `migrate` does not exist and the response comes with `exitCode` 2. For SetupVibe 1 on Windows, use `edition: "windows"`.

**Examples.**

- `migrate {}`: `exitCode` 2 in WSL.
- `migrate { "edition": "windows" }`: plan of the Windows edition.
- `migrate { "dry_run": false }`: 2 without `confirm`.
- `migrate { "dry_run": false, "confirm": true }`: 2 in WSL.
- `migrate { "remove_legacy": ["all"] }`: 2 in WSL.

### Tool `logs`

**Purpose.** List the runs in `~/.setupvibe/logs` and return the events of one.

**Input.**

| Field | Type | Required | Default | Effect |
| --- | --- | --- | --- | --- |
| `edition` | enum | no | edition the `mcp` was started with, then the saved one, then `windows` on Windows | `remote`, `macos`, `windows`, `wsl`, `omarchy`, `desktop` or `server`. Edition of this call. |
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
| `edition` | enum | no | edition the `mcp` was started with, then the saved one, then `windows` on Windows | `remote`, `macos`, `windows`, `wsl`, `omarchy`, `desktop` or `server`. Edition of this call. |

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
| `edition` | enum | no | edition the `mcp` was started with, then the saved one, then `windows` on Windows | `remote`, `macos`, `windows`, `wsl`, `omarchy`, `desktop` or `server`. Edition of this call. |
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

## Resources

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
